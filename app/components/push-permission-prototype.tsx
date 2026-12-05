// PROTOTYPE — throwaway. Answers "วิธีขออนุญาตเด้งเข้ามือถือ" (Kaew2540/cohort-005-project#28):
// when Cadence asks to send Push Notifications, how it explains why, how an iPhone user is walked
// through Add to Home Screen first, and what happens after "Not now" or Block.
// Four variants on the real app shell (bell = the chosen variant A of #27), switchable via ?variant=A|B|C|D.
// Everything is simulated: the device, the browser's permission window and the phone buzz.
// The real Notification.requestPermission() is never called (a real Block would stick on localhost).
// Lives on prototype/push-permission; never merge to main.
import { createContext, useContext, useEffect, useState } from "react";
import { Link, useLocation } from "react-router";
import {
  BellOff,
  BellRing,
  ChevronRight,
  Laptop,
  Lock,
  Plus,
  Share,
  Smartphone,
  SquarePlus,
  X,
} from "lucide-react";
import { cn } from "~/lib/utils";
import { UserRole } from "~/db/schema";
import { Button } from "~/components/ui/button";
import {
  PrototypeSwitcher,
  usePrototypeVariant,
  type PrototypeVariant,
} from "~/components/prototype-switcher";

// ─── Variants ────────────────────────────────────────────────────────────────

const VARIANTS: (PrototypeVariant & { when: string })[] = [
  {
    key: "A",
    name: "ถามตอนกำลังรอ",
    when: "ถามทันทีหลังเกิดเรื่องที่ทำให้ต้องรอ เช่น เพิ่งตั้ง Question · ไม่ตอนนี้ = ถามใหม่ครั้งหน้าที่รอ (สูงสุด 3 ครั้ง)",
  },
  {
    key: "B",
    name: "ปุ่มในกล่องกระดิ่ง",
    when: "ไม่ถามเอง ผู้ใช้เปิดกระดิ่งแล้วกดเปิดเอง · มีแถบบนสุดของกล่องตลอดจนกว่าจะเปิด",
  },
  {
    key: "C",
    name: "หน้า Settings + แถบเตือนใน sidebar",
    when: "ไม่ถามเอง มีแถบเล็กท้าย sidebar พาไปหน้า Settings · ปิดแถบได้ แล้วไม่ขึ้นอีก",
  },
  {
    key: "D",
    name: "ถามครั้งแรกที่เข้าแอป",
    when: "หน้าต่างใหญ่ตอนเข้าแอปครั้งแรก · ไว้ทีหลัง = ถามใหม่อีก 7 วัน",
  },
];

// ─── Simulated world ─────────────────────────────────────────────────────────

type Device = "desktop" | "android" | "iphone-safari" | "iphone-home";
type Perm = "default" | "granted" | "denied";

const DEVICES: { key: Device; label: string }[] = [
  { key: "desktop", label: "คอมพิวเตอร์ (Chrome)" },
  { key: "android", label: "Android (Chrome)" },
  { key: "iphone-safari", label: "iPhone เปิดใน Safari" },
  { key: "iphone-home", label: "iPhone เปิดจากไอคอนหน้าจอโฮม" },
];

const isPhone = (d: Device) => d !== "desktop";

interface Sim {
  device: Device;
  /** Permission is per browser on a device: the Home Screen app on iPhone has its own. */
  perm: Record<Device, Perm>;
  /** How many times the user said "Not now" to Cadence's own ask (not the browser's). */
  notNow: number;
  /** Simulated day, for "ask again in 7 days". */
  day: number;
  lastAskedDay: number | null;
  nudgeDismissed: boolean; // C
  seenWelcome: boolean; // D
}

const freshSim = (): Sim => ({
  device: "iphone-safari",
  perm: { desktop: "default", android: "default", "iphone-safari": "default", "iphone-home": "default" },
  notNow: 0,
  day: 0,
  lastAskedDay: null,
  nudgeDismissed: false,
  seenWelcome: false,
});

