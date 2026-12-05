// Throwaway spike for "ทดลองส่ง Push Notification เข้ามือถือจริง" (issue #29).
// One page: subscribe this device through OneSignal, then ask Cadence's server to send it a push.
import { useEffect, useState } from "react";
import { Form, useNavigation } from "react-router";
import type { Route } from "./+types/push-test";
import {
  getLastResult,
  getOneSignalAppId,
  sendTestPush,
} from "~/lib/push-test.server";

type OneSignalApi = {
  init: (options: { appId: string }) => Promise<void>;
  Notifications: {
    isPushSupported: () => boolean;
    permission: boolean;
    requestPermission: () => Promise<void>;
  };
  User: {
    PushSubscription: {
      id: string | null | undefined;
      optedIn: boolean | undefined;
      addEventListener: (event: "change", listener: () => void) => void;
    };
  };
};

declare global {
  interface Window {
    OneSignalDeferred?: Array<(oneSignal: OneSignalApi) => void>;
  }
}

export const links: Route.LinksFunction = () => [
  { rel: "manifest", href: "/push-test/manifest.webmanifest" },
  { rel: "apple-touch-icon", href: "/push-test/icon-180.png" },
];

export function meta() {
  return [
    { title: "Push test — Cadence" },
    { name: "apple-mobile-web-app-title", content: "Cadence" },
  ];
}

export async function loader() {
  return { appId: getOneSignalAppId(), lastResult: getLastResult() };
}

export async function action({ request }: Route.ActionArgs) {
  const form = await request.formData();
  const subscriptionId = String(form.get("subscriptionId") ?? "");
  const delaySeconds = Number(form.get("delaySeconds") ?? 0);
  if (!subscriptionId) return { error: "ยังไม่มี subscription id" };

  if (delaySeconds > 0) {
    setTimeout(() => {
      sendTestPush(subscriptionId).catch((error) =>
        console.error("[push-test] send failed", error)
      );
    }, delaySeconds * 1000);
    return { scheduled: delaySeconds };
  }

  try {
    return { result: await sendTestPush(subscriptionId) };
  } catch (error) {
    return { error: String(error) };
  }
}

type DeviceState = {
  standalone: boolean;
  supported: boolean;
  permission: string;
  subscriptionId: string | null;
  optedIn: boolean;
};

export default function PushTest({
  loaderData,
  actionData,
}: Route.ComponentProps) {
  const { appId, lastResult } = loaderData;
  const navigation = useNavigation();
  const [oneSignal, setOneSignal] = useState<OneSignalApi | null>(null);
  const [initError, setInitError] = useState<string | null>(null);
  const [device, setDevice] = useState<DeviceState | null>(null);

  function readDevice(os: OneSignalApi | null) {
    setDevice({
      standalone:
        (navigator as Navigator & { standalone?: boolean }).standalone ===
          true || window.matchMedia("(display-mode: standalone)").matches,
      supported: os ? os.Notifications.isPushSupported() : false,
      permission:
        typeof Notification === "undefined"
          ? "ไม่มี Notification API"
          : Notification.permission,
      subscriptionId: os?.User.PushSubscription.id ?? null,
      optedIn: os?.User.PushSubscription.optedIn ?? false,
    });
  }

  useEffect(() => {
    readDevice(null);
    if (!appId) return;

    window.OneSignalDeferred = window.OneSignalDeferred || [];
    window.OneSignalDeferred.push(async (os) => {
      try {
        await os.init({ appId });
        os.User.PushSubscription.addEventListener("change", () =>
          readDevice(os)
        );
        // OneSignal is a class: a bare setOneSignal(os) makes React call it as an updater.
        setOneSignal(() => os);
        readDevice(os);
      } catch (error) {
        setInitError(String(error));
      }
    });

    const script = document.createElement("script");
    script.src = "https://cdn.onesignal.com/sdks/web/v16/OneSignalSDK.page.js";
    script.defer = true;
    document.head.appendChild(script);
  }, [appId]);

  const sending = navigation.state === "submitting";

  return (
    <main className="mx-auto max-w-md space-y-6 p-6 text-sm">
      <h1 className="text-xl font-semibold">ทดลอง Push Notification</h1>

      {!appId && (
        <p className="rounded bg-red-100 p-3 text-red-900">
          ยังไม่ได้ใส่ ONESIGNAL_APP_ID ใน .env
        </p>
      )}
      {initError && (
        <p className="rounded bg-red-100 p-3 text-red-900">
          OneSignal init ล้มเหลว: {initError}
        </p>
      )}

      <section className="space-y-1 rounded border p-3">
        <h2 className="font-medium">เครื่องนี้</h2>
        {device ? (
          <ul className="space-y-1">
            <li>เปิดจากไอคอนหน้าจอโฮม: {device.standalone ? "ใช่" : "ไม่ใช่"}</li>
            <li>รองรับ push: {device.supported ? "ใช่" : "ไม่"}</li>
            <li>สิทธิ์: {device.permission}</li>
            <li>opted in: {device.optedIn ? "ใช่" : "ไม่"}</li>
            <li className="break-all">
              subscription id: {device.subscriptionId ?? "-"}
            </li>
          </ul>
        ) : (
          <p>กำลังโหลด...</p>
        )}
      </section>

      <button
        type="button"
        disabled={!oneSignal}
        className="w-full rounded bg-indigo-600 px-4 py-3 font-medium text-white disabled:opacity-40"
        onClick={() => {
          oneSignal?.Notifications.requestPermission().finally(() =>
            readDevice(oneSignal)
          );
        }}
      >
        เปิดการแจ้งเตือน
      </button>

      <Form method="post" className="space-y-2">
        <input
          type="hidden"
          name="subscriptionId"
          value={device?.subscriptionId ?? ""}
        />
        <button
          type="submit"
          name="delaySeconds"
          value="0"
          disabled={!device?.subscriptionId || sending}
          className="w-full rounded border px-4 py-3 disabled:opacity-40"
        >
          ส่งเดี๋ยวนี้
        </button>
        <button
          type="submit"
          name="delaySeconds"
          value="15"
          disabled={!device?.subscriptionId || sending}
          className="w-full rounded border px-4 py-3 disabled:opacity-40"
        >
          ส่งในอีก 15 วินาที (แล้วปิดแอปหรือล็อกจอ)
        </button>
      </Form>

      {actionData && (
        <pre className="overflow-x-auto rounded bg-muted p-3 text-xs">
          {JSON.stringify(actionData, null, 2)}
        </pre>
      )}
      {lastResult && (
        <details>
          <summary>ผลการส่งล่าสุดจากเซิร์ฟเวอร์</summary>
          <pre className="overflow-x-auto rounded bg-muted p-3 text-xs">
            {JSON.stringify(lastResult, null, 2)}
          </pre>
        </details>
      )}
    </main>
  );
}
