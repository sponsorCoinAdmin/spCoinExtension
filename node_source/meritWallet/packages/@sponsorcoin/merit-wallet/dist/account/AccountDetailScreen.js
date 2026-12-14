// File: node_source/meritWallet/packages/@sponsorcoin/merit-wallet/src/account/AccountDetailScreen.tsx
//
// docs/re-architect_WIP/meritMigration.txt row 14 -- the account detail screen of the wallet (avatar, the profile table with the role chips, the Private Key row, the sponsored and staked amounts), written once in the package. It was the web app's
// AccountPanelContent: the same screen now reaches every app that imports the wallet. What differs per app comes in through AccountDetailHost, which is data and functions only: how a save is signed (the web app's keystore or
// MetaMask, the extension's vault), whether the wallet may edit right now, how a key is revealed, and how to connect a wallet. The role (the active account, a sponsor, a recipient, an agent) picks which pair of panel-tree flags
// shows the avatar and the table.
'use client';
import { jsx as _jsx, jsxs as _jsxs, Fragment as _Fragment } from "react/jsx-runtime";
import { useEffect, useRef, useState } from 'react';
import { accountDetailStyle, accountTableStyle, avatarControlsStyle } from '@sponsorcoin/spcoin-common/styles';
import { addPageMapping, SP_COIN_DISPLAY } from '@sponsorcoin/spcoin-common/panels';
import { RoleTableComponent } from '@sponsorcoin/spcoin-panels';
import { takePendingAccountRole, subscribeAccountRole } from '@sponsorcoin/spcoin-exchange-engine';
import { useAccountForm } from './form/useAccountForm';
import AccountFormPanel from './form/AccountFormPanel';
import DetailScreenLayout from './DetailScreenLayout';
import AccountPrivateKeyRow, { HeldPrivateKeyRow } from './AccountPrivateKeyRow';
import RemoveAccountPanel from './RemoveAccountPanel';
import AgentTradingSection from './AgentTradingSection';
import AccountRolesRow from './AccountRolesRow';
import RoleMetaTable from './RoleMetaTable';
// 2026-12-14 (name-keyed panel system): this component's panels register themselves once, at module level. The meta carries each panel's rules (parent, tab, overlay, stack).
addPageMapping('ACTIVE_ACCOUNT', {});
addPageMapping('AGENT_ACCOUNT', {});
addPageMapping('RECIPIENT_ACCOUNT', {});
addPageMapping('SPONSOR_ACCOUNT', {});
/** The avatar and table flags of a role: each role has its own pair, so toggling one in the panel tree does not affect the others. */
export function flagsForRole(role) {
    if (role === SP_COIN_DISPLAY.AGENT_ACCOUNT)
        return [SP_COIN_DISPLAY.AGENT_LOGO, SP_COIN_DISPLAY.AGENT_META_DATA];
    if (role === SP_COIN_DISPLAY.SPONSOR_ACCOUNT)
        return [SP_COIN_DISPLAY.SPONSOR_LOGO, SP_COIN_DISPLAY.SPONSOR_META_DATA];
    if (role === SP_COIN_DISPLAY.RECIPIENT_ACCOUNT)
        return [SP_COIN_DISPLAY.RECIPIENT_LOGO, SP_COIN_DISPLAY.RECIPIENT_META_DATA];
    return [SP_COIN_DISPLAY.ACCOUNT_LOGO, SP_COIN_DISPLAY.ACCOUNT_META_DATA];
}
export default function AccountDetailScreen({ account, role = SP_COIN_DISPLAY.ACTIVE_ACCOUNT, host }) {
    const [logoFlag, metaDataFlag] = flagsForRole(role);
    const address = String(account?.address ?? '').trim();
    const symbol = account?.symbol;
    // the host's source question is asked again for each account shown (the host object is rebuilt every render, so only the address starts a new ask)
    const hostRef = useRef(host);
    hostRef.current = host;
    // 2026-12-08 (owner: remove the Meta chevron): the account's table is always open; the picture's button row is the Select Preview Image button alone.
    const [source, setSource] = useState(undefined);
    useEffect(() => {
        let cancelled = false;
        const ask = hostRef.current.accountSource;
        if (!ask || !address)
            return undefined;
        void ask(address, symbol)
            .then((value) => { if (!cancelled)
            setSource({ address, value }); })
            .catch(() => { if (!cancelled)
            setSource({ address, value: undefined }); });
        return () => {
            cancelled = true;
        };
    }, [address, symbol, host.accountSource ? host.activeAddress : undefined]);
    const accountSource = source && source.address.toLowerCase() === address.toLowerCase() ? source.value : undefined;
    // 2026-11-10 (row 7, X5): the balance of a LOCAL account, read when the screen shows it, for the delete dialog
    const [balance, setBalance] = useState(undefined);
    const wantsBalance = !!accountSource?.removal?.local;
    useEffect(() => {
        let cancelled = false;
        const read = hostRef.current.accountBalance;
        if (!wantsBalance || !read || !address)
            return undefined;
        void read(address).then((text) => { if (!cancelled)
            setBalance({ address, text }); }).catch(() => undefined);
        return () => { cancelled = true; };
    }, [address, wantsBalance]);
    const balanceText = balance && balance.address.toLowerCase() === address.toLowerCase() ? balance.text : undefined;
    const editable = host.canEdit ? host.canEdit(address) : host.connected;
    // 2026-12-10 (owner): an account the wallet cannot edit (another account's public profile) is shown read-only, with its address and data; "connection required" is for a wallet that is not connected, which is not this case.
    const viewOnly = !editable && !!host.canEdit;
    // 2026-12-08 (owner: the Sponsor and Agent boxes must work): the Sponsor box shows or hides the sponsor data (sponsored amount); it starts from the account's saved Sponsor role, and the owner's own choice holds until another account is shown. The Agent box opens the agent trading section (inside the table, under the boxes).
    // 2026-12-09 (owner: no Save Agent Trading button): Update Account saves the agent fields first (one signed save), then the account's own.
    const agentApi = useRef(null);
    const [agentPending, setAgentPending] = useState(false);
    const submitAll = async (e) => {
        e.preventDefault();
        const agent = agentApi.current;
        if (agent?.pending && !(await agent.save()))
            return;
        if (agent?.invalid)
            return;
        await form.handleSubmit(e);
    };
    // 2026-12-10 (owner): the gold header bars have no click; the box of each role shows or hides its header and table. The Sponsor box starts ticked, Recipient and Agent follow the registry.
    const [roleViewState, setRoleViewState] = useState(undefined);
    const roleView = roleViewState && roleViewState.address === address ? roleViewState.role : 'sponsor';
    useEffect(() => {
        const apply = () => { const role = takePendingAccountRole(address); if (role)
            setRoleViewState({ address, role }); };
        apply();
        return subscribeAccountRole(apply);
    }, [address]);
    const sponsorShown = roleView === 'sponsor';
    const signer = host.canEdit ? address : host.activeAddress;
    const form = useAccountForm({
        connected: editable,
        activeAddress: signer,
        targetAddress: address,
        initialLogoURL: account?.logoURL,
        sessionWithoutConnection: host.sessionWithoutConnection,
        host: host.form,
    });
    if (!account)
        return null;
    // 2026-12-10 (owner): each group has its own button rows; the Recipient and Agent ones are not wired yet
    const notOwnerRow = viewOnly ? (_jsxs("div", { id: "NOT_ACCOUNT_OWNER", style: accountTableStyle.contents, children: [_jsx("div", { style: avatarControlsStyle.notOwnerLabel, children: "Not Account Owner" }), _jsx("div", { style: avatarControlsStyle.notOwnerValue, children: "This wallet can't edit this account" })] })) : undefined;
    const roleButtons = viewOnly ? notOwnerRow : undefined;
    // 2026-12-10 (owner, step 1): the two text rows under each table (not actionable); the buttons stay below them
    const noteRows = viewOnly ? undefined : { first: [form.submitLabel, 'Revert Changes'], second: accountSource?.removal?.label, removeDisabled: !!accountSource?.removal?.disabledReason, removeRow: accountSource?.removal ? _jsx(RemoveAccountPanel, { inTable: true, removal: accountSource.removal, balanceText: balanceText, account: { address, name: account.name ?? form.formData.name, symbol: account.symbol ?? form.formData.symbol, logoURL: form.serverLogoURL || account.logoURL }, onRemoved: (message) => host.onAccountRemoved?.(address, message) }) : undefined };
    const loadingInputMessage = 'Loading or updating account data. Input is temporarily disabled.';
    const reveal = host.revealPrivateKey;
    const showKeyRow = !!reveal && (host.canReveal ? host.canReveal(address) : true);
    // 2026-11-09 (owner): the layout (body, the two blocks, the scalable image, the button box with the toggle) is DetailScreenLayout's, shared with the Token and Network screens; this screen supplies the editable form
    return (_jsx(DetailScreenLayout, { screenId: "ACCOUNT_INFO", tightGap: true, onSubmit: submitAll, activeBody: role === SP_COIN_DISPLAY.ACTIVE_ACCOUNT, resizeKey: String(role), logoFlag: logoFlag, metaFlag: metaDataFlag, belowImage: _jsx(AccountRolesRow, { value: roleView, onChange: (role) => setRoleViewState({ address, role }) }), logoId: "ACCOUNT_LOGO", metaId: "ACCOUNT_META_DATA", toggleTrace: "AccountDetailScreen:toggleAccountMeta", avatar: {
            logoPreviewSrc: viewOnly ? (form.serverLogoURL || form.logoPreviewSrc) : form.logoPreviewSrc,
            connected: editable || viewOnly,
            viewOnly,
            isEditMode: form.isEditMode,
            inputLocked: !form.isEditMode,
            previewButtonLabel: 'Select Preview Image',
            loadingInputMessage,
            isLoading: form.isLoading,
            logoFileInputRef: form.logoFileInputRef,
            onFileChange: form.handleLogoFileChange,
            compactButton: true,
            imageKind: 'account',
        }, table: (_jsx(_Fragment, { children: _jsx(AccountFormPanel, { hideFields: !sponsorShown, hideActions: !sponsorShown || viewOnly, lastRow: sponsorShown ? notOwnerRow : undefined, headLabels: { name: 'Sponsor Field', value: 'Sponsor Value' }, fieldPrefix: "Sponsor", optionalPlaceholders: { email: 'Sponsor Email ( Optional )', website: 'Sponsor Web Site ( Optional )', description: 'Sponsor Description ( Optional )' }, belowButtons: (_jsxs(_Fragment, { children: [_jsx(RoleMetaTable, { id: "RECIPIENT_META_DATA", role: "Recipient", visible: roleView === 'recipient', identity: { address, name: form.formData.name, symbol: form.formData.symbol }, data: form.formData.recipient, onChange: (field, value) => form.handleRoleChange('recipient', field, value), readOnly: !form.isEditMode, hint: "Recommended", noteRows: noteRows, footer: roleButtons }), _jsx(RoleMetaTable, { id: "AGENT_META_DATA", role: "Agent", visible: roleView === 'agent', identity: { address, name: form.formData.name, symbol: form.formData.symbol }, data: form.formData.agent, onChange: (field, value) => form.handleRoleChange('agent', field, value), readOnly: !form.isEditMode, hint: "Recommended", noteRows: noteRows, footer: roleButtons, children: _jsx(AgentTradingSection, { address: address, editable: editable, signIn: host.form.signIn, activeAddress: signer, open: roleView === 'agent', apiRef: agentApi, onPendingChange: setAgentPending, rowOffset: 6 }) })] })), noteRows: noteRows, aboveHeader: (_jsx("div", { style: accountTableStyle.contents, children: sponsorShown ? _jsx("div", { id: "ACCOUNT_ROLES_TITLE", style: accountTableStyle.yellowTitle, children: "Sponsor Account Meta Data" }) : null })), bare: true, footerInTable: true, idPrefix: "account-component-", formHeading: "", connected: editable || viewOnly, publicKey: form.publicKey, publicKeyLocked: true, formData: form.formData, errors: form.errors, descriptionTextareaRef: form.descriptionTextareaRef, inputLocked: !form.isEditMode, isLoading: form.isLoading, loadingInputMessage: loadingInputMessage, isSaving: form.isSaving, isEditMode: form.isEditMode, submitLabel: form.submitLabel, hasUnsavedChanges: form.hasUnsavedChanges, canCreateMissingAccount: form.canCreateMissingAccount, disableSubmit: form.disableSubmit && !agentPending, disableRevert: form.disableRevert, isRevertNoop: form.isRevertNoop, onPublicKeyChange: form.handlePublicKeyChange, onPublicKeyBlur: form.handlePublicKeyBlur, onChange: form.handleChange, onFieldBlur: form.handleFieldBlur, onRevert: form.handleRevertChanges, roleTable: _jsx(RoleTableComponent, { account: account, accountAddress: address }), privateKeyRow: accountSource?.heldBy ? (style) => _jsx(HeldPrivateKeyRow, { heldBy: accountSource.heldBy, ...style }) : showKeyRow ? (style) => _jsx(AccountPrivateKeyRow, { address: address, reveal: reveal, idPrefix: "account-component-", ...style }) : undefined, connectButton: host.connectWallet ? (_jsx("button", { type: "button", onClick: host.connectWallet, style: accountDetailStyle.connect, children: "Connect Wallet" })) : undefined }) })) }));
}