interface Ctx {
  variant: string;
  sim: Sim;
  setSim: (fn: (s: Sim) => Sim) => void;
  role: UserRole | null;
  isTeamAdmin: boolean;
  /** Start the browser's own permission window (simulated). */
  askBrowser: () => void;
  notNow: () => void;
  buzz: () => void;
  /** Variant A: a waiting event just happened. */
  waitingEvent: string | null;
  setWaitingEvent: (e: string | null) => void;
}

const PushCtx = createContext<Ctx | null>(null);
const usePush = () => useContext(PushCtx);

// ─── Role-aware copy ─────────────────────────────────────────────────────────

/** What actually goes to the phone, per role (from the decided table in #25 and #26). */
function phoneEvents(role: UserRole | null, isTeamAdmin: boolean): string[] {
  const out: string[] = [];
  if (role === UserRole.Student) {
    out.push("Your Instructor answers your Question", "Your Refund Request is approved or declined");
    out.push("A Study Reminder, only if you haven't studied any course for a while");
  }
  if (role === UserRole.Instructor) {
    out.push("A Student asks a Question in your course", "A Student writes again under an answered Question");
  }
  if (role === UserRole.Admin) out.push("A new Refund Request comes in");
  if (isTeamAdmin) out.push("Your team's Refund Request is decided", "A course runs out of Seats");
  return out.length ? out : ["Things where someone is waiting on you, or you're waiting on them"];
}

function samplePush(role: UserRole | null, isTeamAdmin: boolean) {
  if (role === UserRole.Instructor) return { who: "Alex Kim", text: "asked a question in React Fundamentals" };
  if (role === UserRole.Admin) return { who: "Alex Kim", text: "requested a refund for React Fundamentals" };
  if (role !== UserRole.Student && isTeamAdmin) return { who: "Cadence", text: "Your team has 0 of 5 seats left in React Fundamentals" };
  return { who: "Sarah Chen", text: "answered your question in Introduction to TypeScript" };
}

function welcomeHeadline(role: UserRole | null) {
  if (role === UserRole.Instructor) return "Don't keep Students waiting";
  if (role === UserRole.Admin) return "Know when a refund needs you";
  return "Don't miss your answers";
}

function waitingEvents(role: UserRole | null, isTeamAdmin: boolean) {
  if (role === UserRole.Instructor)
    return [{ key: "q", label: "มี Question แรกเข้ามา", line: "Alex Kim asked a question in your course.", ask: "Want your phone to buzz when Students ask, so they're not left waiting?" }];
  if (role === UserRole.Admin)
    return [{ key: "r", label: "มี Refund Request ใหม่", line: "A new Refund Request is waiting for you.", ask: "Want your phone to buzz when one comes in?" }];
  const list = [
    { key: "q", label: "เพิ่งตั้ง Question", line: "Your question is posted. Sarah Chen usually answers within a day.", ask: "Want your phone to buzz when she answers?" },
    { key: "r", label: "เพิ่งขอ Refund", line: "Your Refund Request is sent.", ask: "Want your phone to buzz when it's decided?" },
  ];
  if (isTeamAdmin)
    list.push({ key: "s", label: "Seat ใกล้หมด", line: "4 of 5 seats in React Fundamentals are claimed.", ask: "Want your phone to buzz when they run out?" });
  return list;
}

// ─── Provider + switcher ─────────────────────────────────────────────────────

