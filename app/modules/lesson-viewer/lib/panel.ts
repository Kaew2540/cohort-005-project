export type LessonPanelTab = "questions" | "notes";

export type LessonPanelTabSpec = { value: LessonPanelTab; label: string };

type ThreadEntry = { deleted: boolean; author: { isInstructor: boolean } };

/**
 * Discussion Questions are top-level comments by anyone but the Instructor.
 * A deleted one stays in the thread while it has replies, but no longer
 * counts as a question.
 */
export function countDiscussionQuestions(thread: ThreadEntry[]): number {
  return thread.filter((c) => !c.deleted && !c.author.isInstructor).length;
}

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
