/**
 * V2 Separator component. `spacing` is Small (1) or Large (2). `divider` toggles the visual line.
 * In Discord's UI: Small ≈ 8px, Large ≈ 16px vertical padding. Divider draws a 1px line.
 */
export default function DiscordSeparator({ divider, spacing }: {
    divider?: boolean;
    spacing?: number;
}): import("react").JSX.Element;
