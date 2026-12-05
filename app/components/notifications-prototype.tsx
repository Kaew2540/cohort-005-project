// PROTOTYPE — throwaway. Answers "หน้าตา Notifications ในแอป" (Kaew2540/cohort-005-project#27):
// where Notifications live, how unread looks, what a click does, when one counts as read,
// and how fast a new one should appear without a refresh.
// Four variants on the real app shell, switchable via ?variant=A|B|C|D.
// Mock data only, in memory, keyed by user. Lives on prototype/notifications-ui; never merge to main.
import { useEffect, useRef, useState } from "react";
import { Outlet, useLocation, useNavigate } from "react-router";
import { toast } from "sonner";
import {
  Bell,
  BellRing,
  CheckCheck,
  CircleCheck,
  Clock,
  Inbox,
  MessageSquare,
  Receipt,
  Smartphone,
  Sparkles,
  UsersRound,
  X,
} from "lucide-react";
import { cn } from "~/lib/utils";
import { UserRole } from "~/db/schema";
import { Sidebar } from "~/components/sidebar";
import { UserAvatar } from "~/components/user-avatar";
import {
  PrototypeSwitcher,
  usePrototypeVariant,
  type PrototypeVariant,
} from "~/components/prototype-switcher";

// ─── Variants ────────────────────────────────────────────────────────────────

const VARIANTS: (PrototypeVariant & { readRule: string })[] = [
  {
    key: "A",
    name: "กระดิ่งบน sidebar + กล่องเล็ก",
    readRule: "อ่านแล้วเมื่อกดอันนั้น (หรือกด Mark all as read)",
  },
  {
    key: "B",
    name: "เมนู Notifications เปิดเป็นหน้าเต็ม",
    readRule: "อ่านแล้วทั้งหมดทันทีที่เปิดหน้า (ป้าย New ยังอยู่จนออกจากหน้า)",
  },
  {
    key: "C",
    name: "แผงขวา แยก 'รอคุณอยู่' กับ 'อัปเดต'",
    readRule:
      "'รอคุณอยู่' อ่านแล้วเมื่อกดเข้าไปดู · 'อัปเดต' อ่านแล้วเมื่อปิดแผง",
  },
  {
    key: "D",
    name: "ไม่มีกล่องรวม: ตัวเลขติดที่เมนูเดิม",
    readRule: "อ่านแล้วเมื่อเข้าไปที่หน้านั้น ไม่ว่าจะกดจาก Notification หรือไม่",
  },
];

// ─── Data ────────────────────────────────────────────────────────────────────

type Kind = "waiting" | "arrived" | "new" | "reminder"; // patterns A, B, C, D on the map
type Icon = "question" | "reply" | "refund" | "seat" | "lessons" | "reminder";

interface Notif {
  id: string;
  kind: Kind;
  icon: Icon;
  title: string;
  detail?: string;
  link: string;
  /** Where the thing lives in the existing app — used by variant D for badges. */
  place: string;
  createdAt: number;
  read: boolean;
  push: boolean;
  /** The person behind it, when there is one; system Notifications from Cadence have none. */
  actor?: string;
}

interface ShellUser {
  id: number;
  name: string;
  role: UserRole;
  avatarUrl: string | null;
}

interface ShellCourse {
  title: string;
  slug: string;
}

interface RecentCourse {
  courseId: number;
  title: string;
  slug: string;
  coverImageUrl: string | null;
  completedLessons: number;
  totalLessons: number;
  progress: number;
}

const MIN = 60_000;
let seq = 0;
const nid = () => `n${++seq}`;

