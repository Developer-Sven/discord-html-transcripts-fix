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
exports.default = ComponentRow;
exports.Component = Component;
const jsx_runtime_1 = require("react/jsx-runtime");
const i18n_1 = require("../../utils/i18n");
const discord_js_1 = require("discord.js");
const utils_1 = require("../../utils/utils");
const Select_Menu_1 = __importDefault(require("./components/Select Menu"));
const Container_1 = __importDefault(require("./components/Container"));
const Section_1 = __importDefault(require("./components/section/Section"));
const Media_Gallery_1 = __importDefault(require("./components/Media Gallery"));
const Spacing_1 = __importDefault(require("./components/Spacing"));
const Button_1 = __importDefault(require("./components/Button"));
const Thumbnail_1 = __importDefault(require("./components/Thumbnail"));
const Collapsible_1 = __importDefault(require("./components/Collapsible"));
const OverflowMenu_1 = __importDefault(require("./components/OverflowMenu"));
const content_1 = __importStar(require("./content"));
const styles_1 = require("./components/styles");
// By number: the peer range starts at discord.js 14.0, whose ComponentType does not
// know these. Discord sends them no matter which version the bot runs.
const COLLAPSIBLE = 24;
const OVERFLOW_MENU = 25;
const BUTTON_STYLE_PREMIUM = 6;
// The name Discord shows on a file component; before 14.29 only the raw payload has it.
function fileName(component) {
    const name = (0, utils_1.componentField)(component, 'name');
    if (name)
        return name;
    const last = String(component.file?.url ?? '')
        .split(/[?#]/)[0]
        .split('/')
        .pop();
    try {
        return decodeURIComponent(last) || undefined;
    }
    catch (_e) {
        return last || undefined;
    }
}
function ComponentRow({ component, id, context }) {
    switch (component.type) {
        case discord_js_1.ComponentType.ActionRow:
            return ((0, jsx_runtime_1.jsx)("discord-action-row", { children: (0, jsx_runtime_1.jsx)(jsx_runtime_1.Fragment, { children: component.components.map((nestedComponent, id) => ((0, jsx_runtime_1.jsx)(Component, { component: nestedComponent, id: id, context: context }, id))) }) }, id));
        case discord_js_1.ComponentType.Container: {
            const accentColor = component.accent_color !== undefined
                ? component.accent_color
                : component.accentColor !== undefined
                    ? component.accentColor
                    : null;
            const spoiler = !!component.spoiler;
            return ((0, jsx_runtime_1.jsx)(Container_1.default, { accentColor: accentColor, spoiler: spoiler, children: (0, jsx_runtime_1.jsx)(jsx_runtime_1.Fragment, { children: component.components.map((nestedComponent, id) => ((0, jsx_runtime_1.jsx)(ComponentRow, { component: nestedComponent, id: id, context: context }, id))) }) }, id));
        }
        case discord_js_1.ComponentType.File: {
            // <discord-file-attachment> turns href into a link without checking it.
            const fileHref = (0, utils_1.safeLinkHref)(component.file?.url);
            const size = (0, utils_1.componentField)(component, 'size');
            const [bytes, bytesUnit] = typeof size === 'number' ? (0, utils_1.formatBytes)(size) : [undefined, undefined];
            // A rejected link gets no href at all: "#" would open the transcript itself.
            const attachmentComponent = ((0, jsx_runtime_1.jsx)("discord-file-attachment", { href: fileHref === '#' ? undefined : fileHref, name: fileName(component), bytes: bytes, "bytes-unit": bytesUnit }));
            if (component.spoiler) {
                return ((0, jsx_runtime_1.jsx)("discord-spoiler", { slot: "attachment", children: attachmentComponent }, component.id));
            }
            else {
                return attachmentComponent;
            }
        }
        case discord_js_1.ComponentType.MediaGallery:
            return (0, jsx_runtime_1.jsx)(Media_Gallery_1.default, { component: component }, id);
        case discord_js_1.ComponentType.Section:
            return ((0, jsx_runtime_1.jsx)(Section_1.default, { accessory: component.accessory, id: id, context: context, children: component.components.map((nestedComponent, id) => ((0, jsx_runtime_1.jsx)(ComponentRow, { component: nestedComponent, id: id, context: context }, id))) }, id));
        case discord_js_1.ComponentType.Separator:
            return (0, jsx_runtime_1.jsx)(Spacing_1.default, { spacing: component.spacing, divider: component.divider }, id);
        case discord_js_1.ComponentType.TextDisplay:
            // A block of its own: as bare inline content, two in a row ran together on one line.
            return ((0, jsx_runtime_1.jsx)("div", { className: "dht-text-display", children: (0, jsx_runtime_1.jsx)(content_1.default, { content: component.content, context: { ...context, type: content_1.RenderType.NORMAL } }) }, id));
        case COLLAPSIBLE:
            return ((0, jsx_runtime_1.jsx)(Collapsible_1.default, { component: component, renderComponent: (nestedComponent, id) => ((0, jsx_runtime_1.jsx)(ComponentRow, { component: nestedComponent, id: id, context: context }, id)) }, id));
        default:
            return null;
    }
}
function Component({ component, id, context, }) {
    switch (component.type) {
        case discord_js_1.ComponentType.Button:
            return ((0, jsx_runtime_1.jsx)(Button_1.default, { type: styles_1.ButtonStyleMapping[component.style], url: component.url != null ? (0, utils_1.safeLinkHref)(component.url) : undefined, emoji: component.emoji ? (0, utils_1.parseDiscordEmoji)(component.emoji) : undefined, children: component.label ?? (component.style === BUTTON_STYLE_PREMIUM ? 'Premium' : undefined) }, id));
        case discord_js_1.ComponentType.StringSelect:
        case discord_js_1.ComponentType.UserSelect:
        case discord_js_1.ComponentType.RoleSelect:
        case discord_js_1.ComponentType.MentionableSelect:
        case discord_js_1.ComponentType.ChannelSelect:
            return (0, jsx_runtime_1.jsx)(Select_Menu_1.default, { component: component }, id);
        case discord_js_1.ComponentType.Thumbnail:
            return ((0, jsx_runtime_1.jsx)(Thumbnail_1.default, { url: (0, utils_1.safeImageSrc)(component.media?.url), size: (0, utils_1.componentField)(component, 'size') }, id));
        case OVERFLOW_MENU:
            return ((0, jsx_runtime_1.jsx)(OverflowMenu_1.default, { component: component, label: (0, i18n_1.t)(context, 'moreOptions', 'More options') }, id));
        default:
            return undefined;
    }
}
//# sourceMappingURL=components.js.map