export function PushPermissionPrototype({
  role,
  isTeamAdmin,
  userId,
  children,
}: {
  role: UserRole | null;
  isTeamAdmin: boolean;
  userId: number | null;
  children: React.ReactNode;
}) {
  const variant = usePrototypeVariant(VARIANTS);
  const v = VARIANTS.find((x) => x.key === variant)!;
  // Separate world per variant + user so variants can be compared side by side.
  const [worlds, setWorlds] = useState<Record<string, Sim>>({});
  const k = `${variant}:${userId ?? -1}`;
  const sim = worlds[k] ?? freshSim();
  const setSim = (fn: (s: Sim) => Sim) => setWorlds((w) => ({ ...w, [k]: fn(w[k] ?? freshSim()) }));

  const [browserAsk, setBrowserAsk] = useState(false);
  const [buzzing, setBuzzing] = useState(false);
  const [waitingEvent, setWaitingEvent] = useState<string | null>(null);

  useEffect(() => {
    setBrowserAsk(false);
    setWaitingEvent(null);
  }, [k]);

  const ctx: Ctx = {
    variant,
    sim,
    setSim,
    role,
    isTeamAdmin,
    askBrowser: () => setBrowserAsk(true),
    notNow: () => setSim((s) => ({ ...s, notNow: s.notNow + 1, lastAskedDay: s.day })),
    buzz: () => {
      setBuzzing(true);
      setTimeout(() => setBuzzing(false), 4500);
    },
    waitingEvent,
    setWaitingEvent,
  };

  const perm = sim.perm[sim.device];
  const answer = (p: Perm) => {
    setBrowserAsk(false);
    setSim((s) => ({ ...s, perm: { ...s.perm, [s.device]: p } }));
    if (p === "granted") ctx.buzz();
  };

  return (
    <PushCtx.Provider value={ctx}>
      {children}
      {userId != null && variant === "A" && <WaitingCard />}
      {userId != null && variant === "D" && <WelcomeModal />}
      {browserAsk && <FakeBrowserAsk device={sim.device} onAnswer={answer} />}
      {buzzing && <FakePhoneBuzz device={sim.device} role={role} isTeamAdmin={isTeamAdmin} />}

      <PrototypeSwitcher variants={VARIANTS} current={variant}>
        {userId == null ? (
          <div className="text-white/70">เลือกผู้ใช้ใน DevUI ก่อน</div>
        ) : (
          <div className="max-w-[44rem] space-y-1.5">
            <div className="text-white/80">ถามเมื่อ: {v.when}</div>
            <div className="flex flex-wrap items-center gap-2">
              <span className="text-white/70">เครื่อง</span>
              <select
                value={sim.device}
                onChange={(e) => setSim((s) => ({ ...s, device: e.target.value as Device }))}
                className="rounded bg-white/10 px-1.5 py-1"
              >
                {DEVICES.map((d) => (
                  <option key={d.key} value={d.key} className="text-black">
                    {d.label}
                  </option>
                ))}
              </select>
              <span className="text-white/70">สิทธิ์ในเครื่องนี้</span>
              <b className={cn(perm === "granted" && "text-emerald-300", perm === "denied" && "text-red-300")}>
                {perm === "default" ? "ยังไม่เคยถาม" : perm === "granted" ? "อนุญาตแล้ว" : "บล็อกแล้ว"}
              </b>
              <span className="text-white/70">· ไม่ตอนนี้ {sim.notNow} ครั้ง · วันที่ {sim.day}</span>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              {variant === "A" &&
                waitingEvents(role, isTeamAdmin).map((e) => (
                  <button
                    key={e.key}
                    onClick={() => setWaitingEvent(e.key)}
                    className="rounded bg-fuchsia-500 px-2 py-1 font-semibold hover:bg-fuchsia-400"
                  >
                    จำลอง: {e.label}
                  </button>
                ))}
              <button onClick={() => setSim((s) => ({ ...s, day: s.day + 7 }))} className="rounded px-2 py-1 hover:bg-white/10">
                ข้ามไป 7 วัน
              </button>
              {perm === "granted" && (
                <button onClick={ctx.buzz} className="rounded px-2 py-1 hover:bg-white/10">
                  ดูตัวอย่างที่เด้ง
                </button>
              )}
              <button onClick={() => setSim(() => ({ ...freshSim(), device: sim.device }))} className="rounded px-2 py-1 hover:bg-white/10">
                รีเซ็ต
              </button>
            </div>
          </div>
        )}
      </PrototypeSwitcher>
    </PushCtx.Provider>
  );
}

// ─── Shared fakes: the browser's own window, and the phone buzz ──────────────

