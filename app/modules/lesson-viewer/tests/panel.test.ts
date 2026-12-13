import { describe, expect, it } from "vitest";
import { countDiscussionQuestions, lessonPanelTabs } from "../panel";

describe("lessonPanelTabs", () => {
  it("gives a signed-in Person questions first, then their notes", () => {
    expect(lessonPanelTabs({ questionCount: 0, signedIn: true })).toEqual([
      { value: "questions", label: "Questions" },
      { value: "notes", label: "Your notes" },
    ]);
  });

  it("counts the questions in the tab label once there are any", () => {
    const [questions] = lessonPanelTabs({ questionCount: 3, signedIn: true });
    expect(questions.label).toBe("Questions (3)");
  });

  it("counts a single question too", () => {
    const [questions] = lessonPanelTabs({ questionCount: 1, signedIn: false });
    expect(questions.label).toBe("Questions (1)");
  });

  it("leaves out the notes tab for someone who is not signed in", () => {
    expect(lessonPanelTabs({ questionCount: 2, signedIn: false })).toEqual([
      { value: "questions", label: "Questions (2)" },
    ]);
  });
});

describe("countDiscussionQuestions", () => {
  const entry = (deleted: boolean, isInstructor: boolean) => ({
    deleted,
    author: { isInstructor },
  });

  it("counts top-level comments by Students", () => {
    expect(
      countDiscussionQuestions([entry(false, false), entry(false, false)])
    ).toBe(2);
  });

  it("leaves out the Instructor's own comments", () => {
    expect(
      countDiscussionQuestions([entry(false, false), entry(false, true)])
    ).toBe(1);
  });

  it("leaves out deleted questions kept for their replies", () => {
    expect(
      countDiscussionQuestions([entry(false, false), entry(true, false)])
    ).toBe(1);
  });
});
