import type { ReactNode } from 'react';
import type { ASTNode, ParserRule, State } from 'simple-markdown';
type AdditionalRule = Partial<ParserRule> & {
    react: (node: ASTNode, output: (node: ASTNode, state?: unknown) => string, state: State) => ReactNode;
};
export declare const extend: (additionalRules: AdditionalRule, defaultRule: ParserRule) => AdditionalRule;
export {};
