import type { APIEmbedAudio, APIEmbedField, Embed, EmbedAudioData, Message } from 'discord.js';
import type { RenderMessageContext } from '../context';
import { t } from '../../utils/i18n';
import { calculateInlineIndex } from '../../utils/embeds';
import ComponentRow from './components';
import MessageContent, { RenderType } from './content';
import { safeHref, safeImageSrc, embedComponents, safeColor, formatMessageTimestamp } from '../../utils/utils';

type RenderEmbedContext = RenderMessageContext & {
    index: number;
    message: Message;
};

export async function DiscordEmbed({ embed, context }: { embed: Embed; context: RenderEmbedContext }) {
    // discord.js' Embed class has no `type` getter; the type only lives on the raw
    // payload in `embed.data`. Reading `embed.type` alone made every embed 'rich'
    // in production, so link previews, GIFs and videos never got their own layout.
    // Plain-object embeds without `data` keep working through the fallback.
    const type = embed.data?.type ?? (embed as { type?: string }).type ?? 'rich';
    const url = embed.url ? safeHref(embed.url) : undefined;
    // Image previews, GIFs and videos carry their picture in `thumbnail`; only rich
    // embeds use `image` for it.
    const preview = type === 'image' || type === 'gifv' || type === 'video' ? embed.thumbnail : null;
    const ownImageUrl = embed.image?.proxyURL ?? embed.image?.url;
    const imageUrl = ownImageUrl ?? preview?.proxyURL ?? preview?.url;
    const videoUrl = embed.video?.proxyURL ?? embed.video?.url;
    const provider = embed.provider?.name;
    const safeVid = videoUrl ? safeHref(videoUrl) : null;
    const safeImg = safeImageSrc(imageUrl) ?? null;
    // The rich card already shows `thumbnail` itself, so a preview that falls
    // through to it (a GIF without a video, say) must not appear twice.
    const safeOwnImg = safeImageSrc(ownImageUrl) ?? null;

    // Image-only embeds (link previews): render the image alone with optional caption
    if (type === 'image' && safeImg) {
        return (
            <div className="dht-embed dht-embed--image">
                <a href={url || safeHref(imageUrl)} target="_blank" rel="noreferrer">
                    <img src={safeImg} alt={embed.title || ''} className="dht-embed-image" loading="lazy" />
                </a>
            </div>
        );
    }
    // GIFV — auto-play loop video
    if (type === 'gifv' && safeVid) {
        return (
            <div className="dht-embed dht-embed--gifv">
                <video
                    src={safeVid}
                    autoPlay
                    loop
                    muted
                    playsInline
                    className="dht-embed-gifv"
                    aria-label={embed.title || 'GIF'}
                />
            </div>
        );
    }
    // Video embed (YouTube/Vimeo/etc.) — show thumbnail with a play overlay linking to original
    if (type === 'video' && (safeVid || safeImg)) {
        return (
            <div className="dht-embed dht-embed--video">
                <a
                    href={url || safeVid || safeHref(imageUrl)}
                    target="_blank"
                    rel="noreferrer"
                    className="dht-embed-video-wrap"
                >
                    {safeImg && (
                        <img src={safeImg} alt={embed.title || ''} className="dht-embed-video-thumb" loading="lazy" />
                    )}
                    <div className="dht-embed-video-play">▶</div>
                </a>
                {provider && <div className="dht-embed-provider">{provider}</div>}
                {embed.title && (
                    <a href={url || safeVid || undefined} target="_blank" rel="noreferrer" className="dht-embed-title">
                        {embed.title}
                    </a>
                )}
            </div>
        );
    }

    // A link to an audio file — Discord shows a player.
    // Camel case from discord.js 14.29 on, before that only the raw payload has it.
    const audio = (embed.audio ?? embed.data?.audio) as
        (Partial<EmbedAudioData> & Pick<APIEmbedAudio, 'proxy_url'>) | undefined;
    const audioUrl = safeHref(audio?.proxyURL ?? audio?.proxy_url ?? audio?.url);
    if (type === 'audio' && audio && audioUrl && audioUrl !== '#') {
        const audioTitle = embed.title || audio.description || embed.url || audio.url || undefined;
        return (
            <div className="dht-embed dht-embed--audio">
                {provider && <div className="dht-embed-provider">{provider}</div>}
                <a
                    href={url && url !== '#' ? url : audioUrl}
                    target="_blank"
                    rel="noreferrer"
                    className="dht-embed-title"
                >
                    {audioTitle}
                </a>
                <audio src={audioUrl} controls preload="none" aria-label={audioTitle} />
            </div>
        );
    }
    // A link preview built from components; it has no title, text or image of its own.
    const containers = embedComponents(embed);
    if (type === 'components' && containers.length > 0) {
        return (
            <div className="dht-embed dht-embed--components">
                {containers.map((component, id) => (
                    <ComponentRow key={id} component={component} id={id} context={context} />
                ))}
            </div>
        );
    }

    // Default rich embed
    const title = embed.title ?? undefined;
    // The component renders these unchecked; only web and inline image URLs pass.
    const authorImage = safeImageSrc(embed.author?.proxyIconURL ?? embed.author?.iconURL);
    const authorName = embed.author?.name;
    const authorUrl = embed.author?.url ? safeHref(embed.author.url) : undefined;
    const color = embed.hexColor ? safeColor(embed.hexColor, undefined) : undefined;
    const thumb = safeImageSrc(embed.thumbnail?.proxyURL ?? embed.thumbnail?.url);

    return (
        <discord-embed
            key={`${context.message.id}-e-${context.index}`}
            embed-title={title}
            slot="embeds"
            author-image={authorImage}
            author-name={authorName}
            author-url={authorUrl}
            color={color}
            image={safeOwnImg}
            thumbnail={thumb}
            url={url}
        >
            {provider && (
                <div className="dht-embed-provider" slot="author">
                    {provider}
                </div>
            )}
            {embed.description && (
                <discord-embed-description slot="description">
                    <MessageContent content={embed.description} context={{ ...context, type: RenderType.EMBED }} />
                </discord-embed-description>
            )}
            {embed.fields.length > 0 && (
                <discord-embed-fields slot="fields">
                    {embed.fields.map((field, id) => (
                        <EmbedField
                            key={`${context.message.id}-e-${context.index}-f-${id}`}
                            embed={embed}
                            field={field}
                            id={id}
                            context={context}
                        />
                    ))}
                </discord-embed-fields>
            )}
            {safeVid && (
                <div className="dht-embed-video">
                    <a href={safeVid} target="_blank" rel="noreferrer">
                        ▶ Open video{provider ? ` (${provider})` : ''}
                    </a>
                </div>
            )}
            {embed.footer && (
                <discord-embed-footer
                    slot="footer" // Attribute names are lowercased by HTML; `footerImage` arrived as
                    // `footerimage`, which the component does not observe, so footer
                    // icons never showed.
                    footer-image={safeImageSrc(embed.footer.proxyIconURL ?? embed.footer.iconURL)}
                    timestamp={formatMessageTimestamp(
                        embed.timestamp,
                        context?.timestampFormat,
                        t(context, 'yesterdayAt', 'Yesterday at {time}'),
                    )}
                >
                    {embed.footer.text}
                </discord-embed-footer>
            )}
        </discord-embed>
    );
}

async function EmbedField({
    embed,
    field,
    id,
    context,
}: {
    embed: Embed;
    field: APIEmbedField;
    id: number;
    context: RenderEmbedContext;
}) {
    return (
        <discord-embed-field
            field-title={field.name}
            inline={!!field.inline}
            inline-index={field.inline ? calculateInlineIndex(embed.fields, id) : undefined}
        >
            <MessageContent content={field.value} context={{ ...context, type: RenderType.EMBED }} />
        </discord-embed-field>
    );
}
