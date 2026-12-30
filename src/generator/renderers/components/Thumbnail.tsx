// Discord's ThumbnailSize; the first and third shrink on narrow screens.
const SIZE_CLASSES = ['large-responsive', 'large', 'medium-responsive', 'medium', 'small'];
export default function DiscordThumbnail({ url, size }: { url?: string; size?: number }) {
    return (
        <img
            src={url}
            alt="Thumbnail"
            className={`dht-thumbnail dht-thumbnail--${SIZE_CLASSES[size ?? 0] ?? SIZE_CLASSES[0]}`}
        />
    );
}
