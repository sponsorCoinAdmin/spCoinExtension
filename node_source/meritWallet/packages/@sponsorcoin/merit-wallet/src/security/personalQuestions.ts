// File: src/security/personalQuestions.ts
//
// 2026-12-05 (owner: "Personal Questions", a recovery method): the person answers at least 3 questions when setting it up (2026-12-28, owner: was 6), and when recovering is asked 3 of them. Any 3 correct answers (out of the saved ones) give back ONE random 256-bit key,
// and that key is what the vault holds as the recovery method 'personal-questions' (the same kind of key as a recovery file). So the vault never sees the answers; this module turns answers into the key and back.
//
// How: each answer is stretched with PBKDF2 (200,000 rounds, its own salt) into a 32 byte value. For EVERY set of 3 saved questions, the key is encrypted (AES-GCM) under a key made from those 3 values, so any 3 right answers open one copy.
// The copies are kept in this device's small preference storage (readable before unlock, like the second-step lockout), because the recovery screen runs while the wallet is locked.
// A weak spot, said plainly in the setup page: answers can be guessed, so a wrong-answer wait is not possible offline. 2026-12-28 (owner, risk accepted): they may also be one of the two methods of recovery without a seed phrase; three right answers are still needed.
export const MIN_QUESTIONS = 3;
export const MAX_QUESTIONS = 10;
/** How many saved questions are asked when recovering or testing. */
export const QUESTIONS_ASKED = 3;
const ROUNDS = 200_000;
const STORAGE_KEY = 'merit.personalQuestions.v1';

export interface PersonalQuestion { id: string; text: string }
export const PERSONAL_QUESTIONS: PersonalQuestion[] = [
  { id: 'mother-maiden', text: "What is your mother's maiden name?" },
  { id: 'birth-city', text: 'In what city were you born?' },
  { id: 'first-pet', text: 'What was the name of your first pet?' },
  { id: 'first-school', text: 'What was the name of your first school?' },
  { id: 'childhood-street', text: 'What street did you live on as a child?' },
  { id: 'first-car', text: 'What was the make and model of your first car?' },
  { id: 'best-friend', text: "What was your childhood best friend's first name?" },
  { id: 'first-job', text: 'What was your first paid job?' },
  { id: 'favorite-teacher', text: "What was your favorite teacher's last name?" },
  { id: 'honeymoon', text: 'Where did you go on your first trip away from home?' },
  { id: 'grandmother', text: "What was your grandmother's first name?" },
  { id: 'first-concert', text: 'What was the first concert you went to?' },
  { id: 'childhood-nickname', text: 'What was your childhood nickname?' },
  { id: 'favorite-book', text: 'What was your favorite book as a child?' },
];
export const questionText = (id: string): string => PERSONAL_QUESTIONS.find((q) => q.id === id)?.text ?? id;

export interface QuestionAnswer { id: string; answer: string }
export interface QuestionKit {
  v: 1;
  /** hex salt shared by every answer (each answer also mixes in its question id) */
  salt: string;
  /** the saved question ids, in a fixed order */
  ids: string[];
  /** one encrypted copy of the key for every set of 3 saved questions (positions in `ids`) */
  wraps: Array<{ c: [number, number, number]; iv: string; ct: string }>;
}

