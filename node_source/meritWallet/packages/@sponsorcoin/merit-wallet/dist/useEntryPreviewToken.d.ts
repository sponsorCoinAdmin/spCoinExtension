import type { TokenContract } from '@sponsorcoin/spcoin-common/context';
export declare function useEntryPreviewToken(): {
    previewToken: TokenContract | undefined;
    globalPreviewToken: TokenContract | undefined;
    setPreviewTokenContract: (contract: TokenContract | undefined) => void;
};
