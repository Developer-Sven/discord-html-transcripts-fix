"use strict";
var __createBinding = (this && this.__createBinding) || (Object.create ? (function(o, m, k, k2) {
    if (k2 === undefined) k2 = k;
    var desc = Object.getOwnPropertyDescriptor(m, k);
    if (!desc || ("get" in desc ? !m.__esModule : desc.writable || desc.configurable)) {
      desc = { enumerable: true, get: function() { return m[k]; } };
    }
    Object.defineProperty(o, k2, desc);
}) : (function(o, m, k, k2) {
    if (k2 === undefined) k2 = k;
    o[k2] = m[k];
}));
var __setModuleDefault = (this && this.__setModuleDefault) || (Object.create ? (function(o, v) {
    Object.defineProperty(o, "default", { enumerable: true, value: v });
}) : function(o, v) {
    o["default"] = v;
});
var __importStar = (this && this.__importStar) || (function () {
    var ownKeys = function(o) {
        ownKeys = Object.getOwnPropertyNames || function (o) {
            var ar = [];
            for (var k in o) if (Object.prototype.hasOwnProperty.call(o, k)) ar[ar.length] = k;
            return ar;
        };
        return ownKeys(o);
    };
    return function (mod) {
        if (mod && mod.__esModule) return mod;
        var result = {};
        if (mod != null) for (var k = ownKeys(mod), i = 0; i < k.length; i++) if (k[i] !== "default") __createBinding(result, mod, k[i]);
        __setModuleDefault(result, mod);
        return result;
    };
})();
Object.defineProperty(exports, "__esModule", { value: true });
exports.default = SystemMessage;
exports.Highlight = Highlight;
exports.JoinMessage = JoinMessage;
const jsx_runtime_1 = require("react/jsx-runtime");
const i18n_1 = require("../../utils/i18n");
const discord_js_1 = require("discord.js");
const utils_1 = require("../../utils/utils");
const content_1 = __importStar(require("./content"));
async function SystemMessage({ message, context }) {
    const author = message.author;
    const authorName = author?.displayName ?? author?.username ?? 'Unknown';
    const color = message.member?.roles?.color?.hexColor;
    const authorId = author?.id;
    const ctx = context || {};
    // Preformatted for the same reason as in message.js: skyra only formats real
    // Date objects, and an attribute always arrives as a string — so an ISO value
    // was rendered verbatim. This also keeps system messages worded like the
    // regular ones (today / yesterday / full date).
    const ts = (0, utils_1.formatMessageTimestamp)(message.createdAt, ctx.timestampFormat, (0, i18n_1.t)(ctx, 'yesterdayAt', 'Yesterday at {time}'));
    switch (message.type) {
        case discord_js_1.MessageType.RecipientAdd:
        case discord_js_1.MessageType.UserJoin:
            return ((0, jsx_runtime_1.jsx)("discord-system-message", { id: `m-${message.id}`, timestamp: ts, type: "join", children: (0, jsx_runtime_1.jsx)(JoinMessage, { member: message.member, fallbackUser: author, actor: message.actor, guild: message.guild, seed: message.id, context: ctx }) }, message.id));
        case discord_js_1.MessageType.ChannelPinnedMessage: {
            const refId = message.reference?.messageId;
            // Discord renders this as: "{user} pinned {a message} to this channel."
            // where "a message" is the clickable jump link. The i18n key `pinned`
            // accepts a `{message}` placeholder; if absent (legacy dict), we fall
            // back to flat text + a trailing " (jump)".
            const template = (0, i18n_1.t)(ctx, 'pinned', 'pinned {message} to this channel.');
            const linkLabel = (0, i18n_1.t)(ctx, 'pinnedLink', 'a message');
            const linkEl = refId ? ((0, jsx_runtime_1.jsx)("i", { "data-goto": refId, className: "dht-jump", role: "button", tabIndex: 0, children: linkLabel })) : ((0, jsx_runtime_1.jsx)("strong", { children: linkLabel }));
            const parts = template.includes('{message}') ? template.split('{message}') : null;
            return ((0, jsx_runtime_1.jsx)("discord-system-message", { id: `m-${message.id}`, timestamp: ts, type: "pin", children: parts ? ((0, jsx_runtime_1.jsxs)(jsx_runtime_1.Fragment, { children: [(0, jsx_runtime_1.jsx)(Highlight, { color: color, userId: authorId, children: authorName }), ' ', parts[0], linkEl, parts[1]] })) : ((0, jsx_runtime_1.jsxs)(jsx_runtime_1.Fragment, { children: [(0, jsx_runtime_1.jsx)(Highlight, { color: color, userId: authorId, children: authorName }), ' ', (0, jsx_runtime_1.jsx)("span", { "data-i18n": "pinned", children: template }), refId ? ((0, jsx_runtime_1.jsx)("i", { "data-goto": refId, className: "dht-jump", role: "button", tabIndex: 0, children: ' (jump)' })) : null] })) }, message.id));
        }
        case discord_js_1.MessageType.GuildBoost:
        case discord_js_1.MessageType.GuildBoostTier1:
        case discord_js_1.MessageType.GuildBoostTier2:
        case discord_js_1.MessageType.GuildBoostTier3:
            return ((0, jsx_runtime_1.jsxs)("discord-system-message", { id: `m-${message.id}`, timestamp: ts, type: "boost", children: [(0, jsx_runtime_1.jsx)(Highlight, { color: color, userId: authorId, children: authorName }), ' ', (0, jsx_runtime_1.jsx)("span", { "data-i18n": "boosted", children: (0, i18n_1.t)(ctx, 'boosted', 'boosted the server!') })] }, message.id));
        case discord_js_1.MessageType.ThreadStarterMessage:
        case discord_js_1.MessageType.ThreadCreated: {
            const refId = message.reference?.messageId;
            const label = message.content || 'New thread';
            return ((0, jsx_runtime_1.jsxs)("discord-system-message", { id: `m-${message.id}`, timestamp: ts, type: "thread", children: [(0, jsx_runtime_1.jsx)(Highlight, { color: color, userId: authorId, children: authorName }), ' ', (0, jsx_runtime_1.jsx)("span", { "data-i18n": "threadStarted", children: (0, i18n_1.t)(ctx, 'threadStarted', 'started a thread:') }), ' ', refId ? ((0, jsx_runtime_1.jsx)("i", { "data-goto": refId, className: "dht-jump", role: "button", tabIndex: 0, children: label })) : ((0, jsx_runtime_1.jsx)("i", { children: label }))] }, message.id));
        }
        case discord_js_1.MessageType.ChannelNameChange:
            return ((0, jsx_runtime_1.jsxs)("discord-system-message", { id: `m-${message.id}`, timestamp: ts, type: "edit", children: [(0, jsx_runtime_1.jsx)(Highlight, { color: color, userId: authorId, children: authorName }), ' ', (0, jsx_runtime_1.jsx)("span", { "data-i18n": "changedChannelName", children: (0, i18n_1.t)(ctx, 'changedChannelName', 'changed the channel name:') }), ' ', (0, jsx_runtime_1.jsx)("strong", { children: message.content })] }, message.id));
        case discord_js_1.MessageType.ChannelIconChange:
            return ((0, jsx_runtime_1.jsxs)("discord-system-message", { id: `m-${message.id}`, timestamp: ts, type: "edit", children: [(0, jsx_runtime_1.jsx)(Highlight, { color: color, userId: authorId, children: authorName }), ' ', (0, jsx_runtime_1.jsx)("span", { "data-i18n": "changedChannelIcon", children: (0, i18n_1.t)(ctx, 'changedChannelIcon', 'changed the channel icon.') })] }, message.id));
        case discord_js_1.MessageType.ChatInputCommand:
        case discord_js_1.MessageType.ContextMenuCommand: {
            const cmd = message.interaction?.commandName ? '/' + message.interaction.commandName : 'a command';
            return ((0, jsx_runtime_1.jsxs)("discord-system-message", { id: `m-${message.id}`, timestamp: ts, type: "call", children: [(0, jsx_runtime_1.jsx)(Highlight, { color: color, userId: authorId, children: authorName }), ' ', (0, jsx_runtime_1.jsx)("span", { "data-i18n": "usedCommand", children: (0, i18n_1.t)(ctx, 'usedCommand', 'used') }), " ", (0, jsx_runtime_1.jsx)("strong", { children: cmd })] }, message.id));
        }
        case discord_js_1.MessageType.Call:
            return ((0, jsx_runtime_1.jsxs)("discord-system-message", { id: `m-${message.id}`, timestamp: ts, type: "call", children: [(0, jsx_runtime_1.jsx)(Highlight, { color: color, userId: authorId, children: authorName }), ' ', (0, jsx_runtime_1.jsx)("span", { "data-i18n": "startedCall", children: (0, i18n_1.t)(ctx, 'startedCall', 'started a call.') })] }, message.id));
        case discord_js_1.MessageType.ChannelFollowAdd: {
            const followText = (0, i18n_1.t)(ctx, 'addedFollow', 'added {target} to follow this channel.');
            const parts = followText.split('{target}');
            return ((0, jsx_runtime_1.jsxs)("discord-system-message", { id: `m-${message.id}`, timestamp: ts, type: "edit", children: [(0, jsx_runtime_1.jsx)(Highlight, { color: color, userId: authorId, children: authorName }), ' ', parts[0], (0, jsx_runtime_1.jsxs)("span", { className: "dht-mention dht-mention--channel", children: ["#", message.content || 'channel'] }), parts[1] || ''] }, message.id));
        }
        case discord_js_1.MessageType.RecipientRemove:
            return ((0, jsx_runtime_1.jsxs)("discord-system-message", { id: `m-${message.id}`, timestamp: ts, type: "leave", children: [(0, jsx_runtime_1.jsx)(Highlight, { color: color, userId: authorId, children: authorName }), ' ', (0, jsx_runtime_1.jsx)("span", { "data-i18n": "left", children: (0, i18n_1.t)(ctx, 'left', 'left.') })] }, message.id));
        case discord_js_1.MessageType.AutoModerationAction: {
            // Discord packs detail into the first embed: rule_name, matched_keyword, action_type, channel_id
            const e = message.embeds?.[0];
            const fields = Array.isArray(e?.fields) ? e.fields : [];
            const ruleName = fields.find((f) => /rule_name|rule name/i.test(f.name))?.value || e?.title || '';
            const matchedKeyword = fields.find((f) => /matched_keyword|keyword/i.test(f.name))?.value || '';
            const action = fields.find((f) => /action_type|action/i.test(f.name))?.value || '';
            const blocked = e?.description || '';
            const channelField = fields.find((f) => /channel/i.test(f.name))?.value;
            // A bare id in today's payloads; tolerate the <#id> mention form as well.
            const channelId = channelField
                ? (String(channelField).match(/\d{17,20}/)?.[0] ?? String(channelField))
                : null;
            // The raw `<#id>` mention syntax used to be printed verbatim; name the
            // channel when this server knows it.
            const automodChannel = channelId ? message.guild?.channels?.cache?.get(channelId) : null;
            return ((0, jsx_runtime_1.jsxs)("discord-system-message", { id: `m-${message.id}`, timestamp: ts, type: "boost", children: [(0, jsx_runtime_1.jsx)("span", { "data-i18n": "autoModBlocked", children: (0, i18n_1.t)(ctx, 'autoModBlocked', 'AutoMod blocked a message.') }), ruleName && ((0, jsx_runtime_1.jsxs)("span", { className: "dht-automod-rule", children: [' · Rule: ', (0, jsx_runtime_1.jsx)("strong", { children: ruleName })] })), action && ((0, jsx_runtime_1.jsxs)("span", { className: "dht-automod-rule", children: [' · Action: ', action] })), matchedKeyword && ((0, jsx_runtime_1.jsxs)("span", { className: "dht-automod-rule", children: [' · Matched: ', (0, jsx_runtime_1.jsx)("code", { children: matchedKeyword })] })), blocked && (0, jsx_runtime_1.jsx)("blockquote", { className: "dht-automod-content", children: blocked }), channelId && ((0, jsx_runtime_1.jsxs)("span", { className: "dht-automod-rule", children: [' · In #', (!(0, utils_1.isHiddenChannel)(automodChannel) && automodChannel?.name) || channelId] }))] }, message.id));
        }
        case discord_js_1.MessageType.StageStart:
            return ((0, jsx_runtime_1.jsxs)("discord-system-message", { id: `m-${message.id}`, timestamp: ts, type: "call", children: [(0, jsx_runtime_1.jsx)(Highlight, { color: color, userId: authorId, children: authorName }), ' started a stage: ', (0, jsx_runtime_1.jsx)("strong", { children: message.content || '' })] }, message.id));
        case discord_js_1.MessageType.StageEnd:
            return ((0, jsx_runtime_1.jsxs)("discord-system-message", { id: `m-${message.id}`, timestamp: ts, type: "leave", children: [(0, jsx_runtime_1.jsx)(Highlight, { color: color, userId: authorId, children: authorName }), ' ended the stage.'] }, message.id));
        case discord_js_1.MessageType.StageSpeaker:
            return ((0, jsx_runtime_1.jsxs)("discord-system-message", { id: `m-${message.id}`, timestamp: ts, type: "call", children: [(0, jsx_runtime_1.jsx)(Highlight, { color: color, userId: authorId, children: authorName }), ' is now a speaker.'] }, message.id));
        case discord_js_1.MessageType.StageRaiseHand:
            return ((0, jsx_runtime_1.jsxs)("discord-system-message", { id: `m-${message.id}`, timestamp: ts, type: "call", children: [(0, jsx_runtime_1.jsx)(Highlight, { color: color, userId: authorId, children: authorName }), ' requested to speak.'] }, message.id));
        case discord_js_1.MessageType.StageTopic:
            return ((0, jsx_runtime_1.jsxs)("discord-system-message", { id: `m-${message.id}`, timestamp: ts, type: "edit", children: [(0, jsx_runtime_1.jsx)(Highlight, { color: color, userId: authorId, children: authorName }), ' changed the stage topic: ', (0, jsx_runtime_1.jsx)("strong", { children: message.content || '' })] }, message.id));
        case discord_js_1.MessageType.GuildApplicationPremiumSubscription:
            return ((0, jsx_runtime_1.jsxs)("discord-system-message", { id: `m-${message.id}`, timestamp: ts, type: "boost", children: [(0, jsx_runtime_1.jsx)(Highlight, { color: color, userId: authorId, children: authorName }), ' subscribed ', (0, jsx_runtime_1.jsx)("strong", { children: message.applicationId ? `app ${message.applicationId}` : 'an app' }), ' to this server.'] }, message.id));
        case discord_js_1.MessageType.RoleSubscriptionPurchase: {
            const roleName = message.roleSubscriptionData?.tierName || message.content || 'a role';
            return ((0, jsx_runtime_1.jsxs)("discord-system-message", { id: `m-${message.id}`, timestamp: ts, type: "boost", children: [(0, jsx_runtime_1.jsx)(Highlight, { color: color, userId: authorId, children: authorName }), ' ', (0, i18n_1.t)(ctx, 'roleSubPurchased', 'subscribed to {role}!').replace('{role}', () => roleName)] }, message.id));
        }
        case discord_js_1.MessageType.GuildIncidentReportRaid:
        case discord_js_1.MessageType.GuildIncidentReportFalseAlarm:
        case discord_js_1.MessageType.GuildIncidentAlertModeEnabled:
        case discord_js_1.MessageType.GuildIncidentAlertModeDisabled:
            return ((0, jsx_runtime_1.jsx)("discord-system-message", { id: `m-${message.id}`, timestamp: ts, type: "boost", children: (0, jsx_runtime_1.jsx)("span", { "data-i18n": "serverAlert", children: (0, i18n_1.t)(ctx, 'serverAlert', 'Server safety alert.') }) }, message.id));
        case discord_js_1.MessageType.PollResult:
            return ((0, jsx_runtime_1.jsx)("discord-system-message", { id: `m-${message.id}`, timestamp: ts, type: "edit", children: (0, jsx_runtime_1.jsx)("span", { "data-i18n": "pollEnded", children: (0, i18n_1.t)(ctx, 'pollEnded', 'A poll ended.') }) }, message.id));
        // These render through the normal pipeline
        case discord_js_1.MessageType.Default:
        case discord_js_1.MessageType.Reply:
            return undefined;
        // A type without its own wording here — Server Discovery notices, invite
        // reminders, premium upsells, purchase notifications, or anything Discord adds
        // later. Dropping it left a silent gap in the record; a neutral line keeps it,
        // with whatever text Discord sent, and names the type on hover.
        default: {
            const typeName = typeof discord_js_1.MessageType[message.type] === 'string' ? discord_js_1.MessageType[message.type] : null;
            return ((0, jsx_runtime_1.jsxs)("discord-system-message", { id: `m-${message.id}`, timestamp: ts, type: "alert", title: typeName ? `${typeName} (${message.type})` : `type ${message.type}`, "data-system-type": message.type, children: [(0, jsx_runtime_1.jsx)("span", { "data-i18n": "systemMessage", children: (0, i18n_1.t)(ctx, 'systemMessage', 'System message') }), message.content && ((0, jsx_runtime_1.jsxs)(jsx_runtime_1.Fragment, { children: [': ', (0, jsx_runtime_1.jsx)(content_1.default, { content: message.content, context: { ...ctx, type: content_1.RenderType.NORMAL } })] }))] }, message.id));
        }
    }
}
function Highlight({ children, color, userId }) {
    const safe = typeof color === 'string' && /^#[0-9a-fA-F]{3,8}$/.test(color) ? color : 'white';
    const props = { style: { color: safe } };
    // Wire up the user popup the same way mentions and message authors do.
    if (typeof userId === 'string' && userId) {
        props.className = 'dht-sys-author';
        props['data-mention-type'] = 'user';
        props['data-mention-id'] = userId;
    }
    return (0, jsx_runtime_1.jsx)("i", { ...props, children: children });
}
const allJoinMessages = [
    '{user} just joined the server - glhf!',
    '{user} just joined. Everyone, look busy!',
    '{user} just joined. Can I get a heal?',
    '{user} joined your party.',
    '{user} joined. You must construct additional pylons.',
    'Ermagherd. {user} is here.',
    'Welcome, {user}. Stay awhile and listen.',
    'Welcome, {user}. We were expecting you ( ͡° ͜ʖ ͡°)',
    'Welcome, {user}. We hope you brought pizza.',
    'Welcome {user}. Leave your weapons by the door.',
    'A wild {user} appeared.',
    'Swoooosh. {user} just landed.',
    'Brace yourselves {user} just joined the server.',
    '{user} just joined. Hide your bananas.',
    '{user} just arrived. Seems OP - please nerf.',
    '{user} just slid into the server.',
    'A {user} has spawned in the server.',
    'Big {user} showed up!',
    "Where's {user}? In the server!",
    '{user} hopped into the server. Kangaroo!!',
    '{user} just showed up. Hold my beer.',
    'Challenger approaching - {user} has appeared!',
    "It's a bird! It's a plane! Nevermind, it's just {user}.",
    "It's {user}! Praise the sun! \\\\[T]/",
    'Never gonna give {user} up. Never gonna let {user} down.',
    'Ha! {user} has joined! You activated my trap card!',
    'Cheers, love! {user} is here!',
    'Hey! Listen! {user} has joined!',
    "We've been expecting you {user}",
    "It's dangerous to go alone, take {user}!",
    "{user} has joined the server! It's super effective!",
    '{user} is here, as the prophecy foretold.',
    "{user} has arrived. Party's over.",
    'Ready player {user}',
    '{user} is here to kick butt and chew bubblegum. And {user} is all out of gum.',
    "Hello. Is it {user} you're looking for?",
];
// Deterministic — seed off message.id so the message text stays stable across re-renders.
function pickJoinMessage(seed) {
    if (!seed)
        return allJoinMessages[0];
    try {
        // Hash snowflake → index. BigInt safe for snowflakes.
        let n = 0;
        for (let i = 0; i < seed.length; i++)
            n = (n * 31 + seed.charCodeAt(i)) >>> 0;
        return allJoinMessages[n % allJoinMessages.length];
    }
    catch (_e) {
        return allJoinMessages[0];
    }
}
function JoinMessage({ member, fallbackUser, actor, guild, seed, context, }) {
    const template = pickJoinMessage(seed);
    const uid = member?.id || fallbackUser?.id;
    const joined = template
        .split('{user}')
        .flatMap((item, i) => [
        item,
        (0, jsx_runtime_1.jsx)(Highlight, { color: member?.roles?.color?.hexColor, userId: uid, children: member?.nickname ?? fallbackUser.displayName ?? fallbackUser.username }, i),
    ])
        .slice(0, -1);
    // Discord names who added a bot in `actor` (discord.js 14.29).
    if (!actor?.id || actor.id === uid)
        return joined;
    const actorMember = guild?.members?.cache?.get(actor.id);
    const [before, after = ''] = (0, i18n_1.t)(context, 'addedBy', 'added by {user}').split('{user}');
    return [
        ...joined,
        ` (${before}`,
        (0, jsx_runtime_1.jsx)(Highlight, { color: actorMember?.roles?.color?.hexColor, userId: actor.id, children: actorMember?.nickname ?? actor.displayName ?? actor.username }, "actor"),
        `${after})`,
    ];
}
//# sourceMappingURL=systemMessage.js.map