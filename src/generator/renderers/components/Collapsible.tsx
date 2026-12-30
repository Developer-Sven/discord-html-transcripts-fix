import type { ReactNode } from 'react';
import type { LooseComponent } from '../../context';
import { componentField } from '../../../utils/utils';

/**
 * Expandable rows (component type 24). A native <details> needs no script, so the
 * rows also open in a viewer that blocks scripts. `renderComponent` draws one child;
 * passed in, because components.js requires this file.
 */
export default function DiscordCollapsible({
    component,
    renderComponent,
}: {
    component: LooseComponent;
    renderComponent: (component: LooseComponent, index: number) => ReactNode;
}) {
    const items = componentField(component, 'items') ?? [];
    return (
        <div className="dht-collapsible">
            {items.map((item: LooseComponent, index: number) => {
                // discord.js wraps a row (`item.data`) from 14.29 on; before that it is raw JSON.
                const description = componentField(item, 'description');
                return (
                    <details key={index} className="dht-collapsible-item" open={!!componentField(item, 'expanded')}>
                        <summary>
                            {/* Plain text on Discord, no markdown. */}
                            <span className="dht-collapsible-label">{componentField(item, 'label')}</span>
                            {description && <span className="dht-collapsible-description">{description}</span>}
                        </summary>
                        <div className="dht-collapsible-body">{(item.components ?? []).map(renderComponent)}</div>
                    </details>
                );
            })}
        </div>
    );
}
