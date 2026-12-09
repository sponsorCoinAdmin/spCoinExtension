// File: src/rewards/accountRoleFlags.ts
//
// 2026-11-14 (owner: the extension and the web app must run the same code): the ONE rule that turns the contract's account record into the role flags the Rewards panel reads. 2026-12-08: the rule now lives in the engine
// (accountTypes.ts withRoleFlags), because the S R A strips need it too and the engine cannot import the wallet; this file keeps the wallet's name for it.
export { withRoleFlags } from '@sponsorcoin/spcoin-exchange-engine';
