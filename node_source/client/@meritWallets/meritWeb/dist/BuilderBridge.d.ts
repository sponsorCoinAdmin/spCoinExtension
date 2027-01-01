import React from 'react';
type SiteSigner = (address: string, message: string, action: 'save' | 'remove') => Promise<string>;
/** The wallet gives the bridge its way to sign once the person has approved. */
export declare function setSiteSigner(signer: SiteSigner | null): void;
export default function BuilderBridge(): React.JSX.Element | null;
export {};