function FakeBrowserAsk({ device, onAnswer }: { device: Device; onAnswer: (p: Perm) => void }) {
  const label = (
    <div className="mb-1 text-center text-[10px] font-semibold uppercase tracking-wide text-fuchsia-600">
      จำลองหน้าต่างของเบราว์เซอร์ · Cadence ออกแบบส่วนนี้ไม่ได้
    </div>
  );
  if (device === "iphone-home") {
    return (
      <div className="fixed inset-0 z-[70] flex items-center justify-center bg-black/30">
        <div>
          {label}
          <div className="w-72 overflow-hidden rounded-2xl bg-zinc-100/95 text-center text-black shadow-2xl backdrop-blur">
            <div className="px-4 pb-3 pt-4">
              <div className="text-[15px] font-semibold">“Cadence” Would Like to Send You Notifications</div>
              <div className="mt-1 text-[13px]">
                Notifications may include alerts, sounds, and icon badges. These can be configured in Settings.
              </div>
            </div>
            <div className="grid grid-cols-2 border-t border-zinc-300 text-[16px] text-blue-600">
              <button onClick={() => onAnswer("denied")} className="border-r border-zinc-300 py-2.5">
                Don’t Allow
              </button>
              <button onClick={() => onAnswer("granted")} className="py-2.5 font-semibold">
                Allow
              </button>
            </div>
          </div>
        </div>
      </div>
    );
  }
  return (
    <div className={cn("fixed z-[70]", device === "desktop" ? "left-60 top-2" : "inset-x-0 top-16 flex justify-center")}>
      <div>
        {label}
        <div className="w-80 rounded-lg border bg-white p-4 text-sm text-zinc-800 shadow-2xl">
          <div className="flex items-center gap-2">
            <Lock className="size-3.5 text-zinc-500" />
            <span>localhost:5173 wants to</span>
          </div>
          <div className="mt-2 flex items-center gap-2 font-medium">
            <BellRing className="size-4" /> Show notifications
          </div>
          <div className="mt-4 flex justify-end gap-2">
            <button onClick={() => onAnswer("denied")} className="rounded-full border px-4 py-1.5 text-blue-700">
              Block
            </button>
            <button onClick={() => onAnswer("granted")} className="rounded-full bg-blue-700 px-4 py-1.5 text-white">
              Allow
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}

function FakePhoneBuzz({ device, role, isTeamAdmin }: { device: Device; role: UserRole | null; isTeamAdmin: boolean }) {
  const s = samplePush(role, isTeamAdmin);
  return (
    <div className="fixed right-4 top-4 z-[70] w-80 animate-in slide-in-from-top-4 fade-in-0">
      <div className="mb-1 text-center text-[10px] font-semibold uppercase tracking-wide text-fuchsia-600">
        จำลอง: สิ่งที่เด้งบน{isPhone(device) ? "มือถือ" : "คอมพิวเตอร์"}
      </div>
      <div className="flex gap-3 rounded-2xl bg-zinc-800/90 p-3 text-white shadow-2xl backdrop-blur">
        <div className="flex size-9 shrink-0 items-center justify-center rounded-lg bg-white text-sm font-black text-zinc-900">C</div>
        <div className="min-w-0 text-[13px]">
          <div className="flex justify-between text-white/60">
            <span className="font-semibold text-white">Cadence</span>
            <span>now</span>
          </div>
          <div>
            <b>{s.who}</b> {s.text}
          </div>
        </div>
      </div>
    </div>
  );
}

// ─── Shared building blocks, styled differently by each variant ──────────────

/** Fires the right next step for the current device. Returns what the caller should show instead, if anything. */
function useTurnOn() {
  const p = usePush()!;
  const { device } = p.sim;
  return () => {
    if (device === "iphone-safari") return "iphone-guide" as const;
    p.askBrowser();
    return null;
  };
}

function SafariShareIcon() {
  return (
    <span className="inline-flex size-5 items-center justify-center rounded bg-blue-50 align-middle text-blue-600">
      <Share className="size-3.5" />
    </span>
  );
}

function UnblockSteps({ device }: { device: Device }) {
  if (device === "iphone-home")
    return (
      <ol className="list-decimal space-y-0.5 pl-5">
        <li>Open the iPhone Settings app</li>
        <li>Tap Notifications, then Cadence</li>
        <li>Turn on Allow Notifications</li>
      </ol>
    );
  if (device === "android")
    return (
      <ol className="list-decimal space-y-0.5 pl-5">
        <li>Tap the icon left of the address bar</li>
        <li>Tap Permissions, then Notifications</li>
        <li>Choose Allow</li>
      </ol>
    );
  return (
    <ol className="list-decimal space-y-0.5 pl-5">
      <li>Click the icon left of the address bar</li>
      <li>Turn on Notifications</li>
      <li>Reload this page</li>
    </ol>
  );
}

// ─── Variant A: ask right after something you'll wait on ────────────────────
// Explanation: one sentence tied to what just happened. iPhone guide: three short lines in the same card.
// Desktop: points to the phone instead of asking for this computer. Blocked: never asks again.

function WaitingCard() {
  const p = usePush()!;
  const turnOn = useTurnOn();
  const [guide, setGuide] = useState(false);
  const ev = waitingEvents(p.role, p.isTeamAdmin).find((e) => e.key === p.waitingEvent);
  const perm = p.sim.perm[p.sim.device];
  useEffect(() => setGuide(false), [p.waitingEvent, p.sim.device]);

  if (!ev) return null;
  const close = () => p.setWaitingEvent(null);
  // Nothing to ask: already on, blocked (never nag), or out of "Not now"s.
  const silent = perm === "granted" || perm === "denied" || p.sim.notNow >= 3;

  return (
    <div className="fixed right-6 top-6 z-50 w-[22rem] rounded-xl border bg-card p-4 text-card-foreground shadow-xl">
      <button onClick={close} className="absolute right-2 top-2 rounded p-1 text-muted-foreground hover:bg-accent" aria-label="Close">
        <X className="size-4" />
      </button>
      <p className="pr-6 text-sm text-muted-foreground">{ev.line}</p>
      {silent ? (
        <p className="mt-2 text-xs italic text-muted-foreground">
          (PROTOTYPE: ไม่ถาม เพราะ{perm === "granted" ? "เปิดแล้ว" : perm === "denied" ? "เคยบล็อก จึงไม่ถามอีก" : "ตอบไม่ตอนนี้ครบ 3 ครั้งแล้ว"})
        </p>
      ) : p.sim.device === "desktop" ? (
        <div className="mt-3 flex gap-3 rounded-lg bg-muted/60 p-3">
          <Smartphone className="mt-0.5 size-5 shrink-0 text-primary" />
          <div className="text-sm">
            <p className="font-medium">Want your phone to buzz when it's your turn?</p>
            <p className="mt-1 text-muted-foreground">Open Cadence on your phone and tap the button there.</p>
            <div className="mt-2 flex gap-2">
              <Button size="sm" variant="outline" onClick={() => { p.notNow(); close(); }}>
                Not now
              </Button>
            </div>
          </div>
        </div>
      ) : guide ? (
        <div className="mt-3 rounded-lg bg-muted/60 p-3 text-sm">
          <p className="font-medium">First, add Cadence to your Home Screen</p>
          <ol className="mt-2 space-y-1.5">
            <li>1. Tap <SafariShareIcon /> at the bottom of Safari</li>
            <li>2. Tap <b>Add to Home Screen</b></li>
            <li>3. Open Cadence from the new icon, and you'll see this again</li>
          </ol>
        </div>
      ) : (
        <div className="mt-3 flex gap-3 rounded-lg bg-muted/60 p-3">
          <BellRing className="mt-0.5 size-5 shrink-0 text-primary" />
          <div className="text-sm">
            <p className="font-medium">{ev.ask}</p>
            <div className="mt-2 flex gap-2">
              <Button
                size="sm"
                onClick={() => {
                  if (turnOn() === "iphone-guide") setGuide(true);
                  else close();
                }}
              >
                Yes, buzz my phone
              </Button>
              <Button size="sm" variant="ghost" onClick={() => { p.notNow(); close(); }}>
                Not now
              </Button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

// ─── Variant B: a row at the top of the bell box ─────────────────────────────
// Explanation: points at the "Sent to phone" items already in the list. iPhone guide: illustrated
// steps that replace the list. Desktop: asks for this computer too. Blocked: row turns into a "how to fix".

export function BellPushBanner() {
  const p = usePush();
  const turnOn = useTurnOn();
  const [guide, setGuide] = useState(false);
  const [fix, setFix] = useState(false);
  if (!p || p.variant !== "B") return null;
  const perm = p.sim.perm[p.sim.device];
  if (perm === "granted")
    return (
      <div className="flex items-center gap-2 border-b bg-emerald-50 px-4 py-2 text-xs text-emerald-800 dark:bg-emerald-950 dark:text-emerald-200">
        <BellRing className="size-3.5" /> Buzzing on this {isPhone(p.sim.device) ? "phone" : "computer"}
      </div>
    );

  if (guide)
    return (
      <div className="border-b bg-muted/40 px-4 py-3 text-sm">
        <div className="flex items-center justify-between">
          <p className="font-medium">On iPhone, add Cadence to your Home Screen first</p>
          <button onClick={() => setGuide(false)} className="rounded p-1 hover:bg-accent" aria-label="Back">
            <X className="size-3.5" />
          </button>
        </div>
        <div className="mt-3 grid grid-cols-3 gap-2 text-center text-xs">
          {[
            { icon: <Share className="size-5 text-blue-600" />, text: "Tap Share at the bottom of Safari" },
            { icon: <SquarePlus className="size-5" />, text: "Tap Add to Home Screen" },
            { icon: <span className="flex size-6 items-center justify-center rounded-md bg-zinc-900 text-[11px] font-black text-white">C</span>, text: "Open the new Cadence icon, then this bell" },
          ].map((s, i) => (
            <div key={i} className="rounded-lg border bg-background p-2">
              <div className="mx-auto mb-1.5 flex h-12 w-9 items-center justify-center rounded-md border-2 border-zinc-300">{s.icon}</div>
              <span className="text-muted-foreground">{i + 1}. {s.text}</span>
            </div>
          ))}
        </div>
      </div>
    );

  if (perm === "denied")
    return (
      <div className="border-b px-4 py-2.5 text-xs">
        <button onClick={() => setFix((f) => !f)} className="flex w-full items-center gap-2 text-muted-foreground">
          <BellOff className="size-3.5" /> Blocked in this browser. How to fix
          <ChevronRight className={cn("ml-auto size-3.5 transition-transform", fix && "rotate-90")} />
        </button>
        {fix && (
          <div className="mt-2 text-muted-foreground">
            <UnblockSteps device={p.sim.device} />
          </div>
        )}
      </div>
    );

  return (
    <div className="flex items-start gap-3 border-b bg-sky-50/70 px-4 py-2.5 dark:bg-sky-950/40">
      <Smartphone className="mt-0.5 size-4 shrink-0 text-sky-700 dark:text-sky-300" />
      <div className="flex-1 text-xs">
        <p className="font-medium text-foreground">Get the ones marked “Sent to phone” as a buzz</p>
        <p className="mt-0.5 text-muted-foreground">Only when someone's waiting on you, or you on them.</p>
      </div>
      <Button
        size="sm"
        className="h-7 px-2.5 text-xs"
        onClick={() => {
          if (turnOn() === "iphone-guide") setGuide(true);
        }}
      >
        Turn on
      </Button>
    </div>
  );
}

// ─── Variant C: a Settings card, reached from a small sidebar nudge ──────────
// Explanation: the full role-specific list of what buzzes. iPhone guide: numbered steps in the card.
// Desktop: shows the phone as the place to set it up, with this computer as an extra. Blocked: red status + steps.

export function SidebarPushNudge() {
  const p = usePush();
  const { pathname } = useLocation();
  if (!p || p.variant !== "C" || p.sim.nudgeDismissed || pathname === "/settings") return null;
  if (p.sim.perm[p.sim.device] !== "default") return null;
  return (
    <div className="relative mt-3 rounded-lg border border-sidebar-border bg-sidebar-accent/50 p-3 text-xs">
      <button
        onClick={() => p.setSim((s) => ({ ...s, nudgeDismissed: true }))}
        className="absolute right-1.5 top-1.5 rounded p-0.5 text-sidebar-foreground/50 hover:text-sidebar-foreground"
        aria-label="Dismiss"
      >
        <X className="size-3" />
      </button>
      <Smartphone className="mb-1 size-4" />
      <p className="pr-3 font-medium">Know the moment someone answers you</p>
      <Link to="/settings#phone" className="mt-1 inline-flex items-center gap-0.5 font-medium text-primary hover:underline">
        Set up phone notifications <ChevronRight className="size-3" />
      </Link>
    </div>
  );
}

export function SettingsPushCard() {
  const p = usePush();
  const { pathname } = useLocation();
  if (!p || p.variant !== "C" || pathname !== "/settings") return null;
  const { device } = p.sim;
  const perm = p.sim.perm[device];
  const deviceLabel = DEVICES.find((d) => d.key === device)!.label;

  const step = (n: number, done: boolean, children: React.ReactNode) => (
    <li className="flex gap-3">
      <span className={cn("flex size-6 shrink-0 items-center justify-center rounded-full text-xs font-semibold", done ? "bg-emerald-600 text-white" : "bg-muted")}>{done ? "✓" : n}</span>
      <div className="pt-0.5">{children}</div>
    </li>
  );

  return (
    <div id="phone" className="mx-auto max-w-7xl px-6 pt-6 lg:px-8 lg:pt-8">
      <div className="max-w-xl rounded-xl border bg-card p-5 text-card-foreground">
        <div className="flex items-center justify-between">
          <h2 className="text-lg font-semibold">Phone notifications</h2>
          <span
            className={cn(
              "rounded-full px-2 py-0.5 text-xs font-medium",
              perm === "granted" && "bg-emerald-100 text-emerald-800",
              perm === "denied" && "bg-red-100 text-red-800",
              perm === "default" && "bg-muted text-muted-foreground"
            )}
          >
            {perm === "granted" ? "On" : perm === "denied" ? "Blocked" : "Off"} · {deviceLabel}
          </span>
        </div>
        <p className="mt-1 text-sm text-muted-foreground">Everything shows in the bell. These also buzz your phone:</p>
        <ul className="mt-2 space-y-1 text-sm">
          {phoneEvents(p.role, p.isTeamAdmin).map((e) => (
            <li key={e} className="flex gap-2">
              <BellRing className="mt-0.5 size-3.5 shrink-0 text-primary" /> {e}
            </li>
          ))}
        </ul>

        <div className="mt-4 rounded-lg bg-muted/50 p-4 text-sm">
          {perm === "granted" ? (
            <p>Done. This device will buzz. <button onClick={p.buzz} className="font-medium text-primary hover:underline">Send a test</button></p>
          ) : perm === "denied" ? (
            <>
              <p className="font-medium">Your browser is blocking Cadence. To turn it back on:</p>
              <div className="mt-2"><UnblockSteps device={device} /></div>
            </>
          ) : device === "desktop" ? (
            <>
              <p className="font-medium">Set this up on your phone</p>
              <p className="mt-1 text-muted-foreground">Open Cadence on your phone, come to Settings, and follow the steps there.</p>
              <button onClick={p.askBrowser} className="mt-3 inline-flex items-center gap-1.5 text-xs font-medium text-primary hover:underline">
                <Laptop className="size-3.5" /> Also buzz this computer
              </button>
            </>
          ) : device === "iphone-safari" ? (
            <ol className="space-y-3">
              {step(1, false, <>Tap <SafariShareIcon /> at the bottom of Safari</>)}
              {step(2, false, <>Scroll down and tap <b>Add to Home Screen</b>, then <b>Add</b></>)}
              {step(3, false, <>Open Cadence from the new icon on your Home Screen</>)}
              {step(4, false, <>Come back here and tap <b>Turn on</b></>)}
            </ol>
          ) : (
            <ol className="space-y-3">
              {device === "iphone-home" && step(1, true, <>Cadence is on your Home Screen</>)}
              {step(device === "iphone-home" ? 2 : 1, false, (
                <>
                  <Button size="sm" onClick={p.askBrowser}>Turn on</Button>
                  <p className="mt-1 text-xs text-muted-foreground">Your phone will ask once. Tap Allow.</p>
                </>
              ))}
            </ol>
          )}
        </div>
      </div>
    </div>
  );
}

// ─── Variant D: a big welcome window on first visit ──────────────────────────
// Explanation: a picture of the buzz itself on a lock screen. iPhone guide: the window turns into
// a guide pointing at Safari's bottom bar. "Maybe later" asks again in 7 days. Blocked: never again.

function WelcomeModal() {
  const p = usePush()!;
  const turnOn = useTurnOn();
  const [guide, setGuide] = useState(false);
  const { sim } = p;
  const perm = sim.perm[sim.device];
  const dueAgain = sim.lastAskedDay != null && sim.day - sim.lastAskedDay >= 7;
  const open = perm === "default" && (!sim.seenWelcome || dueAgain);
  useEffect(() => setGuide(false), [sim.device]);
  if (!open) return null;

  const later = () => p.setSim((s) => ({ ...s, seenWelcome: true, notNow: s.notNow + 1, lastAskedDay: s.day }));
  const s = samplePush(p.role, p.isTeamAdmin);

  return (
    <div className="fixed inset-0 z-[55] flex items-center justify-center bg-black/50 p-6">
      <div className="w-full max-w-md overflow-hidden rounded-2xl bg-card text-card-foreground shadow-2xl">
        <div className="bg-gradient-to-b from-zinc-800 to-zinc-900 px-8 pb-6 pt-8 text-white">
          <div className="text-center text-4xl font-light tabular-nums">9:41</div>
          <div className="mt-4 flex gap-3 rounded-2xl bg-white/15 p-3 backdrop-blur">
            <div className="flex size-9 shrink-0 items-center justify-center rounded-lg bg-white text-sm font-black text-zinc-900">C</div>
            <div className="text-[13px]">
              <div className="font-semibold">Cadence</div>
              <b>{s.who}</b> {s.text}
            </div>
          </div>
        </div>
        {guide ? (
          <div className="p-6">
            <h2 className="text-lg font-semibold">Add Cadence to your Home Screen</h2>
            <p className="mt-1 text-sm text-muted-foreground">iPhone only sends these to apps on your Home Screen.</p>
            <ol className="mt-4 space-y-2 text-sm">
              <li>1. Tap <SafariShareIcon /> below</li>
              <li>2. Tap <b>Add to Home Screen</b></li>
              <li>3. Open Cadence from the new icon</li>
            </ol>
            <div className="mt-5 flex justify-between">
              <Button variant="ghost" onClick={later}>Maybe later</Button>
            </div>
            <div className="pointer-events-none fixed bottom-2 left-1/2 flex -translate-x-1/2 flex-col items-center text-white">
              <span className="text-xs font-semibold">Share is down here</span>
              <span className="text-2xl leading-none">↓</span>
            </div>
          </div>
        ) : (
          <div className="p-6">
            <h2 className="text-lg font-semibold">{welcomeHeadline(p.role)}</h2>
            <p className="mt-1 text-sm text-muted-foreground">
              We'll only buzz your {isPhone(sim.device) ? "phone" : "computer"} when someone's waiting on you, or you're waiting on them.
            </p>
            {sim.device === "desktop" && (
              <p className="mt-2 rounded-md bg-muted px-3 py-2 text-xs text-muted-foreground">
                This turns it on for this computer. Do the same on your phone to get them there.
              </p>
            )}
            <div className="mt-5 flex justify-end gap-2">
              <Button variant="ghost" onClick={later}>Maybe later</Button>
              <Button
                onClick={() => {
                  if (turnOn() === "iphone-guide") setGuide(true);
                  else p.setSim((x) => ({ ...x, seenWelcome: true }));
                }}
              >
                <Plus className="size-4" /> Turn on
              </Button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
