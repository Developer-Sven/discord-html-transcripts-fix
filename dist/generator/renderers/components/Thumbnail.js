"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.default = DiscordThumbnail;
const jsx_runtime_1 = require("react/jsx-runtime");
// Discord's ThumbnailSize; the first and third shrink on narrow screens.
const SIZE_CLASSES = ['large-responsive', 'large', 'medium-responsive', 'medium', 'small'];
function DiscordThumbnail({ url, size }) {
    return ((0, jsx_runtime_1.jsx)("img", { src: url, alt: "Thumbnail", className: `dht-thumbnail dht-thumbnail--${SIZE_CLASSES[size ?? 0] ?? SIZE_CLASSES[0]}` }));
}
//# sourceMappingURL=Thumbnail.js.map