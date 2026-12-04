import { type ClientConfig } from '../config.js';
export interface StyleTarget {
    style: {
        setProperty(name: string, value: string): void;
        removeProperty(name: string): unknown;
    };
}
export declare function applyTheme(target: StyleTarget, theme: ClientConfig['theme']): void;
