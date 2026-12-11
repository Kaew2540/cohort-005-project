import { describe, expect, it } from "vitest";
import { noteEditorState } from "../index";
import { MAX_NOTE_LENGTH } from "~/lib/notes";

const saved = {
  body: "Generics keep types",
  updatedAt: "2026-12-01T10:00:00Z",
};

describe("noteEditorState", () => {
  it("is empty with nothing saved and nothing typed", () => {
    const state = noteEditorState({ saved: null, draft: "", isSaving: false });
    expect(state.status).toEqual({ kind: "empty" });
    expect(state.canSave).toBe(false);
  });

  it("shows when the saved note was last edited while the draft matches it", () => {
    const state = noteEditorState({
      saved,
      draft: saved.body,
      isSaving: false,
    });
    expect(state.status).toEqual({ kind: "saved", updatedAt: saved.updatedAt });
    expect(state.canSave).toBe(false);
  });

  it("flags unsaved changes and allows saving them", () => {
    const state = noteEditorState({
      saved,
      draft: "New text",
      isSaving: false,
    });
    expect(state.status).toEqual({ kind: "unsaved" });
    expect(state.canSave).toBe(true);
  });

  it("treats a first draft on an unsaved note as unsaved", () => {
    const state = noteEditorState({ saved: null, draft: "x", isSaving: false });
    expect(state.status).toEqual({ kind: "unsaved" });
    expect(state.canSave).toBe(true);
  });

  it("does not allow saving a blank draft", () => {
    const state = noteEditorState({ saved, draft: "   ", isSaving: false });
    expect(state.status).toEqual({ kind: "unsaved" });
    expect(state.canSave).toBe(false);
  });

  it("reports saving and blocks a second submit", () => {
    const state = noteEditorState({ saved, draft: "New text", isSaving: true });
    expect(state.status).toEqual({ kind: "saving" });
    expect(state.canSave).toBe(false);
  });

  it("shows the server's error for the draft that failed", () => {
    const state = noteEditorState({
      saved,
      draft: "New text",
      isSaving: false,
      error: "Nope",
    });
    expect(state.status).toEqual({ kind: "error", message: "Nope" });
    expect(state.canSave).toBe(true);
  });

  it("drops the error once the draft matches the saved note again", () => {
    const state = noteEditorState({
      saved,
      draft: saved.body,
      isSaving: false,
      error: "Nope",
    });
    expect(state.status).toEqual({ kind: "saved", updatedAt: saved.updatedAt });
  });

  it("counts characters against the limit", () => {
    const state = noteEditorState({
      saved: null,
      draft: "abc",
      isSaving: false,
    });
    expect(state.length).toBe(3);
    expect(state.maxLength).toBe(MAX_NOTE_LENGTH);
  });

  it("allows a draft exactly at the limit", () => {
    const draft = "a".repeat(MAX_NOTE_LENGTH);
    const state = noteEditorState({ saved: null, draft, isSaving: false });
    expect(state.status).toEqual({ kind: "unsaved" });
    expect(state.canSave).toBe(true);
  });

  it("blocks a draft over the limit before it reaches the server", () => {
    const draft = "a".repeat(MAX_NOTE_LENGTH + 1);
    const state = noteEditorState({ saved: null, draft, isSaving: false });
    expect(state.status).toEqual({ kind: "too-long" });
    expect(state.canSave).toBe(false);
  });
});
