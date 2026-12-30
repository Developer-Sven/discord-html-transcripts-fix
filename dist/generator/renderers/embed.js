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
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.DiscordEmbed = DiscordEmbed;
const jsx_runtime_1 = require("react/jsx-runtime");
const i18n_1 = require("../../utils/i18n");
const embeds_1 = require("../../utils/embeds");
const components_1 = __importDefault(require("./components"));
const content_1 = __importStar(require("./content"));
const utils_1 = require("../../utils/utils");
async function DiscordEmbed({ embed, context }) {
    // discord.js' Embed class has no `type` getter; the type only lives on the raw
    // payload in `embed.data`. Reading `embed.type` alone made every embed 'rich'
    // in production, so link previews, GIFs and videos never got their own layout.
    // Plain-object embeds without `data` keep working through the fallback.
    const type = embed.data?.type ?? embed.type ?? 'rich';
    const url = embed.url ? (0, utils_1.safeHref)(embed.url) : undefined;
    // Image previews, GIFs and videos carry their picture in `thumbnail`; only rich
    // embeds use `image` for it.
    const preview = type === 'image' || type === 'gifv' || type === 'video' ? embed.thumbnail : null;
    const ownImageUrl = embed.image?.proxyURL ?? embed.image?.url;
    const imageUrl = ownImageUrl ?? preview?.proxyURL ?? preview?.url;
    const videoUrl = embed.video?.proxyURL ?? embed.video?.url;
    const provider = embed.provider?.name;
    const safeVid = videoUrl ? (0, utils_1.safeHref)(videoUrl) : null;
    const safeImg = (0, utils_1.safeImageSrc)(imageUrl) ?? null;
    // The rich card already shows `thumbnail` itself, so a preview that falls
    // through to it (a GIF without a video, say) must not appear twice.
    const safeOwnImg = (0, utils_1.safeImageSrc)(ownImageUrl) ?? null;
    // Image-only embeds (link previews): render the image alone with optional caption
    if (type === 'image' && safeImg) {
        return ((0, jsx_runtime_1.jsx)("div", { className: "dht-embed dht-embed--image", children: (0, jsx_runtime_1.jsx)("a", { href: url || (0, utils_1.safeHref)(imageUrl), target: "_blank", rel: "noreferrer", children: (0, jsx_runtime_1.jsx)("img", { src: safeImg, alt: embed.title || '', className: "dht-embed-image", loading: "lazy" }) }) }));
    }
    // GIFV — auto-play loop video
    if (type === 'gifv' && safeVid) {
        return ((0, jsx_runtime_1.jsx)("div", { className: "dht-embed dht-embed--gifv", children: (0, jsx_runtime_1.jsx)("video", { src: safeVid, autoPlay: true, loop: true, muted: true, playsInline: true, className: "dht-embed-gifv", "aria-label": embed.title || 'GIF' }) }));
    }
    // Video embed (YouTube/Vimeo/etc.) — show thumbnail with a play overlay linking to original
    if (type === 'video' && (safeVid || safeImg)) {
        return ((0, jsx_runtime_1.jsxs)("div", { className: "dht-embed dht-embed--video", children: [(0, jsx_runtime_1.jsxs)("a", { href: url || safeVid || (0, utils_1.safeHref)(imageUrl), target: "_blank", rel: "noreferrer", className: "dht-embed-video-wrap", children: [safeImg && ((0, jsx_runtime_1.jsx)("img", { src: safeImg, alt: embed.title || '', className: "dht-embed-video-thumb", loading: "lazy" })), (0, jsx_runtime_1.jsx)("div", { className: "dht-embed-video-play", children: "\u25B6" })] }), provider && (0, jsx_runtime_1.jsx)("div", { className: "dht-embed-provider", children: provider }), embed.title && ((0, jsx_runtime_1.jsx)("a", { href: url || safeVid || undefined, target: "_blank", rel: "noreferrer", className: "dht-embed-title", children: embed.title }))] }));
    }
    // A link to an audio file — Discord shows a player.
    // Camel case from discord.js 14.29 on, before that only the raw payload has it.
    const audio = (embed.audio ?? embed.data?.audio);
    const audioUrl = (0, utils_1.safeHref)(audio?.proxyURL ?? audio?.proxy_url ?? audio?.url);
    if (type === 'audio' && audio && audioUrl && audioUrl !== '#') {
        const audioTitle = embed.title || audio.description || embed.url || audio.url || undefined;
        return ((0, jsx_runtime_1.jsxs)("div", { className: "dht-embed dht-embed--audio", children: [provider && (0, jsx_runtime_1.jsx)("div", { className: "dht-embed-provider", children: provider }), (0, jsx_runtime_1.jsx)("a", { href: url && url !== '#' ? url : audioUrl, target: "_blank", rel: "noreferrer", className: "dht-embed-title", children: audioTitle }), (0, jsx_runtime_1.jsx)("audio", { src: audioUrl, controls: true, preload: "none", "aria-label": audioTitle })] }));
    }
    // A link preview built from components; it has no title, text or image of its own.
    const containers = (0, utils_1.embedComponents)(embed);
    if (type === 'components' && containers.length > 0) {
        return ((0, jsx_runtime_1.jsx)("div", { className: "dht-embed dht-embed--components", children: containers.map((component, id) => ((0, jsx_runtime_1.jsx)(components_1.default, { component: component, id: id, context: context }, id))) }));
    }
    // Default rich embed
    const title = embed.title ?? undefined;
    // The component renders these unchecked; only web and inline image URLs pass.
    const authorImage = (0, utils_1.safeImageSrc)(embed.author?.proxyIconURL ?? embed.author?.iconURL);
    const authorName = embed.author?.name;
    const authorUrl = embed.author?.url ? (0, utils_1.safeHref)(embed.author.url) : undefined;
    const color = embed.hexColor ? (0, utils_1.safeColor)(embed.hexColor, undefined) : undefined;
    const thumb = (0, utils_1.safeImageSrc)(embed.thumbnail?.proxyURL ?? embed.thumbnail?.url);
    return ((0, jsx_runtime_1.jsxs)("discord-embed", { "embed-title": title, slot: "embeds", "author-image": authorImage, "author-name": authorName, "author-url": authorUrl, color: color, image: safeOwnImg, thumbnail: thumb, url: url, children: [provider && ((0, jsx_runtime_1.jsx)("div", { className: "dht-embed-provider", slot: "author", children: provider })), embed.description && ((0, jsx_runtime_1.jsx)("discord-embed-description", { slot: "description", children: (0, jsx_runtime_1.jsx)(content_1.default, { content: embed.description, context: { ...context, type: content_1.RenderType.EMBED } }) })), embed.fields.length > 0 && ((0, jsx_runtime_1.jsx)("discord-embed-fields", { slot: "fields", children: embed.fields.map((field, id) => ((0, jsx_runtime_1.jsx)(EmbedField, { embed: embed, field: field, id: id, context: context }, `${context.message.id}-e-${context.index}-f-${id}`))) })), safeVid && ((0, jsx_runtime_1.jsx)("div", { className: "dht-embed-video", children: (0, jsx_runtime_1.jsxs)("a", { href: safeVid, target: "_blank", rel: "noreferrer", children: ["\u25B6 Open video", provider ? ` (${provider})` : ''] }) })), embed.footer && ((0, jsx_runtime_1.jsx)("discord-embed-footer", { slot: "footer" // Attribute names are lowercased by HTML; `footerImage` arrived as
                , "footer-image": (0, utils_1.safeImageSrc)(embed.footer.proxyIconURL ?? embed.footer.iconURL), timestamp: (0, utils_1.formatMessageTimestamp)(embed.timestamp, context?.timestampFormat, (0, i18n_1.t)(context, 'yesterdayAt', 'Yesterday at {time}')), children: embed.footer.text }))] }, `${context.message.id}-e-${context.index}`));
}
async function EmbedField({ embed, field, id, context, }) {
    return ((0, jsx_runtime_1.jsx)("discord-embed-field", { "field-title": field.name, inline: !!field.inline, "inline-index": field.inline ? (0, embeds_1.calculateInlineIndex)(embed.fields, id) : undefined, children: (0, jsx_runtime_1.jsx)(content_1.default, { content: field.value, context: { ...context, type: content_1.RenderType.EMBED } }) }));
}
//# sourceMappingURL=embed.js.map