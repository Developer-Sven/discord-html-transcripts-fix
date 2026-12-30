import type { RenderMessageContext } from './context';
/**
 * The core transcript component.
 * Expects window.$discordMessage.profiles to be set for profile information.
 */
export default function DiscordMessages({ messages, channel, callbacks, ...options }: RenderMessageContext): Promise<import("react").JSX.Element>;
