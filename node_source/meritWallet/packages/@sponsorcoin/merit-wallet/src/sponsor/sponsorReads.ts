// File: node_source/meritWallet/packages/@sponsorcoin/merit-wallet/src/sponsor/sponsorReads.ts
//
// 2026-10-09 -- the sponsor-side contract views the Sponsor and Rewards screens need, written once over an injected read function. The web app's equivalents are
// getSponsorRecipientRateKeys / getRecipientTransactionRecord / getAgentTransactionList / getSponsorTree in lib/context/helpers/sponsorDiscovery.ts (run-script based);
// here a host supplies `read` (the extension answers straight from the chain's RPC, a web host could keep run-script), so no host imports and no ethers.
// Pure TypeScript: tested with a stub node (test/sponsor.test.mjs).

/** One contract view: the method name and its positional arguments, as key/value pairs (the run-script step shape). */
export type ChainRead = (method: string, args: { key: string; value: string }[]) => Promise<unknown>;

/**
 * A read function that never has more than `concurrency` reads in flight and retries a failed read (with a short growing pause): a staking tree is many small reads, and a
 * node behind a rate limiter answers a burst of them with "503 Service Temporarily Unavailable". Wrapping an already throttled read is harmless.
 */
export function throttleRead(read: ChainRead, options: { concurrency?: number; retries?: number; pauseMs?: number } = {}): ChainRead {
  const concurrency = Math.max(1, options.concurrency ?? 4);
  const retries = options.retries ?? 2;
  const pauseMs = options.pauseMs ?? 250;
  if ((read as ChainRead & { __throttled?: boolean }).__throttled) return read;
  let active = 0;
  const waiting: (() => void)[] = [];
  const acquire = () =>
    new Promise<void>((resolve) => {
      if (active < concurrency) {
        active += 1;
        resolve();
      } else waiting.push(() => { active += 1; resolve(); });
    });
  const release = () => {
    active -= 1;
    waiting.shift()?.();
  };
  const throttled: ChainRead = async (method, args) => {
    await acquire();
    try {
      for (let attempt = 0; ; attempt++) {
        try {
          return await read(method, args);
        } catch (error) {
          if (attempt >= retries) throw error;
          await new Promise((resolve) => setTimeout(resolve, pauseMs * (attempt + 1)));
        }
      }
    } finally {
      release();
    }
  };
  (throttled as ChainRead & { __throttled?: boolean }).__throttled = true;
  return throttled;
}

export interface TreeAgentRate {
  agentRateKey: string;
  stakedSPCoins: string;
  /** Claim lists only (addPendingToTree): the reward this leaf has earned so far for the role being claimed, raw base units. */
  pending?: string;
  /** Sponsor Claim lists only: the agent's cut of the pool this leaf has earned so far, raw base units (shown beside the sponsor's own reward, 2026-11-18). */
  agentSharePending?: string;
  /** Agent Claim lists only: the recipients whose buckets were merged into this leaf (the reward clocks are per (sponsor, recipient) bucket). */
  recipients?: string[];
  /** Agent Claim lists only (2026-12-01): per merged recipient, its staked amount in the bucket and the sponsor's, recipient's and agent's cuts earned so far, raw base units. */
  byRecipient?: Record<string, { staked: string; sponsor?: string; recipient?: string; agent?: string }>;
}
export interface TreeAgent {
  agentKey: string;
  rates: TreeAgentRate[];
}
export interface TreeRate {
  recipientRateKey: string;
  /** Raw base units, decimal string. */
  stakedSPCoins: string;
  agents: TreeAgent[];
  /** Claim lists only (addPendingToTree): the reward the bucket's own stake (not its agents') has earned so far for the role being claimed, raw base units. */
  pendingDirect?: string;
  /** Sponsor Claim lists only: the recipient's cut of this bucket (its own stake plus every agent leaf) earned so far, raw base units (2026-11-18). */
  recipientSharePending?: string;
  /** Claim lists (2026-12-01): the sponsor's own cut of this bucket (its own stake plus every agent leaf), raw base units. The Recipient Claim list's Sponsor row. */
  sponsorSharePending?: string;
}
export interface TreeRecipient {
  recipientKey: string;
  rates: TreeRate[];
}

function strings(value: unknown): string[] {
  return Array.isArray(value) ? value.map((v) => String(v)) : [];
}

function record(value: unknown): Record<string, unknown> {
  return value && typeof value === 'object' ? (value as Record<string, unknown>) : {};
}

