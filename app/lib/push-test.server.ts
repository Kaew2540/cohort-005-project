// Throwaway spike for "ทดลองส่ง Push Notification เข้ามือถือจริง" (issue #29).
// Sends one push through OneSignal's REST API. Not production code.

try {
  process.loadEnvFile();
} catch {
  // No .env file: rely on whatever the shell already exported.
}

export function getOneSignalAppId() {
  return process.env.ONESIGNAL_APP_ID ?? null;
}

export type SendResult = {
  at: string;
  status: number;
  body: unknown;
};

let lastResult: SendResult | null = null;

export function getLastResult() {
  return lastResult;
}

export async function sendTestPush(subscriptionId: string) {
  const appId = process.env.ONESIGNAL_APP_ID;
  const apiKey = process.env.ONESIGNAL_APP_API_KEY;
  if (!appId || !apiKey) {
    throw new Error("Set ONESIGNAL_APP_ID and ONESIGNAL_APP_API_KEY in .env");
  }

  const response = await fetch("https://api.onesignal.com/notifications", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Key ${apiKey}`,
    },
    body: JSON.stringify({
      app_id: appId,
      target_channel: "push",
      include_subscription_ids: [subscriptionId],
      headings: { en: "Cadence" },
      contents: {
        en: `ผู้สอนตอบคำถามของคุณแล้ว (ทดสอบ ${new Date().toLocaleTimeString("th-TH")})`,
      },
      url: "/push-test",
    }),
  });

  lastResult = {
    at: new Date().toISOString(),
    status: response.status,
    body: await response.json().catch(() => null),
  };
  console.log("[push-test] OneSignal response", lastResult);
  return lastResult;
}