function buildMock(
  user: ShellUser,
  isTeamAdmin: boolean,
  names: string[],
  courses: ShellCourse[],
  teacher = "Sarah Chen"
): Notif[] {
  const now = Date.now();
  const c = (i: number) => courses[i % Math.max(courses.length, 1)] ?? { title: "React Fundamentals", slug: "react-fundamentals" };
  const p = (i: number) => names[i % Math.max(names.length, 1)] ?? "Alex Kim";
  const out: Omit<Notif, "id">[] = [];

  if (user.role === UserRole.Student) {
    out.push(
      {
        kind: "arrived", icon: "reply", push: true, read: false,
        title: `${teacher} answered your question in ${c(0).title}`,
        detail: `"Good question — useEffect runs after paint, so…"`,
        link: `/courses/${c(0).slug}`, place: `/courses/${c(0).slug}`,
        createdAt: now - 4 * MIN,
      },
      {
        kind: "new", icon: "lessons", push: false, read: false,
        title: `${teacher} added 3 new lessons to ${c(1).title}`,
        detail: "Custom hooks · Context in depth · Testing hooks",
        link: `/courses/${c(1).slug}`, place: `/courses/${c(1).slug}`,
        createdAt: now - 2 * 60 * MIN,
      },
      {
        kind: "arrived", icon: "reply", push: false, read: false,
        title: `${p(0)} replied to your question in ${c(0).title}`,
        detail: `"I had the same problem, try…"`,
        link: `/courses/${c(0).slug}`, place: `/courses/${c(0).slug}`,
        createdAt: now - 5 * 60 * MIN,
      },
      {
        kind: "reminder", icon: "reminder", push: true, read: true,
        title: `Pick up where you left off: ${c(1).title} and ${c(2).title}`,
        detail: "It's been a week since your last lesson.",
        link: "/dashboard", place: "/dashboard",
        createdAt: now - 26 * 60 * MIN,
      },
      {
        kind: "reminder", icon: "reminder", push: false, read: true,
        title: `You haven't started ${c(3).title} yet`,
        detail: "Lesson 1 takes about 8 minutes.",
        link: `/courses/${c(3).slug}`, place: "/dashboard",
        createdAt: now - 3 * 24 * 60 * MIN,
      },
      {
        kind: "arrived", icon: "refund", push: true, read: true,
        title: `Your refund request for ${c(2).title} was declined`,
        detail: "You keep your access to the course.",
        link: `/courses/${c(2).slug}`, place: "/dashboard",
        createdAt: now - 6 * 24 * 60 * MIN,
      }
    );
  }

  if (user.role === UserRole.Instructor) {
    out.push(
      {
        kind: "waiting", icon: "question", push: true, read: false,
        title: `${p(0)} asked a question in ${c(0).title}`,
        detail: `Lesson "useEffect deep dive": "Why does my effect run twice?"`,
        link: "/instructor/questions", place: "/instructor/questions",
        createdAt: now - 2 * MIN,
      },
      {
        kind: "waiting", icon: "question", push: true, read: false,
        title: `${p(1)} replied under an answered question in ${c(0).title}`,
        detail: `"Thanks! One more thing though…"`,
        link: "/instructor/questions", place: "/instructor/questions",
        createdAt: now - 40 * MIN,
      },
      {
        kind: "waiting", icon: "question", push: true, read: false,
        title: `${p(2)} asked a question in ${c(1).title}`,
        detail: `Lesson "Routing basics": "Is loader data cached?"`,
        link: "/instructor/questions", place: "/instructor/questions",
        createdAt: now - 3 * 60 * MIN,
      },
      {
        kind: "arrived", icon: "reply", push: false, read: true,
        title: `${p(3)} replied to your comment in ${c(0).title}`,
        detail: `"Makes sense now"`,
        link: `/courses/${c(0).slug}`, place: `/courses/${c(0).slug}`,
        createdAt: now - 22 * 60 * MIN,
      },
      {
        kind: "waiting", icon: "question", push: true, read: true,
        title: `${p(4)} asked a question in ${c(1).title}`,
        link: "/instructor/questions", place: "/instructor/questions",
        createdAt: now - 2 * 24 * 60 * MIN,
      }
    );
  }

  if (user.role === UserRole.Admin) {
    out.push(
      {
        kind: "waiting", icon: "refund", push: true, read: false,
        title: `New refund request from ${p(0)}`,
        detail: `${c(0).title} · Individual Purchase · $49.00`,
        link: "/admin/refunds", place: "/admin/refunds",
        createdAt: now - 12 * MIN,
      },
      {
        kind: "waiting", icon: "refund", push: true, read: false,
        title: `New refund request from ${p(1)}`,
        detail: `${c(1).title} · Team Licence (10 seats) · $390.00`,
        link: "/admin/refunds", place: "/admin/refunds",
        createdAt: now - 3 * 60 * MIN,
      },
      {
        kind: "waiting", icon: "refund", push: true, read: true,
        title: `New refund request from ${p(2)}`,
        detail: `${c(2).title} · Individual Purchase · $29.00`,
        link: "/admin/refunds", place: "/admin/refunds",
        createdAt: now - 2 * 24 * 60 * MIN,
      }
    );
  }

  if (isTeamAdmin) {
    out.push(
      {
        kind: "arrived", icon: "seat", push: true, read: false,
        title: `${p(5)} claimed the last seat on ${c(1).title}`,
        detail: "0 of 5 seats left",
        link: "/team", place: "/team",
        createdAt: now - 25 * MIN,
      },
      {
        kind: "arrived", icon: "seat", push: false, read: false,
        title: `${p(6)} claimed a seat on ${c(0).title}`,
        detail: "3 of 10 seats left",
        link: "/team", place: "/team",
        createdAt: now - 4 * 60 * MIN,
      },
      {
        kind: "arrived", icon: "refund", push: true, read: true,
        title: `Your refund request for the ${c(2).title} Team Licence was approved`,
        detail: "Unclaimed seats can no longer be claimed.",
        link: "/team", place: "/team",
        createdAt: now - 4 * 24 * 60 * MIN,
      }
    );
  }

  return out
    .sort((a, b) => b.createdAt - a.createdAt)
    .map((n) => ({ ...n, id: nid(), actor: actorOf(n.title, [teacher, ...names]) }));
}

