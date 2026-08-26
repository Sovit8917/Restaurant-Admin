"use client";

import { useEffect, useState } from "react";
import { Bell, Download, FileText, Search, Users } from "lucide-react";
import { api, ApiRequestError } from "@/lib/api";
import type { PaginatedCustomers } from "@/lib/types";
import { formatCurrency, formatDate } from "@/lib/format";
import { Button, Card, EmptyState, ErrorBanner, Input, Modal, PageHeader, Select, Table, Td, Th } from "@/components/ui";
import { useToast } from "@/components/Toast";

const SORT_OPTIONS = [
  { value: "recent", label: "Most recent" },
  { value: "spent", label: "Highest spend" },
  { value: "orders", label: "Most orders" },
  { value: "name", label: "Name (A–Z)" }
];

function CustomerRowSkeleton() {
  return (
    <tr className="border-b border-gray-50 last:border-0">
      {Array.from({ length: 9 }).map((_, i) => (
        <Td key={i}>
          <div className="h-3.5 w-full max-w-[110px] animate-pulse rounded bg-gray-100" />
        </Td>
      ))}
    </tr>
  );
}

export default function CustomersPage() {
  const { show } = useToast();
  const [data, setData] = useState<PaginatedCustomers | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [search, setSearch] = useState("");
  const [sort, setSort] = useState("recent");
  const [page, setPage] = useState(1);
  const [exporting, setExporting] = useState(false);
  const [downloadingId, setDownloadingId] = useState<string | null>(null);
  const [notifyTarget, setNotifyTarget] = useState<{ id: string; name: string; phone: string | null } | null>(null);
  const [notifyMessage, setNotifyMessage] = useState("");
  const [sending, setSending] = useState(false);
  const pageSize = 25;

  useEffect(() => {
    setLoading(true);
    setError("");
    const qs = new URLSearchParams({ page: String(page), pageSize: String(pageSize), sort });
    if (search) qs.set("search", search);

    // debounce search input
    const t = setTimeout(() => {
      api
        .get<PaginatedCustomers>(`/api/admin/customers?${qs.toString()}`)
        .then(setData)
        .catch((err) => setError(err instanceof ApiRequestError ? err.message : "Failed to load customers"))
        .finally(() => setLoading(false));
    }, 250);

    return () => clearTimeout(t);
  }, [search, sort, page]);

  async function exportCsv() {
    setExporting(true);
    try {
      const qs = new URLSearchParams();
      if (search) qs.set("search", search);
      await api.downloadFile(`/api/admin/customers/export?${qs.toString()}`, "customers.csv");
    } catch (err) {
      show(err instanceof ApiRequestError ? err.message : "Export failed", "error");
    } finally {
      setExporting(false);
    }
  }

  async function downloadBill(sessionId: string) {
    setDownloadingId(sessionId);
    try {
      await api.downloadFile(`/api/admin/staff/customers/${sessionId}/bill/pdf`, "bill.pdf");
    } catch (err) {
      show(err instanceof ApiRequestError ? err.message : "No bill available for this customer yet", "error");
    } finally {
      setDownloadingId(null);
    }
  }

  async function sendNotification() {
    if (!notifyTarget || !notifyMessage.trim()) return;
    setSending(true);
    try {
      await api.post(`/api/admin/customers/${notifyTarget.id}/notify`, { message: notifyMessage.trim() });
      show(
        notifyTarget.phone ? `Sent to ${notifyTarget.name || "guest"} (${notifyTarget.phone})` : `Sent to ${notifyTarget.name || "guest"}'s table`,
        "success"
      );
      setNotifyTarget(null);
      setNotifyMessage("");
    } catch (err) {
      show(err instanceof ApiRequestError ? err.message : "Failed to send notification", "error");
    } finally {
      setSending(false);
    }
  }

  const customers = data?.data ?? [];
  const totalPages = Math.max(1, Math.ceil((data?.total ?? 0) / pageSize));

  return (
    <div className="space-y-6">
      <PageHeader
        title="Customers"
        subtitle="Guest sessions from scanned tables"
        action={
          <Button variant="secondary" onClick={exportCsv} loading={exporting}>
            <Download size={15} className="mr-1.5 inline" /> Export CSV
          </Button>
        }
      />

      {error && <ErrorBanner message={error} />}

      <div className="flex flex-wrap items-center gap-2">
        <div className="relative w-72">
          <Search size={15} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" />
          <Input
            value={search}
            onChange={(e) => {
              setPage(1);
              setSearch(e.target.value);
            }}
            placeholder="Search name, phone, email, or table…"
            className="pl-8"
          />
        </div>
        <Select
          value={sort}
          onChange={(e) => {
            setPage(1);
            setSort(e.target.value);
          }}
          className="w-44"
        >
          {SORT_OPTIONS.map((o) => (
            <option key={o.value} value={o.value}>
              {o.label}
            </option>
          ))}
        </Select>
      </div>

      <Card>
        {loading ? (
          <Table>
            <thead>
              <tr className="border-b border-gray-100">
                <Th>Name</Th>
                <Th>Party size</Th>
                <Th>Phone</Th>
                <Th>Email</Th>
                <Th>Table</Th>
                <Th>Orders</Th>
                <Th>Total spent</Th>
                <Th>First seen</Th>
                <Th right>Bill</Th>
                <Th right>Notify</Th>
              </tr>
            </thead>
            <tbody>
              {Array.from({ length: 8 }).map((_, i) => (
                <CustomerRowSkeleton key={i} />
              ))}
            </tbody>
          </Table>
        ) : customers.length === 0 ? (
          <EmptyState icon={Users} message={search ? "No customers match your search" : "No customer sessions yet"} />
        ) : (
          <Table>
            <thead>
              <tr className="border-b border-gray-100">
                <Th>Name</Th>
                <Th>Party size</Th>
                <Th>Phone</Th>
                <Th>Email</Th>
                <Th>Table</Th>
                <Th>Orders</Th>
                <Th>Total spent</Th>
                <Th>First seen</Th>
                <Th right>Bill</Th>
                <Th right>Notify</Th>
              </tr>
            </thead>
            <tbody>
              {customers.map((c) => (
                <tr key={c.session_id} className="border-b border-gray-50 last:border-0 hover:bg-gray-50/60">
                  <Td className="font-medium text-gray-900">{c.name || "Guest"}</Td>
                  <Td className="text-gray-500">{c.guest_count ?? 1}</Td>
                  <Td className="text-gray-500">{c.phone || "—"}</Td>
                  <Td className="text-gray-500">{c.email || "—"}</Td>
                  <Td>Table {c.table_number}</Td>
                  <Td>{c.order_count}</Td>
                  <Td>{formatCurrency(c.total_spent)}</Td>
                  <Td className="text-gray-500">{formatDate(c.created_at)}</Td>
                  <Td right>
                    {c.order_count > 0 ? (
                      <Button
                        variant="secondary"
                        onClick={() => downloadBill(c.session_id)}
                        loading={downloadingId === c.session_id}
                        title="Download bill PDF"
                      >
                        <FileText size={14} />
                      </Button>
                    ) : (
                      <span className="text-gray-300">—</span>
                    )}
                  </Td>
                  <Td right>
                    <Button
                      variant="secondary"
                      onClick={() => setNotifyTarget({ id: c.session_id, name: c.name || "", phone: c.phone || null })}
                      title={c.phone ? "Send SMS to this customer" : "No phone on file — will only reach an open browser tab"}
                    >
                      <Bell size={14} />
                    </Button>
                  </Td>
                </tr>
              ))}
            </tbody>
          </Table>
        )}
      </Card>

      {!loading && customers.length > 0 && (
        <div className="flex items-center justify-between">
          <Button variant="secondary" disabled={page <= 1} onClick={() => setPage((p) => p - 1)}>
            Previous
          </Button>
          <span className="text-sm text-gray-500">
            Page {page} of {totalPages} &middot; {data?.total ?? 0} customers
          </span>
          <Button variant="secondary" disabled={page >= totalPages} onClick={() => setPage((p) => p + 1)}>
            Next
          </Button>
        </div>
      )}

      <Modal open={notifyTarget !== null} onClose={() => setNotifyTarget(null)} title={`Notify ${notifyTarget?.name || "guest"}`}>
        <div className="space-y-4">
          <p className="text-sm text-gray-500">
            {notifyTarget?.phone
              ? <>Sent by SMS to <span className="font-medium text-gray-700">{notifyTarget.phone}</span>, and as an in-app toast if their session is still open.</>
              : "No phone number on file for this guest — this will only show as an in-app toast if their session/browser tab is still open."}
          </p>
          <textarea
            value={notifyMessage}
            onChange={(e) => setNotifyMessage(e.target.value)}
            maxLength={480}
            rows={4}
            placeholder="e.g. Your table is ready! or Thanks for visiting — enjoy 10% off your next order with code THANKS10"
            className="w-full rounded-lg border border-gray-200 p-3 text-sm text-gray-900 placeholder:text-gray-400 focus:border-gray-400 focus:outline-none"
          />
          <div className="flex items-center justify-between">
            <span className="text-xs text-gray-400">{notifyMessage.length}/480</span>
            <div className="flex gap-2">
              <Button variant="secondary" onClick={() => setNotifyTarget(null)}>
                Cancel
              </Button>
              <Button onClick={sendNotification} loading={sending} disabled={!notifyMessage.trim()}>
                Send
              </Button>
            </div>
          </div>
        </div>
      </Modal>
    </div>
  );
}
