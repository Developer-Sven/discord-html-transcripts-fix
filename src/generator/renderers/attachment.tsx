import type { APIAttachment, APIMessage, Attachment as AttachmentType, Message } from 'discord.js';
import type { RenderMessageContext } from '../context';
import { AttachmentTypes } from '../../types';
import { safeHref, formatBytes, describeError } from '../../utils/utils';
import { DiscordImageAttachment } from './components/DiscordImage';

/**
 * Renders all attachments for a message
 */
export async function Attachments(props: { message: Message; context: RenderMessageContext }) {
    if (props.message.attachments.size === 0) return <></>;
    return props.message.attachments.map((attachment, id) => (
        <Attachment key={id} attachment={attachment} message={props.message} context={props.context} />
    ));
}

/**
 * Renders one Discord Attachment
 */
export async function Attachment({
    attachment,
    context,
    message,
}: {
    attachment: AttachmentType;
    context: RenderMessageContext;
    message: Message;
}) {
    let url = safeHref(attachment.url) === '#' ? '#' : attachment.url;
    const attachmentType = getAttachmentType(attachment);
    const [bytes, bytesUnit] = formatBytes(attachment.size);
    const altText = attachment.description || attachment.name;

    // GIFV detection: animated content served as video but spec-typed as GIF
    const isGifv = attachment.contentType === 'video/mp4' && /\.(gifv?|webm)$/i.test(attachment.name || '');

    switch (attachmentType) {
        case AttachmentTypes.Image: {
            let downloaded;
            try {
                downloaded = await context.callbacks.resolveImageSrc(
                    // Plain JSON of the discord.js structures — what this callback has always received.
                    attachment.toJSON() as APIAttachment,
                    message.toJSON() as APIMessage,
                );
            } catch (err) {
                // Rendering runs in async components outside the per-message boundary: a
                // failed download (saveImages, a custom resolver) used to reject the whole
                // export. The image keeps its link instead.
                console.warn('[discord-html-transcripts-fix] could not save image', attachment.id, describeError(err));
                downloaded = undefined;
            }
            if (downloaded !== null) {
                url = downloaded ?? url;
            }
            // GIF / animated content — Discord auto-plays. Render as <video> when needed.
            if (attachment.contentType === 'image/gif' || isGifv) {
                return (
                    <video
                        key={attachment.id}
                        src={url}
                        autoPlay
                        loop
                        muted
                        playsInline
                        className="dht-gifv"
                        aria-label={altText}
                    />
                );
            }
            return (
                <DiscordImageAttachment
                    key={attachment.id}
                    url={url}
                    alt={altText}
                    title={attachment.description || undefined}
                />
            );
        }
        case AttachmentTypes.Video: {
            return <discord-video-attachment key={attachment.id} slot="attachments" href={url} />;
        }
        case AttachmentTypes.Audio: {
            // Voice messages have waveform + duration_secs — message.js renders the indicator.
            // "bytes-unit", like the file attachment below: HTML lowercases attribute
            // names, and `bytesUnit` arrived as `bytesunit`, which is not observed.
            return (
                <discord-audio-attachment
                    key={attachment.id}
                    slot="attachments"
                    href={url}
                    bytes={bytes}
                    bytes-unit={bytesUnit}
                    name={attachment.name}
                    title={attachment.description || undefined}
                />
            );
        }
        case AttachmentTypes.File: {
            return (
                <discord-file-attachment
                    key={attachment.id}
                    slot="attachments"
                    href={url}
                    bytes={bytes}
                    bytes-unit={bytesUnit}
                    name={attachment.name}
                    title={attachment.description || undefined}
                />
            );
        }
    }
}

function getAttachmentType(attachment: AttachmentType): AttachmentTypes {
    const top = attachment.contentType?.split('/')?.[0];
    switch (top) {
        case 'audio':
            return AttachmentTypes.Audio;
        case 'image':
            return AttachmentTypes.Image;
        case 'video':
            return AttachmentTypes.Video;
        default:
            return AttachmentTypes.File;
    }
}
