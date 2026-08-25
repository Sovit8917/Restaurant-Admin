"use client";

import { FormEvent, useEffect, useState } from "react";
import { Armchair } from "lucide-react";
import { QRCodeCanvas } from "qrcode.react";
import { api, ApiRequestError } from "@/lib/api";
import type { RestaurantTable } from "@/lib/types";
import { Button, Card, EmptyState, ErrorBanner, Input, Label, Modal, PageHeader, Spinner, Table, Td, Th } from "@/components/ui";
import Badge from "@/components/Badge";
import TableQrModal, { tableQrUrl } from "@/components/TableQrModal";

export default function TablesPage() {
  const [tables, setTables] = useState<RestaurantTable[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [modalOpen, setModalOpen] = useState(false);
  const [saving, setSaving] = useState(false);
  const [form, setForm] = useState({ tableNumber: "", seats: "4" });
  const [qrTable, setQrTable] = useState<RestaurantTable | null>(null);

  async function load() {
    setLoading(true);
    setError("");
    try {
      const rows = await api.get<RestaurantTable[]>("/api/admin/tables");
      setTables(rows);
    } catch (err) {
      setError(err instanceof ApiRequestError ? err.message : "Failed to load tables. Check that the backend is running and reachable.");
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    load();
  }, []);

  async function createTable(e: FormEvent) {
    e.preventDefault();
    setSaving(true);
    setError("");
    try {
      const table = await api.post<RestaurantTable>("/api/admin/tables", {
        tableNumber: form.tableNumber,
        seats: Number(form.seats)
      });
      setTables((prev) => [...prev, table]);
      setModalOpen(false);
      setForm({ tableNumber: "", seats: "4" });
    } catch (err) {
      setError(err instanceof ApiRequestError ? err.message : "Failed to create table");
    } finally {
      setSaving(false);
    }
  }

  async function regenerateQr(table: RestaurantTable) {
    if (!confirm(`Regenerate the QR code for table ${table.table_number}? The old printed QR will stop working.`)) return;
    try {
      const updated = await api.post<RestaurantTable>(`/api/admin/tables/${table.id}/regenerate-qr`);
      setTables((prev) => prev.map((t) => (t.id === updated.id ? updated : t)));
      setQrTable((prev) => (prev?.id === updated.id ? updated : prev));
    } catch (err) {
      setError(err instanceof ApiRequestError ? err.message : "Failed to regenerate QR");
    }
  }

  async function deleteTable(table: RestaurantTable) {
    if (!confirm(`Delete table ${table.table_number}?`)) return;
    try {
      await api.del(`/api/admin/tables/${table.id}`);
      setTables((prev) => prev.filter((t) => t.id !== table.id));
    } catch (err) {
      setError(err instanceof ApiRequestError ? err.message : "Failed to delete table");
    }
  }

  if (loading) return <Spinner />;

  return (
    <div className="space-y-6">
      <PageHeader
        title="Tables"
        subtitle={`${tables.length} tables`}
        action={<Button onClick={() => setModalOpen(true)}>+ Table</Button>}
      />

      {error && <ErrorBanner message={error} />}

      <Card>
        {tables.length === 0 ? (
          <EmptyState icon={Armchair} message="No tables yet — add your first table to generate its QR code" />
        ) : (
          <Table>
            <thead>
              <tr className="border-b border-gray-100">
                <Th>Table</Th>
                <Th>QR code</Th>
                <Th>Seats</Th>
                <Th>Status</Th>
                <Th>Waiter</Th>
                <Th right>Actions</Th>
              </tr>
            </thead>
            <tbody>
              {tables.map((t) => (
                <tr key={t.id} className="border-b border-gray-50 last:border-0 hover:bg-gray-50/60">
                  <Td className="font-medium text-gray-900">Table {t.table_number}</Td>
                  <Td>
                    <button
                      onClick={() => setQrTable(t)}
                      className="flex items-center gap-2 rounded-lg border border-gray-100 p-1.5 hover:border-indigo-200 hover:bg-indigo-50/40"
                      title="View / print QR code"
                    >
                      <QRCodeCanvas value={tableQrUrl(t)} size={36} level="L" />
                      <span className="text-xs font-medium text-indigo-600">View</span>
                    </button>
                  </Td>
                  <Td>{t.seats}</Td>
                  <Td>
                    <Badge status={t.status} />
                  </Td>
                  <Td className="text-gray-500">{t.assigned_waiter_name || "—"}</Td>
                  <Td right>
                    <div className="flex justify-end gap-2">
                      <Button variant="secondary" onClick={() => regenerateQr(t)}>
                        New QR
                      </Button>
                      <Button variant="danger" onClick={() => deleteTable(t)}>
                        Delete
                      </Button>
                    </div>
                  </Td>
                </tr>
              ))}
            </tbody>
          </Table>
        )}
      </Card>

      <Modal open={modalOpen} onClose={() => setModalOpen(false)} title="New table">
        <form onSubmit={createTable} className="space-y-4">
          <div>
            <Label>Table number</Label>
            <Input
              value={form.tableNumber}
              onChange={(e) => setForm((f) => ({ ...f, tableNumber: e.target.value }))}
              required
              autoFocus
            />
          </div>
          <div>
            <Label>Seats</Label>
            <Input
              type="number"
              min={1}
              value={form.seats}
              onChange={(e) => setForm((f) => ({ ...f, seats: e.target.value }))}
              required
            />
          </div>
          <Button type="submit" className="w-full" loading={saving}>
            Create table
          </Button>
        </form>
      </Modal>

      <TableQrModal table={qrTable} open={!!qrTable} onClose={() => setQrTable(null)} />
    </div>
  );
}
