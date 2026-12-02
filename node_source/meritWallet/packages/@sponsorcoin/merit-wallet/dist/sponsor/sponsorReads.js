// File: node_source/meritWallet/packages/@sponsorcoin/merit-wallet/src/sponsor/sponsorReads.ts
//
// 2026-10-09 -- the sponsor-side contract views the Sponsor and Rewards screens need, written once over an injected read function. The web app's equivalents are
// getSponsorRecipientRateKeys / getRecipientTransactionRecord / getAgentTransactionList / getSponsorTree in lib/context/helpers/sponsorDiscovery.ts (run-script based);
// here a host supplies `read` (the extension answers straight from the chain's RPC, a web host could keep run-script), so no host imports and no ethers.
// Pure TypeScript: tested with a stub node (test/sponsor.test.mjs).
/**
 * A read function that never has more than `concurrency` reads in flight and retries a failed read (with a short growing pause): a staking tree is many small reads, and a
 * node behind a rate limiter answers a burst of them with "503 Service Temporarily Unavailable". Wrapping an already throttled read is harmless.
 */
export function throttleRead(read, options = {}) {
    const concurrency = Math.max(1, options.concurrency ?? 4);
    const retries = options.retries ?? 2;
    const pauseMs = options.pauseMs ?? 250;
    if (read.__throttled)
        return read;
    let active = 0;
    const waiting = [];
    const acquire = () => new Promise((resolve) => {
        if (active < concurrency) {
            active += 1;
            resolve();
        }
        else
            waiting.push(() => { active += 1; resolve(); });
    });
    const release = () => {
        active -= 1;
        waiting.shift()?.();
    };
    const throttled = async (method, args) => {
        await acquire();
        try {
            for (let attempt = 0;; attempt++) {
                try {
                    return await read(method, args);
                }
                catch (error) {
                    if (attempt >= retries)
                        throw error;
                    await new Promise((resolve) => setTimeout(resolve, pauseMs * (attempt + 1)));
                }
            }
        }
        finally {
            release();
        }
    };
    throttled.__throttled = true;
    return throttled;
}
function strings(value) {
    return Array.isArray(value) ? value.map((v) => String(v)) : [];
}
function record(value) {
    return value && typeof value === 'object' ? value : {};
}
export async function getSponsorRecipientKeys(sponsor, read) {
    return strings(await read('getRecipientKeys', [{ key: 'Account Key', value: sponsor }]));
}
export async function getSponsorRecipientRateKeys(sponsor, recipient, read) {
    return strings(await read('getSponsorRecipientRates', [{ key: 'Sponsor Key', value: sponsor }, { key: 'Recipient Key', value: recipient }]));
}
export async function getRecipientRateAgentKeys(sponsor, recipient, rateKey, read) {
    return strings(await read('getRecipientRateAgentList', [{ key: 'Sponsor Key', value: sponsor }, { key: 'Recipient Key', value: recipient }, { key: 'Recipient Rate Key', value: rateKey }]));
}
/** The staked amount of one (sponsor, recipient, rate) bucket, raw decimal string. */
export async function getRecipientStaked(sponsor, recipient, rateKey, read) {
    const rec = record(await read('getRecipientTransaction', [{ key: 'Sponsor Key', value: sponsor }, { key: 'Recipient Key', value: recipient }, { key: 'Recipient Rate Key', value: rateKey }]));
    return String(rec.stakedSPCoins ?? '0');
}
/** Every agent-rate leaf of one agent inside a rate bucket, with its staked amount. */
export async function getAgentTransactionList(sponsor, recipient, rateKey, agent, read) {
    const agentRateKeys = strings(await read('getAgentRateList', [
        { key: 'Sponsor Key', value: sponsor },
        { key: 'Recipient Key', value: recipient },
        { key: 'Recipient Rate Key', value: rateKey },
        { key: 'Agent Key', value: agent },
    ]));
    return Promise.all(agentRateKeys.map(async (agentRateKey) => {
        const rec = record(await read('getAgentTransaction', [
            { key: 'Sponsor Key', value: sponsor },
            { key: 'Recipient Key', value: recipient },
            { key: 'Recipient Rate Key', value: rateKey },
            { key: 'Agent Key', value: agent },
            { key: 'Agent Rate Key', value: agentRateKey },
        ]));
        return { agentRateKey, stakedSPCoins: String(rec.stakedSPCoins ?? '0') };
    }));
}
/** The sponsor's whole staking tree: recipients -> rate buckets -> agents -> agent rates, each with its staked amount. */
export async function loadSponsorTree(sponsorKey, rawRead) {
    const sponsor = sponsorKey;
    const read = throttleRead(rawRead);
    const recipients = await getSponsorRecipientKeys(sponsor, read);
    return Promise.all(recipients.map(async (recipientKey) => {
        const rateKeys = await getSponsorRecipientRateKeys(sponsor, recipientKey, read);
        const rates = await Promise.all(rateKeys.map(async (recipientRateKey) => {
            const [stakedSPCoins, agentKeys] = await Promise.all([
                getRecipientStaked(sponsor, recipientKey, recipientRateKey, read),
                getRecipientRateAgentKeys(sponsor, recipientKey, recipientRateKey, read),
            ]);
            const agents = await Promise.all(agentKeys.map(async (agentKey) => ({ agentKey, rates: await getAgentTransactionList(sponsor, recipientKey, recipientRateKey, agentKey, read) })));
            return { recipientRateKey, stakedSPCoins, agents };
        }));
        return { recipientKey, rates };
    }));
}
/** What `sponsor` has staked with `recipient` across the pair's rate buckets (the web app's getStakedAmountForRecipient, without its cache). */
export async function getStakedRawForPair(sponsor, recipient, rawRead) {
    const read = throttleRead(rawRead);
    const rateKeys = await getSponsorRecipientRateKeys(sponsor, recipient, read);
    const amounts = await Promise.all(rateKeys.map((rateKey) => getRecipientStaked(sponsor, recipient, rateKey, read)));
    return amounts.reduce((sum, amount) => {
        try {
            return sum + BigInt(amount || '0');
        }
        catch {
            return sum;
        }
    }, 0n);
}
function sum(values) {
    return values.reduce((total, value) => {
        try {
            return total + BigInt(value || '0');
        }
        catch {
            return total;
        }
    }, 0n);
}
/** The sponsors of `account` (the contract's account links). */
export async function getSponsorsOfAccount(account, read) {
    const links = record(await read('getAccountLinks', [{ key: 'Account Key', value: account }]));
    return strings(links.sponsorKeys);
}
/**
 * 2026-11-13 (owner: Claim lists for Recipient and Agent): the list the Recipient / Agent Claim buttons open. Its rows are the SPONSORS of `account`, in the same tree shape as loadSponsorTree so the one list draws it
 * (here `recipientKey` holds the sponsor).
 *  - Recipient: each sponsor's rate buckets for this recipient, with the agents under them.
 *  - Agent: each sponsor's buckets (across every recipient it sponsors) where this agent appears; a bucket holds only this agent's stake, buckets of the same rate are added together.
 */
