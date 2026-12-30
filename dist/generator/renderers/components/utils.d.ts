import type { CSSProperties } from 'react';
export declare function getSelectTypeLabel(type: number): string;
/**
 * Gets the grid layout for media galleries based on count
 */
export declare function getGalleryLayout(count: number): CSSProperties;
/**
 * Gets the style for an individual image based on its position and total count
 */
export declare function getImageStyle(idx: number, count: number): CSSProperties;
