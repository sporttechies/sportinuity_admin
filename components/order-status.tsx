import { ORDER_STATUS_LABELS, ORDER_STATUS_STYLES } from "@/lib/constants";
import type { OrderStatus } from "@/lib/api";

export function OrderStatusBadge({ status }: { status: OrderStatus }) {
  return (
    <span className={`inline-flex whitespace-nowrap rounded-full px-2.5 py-1 text-xs font-semibold ${ORDER_STATUS_STYLES[status]}`}>
      {ORDER_STATUS_LABELS[status]}
    </span>
  );
}
