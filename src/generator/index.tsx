import type { Awaitable, Message } from 'discord.js';
import type { RenderCallbacks, RenderMessageContext, StatsFooterOptions, TranscriptStats } from './context';
import type { Dictionaries } from '../utils/i18n';
import { prerenderToNodeStream } from 'react-dom/static';
import { buildAllContext } from '../utils/buildProfiles';
import {
    defaultDicts,
    ggSansFont,
    mentionPopupStyles,
    transcriptUtils,
    searchBarStyles,
    lightboxStyles,
    tocStyles,
    dateSeparatorStyles,
    markdownStyles,
    componentStyles,
    filterPanelStyles,
    scrollToMessage,
    mentionPopup,
    searchBar,
    lightbox,
    toc,
    filterPanel,
    codeCopyButton,
    revealSpoiler,
} from '../static/client';
import { readFileSync } from 'fs';
import { Readable } from 'stream';
import path from 'path';
import { inlineExternalAssets } from '../utils/selfContained';
import DiscordMessages from './transcript';
import { resolveTimestampFormat, safeJsonForScript, streamToString } from '../utils/utils';
import { globalStyles } from './renderers/components/styles';
import { DiscordAttachmentStyles } from './renderers/components/DiscordImage';
import { DiscordHighlightStyles } from './renderers/components/DiscordHighlightedCode';

// Lock to an exact resolved version — semver ranges in src= aren't cacheable by CDNs.
let discordComponentsVersion = '4.0.2';
try {
    const packagePath = path.join(__dirname, '..', '..', 'package.json');
    const packageJSON = JSON.parse(readFileSync(packagePath, 'utf8'));
    const v = packageJSON.dependencies['@skyra/discord-components-core'] ?? discordComponentsVersion;
    const cleaned = String(v).replace(/^[\^~]/, '');
    if (/^\d+\.\d+\.\d+/.test(cleaned)) discordComponentsVersion = cleaned;
} catch {
    /* ignore */
}

// Images of a message, including those it forwards — they are part of the transcript too.
function countImages(m: any, depth = 0): number {
    let n = 0;
    if (m?.attachments && typeof m.attachments.forEach === 'function') {
        m.attachments.forEach((a: any) => {
            if (typeof a?.contentType === 'string' && a.contentType.startsWith('image/')) n++;
        });
    }
    if (depth < 5 && m?.messageSnapshots && typeof m.messageSnapshots.forEach === 'function') {
        m.messageSnapshots.forEach((snap: any) => {
            n += countImages(snap?.message || snap, depth + 1);
        });
    }
    return n;
}

function computeStats(messages: Message[]): TranscriptStats {
    let images = 0;
    const humans = new Set<string>();
    let firstTs: number | null = null;
    let lastTs: number | null = null;
    for (const m of messages) {
        images += countImages(m);
        if (m.author && !m.author.bot) humans.add(m.author.id);
        const ts = m.createdAt instanceof Date ? m.createdAt.getTime() : snowflakeToDate(m.id)?.getTime() || null;
        if (ts) {
            if (firstTs === null || ts < firstTs) firstTs = ts;
            if (lastTs === null || ts > lastTs) lastTs = ts;
        }
    }
    return {
        messageCount: messages.length,
        participantCount: humans.size,
        imageCount: images,
        firstTs,
        lastTs,
        spanMs: firstTs && lastTs ? lastTs - firstTs : null,
    };
}

function snowflakeToDate(id: string): Date | null {
    try {
        const DISCORD_EPOCH = 1420070400000n;
        const ms = (BigInt(id) >> 22n) + DISCORD_EPOCH;
        return new Date(Number(ms));
    } catch (_e) {
        return null;
    }
}

