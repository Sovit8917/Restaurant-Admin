import { statusColor } from "@/lib/format";

export default function Badge({ status, label }: { status: string; label?: string }) {
  return (
    <span
      className={`inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-xs font-medium capitalize ${statusColor(status)}`}
    >
      <span className="h-1.5 w-1.5 rounded-full bg-current opacity-60" />
      {(label ?? status).replace(/_/g, " ")}
    </span>
  );
}
