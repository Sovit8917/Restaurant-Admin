"use client";

import { ChangeEvent, FormEvent, useEffect, useRef, useState } from "react";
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
  const [qrUploading, setQrUploading] = useState(false);
  const [qrError, setQrError] = useState("");
  const fileInputRef = useRef<HTMLInputElement>(null);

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
        invoicePrefix: restaurant.invoice_prefix || "INV",
        upiId: restaurant.upi_id || ""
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

  async function onPickQr(e: ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file || !restaurant) return;
    setQrUploading(true);
    setQrError("");
    try {
      const fd = new FormData();
      fd.append("file", file);
      const updated = await api.post<Restaurant>("/api/admin/settings/payment-qr", fd, { isForm: true });
      setRestaurant(updated);
    } catch (err) {
      setQrError(err instanceof ApiRequestError ? err.message : "Failed to upload QR code");
    } finally {
      setQrUploading(false);
      if (fileInputRef.current) fileInputRef.current.value = "";
    }
  }

  async function removeQr() {
    if (!restaurant) return;
    setQrUploading(true);
    setQrError("");
    try {
      const updated = await api.del<Restaurant>("/api/admin/settings/payment-qr");
      setRestaurant(updated);
    } catch (err) {
      setQrError(err instanceof ApiRequestError ? err.message : "Failed to remove QR code");
    } finally {
      setQrUploading(false);
    }
  }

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

          <div className="border-t border-gray-100 pt-4">
            <h3 className="mb-3 text-sm font-semibold text-gray-900">Payment QR code</h3>
            <p className="mb-3 text-xs text-gray-400">
              Upload a photo of your restaurant's own UPI/PhonePe/Paytm/Google Pay QR code. Guests will
              see it on the bill in the customer app and can scan it with their own payment app to pay you
              directly — no payment gateway or transaction fees involved.
            </p>
            {qrError && <ErrorBanner message={qrError} />}
            <div className="flex items-center gap-4">
              {restaurant.payment_qr_url ? (
                <img
                  src={api.uploadUrl(restaurant.payment_qr_url)}
                  alt="Payment QR code"
                  className="h-28 w-28 rounded-lg border border-gray-200 object-contain"
                />
              ) : (
                <div className="flex h-28 w-28 items-center justify-center rounded-lg border border-dashed border-gray-300 text-center text-[11px] text-gray-400">
                  No QR code yet
                </div>
              )}
              {!readOnly && (
                <div className="flex flex-col gap-2">
                  <input
                    ref={fileInputRef}
                    type="file"
                    accept="image/png,image/jpeg,image/webp"
                    className="hidden"
                    onChange={onPickQr}
                  />
                  <Button type="button" onClick={() => fileInputRef.current?.click()} loading={qrUploading}>
                    {restaurant.payment_qr_url ? "Replace QR code" : "Upload QR code"}
                  </Button>
                  {restaurant.payment_qr_url && (
                    <button
                      type="button"
                      onClick={removeQr}
                      disabled={qrUploading}
                      className="text-xs font-medium text-red-600 hover:underline disabled:opacity-50"
                    >
                      Remove QR code
                    </button>
                  )}
                </div>
              )}
            </div>
            <div className="mt-4">
              <Label>UPI ID (optional)</Label>
              <Input
                value={restaurant.upi_id || ""}
                disabled={readOnly}
                placeholder="restaurant@upi"
                onChange={(e) => setRestaurant({ ...restaurant, upi_id: e.target.value })}
              />
              <p className="mt-1 text-[11px] text-gray-400">
                Shown alongside the QR code for guests who'd rather type it in manually.
              </p>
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
