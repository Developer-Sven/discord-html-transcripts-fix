import type {
    AnyThreadChannel,
    Attachment,
    ForumChannel,
    Message,
    MessageReaction,
    Poll,
    StickerFormatType,
} from 'discord.js';
import type { ReactNode } from 'react';
import type { LooseComponent, RenderMessageContext } from '../context';
import { t } from '../../utils/i18n';
import {
    isForwardMessage,
    truncateText,
    isHiddenChannel,
    formatMessageTimestamp,
    parseDiscordEmoji,
    isLibraryStructure,
    safeHref,
    componentField,
    embedComponents,
} from '../../utils/utils';
import { Attachments } from './attachment';
import ComponentRow from './components';
import MessageContent, { RenderType } from './content';
import { DiscordEmbed } from './embed';
import MessageReply from './reply';
import SystemMessage from './systemMessage';

const FLAG_CROSSPOSTED = 1 << 0;
const FLAG_IS_CROSSPOST = 1 << 1;
const FLAG_SUPPRESS_EMBEDS = 1 << 2;
const FLAG_SUPPRESS_NOTIFICATIONS = 1 << 12;
const FLAG_IS_VOICE_MESSAGE = 1 << 13;
const ACTIVITY_TYPES: Record<number, string> = {
    1: 'Join',
    2: 'Spectate',
    3: 'Listen',
    5: 'Join Request',
    6: 'Stream Request',
};