/** The same answer given a slightly different way still matches: case, accents, punctuation and spacing are ignored. */
export function normalizeAnswer(answer: string): string {
  return answer.normalize('NFKD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();
}

const enc = new TextEncoder();
const dec = new TextDecoder();
const hex = (bytes: Uint8Array): string => Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('');
const unhex = (text: string): Uint8Array => Uint8Array.from(text.match(/../g) ?? [], (h) => parseInt(h, 16));
const subtle = (): SubtleCrypto => globalThis.crypto.subtle;
const random = (n: number): Uint8Array => globalThis.crypto.getRandomValues(new Uint8Array(n));

async function stretch(answer: string, salt: Uint8Array, id: string): Promise<Uint8Array> {
  const material = await subtle().importKey('raw', enc.encode(normalizeAnswer(answer)), 'PBKDF2', false, ['deriveBits']);
  const mixed = new Uint8Array([...salt, ...enc.encode(id)]);
  return new Uint8Array(await subtle().deriveBits({ name: 'PBKDF2', hash: 'SHA-256', salt: mixed as BufferSource, iterations: ROUNDS }, material, 256));
}

async function comboKey(values: Uint8Array[]): Promise<CryptoKey> {
  const joined = new Uint8Array(values.reduce((n, v) => n + v.length, 0));
  let at = 0;
  for (const v of values) { joined.set(v, at); at += v.length; }
  const digest = await subtle().digest('SHA-256', joined as BufferSource);
  return subtle().importKey('raw', digest, 'AES-GCM', false, ['encrypt', 'decrypt']);
}

function triples(n: number): Array<[number, number, number]> {
  const out: Array<[number, number, number]> = [];
  for (let a = 0; a < n; a += 1) for (let b = a + 1; b < n; b += 1) for (let c = b + 1; c < n; c += 1) out.push([a, b, c]);
  return out;
}

/** The problem with a set of answers, or '' when it can be saved. */
export function answersProblem(answers: QuestionAnswer[]): string {
  if (answers.length < MIN_QUESTIONS) return `Answer at least ${MIN_QUESTIONS} questions.`;
  if (answers.length > MAX_QUESTIONS) return `Save at most ${MAX_QUESTIONS} questions.`;
  if (new Set(answers.map((a) => a.id)).size !== answers.length) return 'Each question can be used once.';
  if (answers.some((a) => normalizeAnswer(a.answer).length < 2)) return 'Every answer needs at least 2 letters or numbers.';
  return '';
}

/** Makes the random key and the encrypted copies for these answers. The key goes to the vault as the 'personal-questions' method; the kit goes to storage. */
export async function createQuestionKit(answers: QuestionAnswer[]): Promise<{ key: string; kit: QuestionKit }> {
  const problem = answersProblem(answers);
  if (problem) throw new Error(problem);
  const salt = random(16);
  const keyBytes = random(32);
  const key = hex(keyBytes);
  const values = await Promise.all(answers.map((a) => stretch(a.answer, salt, a.id)));
  const wraps: QuestionKit['wraps'] = [];
  for (const c of triples(answers.length)) {
    const iv = random(12);
    const ct = new Uint8Array(await subtle().encrypt({ name: 'AES-GCM', iv: iv as BufferSource }, await comboKey(c.map((i) => values[i])), enc.encode(key) as BufferSource));
    wraps.push({ c, iv: hex(iv), ct: hex(ct) });
  }
  return { key, kit: { v: 1, salt: hex(salt), ids: answers.map((a) => a.id), wraps } };
}

/** Tries the answers given (3 or more, for ids in the kit) and returns the key when some 3 of them are right, else null. */
export async function openQuestionKit(kit: QuestionKit, answers: QuestionAnswer[]): Promise<string | null> {
  const given = answers.filter((a) => kit.ids.includes(a.id) && normalizeAnswer(a.answer));
  if (given.length < QUESTIONS_ASKED) return null;
  const salt = unhex(kit.salt);
  const values = new Map<number, Uint8Array>();
  for (const a of given) values.set(kit.ids.indexOf(a.id), await stretch(a.answer, salt, a.id));
  for (const w of kit.wraps) {
    if (!w.c.every((i) => values.has(i))) continue;
    try {
      const plain = await subtle().decrypt({ name: 'AES-GCM', iv: unhex(w.iv) as BufferSource }, await comboKey(w.c.map((i) => values.get(i)!)), unhex(w.ct) as BufferSource);
      return dec.decode(plain);
    } catch {
      // not this set of three
    }
  }
  return null;
}

/** Picks QUESTIONS_ASKED different saved questions to ask. `pick` is injectable for tests (a number from 0 up to, not including, 1). */
export function questionsToAsk(kit: QuestionKit, pick: () => number = () => globalThis.crypto.getRandomValues(new Uint32Array(1))[0] / 2 ** 32): string[] {
  const pool = [...kit.ids];
  const out: string[] = [];
  while (out.length < QUESTIONS_ASKED && pool.length) out.push(pool.splice(Math.floor(pick() * pool.length), 1)[0]);
  return out;
}

type Storage = { get(key: string): string | null; set(key: string, value: string): void; remove?(key: string): void };
export function loadQuestionKit(storage: Storage): QuestionKit | null {
  try {
    const raw = storage.get(STORAGE_KEY);
    if (!raw) return null;
    const kit = JSON.parse(raw) as QuestionKit;
    return kit && kit.v === 1 && Array.isArray(kit.ids) && Array.isArray(kit.wraps) ? kit : null;
  } catch {
    return null;
  }
}
export const saveQuestionKit = (storage: Storage, kit: QuestionKit): void => storage.set(STORAGE_KEY, JSON.stringify(kit));
export const clearQuestionKit = (storage: Storage): void => { if (storage.remove) storage.remove(STORAGE_KEY); else storage.set(STORAGE_KEY, ''); };
