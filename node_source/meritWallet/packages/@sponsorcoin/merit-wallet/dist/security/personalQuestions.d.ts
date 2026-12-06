export declare const MIN_QUESTIONS = 6;
export declare const MAX_QUESTIONS = 10;
/** How many saved questions are asked when recovering or testing. */
export declare const QUESTIONS_ASKED = 3;
export interface PersonalQuestion {
    id: string;
    text: string;
}
export declare const PERSONAL_QUESTIONS: PersonalQuestion[];
export declare const questionText: (id: string) => string;
export interface QuestionAnswer {
    id: string;
    answer: string;
}
export interface QuestionKit {
    v: 1;
    /** hex salt shared by every answer (each answer also mixes in its question id) */
    salt: string;
    /** the saved question ids, in a fixed order */
    ids: string[];
    /** one encrypted copy of the key for every set of 3 saved questions (positions in `ids`) */
    wraps: Array<{
        c: [number, number, number];
        iv: string;
        ct: string;
    }>;
}
/** The same answer given a slightly different way still matches: case, accents, punctuation and spacing are ignored. */
export declare function normalizeAnswer(answer: string): string;
/** The problem with a set of answers, or '' when it can be saved. */
export declare function answersProblem(answers: QuestionAnswer[]): string;
/** Makes the random key and the encrypted copies for these answers. The key goes to the vault as the 'personal-questions' method; the kit goes to storage. */
export declare function createQuestionKit(answers: QuestionAnswer[]): Promise<{
    key: string;
    kit: QuestionKit;
}>;
/** Tries the answers given (3 or more, for ids in the kit) and returns the key when some 3 of them are right, else null. */
export declare function openQuestionKit(kit: QuestionKit, answers: QuestionAnswer[]): Promise<string | null>;
/** Picks QUESTIONS_ASKED different saved questions to ask. `pick` is injectable for tests (a number from 0 up to, not including, 1). */
export declare function questionsToAsk(kit: QuestionKit, pick?: () => number): string[];
type Storage = {
    get(key: string): string | null;
    set(key: string, value: string): void;
    remove?(key: string): void;
};
export declare function loadQuestionKit(storage: Storage): QuestionKit | null;
export declare const saveQuestionKit: (storage: Storage, kit: QuestionKit) => void;
export declare const clearQuestionKit: (storage: Storage) => void;
export {};
