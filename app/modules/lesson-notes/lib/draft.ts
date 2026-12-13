export type NoteDraft = {
  length: number;
  tooLong: boolean;
  /** The draft differs from the note last saved. */
  dirty: boolean;
  canSave: boolean;
};

export function describeDraft(
  draft: string,
  saved: string | null,
  maxLength: number
): NoteDraft {
  const length = draft.length;
  const tooLong = length > maxLength;
  const dirty = draft !== (saved ?? "");
  // The save action rejects a blank note, so the button should not offer it.
  const blank = draft.trim().length === 0;
  return { length, tooLong, dirty, canSave: dirty && !tooLong && !blank };
}
