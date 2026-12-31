// File: src/account/form/useAccountForm.ts
//
// 2026-10-09 (docs/nodeSourceMigrationPlan.txt row 18) -- the account editor's state and actions (load an account, edit the fields, pick an avatar, sign in and save), moved from the web app's useCreateAccountForm so
// the web app and the extension run one editor. What differs per host is the AccountFormHost: how the saving account signs (the web app's Hardhat keystore or MetaMask; the extension's vault), who may edit whom, and the
// base URL of the hosted API for the sign-in. Loading and saving the record use the engine's account store; messages go to the shared message panel.
'use client';
import { signInForToken } from '../signIn';
import { panelPopupStore } from '../../panelPopupStore';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { STATUS } from '@sponsorcoin/spcoin-common/context';
import { deleteRoleRecord, getAccountLogoURL, loadAccountRecord, peekAccountProfile, saveAccountLogo, saveAccountRecord, saveRoleLogo, saveRoleRecord, useCacheRefreshHandler, useErrorMessage, usePanelTree, getAccountServiceUrl, engineTrace, } from '@sponsorcoin/spcoin-exchange-engine';
import { DEFAULT_ACCOUNT_LOGO_URL, EMPTY_FORM_DATA, FORM_ERROR_FOCUS_ORDER, FORM_FIELDS, ensureAbsoluteAssetURL, getAbsoluteFieldError, getFieldTooLargeMessage, isValidEmail, isValidWebsite, normalizeAddress, CONTACT_EXTRA_FIELDS, CONTACT_ROWS, EMPTY_ROLE_META, isValidPhone, nonEmptyExtras, roleMetaFromRecord, shouldBlockAdditionalInput, trimForm, trimRoleMeta, withCacheBust, } from './formHelpers';
import { useAccountFormDerivedState } from './useAccountFormDerivedState';
import { useAccountLiveRefresh } from './useAccountLiveRefresh';
import { registryRoleOf, useRoleRecord } from './useRoleRecord';
import { registerCache } from '@sponsorcoin/spcoin-feeds/shared';
function isAddress(value) {
    return /^0[xX][0-9a-fA-F]{40}$/.test(String(value ?? '').trim());
}
/** The form's fields from a stored account record (anything missing or of the wrong type becomes empty). */
function accountFormDataFromRecord(record) {
    return {
        name: typeof record.name === 'string' ? record.name : '',
        symbol: typeof record.symbol === 'string' ? record.symbol : '',
        ...roleMetaFromRecord(record),
        email: typeof record.email === 'string' ? record.email : '',
        website: typeof record.website === 'string' ? record.website : '',
        description: typeof record.description === 'string' ? record.description : '',
        // the Recipient and Agent fields are not part of the account's own record: they come from the registry records (useRoleRecord)
        recipient: { ...EMPTY_ROLE_META },
        agent: { ...EMPTY_ROLE_META },
    };
}
/** The record's logo as an absolute URL (the default logo when it has none). */
// 2026-12-24 (owner; dump: a bare 'Unnamed Account' record with no picture replaced the starting avatar with the embedded Anonymous one, and the real one came 20 s later): a record with no picture of its own is drawn from the account's standard avatar address; its small file is tried, and Anonymous shows only when that file is confirmed missing.
function recordLogoURL(record, address) {
    const own = String(record?.logoURL ?? '').trim();
    const standard = address ? getAccountLogoURL(address) : '';
    return ensureAbsoluteAssetURL(own && own !== DEFAULT_ACCOUNT_LOGO_URL ? own : standard || DEFAULT_ACCOUNT_LOGO_URL);
}
const lastLogos = new Map();
// Refresh forgets the remembered pictures, so a changed picture shows
registerCache('account.lastLogos', () => lastLogos.clear());
const lastLogoOf = (address) => lastLogos.get(String(address ?? '').trim().toLowerCase());
// 2026-12-24 (owner: the account panel opens on the grey silhouette, then the picture arrives late): the account's own picture is usually already held by the account store (the wallet list read it), so the panel starts from it, never from the default
// 2026-12-24 (owner: the panel opens showing Anonymous.png instead of the account's small avatar; replace Anonymous with the small avatar and do not load Anonymous first): with nothing held, the panel starts from the account's own standard avatar address (its SMALL file is drawn and is the one the preload warmed); Anonymous only appears if that picture is confirmed missing.
const heldLogoOf = (address) => { if (!address)
    return undefined; const url = peekAccountProfile(address)?.logoURL; if (url && !/\/(recipients|agents)\//i.test(url) && url !== DEFAULT_ACCOUNT_LOGO_URL)
    return url; const standard = getAccountLogoURL(address); return standard && standard !== DEFAULT_ACCOUNT_LOGO_URL ? standard : undefined; };
const rememberLogo = (address, url) => {
    const key = String(address ?? '').trim().toLowerCase();
    if (key && url && url !== DEFAULT_ACCOUNT_LOGO_URL)
        lastLogos.set(key, url);
};
export function useAccountForm({ connected, activeAddress, targetAddress, initialLogoURL, sessionWithoutConnection = false, role = 'sponsor', host }) {
    const [publicKey, setPublicKey] = useState('');
    const [formData, setFormData] = useState({ ...EMPTY_FORM_DATA });
    const [errors, setErrors] = useState({});
    const [errorFocusTick, setErrorFocusTick] = useState(0);
    const [baselineData, setBaselineData] = useState({
        ...EMPTY_FORM_DATA,
    });
    const [accountExists, setAccountExists] = useState(false);
    const [isLoadingAccount, setIsLoadingAccount] = useState(false);
    const [isSaving, setIsSaving] = useState(false);
    const [logoFile, setLogoFile] = useState(null);
    // 2026-12-19 (owner: the Agent / Recipient registry): the picture picked belongs to the group it was picked in (the Sponsor picture is the account's own; a Recipient's or Agent's is its own avatar.png in its registry folder)
    const [logoRole, setLogoRole] = useState('sponsor');
    // 2026-12-19: the Recipient and Agent fields. What is shown is the registry record; what the person has typed over it is kept here per account (the record itself is never edited in place, so a read that finishes late cannot undo an edit).
    const [roleEdits, setRoleEdits] = useState({ address: '' });
    const [resolvedAccountAddress, setResolvedAccountAddress] = useState('');
    const [invalidAddressPopupPreviousAddress, setInvalidAddressPopupPreviousAddress] = useState(null);
    // eslint-disable-next-line @typescript-eslint/prefer-nullish-coalescing -- an empty-string logoURL is not a usable URL and should fall back too, same as unset
    // 2026-12-21: a screen that is shown again (Back from a list) starts from the picture this account last showed, not the default silhouette; nothing else would set it again when the saved record has not changed
    const [serverLogoURL, setServerLogoURL] = useState(initialLogoURL || lastLogoOf(targetAddress) || heldLogoOf(targetAddress) || DEFAULT_ACCOUNT_LOGO_URL);
    useEffect(() => { rememberLogo(targetAddress, serverLogoURL); }, [targetAddress, serverLogoURL]);
    // 2026-12-24 (owner: add debugging): which picture the panel started from and why (the ladybug dump prints it)
    useEffect(() => { engineTrace('accountForm:startPicture', { address: targetAddress, fromCaller: initialLogoURL ?? '(none)', lastShown: lastLogoOf(targetAddress) ?? '(none)', held: heldLogoOf(targetAddress) ?? '(none)', showing: String(serverLogoURL).replace(/^.*\/assets\//, '/assets/').slice(0, 90) }); }, [targetAddress]);
    const initialLogoURLRef = useRef(initialLogoURL);
    const logoFileInputRef = useRef(null);
    const descriptionTextareaRef = useRef(null);
    const [, setStatusMessage] = useErrorMessage();
    const { openPanel } = usePanelTree();
    const showStatusMessage = (msg, status, source) => {
        setStatusMessage({ errCode: 0, msg, source, status });
        openPanel('MESSAGE_PANEL', source);
    };
    const resizeDescriptionTextarea = (el) => {
        const target = el ?? descriptionTextareaRef.current;
        if (!target)
            return;
        target.style.height = 'auto';
        target.style.height = `${target.scrollHeight}px`;
    };
    const resetLoadedAccountState = () => {
        setPublicKey('');
        setFormData({ ...EMPTY_FORM_DATA });
        setBaselineData({ ...EMPTY_FORM_DATA });
        setAccountExists(false);
        setResolvedAccountAddress('');
        setErrors({});
        setLogoFile(null);
        setServerLogoURL(DEFAULT_ACCOUNT_LOGO_URL);
    };
    const requestedTargetAddress = useMemo(() => (isAddress(String(targetAddress ?? '').trim()) ? normalizeAddress(String(targetAddress)) : ''), [targetAddress]);
    const normalizedActiveAddress = useMemo(() => (isAddress(String(activeAddress ?? '').trim()) ? normalizeAddress(String(activeAddress)) : ''), [activeAddress]);
    // Which account's data to DISPLAY — always the requested target when one is
    // given, regardless of authSignerSource. authSignerSource only decides who
    // is authorized to SIGN a save (checked separately below, around the
    // "Connected account mismatch" error) — it must never also decide whose
    // data gets shown, or viewing any RECIPIENT_ACCOUNT/SPONSOR_ACCOUNT/
    // AGENT_ACCOUNT panel while MetaMask is the active wallet source would
    // silently swap in whichever address MetaMask itself currently has
    // selected instead of the account actually being viewed (the bug this
    // replaced: AccountPanelContent.tsx always passes authSignerSource:
    // 'metamask' whenever walletSource is MetaMask, with no guarantee that the
    // account being viewed is the connected one — unlike EditAccountPageClient.tsx,
    // whose 'metamask' source is only ever chosen when they already match).
    const initialAccountAddress = requestedTargetAddress || normalizedActiveAddress;
    const isAuthSessionAvailable = connected || sessionWithoutConnection;
    useEffect(() => {
        if (!initialAccountAddress) {
            if (sessionWithoutConnection)
                return;
        }
        setPublicKey(initialAccountAddress);
    }, [sessionWithoutConnection, initialAccountAddress]);
    const showServerLogo = useAccountLiveRefresh({ address: initialAccountAddress, resolveAvatar: host.resolveAvatar, baselineData, formDataFromRecord: accountFormDataFromRecord, setFormData, setBaselineData, setServerLogoURL });
    // Keep ref current so the address-change effect always reads the latest value
    useEffect(() => { initialLogoURLRef.current = initialLogoURL; });
    // When the target account changes, immediately show the known logo rather than
    // keeping the previous account's logo while hydrateAccount fetches the new one.
    useEffect(() => {
        const known = initialLogoURLRef.current || heldLogoOf(initialAccountAddress);
        if (known)
            setServerLogoURL(known);
    }, [initialAccountAddress]);
    useEffect(() => {
        if (sessionWithoutConnection)
            return;
        if (initialAccountAddress)
            return;
        resetLoadedAccountState();
    }, [sessionWithoutConnection, initialAccountAddress]);
    useEffect(() => {
        resizeDescriptionTextarea();
    }, [formData.description]);
    // Stable across renders (keyed only on the address itself) so it can be
    // reused both by the mount/address-change effect below and by the Merit
    // Wallet's refresh-icon handler — previously this was inline inside the
    // effect, which meant nothing else could re-trigger it: clicking refresh
    // while this panel was open silently did nothing, since neither
    // initialAccountAddress nor isAuthSessionAvailable change on a refresh
    // click.
    const hydrateAccount = useCallback(async (signal) => {
        if (!initialAccountAddress)
            return;
        setIsLoadingAccount(true);
        const normalizedAddress = initialAccountAddress;
        const apply = (record) => {
            const loaded = accountFormDataFromRecord(record);
            engineTrace('accountForm:apply', { address: normalizedAddress.slice(0, 8), name: loaded.name, symbol: loaded.symbol, website: loaded.website });
            setPublicKey(normalizedAddress);
            setResolvedAccountAddress(normalizedAddress);
            setAccountExists(true);
            setFormData(loaded);
            setBaselineData(loaded);
            setErrors({});
            setLogoFile(null);
            // 2026-12-24 (owner: the picture loads about 4 times): a READ shows the address the record gives, as it is (its own ?v= is the file's time stamp). withCacheBust added a new time to it on every read, so every read was a new address and the browser fetched the same picture again.
            showServerLogo(recordLogoURL(record, normalizedAddress), normalizedAddress);
        };
        let shownKey = null;
        try {
            // docs/re-architect_WIP/meritMigration.txt row 37: show what is already known AT ONCE. The header loaded this account into the registry, so a cached read resolves immediately; the forced read below then refreshes it in the background and updates the form only if it comes back different
            // (it used to wait for the network alone, which on the web is queued behind a dozen other calls for 10 to 25 seconds).
            try {
                const cached = (await loadAccountRecord(normalizedAddress, { signal }));
                if (signal?.aborted)
                    return;
                apply(cached);
                shownKey = JSON.stringify(accountFormDataFromRecord(cached));
                setIsLoadingAccount(false);
            }
            catch (error) {
                // nothing cached and the network read failed: the forced read below decides
                engineTrace('accountForm: cached read failed', { address: normalizedAddress, error: error instanceof Error ? error.message : String(error) });
            }
            const record = (await loadAccountRecord(normalizedAddress, { forceRefresh: true, signal }));
            if (signal?.aborted)
                return;
            if (shownKey === null) {
                apply(record);
            }
            else if (JSON.stringify(accountFormDataFromRecord(record)) !== shownKey) {
                // the refresh differs from what was shown: update it, but never over what the user has typed in the meantime (the form is editable while the refresh is pending)
                const fresh = accountFormDataFromRecord(record);
                engineTrace('accountForm:forcedRead', { address: normalizedAddress.slice(0, 8), name: fresh.name, symbol: fresh.symbol, website: fresh.website });
                setFormData((current) => (JSON.stringify(current) === shownKey ? fresh : current));
                setBaselineData(fresh);
                showServerLogo(recordLogoURL(record, normalizedAddress), normalizedAddress);
            }
        }
        catch (error) {
            engineTrace('accountForm: record read failed', { address: normalizedAddress, error: error instanceof Error ? error.message : String(error), keptCached: shownKey !== null });
            // the cache already showed this account (the refresh is what failed): keep it, do not empty the form
            if (!signal?.aborted && shownKey === null) {
                setPublicKey(initialAccountAddress);
                setResolvedAccountAddress(initialAccountAddress);
                setAccountExists(false);
                setFormData({ ...EMPTY_FORM_DATA });
                setBaselineData({ ...EMPTY_FORM_DATA });
                setErrors({});
                setLogoFile(null);
                setServerLogoURL(DEFAULT_ACCOUNT_LOGO_URL);
            }
        }
        finally {
            if (!signal?.aborted) {
                setIsLoadingAccount(false);
            }
        }
    }, [initialAccountAddress]);
    // A public profile is READ without a signed-in session: only editing and saving need one (connected still controls that). The load used to wait for the session, which on the web arrives last.
    useEffect(() => {
        if (!initialAccountAddress)
            return;
        const abortController = new AbortController();
        void hydrateAccount(abortController.signal);
        return () => abortController.abort();
    }, [hydrateAccount, initialAccountAddress]);
    useCacheRefreshHandler(useCallback(() => hydrateAccount(), [hydrateAccount]), isAuthSessionAvailable && Boolean(initialAccountAddress));
    const validateField = (field, rawValue) => {
        const raw = String(rawValue ?? '');
        const value = raw.trim();
        if (field === 'name' && raw.length > 50)
            return 'Name too large';
        if (field === 'symbol' && raw.length > 10)
            return 'Symbol too large';
        if (field === 'description' && raw.length > 1024)
            return 'Description too large';
        if (field === 'email' && raw.length > 256)
            return 'Email too large';
        if (field === 'website' && raw.length > 256)
            return 'Website too large';
        if (field === 'email' && value && !isValidEmail(value))
            return 'Invalid email address';
        if (field === 'phone' && raw.length > 32)
            return 'Phone too large';
        if (field === 'phone' && value && !isValidPhone(value))
            return 'Invalid phone number';
        if (field === 'website' && value && !isValidWebsite(value))
            return 'Invalid website URL';
        return null;
    };
    const validatePreSend = (values) => {
        const next = {};
        if (!publicKey.trim())
            next.publicKey = 'Account Address is required';
        for (const field of FORM_FIELDS) {
            const error = validateField(field, values[field]);
            if (error)
                next[field] = error;
        }
        return next;
    };
    // 2026-12-19 (owner: the Agent / Recipient registry): each registered Recipient and Agent has its own record (one read each; the server says whether it has a picture of its own too). Not registered = no record.
    const recipientRecord = useRoleRecord('recipients', initialAccountAddress);
    const agentRecord = useRoleRecord('agents', initialAccountAddress);
    const roleRecordOf = (group) => (group === 'recipient' ? recipientRecord : agentRecord);
    const roleMetaOfRecord = (group) => {
        const data = roleRecordOf(group).record.data;
        // 2026-12-21 (owner): a Recipient / Agent shows its own fields only (empty ones show their placeholder); the Sponsor's values are not used for it
        // 2026-12-28 (owner): the Recipient's preset website (alias "$Symbol: $Name", link to its own missing-site page) is not filled in here: the row stays empty until the owner opens its popup, which starts with the preset, and confirms
        const { name: _n, symbol: _s, email: _e, website: _w, description: _d, phone, ...extras } = data;
        return { ...extras, name: data.name ?? '', symbol: data.symbol ?? '', email: data.email ?? '', phone: phone ?? '', website: data.website ?? '', description: data.description ?? '' };
    };
    const roleEditsHere = roleEdits.address === initialAccountAddress.toLowerCase() ? roleEdits : { address: '' };
    const roleMeta = (group) => roleEditsHere[group] ?? roleMetaOfRecord(group);
    const shownRole = role === 'recipient' ? 'recipient' : role === 'agent' ? 'agent' : undefined;
    // registered = a record OR a place in the role's list (the accounts listed before records existed have no record yet); hasRecord = the record itself
    const shownRoleExists = shownRole ? roleRecordOf(shownRole).registered : false;
    const shownRoleHasRecord = shownRole ? roleRecordOf(shownRole).record.exists : false;
    // 2026-12-28 (owner): what the shown role's record has saved, for the green "changed" colour of its table
    const shownRoleSaved = shownRole ? roleRecordOf(shownRole).record.data : undefined;
    const shownRoleChanged = (() => {
        if (!shownRole)
            return false;
        const edited = roleEditsHere[shownRole];
        if (!edited)
            return false;
        // 2026-12-27: the preset website and alias a Recipient shows are not in its file until it saves them, so a confirmed preset counts as a change
        const rawSaved = roleRecordOf(shownRole).record.data;
        const saved = { ...roleMetaOfRecord(shownRole), website: rawSaved.website ?? '', websiteAlias: rawSaved.websiteAlias ?? '' };
        return ['name', 'symbol', 'email', 'phone', 'website', ...CONTACT_EXTRA_FIELDS, 'description'].some((k) => (edited[k] ?? '').trim() !== (saved[k] ?? '').trim());
    })();
    // a Recipient or Agent record needs the account's own name and symbol (copied into it) and the group's website; without them Create / Update stays blocked, and says why
    const shownRoleBlockedReason = (() => {
        if (!shownRole)
            return undefined;
        const label = shownRole === 'recipient' ? 'Recipient' : 'Agent';
        if (!accountExists)
            return `Create the Sponsor account first: a ${label} record uses the account's name and symbol.`;
        if (!roleMeta(shownRole).website.trim())
            return `A ${label} needs a website.`;
        return undefined;
    })();
    const derived = useAccountFormDerivedState({
        connected: isAuthSessionAvailable,
        publicKey,
        accountExists,
        formData,
        baselineData,
        logoFile: logoRole === role ? logoFile : null,
        role,
        roleExists: shownRoleExists,
        roleChanged: shownRoleChanged,
        roleBlockedReason: shownRoleBlockedReason,
        isLoadingAccount,
        isSaving,
    });
    const loadAccountByAddress = async (nextAddress, previousAddress) => {
        const normalizedAddress = normalizeAddress(nextAddress);
        if (normalizedAddress === previousAddress) {
            setPublicKey(normalizedAddress);
            setErrors((prev) => {
                const next = { ...prev };
                delete next.publicKey;
                return next;
            });
            return;
        }
        setIsLoadingAccount(true);
        try {
            const record = (await loadAccountRecord(normalizedAddress, {
                forceRefresh: true,
            }));
            const resolvedLogoURL = recordLogoURL(record, normalizedAddress);
            const loaded = accountFormDataFromRecord(record);
            setPublicKey(normalizedAddress);
            setResolvedAccountAddress(normalizedAddress);
            setAccountExists(true);
            setFormData(loaded);
            setBaselineData(loaded);
            setErrors({});
            setLogoFile(null);
            showServerLogo(resolvedLogoURL, normalizedAddress);
        }
        catch {
            setPublicKey(normalizedAddress);
            setResolvedAccountAddress(normalizedAddress);
            setAccountExists(false);
            setFormData({ ...EMPTY_FORM_DATA });
            setBaselineData({ ...EMPTY_FORM_DATA });
            setLogoFile(null);
            setServerLogoURL(DEFAULT_ACCOUNT_LOGO_URL);
            setErrors((prev) => {
                const next = { ...prev };
                next.publicKey = 'Account not found';
                return next;
            });
        }
        finally {
            setIsLoadingAccount(false);
        }
    };
    const handleChange = (e) => {
        if (!derived.isActive)
            return;
        const { name, value } = e.target;
        const field = name;
        const nextValue = value;
        const currentValue = String(formData[field] ?? '');
        if (shouldBlockAdditionalInput(field, currentValue, nextValue)) {
            const tooLargeError = getFieldTooLargeMessage(field);
            setErrors((prev) => {
                const next = { ...prev };
                if (tooLargeError)
                    next[field] = tooLargeError;
                return next;
            });
            return;
        }
        setFormData((prev) => ({ ...prev, [field]: nextValue }));
        if (field === 'description' && e.target instanceof HTMLTextAreaElement) {
            resizeDescriptionTextarea(e.target);
        }
        const absoluteError = getAbsoluteFieldError(field, nextValue);
        setErrors((prev) => {
            const next = { ...prev };
            if (absoluteError)
                next[field] = absoluteError;
            else
                delete next[field];
            return next;
        });
    };
    const handlePublicKeyChange = (e) => {
        if (!derived.isActive)
            return;
        setPublicKey(e.target.value);
        setErrors((prev) => {
            if (!prev.publicKey)
                return prev;
            const next = { ...prev };
            delete next.publicKey;
            return next;
        });
    };
    const handlePublicKeyBlur = async () => {
        const previousAddress = resolvedAccountAddress || initialAccountAddress;
        const trimmed = String(publicKey ?? '').trim();
        if (!trimmed) {
            setPublicKey(previousAddress);
            setErrors((prev) => {
                const next = { ...prev };
                delete next.publicKey;
                return next;
            });
            return;
        }
        if (!isAddress(trimmed)) {
            setInvalidAddressPopupPreviousAddress(previousAddress);
            setErrors((prev) => {
                const next = { ...prev };
                next.publicKey = 'Invalid account address';
                return next;
            });
            return;
        }
        await loadAccountByAddress(trimmed, previousAddress);
    };
    const handleSelectPublicKey = async (nextAddress) => {
        const trimmed = String(nextAddress ?? '').trim();
        const previousAddress = resolvedAccountAddress || initialAccountAddress;
        if (!trimmed || !isAddress(trimmed))
            return;
        await loadAccountByAddress(trimmed, previousAddress);
    };
    const handleInvalidAddressContinue = () => {
        setInvalidAddressPopupPreviousAddress(null);
        setErrors((prev) => {
            const next = { ...prev };
            next.publicKey = 'Invalid account address';
            return next;
        });
    };
    const handleInvalidAddressRevert = () => {
        if (invalidAddressPopupPreviousAddress) {
            setPublicKey(invalidAddressPopupPreviousAddress);
        }
        setInvalidAddressPopupPreviousAddress(null);
        setErrors((prev) => {
            const next = { ...prev };
            delete next.publicKey;
            return next;
        });
    };
    const handleFieldBlur = (field) => {
        const fieldError = validateField(field, formData[field]);
        setErrors((prev) => {
            const next = { ...prev };
            if (fieldError)
                next[field] = fieldError;
            else
                delete next[field];
            return next;
        });
    };
    const handleRevertChanges = () => {
        if (!derived.isEditMode || derived.disableRevert || !derived.hasUnsavedChanges)
            return;
        if (shownRole) {
            // a Recipient / Agent group: drop what was typed over its record, and the picture picked for it
            setRoleEdits((prev) => ({ ...prev, [shownRole]: undefined }));
            if (logoRole === role)
                setLogoFile(null);
            return;
        }
        setFormData(baselineData);
        if (logoRole === 'sponsor')
            setLogoFile(null);
        setErrors({});
    };
    // the account authenticates itself with its own key: the host's sign-in (the web app's keystore or MetaMask; the extension's vault) signs the server's challenge and the server answers with a token. Shared by Create / Update and Unregister.
    const getAuthToken = async () => {
        const normalizedTargetAddress = normalizeAddress(derived.publicKeyTrimmed);
        const { signerAddress, signMessage } = await host.signIn(normalizedTargetAddress, normalizedActiveAddress);
        // the signer must be the target or a signer that may edit it: checked BEFORE anyone is asked to sign
        const normalizedSignerAddress = normalizeAddress(signerAddress || normalizedTargetAddress);
        const signerCanEditTarget = normalizedSignerAddress === normalizedTargetAddress || Boolean(host.canEdit?.(normalizedSignerAddress, normalizedTargetAddress));
        if (!signerCanEditTarget) {
            const signerLabel = host.signerLabel ?? 'Signer';
            throw new Error(`Connected account mismatch. ${signerLabel}=${normalizedSignerAddress}, Target=${derived.publicKeyTrimmed}`);
        }
        // the one shared sign-in (src/account/signIn.ts): the challenge, the signature, the token
        engineTrace('accountForm: signed in', { signer: normalizedSignerAddress, target: normalizedTargetAddress, service: getAccountServiceUrl() || '(this page\'s own server)' });
        return signInForToken({ baseUrl: getAccountServiceUrl(), address: normalizedSignerAddress, signMessage });
    };
    const failureMessage = (err, fallback) => {
        // a browser fetch that never reached a server says only "Failed to fetch": say what was being reached and why it may not answer
        const unreachable = err instanceof TypeError && /failed to fetch|networkerror|load failed/i.test(err.message);
        const serviceUrl = getAccountServiceUrl();
        return unreachable
            ? serviceUrl
                ? `Could not reach the account service at ${serviceUrl}. Check that it is running; nothing was changed.`
                : 'No account service address is set, so the registry cannot be changed. Set the accountServiceUrl setting to the address of an account service.'
            : err instanceof Error ? err.message : fallback;
    };
    // 2026-12-19 (owner): Unregister Recipient / Agent Account. After the account authenticates (its own key), the record and the list entry are removed; an account any other wallet may not unregister.
    const handleUnregister = async () => {
        if (!shownRole || !derived.isEditMode || !isAuthSessionAvailable || !derived.publicKeyTrimmed)
            return;
        if (!shownRoleExists)
            return;
        const registry = registryRoleOf(role);
        const word = shownRole === 'recipient' ? 'Recipient' : 'Agent';
        setIsSaving(true);
        try {
            const authToken = await getAuthToken();
            await deleteRoleRecord(registry, derived.publicKeyTrimmed, authToken);
            await roleRecordOf(shownRole).reload();
            setRoleEdits((prev) => ({ ...prev, [shownRole]: undefined }));
            if (logoRole === role)
                setLogoFile(null);
            showStatusMessage(`${word} unregistered successfully`, STATUS.SUCCESS, 'useAccountForm:unregister');
        }
        catch (err) {
            showStatusMessage(failureMessage(err, `Failed to unregister the ${word}`), STATUS.MESSAGE_ERROR, 'useAccountForm:unregister');
        }
        finally {
            setIsSaving(false);
        }
    };
    // 2026-12-31 (owner: after a popup's Save the popup comes back): the approval leaves the message panel open with nothing in it; closing it brings the account screen back, and the popup with it
    const { closePanel } = usePanelTree();
    const leaveEmptyPanel = () => { if (!panelPopupStore.getSnapshot())
        closePanel('MESSAGE_PANEL', 'useAccountForm:popupSaved'); };
    // however the save leaves (done, refused, an invalid field), a popup waiting on it is told
    const handleSubmit = async (e) => {
        try {
            await submitForm(e);
        }
        finally {
            panelPopupStore.saveEnded();
        }
    };
    const submitForm = async (e) => {
        e.preventDefault();
        if (!derived.isEditMode)
            return;
        if (!isAuthSessionAvailable)
            return;
        const normalizedForm = trimForm(formData);
        if (shownRole) {
            // 2026-12-19: a Recipient / Agent group saves its own registry record; the Sponsor fields are not part of it
            if (!derived.publicKeyTrimmed)
                return;
            if (shownRoleBlockedReason) {
                showStatusMessage(shownRoleBlockedReason, STATUS.MESSAGE_ERROR, 'useAccountForm:save');
                return;
            }
            if (!derived.hasUnsavedChanges && shownRoleExists)
                return;
            const meta = trimRoleMeta(roleMeta(shownRole));
            const word = shownRole === 'recipient' ? 'Recipient' : 'Agent';
            if (meta.email && !isValidEmail(meta.email)) {
                showStatusMessage(`${word} email address is not valid`, STATUS.MESSAGE_ERROR, 'useAccountForm:save');
                return;
            }
            if (!isValidWebsite(meta.website)) {
                showStatusMessage(`${word} website is not a valid URL`, STATUS.MESSAGE_ERROR, 'useAccountForm:save');
                return;
            }
        }
        else {
            const nextErrors = validatePreSend(normalizedForm);
            setErrors(nextErrors);
            if (Object.keys(nextErrors).length > 0) {
                setErrorFocusTick((prev) => prev + 1);
                return;
            }
            if (!derived.publicKeyTrimmed)
                return;
            if (!derived.hasUnsavedChanges && accountExists) {
                return;
            }
        }
        setIsSaving(true);
        try {
            const authToken = await getAuthToken();
            // 2026-12-19 (owner: the Agent / Recipient registry): the Recipient and Agent groups save their own record (the server stores the registry folder and lists the address), then their own picture. The account's own record is not touched.
            if (shownRole) {
                const registry = registryRoleOf(role);
                const meta = trimRoleMeta(roleMeta(shownRole));
                const word = shownRole === 'recipient' ? 'Recipient' : 'Agent';
                const roleLogoFile = logoRole === role ? logoFile : null;
                const recordNeedsSave = shownRoleChanged || !shownRoleHasRecord;
                if (recordNeedsSave) {
                    // 2026-12-21 (owner: Update Recipient wrote nothing): say what was sent and what came back, so a refusal is read in the dump
                    const sentMethod = shownRoleHasRecord ? 'PUT' : 'POST';
                    try {
                        // 2026-12-21 (owner): the file keeps only the fields the role itself has filled in; an empty one is not sent, so it is not written
                        const sentFields = { website: meta.website, ...nonEmptyExtras(meta), ...(meta.phone ? { phone: meta.phone } : {}), ...(meta.name ? { name: meta.name } : {}), ...(meta.symbol ? { symbol: meta.symbol } : {}), ...(meta.email ? { email: meta.email } : {}), ...(meta.description ? { description: meta.description } : {}) };
                        await saveRoleRecord(registry, derived.publicKeyTrimmed, sentFields, authToken, sentMethod);
                        engineTrace('accountForm: registry record saved', { registry, method: sentMethod, address: derived.publicKeyTrimmed, website: meta.website, service: getAccountServiceUrl() || '(this page\'s own server)' });
                    }
                    catch (saveError) {
                        engineTrace('accountForm: registry record REFUSED', { registry, method: sentMethod, address: derived.publicKeyTrimmed, service: getAccountServiceUrl() || '(this page\'s own server)', error: saveError instanceof Error ? saveError.message : String(saveError) });
                        throw saveError;
                    }
                }
                if (roleLogoFile) {
                    const roleLogoForm = new FormData();
                    roleLogoForm.append('file', roleLogoFile);
                    await saveRoleLogo(registry, derived.publicKeyTrimmed, roleLogoForm, authToken);
                }
                await roleRecordOf(shownRole).reload();
                setRoleEdits((prev) => ({ ...prev, [shownRole]: undefined }));
                if (roleLogoFile)
                    setLogoFile(null);
                // 2026-12-21 (owner: the receipt carries the data): what the registry now holds for the account, one line per field
                const receipt = recordNeedsSave
                    ? [
                        `${word} ${shownRoleExists ? 'updated' : 'registered'} successfully`,
                        '',
                        `Address: ${derived.publicKeyTrimmed}`,
                        `Name: ${meta.name || '(none)'}`,
                        `Symbol: ${meta.symbol || '(none)'}`,
                        `Email: ${meta.email || '(none)'}`,
                        `Website: ${meta.website || '(none)'}`,
                        `Description: ${meta.description || '(none)'}`,
                        ...(roleLogoFile ? ['Image: updated'] : []),
                    ].join('\n')
                    : `${word} image updated successfully`;
                if (panelPopupStore.saveSucceeded())
                    leaveEmptyPanel();
                else
                    showStatusMessage(receipt, STATUS.SUCCESS, 'useAccountForm:save');
                return;
            }
            const shouldSaveAccount = derived.hasDataChanges || !accountExists;
            const shouldSaveLogo = Boolean(logoFile) && logoRole === 'sponsor';
            if (shouldSaveAccount) {
                const accountPayload = {
                    address: derived.publicKeyTrimmed,
                    name: normalizedForm.name,
                    symbol: normalizedForm.symbol,
                    email: normalizedForm.email,
                    website: normalizedForm.website,
                    ...nonEmptyExtras(normalizedForm),
                    ...(normalizedForm.phone ? { phone: normalizedForm.phone } : {}),
                    description: normalizedForm.description,
                };
                const saveMethod = accountExists ? 'PUT' : 'POST';
                await saveAccountRecord(derived.publicKeyTrimmed, accountPayload, authToken, saveMethod);
            }
            if (shouldSaveLogo && logoFile) {
                const logoForm = new FormData();
                logoForm.append('file', logoFile);
                await saveAccountLogo(derived.publicKeyTrimmed, logoForm, authToken);
                host.onLogoSaved?.(derived.publicKeyTrimmed, logoFile);
            }
            if (shouldSaveAccount) {
                const savedForm = { ...normalizedForm };
                setAccountExists(true);
                setFormData(savedForm);
                setBaselineData(savedForm);
                setErrors({});
            }
            if (shouldSaveLogo) {
                const canonicalLogoURL = getAccountLogoURL(derived.publicKeyTrimmed);
                setLogoFile(null);
                showServerLogo(withCacheBust(canonicalLogoURL), derived.publicKeyTrimmed);
            }
            // the host keeps its own copy current from here: the screen that started this save may be gone (the approval page replaces it while the person approves)
            engineTrace('accountForm: saved, host told', { address: derived.publicKeyTrimmed, hasHostHandler: !!host.onSaved });
            host.onSaved?.(derived.publicKeyTrimmed, normalizedForm, shouldSaveLogo);
            const quiet = panelPopupStore.saveSucceeded();
            if (shouldSaveAccount && shouldSaveLogo) {
                if (!quiet)
                    showStatusMessage('Account metadata and image updated successfully', STATUS.SUCCESS, 'useAccountForm:save');
            }
            else if (shouldSaveAccount) {
                if (!quiet)
                    showStatusMessage('Account metadata updated successfully', STATUS.SUCCESS, 'useAccountForm:save');
            }
            else if (shouldSaveLogo) {
                if (!quiet)
                    showStatusMessage('Account image updated successfully', STATUS.SUCCESS, 'useAccountForm:save');
            }
            if (quiet)
                leaveEmptyPanel();
        }
        catch (err) {
            engineTrace('accountForm: save failed', { address: derived.publicKeyTrimmed, error: err instanceof Error ? err.message : String(err) });
            // a browser fetch that never reached a server says only "Failed to fetch": say what was being reached and why it may not answer
            const unreachable = err instanceof TypeError && /failed to fetch|networkerror|load failed/i.test(err.message);
            const serviceUrl = getAccountServiceUrl();
            showStatusMessage(unreachable
                ? serviceUrl
                    ? `Could not reach the account service at ${serviceUrl}. Check that it is running; nothing was published.`
                    : 'No account service address is set, so this account profile cannot be published. Set the accountServiceUrl setting to the address of an account service.'
                : err instanceof Error ? err.message : 'Failed to save account', STATUS.MESSAGE_ERROR, 'useAccountForm:save');
        }
        finally {
            setIsSaving(false);
        }
    };
    const handleLogoFileChange = async (e) => {
        const selected = e.target.files?.[0];
        if (!selected) {
            setLogoFile(null);
            return;
        }
        try {
            const processed = await host.processLogo(selected);
            setLogoRole(role);
            setLogoFile(processed);
        }
        catch (err) {
            setLogoFile(null);
            showStatusMessage(err instanceof Error ? err.message : 'Unable to process image upload', STATUS.MESSAGE_ERROR, 'useAccountForm:handleLogoFileChange');
        }
    };
    useEffect(() => {
        if (!derived.isActive)
            return;
        const firstErrorField = FORM_ERROR_FOCUS_ORDER.find((field) => Boolean(errors[field]));
        if (!firstErrorField)
            return;
        const element = document.getElementById(firstErrorField);
        if (!element || element.readOnly)
            return;
        element.focus();
    }, [errorFocusTick, errors, derived.isActive]);
    const previewObjectUrl = useMemo(() => {
        if (!logoFile)
            return '';
        return URL.createObjectURL(logoFile);
    }, [logoFile]);
    useEffect(() => {
        return () => {
            if (previewObjectUrl)
                URL.revokeObjectURL(previewObjectUrl);
        };
    }, [previewObjectUrl]);
    // the picture of the shown group: the one just picked for it, else the group's own avatar (a registered Recipient / Agent that has one), else the account's own
    const ownRoleLogo = shownRole && roleRecordOf(shownRole).record.hasLogo ? roleRecordOf(shownRole).record.logoURL : undefined;
    const logoPreviewSrc = !connected
        ? DEFAULT_ACCOUNT_LOGO_URL
        // 2026-12-22 (owner: every role has its own picture): a Recipient / Agent view shows its own picture or the anonymous one, never the sponsor's; the sponsor view shows the account's own
        : (logoRole === role && previewObjectUrl) || (shownRole ? ownRoleLogo || DEFAULT_ACCOUNT_LOGO_URL : serverLogoURL);
    return {
        publicKey,
        // the Recipient and Agent parts come from their registry records (and what was typed over them), not from the account's own record
        formData: { ...formData, recipient: roleMeta('recipient'), agent: roleMeta('agent') },
        errors,
        accountExists,
        roleExists: shownRoleExists,
        /** The shown Recipient / Agent group's registration has been read from the server. */
        roleLoaded: shownRole ? roleRecordOf(shownRole).loaded : true,
        /** Both registries, for the radio buttons ("Register Recipient" while the account is not in the registry). */
        notRegisteredRoles: [recipientRecord.loaded && !recipientRecord.registered ? 'recipient' : '', agentRecord.loaded && !agentRecord.registered ? 'agent' : ''].filter(Boolean),
        handleUnregister,
        roleBlockedReason: shownRoleBlockedReason,
        /** The shown Recipient / Agent group's own avatar address, when it has one. */
        roleLogoURL: ownRoleLogo,
        /** 2026-12-28 (owner): a Recipient / Agent needs its own image: one saved for it, or one just picked. */
        roleHasImage: !!ownRoleLogo || (logoRole === role && !!previewObjectUrl),
        isLoadingAccount,
        isSaving,
        logoFileInputRef,
        descriptionTextareaRef,
        serverLogoURL,
        setFormData,
        setErrors,
        handleChange,
        // 2026-12-27 (owner: Edit Web Site Link popup): the alias and the link of the group on show, set together
        handleContactChange: (kind, change) => {
            const row = CONTACT_ROWS[kind];
            const fields = { [row.valueField]: change.value, [row.aliasField]: change.alias, ...(row.visibilityField && change.visibility ? { [row.visibilityField]: change.visibility } : {}) };
            if (shownRole) {
                setRoleEdits((prev) => {
                    const key = initialAccountAddress.toLowerCase();
                    const base = prev.address === key ? prev : { address: key };
                    return { ...base, [shownRole]: { ...(base[shownRole] ?? roleMetaOfRecord(shownRole)), ...fields } };
                });
            }
            else {
                setFormData((prev) => ({ ...prev, ...fields }));
            }
        },
        handleRoleChange: (group, field, value) => setRoleEdits((prev) => {
            const key = initialAccountAddress.toLowerCase();
            const base = prev.address === key ? prev : { address: key };
            return { ...base, [group]: { ...(base[group] ?? roleMetaOfRecord(group)), [field]: value } };
        }),
        handleFieldBlur,
        handlePublicKeyChange,
        handlePublicKeyBlur,
        handleSelectPublicKey,
        handleRevertChanges,
        handleSubmit,
        handleLogoFileChange,
        logoPreviewSrc,
        invalidAddressPopupPreviousAddress,
        handleInvalidAddressContinue,
        handleInvalidAddressRevert,
        ...derived,
        baselineData,
        shownRoleSaved,
    };
}
