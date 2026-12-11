import { useFetcher } from "react-router";
import { Button } from "~/components/ui/button";
import { Textarea } from "~/components/ui/textarea";
import { formatRelativeTime } from "~/lib/utils";
import type { FullLessonData } from "./types";

export function LessonNote({ note }: { note: FullLessonData["note"] }) {
  const fetcher = useFetcher<{ ok: boolean; error?: string }>();
  const isSaving = fetcher.state !== "idle";
  const error = fetcher.data?.error;

  return (
    <fetcher.Form method="post" className="space-y-2">
      <input type="hidden" name="intent" value="save-note" />
      <Textarea
        name="body"
        rows={6}
        defaultValue={note?.body ?? ""}
        placeholder="Write down what you want to remember from this lesson."
        aria-label="Your notes"
        className="resize-y"
      />
      <div className="flex items-center gap-3">
        <Button type="submit" size="sm" disabled={isSaving}>
          {isSaving ? "Saving..." : "Save note"}
        </Button>
        {error && <span className="text-sm text-destructive">{error}</span>}
        {!error && note && (
          <span
            suppressHydrationWarning
            className="ml-auto text-xs text-muted-foreground"
          >
            Last edited {formatRelativeTime(note.updatedAt)}
          </span>
        )}
      </div>
      <p className="text-xs text-muted-foreground">
        Only you can read your notes.
      </p>
    </fetcher.Form>
  );
}
