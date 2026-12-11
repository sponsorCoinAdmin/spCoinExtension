import type { TokenContract } from '@sponsorcoin/spcoin-common/context';
export declare function loadTokenRecordFromFeed(chainId: number, address: string): Promise<TokenContract | undefined>;
