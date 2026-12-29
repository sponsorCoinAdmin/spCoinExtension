import type { QuestionKit } from '../security/personalQuestions';
export interface BackupRecovery {
    /** the recovery methods the file can be opened with (ids and types only) */
    methods: Array<{
        id: string;
        type: string;
    }>;
    /** the two methods that open it with no seed phrase, or empty when that was off */
    phraseFree: Array<{
        id: string;
        type: string;
    }>;
    questionKit: QuestionKit | null;
}
export declare function backupRecovery(file: string): BackupRecovery;
/** The backup text with the questions added, when the wallet uses them. */
export declare function withQuestionKit(file: string, kit: QuestionKit | null): string;
