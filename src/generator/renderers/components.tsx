import type { LooseComponent, RenderMessageContext } from '../context';
import { t } from '../../utils/i18n';
import { ComponentType } from 'discord.js';
import { componentField, safeLinkHref, formatBytes, parseDiscordEmoji, safeImageSrc } from '../../utils/utils';
import DiscordSelectMenu from './components/Select Menu';
import DiscordContainer from './components/Container';
import DiscordSection from './components/section/Section';
import DiscordMediaGallery from './components/Media Gallery';
import DiscordSeparator from './components/Spacing';
import DiscordButton from './components/Button';
import DiscordThumbnail from './components/Thumbnail';
import DiscordCollapsible from './components/Collapsible';
import DiscordOverflowMenu from './components/OverflowMenu';
import MessageContent, { RenderType } from './content';
import { ButtonStyleMapping } from './components/styles';

// By number: the peer range starts at discord.js 14.0, whose ComponentType does not
// know these. Discord sends them no matter which version the bot runs.
const COLLAPSIBLE = 24;
const OVERFLOW_MENU = 25;
const BUTTON_STYLE_PREMIUM = 6;
// The name Discord shows on a file component; before 14.29 only the raw payload has it.
function fileName(component: LooseComponent): string | undefined {
    const name = componentField(component, 'name');
    if (name) return name;
    const last = String(component.file?.url ?? '')
        .split(/[?#]/)[0]!
        .split('/')
        .pop()!;
    try {
        return decodeURIComponent(last) || undefined;
    } catch (_e) {
        return last || undefined;
    }
}
type ComponentProps = {
    component: LooseComponent;
    id: number;
    context: RenderMessageContext;
};

export default function ComponentRow({ component, id, context }: ComponentProps) {
    switch (component.type) {
        case ComponentType.ActionRow:
            return (
                <discord-action-row key={id}>
                    <>
                        {component.components.map((nestedComponent: LooseComponent, id: number) => (
                            <Component key={id} component={nestedComponent} id={id} context={context} />
                        ))}
                    </>
                </discord-action-row>
            );
        case ComponentType.Container: {
            const accentColor =
                component.accent_color !== undefined
                    ? component.accent_color
                    : component.accentColor !== undefined
                      ? component.accentColor
                      : null;
            const spoiler = !!component.spoiler;
            return (
                <DiscordContainer key={id} accentColor={accentColor} spoiler={spoiler}>
                    <>
                        {component.components.map((nestedComponent: LooseComponent, id: number) => (
                            <ComponentRow key={id} component={nestedComponent} id={id} context={context} />
                        ))}
                    </>
                </DiscordContainer>
            );
        }
        case ComponentType.File: {
            // <discord-file-attachment> turns href into a link without checking it.
            const fileHref = safeLinkHref(component.file?.url);
            const size = componentField(component, 'size');
            const [bytes, bytesUnit] = typeof size === 'number' ? formatBytes(size) : [undefined, undefined];
            // A rejected link gets no href at all: "#" would open the transcript itself.
            const attachmentComponent = (
                <discord-file-attachment
                    href={fileHref === '#' ? undefined : fileHref}
                    name={fileName(component)}
                    bytes={bytes}
                    bytes-unit={bytesUnit}
                />
            );
            if (component.spoiler) {
                return (
                    <discord-spoiler key={component.id} slot="attachment">
                        {attachmentComponent}
                    </discord-spoiler>
                );
            } else {
                return attachmentComponent;
            }
        }
        case ComponentType.MediaGallery:
            return <DiscordMediaGallery key={id} component={component} />;
        case ComponentType.Section:
            return (
                <DiscordSection key={id} accessory={component.accessory} id={id} context={context}>
                    {component.components.map((nestedComponent: LooseComponent, id: number) => (
                        <ComponentRow key={id} component={nestedComponent} id={id} context={context} />
                    ))}
                </DiscordSection>
            );
        case ComponentType.Separator:
            return <DiscordSeparator key={id} spacing={component.spacing} divider={component.divider} />;
        case ComponentType.TextDisplay:
            // A block of its own: as bare inline content, two in a row ran together on one line.
            return (
                <div key={id} className="dht-text-display">
                    <MessageContent content={component.content} context={{ ...context, type: RenderType.NORMAL }} />
                </div>
            );
        case COLLAPSIBLE:
            return (
                <DiscordCollapsible
                    key={id}
                    component={component}
                    renderComponent={(nestedComponent: LooseComponent, id: number) => (
                        <ComponentRow key={id} component={nestedComponent} id={id} context={context} />
                    )}
                />
            );
        default:
            return null;
    }
}
export function Component({
    component,
    id,
    context,
}: Omit<ComponentProps, 'context'> & { context?: RenderMessageContext }) {
    switch (component.type) {
        case ComponentType.Button:
            return (
                <DiscordButton
                    key={id}
                    type={ButtonStyleMapping[component.style]}
                    url={component.url != null ? safeLinkHref(component.url) : undefined}
                    emoji={component.emoji ? parseDiscordEmoji(component.emoji) : undefined}
                >
                    {component.label ?? (component.style === BUTTON_STYLE_PREMIUM ? 'Premium' : undefined)}
                </DiscordButton>
            );
        case ComponentType.StringSelect:
        case ComponentType.UserSelect:
        case ComponentType.RoleSelect:
        case ComponentType.MentionableSelect:
        case ComponentType.ChannelSelect:
            return <DiscordSelectMenu key={id} component={component} />;
        case ComponentType.Thumbnail:
            return (
                <DiscordThumbnail
                    key={id}
                    url={safeImageSrc(component.media?.url)}
                    size={componentField(component, 'size')}
                />
            );
        case OVERFLOW_MENU:
            return (
                <DiscordOverflowMenu key={id} component={component} label={t(context, 'moreOptions', 'More options')} />
            );
        default:
            return undefined;
    }
}