export default async function DiscordMessage({
    message,
    context,
}: {
    message: Message;
    context: RenderMessageContext;
}) {
    try {
        if (message.system) return <SystemMessage message={message} context={context} />;

        // Only replies count here: a forward from another server is not a
        // cross-server reply and must not get the server tag.
        const isCrossGuildReply =
            message.reference && !isForwardMessage(message) && message.reference.guildId !== message.guild?.id;

        // Data-attrs for client-side filtering (keyword/author/role/date/has-*).
        const memberRoleIds = message.member?.roles?.cache
            ? Array.from(message.member.roles.cache.keys()).join(',')
            : '';
        const authorName = (
            message.member?.nickname ||
            message.author?.displayName ||
            message.author?.username ||
            ''
        ).toLowerCase();
        const ts = message.createdAt instanceof Date ? message.createdAt.getTime() : 0;
        const lowerText = truncateText((message.content || '').toLowerCase(), 4096);
        const mediaFlags = detectMediaFlags(message);
        const hasImage = mediaFlags.hasImage;
        const hasEmbed = mediaFlags.hasEmbed;
        const hasAttachment = mediaFlags.hasAttachment;
        const hasComponentV2 = mediaFlags.hasComponentV2;
        const stickers =
            message.stickers && message.stickers.size > 0
                ? Array.from(message.stickers.values()).map((s) => ({
                      id: s.id,
                      name: s.name,
                      url: s.url || `https://media.discordapp.net/stickers/${s.id}.png`,
                      format: s.format,
                  }))
                : [];
        const poll =
            message.poll && (message.poll.question || (message.poll.answers && message.poll.answers.size))
                ? message.poll
                : null;

        const flags = typeof message.flags?.bitfield === 'number' ? message.flags.bitfield : 0;
        const suppressEmbeds = !!(flags & FLAG_SUPPRESS_EMBEDS);
        const isVoice = !!(flags & FLAG_IS_VOICE_MESSAGE);
        const isCrosspost = !!(flags & FLAG_IS_CROSSPOST);
        const isCrossposted = !!(flags & FLAG_CROSSPOSTED);
        const isSilent = !!(flags & FLAG_SUPPRESS_NOTIFICATIONS);
        const activity = message.activity
            ? {
                  type: ACTIVITY_TYPES[message.activity.type] || 'Activity',
                  partyId: message.activity.partyId,
              }
            : null;

        // Forwarded message snapshots (messageSnapshots) — render before the empty body.
        // discord.js exposes them as a Collection, never an array, so an Array.isArray
        // check left every forward empty ("Message could not be loaded.").
        const snapshots = toArray(message.messageSnapshots);
        const isForward = isForwardMessage(message);
        // Discord hides who wrote a forwarded message (see renderSnapshots). Name the
        // channel it was forwarded from instead — only from this server, so a
        // transcript never reveals channel names of other servers the bot is in.
        const forwardedFromChannel =
            isForward && message.reference?.guildId && message.reference.guildId === message.guild?.id
                ? message.guild?.channels?.cache?.get(message.reference.channelId)
                : null;
        const forwardSource =
            forwardedFromChannel?.name && !isHiddenChannel(forwardedFromChannel)
                ? '#' + forwardedFromChannel.name
                : null;

        const editedAtIso = message.editedAt instanceof Date ? message.editedAt.toISOString() : null;
        // Hover text for the "(edited)" marker — the ISO string stays in
        // data-edit-iso for tooling, but humans get the same wording as the
        // message timestamps instead of "2026-08-14T07:16:07.422Z".
        const editedAtLabel = formatMessageTimestamp(
            message.editedAt,
            context?.timestampFormat,
            t(context, 'yesterdayAt', 'Yesterday at {time}'),
        );
        const editedAtTitle = editedAtLabel
            ? t(context, 'editedAt', 'Edited at {time}').replace('{time}', editedAtLabel)
            : undefined;
        const pinned = !!message.pinned;
        // Attached by the host bot, see the README.
        const editHistory = (message as { editHistory?: EditHistoryEntry[] }).editHistory;

        // Forum applied tags — only on the first message of a forum thread (the post itself)
        let appliedTagPills = null;
        if (
            message.channel?.isThread?.() &&
            (message.channel.parent as ForumChannel | null)?.availableTags &&
            Array.isArray(message.channel.appliedTags) &&
            message.channel.appliedTags.length > 0
        ) {
            const isFirstInThread = message.id === message.channel.id; // Forum post: thread id === starter message id
            if (isFirstInThread) {
                const available = (message.channel.parent as ForumChannel).availableTags;
                appliedTagPills = (
                    <div className="dht-applied-tags">
                        {message.channel.appliedTags.map((tagId) => {
                            const tag = available.find((t) => t.id === tagId);
                            if (!tag) return null;
                            return (
                                <span key={tagId} className="dht-tag-pill">
                                    {tag.emoji?.name && <span className="dht-tag-emoji">{tag.emoji.name}</span>}{' '}
                                    {tag.name}
                                </span>
                            );
                        })}
                    </div>
                );
            }
        }

        // Slash command interaction data is attached to <discord-command> as
        // data attributes so the popup can show parameters Discord-style. We
        // no longer render a separate "/cmd opt:val by user" line.
        const slashData = buildSlashCommandData(message);

        // The timestamp is formatted here rather than handed to <discord-message>
        // as a Date or ISO string. Skyra's converter only formats real Date
        // objects — an attribute always arrives as a string, so it passed the raw
        // "2026-08-14T07:16:07.422Z" straight through to the page. Preformatting
        // also lets us match Discord's own today/yesterday/date wording and honour
        // the dateFormat + timeFormat options.
        const createdAtIso =
            message.createdAt instanceof Date
                ? message.createdAt.toISOString()
                : typeof message.createdAt === 'string'
                  ? message.createdAt
                  : undefined;
        const timestampLabel = formatMessageTimestamp(
            message.createdAt,
            context?.timestampFormat,
            t(context, 'yesterdayAt', 'Yesterday at {time}'),
        );

        return (
            <discord-message
                key={message.id}
                id={`m-${message.id}`}
                timestamp={timestampLabel}
                server={isCrossGuildReply || isCrosspost || isCrossposted ? true : undefined}
                highlight={message.mentions.everyone || pinned}
                profile={message.author.id}
                className={pinned ? 'dht-msg dht-msg-pinned' : 'dht-msg'}
                data-author-id={message.author.id}
                data-author-name={authorName}
                data-roles={memberRoleIds}
                data-timestamp={ts ? String(ts) : undefined}
                data-timestamp-iso={createdAtIso}
                data-text={lowerText}
                data-pinned={pinned ? 'true' : undefined}
                data-has-image={hasImage ? 'true' : undefined}
                data-has-embed={hasEmbed ? 'true' : undefined}
                data-has-attachment={hasAttachment ? 'true' : undefined}
                data-has-component-v2={hasComponentV2 ? 'true' : undefined}
            >
                {appliedTagPills}
                <MessageReply message={message} context={context} />
                {message.interaction && (
                    <discord-command
                        slot="reply"
                        profile={message.interaction.user.id}
                        command={(slashData && slashData.cmd) || '/' + message.interaction.commandName}
                        className="dht-slash-clickable"
                        data-slash-cmd={slashData ? slashData.cmd : '/' + message.interaction.commandName}
                        data-slash-by={slashData ? slashData.by : ''}
                        data-slash-by-id={slashData ? slashData.byId : message.interaction.user.id}
                        data-slash-options={JSON.stringify((slashData && slashData.opts) || [])}
                    />
                )}
                {isCrossposted && (
                    <span className="dht-badge dht-badge-crosspost" title="Published from announcement channel">
                        📣 Published
                    </span>
                )}
                {isCrosspost && (
                    <span className="dht-badge dht-badge-crosspost" title="Follows another channel">
                        📡 Follow
                    </span>
                )}
                {isSilent && (
                    <span className="dht-badge dht-badge-silent" title="Silent message (no notification)">
                        🔕 Silent
                    </span>
                )}
                {activity && (
                    <div className="dht-activity">
                        <span className="dht-activity-icon">🎮</span>
                        <span>
                            {activity.type}
                            {' invite'}
                            {activity.partyId ? ` · Party ${Array.from(activity.partyId).slice(-6).join('')}` : ''}
                        </span>
                    </div>
                )}
                {snapshots.length > 0
                    ? renderSnapshots(snapshots, context, 0, forwardSource)
                    : // A forward whose snapshot is missing still says what it is
                      // instead of rendering as an empty message.
                      isForward && (
                          <div className="dht-forwarded-wrap">
                              <div className="dht-forwarded" data-depth={0}>
                                  <div className="dht-forwarded-head">
                                      <span className="dht-forwarded-icon">↪</span>
                                      <em data-i18n="forwardUnavailable">
                                          {t(context, 'forwardUnavailable', 'Forwarded message is unavailable')}
                                      </em>
                                  </div>
                              </div>
                          </div>
                      )}
                {message.content && (
                    <MessageContent
                        content={message.content}
                        context={{ ...context, type: message.webhookId ? RenderType.WEBHOOK : RenderType.NORMAL }}
                    />
                )}
                {
                    // Behind the text, where Discord puts it. The component's own `edited`
                    // stays unset: it added a second, untranslated "(edited)".
                    editedAtIso && (
                        <span
                            className="dht-edit-marker"
                            title={editedAtTitle || editedAtIso}
                            data-edit-iso={editedAtIso}
                            data-i18n="edited"
                            data-i18n-params={JSON.stringify({ time: editedAtLabel || editedAtIso })}
                        >
                            {'(' + t(context, 'edited', 'edited') + ')'}
                        </span>
                    )
                }
                {Array.isArray(editHistory) && editHistory.length > 0 && renderEditHistory(editHistory, context)}
                <Attachments message={message} context={context} />
                {isVoice && renderVoiceIndicator(message, context)}
                {stickers.length > 0 && renderStickers(stickers)}
                {poll && renderPoll(poll, context)}
                {!suppressEmbeds &&
                    message.embeds.map((embed, id) => (
                        <DiscordEmbed key={id} embed={embed} context={{ ...context, index: id, message }} />
                    ))}
                {suppressEmbeds && message.embeds.length > 0 && (
                    <span className="dht-suppressed" data-i18n="suppressedEmbeds">
                        {t(context, 'suppressedEmbeds', '(embeds hidden)')}
                    </span>
                )}
                {message.components.length > 0 && (
                    <discord-attachments slot="components">
                        {message.components.map((component, id) => (
                            <ComponentRow key={id} id={id} component={component} context={context} />
                        ))}
                    </discord-attachments>
                )}
                {message.reactions.cache.size > 0 && (
                    <discord-reactions slot="reactions">
                        {Array.from(message.reactions.cache.values()).map((reaction, id) => {
                            const total = reaction.count ?? 0;
                            // discord.js names these countDetails and burstColors. The snake_case
                            // reads only ever matched raw API JSON, so super reactions never
                            // showed in production; raw shapes still work as a fallback.
                            const raw = reaction as MessageReaction & RawReaction;
                            const burstCount =
                                reaction.countDetails?.burst || raw.count_details?.burst || raw.burst_count || 0;
                            const burst = burstCount > 0;
                            const rawBurstColors = reaction.burstColors ?? raw.burst_colors;
                            const burstColors =
                                Array.isArray(rawBurstColors) && rawBurstColors.length
                                    ? rawBurstColors.filter(
                                          (c) => typeof c === 'string' && /^#[0-9a-fA-F]{3,8}$/.test(c),
                                      )
                                    : [];
                            const title = burst
                                ? `${total} reactions (${burstCount} super)`
                                : `${total} reaction${total !== 1 ? 's' : ''}`;
                            const style =
                                burst && burstColors.length
                                    ? { boxShadow: `inset 0 0 0 2px ${burstColors[0]}` }
                                    : undefined;
                            return (
                                <discord-reaction
                                    key={`${message.id}r${id}`}
                                    name={reaction.emoji?.name || ':unknown:'}
                                    emoji={parseDiscordEmoji(reaction.emoji) || undefined} // <discord-reaction> declares `count` as a Number and renders
                                    // it as one: an abbreviated "1.5K" showed up as NaN.
                                    count={total}
                                    title={title}
                                    data-burst={burst ? 'true' : undefined}
                                    className={burst ? 'dht-reaction--burst' : undefined}
                                    style={style}
                                />
                            );
                        })}
                    </discord-reactions>
                )}
                {message.hasThread && message.thread && renderThread(message.thread, context)}
            </discord-message>
        );
    } catch (err) {
        console.warn('[discord-html-transcripts-fix] Render failed', message?.id, err);
        const safeAuthor = message?.author?.displayName || message?.author?.username || 'Unknown';
        return (
            <discord-message key={message?.id} id={`m-${message?.id}`}>
                <span style={{ opacity: 0.6 }}>{`[message from ${safeAuthor} failed to render]`}</span>
            </discord-message>
        );
    }
}

