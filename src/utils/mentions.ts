import type { Channel, Message } from 'discord.js';
import { componentField, embedComponents } from './utils';

const MAX_DEPTH = 8;

function listOf(value: any): any[] {
    if (!value) return [];
    if (Array.isArray(value)) return value;
    return typeof value.values === 'function' ? Array.from(value.values()) : [];
}

/**
 * The ids of every user, role and channel that the rendered text of a transcript
 * mentions. `message.mentions` is not enough: Discord leaves it empty for a message
 * sent or edited with `allowedMentions: { parse: [] }`, for text inside embeds, and
 * for forwarded text, while the pill is rendered all the same.
 */
export function collectMentions(
    messages: Message[],
    channel?: Channel | null,
): { users: Set<string>; roles: Set<string>; channels: Set<string> } {
    const found = { users: new Set<string>(), roles: new Set<string>(), channels: new Set<string>() };

    const text = (value: unknown): void => {
        if (typeof value !== 'string' || !value.includes('<')) return;
        // Mentions inside code are shown as typed, never as a pill.
        const visible = value.replace(/```[\s\S]*?```/g, ' ').replace(/`[^`\n]*`/g, ' ');
        for (const [, kind, id] of visible.matchAll(/<(@!?|@&|#)(\d{17,20})>/g)) {
            (kind === '#' ? found.channels : kind === '@&' ? found.roles : found.users).add(id);
        }
    };

    const component = (value: any, depth = 0): void => {
        if (!value || depth > MAX_DEPTH) return;
        text(componentField(value, 'content'));
        for (const child of listOf(componentField(value, 'components'))) component(child, depth + 1);
        // The rows of a collapsible hold components of their own; media gallery items do not.
        for (const item of listOf(componentField(value, 'items'))) component(item, depth + 1);
        component(componentField(value, 'accessory'), depth + 1);
    };

    // Loose: also raw snapshots, and embeds of every supported discord.js.
    const visit = (message: any, depth = 0): void => {
        if (!message || depth > 5) return;
        text(message.content);
        for (const embed of listOf(message.embeds)) {
            text(embed?.description);
            for (const field of listOf(embed?.fields)) text(field?.value);
            for (const child of embedComponents(embed)) component(child);
        }
        for (const child of listOf(message.components)) component(child);
        for (const snapshot of listOf(message.messageSnapshots)) visit(snapshot?.message || snapshot, depth + 1);
        text(message.thread?.lastMessage?.content);
    };

    for (const message of messages) {
        try {
            visit(message);
        } catch (err) {
            // A malformed message costs its own popups, not those of every other one.
            console.warn('[discord-html-transcripts-fix] could not read the mentions of message', message?.id, err);
        }
    }
    text((channel as { topic?: unknown } | null | undefined)?.topic);
    return found;
}
