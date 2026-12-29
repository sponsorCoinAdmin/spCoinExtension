// File: src/hostKit.ts
//
// 2026-12-28 (owner: "shrink the import into one"): the names a page needs to host the Merit Wallet component, gathered into ONE import:
//   import { meritWallet, type WalletDataSource, type HostTransactionResult } from '@meritWallets/meritWeb/hostKit';
//   const { AuthenticationType, MeritWalletType, MeritWalletHostView, WalletDataProvider, useWalletRefresh } = meritWallet;
// A small entry of its own (not the package index), so a page that only hosts the component does not load the page-mounting code.
import {
  AuthenticationType,
  MeritWalletType,
  MeritWalletHostView,
  useWalletRefresh,
  isNativePlaceholder,
  sendOutcomeToHostResult,
  sendFailureToHostResult,
  WalletDataProvider,
} from '@sponsorcoin/merit-wallet';

export type { WalletDataSource, HostTransactionResult } from '@sponsorcoin/merit-wallet';

export const meritWallet = {
  AuthenticationType,
  MeritWalletType,
  MeritWalletHostView,
  useWalletRefresh,
  isNativePlaceholder,
  sendOutcomeToHostResult,
  sendFailureToHostResult,
  WalletDataProvider,
} as const;
