// PROTOTYPE — throwaway. Ticket: "หน้าจอให้ผู้สอนแจ้งบทเรียนใหม่".
// Four ways for an Instructor to tell Students about new lessons, mounted on the
// existing /instructor/:courseId page and switched via ?variant= (A–D).
// State lives in memory only (per variant); nothing is sent or saved.
// Lives on the prototype/announce-lessons branch only; never merge to main.
import { createContext, useContext, useState } from "react";
import { toast } from "sonner";
import {
  Bell,
  BellRing,
  BookOpen,
  Check,
  CheckCircle2,
  Circle,
  Megaphone,
  Send,
  X,
} from "lucide-react";
import { Button } from "~/components/ui/button";
import { Card, CardContent } from "~/components/ui/card";
import { TabsContent, TabsTrigger } from "~/components/ui/tabs";
import { UserAvatar } from "~/components/user-avatar";
import {
  PrototypeSwitcher,
  usePrototypeVariant,
  type PrototypeVariant,
} from "~/components/prototype-switcher";
import { cn } from "~/lib/utils";

const VARIANTS: PrototypeVariant[] = [
  { key: "A", name: "ติ๊กเลือกในรายการบทเรียน" },
  { key: "B", name: "กล่องเตือนบนสุดของหน้า" },
  { key: "C", name: "แท็บ Announcements แยก" },
  { key: "D", name: "ติดป้าย Ready ทีละบท + เตือนในกระดิ่ง" },
];

const DAY = 24 * 60 * 60 * 1000;

// ─── Types ────────────────────────────────────────────────────────────────

export interface ProtoLesson {
  id: number;
  title: string;
  content: string | null;
  videoUrl: string | null;
}

export interface ProtoCourse {
  id: number;
  title: string;
  status: string;
  instructorName: string;
  instructorAvatarUrl: string | null;
  modules: { id: number; title: string; lessons: ProtoLesson[] }[];
}

interface Announcement {
  id: number;
  at: number;
  lessonIds: number[];
  recipients: number;
}

interface VariantState {
  announced: Record<number, number>; // lessonId → announced at (ms)
  history: Announcement[];
  selected: number[];
  selecting: boolean; // A
  bannerSnoozed: boolean; // B
  ready: Record<number, number>; // D: lessonId → marked ready at (ms)
  daysLater: number; // D: simulated time passing
}

interface Ctx {
  variant: string;
  course: ProtoCourse;
  lessons: (ProtoLesson & { moduleTitle: string })[];
  recipients: number;
  blockedReason: string | null;
  s: VariantState;
  set: (fn: (s: VariantState) => VariantState) => void;
  send: (lessonIds: number[]) => void;
}

const AnnounceCtx = createContext<Ctx | null>(null);

function useAnnounce() {
  const ctx = useContext(AnnounceCtx);
  if (!ctx) throw new Error("AnnouncePrototype missing");
  return ctx;
}

function hasBody(l: ProtoLesson) {
  return Boolean(l.content?.trim() || l.videoUrl);
}

function fmtDate(ms: number) {
  return new Date(ms).toLocaleDateString("en-US", {
    month: "short",
    day: "numeric",
  });
}

// Seed: everything except the last 3 lessons was already announced, in two
// earlier batches, so every variant opens with "3 new lessons" to deal with.
function seed(lessons: ProtoLesson[], recipients: number): VariantState {
  const now = Date.now();
  const n = lessons.length;
  const pending = Math.min(3, n);
  const older = lessons.slice(0, Math.max(0, n - pending - 2));
  const recent = lessons.slice(Math.max(0, n - pending - 2), n - pending);
  const announced: Record<number, number> = {};
  const history: Announcement[] = [];
  if (older.length) {
    const at = now - 30 * DAY;
    older.forEach((l) => (announced[l.id] = at));
    history.push({
      id: 1,
      at,
      lessonIds: older.map((l) => l.id),
      recipients: Math.max(0, recipients - 6),
    });
  }
  if (recent.length) {
    const at = now - 9 * DAY;
    recent.forEach((l) => (announced[l.id] = at));
    history.push({
      id: 2,
      at,
      lessonIds: recent.map((l) => l.id),
      recipients: Math.max(0, recipients - 2),
    });
  }
  const firstPendingWithBody = lessons
    .slice(n - pending)
    .find((l) => hasBody(l));
  return {
    announced,
    history,
    selected: [],
    selecting: false,
    bannerSnoozed: false,
    ready: firstPendingWithBody ? { [firstPendingWithBody.id]: now } : {},
    daysLater: 0,
  };
}

