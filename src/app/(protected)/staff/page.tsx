"use client";

import { FormEvent, useEffect, useMemo, useState } from "react";
import { Search } from "lucide-react";
import { api, ApiRequestError } from "@/lib/api";
import type { RestaurantTable, StaffRole, StaffUser } from "@/lib/types";
import { formatDate } from "@/lib/format";
import { Button, Card, EmptyState, ErrorBanner, Input, Label, Modal, PageHeader, Select, Spinner, Table, Td, Th } from "@/components/ui";
import Badge from "@/components/Badge";
import { useAuth } from "@/lib/auth-context";
import { useToast } from "@/components/Toast";
import { useConfirm } from "@/components/ConfirmDialog";

const ROLES: StaffRole[] = ["admin", "manager", "waiter", "kitchen"];

export default function StaffPage() {
  const { user } = useAuth();
  const { show } = useToast();
  const confirm = useConfirm();
  const [staff, setStaff] = useState<StaffUser[]>([]);
  const [tables, setTables] = useState<RestaurantTable[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [search, setSearch] = useState("");
  const [roleFilter, setRoleFilter] = useState("");
  const [modalOpen, setModalOpen] = useState(false);
  const [saving, setSaving] = useState(false);
  const [form, setForm] = useState({ name: "", email: "", phone: "", password: "", role: "waiter" as StaffRole });

  const [editModalOpen, setEditModalOpen] = useState(false);
  const [editingStaff, setEditingStaff] = useState<StaffUser | null>(null);
  const [editForm, setEditForm] = useState({ name: "", phone: "", role: "waiter" as StaffRole });
  const [editSaving, setEditSaving] = useState(false);

  async function load() {
    setLoading(true);
    setError("");
    try {
      const [rows, tableRows] = await Promise.all([
        api.get<StaffUser[]>("/api/admin/staff"),
        // Tables endpoint requires admin/manager; a non-manager viewing this
        // page (if ever given access) just won't see the assignment column.
        api.get<RestaurantTable[]>("/api/admin/tables").catch(() => [])
      ]);
      setStaff(rows);
      setTables(tableRows);
    } catch (err) {
      setError(err instanceof ApiRequestError ? err.message : "Failed to load staff");
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    load();
  }, []);

  const visibleStaff = useMemo(() => {
    const q = search.trim().toLowerCase();
    return staff.filter((s) => {
      if (roleFilter && s.role !== roleFilter) return false;
      if (!q) return true;
      return s.name.toLowerCase().includes(q) || s.email.toLowerCase().includes(q);
    });
  }, [staff, search, roleFilter]);

  // A worker can have more than one table assigned (assigned_waiter_id lives
  // on the table, one-to-many from the staff side) — there was previously no
  // view anywhere that answered "which tables does this person have?", only
  // the reverse (Tables page shows one waiter per table).
  const tablesByWaiter = useMemo(() => {
    const map = new Map<string, RestaurantTable[]>();
    for (const t of tables) {
      if (!t.assigned_waiter_id) continue;
      const list = map.get(t.assigned_waiter_id) || [];
      list.push(t);
      map.set(t.assigned_waiter_id, list);
    }
    return map;
  }, [tables]);

  async function createStaff(e: FormEvent) {
    e.preventDefault();
    setSaving(true);
    setError("");
    try {
      const created = await api.post<StaffUser>("/api/admin/staff", form);
      setStaff((prev) => [created, ...prev]);
      setModalOpen(false);
      setForm({ name: "", email: "", phone: "", password: "", role: "waiter" });
      show(`${created.name} added to staff`);
    } catch (err) {
      const msg = err instanceof ApiRequestError ? err.message : "Failed to create staff member";
      setError(msg);
      show(msg, "error");
    } finally {
      setSaving(false);
    }
  }

  function openEditStaff(member: StaffUser) {
    setEditingStaff(member);
    setEditForm({ name: member.name, phone: member.phone || "", role: member.role });
    setEditModalOpen(true);
  }

  async function saveStaffEdit(e: FormEvent) {
    e.preventDefault();
    if (!editingStaff) return;
    setEditSaving(true);
    setError("");
    try {
      const updated = await api.patch<StaffUser>(`/api/admin/staff/${editingStaff.id}`, {
        name: editForm.name,
        phone: editForm.phone || undefined,
        role: editForm.role
      });
      setStaff((prev) => prev.map((s) => (s.id === updated.id ? updated : s)));
      setEditModalOpen(false);
      show("Staff member updated");
    } catch (err) {
      const msg = err instanceof ApiRequestError ? err.message : "Failed to update staff member";
      setError(msg);
      show(msg, "error");
    } finally {
      setEditSaving(false);
    }
  }

  async function toggleActive(member: StaffUser) {
    try {
      const updated = await api.patch<StaffUser>(`/api/admin/staff/${member.id}`, { isActive: !member.is_active });
      setStaff((prev) => prev.map((s) => (s.id === updated.id ? updated : s)));
      show(updated.is_active ? `${updated.name} activated` : `${updated.name} deactivated`, "info");
    } catch (err) {
      const msg = err instanceof ApiRequestError ? err.message : "Failed to update staff member";
      setError(msg);
      show(msg, "error");
    }
  }

  async function removeStaff(member: StaffUser) {
    const ok = await confirm({
      title: "Remove staff member",
      message: `Remove ${member.name}? They will lose access immediately. This cannot be undone.`,
      confirmLabel: "Remove",
      danger: true
    });
    if (!ok) return;
    try {
      await api.del(`/api/admin/staff/${member.id}`);
      setStaff((prev) => prev.filter((s) => s.id !== member.id));
      show(`${member.name} removed`);
    } catch (err) {
      const msg = err instanceof ApiRequestError ? err.message : "Failed to remove staff member";
      setError(msg);
      show(msg, "error");
    }
  }

  if (loading) return <Spinner />;

  return (
    <div className="space-y-6">
      <PageHeader
        title="Staff"
        subtitle={`${visibleStaff.length} of ${staff.length} team members`}
        action={<Button onClick={() => setModalOpen(true)}>+ Staff member</Button>}
      />

      {error && <ErrorBanner message={error} />}

      <div className="flex flex-wrap gap-2">
        <div className="relative w-64">
          <Search size={15} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" />
          <Input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search name or email…"
            className="pl-8"
          />
        </div>
        <Select value={roleFilter} onChange={(e) => setRoleFilter(e.target.value)} className="w-40">
          <option value="">All roles</option>
          {ROLES.map((r) => (
            <option key={r} value={r}>
              {r}
            </option>
          ))}
        </Select>
      </div>

      <Card>
        {visibleStaff.length === 0 ? (
          <EmptyState message={staff.length === 0 ? "No staff members yet" : "No staff match your filters"} />
        ) : (
          <Table>
            <thead>
              <tr className="border-b border-gray-100">
                <Th>Name</Th>
                <Th>Email</Th>
                <Th>Role</Th>
                <Th>Assigned tables</Th>
                <Th>Status</Th>
                <Th>Joined</Th>
                <Th right>Actions</Th>
              </tr>
            </thead>
            <tbody>
              {visibleStaff.map((member) => (
                <tr key={member.id} className="border-b border-gray-50 last:border-0 hover:bg-gray-50/60">
                  <Td className="font-medium text-gray-900">{member.name}</Td>
                  <Td className="text-gray-500">{member.email}</Td>
                  <Td className="capitalize">{member.role}</Td>
                  <Td className="text-gray-500">
                    {tablesByWaiter.has(member.id) ? (
                      <div className="flex flex-wrap gap-1">
                        {tablesByWaiter.get(member.id)!.map((t) => (
                          <span
                            key={t.id}
                            className="inline-flex items-center rounded-full bg-indigo-50 px-2 py-0.5 text-xs font-medium text-indigo-700"
                          >
                            Table {t.table_number}
                          </span>
                        ))}
                      </div>
                    ) : (
                      <span className="text-gray-300">—</span>
                    )}
                  </Td>
                  <Td>
                    <button onClick={() => toggleActive(member)} disabled={member.id === user?.id}>
                      <Badge status={member.is_active ? "completed" : "cancelled"} label={member.is_active ? "active" : "inactive"} />
                    </button>
                  </Td>
                  <Td className="text-gray-500">{formatDate(member.created_at)}</Td>
                  <Td right>
                    <div className="flex justify-end gap-2">
                      <Button variant="secondary" onClick={() => openEditStaff(member)}>
                        Edit
                      </Button>
                      <Button variant="danger" onClick={() => removeStaff(member)} disabled={member.id === user?.id}>
                        Remove
                      </Button>
                    </div>
                  </Td>
                </tr>
              ))}
            </tbody>
          </Table>
        )}
      </Card>

      <Modal open={modalOpen} onClose={() => setModalOpen(false)} title="New staff member">
        <form onSubmit={createStaff} className="space-y-4">
          <div>
            <Label>Full name</Label>
            <Input value={form.name} onChange={(e) => setForm((f) => ({ ...f, name: e.target.value }))} required autoFocus />
          </div>
          <div>
            <Label>Email</Label>
            <Input
              type="email"
              value={form.email}
              onChange={(e) => setForm((f) => ({ ...f, email: e.target.value }))}
              required
            />
          </div>
          <div>
            <Label>Phone</Label>
            <Input value={form.phone} onChange={(e) => setForm((f) => ({ ...f, phone: e.target.value }))} />
          </div>
          <div>
            <Label>Temporary password</Label>
            <Input
              type="password"
              minLength={6}
              value={form.password}
              onChange={(e) => setForm((f) => ({ ...f, password: e.target.value }))}
              required
            />
          </div>
          <div>
            <Label>Role</Label>
            <Select value={form.role} onChange={(e) => setForm((f) => ({ ...f, role: e.target.value as StaffRole }))}>
              {ROLES.map((r) => (
                <option key={r} value={r}>
                  {r}
                </option>
              ))}
            </Select>
          </div>
          <Button type="submit" className="w-full" loading={saving}>
            Add staff member
          </Button>
        </form>
      </Modal>

      <Modal open={editModalOpen} onClose={() => setEditModalOpen(false)} title={`Edit ${editingStaff?.name || "staff member"}`}>
        <form onSubmit={saveStaffEdit} className="space-y-4">
          <div>
            <Label>Full name</Label>
            <Input
              value={editForm.name}
              onChange={(e) => setEditForm((f) => ({ ...f, name: e.target.value }))}
              required
              autoFocus
            />
          </div>
          <div>
            <Label>Phone</Label>
            <Input value={editForm.phone} onChange={(e) => setEditForm((f) => ({ ...f, phone: e.target.value }))} />
          </div>
          <div>
            <Label>Role</Label>
            <Select
              value={editForm.role}
              onChange={(e) => setEditForm((f) => ({ ...f, role: e.target.value as StaffRole }))}
              disabled={editingStaff?.id === user?.id}
            >
              {ROLES.map((r) => (
                <option key={r} value={r}>
                  {r}
                </option>
              ))}
            </Select>
            {editingStaff?.id === user?.id && (
              <p className="mt-1 text-xs text-gray-400">You can’t change your own role.</p>
            )}
          </div>
          <Button type="submit" className="w-full" loading={editSaving}>
            Save changes
          </Button>
        </form>
      </Modal>
    </div>
  );
}