function renderThread(thread: AnyThreadChannel, context: RenderMessageContext) {
    const cta = thread.messageCount
        ? `${thread.messageCount} Message${thread.messageCount > 1 ? 's' : ''}`
        : 'View Thread';
    const badges = [];
    if (thread.archived)
        badges.push(
            <span key="a" className="dht-thread-badge dht-thread-badge--archived" data-i18n="threadArchived">
                {t(context, 'threadArchived', 'Archived')}
            </span>,
        );
    if (thread.locked)
        badges.push(
            <span key="l" className="dht-thread-badge dht-thread-badge--locked" data-i18n="threadLocked">
                {t(context, 'threadLocked', 'Locked')}
            </span>,
        );
    return (
        <discord-thread slot="thread" name={thread.name} cta={cta}>
            {badges}
            {thread.lastMessage ? (
                <discord-thread-message profile={thread.lastMessage.author.id}>
                    <MessageContent
                        content={
                            thread.lastMessage.content.length > 128
                                ? truncateText(thread.lastMessage.content, 125) + '...'
                                : thread.lastMessage.content
                        }
                        context={{ ...context, type: RenderType.REPLY }}
                    />
                </discord-thread-message>
            ) : (
                'Thread messages not saved.'
            )}
        </discord-thread>
    );
}

