/**
 * The answer in one short sentence, one colour and one picture. Safe for the browser: it works on
 * the analyzer's own words (`summary.changedBy`), so the SDK stays out of the client bundle.
 */
import type { Signs } from '@/components/key-glyph';

/** Who can replace the code, grouped. The order is the order of concern. */
export type AnswerKind =
  | 'one_signature'
  | 'one_signature_wait'
  | 'several'
  | 'contract'
  | 'other'
  | 'unproven'
  | 'fixed'
  | 'network';

/** hot: one signature is enough, at once. off: no key can. mid: everything in between. */
export type Tone = 'hot' | 'mid' | 'off';

export interface Verdict {
  tone: Tone;
  sentence: string;
  signs: Signs;
  /** The function that changes the code. */
  fn?: string;
  /** Shortened address of who has to sign. */
  signer?: string;
  /** How long a change has to wait, in words. Absent when nothing can change. */
  wait?: string;
}

/** One recorded answer, as the mainnet report has it. */
export interface Answer {
  /** The analyzer's `changedBy`. */
  by: string;
  kind: AnswerKind;
  wait?: string;
  required?: number;
  total?: number;
}

/** The home page's map. Rows point into the lists next to them. */
export interface MapData {
  domains: string[];
  answers: Answer[];
  signers: string[];
  fns: string[];
  rows: [
    id: string,
    name: string,
    domain: number,
    answer: number,
    signer: number,
    fn: number,
    ledger: number,
  ][];
}

export function verdictFrom(a: Answer, name: string, fn?: string, signer?: string): Verdict {
  return {
    tone: toneOf(a.kind, a.by),
    sentence: sentenceFor(a.by, name, a.kind === 'one_signature' || a.kind === 'several'),
    signs: signsOf(a.kind, a),
    ...(fn ? { fn } : {}),
    ...(signer ? { signer } : {}),
    ...(a.wait ? { wait: a.wait } : {}),
  };
}

export function toneOf(kind: AnswerKind, changedBy: string): Tone {
  if (/^(possibly )?anyone$/.test(changedBy)) return 'hot';
  if (changedBy.startsWith('a locked account')) return 'off';
  return kind === 'one_signature' ? 'hot' : kind === 'fixed' || kind === 'network' ? 'off' : 'mid';
}

export function signsOf(kind: AnswerKind, signer?: { required?: number; total?: number }): Signs {
  if (kind === 'fixed' || kind === 'network') return { kind: 'none' };
  if (signer?.required && signer.total)
    return { kind: 'keys', required: signer.required, total: signer.total };
  return kind === 'contract' ? { kind: 'contract' } : { kind: 'unknown' };
}

/** The waiting time that `changedBy` itself names: "1 key, after 3 days" → "3 days". */
export function waitIn(changedBy: string): string | undefined {
  return /, after (?:waiting about )?(.+)$/.exec(changedBy)?.[1];
}

const KEYS = /^(?:any \d+ of \d+ keys|\d+ of \d+ keys|\d+ keys?)/;
const capital = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);

/** "2 of 3 keys, after 3 days" and a name → "2 of 3 keys can rewrite Aquarius Router, after 3 days." */
export function sentenceFor(changedBy: string, name: string, atOnce: boolean): string {
  if (changedBy === 'nobody') return `Nobody can rewrite ${name}.`;
  if (changedBy.startsWith('the network')) return `Only the network can rewrite ${name}.`;
  if (changedBy === 'unknown') return `Who can rewrite ${name} is not known.`;
  if (changedBy.startsWith('a locked account')) return `The key to ${name} is locked. Nobody can sign.`;
  if (changedBy.startsWith('an account that is not activated'))
    return `An account that is not active yet holds the key to ${name}.`;
  if (/fleet owner(:| contract$)/.test(changedBy)) return `A fleet owner can rewrite ${name}.`;

  const likely = changedBy.startsWith('likely ');
  const by = likely ? changedBy.slice('likely '.length) : changedBy;
  const keys = KEYS.exec(by)?.[0];
  const rest = keys ? by.slice(keys.length) : '';
  const who = (keys ?? by) === '1 key' ? 'one key' : (keys ?? by);
  const subject = likely ? `Likely ${who}` : capital(who);

  if (!keys) {
    // A contract signs: name it without its settings, which the facts below the sentence show.
    const holder = by.replace(/ \(.*$/, '').replace(/,.*$/, '');
    return /contract/.test(by)
      ? `${likely ? `Likely ${holder}` : capital(holder)} holds the key to ${name}.`
      : `${subject} can rewrite ${name}.`;
  }
  if (rest.startsWith(' to start')) {
    const wait = waitIn(rest);
    return `${subject} can start to rewrite ${name}${wait ? `, ${wait} ahead` : ''}.`;
  }
  if (rest.startsWith(', to finish')) return `${subject} can finish an upgrade of ${name} now.`;
  if (/^, (?:after|through) /.test(rest)) return `${subject} can rewrite ${name}${rest}.`;
  return `${subject}${rest} can rewrite ${name}${atOnce && !likely ? ', at once' : ''}.`;
}
