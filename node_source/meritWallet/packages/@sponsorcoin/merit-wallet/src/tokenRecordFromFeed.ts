// File: src/tokenRecordFromFeed.ts
//
// 2026-12-10 (owner: the Swap tab's ETH opened a bare "Ethereum" record with no logo, while the Send tab's showed the full one): a host with no record loader of its own (the stand-alone wallet) used to leave a token that arrived with only an address
// as it was. This is the wallet's own default loader: the record comes from the same token feed the pickers list (the engine's TOKEN_LIST, which treats the Hardhat chain as a Base fork), with the logo path every token image uses.
import { fetchAndBuildDataList, getNativeTokenMeta } from '@sponsorcoin/spcoin-exchange-engine';
import { FEED_TYPE } from '@sponsorcoin/spcoin-common/context';
import type { TokenContract } from '@sponsorcoin/spcoin-common/context';
import { getTokenLogoURL } from '@sponsorcoin/spcoin-feeds/tokens';

export async function loadTokenRecordFromFeed(chainId: number, address: string): Promise<TokenContract | undefined> {
  if (!(chainId > 0) || !address) return undefined;
  // 2026-12-26 (owner: the ETH row opened Token Details with "?" and N/A): the native token is not in the token list; its record is the chain's native-token info (name, symbol, decimals, from the start-up bundle) with its own logo, shown small first then the large one
  if (/^0xe{40}$/i.test(address)) {
    const meta = await getNativeTokenMeta(chainId, { timeoutMs: 6000 }).catch(() => undefined);
    if (!meta) return undefined;
    return { address, chainId, name: meta.name, symbol: meta.symbol, decimals: meta.decimals, logoURL: getTokenLogoURL(chainId, address), amount: 0n, balance: 0n, totalSupply: 0n } as TokenContract;
  }
  const feed = await fetchAndBuildDataList(FEED_TYPE.TOKEN_LIST, chainId);
  const tokens = ((feed as { tokens?: TokenContract[] }).tokens ?? []);
  const found = tokens.find((t) => String(t.address ?? '').toLowerCase() === address.toLowerCase());
  if (!found) return undefined;
  return { ...found, chainId: found.chainId || chainId, logoURL: found.logoURL || getTokenLogoURL(chainId, found.address) } as TokenContract;
}
