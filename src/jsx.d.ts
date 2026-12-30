import type { DetailedHTMLProps, HTMLAttributes } from 'react';

// The web components of @skyra/discord-components-core. Their attributes are not typed
// here: they reach the browser as plain HTML attributes, and the golden tests check each
// one against the manifest of the installed package.
type DiscordElement = DetailedHTMLProps<HTMLAttributes<HTMLElement>, HTMLElement> & { [attribute: string]: unknown };

declare module 'react' {
    namespace JSX {
        interface IntrinsicElements {
            [tag: `discord-${string}`]: DiscordElement;
        }
    }
}