// ─── Provider ─────────────────────────────────────────────────────────────

export function AnnouncePrototype({
  course,
  enrollmentCount,
  children,
}: {
  course: ProtoCourse;
  enrollmentCount: number;
  children: React.ReactNode;
}) {
  const variant = usePrototypeVariant(VARIANTS);
  const lessons = course.modules.flatMap((m) =>
    m.lessons.map((l) => ({ ...l, moduleTitle: m.title }))
  );
  const [zeroStudents, setZeroStudents] = useState(false);
  const [forceDraft, setForceDraft] = useState(false);
  const recipients = zeroStudents ? 0 : enrollmentCount;
  const isPublished = !forceDraft && course.status === "published";

  const [states, setStates] = useState<Record<string, VariantState>>(() =>
    Object.fromEntries(
      VARIANTS.map((v) => [v.key, seed(lessons, enrollmentCount)])
    )
  );
  const s = states[variant];
  const set = (fn: (s: VariantState) => VariantState) =>
    setStates((all) => ({ ...all, [variant]: fn(all[variant]) }));

  const blockedReason = !isPublished
    ? "Publish the course before notifying students."
    : recipients === 0
      ? "No students are enrolled yet."
      : null;

  function send(lessonIds: number[]) {
    if (blockedReason || lessonIds.length === 0) return;
    const at = Date.now() + s.daysLater * DAY;
    set((st) => {
      const announced = { ...st.announced };
      const ready = { ...st.ready };
      lessonIds.forEach((id) => {
        announced[id] = at;
        delete ready[id];
      });
      return {
        ...st,
        announced,
        ready,
        selected: [],
        selecting: false,
        history: [
          ...st.history,
          { id: st.history.length + 1, at, lessonIds, recipients },
        ],
      };
    });
    toast.success(
      `Notified ${recipients} ${recipients === 1 ? "student" : "students"} about ${lessonIds.length} ${lessonIds.length === 1 ? "lesson" : "lessons"}.`
    );
  }

  const unannounced = lessons.filter((l) => !s.announced[l.id]);

  return (
    <AnnounceCtx.Provider
      value={{
        variant,
        course,
        lessons,
        recipients,
        blockedReason,
        s,
        set,
        send,
      }}
    >
      {children}
      {variant === "D" && <DOutboxDialog />}
      <PrototypeSwitcher variants={VARIANTS} current={variant}>
        <div className="space-y-1.5 text-[11px] text-zinc-300">
          <div>
            ยังไม่แจ้ง {unannounced.length} บท · แจ้งไปแล้ว {s.history.length}{" "}
            ครั้ง · ผู้รับ {recipients} คน
            {variant === "D" &&
              ` · Ready ${Object.keys(s.ready).length} บท · ผ่านไป ${s.daysLater} วัน`}
          </div>
          <div className="flex flex-wrap gap-1.5">
            <label className="flex items-center gap-1 rounded bg-white/10 px-1.5 py-0.5">
              <input
                type="checkbox"
                checked={zeroStudents}
                onChange={(e) => setZeroStudents(e.target.checked)}
              />
              ไม่มีนักเรียน
            </label>
            <label className="flex items-center gap-1 rounded bg-white/10 px-1.5 py-0.5">
              <input
                type="checkbox"
                checked={forceDraft}
                onChange={(e) => setForceDraft(e.target.checked)}
              />
              คอร์สเป็น Draft
            </label>
            {variant === "D" && (
              <button
                className="rounded bg-white/10 px-1.5 py-0.5 hover:bg-white/20"
                onClick={() =>
                  set((st) => ({ ...st, daysLater: st.daysLater + 1 }))
                }
              >
                +1 วัน
              </button>
            )}
            <button
              className="rounded bg-white/10 px-1.5 py-0.5 hover:bg-white/20"
              onClick={() => set(() => seed(lessons, enrollmentCount))}
            >
              Reset
            </button>
          </div>
        </div>
      </PrototypeSwitcher>
    </AnnounceCtx.Provider>
  );
}

// ─── Shared bits ──────────────────────────────────────────────────────────

