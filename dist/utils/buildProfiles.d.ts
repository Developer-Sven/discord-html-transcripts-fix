import type { Channel, Message } from 'discord.js';
import type { RenderCallbacks } from '../generator/context';
export type Profile = {
    author: string;
    avatar?: string;
    roleColor?: string | null;
    roleIcon?: string;
    roleName?: string;
    bot?: boolean;
    verified?: boolean;
};
type RoleSummary = {
    id: string;
    name: string;
    color: string | null;
    position: number;
};
/** Everything the popups, the participants list and the filters of the page read. */
export type TranscriptPeople = {
    profiles: Record<string, Profile>;
    users: Record<string, {
        id: string;
        username: string;
        displayName: string;
        globalName: string | null;
        avatar: string | null;
        bannerColor: string | null;
        bot: boolean;
        system: boolean;
        verifiedBot: boolean;
        flags: string[];
        joinedAt: string | null;
        createdAt: string | null;
        roles: RoleSummary[];
        highestRole: {
            name: string;
            color: string;
        } | null;
        /** Only mentioned, without a message of their own. */
        mentionOnly?: boolean;
    }>;
    roles: Record<string, RoleSummary & {
        hoist: boolean;
        mentionable: boolean;
        memberCount: number | null;
        managed: boolean;
    }>;
    channels: Record<string, {
        id: string;
        name: string;
        type: number;
        parent: string | null;
        topic: string | null;
        nsfw: boolean;
    }>;
};
/**
 * Backwards compatible: returns the profile dict used by <discord-mention> web components.
 */
export declare function buildProfiles(messages: Message[]): Promise<Record<string, Profile>>;
/**
 * Backwards compatible: returns extended users/roles/channels.
 */
export declare function buildExtendedContext(messages: Message[], channel?: Channel | null): Promise<Pick<TranscriptPeople, 'users' | 'roles' | 'channels'>>;
/**
 * Single-pass collector — builds the legacy `profiles` dict AND the extended
 * users/roles/channels dicts in one go (saves an O(n) pass for big tickets).
 *
 * With `callbacks` the users, roles and channels that only the text mentions are
 * resolved too, so every pill has something to show when it is clicked.
 */
export declare function buildAllContext(messages: Message[], channel?: Channel | null, callbacks?: RenderCallbacks, { fetchMembers }?: {
    fetchMembers?: boolean;
}): Promise<TranscriptPeople>;
export {};
