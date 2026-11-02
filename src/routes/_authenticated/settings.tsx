import { createFileRoute } from "@tanstack/react-router";
import { PhoneNotifications } from "@/components/PhoneNotifications";
import { Backups } from "@/components/Backups";
import { ClaudeConnector } from "@/components/ClaudeConnector";

export const Route = createFileRoute("/_authenticated/settings")({
  head: () => ({ meta: [{ title: "Settings | ACCA Companion" }] }),
  component: SettingsPage,
});

function SettingsPage() {
  return (
    <div className="space-y-6 pt-6">
      <h1 className="text-3xl">Settings</h1>
      <PhoneNotifications />
      <Backups />
      <ClaudeConnector />
    </div>
  );
}