/** What one Student sees in the bell: one Notification per send, however many lessons. */
function NotificationPreview({ lessonIds }: { lessonIds: number[] }) {
  const { course, lessons } = useAnnounce();
  const picked = lessons.filter((l) => lessonIds.includes(l.id));
  const n = picked.length;
  return (
    <div className="rounded-lg border bg-background p-3 shadow-sm">
      <div className="mb-2 text-[11px] font-medium uppercase tracking-wide text-muted-foreground">
        What each student sees in their bell
      </div>
      {n === 0 ? (
        <p className="text-sm text-muted-foreground">
          Pick at least one lesson.
        </p>
      ) : (
        <div className="flex gap-3">
          <div className="relative flex size-9 shrink-0">
            <UserAvatar
              name={course.instructorName}
              avatarUrl={course.instructorAvatarUrl}
              className="size-9"
            />
            <span className="absolute -right-1 -bottom-1 flex size-4 items-center justify-center rounded-full bg-violet-500 text-white ring-2 ring-background">
              <BookOpen className="size-2.5" />
            </span>
          </div>
          <div className="min-w-0 flex-1 text-sm">
            <p>
              <span className="font-semibold">{course.instructorName}</span>{" "}
              added {n === 1 ? "a new lesson" : `${n} new lessons`} to{" "}
              {course.title}
            </p>
            <p className="truncate text-muted-foreground">
              {picked.map((l) => l.title).join(" · ")}
            </p>
            <p className="mt-0.5 text-xs text-muted-foreground">Just now</p>
          </div>
          <span className="mt-1.5 size-2 shrink-0 rounded-full bg-sky-500" />
        </div>
      )}
    </div>
  );
}

function SendButton({
  lessonIds,
  className,
}: {
  lessonIds: number[];
  className?: string;
}) {
  const { recipients, blockedReason, send } = useAnnounce();
  return (
    <Button
      className={className}
      disabled={!!blockedReason || lessonIds.length === 0}
      title={blockedReason ?? undefined}
      onClick={() => send(lessonIds)}
    >
      <Send className="size-4" />
      Notify {recipients} {recipients === 1 ? "student" : "students"}
    </Button>
  );
}

function Blocked() {
  const { blockedReason } = useAnnounce();
  if (!blockedReason) return null;
  return <p className="text-xs text-amber-600">{blockedReason}</p>;
}

function TitleOnlyChip() {
  return (
    <span className="rounded bg-amber-100 px-1.5 py-0.5 text-[10px] font-medium text-amber-800 dark:bg-amber-900/40 dark:text-amber-300">
      Title only
    </span>
  );
}

function AnnouncedChip({ at }: { at: number }) {
  return (
    <span
      className="flex items-center gap-1 rounded bg-muted px-1.5 py-0.5 text-[10px] text-muted-foreground"
      title={`Students were notified on ${fmtDate(at)}`}
    >
      <Check className="size-3" />
      Announced {fmtDate(at)}
    </span>
  );
}

function toggle(list: number[], id: number) {
  return list.includes(id) ? list.filter((x) => x !== id) : [...list, id];
}

// ─── Slot: above the module list (Content tab) ────────────────────────────

export function AnnounceTopSlot() {
  const { variant } = useAnnounce();
  if (variant === "A") return <ATop />;
  if (variant === "B") return <BBanner />;
  if (variant === "D") return <DTop />;
  return null;
}

// ─── Slot: inside each lesson row ─────────────────────────────────────────

export function AnnounceLessonSlot({ lessonId }: { lessonId: number }) {
  const { variant } = useAnnounce();
  if (variant === "A") return <ALesson lessonId={lessonId} />;
  if (variant === "B") return <BLesson lessonId={lessonId} />;
  if (variant === "D") return <DLesson lessonId={lessonId} />;
  return null;
}

// ─── Slot: extra tab (C only) ─────────────────────────────────────────────

export function AnnounceTabTrigger() {
  const { variant } = useAnnounce();
  if (variant !== "C") return null;
  return (
    <TabsTrigger value="announcements">
      <Megaphone className="size-4" />
      Announcements
    </TabsTrigger>
  );
}

export function AnnounceTabContent() {
  const { variant } = useAnnounce();
  if (variant !== "C") return null;
  return (
    <TabsContent value="announcements" className="mt-6">
      <CTab />
    </TabsContent>
  );
}

// ═══ Variant A: pick in the lesson list, sticky bar at the bottom ═════════
// Button sits above the module list. Clicking it turns on checkboxes beside
// lessons not yet announced. Reminder: only a quiet count next to the button.

