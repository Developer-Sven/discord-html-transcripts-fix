import type { Message } from 'discord.js';
import type { RenderMessageContext } from '../context';
export default function DiscordMessage({ message, context, }: {
    message: Message;
    context: RenderMessageContext;
}): Promise<import("react").JSX.Element>;
