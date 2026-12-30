import type { ReactNode } from 'react';
import type { ASTNode, SingleASTNode } from 'simple-markdown';
import type { RenderMessageContext } from '../context';
import { t } from '../../utils/i18n';
import parse from 'discord-markdown-parser';
import { ChannelType } from 'discord.js';
import { truncateText, safeHref, isHiddenChannel, safeColor, parseDiscordEmoji } from '../../utils/utils';
import { DiscordHighlightedCode } from './components/DiscordHighlightedCode';

export enum RenderType {
    EMBED,
    REPLY,
    NORMAL,
    WEBHOOK,
}

export type RenderContentContext = RenderMessageContext & {
    type: RenderType;
    _internal?: {
        largeEmojis?: boolean;
    };
};

/** A node of the parsed markdown; what it holds besides its type depends on that type. */
type AstNode = SingleASTNode;
type ParseMode = 'normal' | 'extended';

function hexToRgba(hex: unknown, alpha: number): string | undefined {
    if (typeof hex !== 'string') return undefined;
    let h = hex.replace(/^#/, '');
    if (h.length === 3)
        h = h
            .split('')
            .map((c) => c + c)
            .join('');
    if (!/^[0-9a-fA-F]{6}$/.test(h)) return undefined;
    const r = parseInt(h.slice(0, 2), 16);
    const g = parseInt(h.slice(2, 4), 16);
    const b = parseInt(h.slice(4, 6), 16);
    return `rgba(${r},${g},${b},${alpha})`;
}

// discord-markdown-parser ends a text node before every character outside
// [0-9A-Za-z] and whitespace, and it counts UTF-16 code units. A character outside
// the Basic Multilingual Plane — fancy-font letters, rare CJK, symbols — therefore
// arrives as two text nodes holding one lone surrogate half each, and encoding the
// page turned every half into U+FFFD. Adjacent text nodes are joined again, which
// also stops non-ASCII text from becoming one node (and one markup separator) per
// character. Plain text content is all that is merged; nothing else changes.
function mergeTextNodes(nodes: AstNode[]): AstNode[] {
    if (!Array.isArray(nodes)) return nodes;
    const out: AstNode[] = [];
    for (const node of nodes) {
        if (Array.isArray(node)) {
            // The parser nests lists; the renderer walks them the same way.
            out.push(mergeTextNodes(node) as unknown as AstNode);
            continue;
        }
        if (!node || typeof node !== 'object') {
            out.push(node);
            continue;
        }
        const previous = out[out.length - 1];
        if (
            node.type === 'text' &&
            typeof node.content === 'string' &&
            previous &&
            !Array.isArray(previous) &&
            previous.type === 'text' &&
            typeof previous.content === 'string'
        ) {
            out[out.length - 1] = { ...previous, content: previous.content + node.content };
            continue;
        }
        const merged = { ...node };
        if (Array.isArray(node.content)) merged.content = mergeTextNodes(node.content);
        if (Array.isArray(node.items)) merged.items = mergeTextNodes(node.items);
        out.push(merged);
    }
    return out.flatMap(splitTimestamps);
}

// Discord's short styles `s` and `S` are newer than discord-markdown-parser 1.3.1,
// which leaves them as text: "<t:1700000000:s>" showed up as typed.
function splitTimestamps(node: AstNode): AstNode[] {
    if (node?.type !== 'text' || typeof node.content !== 'string' || !node.content.includes('<t:')) return [node];
    // The capture groups make split() return text, seconds, style, text, …
    const parts = node.content.split(/<t:(-?\d{1,17}):([sS])>/);
    const out = [];
    for (let i = 0; i < parts.length; i += 3) {
        if (parts[i]) out.push({ ...node, content: parts[i] });
        if (i + 2 < parts.length) out.push({ type: 'timestamp', timestamp: parts[i + 1], format: parts[i + 2] });
    }
    return out;
}

function parseMarkdown(source: string, mode: ParseMode): AstNode[] {
    const parsed = parse(source, mode);
    return mergeTextNodes(Array.isArray(parsed) ? parsed : [parsed]);
}

// Discord-specific block-level markdown that discord-markdown-parser misses in inline mode.
// Run BEFORE the parser, extract heading/subtext lines, parse the rest, splice back together.
const HEADING_RE = /^(#{1,3})\s+(.+?)\s*$/;
const SUBTEXT_RE = /^-#\s+(.+?)\s*$/;

function preParseDiscord(content: string, mode: ParseMode): AstNode[] {
    if (!content || typeof content !== 'string') return [];
    const lines = content.split('\n');
    const nodes = [];
    let inlineBuffer = '';
    let codeFenceActive: { lang: string; lines: string[] } | null = null; // {lang, lines}

    const flushInline = () => {
        if (!inlineBuffer) return;
        nodes.push(...parseMarkdown(inlineBuffer, mode));
        inlineBuffer = '';
    };

    for (let i = 0; i < lines.length; i++) {
        const line = lines[i];

        // Code fence — close only on `^\s*\`\`\`\s*$` (Discord-style: triple-backticks alone on line)
        if (codeFenceActive) {
            if (/^\s*```\s*$/.test(line)) {
                nodes.push({
                    type: 'codeBlock',
                    lang: codeFenceActive.lang || '',
                    content: codeFenceActive.lines.join('\n'),
                });
                codeFenceActive = null;
            } else {
                codeFenceActive.lines.push(line);
            }
            continue;
        }
        const fenceMatch = line.match(/^```([a-zA-Z0-9_+-]*)\s*$/);
        if (fenceMatch) {
            flushInline();
            codeFenceActive = { lang: fenceMatch[1]!, lines: [] };
            continue;
        }

        const h = line.match(HEADING_RE);
        if (h) {
            flushInline();
            const level = h[1].length;
            nodes.push({ type: 'heading', level, content: parseMarkdown(h[2], mode) });
            continue;
        }

        const s = line.match(SUBTEXT_RE);
        if (s) {
            flushInline();
            nodes.push({ type: 'subtext', content: parseMarkdown(s[1], mode) });
            continue;
        }

        if (inlineBuffer) inlineBuffer += '\n';
        inlineBuffer += line;
    }
    if (codeFenceActive) {
        // unclosed fence — flush as text-ish
        inlineBuffer +=
            '```' + (codeFenceActive.lang ? codeFenceActive.lang : '') + '\n' + codeFenceActive.lines.join('\n');
    }
    flushInline();
    return nodes;
}

/**
 * Renders discord markdown content
 * @param content - The content to render
 * @param context - The context to render the content in
 */
export default async function MessageContent({ content, context }: { content: string; context: RenderContentContext }) {
    if (context.type === RenderType.REPLY && content.length > 180) {
        // Not through the middle of a surrogate pair: half of one cannot be encoded.
        content = truncateText(content, 180) + '...';
    }
    const mode = context.type === RenderType.EMBED || context.type === RenderType.WEBHOOK ? 'extended' : 'normal';
    // REPLY mode is always inline-only (heading inside a reply preview makes no sense).
    // For all other modes (NORMAL/EMBED/WEBHOOK) we pre-process headings/subtext/code-fences
    // so they render correctly even though discord-markdown-parser is inline-only.
    const parsed = context.type === RenderType.REPLY ? parseMarkdown(content, mode) : preParseDiscord(content, mode);

    const nodes = Array.isArray(parsed) ? parsed : [parsed];
    const isOnlyEmojis = nodes.every(
        (node) =>
            ['emoji', 'twemoji'].includes(node.type) || (node.type === 'text' && node.content.trim().length === 0),
    );
    if (isOnlyEmojis) {
        const emojis = nodes.filter((node) => ['emoji', 'twemoji'].includes(node.type));
        if (emojis.length <= 25) {
            context._internal = { largeEmojis: true };
        }
    }
    return <MessageASTNodes nodes={nodes} context={context} />;
}

async function MessageASTNodes({ nodes, context }: { nodes: ASTNode; context: RenderContentContext }) {
    if (Array.isArray(nodes)) {
        return (
            <>
                {nodes.map((node, i) => (
                    <MessageSingleASTNode key={i} node={node} context={context} />
                ))}
            </>
        );
    }
    return <MessageSingleASTNode node={nodes} context={context} />;
}

export async function MessageSingleASTNode({
    node,
    context,
}: {
    node: AstNode;
    context: RenderContentContext;
}): Promise<ReactNode> {
    if (!node) return null;
    try {
        return await renderASTNode(node, context);
    } catch (err) {
        console.warn('[discord-html-transcripts-fix] AST node render failed:', err);
        try {
            if (typeof node.content === 'string') return node.content;
            if (Array.isArray(node.content)) return <MessageASTNodes nodes={node.content} context={context} />;
        } catch (_e) {}
        return null;
    }
}

const GUIDE_LABELS: Record<string, string> = {
    guide: 'Server Guide',
    browse: 'Channels & Roles',
    customize: 'Customize',
    welcome: 'Welcome',
    'linked-roles': 'Linked Roles',
    home: 'Home',
    members: 'Members',
    emoji: 'Emoji',
    soundboard: 'Soundboard',
    shop: 'Shop',
    events: 'Events',
    channel: 'Channels',
};

async function renderASTNode(node: AstNode, context: RenderContentContext): Promise<ReactNode> {
    const type = node.type;
    switch (type) {
        case 'text':
            return node.content;
        case 'link':
            return (
                <discord-link href={safeHref(node.target)}>
                    <MessageASTNodes nodes={node.content} context={context} />
                </discord-link>
            );
        case 'url':
        case 'autolink':
            return (
                <discord-link href={safeHref(node.target)} target="_blank" rel="noreferrer">
                    <MessageASTNodes nodes={node.content} context={context} />
                </discord-link>
            );
        case 'blockQuote':
            if (context.type === RenderType.REPLY) {
                return <MessageASTNodes nodes={node.content} context={context} />;
            }
            return (
                <discord-quote>
                    <MessageASTNodes nodes={node.content} context={context} />
                </discord-quote>
            );
        case 'br':
        case 'newline':
            if (context.type === RenderType.REPLY) return ' ';
            return <br />;

        // Headings: #/##/### in Discord. The discord-markdown-parser doesn't emit these
        // in inline mode, so preParseDiscord extracts them before the parser sees them.
        case 'heading': {
            const level = Math.max(1, Math.min(3, node.level || 1));
            const Tag = level === 1 ? 'h1' : level === 2 ? 'h2' : 'h3';
            return (
                <Tag className={`dht-heading dht-heading-${level}`}>
                    <MessageASTNodes nodes={node.content} context={context} />
                </Tag>
            );
        }
        // Subtext: lines starting with `-# ` are small/dim text
        case 'subtext':
            return (
                <small className="dht-subtext">
                    <MessageASTNodes nodes={node.content} context={context} />
                </small>
            );

        case 'channel': {
            const id = node.id;
            if (typeof id === 'string' && /^[a-z][a-z-]*$/.test(id)) {
                const label = GUIDE_LABELS[id] || id;
                return <span className="dht-mention dht-mention--channel">{'#' + label}</span>;
            }
            const channel = await Promise.resolve(context.callbacks.resolveChannel(id)).catch(() => null);
            const name = isHiddenChannel(channel)
                ? t(context, 'noAccess', 'No access')
                : channel
                  ? channel.isDMBased()
                      ? 'DM Channel'
                      : channel.name
                  : `unknown-${(id || '').slice(-6)}`;
            return (
                <span className="dht-mention dht-mention--channel" data-mention-type="channel" data-mention-id={id}>
                    {'#' + name}
                </span>
            );
        }

        case 'role': {
            const id = node.id;
            const role = await Promise.resolve(context.callbacks.resolveRole(id)).catch(() => null);
            const name = role?.name ?? `role-${(id || '').slice(-6)}`;
            const color =
                role?.hexColor && role.hexColor !== '#000000' ? safeColor(role.hexColor, undefined) : undefined;
            const bg = color ? hexToRgba(color, 0.18) : undefined;
            const style = color ? { color, backgroundColor: bg, borderColor: hexToRgba(color, 0.45) } : undefined;
            return (
                <span
                    className="dht-mention dht-mention--role"
                    data-mention-type="role"
                    data-mention-id={id}
                    style={style}
                >
                    {'@' + name}
                </span>
            );
        }

        case 'user': {
            const id = node.id;
            const user = await Promise.resolve(context.callbacks.resolveUser(id)).catch(() => null);
            const name = user
                ? (user.displayName ?? user.username ?? `user-${(id || '').slice(-6)}`)
                : `user-${(id || '').slice(-6)}`;
            return (
                <span className="dht-mention dht-mention--user" data-mention-type="user" data-mention-id={id}>
                    {'@' + name}
                </span>
            );
        }

        case 'slashCommand':
        case 'command': {
            const name = node.name || node.content || 'command';
            return <span className="dht-mention dht-mention--command">{'/' + String(name)}</span>;
        }

        case 'guildNavigation': {
            const id = node.id || node.content || 'guide';
            const label = GUIDE_LABELS[id] || id;
            return <span className="dht-mention dht-mention--channel">{'#' + label}</span>;
        }

        case 'here':
        case 'everyone':
            return <span className="dht-mention dht-mention--role dht-mention--highlight">{'@' + type}</span>;

        case 'codeBlock':
            if (context.type !== RenderType.REPLY) {
                return <DiscordHighlightedCode language={node.lang} content={node.content} />;
            }
            return <code className="dht-inline-code">{node.content}</code>;
        case 'inlineCode':
            return <code className="dht-inline-code">{node.content}</code>;

        case 'em':
            return (
                <em>
                    <MessageASTNodes nodes={node.content} context={context} />
                </em>
            );
        case 'strong':
            return (
                <strong>
                    <MessageASTNodes nodes={node.content} context={context} />
                </strong>
            );
        case 'underline':
            return (
                <u>
                    <MessageASTNodes nodes={node.content} context={context} />
                </u>
            );
        case 'strikethrough':
            return (
                <s>
                    <MessageASTNodes nodes={node.content} context={context} />
                </s>
            );
        case 'emoticon':
            return typeof node.content === 'string' ? (
                node.content
            ) : (
                <MessageASTNodes nodes={node.content} context={context} />
            );
        case 'spoiler':
            return (
                <span className="discord-spoiler">
                    <MessageASTNodes nodes={node.content} context={context} />
                </span>
            );

        case 'emoji':
        case 'twemoji': {
            const url = parseDiscordEmoji(node as { id?: string; name?: string; animated?: boolean });
            const jumbo = context._internal?.largeEmojis;
            return (
                <img
                    className={jumbo ? 'dht-emoji dht-emoji--jumbo' : 'dht-emoji'}
                    src={url}
                    alt={node.name || ''}
                    draggable={false}
                />
            );
        }

        case 'timestamp': {
            const raw = node.timestamp;
            let dateMs = NaN;
            if (typeof raw === 'number') {
                dateMs = raw < 1e12 ? raw * 1000 : raw;
            } else if (typeof raw === 'string') {
                const n = parseInt(raw, 10);
                if (Number.isFinite(n)) dateMs = n < 1e12 ? n * 1000 : n;
            }
            const dt = new Date(dateMs);
            if (!Number.isFinite(dt.getTime())) return <span className="dht-timestamp">—</span>;
            const fmt = formatTimestamp(dt, node.format);
            return (
                <time className="dht-timestamp" dateTime={dt.toISOString()} title={dt.toISOString()}>
                    {fmt}
                </time>
            );
        }

        default:
            return typeof node.content === 'string' ? (
                node.content
            ) : (
                <MessageASTNodes nodes={node.content} context={context} />
            );
    }
}

function formatTimestamp(dt: Date, format: unknown): string {
    // Discord formats: t (short time), T (long time), d (short date), D (long date), f (short datetime), F (long datetime), R (relative)
    try {
        if (format === 'R') {
            const diff = (dt.getTime() - Date.now()) / 1000;
            const abs = Math.abs(diff);
            const past = diff < 0;
            const pluralize = (n: number, unit: string) =>
                Math.round(n) + ' ' + unit + (Math.round(n) !== 1 ? 's' : '');
            let val;
            if (abs < 60) val = pluralize(abs, 'second');
            else if (abs < 3600) val = pluralize(abs / 60, 'minute');
            else if (abs < 86400) val = pluralize(abs / 3600, 'hour');
            else if (abs < 2592000) val = pluralize(abs / 86400, 'day');
            else if (abs < 31536000) val = pluralize(abs / 2592000, 'month');
            else val = pluralize(abs / 31536000, 'year');
            return past ? `${val} ago` : `in ${val}`;
        }
        switch (format) {
            case 't':
                return dt.toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit' });
            case 'T':
                return dt.toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit', second: '2-digit' });
            case 'd':
                return dt.toLocaleDateString('en-US', { day: '2-digit', month: '2-digit', year: 'numeric' });
            case 'D':
                return dt.toLocaleDateString('en-US', { day: 'numeric', month: 'long', year: 'numeric' });
            case 's':
                return dt.toLocaleString('en-US', {
                    day: '2-digit',
                    month: '2-digit',
                    year: 'numeric',
                    hour: '2-digit',
                    minute: '2-digit',
                });
            case 'S':
                return dt.toLocaleString('en-US', {
                    day: '2-digit',
                    month: '2-digit',
                    year: 'numeric',
                    hour: '2-digit',
                    minute: '2-digit',
                    second: '2-digit',
                });
            case 'F':
                return dt.toLocaleString('en-US', {
                    weekday: 'long',
                    day: 'numeric',
                    month: 'long',
                    year: 'numeric',
                    hour: '2-digit',
                    minute: '2-digit',
                });
            case 'f':
            default:
                return dt.toLocaleString('en-US', {
                    day: 'numeric',
                    month: 'long',
                    year: 'numeric',
                    hour: '2-digit',
                    minute: '2-digit',
                });
        }
    } catch (_e) {
        return dt.toISOString();
    }
}

export function getChannelType(channelType: ChannelType): 'channel' | 'voice' | 'thread' | 'forum' {
    switch (channelType) {
        case ChannelType.GuildCategory:
        case ChannelType.GuildAnnouncement:
        case ChannelType.GuildText:
        case ChannelType.DM:
            return 'channel';
        case ChannelType.GuildVoice:
        case ChannelType.GuildStageVoice:
            return 'voice';
        case ChannelType.AnnouncementThread:
        case ChannelType.PublicThread:
        case ChannelType.PrivateThread:
            return 'thread';
        case ChannelType.GuildForum:
            return 'forum';
        default:
            return 'channel';
    }
}
