/** One step of a spoken prompt: speech, a tone that marks a missing word, or a pause. */
export type SpeakPart =
  { text: string; voice?: 'A' | 'B' | 'narrator' } | { beep: true } | { pauseMs: number };
