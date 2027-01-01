// File: node_source/meritWallet/packages/@sponsorcoin/merit-wallet/src/account/AccountDetailScreen.tsx
//
// docs/re-architect_WIP/meritMigration.txt row 14 -- the account detail screen of the wallet (avatar, the profile table with the role chips, the Private Key row, the sponsored and staked amounts), written once in the package. It was the web app's
// AccountPanelContent: the same screen now reaches every app that imports the wallet. What differs per app comes in through AccountDetailHost, which is data and functions only: how a save is signed (the web app's keystore or
// MetaMask, the extension's vault), whether the wallet may edit right now, how a key is revealed, and how to connect a wallet. The role (the active account, a sponsor, a recipient, an agent) picks which pair of panel-tree flags
// shows the avatar and the table.
'use client';

import { useEffect, useRef, useState } from 'react';
import { accountDetailStyle, accountTableStyle, avatarControlsStyle } from '@sponsorcoin/spcoin-common/styles';
import { addPageMapping, type PanelName } from '@sponsorcoin/spcoin-common/panels';
import type { spCoinAccount } from '@sponsorcoin/spcoin-common/context';
import { RoleTableComponent } from '@sponsorcoin/spcoin-panels';
import { roleForAccount, takePendingAccountRole, subscribeAccountRole, notifyAccountType } from '@sponsorcoin/spcoin-exchange-engine';
import { useAccountForm, type AccountFormHost } from './form/useAccountForm';
import AccountFormPanel from './form/AccountFormPanel';
import DetailScreenLayout from './DetailScreenLayout';
import AccountPrivateKeyRow, { HeldPrivateKeyRow } from './AccountPrivateKeyRow';
import RemoveAccountPanel from './RemoveAccountPanel';
import AgentTradingSection, { type AgentTradingApi } from './AgentTradingSection';
import AccountRolesRow, { type AccountRoleView } from './AccountRolesRow';
import RoleMetaTable from './RoleMetaTable';
import type { NoteCellState } from './NoteSplitCell';
import type { RoleRegistrationPhase } from './form/formTypes';
import { isCreateLabel } from './form/formHelpers';
import type { AccountSource } from './accountSource';

// 2026-12-14 (name-keyed panel system): this component's panels register themselves once, at module level. The meta carries each panel's rules (parent, tab, overlay, stack).
addPageMapping('ACTIVE_ACCOUNT', {});
addPageMapping('AGENT_ACCOUNT', {});
addPageMapping('RECIPIENT_ACCOUNT', {});
addPageMapping('SPONSOR_ACCOUNT', {});


export interface AccountDetailHost {
  /** How a save is signed, who may edit whom, and how the picked avatar is processed. */
  form: AccountFormHost;
  /** May the wallet edit now (the web app: a wallet is connected or the keystore session is on). When false the table is read-only and offers the connect button. */
  connected: boolean;
  /** The wallet edits exactly the accounts this answers yes for (the extension: its vault's accounts); the account itself then signs. When given it replaces `connected` and `activeAddress`. */
  canEdit?(address: string): boolean;
  /** Called once after a save finishes, so the host can refresh its cached copy of the profile. */
  /** The connected account, if any (the signer of a save). */
  activeAddress?: string;
  /** A keystore session exists without a connected wallet (the web app's own keystore); the loaded selection is then kept when no address is set. */
  sessionWithoutConnection?: boolean;
  /** Reveal this account's private key; omitted = the row is not offered. With no password it may succeed from an approved cached one, else it throws PasswordRequiredError. */
  revealPrivateKey?(address: string, password?: string): Promise<string>;
  /** Which accounts may show the Private Key row (the ones this app holds keys for); omitted = all when revealPrivateKey exists. */
  canReveal?(address: string): boolean;
  /** Connect a wallet (the connect button shown while nothing is connected); omitted = no button. */
  connectWallet?(): void;
  /** 2026-11-08 (docs/design/meritWalletDesign.txt appendix A rows 5 to 7): who holds this account and whether it can be removed. An account another wallet holds: the Private Key row says "Held by <wallet>" and, when that wallet can remove accounts, a Remove button is shown. Omitted: nothing changes. */
  accountSource?(address: string, symbol?: string): Promise<AccountSource | undefined>;
  /** The account's balance as a line of words ("Balance: 1.5"), or undefined when it is zero or cannot be read: shown in the local delete dialog (rule X5). */
  accountBalance?(address: string): Promise<string | undefined>;
  /** Called after an account was removed from here: the host leaves the screen (the account is gone from the list) and may show `message` ("Removed X from Merit"). */
  onAccountRemoved?(address: string, message?: string): void;
}