function buildDateSeparators(messages: Message[], lang: string): (string | null)[] {
    const seps: (string | null)[] = new Array(messages.length).fill(null);
    let lastYmd: string | null = null;
    // FIX: use local date (matches what the formatter shows). UTC keys were mismatched with the
    // local-time formatter output, causing the wrong day label near midnight UTC.
    const fmt = new Intl.DateTimeFormat(lang === 'de' ? 'de-DE' : 'en-US', {
        weekday: 'long',
        day: '2-digit',
        month: 'long',
        year: 'numeric',
    });
    for (let i = 0; i < messages.length; i++) {
        const m = messages[i]!;
        const d = m.createdAt instanceof Date ? m.createdAt : snowflakeToDate(m.id);
        if (!d) continue;
        const ymd = `${d.getFullYear()}-${d.getMonth()}-${d.getDate()}`;
        if (ymd !== lastYmd) {
            seps[i] = fmt.format(d);
            lastYmd = ymd;
        }
    }
    return seps;
}

// Every mention of an id asks for it, and a failed lookup is not cached by discord.js:
// one lookup per id and transcript is enough. Also turns a throw into a rejection.
function rememberLookups(callbacks: RenderCallbacks): RenderCallbacks {
    if (!callbacks) return callbacks;
    function once<T>(lookup: (id: string) => Awaitable<T>): (id: string) => Awaitable<T> {
        if (typeof lookup !== 'function') return lookup;
        const answers = new Map<string, Promise<T>>();
        return (id) => {
            let answer = answers.get(id);
            if (!answer) {
                answer = (async () => lookup.call(callbacks, id))();
                answers.set(id, answer);
            }
            return answer;
        };
    }
    return {
        ...callbacks,
        resolveUser: once(callbacks.resolveUser),
        resolveRole: once(callbacks.resolveRole),
        resolveChannel: once(callbacks.resolveChannel),
    };
}

export type { RenderMessageContext } from './context';

