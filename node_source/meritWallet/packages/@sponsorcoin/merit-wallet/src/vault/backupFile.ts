// File: src/vault/backupFile.ts
//
// 2026-12-28 (owner: restore the whole wallet when the backup's password is forgotten): what a backup file says about its own recovery, read without any secret, and the personal questions that travel with it.
// The questions are kept in the browser, not in the vault, so a backup of a wallet that uses them carries their encrypted copies ('questionKit'); parseBackupFile ignores that extra field.
import { parseBackupFile } from './vaultCapability';
import { phraseFreePair, recordMethods } from './vaultCrypto';
import type { QuestionKit } from '../security/personalQuestions';

export interface BackupRecovery {
  /** the recovery methods the file can be opened with (ids and types only) */
  methods: Array<{ id: string; type: string }>;
  /** the two methods that open it with no seed phrase, or empty when that was off */
  phraseFree: Array<{ id: string; type: string }>;
  questionKit: QuestionKit | null;
}

export function backupRecovery(file: string): BackupRecovery {
  const vault = parseBackupFile(file);
  const kit = (JSON.parse(file) as { questionKit?: QuestionKit }).questionKit;
  return {
    methods: vault.recoveryV3 ? recordMethods(vault.recoveryV3) : (vault.recovery ?? []).map(({ id, type }) => ({ id, type })),
    phraseFree: vault.recoveryV3 ? phraseFreePair(vault.recoveryV3) ?? [] : [],
    questionKit: kit && kit.v === 1 && Array.isArray(kit.ids) && Array.isArray(kit.wraps) ? kit : null,
  };
}

/** The backup text with the questions added, when the wallet uses them. */
export function withQuestionKit(file: string, kit: QuestionKit | null): string {
  if (!kit || !backupRecovery(file).methods.some((m) => m.type === 'personal-questions')) return file;
  return JSON.stringify({ ...(JSON.parse(file) as object), questionKit: kit });
}
