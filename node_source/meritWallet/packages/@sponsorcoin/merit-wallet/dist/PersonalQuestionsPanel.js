// File: src/PersonalQuestionsPanel.tsx
//
// 2026-12-05 (owner: "Personal Questions" as a security and recovery method): the page under Manage Security Options. The person answers at least 6 personal questions; recovering (or Test) asks 3 of the saved ones. The answers are never kept:
// they only lock a random recovery key (src/security/personalQuestions.ts), and that key is the vault's 'personal-questions' recovery method. The Secret Recovery Phrase is always needed as well.
'use client';
import { jsx as _jsx, jsxs as _jsxs, Fragment as _Fragment } from "react/jsx-runtime";
import { configSectionStyle, formKitStyle } from '@sponsorcoin/spcoin-common/styles';
import { useEffect, useState } from 'react';
import { usePlatform } from './platform/platform';
import { MAX_QUESTIONS, MIN_QUESTIONS, PERSONAL_QUESTIONS, QUESTIONS_ASKED, answersProblem, clearQuestionKit, createQuestionKit, loadQuestionKit, openQuestionKit, questionText, questionsToAsk, saveQuestionKit, } from './security/personalQuestions';
const METHOD_ID = 'personal-questions';
const freshSlots = () => PERSONAL_QUESTIONS.slice(0, MIN_QUESTIONS).map((q) => ({ id: q.id, answer: '' }));
export default function PersonalQuestionsPanel({ api }) {
    const platform = usePlatform();
    const [kit, setKit] = useState(() => loadQuestionKit(platform.storage));
    const [inVault, setInVault] = useState(false);
    const [editing, setEditing] = useState(false);
    const [slots, setSlots] = useState(freshSlots);
    const [busy, setBusy] = useState(false);
    const [message, setMessage] = useState('');
    const [testResult, setTestResult] = useState('');
    // Test: the questions asked now and the answers typed so far
    const [asked, setAsked] = useState(null);
    const [given, setGiven] = useState({});
    const reload = () => { void api.list().then((list) => setInVault(list.some((m) => m.id === METHOD_ID))).catch(() => undefined); };
    useEffect(reload, []);
    // set up only when the vault holds the method AND this device holds the encrypted copies
    const setUp = inVault && !!kit;
    const showSlots = !setUp || editing;
    const setSlot = (index, patch) => setSlots((cur) => cur.map((s, i) => (i === index ? { ...s, ...patch } : s)));
    const free = (index) => PERSONAL_QUESTIONS.filter((q) => q.id === slots[index].id || !slots.some((s) => s.id === q.id));
    const addSlot = () => setSlots((cur) => {
        const next = PERSONAL_QUESTIONS.find((q) => !cur.some((s) => s.id === q.id));
        return next && cur.length < MAX_QUESTIONS ? [...cur, { id: next.id, answer: '' }] : cur;
    });
    const save = async () => {
        setMessage('');
        setTestResult('');
        const problem = answersProblem(slots);
        if (problem)
            return setMessage(problem);
        setBusy(true);
        try {
            const made = await createQuestionKit(slots);
            await api.add(undefined, { id: METHOD_ID, type: 'personal-questions', secret: made.key });
            saveQuestionKit(platform.storage, made.kit);
            setKit(made.kit);
            setSlots(freshSlots());
            setEditing(false);
            setMessage('Personal Questions saved.');
            reload();
        }
        catch (error) {
            setMessage(error instanceof Error ? error.message : 'That did not work.');
        }
        finally {
            setBusy(false);
        }
    };
    const startTest = () => {
        if (!kit)
            return;
        setMessage('');
        setTestResult('');
        setGiven({});
        setAsked(questionsToAsk(kit));
    };
    const checkTest = async () => {
        if (!kit || !asked)
            return;
        setBusy(true);
        setMessage('');
        try {
            const key = await openQuestionKit(kit, asked.map((id) => ({ id, answer: given[id] ?? '' })));
            const ok = key ? await api.check(undefined, { id: METHOD_ID, type: 'personal-questions', secret: key }) : false;
            setTestResult(ok ? 'ok' : 'bad');
            setMessage(ok ? 'Personal Questions: works.' : 'ERROR: One or more answers are wrong. Try again.');
            if (ok) {
                setAsked(null);
                setGiven({});
            }
        }
        catch (error) {
            setMessage(error instanceof Error ? error.message : 'The test could not run.');
        }
        finally {
            setBusy(false);
        }
    };
    const remove = () => {
        if (platform.confirm && !platform.confirm('Remove Personal Questions? They will no longer recover this wallet.'))
            return;
        void (async () => {
            setMessage('');
            try {
                await api.remove(undefined, METHOD_ID);
                clearQuestionKit(platform.storage);
                setKit(null);
                setAsked(null);
                setTestResult('');
                setMessage('Personal Questions removed.');
                reload();
            }
            catch (error) {
                setMessage(error instanceof Error ? error.message : 'That did not work.');
            }
        })();
    };
    const button = (id, text, onClick, off = false) => _jsx("button", { type: "button", id: id, disabled: off, style: formKitStyle.primaryDim(off), onClick: onClick, children: text });
    const filled = slots.filter((s) => s.answer.trim()).length;
    return (_jsxs("div", { id: "WALLET_PERSONAL_QUESTIONS", style: configSectionStyle.securityColumn, children: [_jsx("p", { style: formKitStyle.heading, children: "Personal Questions" }), _jsxs("p", { style: formKitStyle.muted, children: ["Answer at least ", MIN_QUESTIONS, " personal questions. To recover, you are asked ", QUESTIONS_ASKED, " of them, and any ", QUESTIONS_ASKED, " right answers work. Your Secret Recovery Phrase is always needed as well. Capitals, accents and extra spaces do not matter, so pick answers you will always give the same way. Answers can be guessed by someone who knows you, so this is weaker than a recovery code or file: keep at least one of those too. Your answers are not stored anywhere, only used to lock a random key."] }), setUp && !editing && (_jsxs(_Fragment, { children: [_jsxs("div", { id: "WALLET_QUESTIONS_SAVED", style: configSectionStyle.passkeyRow, children: [_jsxs("span", { style: configSectionStyle.passkeyName, children: [kit.ids.length, " questions saved"] }), _jsx("a", { href: "#", role: "button", style: configSectionStyle.linkAction, onClick: (e) => { e.preventDefault(); startTest(); }, children: "Test" }), _jsx("a", { href: "#", role: "button", style: configSectionStyle.linkAction, onClick: (e) => { e.preventDefault(); setEditing(true); setMessage(''); setTestResult(''); setAsked(null); }, children: "Change" }), _jsx("a", { href: "#", role: "button", style: configSectionStyle.linkAction, onClick: (e) => { e.preventDefault(); remove(); }, children: "Remove" })] }), kit.ids.map((id) => _jsx("p", { style: formKitStyle.muted, children: questionText(id) }, id))] })), asked && (_jsxs("div", { id: "WALLET_QUESTIONS_TEST", style: formKitStyle.box(0), children: [_jsxs("p", { style: formKitStyle.heading, children: ["Answer these ", QUESTIONS_ASKED, " questions"] }), asked.map((id) => (_jsxs("label", { style: formKitStyle.muted, children: [questionText(id), _jsx("input", { id: `WALLET_QUESTIONS_TEST_${id}`, autoComplete: "off", value: given[id] ?? '', onChange: (e) => setGiven((cur) => ({ ...cur, [id]: e.target.value })), style: formKitStyle.input })] }, id))), button('WALLET_QUESTIONS_CHECK', busy ? 'Checking...' : 'Check my answers', () => void checkTest(), busy || asked.some((id) => !(given[id] ?? '').trim()))] })), showSlots && (_jsxs("div", { id: "WALLET_QUESTIONS_SETUP", style: formKitStyle.box(0), children: [_jsx("p", { style: formKitStyle.heading, children: setUp ? 'Choose your questions again' : 'Choose your questions' }), slots.map((slot, index) => (_jsxs("div", { style: formKitStyle.box(0), children: [_jsx("select", { "aria-label": `Question ${index + 1}`, value: slot.id, onChange: (e) => setSlot(index, { id: e.target.value }), style: formKitStyle.input, children: free(index).map((q) => _jsx("option", { value: q.id, children: q.text }, q.id)) }), _jsx("input", { "aria-label": `Answer ${index + 1}`, autoComplete: "off", placeholder: "Your answer", value: slot.answer, onChange: (e) => setSlot(index, { answer: e.target.value }), style: formKitStyle.input })] }, index))), slots.length < MAX_QUESTIONS && _jsx("a", { href: "#", role: "button", id: "WALLET_QUESTIONS_ADD", style: configSectionStyle.linkAction, onClick: (e) => { e.preventDefault(); addSlot(); }, children: "Add another question" }), slots.length > MIN_QUESTIONS && _jsx("a", { href: "#", role: "button", id: "WALLET_QUESTIONS_DROP", style: configSectionStyle.linkAction, onClick: (e) => { e.preventDefault(); setSlots((cur) => cur.slice(0, -1)); }, children: "Remove the last question" }), button('WALLET_QUESTIONS_SAVE', busy ? 'Saving...' : setUp ? 'Replace my questions' : 'Save my questions', () => void save(), busy || filled < MIN_QUESTIONS), setUp && _jsx("a", { href: "#", role: "button", style: configSectionStyle.linkAction, onClick: (e) => { e.preventDefault(); setEditing(false); setSlots(freshSlots()); setMessage(''); }, children: "Cancel" })] })), message && testResult && (_jsxs(_Fragment, { children: [_jsx("style", { children: configSectionStyle.throbKeyframes }), _jsx("p", { id: "WALLET_QUESTIONS_MESSAGE", style: testResult === 'ok' ? configSectionStyle.throbOk : configSectionStyle.throbError, children: message })] })), message && !testResult && _jsx("p", { id: "WALLET_QUESTIONS_MESSAGE", style: formKitStyle.muted, children: message })] }));
}
