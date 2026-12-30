import type { ReactNode } from 'react';
import type { LooseComponent, RenderMessageContext } from '../../../context';
interface DiscordSectionProps {
    children: ReactNode;
    accessory?: LooseComponent;
    id: number;
    context?: RenderMessageContext;
}
export default function DiscordSection({ children, accessory, id, context }: DiscordSectionProps): import("react").JSX.Element;
export {};