function ATop() {
  const { lessons, s, set } = useAnnounce();
  const pending = lessons.filter((l) => !s.announced[l.id]);
  return (
    <>
      <div className="mb-4 flex items-center justify-end gap-3">
        {!s.selecting && pending.length > 0 && (
          <span className="text-sm text-muted-foreground">
            {pending.length} {pending.length === 1 ? "lesson" : "lessons"} not
            announced yet
          </span>
        )}
        {!s.selecting && (
          <Button
            variant="outline"
            disabled={pending.length === 0}
            onClick={() =>
              set((st) => ({
                ...st,
                selecting: true,
                selected: pending.filter(hasBody).map((l) => l.id),
              }))
            }
          >
            <Bell className="size-4" />
            Notify students…
          </Button>
        )}
      </div>
      {s.selecting && <ABar />}
    </>
  );
}

function ALesson({ lessonId }: { lessonId: number }) {
  const { lessons, s, set } = useAnnounce();
  const lesson = lessons.find((l) => l.id === lessonId);
  if (!lesson) return null;
  const at = s.announced[lessonId];
  if (at) return <AnnouncedChip at={at} />;
  return (
    <span className="flex items-center gap-1.5">
      {!hasBody(lesson) && <TitleOnlyChip />}
      {s.selecting ? (
        <input
          type="checkbox"
          className="size-4 accent-primary"
          checked={s.selected.includes(lessonId)}
          onChange={() =>
            set((st) => ({ ...st, selected: toggle(st.selected, lessonId) }))
          }
        />
      ) : (
        <span className="rounded bg-violet-100 px-1.5 py-0.5 text-[10px] font-medium text-violet-800 dark:bg-violet-900/40 dark:text-violet-300">
          Not announced
        </span>
      )}
    </span>
  );
}

function ABar() {
  const { s, set } = useAnnounce();
  const [showPreview, setShowPreview] = useState(false);
  return (
    <div className="fixed bottom-32 left-1/2 z-50 w-[min(640px,90vw)] -translate-x-1/2 rounded-xl border bg-card p-3 shadow-2xl">
      {showPreview && (
        <div className="mb-3">
          <NotificationPreview lessonIds={s.selected} />
        </div>
      )}
      <div className="flex items-center gap-3">
        <div className="flex-1 text-sm">
          <span className="font-semibold">{s.selected.length} selected</span>
          <button
            className="ml-3 text-xs text-muted-foreground underline"
            onClick={() => setShowPreview((v) => !v)}
          >
            {showPreview ? "Hide preview" : "Preview"}
          </button>
          <Blocked />
        </div>
        <Button
          variant="ghost"
          onClick={() =>
            set((st) => ({ ...st, selecting: false, selected: [] }))
          }
        >
          Cancel
        </Button>
        <SendButton lessonIds={s.selected} />
      </div>
    </div>
  );
}

// ═══ Variant B: banner at the top of the Content tab ══════════════════════
// Shows whenever some lessons haven't been announced; lists them with ticks
// (title-only lessons unticked) and a live preview. "Not now" shrinks it to a
// pill for this visit. Lesson rows only carry a small bell icon once announced.

function BBanner() {
  const { lessons, s, set } = useAnnounce();
  const pending = lessons.filter((l) => !s.announced[l.id]);
  const [picked, setPicked] = useState<number[] | null>(null);
  const selected =
    picked?.filter((id) => pending.some((l) => l.id === id)) ??
    pending.filter(hasBody).map((l) => l.id);

  if (pending.length === 0) return null;

  if (s.bannerSnoozed) {
    return (
      <div className="mb-4">
        <button
          className="inline-flex items-center gap-2 rounded-full bg-violet-100 px-3 py-1 text-sm text-violet-800 hover:bg-violet-200 dark:bg-violet-900/40 dark:text-violet-200"
          onClick={() => set((st) => ({ ...st, bannerSnoozed: false }))}
        >
          <BellRing className="size-4" />
          {pending.length} new {pending.length === 1 ? "lesson" : "lessons"} not
          announced
        </button>
      </div>
    );
  }

  return (
    <Card className="mb-6 border-violet-300 bg-violet-50/60 dark:border-violet-800 dark:bg-violet-950/30">
      <CardContent className="grid gap-6 py-5 md:grid-cols-[1fr_340px]">
        <div>
          <div className="mb-1 flex items-center gap-2 font-semibold">
            <BellRing className="size-5 text-violet-600" />
            {pending.length}{" "}
            {pending.length === 1 ? "lesson hasn't" : "lessons haven't"} been
            announced to your students
          </div>
          <p className="mb-3 text-sm text-muted-foreground">
            Tick the ones that are ready. Students get one notification for all
            of them.
          </p>
          <ul className="space-y-1.5">
            {pending.map((l) => (
              <li key={l.id}>
                <label className="flex items-center gap-2 text-sm">
                  <input
                    type="checkbox"
                    className="size-4 accent-primary"
                    checked={selected.includes(l.id)}
                    onChange={() => setPicked(toggle(selected, l.id))}
                  />
                  <span>{l.title}</span>
                  <span className="text-xs text-muted-foreground">
                    · {l.moduleTitle}
                  </span>
                  {!hasBody(l) && <TitleOnlyChip />}
                </label>
              </li>
            ))}
          </ul>
          <div className="mt-4 flex items-center gap-2">
            <SendButton lessonIds={selected} />
            <Button
              variant="ghost"
              onClick={() => set((st) => ({ ...st, bannerSnoozed: true }))}
            >
              Not now
            </Button>
          </div>
          <div className="mt-2">
            <Blocked />
          </div>
        </div>
        <NotificationPreview lessonIds={selected} />
      </CardContent>
    </Card>
  );
}

