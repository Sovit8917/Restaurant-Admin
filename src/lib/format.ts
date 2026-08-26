export function formatCurrency(value: number | string, currency = "INR"): string {
  const n = typeof value === "string" ? Number(value) : value;
  try {
    return new Intl.NumberFormat("en-IN", { style: "currency", currency }).format(n || 0);
  } catch {
    return `${currency} ${(n || 0).toFixed(2)}`;
  }
}

export function formatDate(value: string | Date): string {
  const d = typeof value === "string" ? new Date(value) : value;
  return d.toLocaleString("en-IN", { dateStyle: "medium", timeStyle: "short" });
}

export function statusColor(status: string): string {
  const map: Record<string, string> = {
    pending: "bg-amber-50 text-amber-700 ring-1 ring-inset ring-amber-200",
    accepted: "bg-sky-50 text-sky-700 ring-1 ring-inset ring-sky-200",
    preparing: "bg-indigo-50 text-indigo-700 ring-1 ring-inset ring-indigo-200",
    ready: "bg-violet-50 text-violet-700 ring-1 ring-inset ring-violet-200",
    served: "bg-teal-50 text-teal-700 ring-1 ring-inset ring-teal-200",
    completed: "bg-emerald-50 text-emerald-700 ring-1 ring-inset ring-emerald-200",
    rejected: "bg-red-50 text-red-700 ring-1 ring-inset ring-red-200",
    cancelled: "bg-gray-100 text-gray-600 ring-1 ring-inset ring-gray-200",
    paid: "bg-emerald-50 text-emerald-700 ring-1 ring-inset ring-emerald-200",
    failed: "bg-red-50 text-red-700 ring-1 ring-inset ring-red-200",
    refund_pending: "bg-amber-50 text-amber-700 ring-1 ring-inset ring-amber-200",
    refunded: "bg-gray-100 text-gray-600 ring-1 ring-inset ring-gray-200",
    available: "bg-emerald-50 text-emerald-700 ring-1 ring-inset ring-emerald-200",
    occupied: "bg-amber-50 text-amber-700 ring-1 ring-inset ring-amber-200",
    needs_cleaning: "bg-red-50 text-red-700 ring-1 ring-inset ring-red-200",
    reserved: "bg-sky-50 text-sky-700 ring-1 ring-inset ring-sky-200"
  };
  return map[status] || "bg-gray-100 text-gray-600 ring-1 ring-inset ring-gray-200";
}
