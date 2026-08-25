"use client";

import { FormEvent, useEffect, useState } from "react";
import { api, ApiRequestError } from "@/lib/api";
import type { Restaurant } from "@/lib/types";
import { Button, Card, ErrorBanner, Input, Label, PageHeader, SuccessBanner, Spinner } from "@/components/ui";
import { useAuth } from "@/lib/auth-context";

export default function SettingsPage() {
  const { user } = useAuth();
  const [restaurant, setRestaurant] = useState<Restaurant | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [saved, setSaved] = useState(false);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    api
      .get<Restaurant>("/api/admin/settings")
      .then(setRestaurant)
      .catch((err) => setError(err instanceof ApiRequestError ? err.message : "Failed to load settings"))
      .finally(() => setLoading(false));
  }, []);

  async function save(e: FormEvent) {
    e.preventDefault();
    if (!restaurant) return;
    setSaving(true);
    setError("");
    setSaved(false);
    try {
      const updated = await api.patch<Restaurant>("/api/admin/settings", {
        name: restaurant.name,
        address: restaurant.address,
        phone: restaurant.phone,
        currency: restaurant.currency,
        taxPercent: Number(restaurant.tax_percent),
        serviceChargePercent: Number(restaurant.service_charge_percent),
        isOpen: restaurant.is_open,
        gstin: restaurant.gstin || "",
        fssaiNumber: restaurant.fssai_number || "",
        invoicePrefix: restaurant.invoice_prefix || "INV"
      });
      setRestaurant(updated);
      setSaved(true);
    } catch (err) {
      setError(err instanceof ApiRequestError ? err.message : "Failed to save settings");
    } finally {
      setSaving(false);
    }
  }

  if (loading) return <Spinner />;
  if (!restaurant) return <ErrorBanner message={error || "Restaurant not found"} />;

  const readOnly = user?.role !== "admin";

  return (
    <div className="max-w-2xl space-y-6">
      <PageHeader title="Settings" subtitle="Restaurant profile & billing configuration" />

      {error && <ErrorBanner message={error} />}
      {saved && <SuccessBanner message="Settings saved" />}

      <Card className="p-6">
        <form onSubmit={save} className="space-y-4">
          <div>
            <Label>Restaurant name</Label>
            <Input
              value={restaurant.name}
              disabled={readOnly}
              onChange={(e) => setRestaurant({ ...restaurant, name: e.target.value })}
            />
          </div>
          <div>
            <Label>Address</Label>
            <Input
              value={restaurant.address || ""}
              disabled={readOnly}
              onChange={(e) => setRestaurant({ ...restaurant, address: e.target.value })}
            />
          </div>
          <div>
            <Label>Phone</Label>
            <Input
              value={restaurant.phone || ""}
              disabled={readOnly}
              onChange={(e) => setRestaurant({ ...restaurant, phone: e.target.value })}
            />
          </div>
          <div className="grid grid-cols-3 gap-3">
            <div>
              <Label>Currency</Label>
              <Input
                value={restaurant.currency}
                disabled={readOnly}
                onChange={(e) => setRestaurant({ ...restaurant, currency: e.target.value })}
              />
            </div>
            <div>
              <Label>Tax %</Label>
              <Input
                type="number"
                min={0}
                max={100}
                value={restaurant.tax_percent}
                disabled={readOnly}
                onChange={(e) => setRestaurant({ ...restaurant, tax_percent: Number(e.target.value) })}
              />
            </div>
            <div>
              <Label>Service charge %</Label>
              <Input
                type="number"
                min={0}
                max={100}
                value={restaurant.service_charge_percent}
                disabled={readOnly}
                onChange={(e) => setRestaurant({ ...restaurant, service_charge_percent: Number(e.target.value) })}
              />
            </div>
          </div>

          <div className="border-t border-gray-100 pt-4">
            <h3 className="mb-3 text-sm font-semibold text-gray-900">Tax invoice details</h3>
            <p className="mb-3 text-xs text-gray-400">
              Shown on printed bills. Add a GSTIN to switch bill PDFs from a plain receipt to a proper GST tax invoice
              with CGST/SGST split automatically.
            </p>
            <div className="grid grid-cols-3 gap-3">
              <div>
                <Label>GSTIN</Label>
                <Input
                  value={restaurant.gstin || ""}
                  disabled={readOnly}
                  placeholder="22AAAAA0000A1Z5"
                  onChange={(e) => setRestaurant({ ...restaurant, gstin: e.target.value })}
                />
              </div>
              <div>
                <Label>FSSAI number</Label>
                <Input
                  value={restaurant.fssai_number || ""}
                  disabled={readOnly}
                  onChange={(e) => setRestaurant({ ...restaurant, fssai_number: e.target.value })}
                />
              </div>
              <div>
                <Label>Invoice prefix</Label>
                <Input
                  value={restaurant.invoice_prefix || ""}
                  disabled={readOnly}
                  placeholder="INV"
                  onChange={(e) => setRestaurant({ ...restaurant, invoice_prefix: e.target.value })}
                />
              </div>
            </div>
          </div>

          <label className="flex items-center gap-2 text-sm text-gray-700">
            <input
              type="checkbox"
              disabled={readOnly}
              checked={restaurant.is_open}
              onChange={(e) => setRestaurant({ ...restaurant, is_open: e.target.checked })}
            />
            Restaurant is currently open for orders
          </label>

          {!readOnly && (
            <Button type="submit" loading={saving}>
              Save changes
            </Button>
          )}
          {readOnly && <p className="text-xs text-gray-400">Only admins can edit restaurant settings.</p>}
        </form>
      </Card>
    </div>
  );
}
