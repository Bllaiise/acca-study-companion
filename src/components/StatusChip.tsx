import { cn } from "@/lib/utils";
import { STATUS_LABELS, type ExamStatus } from "@/lib/acca";

const tone: Record<ExamStatus, string> = {
  not_started: "bg-chip-grey text-chip-grey-fg",
  not_taking: "bg-chip-grey text-chip-grey-fg",
  studying: "bg-chip-blue text-chip-blue-fg",
  booked: "bg-chip-amber text-chip-amber-fg",
  sat: "bg-chip-amber text-chip-amber-fg",
  passed: "bg-chip-green text-chip-green-fg",
  exempt: "bg-chip-green text-chip-green-fg",
  failed: "bg-chip-red text-chip-red-fg",
};

export function StatusChip({ status, className }: { status: string; className?: string }) {
  const s = (status in tone ? status : "not_started") as ExamStatus;
  return (
    <span className={cn("inline-flex shrink-0 items-center rounded-full px-2.5 py-0.5 text-xs font-medium", tone[s], className)}>
      {STATUS_LABELS[s]}
    </span>
  );
}
