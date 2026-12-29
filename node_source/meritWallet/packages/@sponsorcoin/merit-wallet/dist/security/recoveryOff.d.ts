type Store = {
    get(key: string): string | null | undefined;
    set(key: string, value: string): void;
};
export declare function readRecoveryOff(storage: Store): string[];
export declare function writeRecoveryOff(storage: Store, off: string[]): void;
export {};
