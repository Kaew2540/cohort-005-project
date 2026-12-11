import { MAX_NOTE_LENGTH } from "~/lib/notes";

export type SavedNote = { body: string; updatedAt: string } | null;

export type NoteEditorInput = {
  saved: SavedNote;
  draft: string;
  isSaving: boolean;
  error?: string;
};

export type NoteEditorStatus =
  | { kind: "saving" }
  | { kind: "error"; message: string }
  | { kind: "too-long" }
  | { kind: "unsaved" }
  | { kind: "saved"; updatedAt: string }
  | { kind: "empty" };

export type NoteEditorState = {
  status: NoteEditorStatus;
  canSave: boolean;
  length: number;
  maxLength: number;
};

export function describeNoteEditor(input: NoteEditorInput): NoteEditorState {
  const length = input.draft.length;
  const tooLong = length > MAX_NOTE_LENGTH;
  const blank = input.draft.trim().length === 0;
  const changed = input.draft !== (input.saved?.body ?? "");

  return {
    status: statusOf(input, { tooLong, changed }),
    canSave: !input.isSaving && changed && !blank && !tooLong,
    length,
    maxLength: MAX_NOTE_LENGTH,
  };
}

function statusOf(
  { saved, isSaving, error }: NoteEditorInput,
  { tooLong, changed }: { tooLong: boolean; changed: boolean }
): NoteEditorStatus {
  if (isSaving) return { kind: "saving" };
  if (tooLong) return { kind: "too-long" };
  // A failed save leaves the draft different from the saved note. If the
  // learner edits back to what is saved, the error no longer describes it.
  if (error && changed) return { kind: "error", message: error };
  if (changed) return { kind: "unsaved" };
  if (saved) return { kind: "saved", updatedAt: saved.updatedAt };
  return { kind: "empty" };
}
