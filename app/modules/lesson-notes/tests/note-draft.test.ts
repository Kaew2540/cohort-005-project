import { describe, expect, it } from "vitest";
import { describeNoteDraft } from "../index";

describe("describeNoteDraft", () => {
  it("counts the characters in the draft", () => {
    expect(describeNoteDraft("hello", null, 10).length).toBe(5);
  });

  it("allows saving a new note", () => {
    expect(describeNoteDraft("hello", null, 10)).toEqual({
      length: 5,
      tooLong: false,
      dirty: true,
      canSave: true,
    });
  });

  it("does not offer Save when nothing changed since the last save", () => {
    const draft = describeNoteDraft("hello", "hello", 10);
    expect(draft.dirty).toBe(false);
    expect(draft.canSave).toBe(false);
  });

  it("treats an empty box with no saved note as unchanged", () => {
    const draft = describeNoteDraft("", null, 10);
    expect(draft.dirty).toBe(false);
    expect(draft.canSave).toBe(false);
  });

  it("does not offer Save for a blank draft", () => {
    const draft = describeNoteDraft("   ", "hello", 10);
    expect(draft.dirty).toBe(true);
    expect(draft.canSave).toBe(false);
  });

  it("treats surrounding whitespace as unchanged, as the save action trims it", () => {
    const draft = describeNoteDraft("hello \n", "hello", 10);
    expect(draft.dirty).toBe(false);
    expect(draft.canSave).toBe(false);
  });

  it("does not count surrounding whitespace toward the limit", () => {
    const draft = describeNoteDraft(`  ${"a".repeat(10)}  `, null, 10);
    expect(draft.length).toBe(10);
    expect(draft.tooLong).toBe(false);
    expect(draft.canSave).toBe(true);
  });

  it("allows a draft exactly at the limit", () => {
    const draft = describeNoteDraft("a".repeat(10), null, 10);
    expect(draft.tooLong).toBe(false);
    expect(draft.canSave).toBe(true);
  });

  it("blocks a draft over the limit", () => {
    const draft = describeNoteDraft("a".repeat(11), null, 10);
    expect(draft.tooLong).toBe(true);
    expect(draft.canSave).toBe(false);
  });

  it("allows saving an edit to an existing note", () => {
    expect(describeNoteDraft("hello there", "hello", 20).canSave).toBe(true);
  });
});
