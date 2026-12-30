import type { LooseComponent, RenderMessageContext } from '../context';
type ComponentProps = {
    component: LooseComponent;
    id: number;
    context: RenderMessageContext;
};
export default function ComponentRow({ component, id, context }: ComponentProps): import("react").JSX.Element | null;
export declare function Component({ component, id, context, }: Omit<ComponentProps, 'context'> & {
    context?: RenderMessageContext;
}): import("react").JSX.Element | undefined;
export {};