function actorOf(title: string, people: string[]) {
  return people.find((p) => title.startsWith(p + " "));
}

function simulated(
  user: ShellUser,
  isTeamAdmin: boolean,
  names: string[],
  courses: ShellCourse[],
  teacher = "Sarah Chen"
): Omit<Notif, "id" | "createdAt" | "read"> {
  const who = names[Math.floor(Math.random() * Math.max(names.length, 1))] ?? "Alex Kim";
  const course = courses[Math.floor(Math.random() * Math.max(courses.length, 1))] ?? { title: "React Fundamentals", slug: "react-fundamentals" };
  if (user.role === UserRole.Instructor)
    return {
      kind: "waiting", icon: "question", push: true,
      title: `${who} asked a question in ${course.title}`,
      detail: `"Could you explain this part again?"`,
      link: "/instructor/questions", place: "/instructor/questions",
    };
  if (user.role === UserRole.Admin)
    return {
      kind: "waiting", icon: "refund", push: true,
      title: `New refund request from ${who}`,
      detail: `${course.title} · Individual Purchase · $49.00`,
      link: "/admin/refunds", place: "/admin/refunds",
    };
  if (isTeamAdmin && Math.random() < 0.5)
    return {
      kind: "arrived", icon: "seat", push: false,
      title: `${who} claimed a seat on ${course.title}`,
      detail: "2 of 10 seats left",
      link: "/team", place: "/team",
    };
  return {
    kind: "arrived", icon: "reply", push: true,
    title: `${teacher} answered your question in ${course.title}`,
    detail: `"Yes — that's exactly right."`,
    link: `/courses/${course.slug}`, place: `/courses/${course.slug}`,
  };
}

// ─── Helpers ─────────────────────────────────────────────────────────────────

function ago(ts: number) {
  const m = Math.round((Date.now() - ts) / MIN);
  if (m < 1) return "just now";
  if (m < 60) return `${m}m ago`;
  const h = Math.round(m / 60);
  if (h < 24) return `${h}h ago`;
  const d = Math.round(h / 24);
  return d === 1 ? "Yesterday" : `${d}d ago`;
}

function KindIcon({ icon, className }: { icon: Icon; className?: string }) {
  const cls = cn("size-4", className);
  switch (icon) {
    case "question": return <MessageSquare className={cls} />;
    case "reply": return <CircleCheck className={cls} />;
    case "refund": return <Receipt className={cls} />;
    case "seat": return <UsersRound className={cls} />;
    case "lessons": return <Sparkles className={cls} />;
    case "reminder": return <Clock className={cls} />;
  }
}

function PushTag({ n }: { n: Notif }) {
  if (!n.push) return null;
  return (
    <span
      title="PROTOTYPE: อันนี้เด้งเข้ามือถือด้วย"
      className="inline-flex items-center gap-0.5 rounded border border-dashed border-fuchsia-400 px-1 text-[10px] text-fuchsia-600 dark:text-fuchsia-300"
    >
      <Smartphone className="size-3" /> push
    </span>
  );
}

function EmptyState({ compact }: { compact?: boolean }) {
  return (
    <div className={cn("flex flex-col items-center text-center text-muted-foreground", compact ? "py-8" : "py-24")}>
      <Inbox className={compact ? "size-8" : "size-12"} />
      <div className="mt-3 text-sm font-medium">You're all caught up</div>
      <div className="text-xs">New Notifications will show up here.</div>
    </div>
  );
}

// ─── Shell ───────────────────────────────────────────────────────────────────

type ArrivalMode = "instant" | "minute" | "nav";

