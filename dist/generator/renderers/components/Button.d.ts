import type { ReactNode } from 'react';
interface DiscordButtonProps {
    type?: string;
    url?: string;
    emoji?: string;
    children: ReactNode;
}
export declare function DiscordButton({ type, url, emoji, children }: DiscordButtonProps): import("react").JSX.Element;
export default DiscordButton;
