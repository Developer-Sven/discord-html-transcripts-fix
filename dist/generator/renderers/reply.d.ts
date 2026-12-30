import type { Message } from 'discord.js';
import type { RenderMessageContext } from '../context';
export default function MessageReply({ message, context }: {
    message: Message;
    context: RenderMessageContext;
}): Promise<import("react").JSX.Element | null>;