/** What raw API JSON calls the fields discord.js renames. */
type RawReaction = { count_details?: { burst?: number }; burst_count?: number; burst_colors?: string[] };

type StickerView = { id: string; name: string; url: string; format: StickerFormatType };

function renderStickers(stickers: StickerView[]) {
    return (
        <div className="dht-stickers">
            {stickers.map((s) => {
                // Discord sticker formats: 1=PNG, 2=APNG (animated png), 3=Lottie (JSON), 4=GIF
                const format = s.format;
                const baseUrl = `https://media.discordapp.net/stickers/${s.id}`;
                if (format === 3) {
                    // Lottie — render as iframe to discord's lottie player CDN page, or fallback link
                    return (
                        <div key={s.id} className="dht-sticker dht-sticker--lottie" title={s.name || ''}>
                            <div className="dht-sticker-placeholder">🎞️</div>
                            <span className="dht-sticker-name">
                                {s.name || 'sticker'}
                                {' (Lottie)'}
                            </span>
                        </div>
                    );
                }
                if (format === 4) {
                    return (
                        <img
                            key={s.id}
                            src={s.url || `${baseUrl}.gif`}
                            alt={s.name || 'sticker'}
                            title={s.name || ''}
                            className="dht-sticker"
                        />
                    );
                }
                if (format === 2) {
                    return (
                        <img
                            key={s.id}
                            src={s.url || `${baseUrl}.png`}
                            alt={s.name || 'sticker'}
                            title={s.name || ''}
                            className="dht-sticker dht-sticker--apng"
                        />
                    );
                }
                return (
                    <img
                        key={s.id}
                        src={s.url || `${baseUrl}.png`}
                        alt={s.name || 'sticker'}
                        title={s.name || ''}
                        className="dht-sticker"
                    />
                );
            })}
        </div>
    );
}

