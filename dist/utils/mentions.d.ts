import type { Channel, Message } from 'discord.js';
/**
 * The ids of every user, role and channel that the rendered text of a transcript
 * mentions. `message.mentions` is not enough: Discord leaves it empty for a message
 * sent or edited with `allowedMentions: { parse: [] }`, for text inside embeds, and
 * for forwarded text, while the pill is rendered all the same.
 */
export declare function collectMentions(messages: Message[], channel?: Channel | null): {
    users: Set<string>;
    roles: Set<string>;
    channels: Set<string>;
};
