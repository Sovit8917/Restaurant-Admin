"use client";

import { useEffect, useState } from "react";
import { Users, Receipt, Phone } from "lucide-react";
import { api, ApiRequestError } from "@/lib/api";
import { Modal, Spinner, ErrorBanner } from "@/components/ui";
import type { RestaurantTable } from "@/lib/types";
import { useRealtimeEvent } from "@/lib/useRealtime";

interface Party {
  sessionId: string;
  label: string; // "Party A", "Party B", ...
  name: string | null;
  phone: string | null;
  seats: number;
  orderCount: number;
  billTotal: number;
  seatedAt: string;
  expiresAt: string;
}

interface PartiesResponse {
  table: { id: string; tableNumber: string; seats: number };
  occupiedSeats: number;
  parties: Party[];
}

// Shows the active visit at a table broken down into its independent
// parties (Party A / Party B / Party C ...) — each with its own seat
// count, order count, and running bill — matching how the backend now
// tracks multiple simultaneous bookings at one table.
export default function PartiesModal({
  table,
  open,
  onClose
}: {
  table: RestaurantTable | null;
  open: boolean;
  onClose: () => void;
}) {
  const [data, setData] = useState<PartiesResponse | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  async function load() {
    if (!table) return;
    setLoading(true);
    setError("");
    try {
      const res = await api.get<PartiesResponse>(`/api/admin/tables/${table.id}/parties`);
      setData(res);
    } catch (err) {
      setError(err instanceof ApiRequestError ? err.message : "Failed to load parties for this table");
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    if (open) load();
    else setData(null);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, table?.id]);

  // Live-refresh whenever a party sits down, updates its count, or checks out.
  useRealtimeEvent<{ tableId: string }>("table:party-seated", (payload) => {
    if (open && payload.tableId === table?.id) load();
  });
  useRealtimeEvent<{ tableId: string }>("table:party-updated", (payload) => {
    if (open && payload.tableId === table?.id) load();
  });
  useRealtimeEvent<{ tableId: string }>("table:party-closed", (payload) => {
    if (open && payload.tableId === table?.id) load();
  });

  return (
    <Modal open={open} onClose={onClose} title={`Table ${table?.table_number ?? ""} — Active visit`}>
      {loading && <Spinner />}
      {error && <ErrorBanner message={error} />}

      {!loading && !error && data && (
        <div className="space-y-4">
          <div className="flex items-center justify-between rounded-xl bg-gray-50 px-4 py-2.5 text-sm">
            <span className="text-gray-500">Occupied seats</span>
            <span
              className={`font-semibold ${
                data.occupiedSeats > data.table.seats ? "text-red-600" : "text-gray-900"
              }`}
            >
              {data.occupiedSeats} / {data.table.seats}
            </span>
          </div>

          {data.parties.length === 0 ? (
            <p className="py-6 text-center text-sm text-gray-400">No active parties at this table right now.</p>
          ) : (
            <ul className="space-y-2.5">
              {data.parties.map((p) => (
                <li key={p.sessionId} className="rounded-xl border border-gray-100 p-3.5">
                  <div className="flex items-center justify-between">
                    <span className="text-sm font-semibold text-gray-900">{p.label}</span>
                    <span className="flex items-center gap-1 text-xs font-medium text-gray-500">
                      <Users size={13} /> {p.seats} seat{p.seats === 1 ? "" : "s"}
                    </span>
                  </div>
                  <div className="mt-1.5 flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-gray-500">
                    {p.phone && (
                      <span className="flex items-center gap-1">
                        <Phone size={12} /> {p.phone}
                      </span>
                    )}
                    {p.name && <span>{p.name}</span>}
                  </div>
                  <div className="mt-2 flex items-center justify-between text-xs">
                    <span className="flex items-center gap-1 text-gray-500">
                      <Receipt size={12} /> {p.orderCount} order{p.orderCount === 1 ? "" : "s"}
                    </span>
                    <span className="font-semibold text-gray-900">
                      {p.billTotal > 0 ? p.billTotal.toFixed(2) : "—"}
                    </span>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </div>
      )}
    </Modal>
  );
}