function renderPoll(poll: Poll, context: RenderMessageContext) {
    let totalVotes = 0;
    const answers = poll.answers ? Array.from(poll.answers.values()) : [];
    for (const a of answers) totalVotes += a.voteCount || 0;
    const locale = context?.lang === 'de' ? 'de-DE' : 'en-US';
    const expires = poll.expiresAt instanceof Date ? poll.expiresAt.toLocaleString(locale) : '';

    return (
        <div className="dht-poll">
            <div className="dht-poll-q">
                {'📊 '}
                {poll.question?.text || 'Poll'}
            </div>
            <div className="dht-poll-answers">
                {answers.map((a, i) => {
                    const text = a.text ?? (a as { media?: { text?: string } }).media?.text ?? `Option ${i + 1}`;
                    const votes = a.voteCount || 0;
                    const pct = totalVotes > 0 ? Math.round((votes / totalVotes) * 100) : 0;
                    return (
                        <div key={i} className="dht-poll-a">
                            <div className="dht-poll-bar" style={{ width: pct + '%' }} />
                            <div className="dht-poll-line">
                                <span>{String(text)}</span>
                                <span className="dht-poll-pct">
                                    {votes}
                                    {' ('}
                                    {pct}%)
                                </span>
                            </div>
                        </div>
                    );
                })}
            </div>
            <div className="dht-poll-foot">
                {totalVotes}
                {' votes'}
                {expires ? ' · ends ' + expires : ''}
            </div>
        </div>
    );
}

function renderVoiceIndicator(message: Message, context: RenderMessageContext) {
    // FIX: discord.js Collection.find takes a predicate but on Map it conflicts; iterate values explicitly.
    let audio: (Attachment & { duration_secs?: number; durationSecs?: number }) | null = null;
    if (message.attachments && typeof message.attachments.values === 'function') {
        for (const a of message.attachments.values()) {
            if (typeof a.contentType === 'string' && a.contentType.startsWith('audio/')) {
                audio = a;
                break;
            }
        }
    }
    // discord.js exposes the raw `duration_secs` as `duration`.
    const duration = audio?.duration || audio?.duration_secs || audio?.durationSecs;
    const waveformB64 = audio?.waveform;
    let waveformRects = null;
    let waveformWidth = 0;
    if (typeof waveformB64 === 'string' && waveformB64.length > 0 && waveformB64.length < 16384) {
        try {
            const buf = Buffer.from(waveformB64, 'base64');
            const bars = Array.from(buf).slice(0, 100);
            const max = bars.length ? Math.max(1, ...bars) : 1;
            waveformWidth = bars.length * 3;
            waveformRects = bars.map((b, i) => {
                const h = Math.max(2, (b / max) * 20);
                return <rect key={i} x={i * 3} y={(22 - h) / 2} width={2} height={h} rx={1} fill="#5865F2" />;
            });
        } catch (_e) {
            waveformRects = null;
        }
    }
    return (
        <div className="dht-voice">
            <span className="dht-voice-icon">🎤</span>
            <span className="dht-voice-label" data-i18n="voiceMessage">
                {t(context, 'voiceMessage', 'Voice message')}
            </span>
            {waveformRects && (
                <svg
                    xmlns="http://www.w3.org/2000/svg"
                    viewBox={`0 0 ${waveformWidth} 22`}
                    width={waveformWidth}
                    height={22}
                    className="dht-voice-wave"
                >
                    {waveformRects}
                </svg>
            )}
            {duration ? <span className="dht-voice-dur">{Math.round(duration)}s</span> : null}
        </div>
    );
}

