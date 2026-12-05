// PROTOTYPE — throwaway. Floating bottom bar that cycles UI variants via ?variant=.
// Lives on the prototype/notifications-ui branch only; never merge to main.
import { useEffect } from "react";
import { useLocation, useNavigate, useSearchParams } from "react-router";

const STORAGE_KEY = "prototype-variant";

export interface PrototypeVariant {
  key: string;
  name: string;
}

/**
 * Reads the current variant from ?variant=, falling back to sessionStorage so the
 * choice survives sidebar links and notification click-throughs that drop the param.
 */
export function usePrototypeVariant(variants: PrototypeVariant[]) {
  const [searchParams] = useSearchParams();
  const fromUrl = searchParams.get("variant");
  let fromStorage: string | null = null;
  if (typeof window !== "undefined") {
    try {
      fromStorage = sessionStorage.getItem(STORAGE_KEY);
    } catch {}
  }
  const key = fromUrl ?? fromStorage ?? variants[0].key;

  useEffect(() => {
    try {
      sessionStorage.setItem(STORAGE_KEY, key);
    } catch {}
  }, [key]);

  return variants.some((v) => v.key === key) ? key : variants[0].key;
}

export function PrototypeSwitcher({
  variants,
  current,
  children,
}: {
  variants: PrototypeVariant[];
  current: string;
  children?: React.ReactNode;
}) {
  const navigate = useNavigate();
  const location = useLocation();
  const [searchParams] = useSearchParams();
  const index = variants.findIndex((v) => v.key === current);

  function go(delta: number) {
    const next = variants[(index + delta + variants.length) % variants.length];
    try {
      sessionStorage.setItem(STORAGE_KEY, next.key);
    } catch {}
    const params = new URLSearchParams(searchParams);
    params.set("variant", next.key);
    navigate(`${location.pathname}?${params.toString()}`, {
      replace: true,
      preventScrollReset: true,
    });
  }

  useEffect(() => {
    function onKey(e: KeyboardEvent) {
      const el = document.activeElement as HTMLElement | null;
      if (
        el &&
        (el.tagName === "INPUT" ||
          el.tagName === "TEXTAREA" ||
          el.tagName === "SELECT" ||
          el.isContentEditable)
      )
        return;
      if (e.key === "ArrowLeft") go(-1);
      if (e.key === "ArrowRight") go(1);
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  });

  if (!import.meta.env.DEV) return null;

  const v = variants[index];
  return (
    <div className="fixed bottom-4 left-1/2 z-[60] -translate-x-1/2 rounded-2xl border-2 border-fuchsia-500 bg-zinc-900 px-3 py-2 text-xs text-white shadow-2xl">
      <div className="flex items-center gap-2">
        <span className="rounded bg-fuchsia-500 px-1.5 py-0.5 font-bold">
          PROTOTYPE
        </span>
        <button
          onClick={() => go(-1)}
          className="rounded px-2 py-1 hover:bg-white/10"
          title="แบบก่อนหน้า (←)"
        >
          ◀
        </button>
        <span className="min-w-56 text-center font-semibold">
          {v.key} · {v.name}
        </span>
        <button
          onClick={() => go(1)}
          className="rounded px-2 py-1 hover:bg-white/10"
          title="แบบถัดไป (→)"
        >
          ▶
        </button>
      </div>
      {children && (
        <div className="mt-2 border-t border-white/15 pt-2">{children}</div>
      )}
    </div>
  );
}
