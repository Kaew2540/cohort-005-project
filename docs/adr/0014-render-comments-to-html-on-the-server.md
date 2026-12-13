# Render comments to HTML on the server

A comment's body is Markdown written by a Student, so it is untrusted input, and the renderer that sanitises it, `renderComment` (`app/lib/comment-markdown.server.ts`), is server-only. So the loader renders each body and sends the browser a `RenderedComment` that carries `bodyHtml` beside the raw `body`. The browser injects `bodyHtml` and uses `body` only to fill the edit box.

## Considered Options

- **Render on the client.** Rejected: the sanitising renderer is server-only, and a second rendering path could skip its escaping.

## Consequences

Every loader that returns comments must call `renderComment` on each body. Changing the renderer changes every comment on the next page load.

_Moved here from a comment on `RenderedComment` (`app/modules/lesson/thread.ts`)._
