export type NoteDraft = {
  length: number;
  tooLong: boolean;
  /** The draft differs from the note last saved. */
  dirty: boolean;
  canSave: boolean;
};

/**
 * What the lesson note editor shows for the text in the box: the character
 * count, whether it is over the limit, whether it has unsaved changes, and
 * whether Save should be enabled.
 */
export function describeNoteDraft(
  draft: string,
  saved: string | null,
  maxLength: number
): NoteDraft {
  // The save action trims before it checks the limit and stores the note, so
  // judge the draft the same way or a saved note with trailing whitespace
  // would read as unsaved forever.
  const body = draft.trim();
  const length = body.length;
  const tooLong = length > maxLength;
  const dirty = body !== (saved ?? "");
  // The save action rejects a blank note, so the button should not offer it.
  const blank = length === 0;
  return { length, tooLong, dirty, canSave: dirty && !tooLong && !blank };
}