/** Collections, arrays and plain dictionaries alike: callers pass discord.js structures or raw data. */
function toArray(maybeColl: any): any[] {
    if (!maybeColl) return [];
    if (Array.isArray(maybeColl)) return maybeColl;
    if (typeof maybeColl.values === 'function') return Array.from(maybeColl.values());
    if (typeof maybeColl === 'object') return Object.values(maybeColl);
    return [];
}

function renderSnapshots(
    snapshots: unknown,
    context: RenderMessageContext,
    depth = 0,
    source: string | null = null,
): ReactNode {
    const arr = toArray(snapshots);
    if (arr.length === 0 || depth >= 5) return null; // hard-cap at 5 levels
    return (
        <div className="dht-forwarded-wrap">
            {arr.map((snap, i) => {
                const m = snap.message || snap;
                // Discord deliberately hides who wrote a forwarded message, and the API
                // snapshot has no author. discord.js still builds each snapshot in the
                // source channel's message cache, so when the bot has the original
                // cached, the snapshot IS the original — author included, even from
                // another server. Only plain-object input, whose author the caller
                // supplied on purpose, may name one.
                const fromLibrary = isLibraryStructure(m);
                const author = fromLibrary ? null : m?.author?.displayName || m?.author?.username || null;
                const origin = author || source;
                const text = m?.content || '';
                const attachments = toArray(m?.attachments);
                const nested = toArray(m?.messageSnapshots);
                const embeds = toArray(m?.embeds);
                // Raw component shapes are not what the component renderer is written
                // for, so plain-object input keeps showing only what it showed before.
                const components = fromLibrary ? toArray(m?.components) : [];
                const stickers = toArray(m?.stickers).map((s) => ({
                    id: s.id,
                    name: s.name,
                    url: s.url || `https://media.discordapp.net/stickers/${s.id}.png`,
                    format: s.format,
                }));
                return (
                    <div key={i} className="dht-forwarded" data-depth={depth}>
                        <div className="dht-forwarded-head">
                            <span className="dht-forwarded-icon">↪</span>
                            {
                                // Without a known origin just say "Forwarded" rather than an
                                // unlocalised "Forwarded from Unknown".
                                origin ? (
                                    <span data-i18n="forwardedFrom">
                                        {t(context, 'forwardedFrom', 'Forwarded from')}
                                    </span>
                                ) : (
                                    <span data-i18n="forwardedMessage">
                                        {t(context, 'forwardedMessage', 'Forwarded')}
                                    </span>
                                )
                            }
                            {origin && <strong>{' ' + origin}</strong>}
                        </div>
                        {text && (
                            <div className="dht-forwarded-body">
                                <MessageContent content={text} context={{ ...context, type: RenderType.NORMAL }} />
                            </div>
                        )}
                        {
                            // discord.js attachments take the same path as a message's own, so
                            // saveImages and a custom resolveImageSrc archive forwarded images too
                            // instead of leaving them on Discord's expiring CDN links.
                            fromLibrary && attachments.length > 0 && (
                                <div className="dht-forwarded-media">
                                    <Attachments message={m} context={context} />
                                </div>
                            )
                        }
                        {!fromLibrary && attachments.length > 0 && (
                            <div className="dht-forwarded-attachments">
                                <strong>
                                    {'📎 '}
                                    {attachments.length}
                                    {' attachment'}
                                    {attachments.length !== 1 ? 's' : ''}:
                                </strong>
                                <ul>
                                    {attachments.map((a, ai) => {
                                        const safeUrl = safeHref(a.url);
                                        return (
                                            <li key={ai}>
                                                {a.contentType?.startsWith?.('image/') && a.url ? (
                                                    <img
                                                        src={safeUrl !== '#' ? safeUrl : ''}
                                                        alt={a.name || ''}
                                                        style={{
                                                            maxWidth: '200px',
                                                            borderRadius: '4px',
                                                            display: 'block',
                                                            margin: '4px 0',
                                                        }}
                                                    />
                                                ) : (
                                                    <a href={safeUrl} target="_blank" rel="noreferrer">
                                                        {a.name || 'attachment'}
                                                        {a.size ? ` (${Math.round(a.size / 1024)} KB)` : ''}
                                                    </a>
                                                )}
                                            </li>
                                        );
                                    })}
                                </ul>
                            </div>
                        )}
                        {stickers.length > 0 && renderStickers(stickers)}
                        {
                            // Forwarded embeds and components render in full, like Discord shows them.
                            fromLibrary && embeds.length > 0 && (
                                <div className="dht-forwarded-media">
                                    {embeds.map((embed, ei) => (
                                        <DiscordEmbed
                                            key={ei}
                                            embed={embed}
                                            context={{ ...context, index: ei, message: m }}
                                        />
                                    ))}
                                </div>
                            )
                        }
                        {!fromLibrary && embeds.length > 0 && (
                            <div className="dht-forwarded-embeds">
                                {'📑 '}
                                {embeds.length}
                                {' embed'}
                                {embeds.length !== 1 ? 's' : ''}
                            </div>
                        )}
                        {components.length > 0 && (
                            <div className="dht-forwarded-media">
                                <discord-attachments>
                                    {components.map((component, ci) => (
                                        <ComponentRow key={ci} id={ci} component={component} context={context} />
                                    ))}
                                </discord-attachments>
                            </div>
                        )}
                        {nested.length > 0 && renderSnapshots(nested, context, depth + 1)}
                    </div>
                );
            })}
        </div>
    );
}

