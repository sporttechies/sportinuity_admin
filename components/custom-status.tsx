import type { CustomRequestStatus } from "@/lib/api";

export const CUSTOM_STATUS_LABELS: Record<CustomRequestStatus, string> = {
  new: "New", quoted: "Quote sent", accepted: "Accepted", declined: "Declined", closed: "Closed",
};
const STYLES: Record<CustomRequestStatus, string> = {
  new: "bg-[#fff4dc] text-[#a36a00]",
  quoted: "bg-[#e6f3fb] text-[#007cc2]",
  accepted: "bg-[#eaf5ee] text-[#1c673e]",
  declined: "bg-slate-100 text-slate-500",
  closed: "bg-slate-100 text-slate-400",
};

export function CustomStatusBadge({ status }: { status: CustomRequestStatus }) {
  return <span className={`inline-flex rounded-full px-2.5 py-1 text-xs font-semibold ${STYLES[status]}`}>{CUSTOM_STATUS_LABELS[status]}</span>;
}
