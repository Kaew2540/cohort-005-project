import { useState } from "react";
import { useFetcher } from "react-router";
import { Lock, NotebookPen } from "lucide-react";
import { Button } from "~/components/ui/button";
import { Card } from "~/components/ui/card";
import { Textarea } from "~/components/ui/textarea";
import { cn, formatRelativeTime } from "~/lib/utils";
import {
  noteEditorState,
  type NoteEditorState,
  type NoteEditorStatus,
  type SavedNote,
} from "~/modules/lesson-note";

/**
 * The learner's private note for a lesson. Give it a `key` per lesson: the
 * draft is seeded from `note` once, on mount.
 */
export function LessonNote({ note }: { note: SavedNote }) {
  const fetcher = useFetcher<{ ok: boolean; error?: string }>();
  const [draft, setDraft] = useState(note?.body ?? "");
  const { status, canSave, length, maxLength } = noteEditorState({
    saved: note,
    draft,
    isSaving: fetcher.state !== "idle",
    error: fetcher.data?.error,
  });
  const overLimit = length > maxLength;

  return (
    <Card className="mb-8 gap-0 overflow-hidden py-0">
      <div className="flex flex-wrap items-center justify-between gap-2 px-6 pt-5 pb-4">
        <div className="flex items-center gap-2">
          <NotebookPen className="size-5 text-primary" />
          <h2 className="text-xl font-semibold">Your notes</h2>
        </div>
        <span className="flex items-center gap-1.5 text-xs text-muted-foreground">
          <Lock className="size-3" />
          Only you can see these
        </span>
      </div>

      <fetcher.Form method="post">
        <input type="hidden" name="intent" value="save-note" />
        <label htmlFor="lesson-note-body" className="sr-only">
          Your notes
        </label>
        <Textarea
          id="lesson-note-body"
          name="body"
          value={draft}
          onChange={(event) => setDraft(event.target.value)}
          placeholder="Jot down what you want to remember from this lesson…"
          aria-invalid={status.kind === "error" || overLimit}
          className="min-h-36 resize-y rounded-none border-x-0 bg-muted/20 px-6 py-4 shadow-none focus-visible:ring-0"
        />
        <NoteFooter
          status={status}
          canSave={canSave}
          length={length}
          maxLength={maxLength}
        />
      </fetcher.Form>
    </Card>
  );
}

function NoteFooter({ status, canSave, length, maxLength }: NoteEditorState) {
  const overLimit = length > maxLength;
  return (
    <div className="flex flex-wrap items-center justify-between gap-3 border-t bg-muted/40 px-6 py-3">
      <NoteStatus status={status} />
      <div className="flex items-center gap-3">
        <span
          className={cn(
            "text-xs tabular-nums text-muted-foreground",
            overLimit && "font-medium text-red-600"
          )}
        >
          {length.toLocaleString("en")} / {maxLength.toLocaleString("en")}
        </span>
        <Button type="submit" size="sm" disabled={!canSave}>
          {status.kind === "saving" ? "Saving…" : "Save note"}
        </Button>
      </div>
    </div>
  );
}

function NoteStatus({ status }: { status: NoteEditorStatus }) {
  switch (status.kind) {
    case "saving":
      return <span className="text-xs text-muted-foreground">Saving…</span>;
    case "error":
      return (
        <span role="alert" className="text-xs text-red-600">
          {status.message}
        </span>
      );
    case "too-long":
      return (
        <span role="alert" className="text-xs text-red-600">
          Too long to save. Shorten your note.
        </span>
      );
    case "unsaved":
      return (
        <span className="text-xs text-amber-600 dark:text-amber-500">
          Unsaved changes
        </span>
      );
    case "saved":
      return (
        <span
          suppressHydrationWarning
          className="text-xs text-muted-foreground"
        >
          Saved · last edited {formatRelativeTime(status.updatedAt)}
        </span>
      );
    case "empty":
      return (
        <span className="text-xs text-muted-foreground">
          Notes are saved to this lesson.
        </span>
      );
  }
}