export async function loadRoleSponsorTree(role, account, rawRead) {
    const read = throttleRead(rawRead);
    const sponsors = role === 'Recipient' ? await getSponsorsOfAccount(account, read) : strings(await read('getAgentSponsorKeys', [{ key: 'Agent Key', value: account }]));
    return Promise.all(sponsors.map(async (sponsorKey) => {
        if (role === 'Recipient') {
            const rateKeys = await getSponsorRecipientRateKeys(sponsorKey, account, read);
            const rates = await Promise.all(rateKeys.map(async (recipientRateKey) => {
                const [stakedSPCoins, agentKeys] = await Promise.all([
                    getRecipientStaked(sponsorKey, account, recipientRateKey, read),
                    getRecipientRateAgentKeys(sponsorKey, account, recipientRateKey, read),
                ]);
                const agents = await Promise.all(agentKeys.map(async (agentKey) => ({ agentKey, rates: await getAgentTransactionList(sponsorKey, account, recipientRateKey, agentKey, read) })));
                return { recipientRateKey, stakedSPCoins, agents };
            }));
            return { recipientKey: sponsorKey, rates };
        }
        const byRate = new Map();
        const sourcesOf = new Map();
        // 2026-12-01: each merged recipient's own stake, known from the chain reads alone (the reward figures come later, with the chain clock)
        const stakeOf = new Map();
        const recipients = await getSponsorRecipientKeys(sponsorKey, read);
        for (const recipientKey of recipients) {
            const rateKeys = await getSponsorRecipientRateKeys(sponsorKey, recipientKey, read);
            for (const recipientRateKey of rateKeys) {
                const agentKeys = await getRecipientRateAgentKeys(sponsorKey, recipientKey, recipientRateKey, read);
                if (!agentKeys.some((key) => key.toLowerCase() === account.toLowerCase()))
                    continue;
                const leaves = await getAgentTransactionList(sponsorKey, recipientKey, recipientRateKey, account, read);
                const bucket = byRate.get(recipientRateKey) ?? new Map();
                for (const leaf of leaves) {
                    bucket.set(leaf.agentRateKey, (bucket.get(leaf.agentRateKey) ?? 0n) + sum([leaf.stakedSPCoins]));
                    const sourceKey = `${recipientRateKey}:${leaf.agentRateKey}`;
                    sourcesOf.set(sourceKey, [...(sourcesOf.get(sourceKey) ?? []), recipientKey]);
                    stakeOf.set(sourceKey, { ...(stakeOf.get(sourceKey) ?? {}), [recipientKey]: { staked: sum([leaf.stakedSPCoins]).toString() } });
                }
                byRate.set(recipientRateKey, bucket);
            }
        }
        const rates = [...byRate.entries()].map(([recipientRateKey, leaves]) => {
            const agentRates = [...leaves.entries()].map(([agentRateKey, amount]) => ({ agentRateKey, stakedSPCoins: amount.toString(), recipients: sourcesOf.get(`${recipientRateKey}:${agentRateKey}`) ?? [], byRecipient: stakeOf.get(`${recipientRateKey}:${agentRateKey}`) }));
            return { recipientRateKey, stakedSPCoins: sum(agentRates.map((leaf) => leaf.stakedSPCoins)).toString(), agents: [{ agentKey: account, rates: agentRates }] };
        });
        return { recipientKey: sponsorKey, rates };
    }));
}
