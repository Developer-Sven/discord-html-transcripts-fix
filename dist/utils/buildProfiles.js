"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.buildProfiles = buildProfiles;
exports.buildExtendedContext = buildExtendedContext;
exports.buildAllContext = buildAllContext;
const discord_js_1 = require("discord.js");
const utils_1 = require("./utils");
const mentions_1 = require("./mentions");
// Anyone can paste hundreds of made-up ids into a ticket. Each one costs a request on
// a tightly limited route, so only this many members are asked for, a few at a time;
// users beyond that still get a popup, without nickname and roles.
const MAX_MEMBER_FETCHES = 50;
const USER_LOOKUPS_AT_ONCE = 5;
/**
 * Backwards compatible: returns the profile dict used by <discord-mention> web components.
 */
async function buildProfiles(messages) {
    const { profiles } = await buildAllContext(messages, null);
    return profiles;
}
/**
 * Backwards compatible: returns extended users/roles/channels.
 */
async function buildExtendedContext(messages, channel) {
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
async function buildAllContext(messages, channel, callbacks, { fetchMembers = false } = {}) {
    const profiles = {};
    const users = {};
    const roles = {};
    const channels = {};
    // FIX: previous version was `!channel.isDMBased && !channel.isDMBased()`
    // which is always false (isDMBased is a truthy function reference).
    const guild = channel && typeof channel.isDMBased === 'function' && !channel.isDMBased() ? channel.guild : null;
    // id -> 'member' | 'bare': whether the entry was built from the guild member.
    const userState = new Map();
    const seenRoleIds = new Set();
    const seenChannelIds = new Set();
    const includeRole = (role) => {
        const roleId = role?.id;
        if (!roleId || seenRoleIds.has(roleId))
            return;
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
    const includeRoleFromGuild = (roleId) => {
        if (guild && roleId)
            includeRole(guild.roles.cache.get(roleId));
    };
    const includeChannel = (ch) => {
        const channelId = ch?.id;
        if (!channelId || seenChannelIds.has(channelId) || (0, utils_1.isHiddenChannel)(ch))
            return;
        seenChannelIds.add(channelId);
        channels[channelId] = {
            id: ch.id,
            name: ch.name,
            type: ch.type,
            parent: ch.parent && !(0, utils_1.isHiddenChannel)(ch.parent) ? ch.parent.name : null,
            topic: 'topic' in ch && typeof ch.topic === 'string' ? ch.topic : null,
            nsfw: 'nsfw' in ch ? !!ch.nsfw : false,
        };
    };
    const includeChannelFromGuild = (channelId) => {
        if (guild && channelId)
            includeChannel(guild.channels.cache.get(channelId));
    };
    // Plain-object input may carry dates as strings; discord.js gives Dates.
    const isoDate = (value) => {
        const date = value instanceof Date
            ? value
            : typeof value === 'string' || typeof value === 'number'
                ? new Date(value)
                : null;
        return date && !Number.isNaN(date.getTime()) ? date.toISOString() : null;
    };
    const includeUser = (member, author) => {
        const id = author?.id;
        if (!id)
            return;
        // The first sighting must not decide: a user seen first without their
        // member (a mention, a command, a forward) would otherwise keep a profile
        // without nickname, roles and color for the whole transcript.
        const state = userState.get(id);
        if (state === 'member' || (state === 'bare' && !member))
            return;
        userState.set(id, member ? 'member' : 'bare');
        try {
            buildUser(id, member, author);
            return;
        }
        catch (err) {
            // One malformed user must not cost every other profile in the transcript.
            console.warn(`[discord-html-transcripts-fix] could not build the profile of user ${id}${member ? ' from their guild member' : ''}:`, err);
        }
        // A broken member — discord.js' role getters throw when the @everyone role
        // is not cached, for one — still leaves the user's own name and avatar.
        if (member && !profiles[id]) {
            try {
                buildUser(id, null, author);
            }
            catch (err) {
                console.warn(`[discord-html-transcripts-fix] could not build the profile of user ${id}:`, err);
            }
        }
    };
    // discord.js gives a method; a user serialised with toJSON() carries the URL itself.
    const avatarOf = (subject, size) => typeof subject?.displayAvatarURL === 'function'
        ? subject.displayAvatarURL({ size, forceStatic: true })
        : typeof subject?.displayAvatarURL === 'string'
            ? subject.displayAvatarURL
            : undefined;
    const buildUser = (id, member, author) => {
        // Compute member roles first so we can derive the name color from the
        // highest *listed* role (top of the role list), matching how Discord
        // colors usernames. Falls back to displayHexColor (highest *colored*
        // role) and finally to null.
        const memberRoles = member && member.roles && member.roles.cache
            ? Array.from(member.roles.cache.values())
                .filter((r) => r.id !== guild?.id)
                .sort((a, b) => b.position - a.position)
            : [];
        for (const r of memberRoles)
            includeRoleFromGuild(r.id);
        const topRoleHex = memberRoles[0]?.hexColor;
        const displayHex = member?.displayHexColor;
        const effectiveColor = topRoleHex && topRoleHex !== '#000000'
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
            verified: author.flags?.has?.(discord_js_1.UserFlags.VerifiedBot) ?? false,
        };
        // Collect user flag names (Staff, Partner, HypeSquad…)
        const flagNames = [];
        if (author.flags && typeof author.flags.has === 'function' && discord_js_1.UserFlags) {
            for (const flagName of Object.keys(discord_js_1.UserFlags)) {
                // Filter out numeric reverse-lookups
                if (/^\d+$/.test(flagName))
                    continue;
                // `None` (0) exists since discord-api-types 0.38.64. Every user "has"
                // it, which put a "None" badge on every profile card.
                const flag = discord_js_1.UserFlags[flagName];
                if (!flag)
                    continue;
                try {
                    if (author.flags.has(flag))
                        flagNames.push(flagName);
                }
                catch (_e) {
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
    const collect = (message) => {
        if (message.author)
            includeUser(message.member, message.author);
        // Who added a bot, on its join message (discord.js 14.29).
        if (message.actor)
            includeUser(guild?.members?.cache?.get(message.actor.id) ?? null, message.actor);
        if (message.interaction?.user) {
            // FIX: try to find a member object for this user from later messages (interaction user may have authored their own messages elsewhere).
            const memberMatch = message.interaction.member || message.mentions?.members?.get?.(message.interaction.user.id) || null;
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
                for (const [rid] of message.mentions.roles)
                    includeRoleFromGuild(rid);
            }
            if (message.mentions.channels) {
                for (const [cid] of message.mentions.channels)
                    includeChannelFromGuild(cid);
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
            if (!snapMessage || (0, utils_1.isLibraryStructure)(snapMessage))
                continue;
            includeUser(null, snapMessage.author);
        }
    };
    for (const message of messages) {
        try {
            collect(message);
        }
        catch (err) {
            // A malformed message costs its own entries, not every profile.
            console.warn('[discord-html-transcripts-fix] could not collect the profiles of message', message?.id, err);
        }
    }
    if (callbacks)
        await includeMentions(callbacks);
    // What the text mentions beyond `message.mentions`. One failure must cost its own
    // popup only, and a mention nobody can resolve keeps the name on its pill.
    async function includeMentions(resolve) {
        const found = (0, mentions_1.collectMentions)(messages, channel);
        const settle = (answer) => Promise.resolve(answer).catch(() => null);
        let memberFetches = 0;
        const mentionUser = async (id) => {
            if (userState.get(id) === 'member')
                return;
            const known = userState.has(id);
            let member = guild?.members?.cache?.get(id) ?? null;
            // Asked for only when no message brought the user along. The
            // member carries the user, so the pill needs no request of its own then.
            if (!member &&
                !known &&
                fetchMembers &&
                memberFetches < MAX_MEMBER_FETCHES &&
                typeof guild?.members?.fetch === 'function') {
                memberFetches++;
                member = await settle(guild.members.fetch(id));
            }
            if (known && !member)
                return;
            const user = (await settle(resolve.resolveUser(id))) ?? member?.user;
            if (!user)
                return;
            includeUser(member, user);
            // Mentioned, but without a message of their own: no entry in the participants list.
            if (!known && users[id])
                users[id].mentionOnly = true;
        };
        const mentionRole = async (id) => {
            if (!seenRoleIds.has(id))
                includeRole(await settle(resolve.resolveRole(id)));
        };
        const mentionChannel = async (id) => {
            if (seenChannelIds.has(id))
                return;
            const ch = (await settle(resolve.resolveChannel(id)));
            // Only this server's: a popup never tells about a channel of another one.
            if (guild && ch && (ch.guildId ?? ch.guild?.id) === guild.id)
                includeChannel(ch);
        };
        const attempt = (run) => async (id) => {
            try {
                await run(id);
            }
            catch (err) {
                console.warn(`[discord-html-transcripts-fix] could not describe the mention of ${id}:`, err);
            }
        };
        const waiting = found.users.values(); // one iterator, shared by all workers
        const lookUpUsers = async () => {
            for (const id of waiting)
                await attempt(mentionUser)(id);
        };
        await Promise.all([
            ...Array.from({ length: USER_LOOKUPS_AT_ONCE }, lookUpUsers),
            ...Array.from(found.roles, attempt(mentionRole)),
            ...Array.from(found.channels, attempt(mentionChannel)),
        ]);
    }
    return { profiles, users, roles, channels };
}
//# sourceMappingURL=buildProfiles.js.map