function BLesson({ lessonId }: { lessonId: number }) {
  const { s } = useAnnounce();
  const at = s.announced[lessonId];
  if (!at) return null;
  return (
    <span title={`Announced ${fmtDate(at)}`}>
      <Bell className="size-3.5 text-muted-foreground" />
    </span>
  );
}

// ═══ Variant C: separate Announcements tab ════════════════════════════════
// Content tab is untouched. A new tab holds the whole course tree with ticks
// (announced lessons greyed out with their date), a preview, and a history of
// past announcements. No reminder anywhere: the accepted drawback.

function CTab() {
  const { course, s, set } = useAnnounce();
  return (
    <div className="grid gap-6 lg:grid-cols-[1fr_360px]">
      <Card>
        <CardContent className="py-5">
          <h3 className="mb-1 font-semibold">New announcement</h3>
          <p className="mb-4 text-sm text-muted-foreground">
            Pick the lessons to tell your students about. Each lesson can only
            be announced once.
          </p>
          <div className="space-y-4">
            {course.modules.map((m) => (
              <div key={m.id}>
                <div className="mb-1 text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                  {m.title}
                </div>
                <ul className="space-y-1">
                  {m.lessons.map((l) => {
                    const at = s.announced[l.id];
                    return (
                      <li key={l.id}>
                        <label
                          className={cn(
                            "flex items-center gap-2 rounded px-2 py-1 text-sm",
                            at ? "text-muted-foreground" : "hover:bg-muted"
                          )}
                        >
                          <input
                            type="checkbox"
                            className="size-4 accent-primary"
                            disabled={!!at}
                            checked={!!at || s.selected.includes(l.id)}
                            onChange={() =>
                              set((st) => ({
                                ...st,
                                selected: toggle(st.selected, l.id),
                              }))
                            }
                          />
                          <span className="flex-1">{l.title}</span>
                          {!at && !hasBody(l) && <TitleOnlyChip />}
                          {at && <AnnouncedChip at={at} />}
                        </label>
                      </li>
                    );
                  })}
                </ul>
              </div>
            ))}
          </div>
        </CardContent>
      </Card>
      <div className="space-y-4">
        <NotificationPreview lessonIds={s.selected} />
        <SendButton lessonIds={s.selected} className="w-full" />
        <Blocked />
        <CHistory />
      </div>
    </div>
  );
}

function CHistory() {
  const { s, lessons } = useAnnounce();
  return (
    <Card>
      <CardContent className="py-4">
        <h3 className="mb-3 text-sm font-semibold">Past announcements</h3>
        {s.history.length === 0 ? (
          <p className="text-sm text-muted-foreground">None yet.</p>
        ) : (
          <ul className="space-y-3">
            {[...s.history].reverse().map((h) => (
              <li key={h.id} className="text-sm">
                <div className="flex justify-between text-xs text-muted-foreground">
                  <span>{fmtDate(h.at)}</span>
                  <span>{h.recipients} students</span>
                </div>
                <div className="line-clamp-2">
                  {h.lessonIds
                    .map((id) => lessons.find((l) => l.id === id)?.title)
                    .filter(Boolean)
                    .join(" · ")}
                </div>
              </li>
            ))}
          </ul>
        )}
      </CardContent>
    </Card>
  );
}

