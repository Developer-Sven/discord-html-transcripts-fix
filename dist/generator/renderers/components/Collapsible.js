"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
const jsx_runtime_1 = require("react/jsx-runtime");
const utils_1 = require("../../../utils/utils");
/**
 * Expandable rows (component type 24). A native <details> needs no script, so the
 * rows also open in a viewer that blocks scripts. `renderComponent` draws one child;
 * passed in, because components.js requires this file.
 */
function DiscordCollapsible({ component, renderComponent }) {
    const items = (0, utils_1.componentField)(component, 'items') ?? [];
    return (0, jsx_runtime_1.jsx)("div", { className: "dht-collapsible", children: items.map((item, index) => {
            // discord.js wraps a row (`item.data`) from 14.29 on; before that it is raw JSON.
            const description = (0, utils_1.componentField)(item, 'description');
            return (0, jsx_runtime_1.jsxs)("details", { className: "dht-collapsible-item", open: !!(0, utils_1.componentField)(item, 'expanded'), children: [
                    (0, jsx_runtime_1.jsxs)("summary", { children: [
                            // Plain text on Discord, no markdown.
                            (0, jsx_runtime_1.jsx)("span", { className: "dht-collapsible-label", children: (0, utils_1.componentField)(item, 'label') }),
                            description && (0, jsx_runtime_1.jsx)("span", { className: "dht-collapsible-description", children: description }),
                        ] }),
                    (0, jsx_runtime_1.jsx)("div", { className: "dht-collapsible-body", children: (item.components ?? []).map(renderComponent) }),
                ] }, index);
        }) });
}
exports.default = DiscordCollapsible;