export default async function render({
    messages,
    channel,
    callbacks,
    ...options
}: RenderMessageContext): Promise<string | Readable> {
    callbacks = rememberLookups(callbacks);

    const lang = options.language && defaultDicts[options.language] ? options.language : 'en';
    const i18n: Dictionaries = options.i18n
        ? Object.fromEntries(
              Object.keys(defaultDicts).map((k) => [k, { ...defaultDicts[k], ...(options.i18n?.[k] || {}) }]),
          )
        : defaultDicts;

    // Single-pass collector (profiles + extended in one walk)
    const allCtx = await buildAllContext(messages, channel, callbacks, {
        fetchMembers: !!options.fetchMentionedMembers,
    }).catch((e) => {
        console.warn('[discord-html-transcripts-fix] buildAllContext failed:', e);
        return { profiles: {}, users: {}, roles: {}, channels: {} };
    });

    const stats = computeStats(messages);
    const dateSeps = buildDateSeparators(messages, lang);

    const globalData = {
        profiles: allCtx.profiles,
        users: allCtx.users,
        roles: allCtx.roles,
        channels: allCtx.channels,
        lang,
        i18n,
        stats,
    };

    // Resolved once so every message in this transcript is measured against the
    // same "now" and shares one date/time format.
    const timestampFormat = resolveTimestampFormat({
        dateFormat: options.dateFormat,
        timeFormat: options.timeFormat,
    });

    const renderContext = { lang, i18n, dateSeps, stats, timestampFormat, ...(callbacks ? { callbacks } : {}) };

    const docTree = (
        <html lang={lang}>
            <head>
                <meta charSet="utf-8" />
                <meta name="viewport" content="width=device-width, initial-scale=1" />
                <link rel="preconnect" href="https://cdn.jsdelivr.net/" />
                <link rel="preconnect" href="https://cdn.discordapp.com" />
                <style dangerouslySetInnerHTML={{ __html: ggSansFont }} />
                <style dangerouslySetInnerHTML={{ __html: globalStyles }} />
                <style dangerouslySetInnerHTML={{ __html: mentionPopupStyles }} />
                <style dangerouslySetInnerHTML={{ __html: transcriptUtils }} />
                <style dangerouslySetInnerHTML={{ __html: searchBarStyles }} />
                <style dangerouslySetInnerHTML={{ __html: lightboxStyles }} />
                <style dangerouslySetInnerHTML={{ __html: tocStyles }} />
                <style dangerouslySetInnerHTML={{ __html: dateSeparatorStyles }} />
                <style dangerouslySetInnerHTML={{ __html: markdownStyles }} />
                <style dangerouslySetInnerHTML={{ __html: componentStyles }} />
                <style dangerouslySetInnerHTML={{ __html: filterPanelStyles }} />
                <style dangerouslySetInnerHTML={{ __html: DiscordAttachmentStyles }} />
                <style dangerouslySetInnerHTML={{ __html: DiscordHighlightStyles }} />
                <style dangerouslySetInnerHTML={{ __html: extraStyles }} />
                <link
                    rel="icon"
                    type="image/png"
                    href={
                        options.favicon === 'guild'
                            ? channel.isDMBased()
                                ? undefined
                                : (channel.guild.iconURL({ size: 16, extension: 'png' }) ?? undefined)
                            : options.favicon
                    }
                />
                <title>{channel.isDMBased() ? 'Direct Messages' : channel.name}</title>
                <script dangerouslySetInnerHTML={{ __html: scrollToMessage }} />
                {/* Non-blocking inline JSON: type="application/json" so the parser doesn't pause */}
                <script
                    id="dht-data"
                    type="application/json"
                    dangerouslySetInnerHTML={{ __html: safeJsonForScript(globalData) }}
                />
                <script
                    dangerouslySetInnerHTML={{
                        __html: 'try{globalThis.$discordMessage=JSON.parse(document.getElementById("dht-data").textContent);}catch(e){globalThis.$discordMessage={};}',
                    }}
                />
                {/* Always load the @skyra/discord-components-core ES module, even
when `hydrate: true` is requested. Lit SSR does not reliably
expand every <discord-*> custom element to plain HTML, and the
browser-side definitions are also needed to hydrate the SSR'd
markup (re-render with state, click handlers, etc.). Without
this tag the page is just static unstyled custom elements. */}
                <script
                    type="module"
                    src={`https://cdn.jsdelivr.net/npm/@skyra/discord-components-core@${discordComponentsVersion}/+esm`}
                    crossOrigin="anonymous"
                />
            </head>
            <body style={{ margin: 0, minHeight: '100vh' }}>
                <DiscordMessages
                    messages={messages}
                    channel={channel}
                    callbacks={callbacks}
                    {...options}
                    {...renderContext}
                />
                {renderStatsFooter(stats, lang, i18n, options.statsFooter)}
                <script dangerouslySetInnerHTML={{ __html: mentionPopup }} />
                <script dangerouslySetInnerHTML={{ __html: searchBar }} />
                <script dangerouslySetInnerHTML={{ __html: lightbox }} />
                <script dangerouslySetInnerHTML={{ __html: toc }} />
                <script dangerouslySetInnerHTML={{ __html: filterPanel }} />
                <script dangerouslySetInnerHTML={{ __html: codeCopyButton }} />
                {options.hydrate && <script dangerouslySetInnerHTML={{ __html: revealSpoiler }} />}
            </body>
        </html>
    );

    const { prelude } = await prerenderToNodeStream(docTree);

    // `hydrate` needs no branch of its own here. It used to push the finished
    // markup through @lit-labs/ssr, which contributed only four inert
    // <!--lit-part--> comments and was removed; its remaining effect, the
    // spoiler-reveal script, is already part of the tree above. A leftover
    // `if (options.hydrate) return string` kept overriding the stream contract,
    // so hydrate + stream handed callers a string where they expect a Readable.
    const wantsStream = options.returnType === 'stream' || options.stream;

    if (options.inlineAssets) {
        // Inlining rewrites the finished document, so it cannot be streamed as it
        // is produced. The stream contract is still honoured — the buffered result
        // is handed back as a Readable.
        const markup = await inlineExternalAssets(await streamToString(prelude as Readable), {
            timeout: options.inlineAssetsTimeout,
        });
        // Same chunk type as the plain stream: Buffers, not one object-mode string
        // (consumers that Buffer.concat() the chunks would otherwise throw).
        return wantsStream ? Readable.from([Buffer.from(markup, 'utf8')], { objectMode: false }) : markup;
    }

    if (wantsStream) {
        // Return the underlying Node stream — caller is responsible for piping.
        return prelude as Readable;
    }
    return await streamToString(prelude as Readable);
}