export type AccountDetailRole = 'ACTIVE_ACCOUNT' | 'SPONSOR_ACCOUNT' | 'RECIPIENT_ACCOUNT' | 'AGENT_ACCOUNT';

/** The avatar and table flags of a role: each role has its own pair, so toggling one in the panel tree does not affect the others. */
export function flagsForRole(role: AccountDetailRole | undefined): [PanelName, PanelName] {
  if (role === 'AGENT_ACCOUNT') return ['AGENT_LOGO', 'AGENT_META_DATA'];
  if (role === 'SPONSOR_ACCOUNT') return ['SPONSOR_LOGO', 'SPONSOR_META_DATA'];
  if (role === 'RECIPIENT_ACCOUNT') return ['RECIPIENT_LOGO', 'RECIPIENT_META_DATA'];
  return ['ACCOUNT_LOGO', 'ACCOUNT_META_DATA'];
}


export default function AccountDetailScreen({ account, role = 'ACTIVE_ACCOUNT', host, keptType, onKeepType }: { account: spCoinAccount | undefined; role?: AccountDetailRole; host: AccountDetailHost; keptType?: AccountRoleView; onKeepType?: (type: AccountRoleView) => void }) {
  const [logoFlag, metaDataFlag] = flagsForRole(role);
  const address = String(account?.address ?? '').trim();
  const symbol = account?.symbol;
  // the host's source question is asked again for each account shown (the host object is rebuilt every render, so only the address starts a new ask)
  const hostRef = useRef(host);
  hostRef.current = host;
  // 2026-12-08 (owner: remove the Meta chevron): the account's table is always open; the picture's button row is the Select Preview Image button alone.
  const [source, setSource] = useState<{ address: string; value: AccountSource | undefined } | undefined>(undefined);
  useEffect(() => {
    let cancelled = false;
    const ask = hostRef.current.accountSource;
    if (!ask || !address) return undefined;
    void ask(address, symbol)
      .then((value) => { if (!cancelled) setSource({ address, value }); })
      .catch(() => { if (!cancelled) setSource({ address, value: undefined }); });
    return () => {
      cancelled = true;
    };
  }, [address, symbol, host.accountSource ? host.activeAddress : undefined]);
  const accountSource = source && source.address.toLowerCase() === address.toLowerCase() ? source.value : undefined;
  // 2026-11-10 (row 7, X5): the balance of a LOCAL account, read when the screen shows it, for the delete dialog
  const [balance, setBalance] = useState<{ address: string; text: string | undefined } | undefined>(undefined);
  const wantsBalance = !!accountSource?.removal?.local;
  useEffect(() => {
    let cancelled = false;
    const read = hostRef.current.accountBalance;
    if (!wantsBalance || !read || !address) return undefined;
    void read(address).then((text) => { if (!cancelled) setBalance({ address, text }); }).catch(() => undefined);
    return () => { cancelled = true; };
  }, [address, wantsBalance]);
  const balanceText = balance && balance.address.toLowerCase() === address.toLowerCase() ? balance.text : undefined;
  const editable = host.canEdit ? host.canEdit(address) : host.connected;
  // 2026-12-10 (owner): an account the wallet cannot edit (another account's public profile) is shown read-only, with its address and data; "connection required" is for a wallet that is not connected, which is not this case.
  const viewOnly = !editable && !!host.canEdit;
  // 2026-12-08 (owner: the Sponsor and Agent boxes must work): the Sponsor box shows or hides the sponsor data (sponsored amount); it starts from the account's saved Sponsor role, and the owner's own choice holds until another account is shown. The Agent box opens the agent trading section (inside the table, under the boxes).
  // 2026-12-09 (owner: no Save Agent Trading button): Update Account saves the agent fields first (one signed save), then the account's own.
  const agentApi = useRef<AgentTradingApi | null>(null);
  const [agentPending, setAgentPending] = useState(false);
  const submitAll = async (e: React.FormEvent) => {
    e.preventDefault();
    const agent = agentApi.current;
    if (agent?.pending && !(await agent.save())) return;
    if (agent?.invalid) return;
    await form.handleSubmit(e);
  };
  // 2026-12-10 (owner): the gold header bars have no click; the box of each role shows or hides its header and table. The Sponsor box starts ticked, Recipient and Agent follow the registry.
  const [roleViewState, setRoleViewState] = useState<{ address: string; role: AccountRoleView } | undefined>(() => (keptType ? { address, role: keptType } : undefined));
  // 2026-12-19: the Recipient / Agent groups the person has opened for a new registration (keyed by account and group)
  const [openedRoles, setOpenedRoles] = useState<Record<string, boolean>>({});
  // 2026-12-23 (owner): an account opened from a recipient list opens on its Recipient radio, from an agent list on Agent, from a sponsor list (or the wallet's own) on Sponsor; a click on an S / R / A box, or the person's own radio choice, wins over it
  const openedAs: AccountRoleView = 'sponsor'; // the panel never picks the radio (2026-12-23: only the dropdown or list that opened it does, through the pending role below)
  const roleView: AccountRoleView = roleViewState && roleViewState.address === address ? roleViewState.role : openedAs;
  // 2027-01-01 (owner: Back from the account list showed the anonymous picture): the screen is rebuilt after Back, so the type it showed is kept on its stack entry
  const keptTypeRef = useRef(keptType);
  keptTypeRef.current = keptType;
  const keepTypeRef = useRef(onKeepType);
  keepTypeRef.current = onKeepType;
  useEffect(() => {
    // 2026-12-27 (owner: the elephant was a Recipient, a reload brought it back as Sponsor): the screen always settles its type for this account here, from the pending role the caller left, else the default; the report below waits for it
    let cancelled = false;
    const apply = () => { const role = takePendingAccountRole(address); if (role) setRoleViewState({ address, role }); return role; };
    // 2026-12-31: with no role left by the caller, the account's own records say which it is
    const kept = keptTypeRef.current;
    if (!apply()) {
      if (kept) setRoleViewState({ address, role: kept });
      else void roleForAccount(address).then((role) => { if (!cancelled) setRoleViewState((prev) => (prev && prev.address === address ? prev : { address, role })); });
    }
    const unsubscribe = subscribeAccountRole(apply);
    return () => { cancelled = true; unsubscribe(); };
  }, [address]);
  // 2026-12-22 (owner): the caller's setAccountType hears the type shown, on open and on every role change
  // 2026-12-27: not before the type is settled. On open this ran once with the default (Sponsor) before the pending role was read, and the Sponsor Recipient row saved that Sponsor; the real type that followed was then skipped as "unchanged" by a stale copy of the held account, so a reload came back as Sponsor.
  useEffect(() => { if (roleViewState && roleViewState.address === address) { notifyAccountType(address, roleView); keepTypeRef.current?.(roleView); } }, [address, roleView, roleViewState]);
  const sponsorShown = roleView === 'sponsor';
  const signer = host.canEdit ? address : host.activeAddress;
  const form = useAccountForm({
    connected: editable,
    activeAddress: signer,
    targetAddress: address,
    // 2026-12-22 (owner: every role has its own picture): a picture the hydration took from a Recipient / Agent folder is not the sponsor's, so it does not start the sponsor view
    initialLogoURL: account?.logoURL && !/\/(recipients|agents)\//i.test(account.logoURL) ? account.logoURL : undefined,
    sessionWithoutConnection: host.sessionWithoutConnection,
    role: roleView,
    host: host.form,
  });
  if (!account) return null;

  // 2026-12-10 (owner): each group has its own button rows; the Recipient and Agent ones are not wired yet
  const notOwnerRow = viewOnly ? (
    <div id="NOT_ACCOUNT_OWNER" style={accountTableStyle.contents}>
      <div style={avatarControlsStyle.notOwnerLabel}>Not Account Owner</div>
      <div style={avatarControlsStyle.notOwnerValue}>This wallet can't edit this account</div>
    </div>
  ) : undefined;
  const roleButtons = viewOnly ? notOwnerRow : undefined;
  // 2026-12-10 (owner, step 1): the two text rows under each table (not actionable); the buttons stay below them
  const noteRows = viewOnly ? undefined : { first: [form.submitLabel, 'Revert Changes'] as [string, string], second: accountSource?.removal?.label, removeDisabled: !!accountSource?.removal?.disabledReason, removeRow: accountSource?.removal ? <RemoveAccountPanel inTable removal={accountSource.removal} balanceText={balanceText} account={{ address, name: account.name ?? form.formData.name, symbol: account.symbol ?? form.formData.symbol, logoURL: form.serverLogoURL || account.logoURL }} onRemoved={(message) => host.onAccountRemoved?.(address, message)} /> : undefined };
  // 2026-12-19 (owner: the Agent / Recipient registry): the Recipient and Agent groups' own buttons ("Register as Recipient", "Update Agent Account", "Revert Changes"): the same label, greying and tooltips as the Sponsor group's, acting on the group shown
  // nothing changed in the shown table (and no agent trading change waiting): no Update / Revert row
  const changed = form.hasUnsavedChanges || agentPending;
  const createLabel = isCreateLabel(form.submitLabel);
  // 2026-12-28 (owner): while a required field of the shown Recipient / Agent is empty, the button is red and names the first one missing ("Symbol Required"), instead of offering to register
  const roleData = roleView === 'recipient' ? form.formData.recipient : roleView === 'agent' ? form.formData.agent : undefined;
  const missingRequired = roleData ? ([['name', 'Name'], ['symbol', 'Symbol'], ['email', 'Email'], ['website', 'Website']] as const).find(([field]) => !(roleData[field] ?? '').trim())?.[1] ?? (roleData && !form.roleHasImage ? 'Image' : undefined) : undefined;
  const roleNoteRows = noteRows ? { ...noteRows, second: undefined, first: [form.isSaving ? 'Saving...' : missingRequired ? `${missingRequired} Required` : changed && !form.hasUnsavedChanges ? (form.roleExists ? 'Update Agent Account' : 'Register as Agent') : form.submitLabel, noteRows.first[1]] as [string, string] } : undefined;
  const roleActions = viewOnly ? undefined : {
    submit: {
      state: (missingRequired && form.isEditMode ? 'blocked' : !createLabel && !changed ? 'noChange' : form.isEditMode && form.disableSubmit ? 'blocked' : 'idle') as NoteCellState,
      title: (missingRequired ? `${missingRequired} is required` : undefined) ?? form.roleBlockedReason ?? (createLabel ? undefined : !form.hasUnsavedChanges ? 'No changes to Update' : form.submitLabel),
      onPress: () => { if (!missingRequired && !form.disableSubmit && form.isEditMode) void submitAll({ preventDefault() { /* no browser event: the cell is not a form control */ } } as React.FormEvent); },
    },
    revert: {
      state: (form.isRevertNoop ? 'noChange' : form.isEditMode && form.disableRevert ? 'blocked' : 'idle') as NoteCellState,
      title: form.disableRevert || !form.hasUnsavedChanges ? 'No changes to revert' : 'Revert all pending changes',
      onPress: () => { if (!form.disableRevert && !form.isRevertNoop) form.handleRevertChanges(); },
    },
  };
  // 2026-12-19 (owner): the red bottom row of the Recipient and Agent groups unregisters the account from that registry, after the account authenticates with its own key
  const roleWord = roleView === 'agent' ? 'Agent' : 'Recipient';
  // 2026-12-19 (owner): the Recipient / Agent group is a small state machine. NotRegistered: the gold bar alone, "Register Account as Recipient"; a click opens the rows (Registering); Updating: registered with changes waiting; Registered: rows + Unregister.
  const openKey = `${address.toLowerCase()}:${roleView}`;
  const rolePhase: RoleRegistrationPhase | undefined = roleView === 'sponsor' ? undefined
    : !form.roleLoaded ? 'Loading'
    : !form.roleExists ? (openedRoles[openKey] ? 'Registering' : 'NotRegistered')
    : changed ? 'Updating' : 'Registered';
  // drawn only for an account that IS registered as the shown role (a Recipient / Agent group never shows the Remove Account row of the Sponsor group)
  const roleUnregister = viewOnly || roleView === 'sponsor' || !form.roleExists ? undefined : {
    label: `Unregister Account as ${roleWord}`,
    disabled: !form.isEditMode,
    title: `Remove this account from the ${roleWord}s list (the account signs with its own key)`,
    onPress: () => { void form.handleUnregister().then(() => setOpenedRoles((prev) => ({ ...prev, [openKey]: false }))); },
  };
  const loadingInputMessage = 'Loading or updating account data. Input is temporarily disabled.';
  const reveal = host.revealPrivateKey;
  const showKeyRow = !!reveal && (host.canReveal ? host.canReveal(address) : true);
  // 2026-11-09 (owner): the layout (body, the two blocks, the scalable image, the button box with the toggle) is DetailScreenLayout's, shared with the Token and Network screens; this screen supplies the editable form
  return (
    <DetailScreenLayout
      screenId="ACCOUNT_INFO"
      tightGap
      onSubmit={submitAll}
      activeBody={role === 'ACTIVE_ACCOUNT'}
      resizeKey={String(role)}
      logoFlag={logoFlag}
      metaFlag={metaDataFlag}
      belowImage={<AccountRolesRow value={roleView} registerRoles={viewOnly ? [] : form.notRegisteredRoles} onChange={(role) => { setRoleViewState({ address, role }); if (role !== 'sponsor' && !viewOnly && form.notRegisteredRoles.includes(role)) setOpenedRoles((prev) => ({ ...prev, [`${address.toLowerCase()}:${role}`]: true })); }} />}
      logoId="ACCOUNT_LOGO"
      metaId="ACCOUNT_META_DATA"
      toggleTrace="AccountDetailScreen:toggleAccountMeta"
      avatar={{
        logoPreviewSrc: viewOnly ? (form.roleLogoURL || form.serverLogoURL || form.logoPreviewSrc) : form.logoPreviewSrc,
        connected: editable || viewOnly,
        viewOnly,
        isEditMode: form.isEditMode,
        inputLocked: !form.isEditMode,
        previewButtonLabel: roleView === 'recipient' || roleView === 'agent' ? 'Select Preview Image ( Required )' : 'Select Preview Image ( Optional )',
        loadingInputMessage,
        isLoading: form.isLoading,
        logoFileInputRef: form.logoFileInputRef,
        onFileChange: form.handleLogoFileChange,
        compactButton: true,
        imageKind: 'account',
      }}
      table={(
        <>
          <AccountFormPanel
            hideFields={!sponsorShown}
            hideActions={!sponsorShown || viewOnly}
            lastRow={sponsorShown ? notOwnerRow : undefined}
            headLabels={{ name: 'Sponsor Field', value: 'Sponsor Value' }}
            fieldPrefix="Sponsor"
            onContactChange={form.handleContactChange}
            savesFromPopup
            baselineData={form.baselineData as unknown as Record<string, unknown>}
            optionalPlaceholders={{ name: 'Name ( Optional )', symbol: 'Symbol ( Optional )', email: 'Email ( Optional )', phone: 'Phone ( Optional )', website: 'Website ( Optional )', description: 'Description ( Optional )' }}
            belowButtons={(
              <>
                <RoleMetaTable id="RECIPIENT_META_DATA" role="Recipient" visible={roleView === 'recipient'} identity={{ address, name: form.formData.name, symbol: form.formData.symbol }} data={form.formData.recipient} savedData={form.shownRoleSaved} onChange={(field, value) => form.handleRoleChange('recipient', field, value)} onContactChange={form.handleContactChange} readOnly={!form.isEditMode} hint="Recommended" requiredFields={['name', 'symbol', 'email', 'website']} noteRows={roleNoteRows} actions={roleActions} unregister={roleUnregister} hideActionRow={!changed} phase={rolePhase} footer={roleButtons} />
                <RoleMetaTable id="AGENT_META_DATA" role="Agent" visible={roleView === 'agent'} identity={{ address, name: form.formData.name, symbol: form.formData.symbol }} data={form.formData.agent} savedData={form.shownRoleSaved} onChange={(field, value) => form.handleRoleChange('agent', field, value)} onContactChange={form.handleContactChange} readOnly={!form.isEditMode} hint="Recommended" requiredFields={['name', 'symbol', 'email', 'website']} noteRows={roleNoteRows} actions={roleActions} unregister={roleUnregister} hideActionRow={!changed} phase={rolePhase} footer={roleButtons}>
                  <AgentTradingSection address={address} editable={editable} signIn={host.form.signIn} activeAddress={signer} open={roleView === 'agent'} apiRef={agentApi} onPendingChange={setAgentPending} rowOffset={6} />
                </RoleMetaTable>
              </>
            )}
            noteRows={noteRows}
            hideActionRow={!changed}
            aboveHeader={(
              <div style={accountTableStyle.contents}>
                {sponsorShown ? <div id="ACCOUNT_ROLES_TITLE" style={accountTableStyle.yellowTitle}>Sponsor Account Meta Data</div> : null}
              </div>
            )}
            bare
            footerInTable
            idPrefix="account-component-"
            formHeading=""
            connected={editable || viewOnly}
            publicKey={form.publicKey}
            publicKeyLocked
            formData={form.formData}
            errors={form.errors}
            descriptionTextareaRef={form.descriptionTextareaRef}
            inputLocked={!form.isEditMode}
            isLoading={form.isLoading}
            loadingInputMessage={loadingInputMessage}
            isSaving={form.isSaving}
            isEditMode={form.isEditMode}
            submitLabel={form.submitLabel}
            hasUnsavedChanges={form.hasUnsavedChanges}
            canCreateMissingAccount={form.canCreateMissingAccount}
            disableSubmit={form.disableSubmit && !agentPending}
            disableRevert={form.disableRevert}
            isRevertNoop={form.isRevertNoop}
            onPublicKeyChange={form.handlePublicKeyChange}
            onPublicKeyBlur={form.handlePublicKeyBlur}
            onChange={form.handleChange}
            onFieldBlur={form.handleFieldBlur}
            onRevert={form.handleRevertChanges}
            roleTable={<RoleTableComponent account={account} accountAddress={address} />}
            privateKeyRow={accountSource?.heldBy ? (style) => <HeldPrivateKeyRow heldBy={accountSource.heldBy!} {...style} /> : showKeyRow ? (style) => <AccountPrivateKeyRow address={address} reveal={reveal} idPrefix="account-component-" {...style} /> : undefined}
            connectButton={
              host.connectWallet ? (
                <button type="button" onClick={host.connectWallet} style={accountDetailStyle.connect}>Connect Wallet</button>
              ) : undefined
            }
            
          />
        </>
      )}
    />
  );
}
