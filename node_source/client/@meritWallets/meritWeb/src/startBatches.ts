// File: src/startBatches.ts
//
// 2027-01-02 (owner: as the outer page did, the inner wallet asks for both batches itself): the one place that names the record server and asks for the data batch and the picture batch.
import { loadStartupBundle, loadStartupPictures, setRecordServer } from '@sponsorcoin/spcoin-exchange-engine';
import { accountServiceUrl } from './accountServer';
import { inPageHost } from './inPage';

/** The frame (and the wallet drawn in a page) that reads account records from the data server. */
export const readsRecordServer = (): boolean => window.location.hostname === '[::1]' || !!inPageHost();

/** `chainId` is used for the token pictures until the wallet has remembered the chain it was last on. */
export function startBatches(chainId?: number): void {
  if (readsRecordServer()) setRecordServer(accountServiceUrl);
  void loadStartupBundle();
  void loadStartupPictures(undefined, chainId);
}
