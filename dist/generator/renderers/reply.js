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
exports.default = MessageReply;
const jsx_runtime_1 = require("react/jsx-runtime");
const i18n_1 = require("../../utils/i18n");
const discord_js_1 = require("discord.js");
const content_1 = __importStar(require("./content"));
const utils_1 = require("../../utils/utils");
async function MessageReply({ message, context }) {
    // A forward carries a message reference too (type Forward). It is rendered from
    // its snapshots, not as a reply; treating it as one put a "Message could not be
    // loaded." reply bar on every forwarded message.
    if (!message.reference || (0, utils_1.isForwardMessage)(message))
        return null;
    const isCrossGuild = message.reference.guildId !== message.guild?.id;
    // Cross-guild reply: show a placeholder pill instead of silently dropping.
    if (isCrossGuild) {
        return ((0, jsx_runtime_1.jsx)("discord-reply", { slot: "reply", server: true, children: (0, jsx_runtime_1.jsx)("em", { "data-i18n": "crossServerReply", children: (0, i18n_1.t)(context, 'crossServerReply', 'Message from another server') }) }));
    }
    const referencedId = message.reference.messageId;
    const referencedMessage = context.messages.find((m) => m.id === referencedId);
    if (!referencedMessage)
        return (0, jsx_runtime_1.jsx)("discord-reply", { slot: "reply", children: "Message could not be loaded." });
    const isCrossPost = referencedMessage.reference &&
        !(0, utils_1.isForwardMessage)(referencedMessage) &&
        referencedMessage.reference.guildId !== message.guild?.id;
    const isCommand = !!referencedMessage.interaction;
    // Special-case: replying to a forwarded-only / Components-V2-only message has empty content
    const hasContent = !!referencedMessage.content;
    // messageSnapshots is a discord.js Collection (size), not an array (length).
    // discord.js before 14.16 has none at all; the forward flag still says what it is.
    const snapshots = referencedMessage.messageSnapshots;
    const snapshotCount = snapshots?.size ?? snapshots?.length ?? 0;
    const hasSnapshot = snapshotCount > 0 || (0, utils_1.isForwardMessage)(referencedMessage);
    const hasComponents = Array.isArray(referencedMessage.components) && referencedMessage.components.length > 0;
    const hasSticker = referencedMessage.stickers?.size > 0;
    const author = referencedMessage.member?.nickname ?? referencedMessage.author.displayName ?? referencedMessage.author.username;
    const avatar = referencedMessage.author.avatarURL?.({ size: 32 }) ?? undefined;
    // displayHexColor is '#000000' for members without a colored role; passed on,
    // that would paint the name black on the dark background.
    const memberHex = referencedMessage.member?.displayHexColor;
    const roleColor = memberHex && memberHex !== '#000000' ? memberHex : undefined;
    const op = referencedMessage.author.id === message?.channel?.ownerId &&
        message?.channel?.isThread?.();
    return ((0, jsx_runtime_1.jsx)("discord-reply", { slot: "reply", edited: !isCommand && referencedMessage.editedAt !== null, attachment: referencedMessage.attachments.size > 0, author: author, avatar: avatar, "role-color": roleColor, bot: !isCrossPost && referencedMessage.author.bot, verified: referencedMessage.author.flags?.has?.(discord_js_1.UserFlags.VerifiedBot), op: op, server: isCrossPost ?? undefined, command: isCommand, children: hasContent ? ((0, jsx_runtime_1.jsx)("span", { "data-goto": referencedMessage.id, className: "reply-inline", children: (0, jsx_runtime_1.jsx)(content_1.default, { content: referencedMessage.content, context: { ...context, type: content_1.RenderType.REPLY } }) })) : isCommand ? ((0, jsx_runtime_1.jsx)("em", { "data-goto": referencedMessage.id, children: "Click to see command." })) : hasSnapshot ? ((0, jsx_runtime_1.jsx)("em", { "data-goto": referencedMessage.id, children: "Click to see forwarded message." })) : hasComponents ? ((0, jsx_runtime_1.jsx)("em", { "data-goto": referencedMessage.id, children: "Click to see message." })) : hasSticker ? ((0, jsx_runtime_1.jsx)("em", { "data-goto": referencedMessage.id, children: "Click to see sticker." })) : ((0, jsx_runtime_1.jsx)("em", { "data-goto": referencedMessage.id, children: "Click to see attachment." })) }));
}
//# sourceMappingURL=reply.js.map