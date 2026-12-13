import { describeDraft, type NoteDraft } from "./lib/draft";

export type { NoteDraft };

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
  return describeDraft(draft, saved, maxLength);
}
