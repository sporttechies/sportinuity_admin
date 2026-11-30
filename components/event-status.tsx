import { EVENT_STATUS_LABELS, EVENT_STATUS_STYLES } from "@/lib/constants";
import type { EventStatus } from "@/lib/api";

export function EventStatusBadge({ status }: { status: EventStatus }) {
  return (
    <span className={`inline-flex whitespace-nowrap rounded-full px-2.5 py-1 text-xs font-semibold ${EVENT_STATUS_STYLES[status]}`}>
      {EVENT_STATUS_LABELS[status]}
    </span>
  );
}
