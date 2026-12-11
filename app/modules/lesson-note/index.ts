import {
  describeNoteEditor,
  type NoteEditorInput,
  type NoteEditorState,
} from "./lib/editor-status";

export type {
  NoteEditorState,
  NoteEditorStatus,
  SavedNote,
} from "./lib/editor-status";

/**
 * What the lesson note editor should show for a draft: its status line,
 * whether Save is available, and the character count.
 */
export function noteEditorState(input: NoteEditorInput): NoteEditorState {
  return describeNoteEditor(input);
}