export async function getSponsorRecipientKeys(sponsor: string, read: ChainRead): Promise<string[]> {
  return strings(await read('getRecipientKeys', [{ key: 'Account Key', value: sponsor }]));
}

export async function getSponsorRecipientRateKeys(sponsor: string, recipient: string, read: ChainRead): Promise<string[]> {
  return strings(await read('getSponsorRecipientRates', [{ key: 'Sponsor Key', value: sponsor }, { key: 'Recipient Key', value: recipient }]));
}

export async function getRecipientRateAgentKeys(sponsor: string, recipient: string, rateKey: string, read: ChainRead): Promise<string[]> {
  return strings(
    await read('getRecipientRateAgentList', [{ key: 'Sponsor Key', value: sponsor }, { key: 'Recipient Key', value: recipient }, { key: 'Recipient Rate Key', value: rateKey }]),
  );
}

/** The staked amount of one (sponsor, recipient, rate) bucket, raw decimal string. */
export async function getRecipientStaked(sponsor: string, recipient: string, rateKey: string, read: ChainRead): Promise<string> {
  const rec = record(
    await read('getRecipientTransaction', [{ key: 'Sponsor Key', value: sponsor }, { key: 'Recipient Key', value: recipient }, { key: 'Recipient Rate Key', value: rateKey }]),
  );
  return String(rec.stakedSPCoins ?? '0');
}

/** Every agent-rate leaf of one agent inside a rate bucket, with its staked amount. */
export async function getAgentTransactionList(sponsor: string, recipient: string, rateKey: string, agent: string, read: ChainRead): Promise<TreeAgentRate[]> {
  const agentRateKeys = strings(
    await read('getAgentRateList', [
      { key: 'Sponsor Key', value: sponsor },
      { key: 'Recipient Key', value: recipient },
      { key: 'Recipient Rate Key', value: rateKey },
      { key: 'Agent Key', value: agent },
    ]),
  );
  return Promise.all(
    agentRateKeys.map(async (agentRateKey) => {
      const rec = record(
        await read('getAgentTransaction', [
          { key: 'Sponsor Key', value: sponsor },
          { key: 'Recipient Key', value: recipient },
          { key: 'Recipient Rate Key', value: rateKey },
          { key: 'Agent Key', value: agent },
          { key: 'Agent Rate Key', value: agentRateKey },
        ]),
      );
      return { agentRateKey, stakedSPCoins: String(rec.stakedSPCoins ?? '0') };
    }),
  );
}

/** The sponsor's whole staking tree: recipients -> rate buckets -> agents -> agent rates, each with its staked amount. */
export async function loadSponsorTree(sponsorKey: string, rawRead: ChainRead): Promise<TreeRecipient[]> {
  const sponsor = sponsorKey;
  const read = throttleRead(rawRead);
  const recipients = await getSponsorRecipientKeys(sponsor, read);
  return Promise.all(
    recipients.map(async (recipientKey): Promise<TreeRecipient> => {
      const rateKeys = await getSponsorRecipientRateKeys(sponsor, recipientKey, read);
      const rates = await Promise.all(
        rateKeys.map(async (recipientRateKey): Promise<TreeRate> => {
          const [stakedSPCoins, agentKeys] = await Promise.all([
            getRecipientStaked(sponsor, recipientKey, recipientRateKey, read),
            getRecipientRateAgentKeys(sponsor, recipientKey, recipientRateKey, read),
          ]);
          const agents = await Promise.all(
            agentKeys.map(async (agentKey): Promise<TreeAgent> => ({ agentKey, rates: await getAgentTransactionList(sponsor, recipientKey, recipientRateKey, agentKey, read) })),
          );
          return { recipientRateKey, stakedSPCoins, agents };
        }),
      );
      return { recipientKey, rates };
    }),
  );
}

/** What `sponsor` has staked with `recipient` across the pair's rate buckets (the web app's getStakedAmountForRecipient, without its cache). */
export async function getStakedRawForPair(sponsor: string, recipient: string, rawRead: ChainRead): Promise<bigint> {
  const read = throttleRead(rawRead);
  const rateKeys = await getSponsorRecipientRateKeys(sponsor, recipient, read);
  const amounts = await Promise.all(rateKeys.map((rateKey) => getRecipientStaked(sponsor, recipient, rateKey, read)));
  return amounts.reduce<bigint>((sum, amount) => {
    try {
      return sum + BigInt(amount || '0');
    } catch {
      return sum;
    }
  }, 0n);
}

function sum(values: string[]): bigint {
  return values.reduce<bigint>((total, value) => {
    try {
      return total + BigInt(value || '0');
    } catch {
      return total;
    }
  }, 0n);
}

