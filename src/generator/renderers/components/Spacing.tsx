import { SeparatorSpacingSize } from 'discord.js';

/**
 * V2 Separator component. `spacing` is Small (1) or Large (2). `divider` toggles the visual line.
 * In Discord's UI: Small ≈ 8px, Large ≈ 16px vertical padding. Divider draws a 1px line.
 */
export default function DiscordSeparator({ divider, spacing }: { divider?: boolean; spacing?: number }) {
    const isLarge = spacing === SeparatorSpacingSize?.Large || spacing === 2;
    const pad = isLarge ? 16 : 8;
    const showLine = divider !== false; // default true in Discord — only false when explicitly set
    return (
        <div
            className="dht-v2-separator"
            style={{
                width: '100%',
                padding: `${pad}px 0`,
                display: 'flex',
                alignItems: 'center',
            }}
        >
            {showLine ? <div style={{ width: '100%', height: '1px', backgroundColor: 'rgba(79,84,89,0.65)' }} /> : null}
        </div>
    );
}
