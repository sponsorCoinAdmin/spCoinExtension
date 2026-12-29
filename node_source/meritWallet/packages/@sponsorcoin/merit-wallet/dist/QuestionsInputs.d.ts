import React from 'react';
import { type QuestionKit } from './security/personalQuestions';
/** 2026-12-05 (owner): the Personal Questions step: 3 of the saved questions are asked. When all 3 are answered the answers are checked on the spot (they open the saved key or they do not), and a right set hands the key up as this step's secret. */
export default function QuestionsInputs({ kit, onKey }: {
    kit: QuestionKit | null;
    onKey(key: string): void;
}): React.JSX.Element;
