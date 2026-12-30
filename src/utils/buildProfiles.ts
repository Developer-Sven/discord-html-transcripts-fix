import type { Awaitable, Channel, Guild, GuildBasedChannel, GuildMember, Message, Role, User } from 'discord.js';
import type { RenderCallbacks } from '../generator/context';
import { UserFlags } from 'discord.js';
import { isHiddenChannel, isLibraryStructure } from './utils';
import { collectMentions } from './mentions';

// Anyone can paste hundreds of made-up ids into a ticket. Each one costs a request on
// a tightly limited route, so only this many members are asked for, a few at a time;
// users beyond that still get a popup, without nickname and roles.
const MAX_MEMBER_FETCHES = 50;
const USER_LOOKUPS_AT_ONCE = 5;

export type Profile = {
    author: string;
    avatar?: string;
    roleColor?: string | null;
    roleIcon?: string;
    roleName?: string;
    bot?: boolean;
    verified?: boolean;
};

type RoleSummary = { id: string; name: string; color: string | null; position: number };

/** Everything the popups, the participants list and the filters of the page read. */
export type TranscriptPeople = {
    profiles: Record<string, Profile>;
    users: Record<
        string,
        {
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
            highestRole: { name: string; color: string } | null;
            /** Only mentioned, without a message of their own. */
            mentionOnly?: boolean;
        }
    >;
    roles: Record<
        string,
        RoleSummary & { hoist: boolean; mentionable: boolean; memberCount: number | null; managed: boolean }
    >;
    channels: Record<
        string,
        { id: string; name: string; type: number; parent: string | null; topic: string | null; nsfw: boolean }
    >;
};

/**
 * Backwards compatible: returns the profile dict used by <discord-mention> web components.
 */
export async function buildProfiles(messages: Message[]): Promise<Record<string, Profile>> {
    const { profiles } = await buildAllContext(messages, null);
    return profiles;
}

/**
 * Backwards compatible: returns extended users/roles/channels.
 */
export async function buildExtendedContext(
    messages: Message[],
    channel?: Channel | null,
): Promise<Pick<TranscriptPeople, 'users' | 'roles' | 'channels'>> {
    const { users, roles, channels } = await buildAllContext(messages, channel);
    return { users, roles, channels };
}

/**
 * Single-pass collector — builds the legacy `profiles` dict AND the extended
 * users/roles/channels dicts in one go (saves an O(n) pass for big tickets).
 *
 * With `callbacks` the users, roles and channels that only the text mentions are
 * resolved too, so every pill has something to show when it is clicked.
 */
