// File: src/externalSigners.ts
//
// 2027-01-01 (owner: a wallet checked on the wallet list must be on the Active Account Selection page; an unchecked one must not): the signers this browser wallet does not hold itself. The account page
// lists one group per REGISTERED signer, so without these a checked MetaMask / Merit (Ext) / Ledger / Trezor had nothing to show. Keys never come here: every request goes to the other wallet or the device.
// The Merit web app's wallet is not here: it is reached through the two apps' own connect protocol, which this page does not speak yet.
import { createHardwareAuthenticator, createInjectedAuthenticator, createLedgerTransport, createTrezorTransport, discoverWallets, findMeritWallet, } from '@sponsorcoin/merit-wallet';
import { getNetworkConfiguration } from '@sponsorcoin/spcoin-feeds/networks';
import { withExtensionRows, withMetaMaskRows } from './rowConnections';
const METAMASK_RDNS = 'io.metamask';
export function createExternalSigners(chains) {
    /** One JSON-RPC call to the chain: nonce, gas and fees before a device signs, and the broadcast of what it signed. */
    const rpc = async (chainId, method, params) => {
        const url = chains.find((c) => c.chainId === chainId)?.rpcUrl ?? getNetworkConfiguration(chainId)?.rpcUrl;
        if (!url)
            throw new Error(`No RPC is configured for chain ${chainId}.`);
        const response = await fetch(url, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ jsonrpc: '2.0', id: 1, method, params }) });
        const body = (await response.json());
        if (body.error)
            throw new Error(body.error.message || `${method} failed.`);
        return body.result;
    };
    const hardware = (transport) => createHardwareAuthenticator(transport, { broadcast: async (raw, chainId) => String(await rpc(chainId, 'eth_sendRawTransaction', [raw])) });
    const metaMask = createInjectedAuthenticator({
        id: 'injected:io.metamask', label: 'MetaMask', displayName: 'MetaMask', badge: 'MetaMask',
        getProvider: async () => (await discoverWallets(window, 150).catch(() => [])).find((d) => d.info.rdns === METAMASK_RDNS)?.provider
            ?? window.ethereum,
    });
    // 2027-01-02 (owner: changes must show at once): finding the extension waits a fixed 300 ms for every wallet to announce itself, and the account list asks several times per change, so the one found is kept
    let merit;
    const meritProvider = async () => (merit ?? (merit = (await findMeritWallet(window))?.provider));
    const extension = createInjectedAuthenticator({
        id: 'injected:org.sponsorcoin.merit', label: 'Merit extension', displayName: 'Merit (Ext)', badge: 'Extension',
        getProvider: meritProvider,
        connectMethod: 'merit_requestConnection',
    });
    const ledger = hardware(createLedgerTransport({
        loadTransport: () => import('@ledgerhq/hw-transport-webhid'),
        loadEthApp: () => import('@ledgerhq/hw-app-eth'),
        rpc,
    }));
    const trezor = hardware(createTrezorTransport({
        loadConnect: () => import('@trezor/connect-web'),
        manifest: { appName: 'SponsorCoin', appUrl: window.location.origin, email: 'support@sponsorcoin.org' },
        rpc,
    }));
    // every account row of the two software wallets has its Connect / Disconnect button
    return [withExtensionRows(extension, meritProvider), withMetaMaskRows(metaMask), ledger, trezor];
}
/** The signer every part of the app signs with: the vault for the vault's own accounts, otherwise the registered wallet that holds the account. */
export function routeSigning(vault, signerFor) {
    const pick = (address) => signerFor(address) ?? vault;
    return {
        ...vault,
        signMessage: (address, message, display) => pick(address).signMessage(address, message, display),
        signTypedData: async (address, typedData) => {
            const signer = pick(address);
            if (!signer.signTypedData)
                throw new Error(`${signer.label} cannot sign this kind of message.`);
            return signer.signTypedData(address, typedData);
        },
        sendTransaction: (tx) => pick(tx.from).sendTransaction(tx),
    };
}