export async function renderToStream(args: RenderMessageContext): Promise<Readable> {
    return (await render({ ...args, returnType: 'stream' })) as Readable;
}

function formatSpan(ms: number): string {
    if (!ms || ms < 0) return '';
    const days = Math.floor(ms / 86400000);
    const hours = Math.floor((ms % 86400000) / 3600000);
    const mins = Math.floor((ms % 3600000) / 60000);
    if (days > 0) return `${days}d ${hours}h`;
    if (hours > 0) return `${hours}h ${mins}m`;
    if (mins > 0) return `${mins}m`;
    return '<1m';
}
// Renders the bottom stats footer. Caller-controlled via options.statsFooter:
//   false                            → no footer
//   { enabled: false }               → no footer
//   { template: '{messages} ...' }   → render with custom template
//                                      Placeholders: {messages} {participants}
//                                      {images} {from} {to} {span}
// Default: en template "X messages · Y participants · Z images · from → to · span"
function renderStatsFooter(
    stats: TranscriptStats,
    lang: string,
    i18n: Dictionaries,
    opts: StatsFooterOptions | undefined,
) {
    if (opts === false) return null;
    const config = opts && typeof opts === 'object' ? opts : {};
    if (config.enabled === false) return null;

    const locale = lang === 'de' ? 'de-DE' : 'en-US';
    const fmtDate = (ms: number | null) =>
        ms ? new Date(ms).toLocaleString(locale, { dateStyle: 'medium', timeStyle: 'short' }) : '';
    const span = stats.spanMs ? formatSpan(stats.spanMs) : '';

    const values: Record<string, string> = {
        messages: String(stats.messageCount),
        participants: String(stats.participantCount),
        images: String(stats.imageCount),
        from: fmtDate(stats.firstTs),
        to: fmtDate(stats.lastTs),
        span,
    };

    if (typeof config.template === 'string' && config.template.length > 0) {
        const rendered = config.template.replace(
            /\{(messages|participants|images|from|to|span)\}/g,
            (_, k: string) => values[k] || '',
        );
        return <footer className="dht-stats">{rendered}</footer>;
    }

    const dict = (i18n && i18n[lang]) || (i18n && i18n.en) || {};
    // "1 message", not "1 messages".
    const count = (n: number, one: string, many: string, fallbackOne: string, fallbackMany: string) =>
        (n === 1 ? dict[one] || fallbackOne : dict[many] || fallbackMany).replace('{n}', String(n));
    const parts = [
        count(stats.messageCount, 'statsMessage', 'statsMessages', '{n} message', '{n} messages'),
        count(stats.participantCount, 'statsParticipant', 'statsParticipants', '{n} participant', '{n} participants'),
        count(stats.imageCount, 'statsImage', 'statsImages', '{n} image', '{n} images'),
    ];
    if (values.from && values.to) parts.push(values.from + ' → ' + values.to);
    if (values.span) parts.push(values.span);
    return <footer className="dht-stats">{parts.join(' · ')}</footer>;
}