// ═══ Variant D: mark each lesson Ready, send the outbox ═══════════════════
// Every lesson row carries a status: Draft → Ready → Announced. Ready lessons
// gather in an outbox button at the top. If a lesson sits Ready for a day
// without being sent, Cadence puts a Notification in the Instructor's own bell.

function DTop() {
  const { lessons, s, set } = useAnnounce();
  const readyIds = Object.keys(s.ready).map(Number);
  const now = Date.now() + s.daysLater * DAY;
  const stale = readyIds.filter((id) => now - s.ready[id] >= DAY);
  return (
    <div className="mb-4 space-y-3">
      <div className="flex items-center justify-between gap-3 rounded-lg border bg-muted/40 px-4 py-2.5">
        <p className="text-sm text-muted-foreground">
          Mark a lesson <b className="text-foreground">Ready</b> when it's
          finished. Ready lessons wait here until you notify students.
        </p>
        <Button
          disabled={readyIds.length === 0}
          onClick={() => set((st) => ({ ...st, selecting: true }))}
        >
          <Send className="size-4" />
          {readyIds.length === 0
            ? "Nothing ready"
            : `Announce ${readyIds.length} ready ${readyIds.length === 1 ? "lesson" : "lessons"}`}
        </Button>
      </div>
      {stale.length > 0 && (
        <div>
          <div className="mb-1 text-[11px] font-medium uppercase tracking-wide text-muted-foreground">
            Meanwhile, in your own bell
          </div>
          <div className="flex gap-3 rounded-lg border bg-background p-3 text-sm shadow-sm">
            <span className="flex size-9 shrink-0 items-center justify-center rounded-full bg-primary text-xs font-bold text-primary-foreground">
              C
            </span>
            <div className="flex-1">
              <p>
                {stale.length}{" "}
                {stale.length === 1 ? "lesson is" : "lessons are"} ready but
                your students haven't been told yet
              </p>
              <p className="truncate text-muted-foreground">
                {stale
                  .map((id) => lessons.find((l) => l.id === id)?.title)
                  .join(" · ")}
              </p>
            </div>
            <span className="mt-1.5 size-2 shrink-0 rounded-full bg-sky-500" />
          </div>
        </div>
      )}
    </div>
  );
}

function DLesson({ lessonId }: { lessonId: number }) {
  const { lessons, s, set } = useAnnounce();
  const lesson = lessons.find((l) => l.id === lessonId);
  if (!lesson) return null;
  const at = s.announced[lessonId];
  if (at) return <AnnouncedChip at={at} />;
  const isReady = lessonId in s.ready;
  if (isReady) {
    return (
      <button
        className="flex items-center gap-1 rounded bg-emerald-100 px-1.5 py-0.5 text-[10px] font-medium text-emerald-800 hover:bg-emerald-200 dark:bg-emerald-900/40 dark:text-emerald-300"
        title="Click to take it back to Draft"
        onClick={() =>
          set((st) => {
            const ready = { ...st.ready };
            delete ready[lessonId];
            return { ...st, ready };
          })
        }
      >
        <CheckCircle2 className="size-3" />
        Ready
      </button>
    );
  }
  return (
    <span className="flex items-center gap-1.5">
      {!hasBody(lesson) && <TitleOnlyChip />}
      <button
        className="flex items-center gap-1 rounded border border-dashed px-1.5 py-0.5 text-[10px] text-muted-foreground hover:border-emerald-500 hover:text-emerald-700"
        onClick={() =>
          set((st) => ({
            ...st,
            ready: { ...st.ready, [lessonId]: Date.now() + st.daysLater * DAY },
          }))
        }
      >
        <Circle className="size-3" />
        Mark ready
      </button>
    </span>
  );
}

function DOutboxDialog() {
  const { s, set } = useAnnounce();
  if (!s.selecting) return null;
  const readyIds = Object.keys(s.ready).map(Number);
  const close = () => set((st) => ({ ...st, selecting: false }));
  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/40"
      onClick={close}
    >
      <div
        className="w-[min(480px,92vw)] rounded-xl bg-card p-5 shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="mb-3 flex items-center justify-between">
          <h3 className="font-semibold">Notify students</h3>
          <button onClick={close} className="text-muted-foreground">
            <X className="size-4" />
          </button>
        </div>
        <NotificationPreview lessonIds={readyIds} />
        <div className="mt-4 flex items-center justify-end gap-2">
          <Blocked />
          <Button variant="ghost" onClick={close}>
            Cancel
          </Button>
          <SendButton lessonIds={readyIds} />
        </div>
      </div>
    </div>
  );
}
