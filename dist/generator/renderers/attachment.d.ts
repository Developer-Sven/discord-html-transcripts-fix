import type { Attachment as AttachmentType, Message } from 'discord.js';
import type { RenderMessageContext } from '../context';
/**
 * Renders all attachments for a message
 */
export declare function Attachments(props: {
    message: Message;
    context: RenderMessageContext;
}): Promise<import("react").JSX.Element[] | import("react").JSX.Element>;
/**
 * Renders one Discord Attachment
 */
export declare function Attachment({ attachment, context, message, }: {
    attachment: AttachmentType;
    context: RenderMessageContext;
    message: Message;
}): Promise<import("react").JSX.Element>;