export function NotificationsPrototypeShell({
  currentUser,
  recentCourses,
  isTeamAdmin,
  users,
  courses,
}: {
  currentUser: ShellUser | null;
  recentCourses: RecentCourse[];
  isTeamAdmin: boolean;
  users: { id: number; name: string; role: string; avatarUrl: string | null }[];
  courses: ShellCourse[];
}) {
  const variant = usePrototypeVariant(VARIANTS);
  const location = useLocation();
  const navigate = useNavigate();
  const [mounted, setMounted] = useState(false);
  useEffect(() => setMounted(true), []);

  // In-memory store, keyed by variant + user: the DevUI user switch gives a fresh role-appropriate
  // list, and each variant keeps its own read state so unread can be compared side by side.
  const [store, setStore] = useState<Record<string, Notif[]>>({});
  const [pending, setPending] = useState<Record<string, Notif[]>>({});
  const [arrival, setArrival] = useState<ArrivalMode>("instant");
  const [toastOnArrival, setToastOnArrival] = useState(true);

  const [popoverOpen, setPopoverOpen] = useState(false); // A
  const [inboxOpen, setInboxOpen] = useState(false); // B
  const [inboxNewIds, setInboxNewIds] = useState<Set<string>>(new Set()); // B
  const [drawerOpen, setDrawerOpen] = useState(false); // C

  const uid = currentUser?.id ?? -1;
  const sk = `${variant}:${uid}`;
  const names = users.filter((u) => u.id !== uid).map((u) => u.name);
  const teacher = users.find((u) => u.role === UserRole.Instructor && u.id !== uid)?.name ?? "Sarah Chen";
  const avatars: Record<string, string | null> = Object.fromEntries(users.map((u) => [u.name, u.avatarUrl]));

  useEffect(() => {
    if (!currentUser || store[sk]) return;
    setStore((s) => ({ ...s, [sk]: buildMock(currentUser, isTeamAdmin, names, courses, teacher) }));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [sk]);

  const items = store[sk] ?? [];
  const unread = items.filter((n) => !n.read).length;

  const update = (fn: (list: Notif[]) => Notif[]) =>
    setStore((s) => ({ ...s, [sk]: fn(s[sk] ?? []) }));
  const markRead = (pred: (n: Notif) => boolean) =>
    update((l) => l.map((n) => (pred(n) ? { ...n, read: true } : n)));

  function deliver(key: string, list: Notif[]) {
    if (list.length === 0) return;
    setStore((s) => ({ ...s, [key]: [...list, ...(s[key] ?? [])] }));
    if (toastOnArrival)
      list.forEach((n) => toast(n.title, { description: "PROTOTYPE: ใช้ Toast เป็นสัญญาณว่ามีของใหม่ ตัว Notification อยู่ในรายการ" }));
  }

  function simulate() {
    if (!currentUser) return;
    const base = simulated(currentUser, isTeamAdmin, names, courses, teacher);
    const n: Notif = { ...base, id: nid(), createdAt: Date.now(), read: false, actor: actorOf(base.title, [teacher, ...names]) };
    const key = sk;
    if (arrival === "instant") deliver(key, [n]);
    if (arrival === "minute") setTimeout(() => deliver(key, [{ ...n, createdAt: Date.now() }]), 8000);
    if (arrival === "nav") setPending((p) => ({ ...p, [key]: [n, ...(p[key] ?? [])] }));
  }

  // Page change: flush "on next page" arrivals, close transient surfaces, apply D's read rule.
  const lastPath = useRef(location.pathname);
  useEffect(() => {
    if (lastPath.current === location.pathname) return;
    lastPath.current = location.pathname;
    const queued = pending[sk] ?? [];
    if (queued.length) {
      setPending((p) => ({ ...p, [sk]: [] }));
      deliver(sk, queued.map((n) => ({ ...n, createdAt: Date.now() })));
    }
    setPopoverOpen(false);
    setInboxOpen(false);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [location.pathname]);

  useEffect(() => {
    if (variant !== "D") return;
    markRead((n) => location.pathname === n.place || location.pathname.startsWith(n.place + "/"));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [variant, location.pathname, items.length]);

  const open = (n: Notif) => {
    markRead((x) => x.id === n.id);
    navigate(n.link);
  };

  const show = mounted && !!currentUser;

  // ── Variant-specific slots ──
  let headerSlot: React.ReactNode = null;
  let navSlot: React.ReactNode = null;
  let navBadges: Record<string, number> = {};
  let floating: React.ReactNode = null;
  let main: React.ReactNode = <Outlet />;

  if (show && variant === "A") {
    headerSlot = (
      <BellPopover
        items={items}
        unread={unread}
        open={popoverOpen}
        setOpen={setPopoverOpen}
        avatars={avatars}
        onOpen={open}
        onMarkAllRead={() => markRead(() => true)}
      />
    );
  }

  if (show && variant === "B") {
    navSlot = (
      <button
        onClick={() => {
          setInboxNewIds(new Set(items.filter((n) => !n.read).map((n) => n.id)));
          markRead(() => true);
          setInboxOpen(true);
        }}
        className={cn(
          "flex w-full items-center gap-3 rounded-md px-3 py-2 text-sm font-medium transition-colors",
          inboxOpen
            ? "bg-sidebar-accent text-sidebar-accent-foreground"
            : "text-sidebar-foreground/70 hover:bg-sidebar-accent hover:text-sidebar-accent-foreground"
        )}
      >
        <Bell className="size-4" />
        Notifications
        {unread > 0 && (
          <span className="ml-auto rounded-full bg-primary px-2 py-0.5 text-xs font-semibold text-primary-foreground">{unread}</span>
        )}
      </button>
    );
    if (inboxOpen) main = <InboxPage items={items} newIds={inboxNewIds} onOpen={open} />;
  }

  if (show && variant === "C") {
    const waiting = items.filter((n) => n.kind === "waiting");
    const updates = items.filter((n) => n.kind !== "waiting");
    const closeDrawer = () => {
      markRead((n) => n.kind !== "waiting");
      setDrawerOpen(false);
    };
    floating = (
      <>
        <button
          onClick={() => (drawerOpen ? closeDrawer() : setDrawerOpen(true))}
          className="fixed right-5 top-3 z-40 flex items-center gap-2 rounded-full border bg-background px-3 py-1.5 text-sm shadow-md hover:bg-accent"
        >
          {unread > 0 ? <BellRing className="size-4 text-primary" /> : <Bell className="size-4" />}
          {unread > 0 ? `${unread} new` : "Notifications"}
        </button>
        {drawerOpen && (
          <>
            <div className="fixed inset-0 z-40 bg-black/20" onClick={closeDrawer} />
            <aside className="fixed right-0 top-0 z-50 flex h-screen w-[26rem] flex-col border-l bg-background shadow-2xl">
              <div className="flex h-14 items-center justify-between border-b px-5">
                <span className="font-semibold">Notifications</span>
                <button onClick={closeDrawer} className="rounded p-1 hover:bg-accent"><X className="size-4" /></button>
              </div>
              <div className="flex-1 overflow-y-auto p-5">
                {items.length === 0 && <EmptyState compact />}
                {waiting.length > 0 && (
                  <section className="mb-6">
                    <h3 className="mb-2 text-xs font-semibold uppercase tracking-wider text-amber-600">
                      Waiting on you · {waiting.filter((n) => !n.read).length}
                    </h3>
                    <div className="space-y-2">
                      {waiting.map((n) => (
                        <button
                          key={n.id}
                          onClick={() => { open(n); setDrawerOpen(false); }}
                          className={cn(
                            "flex w-full gap-3 rounded-md border p-3 text-left hover:bg-accent",
                            !n.read ? "border-amber-300 bg-amber-50 dark:border-amber-700 dark:bg-amber-950/30" : "opacity-60"
                          )}
                        >
                          <KindIcon icon={n.icon} className="mt-0.5 text-amber-600" />
                          <div className="min-w-0 flex-1">
                            <div className={cn("text-sm", !n.read && "font-semibold")}>{n.title}</div>
                            {n.detail && <div className="mt-0.5 line-clamp-2 text-xs text-muted-foreground">{n.detail}</div>}
                            <div className="mt-1 flex items-center gap-2 text-xs text-muted-foreground">{ago(n.createdAt)} <PushTag n={n} /></div>
                          </div>
                          {!n.read && <span className="self-center text-xs font-medium text-amber-600">Reply →</span>}
                        </button>
                      ))}
                    </div>
                  </section>
                )}
                {updates.length > 0 && (
                  <section>
                    <h3 className="mb-2 text-xs font-semibold uppercase tracking-wider text-muted-foreground">Updates</h3>
                    <div className="divide-y">
                      {updates.map((n) => (
                        <button key={n.id} onClick={() => { open(n); setDrawerOpen(false); }} className="flex w-full gap-3 py-2.5 text-left hover:bg-accent/50">
                          <KindIcon icon={n.icon} className={cn("mt-0.5", n.read ? "text-muted-foreground" : "text-primary")} />
                          <div className="min-w-0 flex-1">
                            <div className={cn("text-sm", n.read ? "text-muted-foreground" : "font-medium")}>{n.title}</div>
                            <div className="flex items-center gap-2 text-xs text-muted-foreground">{ago(n.createdAt)} <PushTag n={n} /></div>
                          </div>
                        </button>
                      ))}
                    </div>
                  </section>
                )}
              </div>
            </aside>
          </>
        )}
      </>
    );
  }

  if (show && variant === "D") {
    const visible = new Set<string>(["/dashboard", "/team", ...recentCourses.map((c) => `/courses/${c.slug}`)]);
    if (currentUser!.role !== UserRole.Student) visible.delete("/dashboard");
    if (!isTeamAdmin) visible.delete("/team");
    if (currentUser!.role === UserRole.Instructor || currentUser!.role === UserRole.Admin) visible.add("/instructor/questions");
    if (currentUser!.role === UserRole.Admin) visible.add("/admin/refunds");
    for (const n of items) if (!n.read && visible.has(n.place)) navBadges[n.place] = (navBadges[n.place] ?? 0) + 1;
    const leftovers = items.filter((n) => !visible.has(n.place)).slice(0, 4);
    if (leftovers.length > 0)
      navSlot = (
        <div className="mt-4 border-t border-sidebar-border pt-3">
          <div className="mb-1 px-3 text-xs font-semibold uppercase tracking-wider text-sidebar-foreground/50">Updates</div>
          {leftovers.map((n) => (
            <button key={n.id} onClick={() => open(n)} className="flex w-full items-start gap-2 rounded-md px-3 py-1.5 text-left text-xs hover:bg-sidebar-accent">
              {!n.read && <span className="mt-1 size-1.5 shrink-0 rounded-full bg-primary" />}
              <span className={cn("line-clamp-2", n.read ? "text-sidebar-foreground/50" : "font-medium")}>{n.title}</span>
            </button>
          ))}
        </div>
      );
  }

  const v = VARIANTS.find((x) => x.key === variant)!;
  const queued = (pending[sk] ?? []).length;

  return (
    <>
      <Sidebar
        currentUser={currentUser}
        recentCourses={recentCourses}
        isTeamAdmin={isTeamAdmin}
        headerSlot={headerSlot}
        navSlot={navSlot}
        navBadges={navBadges}
      />
      <main className="flex-1 overflow-y-auto">{main}</main>
      {floating}
      <PrototypeSwitcher variants={VARIANTS} current={variant}>
        {!currentUser ? (
          <div className="text-white/70">เลือกผู้ใช้ใน DevUI ก่อน</div>
        ) : (
          <div className="space-y-1.5">
            <div className="flex flex-wrap gap-x-4 text-white/80">
              <span>ยังไม่อ่าน: <b className="text-white">{unread}</b> / {items.length}</span>
              <span>อ่านแล้วเมื่อ: {v.readRule}</span>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <span className="text-white/70">ของใหม่ขึ้นเมื่อ</span>
              <select value={arrival} onChange={(e) => setArrival(e.target.value as ArrivalMode)} className="rounded bg-white/10 px-1.5 py-1">
                <option value="instant">ทันที</option>
                <option value="minute">ราว 1 นาที (ย่อเหลือ 8 วิ)</option>
                <option value="nav">ตอนเปลี่ยนหน้า</option>
              </select>
              <label className="flex items-center gap-1 text-white/80">
                <input type="checkbox" checked={toastOnArrival} onChange={(e) => setToastOnArrival(e.target.checked)} /> Toast ตอนมาถึง
              </label>
              <button onClick={simulate} className="rounded bg-fuchsia-500 px-2 py-1 font-semibold hover:bg-fuchsia-400">+ จำลอง Notification ใหม่</button>
              {queued > 0 && <span className="text-amber-300">รอขึ้นตอนเปลี่ยนหน้า: {queued}</span>}
              <button onClick={() => update(() => [])} className="rounded px-2 py-1 hover:bg-white/10">ล้าง (ดูหน้าว่าง)</button>
              <button onClick={() => update(() => buildMock(currentUser, isTeamAdmin, names, courses, teacher))} className="rounded px-2 py-1 hover:bg-white/10">รีเซ็ต</button>
            </div>
          </div>
        )}
      </PrototypeSwitcher>
    </>
  );
}

// ─── Variant B: full page ────────────────────────────────────────────────────

function InboxPage({ items, newIds, onOpen }: { items: Notif[]; newIds: Set<string>; onOpen: (n: Notif) => void }) {
  const [tab, setTab] = useState<"all" | "new">("all");
  const list = tab === "all" ? items : items.filter((n) => newIds.has(n.id));
  const dayStart = new Date().setHours(0, 0, 0, 0);
  const groups: [string, Notif[]][] = [
    ["Today", list.filter((n) => n.createdAt >= dayStart)],
    ["Earlier", list.filter((n) => n.createdAt < dayStart)],
  ];
  return (
    <div className="mx-auto max-w-3xl px-8 py-10">
      <h1 className="text-2xl font-bold">Notifications</h1>
      <div className="mt-4 flex gap-1 border-b">
        {(["all", "new"] as const).map((t) => (
          <button key={t} onClick={() => setTab(t)} className={cn("-mb-px border-b-2 px-3 py-2 text-sm", tab === t ? "border-primary font-semibold" : "border-transparent text-muted-foreground")}>
            {t === "all" ? "All" : `New this visit (${newIds.size})`}
          </button>
        ))}
      </div>
      {list.length === 0 && <EmptyState />}
      {groups.map(([label, g]) =>
        g.length === 0 ? null : (
          <section key={label} className="mt-6">
            <h2 className="mb-3 text-xs font-semibold uppercase tracking-wider text-muted-foreground">{label}</h2>
            <div className="space-y-3">
              {g.map((n) => (
                <button key={n.id} onClick={() => onOpen(n)} className="flex w-full gap-4 rounded-xl border bg-card p-4 text-left shadow-sm hover:shadow-md">
                  <div className="flex size-10 shrink-0 items-center justify-center rounded-full bg-muted">
                    <KindIcon icon={n.icon} className="size-5" />
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className="flex items-start gap-2">
                      <span className="flex-1 font-medium">{n.title}</span>
                      {newIds.has(n.id) && <span className="rounded bg-primary px-1.5 py-0.5 text-[10px] font-bold uppercase text-primary-foreground">New</span>}
                    </div>
                    {n.detail && <div className="mt-1 text-sm text-muted-foreground">{n.detail}</div>}
                    <div className="mt-2 flex items-center gap-2 text-xs text-muted-foreground">{ago(n.createdAt)} <PushTag n={n} /></div>
                  </div>
                </button>
              ))}
            </div>
          </section>
        )
      )}
    </div>
  );
}


// ─── Variant A: bell + popover ───────────────────────────────────────────────

const ICON_TONE: Record<Icon, string> = {
  question: "bg-sky-500",
  reply: "bg-emerald-500",
  refund: "bg-amber-500",
  seat: "bg-violet-500",
  lessons: "bg-rose-500",
  reminder: "bg-zinc-500",
};

function NotifAvatar({ n, avatars }: { n: Notif; avatars: Record<string, string | null> }) {
  return (
    <div className="relative shrink-0">
      {n.actor ? (
        <UserAvatar
          name={n.actor}
          avatarUrl={avatars[n.actor] ?? null}
          className="size-10 bg-muted"
        />
      ) : (
        <div
          className="flex size-10 items-center justify-center rounded-full bg-foreground text-sm font-bold text-background"
          aria-label="Cadence"
        >
          C
        </div>
      )}
      <span
        className={cn(
          "absolute -bottom-0.5 -right-0.5 flex size-[18px] items-center justify-center rounded-full text-white ring-2 ring-popover",
          ICON_TONE[n.icon]
        )}
      >
        <KindIcon icon={n.icon} className="size-2.5" />
      </span>
    </div>
  );
}

function NotifText({ n }: { n: Notif }) {
  const rest = n.actor ? n.title.slice(n.actor.length) : n.title;
  return (
    <p className={cn("text-[13.5px] leading-snug", n.read ? "text-muted-foreground" : "text-foreground/85")}>
      {n.actor && (
        <span className={cn(n.read ? "font-medium" : "font-semibold text-foreground")}>{n.actor}</span>
      )}
      {rest}
    </p>
  );
}

function BellPopover({
  items,
  unread,
  open,
  setOpen,
  avatars,
  onOpen,
  onMarkAllRead,
}: {
  items: Notif[];
  unread: number;
  open: boolean;
  setOpen: (open: boolean | ((o: boolean) => boolean)) => void;
  avatars: Record<string, string | null>;
  onOpen: (n: Notif) => void;
  onMarkAllRead: () => void;
}) {
  const [tab, setTab] = useState<"all" | "unread">("all");
  const rootRef = useRef<HTMLDivElement>(null);
  const buttonRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    if (!open) return;
    function onPointer(e: MouseEvent) {
      if (!rootRef.current?.contains(e.target as Node)) setOpen(false);
    }
    function onKey(e: KeyboardEvent) {
      if (e.key === "Escape") {
        setOpen(false);
        buttonRef.current?.focus();
      }
    }
    document.addEventListener("mousedown", onPointer);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("mousedown", onPointer);
      document.removeEventListener("keydown", onKey);
    };
  }, [open, setOpen]);

  const list = tab === "all" ? items : items.filter((n) => !n.read);
  const dayStart = new Date().setHours(0, 0, 0, 0);
  const groups: [string, Notif[]][] = [
    ["Today", list.filter((n) => n.createdAt >= dayStart)],
    ["Earlier", list.filter((n) => n.createdAt < dayStart)],
  ];

  return (
    <div ref={rootRef} className="relative ml-auto">
      <button
        ref={buttonRef}
        onClick={() => setOpen((o) => !o)}
        aria-label={unread > 0 ? `Notifications, ${unread} unread` : "Notifications"}
        aria-expanded={open}
        aria-haspopup="dialog"
        className={cn(
          "relative flex size-8 items-center justify-center rounded-md text-sidebar-foreground/70 transition-colors hover:bg-sidebar-accent hover:text-sidebar-accent-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
          open && "bg-sidebar-accent text-sidebar-accent-foreground"
        )}
      >
        <Bell className="size-[18px]" />
        {unread > 0 && (
          <span className="absolute -right-0.5 -top-0.5 flex h-4 min-w-4 items-center justify-center rounded-full bg-red-500 px-1 text-[10px] font-semibold tabular-nums leading-none text-white ring-2 ring-sidebar">
            {unread > 9 ? "9+" : unread}
          </span>
        )}
      </button>

      {open && (
        <div
          role="dialog"
          aria-label="Notifications"
          className="absolute left-0 top-11 z-50 flex w-[23rem] origin-top-left flex-col overflow-hidden rounded-xl border bg-popover text-popover-foreground shadow-[0_16px_40px_-12px_rgb(0_0_0/0.22),0_2px_6px_-2px_rgb(0_0_0/0.08)] animate-in fade-in-0 zoom-in-95 slide-in-from-top-1 duration-150 ease-out"
        >
          <div className="flex items-center justify-between px-4 pb-2 pt-3.5">
            <h2 className="text-[15px] font-semibold">Notifications</h2>
            <button
              onClick={onMarkAllRead}
              disabled={unread === 0}
              className="inline-flex items-center gap-1.5 rounded-md px-2 py-1 text-xs font-medium text-muted-foreground transition-colors hover:bg-accent hover:text-foreground disabled:pointer-events-none disabled:opacity-40"
            >
              <CheckCheck className="size-3.5" />
              Mark all as read
            </button>
          </div>

          <div className="flex gap-1 border-b px-3 pb-2.5" role="tablist">
            {(["all", "unread"] as const).map((t) => (
              <button
                key={t}
                role="tab"
                aria-selected={tab === t}
                onClick={() => setTab(t)}
                className={cn(
                  "rounded-full px-3 py-1 text-xs font-medium transition-colors",
                  tab === t ? "bg-foreground text-background" : "text-muted-foreground hover:bg-accent hover:text-foreground"
                )}
              >
                {t === "all" ? "All" : "Unread"}
                {t === "unread" && unread > 0 && <span className="ml-1 tabular-nums opacity-70">{unread}</span>}
              </button>
            ))}
          </div>

          <div className="max-h-[min(30rem,calc(100vh-8rem))] overflow-y-auto overscroll-contain [scrollbar-width:thin]">
            {list.length === 0 ? (
              <div className="flex flex-col items-center px-6 py-12 text-center">
                <div className="flex size-12 items-center justify-center rounded-full bg-muted">
                  <Bell className="size-5 text-muted-foreground" />
                </div>
                <p className="mt-3 text-sm font-medium">
                  {tab === "unread" ? "No unread Notifications" : "You're all caught up"}
                </p>
                <p className="mt-1 text-xs text-muted-foreground">
                  Replies, refund updates and new lessons will show up here.
                </p>
              </div>
            ) : (
              groups.map(([label, g]) =>
                g.length === 0 ? null : (
                  <section key={label} className="pb-1">
                    <h3 className="px-4 pb-1 pt-3 text-xs font-medium text-muted-foreground">{label}</h3>
                    <ul className="px-1.5">
                      {g.map((n) => (
                        <li key={n.id}>
                          <button
                            onClick={() => onOpen(n)}
                            className="flex w-full items-start gap-3 rounded-lg px-2.5 py-2.5 text-left transition-colors hover:bg-accent focus-visible:bg-accent focus-visible:outline-none"
                          >
                            <NotifAvatar n={n} avatars={avatars} />
                            <div className="min-w-0 flex-1">
                              <NotifText n={n} />
                              {n.detail && (
                                <p className="mt-1 line-clamp-1 text-[13px] text-muted-foreground">{n.detail}</p>
                              )}
                              <p className="mt-1 flex items-center gap-1.5 text-xs tabular-nums text-muted-foreground">
                                {ago(n.createdAt)}
                                {n.push && (
                                  <>
                                    <span aria-hidden>·</span>
                                    <Smartphone className="size-3" />
                                    Sent to phone
                                  </>
                                )}
                              </p>
                            </div>
                            <span
                              className={cn("mt-1.5 size-2 shrink-0 rounded-full", n.read ? "invisible" : "bg-sky-500")}
                              aria-label={n.read ? undefined : "Unread"}
                            />
                          </button>
                        </li>
                      ))}
                    </ul>
                  </section>
                )
              )
            )}
          </div>
        </div>
      )}
    </div>
  );
}
