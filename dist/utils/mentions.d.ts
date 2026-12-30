import type { Channel, Message } from 'discord.js';
export declare function collectMentions(messages: Message[], channel?: Channel | null): {
    users: Set<string>;
    roles: Set<string>;
    channels: Set<string>;
};
