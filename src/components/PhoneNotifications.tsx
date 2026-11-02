import { useEffect, useState } from "react";
import { registerOfflineShell } from "@/lib/offline-registration";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { phonePublicKey, savePhone, testPhone } from "@/lib/push.functions";

/** Exam reminders and job alerts on this phone (web push). */
export function PhoneNotifications() {
  const [on, setOn] = useState(false);
  const [busy, setBusy] = useState(false);
  const supported =
    typeof window !== "undefined" && "serviceWorker" in navigator && "PushManager" in window;
  useEffect(() => {
    if (!supported) return;
    void navigator.serviceWorker
      .getRegistration("/")
      .then(async (r) => {
        const sub = await r?.pushManager.getSubscription();
        if (!sub) return;
        const { data } = await supabase
          .from("push_subscriptions")
          .select("id")
          .eq("endpoint", sub.endpoint)
          .maybeSingle();
        setOn(Boolean(data));
      })
      .catch(() => {});
  }, [supported]);

  async function turnOn() {
    setBusy(true);
    try {
      if ((await Notification.requestPermission()) !== "granted")
        throw new Error("Notifications were not allowed. Change it in your phone settings.");
      const key = await phonePublicKey();
      // The published app's worker (sw.js) includes push; elsewhere the push-only worker is used.
      (await registerOfflineShell()) ?? (await navigator.serviceWorker.register("/push-sw.js", { scope: "/" }));
      const reg = await navigator.serviceWorker.ready;
      const padded = key.replace(/-/g, "+").replace(/_/g, "/");
      const bytes = Uint8Array.from(atob(padded + "=".repeat((4 - (padded.length % 4)) % 4)), (c) =>
        c.charCodeAt(0),
      );
      const sub =
        (await reg.pushManager.getSubscription()) ??
        (await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: bytes }));
      const j = sub.toJSON();
      if (!j.keys?.["p256dh"] || !j.keys["auth"])
        throw new Error("Could not subscribe this phone.");
      await savePhone({
        data: { endpoint: sub.endpoint, keys: { p256dh: j.keys["p256dh"], auth: j.keys["auth"] } },
      });
      setOn(true);
      toast.success("Notifications on");
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Could not turn on notifications.");
    }
    setBusy(false);
  }
  async function turnOff() {
    setBusy(true);
    const sub = await (
      await navigator.serviceWorker.getRegistration("/")
    )?.pushManager.getSubscription();
    if (sub) {
      await supabase.from("push_subscriptions").delete().eq("endpoint", sub.endpoint);
      await sub.unsubscribe();
    }
    setOn(false);
    setBusy(false);
  }
  async function test() {
    setBusy(true);
    try {
      const r = await testPhone();
      if (r.sent) toast.success("Sent");
      else toast.error("No phone received it. Turn notifications off and on again.");
    } catch {
      toast.error("Could not send.");
    }
    setBusy(false);
  }

  return (
    <section className="rounded-lg border bg-card p-5">
      <div className="flex items-center justify-between">
        <h2 className="text-lg">Phone notifications</h2>
        <span className={`text-sm ${on ? "text-primary" : "text-muted-foreground"}`}>
          {on ? "On" : "Off"}
        </span>
      </div>
      <p className="mt-1 text-sm text-muted-foreground">Exam reminders 7 days and 1 day before.</p>
      {!supported ? (
        <p className="mt-3 text-sm text-muted-foreground">
          Not supported in this browser. On iPhone, open the app from the Home Screen.
        </p>
      ) : (
        <>
          <div className="mt-3 grid grid-cols-2 gap-2">
            <Button
              variant={on ? "outline" : "default"}
              className="h-10"
              disabled={busy}
              onClick={() => void (on ? turnOff() : turnOn())}
            >
              {on ? "Turn off" : "Turn on"}
            </Button>
            <Button
              variant="outline"
              className="h-10"
              disabled={busy || !on}
              onClick={() => void test()}
            >
              Send test
            </Button>
          </div>
          <p className="mt-2 text-xs text-muted-foreground">
            iPhone: works only from the Home Screen app.
          </p>
        </>
      )}
    </section>
  );
}
