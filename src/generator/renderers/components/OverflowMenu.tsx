import type { LooseComponent } from '../../context';
import { componentField, parseDiscordEmoji, safeLinkHref } from '../../../utils/utils';

const STYLE_DANGER = 2;
function MenuItem({ item }: { item: LooseComponent }) {
    const emoji = componentField(item, 'emoji');
    const emojiSrc = emoji ? parseDiscordEmoji(emoji) : '';
    const description = componentField(item, 'description');
    const url = componentField(item, 'url');
    const href = url ? safeLinkHref(url) : undefined;
    const className =
        'dht-menu-item' +
        (componentField(item, 'style') === STYLE_DANGER ? ' dht-menu-item--danger' : '') +
        (componentField(item, 'disabled') ? ' dht-menu-item--disabled' : '');
    const children = [
        emojiSrc && <img key="emoji" src={emojiSrc} alt={emoji.name || 'emoji'} className="dht-menu-emoji" />,
        <span key="text" className="dht-menu-text">
            <span>{componentField(item, 'label')}</span>
            {description && <span className="dht-menu-description">{description}</span>}
        </span>,
        url && (
            <span key="link" className="dht-menu-link" aria-hidden="true">
                ↗
            </span>
        ),
    ];
    // A rejected link gets no href at all: "#" would open the transcript itself.
    return href && href !== '#' ? (
        <a className={className} href={href} target="_blank" rel="noreferrer">
            {children}
        </a>
    ) : (
        <div className={className}>{children}</div>
    );
}
/** The "…" button with its grouped actions (component types 25 and 26). */
export default function DiscordOverflowMenu({ component, label }: { component: LooseComponent; label: string }) {
    const groups = componentField(component, 'groups') ?? [];
    // One shared `name`: opening a menu closes the one that was open.
    return (
        <details className="dht-menu" name="dht-menu">
            <summary className="discord-button discord-button-secondary" title={label} aria-label={label}>
                •••
            </summary>
            <div className="dht-menu-list">
                {groups.map((group: LooseComponent, index: number) => {
                    const groupLabel = componentField(group, 'label');
                    return (
                        <div key={index} className="dht-menu-group">
                            {groupLabel && <div className="dht-menu-label">{groupLabel}</div>}
                            {(group.components ?? []).map((item: LooseComponent, itemIndex: number) => (
                                <MenuItem key={itemIndex} item={item} />
                            ))}
                        </div>
                    );
                })}
            </div>
        </details>
    );
}
