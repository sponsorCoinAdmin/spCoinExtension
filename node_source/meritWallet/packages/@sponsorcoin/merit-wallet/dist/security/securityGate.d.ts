type Listener = (answer: (allowed: boolean) => void) => void;
export declare const isAccessRequired: () => boolean;
export declare const setAccessRequired: (next: boolean) => void;
export declare function registerSecurityGate(next: Listener): () => void;
/** The parts inside the Wallet Security section (the sign-in options, the recovery rows) fold themselves up each time the section is opened. */
export declare function onSecuritySectionOpened(next: () => void): () => void;
/** Resolves true when the section may open. */
export declare function requestSecurityOpen(): Promise<boolean>;
export declare const armSecurityResume: () => void;
export declare const securityResumeActive: () => boolean;
export declare function registerRecoveryOpener(next: () => void): () => void;
export declare const openRecoverySettings: () => void;
export declare function registerMethodsOpener(next: () => void): () => void;
export declare const openRecoveryMethods: () => void;
export {};
