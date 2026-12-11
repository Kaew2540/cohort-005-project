export type LessonPanelTab = "questions" | "notes";

export type LessonPanelTabSpec = { value: LessonPanelTab; label: string };

/**
 * The tabs of the panel under a lesson, in order; the first one opens.
 * Notes belong to a person, so someone who is not signed in sees only the
 * questions.
 */
export function lessonPanelTabs({
  questionCount,
  signedIn,
}: {
  questionCount: number;
  signedIn: boolean;
}): LessonPanelTabSpec[] {
  const questions: LessonPanelTabSpec = {
    value: "questions",
    label: questionCount > 0 ? `Questions (${questionCount})` : "Questions",
  };
  if (!signedIn) return [questions];
  return [questions, { value: "notes", label: "Your notes" }];
}