const extraStyles = `
/* Ensure the host establishes a positioning context for the absolute pin indicator,
   and clamp it inside the message box on narrow viewports. */
/* Action-row buttons — Discord-like horizontal spacing */
discord-action-row{display:flex;flex-wrap:wrap;gap:8px;align-items:center;margin:8px 0}
.dht-v2-container discord-action-row,.dht-section-content discord-action-row{margin:6px 0}
/* V2 container — Discord-like spacing inside block flow */
.dht-v2-container .dht-heading,.dht-section-content .dht-heading{margin:8px 0 4px}
.dht-v2-container .dht-heading:first-child,.dht-section-content .dht-heading:first-child{margin-top:0}
.dht-v2-container .dht-v2-separator,.dht-section-content .dht-v2-separator{margin:8px 0}
.dht-v2-container strong,.dht-section-content strong{display:inline;font-weight:700;color:#fff}
.dht-v2-container .dht-mention,.dht-section-content .dht-mention{display:inline-block;vertical-align:baseline}
/* System-message author — clickable like a user mention */
.dht-sys-author{cursor:pointer;font-style:normal;font-weight:500}
.dht-sys-author:hover{text-decoration:underline}
.dht-msg-pinned{position:relative}
.dht-app-badge,.dht-popup-badge{background:#5865F2;color:#fff;font-size:10px;padding:1px 6px;border-radius:4px;margin-left:6px;vertical-align:middle;font-weight:600}
.dht-edit-marker{color:#949ba4;font-size:11px;margin-left:4px;cursor:help}
.dht-suppressed{color:#6e727a;font-size:11px;font-style:italic}
.dht-stickers{display:flex;gap:8px;flex-wrap:wrap;margin-top:4px}
.dht-sticker{width:160px;height:160px;border-radius:8px;object-fit:contain;background:rgba(255,255,255,.02)}
.dht-poll{border:1px solid #2b2d31;background:#1e1f22;border-radius:8px;padding:12px 14px;margin-top:6px;max-width:480px}
.dht-poll-q{font-weight:700;margin-bottom:8px;font-size:15px}
.dht-poll-answers{display:flex;flex-direction:column;gap:6px}
.dht-poll-a{background:#2b2d31;border-radius:6px;padding:6px 10px;position:relative;overflow:hidden}
.dht-poll-bar{position:absolute;top:0;left:0;height:100%;background:rgba(88,101,242,.25);z-index:0}
.dht-poll-line{position:relative;z-index:1;display:flex;justify-content:space-between;gap:8px}
.dht-poll-pct{color:#b5bac1;font-size:12px;white-space:nowrap}
.dht-poll-foot{margin-top:8px;font-size:11px;color:#949ba4}
.dht-voice{display:inline-flex;align-items:center;gap:8px;background:#2b2d31;padding:6px 12px;border-radius:8px;color:#dbdee1;font-size:13px;margin:4px 0}
.dht-voice-wave svg{display:block}
.dht-voice-dur{color:#b5bac1;font-size:11px}
.dht-forwarded-wrap{margin:4px 0}
.dht-forwarded{border-left:3px solid #5865F2;background:rgba(88,101,242,.06);padding:6px 10px;border-radius:0 6px 6px 0;margin-bottom:4px}
.dht-forwarded-head{font-size:12px;color:#949ba4;margin-bottom:2px}
.dht-forwarded-icon{margin-right:4px}
.dht-forwarded-body{color:#dbdee1}
.dht-forwarded-attachments{margin-top:4px;font-size:11px;color:#949ba4}
.dht-forwarded-media{margin-top:4px}
.dht-edit-history{font-size:12px;color:#b5bac1;margin-top:4px}
.dht-edit-history summary{cursor:pointer;color:#949ba4}
.dht-edit-history li{margin-top:4px}
.dht-edit-history time{display:block;color:#6e727a;font-size:10px;margin-bottom:2px}
.dht-thread-badge{display:inline-block;background:#3f4248;color:#dbdee1;font-size:10px;padding:1px 6px;border-radius:4px;margin-left:6px}
.dht-thread-badge--locked{background:#ED4245}
.dht-thread-badge--archived{background:#6c757d}
.dht-gifv{max-width:400px;max-height:300px;border-radius:6px}
.dht-stats{margin:24px auto;padding:12px;text-align:center;color:#b5bac1;font-size:13px;font-family:"gg sans",sans-serif;border-top:1px solid #2b2d31;max-width:800px}
.dht-mention--cmd{background:rgba(88,101,242,.22)!important}
.dht-embed-provider{color:#949ba4;font-size:11px;margin-bottom:2px}
.dht-embed-video{margin-top:6px;font-size:13px}
.dht-embed-video a{color:#8ab4ff;text-decoration:none}
.dht-embed-video a:hover{text-decoration:underline}
.dht-automod-rule{font-size:11px;color:#949ba4}
.dht-automod-content{margin:4px 0 0 12px;color:#dbdee1;border-left:3px solid #f23f42;padding-left:8px;font-size:13px}
.dht-reaction--burst{box-shadow:inset 0 0 0 1px gold}
`;