const COMPONENT_TYPE_ACTION_ROW = 1;
const COMPONENT_TYPE_SECTION = 9;
const COMPONENT_TYPE_THUMBNAIL = 11;
const COMPONENT_TYPE_MEDIA_GALLERY = 12;
const COMPONENT_TYPE_FILE = 13;
const COMPONENT_TYPE_CONTAINER = 17;
const COMPONENT_TYPE_COLLAPSIBLE = 24;
const FLAG_IS_COMPONENTS_V2 = 1 << 15;

// Walks message.embeds and message.components to determine whether the message
// carries media or V2 containers — used to drive the filter checkboxes
// (data-has-image, data-has-attachment, data-has-embed, data-has-component-v2).
function detectMediaFlags(
    message: any,
    out = { hasImage: false, hasAttachment: false, hasEmbed: false, hasComponentV2: false },
    depth = 0,
) {
    // Direct attachments
    if (message.attachments && typeof message.attachments.values === 'function') {
        for (const a of message.attachments.values()) {
            out.hasAttachment = true;
            const ct = typeof a.contentType === 'string' ? a.contentType : '';
            if (ct.startsWith('image/') || ct.startsWith('video/')) out.hasImage = true;
        }
    }

    // Classic embeds
    if (Array.isArray(message.embeds)) {
        for (const e of message.embeds) {
            if (!e) continue;
            out.hasEmbed = true;
            if (e.image || e.thumbnail) out.hasImage = true;
            if (e.video && (e.video.url || e.video.proxyURL || e.video.proxy_url)) out.hasImage = true;
        }
    }

    // Components V2 — message-level flag and recursive walk
    const flags = typeof message.flags?.bitfield === 'number' ? message.flags.bitfield : 0;
    if (flags & FLAG_IS_COMPONENTS_V2) out.hasComponentV2 = true;

    const walk = (comp: LooseComponent | null | undefined): void => {
        if (!comp || typeof comp.type !== 'number') return;
        switch (comp.type) {
            case COMPONENT_TYPE_CONTAINER:
                out.hasComponentV2 = true;
                if (Array.isArray(comp.components)) for (const c of comp.components) walk(c);
                break;
            case COMPONENT_TYPE_SECTION:
                if (Array.isArray(comp.components)) for (const c of comp.components) walk(c);
                if (comp.accessory) walk(comp.accessory);
                break;
            case COMPONENT_TYPE_ACTION_ROW:
                if (Array.isArray(comp.components)) for (const c of comp.components) walk(c);
                break;
            case COMPONENT_TYPE_MEDIA_GALLERY:
                if (Array.isArray(comp.items) && comp.items.length > 0) out.hasImage = true;
                break;
            case COMPONENT_TYPE_THUMBNAIL:
                if (comp.media && (comp.media.url || comp.media.proxy_url || comp.media.proxyURL)) out.hasImage = true;
                break;
            case COMPONENT_TYPE_FILE:
                out.hasAttachment = true;
                if (
                    comp.file &&
                    typeof comp.file.url === 'string' &&
                    /\.(png|jpe?g|gif|webp|bmp|svg|mp4|webm|mov)(\?|$)/i.test(comp.file.url)
                )
                    out.hasImage = true;
                break;
            case COMPONENT_TYPE_COLLAPSIBLE:
                for (const item of componentField(comp, 'items') ?? []) for (const c of item?.components ?? []) walk(c);
                break;
            default:
                if (Array.isArray(comp.components)) for (const c of comp.components) walk(c);
                break;
        }
    };
    if (Array.isArray(message.components)) for (const c of message.components) walk(c);
    if (Array.isArray(message.embeds)) for (const e of message.embeds) for (const c of embedComponents(e)) walk(c);

    // What a forward carries counts for the "has image/attachment/embed" filters too.
    if (depth < 5) {
        for (const snap of toArray(message.messageSnapshots)) {
            const inner = snap?.message || snap;
            if (inner) detectMediaFlags(inner, out, depth + 1);
        }
    }

    return out;
}

