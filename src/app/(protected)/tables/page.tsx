"use client";

import { FormEvent, useEffect, useMemo, useState } from "react";
import { Armchair, Search } from "lucide-react";
import { QRCodeCanvas } from "qrcode.react";
import { api, ApiRequestError } from "@/lib/api";
import type { RestaurantTable, StaffUser } from "@/lib/types";
import { Button, Card, EmptyState, ErrorBanner, Input, Label, Modal, PageHeader, Select, Spinner, Table, Td, Th } from "@/components/ui";
import Badge from "@/components/Badge";
import TableQrModal, { tableQrUrl } from "@/components/TableQrModal";
import PartiesModal from "@/components/PartiesModal";
import { useToast } from "@/components/Toast";
import { useConfirm } from "@/components/ConfirmDialog";
import { useRealtimeEvent } from "@/lib/useRealtime";

export default function TablesPage() {
  const { show } = useToast();
  const confirm = useConfirm();
  const [tables, setTables] = useState<RestaurantTable[]>([]);
  const [staff, setStaff] = useState<StaffUser[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("");
  const [modalOpen, setModalOpen] = useState(false);
  const [saving, setSaving] = useState(false);
  const [form, setForm] = useState({ tableNumber: "", seats: "4" });
  const [qrTable, setQrTable] = useState<RestaurantTable | null>(null);
  const [partiesTable, setPartiesTable] = useState<RestaurantTable | null>(null);

  const [editModalOpen, setEditModalOpen] = useState(false);
  const [editingTable, setEditingTable] = useState<RestaurantTable | null>(null);
  const [editForm, setEditForm] = useState({ tableNumber: "", seats: "4", waiterId: "" });
  const [editSaving, setEditSaving] = useState(false);

  const assignableStaff = staff.filter((s) => s.is_active && ["waiter", "manager", "admin"].includes(s.role));

  async function load() {
    setLoading(true);
    setError("");
    try {
      const [rows, staffRows] = await Promise.all([
        api.get<RestaurantTable[]>("/api/admin/tables"),
        api.get<StaffUser[]>("/api/admin/staff").catch(() => [])
      ]);
      setTables(rows);
      setStaff(staffRows);
    } catch (err) {
      setError(err instanceof ApiRequestError ? err.message : "Failed to load tables. Check that the backend is running and reachable.");
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    load();
  }, []);

  // Live: a party sits down / updates its count / checks out at a table.
  // A table can hold several independent parties at once, so the badge
  // reflects the combined occupied-seat total the backend reports.
  useRealtimeEvent<{ tableId: string; occupiedSeats?: number; guestCount?: number }>(
    "table:party-seated",
    (payload) => {
      setTables((prev) =>
        prev.map((t) =>
          t.id === payload.tableId
            ? { ...t, occupied_seats: payload.occupiedSeats ?? t.occupied_seats, status: "occupied" }
            : t
        )
      );
    }
  );
  useRealtimeEvent<{ tableId: string; guestCount: number }>("table:party-updated", () => {
    load();
  });
  useRealtimeEvent<{ tableId: string; tableStillOccupied: boolean }>("table:party-closed", () => {
    load();
  });

  // Live: waiter (re)assigned to a table from any admin session
  useRealtimeEvent<RestaurantTable>("table:assigned", (payload) => {
    setTables((prev) => prev.map((t) => (t.id === payload.id ? { ...t, ...payload } : t)));
  });

  const visibleTables = useMemo(() => {
    const q = search.trim().toLowerCase();
    return tables
      .filter((t) => !statusFilter || t.status === statusFilter)
      .filter((t) => !q || t.table_number.toLowerCase().includes(q) || t.assigned_waiter_name?.toLowerCase().includes(q));
  }, [tables, search, statusFilter]);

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
      show(`Table ${table.table_number} created`);
    } catch (err) {
      const msg = err instanceof ApiRequestError ? err.message : "Failed to create table";
      setError(msg);
      show(msg, "error");
    } finally {
      setSaving(false);
    }
  }

  function openEditTable(table: RestaurantTable) {
    setEditingTable(table);
    setEditForm({
      tableNumber: table.table_number,
      seats: String(table.seats),
      waiterId: table.assigned_waiter_id || ""
    });
    setEditModalOpen(true);
  }

  async function saveTableEdit(e: FormEvent) {
    e.preventDefault();
    if (!editingTable) return;
    setEditSaving(true);
    setError("");
    try {
      let updated = await api.patch<RestaurantTable>(`/api/admin/tables/${editingTable.id}`, {
        tableNumber: editForm.tableNumber,
        seats: Number(editForm.seats)
      });
      if (editForm.waiterId !== (editingTable.assigned_waiter_id || "")) {
        updated = await api.patch<RestaurantTable>(`/api/admin/tables/${editingTable.id}/assign-waiter`, {
          waiterId: editForm.waiterId || null
        });
      }
      setTables((prev) => prev.map((t) => (t.id === updated.id ? { ...t, ...updated } : t)));
      setEditModalOpen(false);
      show("Table updated");
    } catch (err) {
      const msg = err instanceof ApiRequestError ? err.message : "Failed to update table";
      setError(msg);
      show(msg, "error");
    } finally {
      setEditSaving(false);
    }
  }

  async function regenerateQr(table: RestaurantTable) {
    const ok = await confirm({
      title: "Regenerate QR code",
      message: `Regenerate the QR code for table ${table.table_number}? The old printed QR will stop working.`,
      confirmLabel: "Regenerate",
      danger: true
    });
    if (!ok) return;
    try {
      const updated = await api.post<RestaurantTable>(`/api/admin/tables/${table.id}/regenerate-qr`);
      setTables((prev) => prev.map((t) => (t.id === updated.id ? updated : t)));
      setQrTable((prev) => (prev?.id === updated.id ? updated : prev));
      show(`QR code regenerated for table ${table.table_number}`);
    } catch (err) {
      const msg = err instanceof ApiRequestError ? err.message : "Failed to regenerate QR";
      setError(msg);
      show(msg, "error");
    }
  }

  async function deleteTable(table: RestaurantTable) {
    const ok = await confirm({
      title: "Delete table",
      message: `Delete table ${table.table_number}? This cannot be undone.`,
      confirmLabel: "Delete",
      danger: true
    });
    if (!ok) return;
    try {
      await api.del(`/api/admin/tables/${table.id}`);
      setTables((prev) => prev.filter((t) => t.id !== table.id));
      show(`Table ${table.table_number} deleted`);
    } catch (err) {
      const msg = err instanceof ApiRequestError ? err.message : "Failed to delete table";
      setError(msg);
      show(msg, "error");
    }
  }

  if (loading) return <Spinner />;

  return (
    <div className="space-y-6">
      <PageHeader
        title="Tables"
        subtitle={`${visibleTables.length} of ${tables.length} tables`}
        action={<Button onClick={() => setModalOpen(true)}>+ Table</Button>}
      />

      {error && <ErrorBanner message={error} />}

      <div className="flex flex-wrap gap-2">
        <div className="relative w-56">
          <Search size={15} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" />
          <Input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search table or waiter…"
            className="pl-8"
          />
        </div>
        <Select value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)} className="w-44">
          <option value="">All statuses</option>
          <option value="available">Available</option>
          <option value="occupied">Occupied</option>
          <option value="needs_cleaning">Needs cleaning</option>
          <option value="reserved">Reserved</option>
        </Select>
      </div>

      <Card>
        {visibleTables.length === 0 ? (
          <EmptyState
            icon={Armchair}
            message={tables.length === 0 ? "No tables yet — add your first table to generate its QR code" : "No tables match your filters"}
          />
        ) : (
          <Table>
            <thead>
              <tr className="border-b border-gray-100">
                <Th>Table</Th>
                <Th>QR code</Th>
                <Th>Seats</Th>
                <Th>Occupancy</Th>
                <Th>Status</Th>
                <Th>Waiter</Th>
                <Th right>Actions</Th>
              </tr>
            </thead>
            <tbody>
              {visibleTables.map((t) => (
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
                    {t.occupied_seats ? (
                      <button
                        onClick={() => setPartiesTable(t)}
                        className="text-left hover:underline decoration-dotted"
                        title="View active parties at this table"
                      >
                        <span
                          className={`text-sm font-medium ${
                            t.occupied_seats > t.seats ? "text-red-600" : "text-gray-700"
                          }`}
                        >
                          {t.occupied_seats}/{t.seats}
                          {t.occupied_seats > t.seats && (
                            <span className="ml-1 text-xs font-normal text-red-500">over capacity</span>
                          )}
                        </span>
                      </button>
                    ) : (
                      <span className="text-sm text-gray-400">—</span>
                    )}
                  </Td>
                  <Td>
                    <Badge status={t.status} />
                  </Td>
                  <Td className="text-gray-500">{t.assigned_waiter_name || "—"}</Td>
                  <Td right>
                    <div className="flex justify-end gap-2">
                      <Button variant="secondary" onClick={() => openEditTable(t)}>
                        Edit
                      </Button>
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

      <Modal open={editModalOpen} onClose={() => setEditModalOpen(false)} title={`Edit Table ${editingTable?.table_number ?? ""}`}>
        <form onSubmit={saveTableEdit} className="space-y-4">
          <div>
            <Label>Table number</Label>
            <Input
              value={editForm.tableNumber}
              onChange={(e) => setEditForm((f) => ({ ...f, tableNumber: e.target.value }))}
              required
              autoFocus
            />
          </div>
          <div>
            <Label>Seats</Label>
            <Input
              type="number"
              min={1}
              value={editForm.seats}
              onChange={(e) => setEditForm((f) => ({ ...f, seats: e.target.value }))}
              required
            />
          </div>
          <div>
            <Label>Assigned waiter</Label>
            <Select
              value={editForm.waiterId}
              onChange={(e) => setEditForm((f) => ({ ...f, waiterId: e.target.value }))}
            >
              <option value="">Unassigned</option>
              {assignableStaff.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.name} ({s.role})
                </option>
              ))}
            </Select>
          </div>
          <Button type="submit" className="w-full" loading={editSaving}>
            Save changes
          </Button>
        </form>
      </Modal>

      <TableQrModal table={qrTable} open={!!qrTable} onClose={() => setQrTable(null)} />
      <PartiesModal table={partiesTable} open={!!partiesTable} onClose={() => setPartiesTable(null)} />
    </div>
  );
}