/** The sponsors of `account` (the contract's account links). */
export async function getSponsorsOfAccount(account: string, read: ChainRead): Promise<string[]> {
  const links = record(await read('getAccountLinks', [{ key: 'Account Key', value: account }]));
  return strings(links.sponsorKeys);
}

/**
 * 2026-11-13 (owner: Claim lists for Recipient and Agent): the list the Recipient / Agent Claim buttons open. Its rows are the SPONSORS of `account`, in the same tree shape as loadSponsorTree so the one list draws it
 * (here `recipientKey` holds the sponsor).
 *  - Recipient: each sponsor's rate buckets for this recipient, with the agents under them.
 *  - Agent: each sponsor's buckets (across every recipient it sponsors) where this agent appears; a bucket holds only this agent's stake, buckets of the same rate are added together.
 */
export async function loadRoleSponsorTree(role: 'Recipient' | 'Agent', account: string, rawRead: ChainRead): Promise<TreeRecipient[]> {
  const read = throttleRead(rawRead);
  const sponsors = role === 'Recipient' ? await getSponsorsOfAccount(account, read) : strings(await read('getAgentSponsorKeys', [{ key: 'Agent Key', value: account }]));
  return Promise.all(
    sponsors.map(async (sponsorKey): Promise<TreeRecipient> => {
      if (role === 'Recipient') {
        const rateKeys = await getSponsorRecipientRateKeys(sponsorKey, account, read);
        const rates = await Promise.all(
          rateKeys.map(async (recipientRateKey): Promise<TreeRate> => {
            const [stakedSPCoins, agentKeys] = await Promise.all([
              getRecipientStaked(sponsorKey, account, recipientRateKey, read),
              getRecipientRateAgentKeys(sponsorKey, account, recipientRateKey, read),
            ]);
            const agents = await Promise.all(
              agentKeys.map(async (agentKey): Promise<TreeAgent> => ({ agentKey, rates: await getAgentTransactionList(sponsorKey, account, recipientRateKey, agentKey, read) })),
            );
            return { recipientRateKey, stakedSPCoins, agents };
          }),
        );
        return { recipientKey: sponsorKey, rates };
      }
      const byRate = new Map<string, Map<string, bigint>>();
      const sourcesOf = new Map<string, string[]>();
      // 2026-12-01: each merged recipient's own stake, known from the chain reads alone (the reward figures come later, with the chain clock)
      const stakeOf = new Map<string, Record<string, { staked: string }>>();
      const recipients = await getSponsorRecipientKeys(sponsorKey, read);
      for (const recipientKey of recipients) {
        const rateKeys = await getSponsorRecipientRateKeys(sponsorKey, recipientKey, read);
        for (const recipientRateKey of rateKeys) {
          const agentKeys = await getRecipientRateAgentKeys(sponsorKey, recipientKey, recipientRateKey, read);
          if (!agentKeys.some((key) => key.toLowerCase() === account.toLowerCase())) continue;
          const leaves = await getAgentTransactionList(sponsorKey, recipientKey, recipientRateKey, account, read);
          const bucket = byRate.get(recipientRateKey) ?? new Map<string, bigint>();
          for (const leaf of leaves) {
            bucket.set(leaf.agentRateKey, (bucket.get(leaf.agentRateKey) ?? 0n) + sum([leaf.stakedSPCoins]));
            const sourceKey = `${recipientRateKey}:${leaf.agentRateKey}`;
            sourcesOf.set(sourceKey, [...(sourcesOf.get(sourceKey) ?? []), recipientKey]);
            stakeOf.set(sourceKey, { ...(stakeOf.get(sourceKey) ?? {}), [recipientKey]: { staked: sum([leaf.stakedSPCoins]).toString() } });
          }
          byRate.set(recipientRateKey, bucket);
        }
      }
      const rates: TreeRate[] = [...byRate.entries()].map(([recipientRateKey, leaves]) => {
        const agentRates = [...leaves.entries()].map(([agentRateKey, amount]) => ({ agentRateKey, stakedSPCoins: amount.toString(), recipients: sourcesOf.get(`${recipientRateKey}:${agentRateKey}`) ?? [], byRecipient: stakeOf.get(`${recipientRateKey}:${agentRateKey}`) }));
        return { recipientRateKey, stakedSPCoins: sum(agentRates.map((leaf) => leaf.stakedSPCoins)).toString(), agents: [{ agentKey: account, rates: agentRates }] };
      });
      return { recipientKey: sponsorKey, rates };
    }),
  );
}