type SlashCommandData = {
    cmd: string;
    opts: { name: string; value: string; type: number | null }[];
    by: string;
    byId: string;
};

// Loose: hosts attach `interactionOptions` themselves, and option data is raw.
function buildSlashCommandData(message: any): SlashCommandData | null {
    const interaction = message?.interaction;
    const metadata = message?.interactionMetadata;
    const optsRaw = message?.interactionOptions || interaction?.options;
    if (!interaction && !metadata) return null;

    let cmdParts = [interaction?.commandName || metadata?.name || '?'];
    let valueOpts = Array.isArray(optsRaw) ? optsRaw : [];

    // Walk subcommand-group → subcommand nesting.
    for (let i = 0; i < 2; i++) {
        if (valueOpts.length === 1 && valueOpts[0] && (valueOpts[0].type === 1 || valueOpts[0].type === 2)) {
            cmdParts.push(valueOpts[0].name);
            valueOpts = Array.isArray(valueOpts[0].options) ? valueOpts[0].options : [];
        }
    }
    valueOpts = valueOpts.filter((o) => o && !o.focused);

    const triggeredBy = metadata?.user || interaction?.user || null;
    const opts = valueOpts.map((o) => ({
        name: String(o.name ?? ''),
        value: o.value == null ? '' : String(o.value),
        type: typeof o.type === 'number' ? o.type : null,
    }));

    return {
        cmd: '/' + cmdParts.filter(Boolean).join(' '),
        opts,
        by: triggeredBy ? triggeredBy.displayName || triggeredBy.username || triggeredBy.id || '' : '',
        byId: triggeredBy ? triggeredBy.id || '' : '',
    };
}

type EditHistoryEntry = { content?: string; editedAt?: Date | string };

function renderEditHistory(history: EditHistoryEntry[], context: RenderMessageContext) {
    // Optional feature — host bot may attach `message.editHistory: [{content, editedAt}, …]`
    return (
        <details className="dht-edit-history">
            <summary data-i18n="editHistoryTitle">{t(context, 'editHistoryTitle', 'Edit history')}</summary>
            <ol>
                {history.map((entry, i) => {
                    const when =
                        entry.editedAt instanceof Date
                            ? entry.editedAt.toISOString()
                            : typeof entry.editedAt === 'string'
                              ? entry.editedAt
                              : '';
                    return (
                        <li key={i}>
                            {when && (
                                <time dateTime={when}>
                                    {t(context, 'editHistoryAt', 'at')} {when}
                                </time>
                            )}
                            <div>{String(entry.content || '')}</div>
                        </li>
                    );
                })}
            </ol>
        </details>
    );
}
