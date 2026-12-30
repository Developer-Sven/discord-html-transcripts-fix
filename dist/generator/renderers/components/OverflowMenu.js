"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
const jsx_runtime_1 = require("react/jsx-runtime");
const utils_1 = require("../../../utils/utils");
const STYLE_DANGER = 2;
function MenuItem({ item }) {
    const emoji = (0, utils_1.componentField)(item, 'emoji');
    const emojiSrc = emoji ? (0, utils_1.parseDiscordEmoji)(emoji) : '';
    const description = (0, utils_1.componentField)(item, 'description');
    const url = (0, utils_1.componentField)(item, 'url');
    const href = url ? (0, utils_1.safeLinkHref)(url) : undefined;
    const className = 'dht-menu-item'
        + ((0, utils_1.componentField)(item, 'style') === STYLE_DANGER ? ' dht-menu-item--danger' : '')
        + ((0, utils_1.componentField)(item, 'disabled') ? ' dht-menu-item--disabled' : '');
    const children = [
        emojiSrc && (0, jsx_runtime_1.jsx)("img", { src: emojiSrc, alt: emoji.name || 'emoji', className: "dht-menu-emoji" }, "emoji"),
        (0, jsx_runtime_1.jsxs)("span", { className: "dht-menu-text", children: [
                (0, jsx_runtime_1.jsx)("span", { children: (0, utils_1.componentField)(item, 'label') }),
                description && (0, jsx_runtime_1.jsx)("span", { className: "dht-menu-description", children: description }),
            ] }, "text"),
        url && (0, jsx_runtime_1.jsx)("span", { className: "dht-menu-link", "aria-hidden": "true", children: "↗" }, "link"),
    ];
    // A rejected link gets no href at all: "#" would open the transcript itself.
    return href && href !== '#'
        ? (0, jsx_runtime_1.jsx)("a", { className: className, href: href, target: "_blank", rel: "noreferrer", children })
        : (0, jsx_runtime_1.jsx)("div", { className: className, children });
}
/** The "…" button with its grouped actions (component types 25 and 26). */
function DiscordOverflowMenu({ component, label }) {
    const groups = (0, utils_1.componentField)(component, 'groups') ?? [];
    // One shared `name`: opening a menu closes the one that was open.
    return (0, jsx_runtime_1.jsxs)("details", { className: "dht-menu", name: "dht-menu", children: [
            (0, jsx_runtime_1.jsx)("summary", { className: "discord-button discord-button-secondary", title: label, "aria-label": label, children: "•••" }),
            (0, jsx_runtime_1.jsx)("div", { className: "dht-menu-list", children: groups.map((group, index) => {
                    const groupLabel = (0, utils_1.componentField)(group, 'label');
                    return (0, jsx_runtime_1.jsxs)("div", { className: "dht-menu-group", children: [
                            groupLabel && (0, jsx_runtime_1.jsx)("div", { className: "dht-menu-label", children: groupLabel }),
                            (group.components ?? []).map((item, itemIndex) => (0, jsx_runtime_1.jsx)(MenuItem, { item: item }, itemIndex)),
                        ] }, index);
                }) }),
        ] });
}
exports.default = DiscordOverflowMenu;
