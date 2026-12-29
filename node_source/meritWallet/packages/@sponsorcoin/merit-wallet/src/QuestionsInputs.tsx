'use client';

// File: src/QuestionsInputs.tsx -- moved out of PasswordRecoveryPanel (2026-12-28) so recovery without the seed phrase can ask the questions too.
import { passwordRecoveryStyle } from '@sponsorcoin/spcoin-common/styles';
import React, { useEffect, useMemo, useRef, useState } from 'react';
import { openQuestionKit, questionText, questionsToAsk, type QuestionKit } from './security/personalQuestions';

/** 2026-12-05 (owner): the Personal Questions step: 3 of the saved questions are asked. When all 3 are answered the answers are checked on the spot (they open the saved key or they do not), and a right set hands the key up as this step's secret. */
export default function QuestionsInputs({ kit, onKey }: { kit: QuestionKit | null; onKey(key: string): void }) {
  const asked = useMemo(() => (kit ? questionsToAsk(kit) : []), [kit]);
  const [answers, setAnswers] = useState<Record<string, string>>({});
  const [state, setState] = useState<'idle' | 'checking' | 'ok' | 'bad'>('idle');
  const had = useRef(false);
  useEffect(() => {
    if (!kit) return undefined;
    if (asked.some((id) => !(answers[id] ?? '').trim())) {
      setState('idle');
      if (had.current) { had.current = false; onKey(''); }
      return undefined;
    }
    let live = true;
    setState('checking');
    void openQuestionKit(kit, asked.map((id) => ({ id, answer: answers[id] ?? '' }))).then((key) => {
      if (!live) return;
      setState(key ? 'ok' : 'bad');
      had.current = !!key;
      onKey(key ?? '');
    });
    return () => { live = false; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [answers]);
  if (!kit) return <p style={passwordRecoveryStyle.problem}>The saved answers are not on this device, so this item cannot be used here.</p>;
  return <>
    {asked.map((id) => <React.Fragment key={id}>
      <p style={passwordRecoveryStyle.detail}>{questionText(id)}</p>
      <input aria-label={questionText(id)} autoComplete="off" value={answers[id] ?? ''} onChange={(event) => setAnswers((cur) => ({ ...cur, [id]: event.target.value }))} style={passwordRecoveryStyle.input} />
    </React.Fragment>)}
    {state === 'checking' ? <p style={passwordRecoveryStyle.detail}>Checking...</p> : null}
    {state === 'bad' ? <p style={passwordRecoveryStyle.problem}>Those answers do not match. Check them and try again.</p> : null}
    {state === 'ok' ? <p style={passwordRecoveryStyle.detail}>Answers accepted.</p> : null}
  </>;
}
