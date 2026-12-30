import type { LooseComponent } from '../../context';
import { getGalleryLayout, getImageStyle } from './utils';
import { safeImageSrc } from '../../../utils/utils';

export default function DiscordMediaGallery({ component }: { component: LooseComponent }) {
    if (!component.items || component.items.length === 0) {
        return null;
    }
    const count = component.items.length;
    const imagesToShow = component.items.slice(0, 10);
    const hasMore = component.items.length > 10;
    return (
        <div style={getGalleryLayout(count)}>
            {imagesToShow.map((media: LooseComponent, idx: number) => {
                const url = safeImageSrc(media.media?.url);
                const isVideo = typeof url === 'string' && /\.(mp4|webm|mov)(\?|$)/i.test(url);
                const img = isVideo ? (
                    <video
                        src={url}
                        autoPlay
                        loop
                        muted
                        playsInline
                        style={{ width: '100%', height: '100%', objectFit: 'cover' }}
                    />
                ) : (
                    <img
                        src={url}
                        alt={media.description || 'Media content'}
                        loading="lazy"
                        style={{ width: '100%', height: '100%', objectFit: 'cover' }}
                    />
                );
                const wrapped = media.spoiler ? (
                    <span className="discord-spoiler" style={{ display: 'block', width: '100%', height: '100%' }}>
                        {img}
                    </span>
                ) : (
                    img
                );
                return (
                    <div key={idx} style={getImageStyle(idx, count)}>
                        {wrapped}
                        {hasMore && idx === imagesToShow.length - 1 && (
                            <div
                                style={{
                                    position: 'absolute',
                                    top: 0,
                                    left: 0,
                                    width: '100%',
                                    height: '100%',
                                    display: 'flex',
                                    alignItems: 'center',
                                    justifyContent: 'center',
                                    backgroundColor: 'rgba(0, 0, 0, 0.7)',
                                    color: 'white',
                                    fontSize: '20px',
                                    fontWeight: 'bold',
                                }}
                            >
                                +{component.items.length - 10}
                            </div>
                        )}
                    </div>
                );
            })}
        </div>
    );
}
