import React from 'react';
import type { ButtonComponent, ThumbnailComponent } from 'discord.js';
import type { RenderMessageContext } from '../../..';
interface DiscordSectionProps {
    children: React.ReactNode;
    accessory?: ButtonComponent | ThumbnailComponent;
    id: number;
    context?: RenderMessageContext;
}
declare function DiscordSection({ children, accessory, id, context }: DiscordSectionProps): import("react/jsx-runtime").JSX.Element;
export default DiscordSection;
