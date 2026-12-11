// File: src/tokenRecordFromFeed.ts
//
// 2026-12-10 (owner: the Swap tab's ETH opened a bare "Ethereum" record with no logo, while the Send tab's showed the full one): a host with no record loader of its own (the stand-alone wallet) used to leave a token that arrived with only an address
// as it was. This is the wallet's own default loader: the record comes from the same token feed the pickers list (the engine's REMOTE_TOKEN_LIST, which treats the Hardhat chain as a Base fork), with the logo path every token image uses.
import { fetchAndBuildDataList } from '@sponsorcoin/spcoin-exchange-engine';
import { FEED_TYPE } from '@sponsorcoin/spcoin-common/context';
import type { TokenContract } from '@sponsorcoin/spcoin-common/context';
import { getTokenLogoURL } from '@sponsorcoin/spcoin-feeds/tokens';

export async function loadTokenRecordFromFeed(chainId: number, address: string): Promise<TokenContract | undefined> {
  if (!(chainId > 0) || !address) return undefined;
  const feed = await fetchAndBuildDataList(FEED_TYPE.REMOTE_TOKEN_LIST, chainId);
  const tokens = ((feed as { tokens?: TokenContract[] }).tokens ?? []);
  const found = tokens.find((t) => String(t.address ?? '').toLowerCase() === address.toLowerCase());
  if (!found) return undefined;
  return { ...found, chainId: found.chainId || chainId, logoURL: found.logoURL || getTokenLogoURL(chainId, found.address) } as TokenContract;
}
