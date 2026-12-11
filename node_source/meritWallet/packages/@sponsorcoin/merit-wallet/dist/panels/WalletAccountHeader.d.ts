import React from 'react';
export interface WalletAccountHeaderRoles {
    isSponsor: boolean;
    isRecipient: boolean;
    isAgent: boolean;
}
export interface WalletAccountHeaderProps {
    /** The account picker pill itself — an opaque slot, exactly like
     *  WalletHeader.tsx's own leftSlot. Pass the caller's own real
     *  component here (e.g. the web app's AccountSelectDropDown) to get
     *  its real behavior for free; omit to fall back to this package's own
     *  AssetSelectDropDown-based placeholder, built from the icon/address/
     *  symbol/name/... props below (unchanged from before this file had
     *  slots at all). */
    pillSlot?: React.ReactNode;
    /** The role badges (S/R/A) — opaque slot, same pattern as pillSlot.
     *  Pass `null` explicitly to render no role area at all; omit to fall
     *  back to this package's own static role table, built from `roles`/
     *  `onRoleClick` below. */
    roleSlot?: React.ReactNode | null;
    /** Rendered in the icon slot when an account is selected. Omit for the
     *  unselected placeholder — no default avatar, since there's no default
     *  account to show one for. */
    icon?: React.ReactNode;
    address?: string;
    symbol?: string;
    name?: string;
    /** Shown (before ": ") when nothing is selected — the only real state
     *  this component has anything to render for today. */
    placeholderLabel?: string;
    /** Called on row click (e.g. open an account picker). Omit for an inert
     *  row with no picker to open yet. */
    onSelectClick?: () => void;
    onIconClick?: (address: string) => void;
    /** 2026-11-11: makes the shown account the active one when the pill or its avatar is clicked, before onSelectClick / onIconClick (see ActiveAccountSelectDropDown). Omitted: the click only does those. */
    onActivate?: (address: string) => void | Promise<void>;
    /** 2026-11-11: a right click on the avatar (the host opens the account's details, ACCOUNT_PANEL). */
    onIconContextMenu?: (address: string) => void;
    /** Called after the avatar's default action opened ACCOUNT_PANEL. */
    onIconOpened?: (address: string) => void;
    /** The wallet that signs for the account (docs/design/accountAuthDesign.txt section 18 4.3), e.g. "Merit Wallet (Extension)": the header's tooltip, so the person can always see which wallet is about to approve. */
    walletName?: string;
    /** Defaults to every role false/inert — matches "no account, no roles"
     *  rather than fabricating a role that isn't real. */
    roles?: WalletAccountHeaderRoles;
    /** Called with which role badge was clicked, only for roles that are
     *  true (matches the app's own "only an active role opens Rewards"
     *  behavior). Omit — the default — and every badge is inert regardless
     *  of `roles`. */
    onRoleClick?: (role: 'sponsor' | 'recipient' | 'agent') => void;
    /** 2026-12-01 (owner: activeOnly, default true): true shows only the roles the account HAS (the green boxes); false shows all three, a role it lacks in red. */
    activeOnly?: boolean;
}
export default function WalletAccountHeader({ pillSlot, roleSlot, icon, address, symbol, name, placeholderLabel, roles, activeOnly, onSelectClick, onIconClick, onActivate, onIconContextMenu, onIconOpened, onRoleClick, walletName, }: WalletAccountHeaderProps): React.JSX.Element;