export async function buildAllContext(
    messages: Message[],
    channel?: Channel | null,
    callbacks?: RenderCallbacks,
    { fetchMembers = false }: { fetchMembers?: boolean } = {},
): Promise<TranscriptPeople> {
    const profiles: TranscriptPeople['profiles'] = {};
    const users: TranscriptPeople['users'] = {};
    const roles: TranscriptPeople['roles'] = {};
    const channels: TranscriptPeople['channels'] = {};

    // FIX: previous version was `!channel.isDMBased && !channel.isDMBased()`
    // which is always false (isDMBased is a truthy function reference).
    const guild: Guild | null =
        channel && typeof channel.isDMBased === 'function' && !channel.isDMBased() ? channel.guild : null;

    // id -> 'member' | 'bare': whether the entry was built from the guild member.
    const userState = new Map<string, 'member' | 'bare'>();
    const seenRoleIds = new Set<string>();
    const seenChannelIds = new Set<string>();

    const includeRole = (role: Role | null | undefined): void => {
        const roleId = role?.id;
        if (!roleId || seenRoleIds.has(roleId)) return;
        seenRoleIds.add(roleId);
        roles[roleId] = {
            id: role.id,
            name: role.name,
            color: role.hexColor && role.hexColor !== '#000000' ? role.hexColor : null,
            position: role.position,
            hoist: role.hoist,
            mentionable: role.mentionable,
            memberCount: typeof role.members?.size === 'number' ? role.members.size : null,
            managed: role.managed,
        };
    };
    const includeRoleFromGuild = (roleId: string): void => {
        if (guild && roleId) includeRole(guild.roles.cache.get(roleId));
    };

    const includeChannel = (ch: GuildBasedChannel | null | undefined): void => {
        const channelId = ch?.id;
        if (!channelId || seenChannelIds.has(channelId) || isHiddenChannel(ch)) return;
        seenChannelIds.add(channelId);
        channels[channelId] = {
            id: ch.id,
            name: ch.name,
            type: ch.type,
            parent: ch.parent && !isHiddenChannel(ch.parent) ? ch.parent.name : null,
            topic: 'topic' in ch && typeof ch.topic === 'string' ? ch.topic : null,
            nsfw: 'nsfw' in ch ? !!ch.nsfw : false,
        };
    };
    const includeChannelFromGuild = (channelId: string): void => {
        if (guild && channelId) includeChannel(guild.channels.cache.get(channelId));
    };

    // Plain-object input may carry dates as strings; discord.js gives Dates.
    const isoDate = (value: unknown): string | null => {
        const date =
            value instanceof Date
                ? value
                : typeof value === 'string' || typeof value === 'number'
                  ? new Date(value)
                  : null;
        return date && !Number.isNaN(date.getTime()) ? date.toISOString() : null;
    };

    const includeUser = (member: GuildMember | null | undefined, author: User | null | undefined): void => {
        const id = author?.id;
        if (!id) return;
        // The first sighting must not decide: a user seen first without their
        // member (a mention, a command, a forward) would otherwise keep a profile
        // without nickname, roles and color for the whole transcript.
        const state = userState.get(id);
        if (state === 'member' || (state === 'bare' && !member)) return;
        userState.set(id, member ? 'member' : 'bare');
        try {
            buildUser(id, member, author);
            return;
        } catch (err) {
            // One malformed user must not cost every other profile in the transcript.
            console.warn(
                `[discord-html-transcripts-fix] could not build the profile of user ${id}${member ? ' from their guild member' : ''}:`,
                err,
            );
        }
        // A broken member — discord.js' role getters throw when the @everyone role
        // is not cached, for one — still leaves the user's own name and avatar.
        if (member && !profiles[id]) {
            try {
                buildUser(id, null, author);
            } catch (err) {
                console.warn(`[discord-html-transcripts-fix] could not build the profile of user ${id}:`, err);
            }
        }
    };

    // discord.js gives a method; a user serialised with toJSON() carries the URL itself.
    const avatarOf = (subject: any, size: number): string | undefined =>
        typeof subject?.displayAvatarURL === 'function'
            ? subject.displayAvatarURL({ size, forceStatic: true })
            : typeof subject?.displayAvatarURL === 'string'
              ? subject.displayAvatarURL
              : undefined;

    const buildUser = (id: string, member: GuildMember | null | undefined, author: User): void => {
        // Compute member roles first so we can derive the name color from the
        // highest *listed* role (top of the role list), matching how Discord
        // colors usernames. Falls back to displayHexColor (highest *colored*
        // role) and finally to null.
        const memberRoles =
            member && member.roles && member.roles.cache
                ? Array.from(member.roles.cache.values())
                      .filter((r) => r.id !== guild?.id)
                      .sort((a, b) => b.position - a.position)
                : [];
        for (const r of memberRoles) includeRoleFromGuild(r.id);

        const topRoleHex = memberRoles[0]?.hexColor;
        const displayHex = member?.displayHexColor;
        const effectiveColor =
            topRoleHex && topRoleHex !== '#000000'
                ? topRoleHex
                : displayHex && displayHex !== '#000000'
                  ? displayHex
                  : null;

        // legacy profile (used by <discord-mention>)
        //
        // forceStatic: Discord CDN returns HTTP 415 for `.gif` on some animated
        // avatar hashes (commonly bot avatars whose animation was removed but
        // whose hash still carries the `a_` prefix). The static variant (.webp
        // or .png) always works, so render avatars as static in transcripts.
        // Avatars in a historical archive don't gain much from being animated.
        const profile = {
            author: member?.nickname ?? author.displayName ?? author.username,
            avatar: avatarOf(member, 64) ?? avatarOf(author, 64),
            roleColor: effectiveColor,
            roleIcon: member?.roles?.icon?.iconURL?.() ?? undefined,
            roleName: member?.roles?.hoist?.name ?? undefined,
            bot: !!author.bot,
            verified: author.flags?.has?.(UserFlags.VerifiedBot) ?? false,
        };

        // Collect user flag names (Staff, Partner, HypeSquad…)
        const flagNames: string[] = [];
        if (author.flags && typeof author.flags.has === 'function' && UserFlags) {
            for (const flagName of Object.keys(UserFlags)) {
                // Filter out numeric reverse-lookups
                if (/^\d+$/.test(flagName)) continue;
                // `None` (0) exists since discord-api-types 0.38.64. Every user "has"
                // it, which put a "None" badge on every profile card.
                const flag = UserFlags[flagName as keyof typeof UserFlags];
                if (!flag) continue;
                try {
                    if (author.flags.has(flag)) flagNames.push(flagName);
                } catch (_e) {
                    /* ignore unknown flag */
                }
            }
        }

        const user = {
            id,
            username: author.username,
            displayName: member?.nickname || author.displayName || author.username,
            globalName: author.globalName || null,
            avatar: avatarOf(member, 128) || avatarOf(author, 128) || null,
            bannerColor: effectiveColor,
            bot: !!author.bot,
            system: !!author.system,
            verifiedBot: flagNames.includes('VerifiedBot'),
            flags: flagNames,
            joinedAt: isoDate(member?.joinedAt),
            createdAt: isoDate(author.createdAt),
            roles: memberRoles.map((r) => ({
                id: r.id,
                name: r.name,
                color: r.hexColor && r.hexColor !== '#000000' ? r.hexColor : null,
                position: r.position,
            })),
            highestRole: memberRoles[0] ? { name: memberRoles[0].name, color: memberRoles[0].hexColor } : null,
        };
        // Both at once, so a failure above never leaves half an entry behind.
        profiles[id] = profile;
        users[id] = user;
    };

    const collect = (message: any): void => {
        if (message.author) includeUser(message.member, message.author);
        // Who added a bot, on its join message (discord.js 14.29).
        if (message.actor) includeUser(guild?.members?.cache?.get(message.actor.id) ?? null, message.actor);
        if (message.interaction?.user) {
            // FIX: try to find a member object for this user from later messages (interaction user may have authored their own messages elsewhere).
            const memberMatch =
                message.interaction.member || message.mentions?.members?.get?.(message.interaction.user.id) || null;
            includeUser(memberMatch, message.interaction.user);
        }
        if (message.thread?.lastMessage?.author) {
            includeUser(message.thread.lastMessage.member, message.thread.lastMessage.author);
        }
        if (message.mentions) {
            if (message.mentions.users) {
                for (const [uid, u] of message.mentions.users) {
                    const member = message.mentions.members?.get?.(uid) || null;
                    includeUser(member, u);
                }
            }
            if (message.mentions.roles) {
                for (const [rid] of message.mentions.roles) includeRoleFromGuild(rid);
            }
            if (message.mentions.channels) {
                for (const [cid] of message.mentions.channels) includeChannelFromGuild(cid);
            }
        }
        // Authors of forwarded snapshots — from plain-object input only, exactly
        // as the renderer names them. Discord hides who wrote a forward, and a
        // discord.js snapshot of a message the bot has cached is that cached
        // original, author included (see renderSnapshots).
        // messageSnapshots is a discord.js Collection, not an array.
        const snaps = message.messageSnapshots;
        const snapList = !snaps
            ? []
            : Array.isArray(snaps)
              ? snaps
              : typeof snaps.values === 'function'
                ? Array.from(snaps.values())
                : [];
        for (const snap of snapList) {
            // Raw payloads nest the snapshot under `message`, like the renderer reads it.
            const snapMessage = snap?.message || snap;
            if (!snapMessage || isLibraryStructure(snapMessage)) continue;
            includeUser(null, snapMessage.author);
        }
    };

    for (const message of messages) {
        try {
            collect(message);
        } catch (err) {
            // A malformed message costs its own entries, not every profile.
            console.warn('[discord-html-transcripts-fix] could not collect the profiles of message', message?.id, err);
        }
    }

    if (callbacks) await includeMentions(callbacks);

    // What the text mentions beyond `message.mentions`. One failure must cost its own
    // popup only, and a mention nobody can resolve keeps the name on its pill.
    async function includeMentions(resolve: RenderCallbacks): Promise<void> {
        const found = collectMentions(messages, channel);
        const settle = <T>(answer: Awaitable<T>): Promise<T | null> => Promise.resolve(answer).catch(() => null);
        let memberFetches = 0;
        const mentionUser = async (id: string): Promise<void> => {
            if (userState.get(id) === 'member') return;
            const known = userState.has(id);
            let member = guild?.members?.cache?.get(id) ?? null;
            // Asked for only when no message brought the user along. The
            // member carries the user, so the pill needs no request of its own then.
            if (
                !member &&
                !known &&
                fetchMembers &&
                memberFetches < MAX_MEMBER_FETCHES &&
                typeof guild?.members?.fetch === 'function'
            ) {
                memberFetches++;
                member = await settle(guild.members.fetch(id));
            }
            if (known && !member) return;
            const user = (await settle(resolve.resolveUser(id))) ?? member?.user;
            if (!user) return;
            includeUser(member, user);
            // Mentioned, but without a message of their own: no entry in the participants list.
            if (!known && users[id]) users[id].mentionOnly = true;
        };
        const mentionRole = async (id: string): Promise<void> => {
            if (!seenRoleIds.has(id)) includeRole(await settle(resolve.resolveRole(id)));
        };
        const mentionChannel = async (id: string): Promise<void> => {
            if (seenChannelIds.has(id)) return;
            const ch = (await settle(resolve.resolveChannel(id))) as GuildBasedChannel | null;
            // Only this server's: a popup never tells about a channel of another one.
            if (guild && ch && (ch.guildId ?? ch.guild?.id) === guild.id) includeChannel(ch);
        };
        const attempt =
            (run: (id: string) => Promise<void>) =>
            async (id: string): Promise<void> => {
                try {
                    await run(id);
                } catch (err) {
                    console.warn(`[discord-html-transcripts-fix] could not describe the mention of ${id}:`, err);
                }
            };
        const waiting = found.users.values(); // one iterator, shared by all workers
        const lookUpUsers = async () => {
            for (const id of waiting) await attempt(mentionUser)(id);
        };
        await Promise.all([
            ...Array.from({ length: USER_LOOKUPS_AT_ONCE }, lookUpUsers),
            ...Array.from(found.roles, attempt(mentionRole)),
            ...Array.from(found.channels, attempt(mentionChannel)),
        ]);
    }

    return { profiles, users, roles, channels };
}
