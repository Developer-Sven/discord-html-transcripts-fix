import type { ReactNode } from 'react';
import type { LooseComponent } from '../../context';
/**
 * Expandable rows (component type 24). A native <details> needs no script, so the
 * rows also open in a viewer that blocks scripts. `renderComponent` draws one child;
 * passed in, because components.js requires this file.
 */
export default function DiscordCollapsible({ component, renderComponent, }: {
    component: LooseComponent;
    renderComponent: (component: LooseComponent, index: number) => ReactNode;
}): import("react").JSX.Element;
