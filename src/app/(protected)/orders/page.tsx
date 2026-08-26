"use client";

import { useEffect, useState } from "react";
import { api, ApiRequestError } from "@/lib/api";
import type { Order, OrderStatus, PaginatedOrders } from "@/lib/types";
import { formatCurrency, formatDate } from "@/lib/format";
import { Button, Card, EmptyState, ErrorBanner, Modal, PageHeader, Select, Spinner, Table, Td, Th } from "@/components/ui";
import Badge from "@/components/Badge";
import { useToast } from "@/components/Toast";
import { useRealtimeEvent } from "@/lib/useRealtime";

const STATUS_OPTIONS: OrderStatus[] = [
  "pending",
  "accepted",
  "preparing",
  "ready",
  "served",
  "completed",
  "rejected",
  "cancelled"
];

// Mirrors ALLOWED_TRANSITIONS on the backend so the UI only offers valid next steps.
const TRANSITIONS: Record<OrderStatus, OrderStatus[]> = {
  pending: ["accepted", "rejected"],
  accepted: ["preparing", "cancelled"],
  preparing: ["ready", "cancelled"],
  ready: ["served"],
  served: ["completed"],
  completed: [],
  rejected: [],
  cancelled: []
};

export default function OrdersPage() {
  const [orders, setOrders] = useState<Order[]>([]);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  const [statusFilter, setStatusFilter] = useState("");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [selected, setSelected] = useState<Order | null>(null);
  const [updating, setUpdating] = useState(false);
  const [markingPaid, setMarkingPaid] = useState(false);
  const pageSize = 20;

  async function load() {
    setLoading(true);
    setError("");
    try {
      const qs = new URLSearchParams({ page: String(page), pageSize: String(pageSize) });
      if (statusFilter) qs.set("status", statusFilter);
      const res = await api.get<PaginatedOrders>(`/api/admin/orders?${qs.toString()}`);
      setOrders(res.data);
      setTotal(res.total);
    } catch (err) {
      setError(err instanceof ApiRequestError ? err.message : "Failed to load orders");
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [page, statusFilter]);

  // Without this, a new order placed by a customer never appeared here
  // until someone manually reloaded or flipped pages — easy to mistake for
  // "orders aren't showing up". Only reacts when looking at the natural
  // "newest first, no filter" view (page 1, no status filter); otherwise a
  // live insert would silently violate whatever filter/sort is active.
  useRealtimeEvent<Order>("order:new", (payload) => {
    if (page !== 1 || statusFilter) return;
    setOrders((prev) => (prev.some((o) => o.id === payload.id) ? prev : [payload, ...prev].slice(0, pageSize)));
    setTotal((prev) => prev + 1);
  });

  // Status/payment changes should always reflect immediately regardless of
  // which page/filter is active, as long as the order is currently visible.
  useRealtimeEvent<Order>("order:status", (payload) => {
    setOrders((prev) => prev.map((o) => (o.id === payload.id ? { ...o, ...payload } : o)));
    setSelected((prev) => (prev && prev.id === payload.id ? { ...prev, ...payload } : prev));
  });

  useRealtimeEvent<{ order_id: string; status: string }>("payment:status", (payload) => {
    setOrders((prev) =>
      prev.map((o) => (o.id === payload.order_id ? { ...o, payment_status: payload.status as Order["payment_status"] } : o))
    );
    setSelected((prev) =>
      prev && prev.id === payload.order_id ? { ...prev, payment_status: payload.status as Order["payment_status"] } : prev
    );
  });

  async function updateStatus(order: Order, status: OrderStatus) {
    setUpdating(true);
    try {
      const updated = await api.patch<Order>(`/api/staff/orders/${order.id}/status`, { status });
      setOrders((prev) => prev.map((o) => (o.id === updated.id ? { ...o, ...updated } : o)));
      setSelected(updated);
    } catch (err) {
      setError(err instanceof ApiRequestError ? err.message : "Failed to update order status");
    } finally {
      setUpdating(false);
    }
  }

  // There was previously no way anywhere in the admin app to actually confirm
  // a cash/card/UPI payment as received — staff could see "payment: pending"
  // forever even after collecting cash at the table. This calls the backend's
  // mark-paid endpoint directly against the order.
  async function markPaid(order: Order) {
    setMarkingPaid(true);
    try {
      await api.patch(`/api/staff/orders/${order.id}/mark-paid`, {});
      const refreshed = { ...order, payment_status: 'paid' as const };
      setOrders((prev) => prev.map((o) => (o.id === order.id ? refreshed : o)));
      setSelected((prev) => (prev && prev.id === order.id ? refreshed : prev));
    } catch (err) {
      setError(err instanceof ApiRequestError ? err.message : "Failed to mark payment as paid");
    } finally {
      setMarkingPaid(false);
    }
  }

  const totalPages = Math.max(1, Math.ceil(total / pageSize));

  return (
    <div className="space-y-6">
      <PageHeader
        title="Orders"
        subtitle={`${total} total orders`}
        action={
          <Select
            value={statusFilter}
            onChange={(e) => {
              setPage(1);
              setStatusFilter(e.target.value);
            }}
            className="w-48"
          >
            <option value="">All statuses</option>
            {STATUS_OPTIONS.map((s) => (
              <option key={s} value={s}>
                {s}
              </option>
            ))}
          </Select>
        }
      />

      {error && <ErrorBanner message={error} />}

      <Card>
        {loading ? (
          <Spinner />
        ) : orders.length === 0 ? (
          <EmptyState message="No orders found" />
        ) : (
          <Table>
            <thead>
              <tr className="border-b border-gray-100">
                <Th>Table</Th>
                <Th>Status</Th>
                <Th>Payment</Th>
                <Th>Total</Th>
                <Th>Placed</Th>
                <Th right>Actions</Th>
              </tr>
            </thead>
            <tbody>
              {orders.map((order) => (
                <tr key={order.id} className="border-b border-gray-50 last:border-0 hover:bg-gray-50/60">
                  <Td className="font-medium text-gray-900">Table {order.table_number}</Td>
                  <Td>
                    <Badge status={order.status} />
                  </Td>
                  <Td>
                    <Badge status={order.payment_status} />
                  </Td>
                  <Td>{formatCurrency(order.total)}</Td>
                  <Td className="text-gray-500">{formatDate(order.created_at)}</Td>
                  <Td right>
                    <Button variant="secondary" onClick={() => setSelected(order)}>
                      View
                    </Button>
                  </Td>
                </tr>
              ))}
            </tbody>
          </Table>
        )}
      </Card>

      {!loading && orders.length > 0 && (
        <div className="flex items-center justify-between">
          <Button variant="secondary" disabled={page <= 1} onClick={() => setPage((p) => p - 1)}>
            Previous
          </Button>
          <span className="text-sm text-gray-500">
            Page {page} of {totalPages}
          </span>
          <Button variant="secondary" disabled={page >= totalPages} onClick={() => setPage((p) => p + 1)}>
            Next
          </Button>
        </div>
      )}

      <Modal open={!!selected} onClose={() => setSelected(null)} title={`Order — Table ${selected?.table_number ?? ""}`}>
        {selected && (
          <div className="space-y-4">
            <div className="flex flex-wrap items-center gap-2">
              <Badge status={selected.status} />
              <Badge status={selected.payment_status} label={`payment: ${selected.payment_status}`} />
            </div>
            <div className="grid grid-cols-2 gap-2 text-sm">
              <div>
                <p className="text-gray-400">Subtotal</p>
                <p className="font-medium">{formatCurrency(selected.subtotal)}</p>
              </div>
              <div>
                <p className="text-gray-400">Tax</p>
                <p className="font-medium">{formatCurrency(selected.tax_amount)}</p>
              </div>
              <div>
                <p className="text-gray-400">Service charge</p>
                <p className="font-medium">{formatCurrency(selected.service_charge)}</p>
              </div>
              <div>
                <p className="text-gray-400">Total</p>
                <p className="font-semibold">{formatCurrency(selected.total)}</p>
              </div>
            </div>

            {(selected.payment_status === "pending" || selected.payment_status === "failed") && (
              <div>
                <p className="mb-2 text-xs font-medium text-gray-500">Payment</p>
                <Button variant="secondary" loading={markingPaid} onClick={() => markPaid(selected)}>
                  Mark {selected.payment_method ? selected.payment_method.toUpperCase() : "payment"} as paid
                </Button>
              </div>
            )}

            {(TRANSITIONS[selected.status] ?? []).length > 0 && (
              <div>
                <p className="mb-2 text-xs font-medium text-gray-500">Update status</p>
                <div className="flex flex-wrap gap-2">
                  {TRANSITIONS[selected.status].map((next) => (
                    <Button key={next} variant="secondary" loading={updating} onClick={() => updateStatus(selected, next)}>
                      Mark {next}
                    </Button>
                  ))}
                </div>
              </div>
            )}
          </div>
        )}
      </Modal>
    </div>
  );
}
