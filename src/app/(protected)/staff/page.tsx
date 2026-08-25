"use client";

import { FormEvent, useEffect, useState } from "react";
import { api, ApiRequestError } from "@/lib/api";
import type { StaffRole, StaffUser } from "@/lib/types";
import { formatDate } from "@/lib/format";
import { Button, Card, EmptyState, ErrorBanner, Input, Label, Modal, PageHeader, Select, Spinner, Table, Td, Th } from "@/components/ui";
import Badge from "@/components/Badge";
import { useAuth } from "@/lib/auth-context";

const ROLES: StaffRole[] = ["admin", "manager", "waiter", "kitchen"];

export default function StaffPage() {
  const { user } = useAuth();
  const [staff, setStaff] = useState<StaffUser[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [modalOpen, setModalOpen] = useState(false);
  const [saving, setSaving] = useState(false);
  const [form, setForm] = useState({ name: "", email: "", phone: "", password: "", role: "waiter" as StaffRole });

  async function load() {
    setLoading(true);
    setError("");
    try {
      const rows = await api.get<StaffUser[]>("/api/admin/staff");
      setStaff(rows);
    } catch (err) {
      setError(err instanceof ApiRequestError ? err.message : "Failed to load staff");
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    load();
  }, []);

  async function createStaff(e: FormEvent) {
    e.preventDefault();
    setSaving(true);
    setError("");
    try {
      const created = await api.post<StaffUser>("/api/admin/staff", form);
      setStaff((prev) => [created, ...prev]);
      setModalOpen(false);
      setForm({ name: "", email: "", phone: "", password: "", role: "waiter" });
    } catch (err) {
      setError(err instanceof ApiRequestError ? err.message : "Failed to create staff member");
    } finally {
      setSaving(false);
    }
  }

  async function toggleActive(member: StaffUser) {
    try {
      const updated = await api.patch<StaffUser>(`/api/admin/staff/${member.id}`, { isActive: !member.is_active });
      setStaff((prev) => prev.map((s) => (s.id === updated.id ? updated : s)));
    } catch (err) {
      setError(err instanceof ApiRequestError ? err.message : "Failed to update staff member");
    }
  }

  async function removeStaff(member: StaffUser) {
    if (!confirm(`Remove ${member.name}?`)) return;
    try {
      await api.del(`/api/admin/staff/${member.id}`);
      setStaff((prev) => prev.filter((s) => s.id !== member.id));
    } catch (err) {
      setError(err instanceof ApiRequestError ? err.message : "Failed to remove staff member");
    }
  }

  if (loading) return <Spinner />;

  return (
    <div className="space-y-6">
      <PageHeader
        title="Staff"
        subtitle={`${staff.length} team members`}
        action={<Button onClick={() => setModalOpen(true)}>+ Staff member</Button>}
      />

      {error && <ErrorBanner message={error} />}

      <Card>
        {staff.length === 0 ? (
          <EmptyState message="No staff members yet" />
        ) : (
          <Table>
            <thead>
              <tr className="border-b border-gray-100">
                <Th>Name</Th>
                <Th>Email</Th>
                <Th>Role</Th>
                <Th>Status</Th>
                <Th>Joined</Th>
                <Th right>Actions</Th>
              </tr>
            </thead>
            <tbody>
              {staff.map((member) => (
                <tr key={member.id} className="border-b border-gray-50 last:border-0 hover:bg-gray-50/60">
                  <Td className="font-medium text-gray-900">{member.name}</Td>
                  <Td className="text-gray-500">{member.email}</Td>
                  <Td className="capitalize">{member.role}</Td>
                  <Td>
                    <button onClick={() => toggleActive(member)} disabled={member.id === user?.id}>
                      <Badge status={member.is_active ? "completed" : "cancelled"} label={member.is_active ? "active" : "inactive"} />
                    </button>
                  </Td>
                  <Td className="text-gray-500">{formatDate(member.created_at)}</Td>
                  <Td right>
                    <Button variant="danger" onClick={() => removeStaff(member)} disabled={member.id === user?.id}>
                      Remove
                    </Button>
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
    </div>
  );
}
