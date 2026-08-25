"use client";

import { useEffect, useState } from "react";
import { Download, Minus, TrendingDown, TrendingUp } from "lucide-react";
import { api, ApiRequestError } from "@/lib/api";
import type { SalesReport } from "@/lib/types";
import { formatCurrency } from "@/lib/format";
import { Button, Card, ErrorBanner, Input, Label, PageHeader } from "@/components/ui";
import { useToast } from "@/components/Toast";
import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";

function isoDaysAgo(days: number) {
  return new Date(Date.now() - days * 86400000).toISOString().slice(0, 10);
}

const RANGE_PRESETS = [
  { label: "7D", days: 6 },
  { label: "30D", days: 29 },
  { label: "90D", days: 89 }
];

function GrowthBadge({ percent }: { percent: number }) {
  const rounded = Math.round(percent * 10) / 10;
  if (Math.abs(rounded) < 0.1) {
    return (
      <span className="inline-flex items-center gap-1 text-xs font-medium text-gray-400">
        <Minus size={12} /> flat
      </span>
    );
  }
  const positive = rounded > 0;
  return (
    <span
      className={`inline-flex items-center gap-1 text-xs font-medium ${positive ? "text-emerald-600" : "text-red-600"}`}
    >
      {positive ? <TrendingUp size={12} /> : <TrendingDown size={12} />}
      {positive ? "+" : ""}
      {rounded}% vs prior period
    </span>
  );
}

function ReportSkeleton() {
  return (
    <div className="space-y-6">
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {Array.from({ length: 4 }).map((_, i) => (
          <Card key={i} className="p-5">
            <div className="h-3.5 w-20 animate-pulse rounded bg-gray-100" />
            <div className="mt-3 h-7 w-28 animate-pulse rounded bg-gray-100" />
          </Card>
        ))}
      </div>
      <Card className="p-5">
        <div className="h-64 animate-pulse rounded-lg bg-gray-50" />
      </Card>
    </div>
  );
}

export default function ReportsPage() {
  const { show } = useToast();
  const [from, setFrom] = useState(isoDaysAgo(6));
  const [to, setTo] = useState(isoDaysAgo(0));
  const [report, setReport] = useState<SalesReport | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [exporting, setExporting] = useState(false);

  useEffect(() => {
    setLoading(true);
    setError("");
    api
      .get<SalesReport>(`/api/admin/reports/sales?from=${from}&to=${to}`)
      .then(setReport)
      .catch((err) => setError(err instanceof ApiRequestError ? err.message : "Failed to load report"))
      .finally(() => setLoading(false));
  }, [from, to]);

  function applyPreset(days: number) {
    setFrom(isoDaysAgo(days));
    setTo(isoDaysAgo(0));
  }

  async function exportCsv() {
    setExporting(true);
    try {
      await api.downloadFile(`/api/admin/reports/sales/export?from=${from}&to=${to}`, `sales-${from}-to-${to}.csv`);
    } catch (err) {
      show(err instanceof ApiRequestError ? err.message : "Export failed", "error");
    } finally {
      setExporting(false);
    }
  }

  return (
    <div className="space-y-6">
      <PageHeader
        title="Reports"
        subtitle="Sales performance for the selected range"
        action={
          <div className="flex flex-wrap items-end gap-3">
            <div className="flex gap-1.5">
              {RANGE_PRESETS.map((p) => (
                <Button key={p.label} variant="secondary" onClick={() => applyPreset(p.days)}>
                  {p.label}
                </Button>
              ))}
            </div>
            <div>
              <Label>From</Label>
              <Input type="date" value={from} onChange={(e) => setFrom(e.target.value)} />
            </div>
            <div>
              <Label>To</Label>
              <Input type="date" value={to} onChange={(e) => setTo(e.target.value)} />
            </div>
            <Button variant="secondary" onClick={exportCsv} loading={exporting}>
              <Download size={15} className="mr-1.5 inline" /> Export CSV
            </Button>
          </div>
        }
      />

      {error && <ErrorBanner message={error} />}

      {loading ? (
        <ReportSkeleton />
      ) : report ? (
        <>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <Card className="p-5">
              <p className="text-sm font-medium text-gray-500">Total revenue</p>
              <p className="mt-2 text-2xl font-semibold tracking-tight text-gray-900">
                {formatCurrency(report.summary.totalRevenue)}
              </p>
              <div className="mt-1">
                <GrowthBadge percent={report.summary.revenueGrowthPercent} />
              </div>
            </Card>
            <Card className="p-5">
              <p className="text-sm font-medium text-gray-500">Orders</p>
              <p className="mt-2 text-2xl font-semibold tracking-tight text-gray-900">{report.summary.totalOrders}</p>
              <div className="mt-1">
                <GrowthBadge percent={report.summary.orderGrowthPercent} />
              </div>
            </Card>
            <Card className="p-5">
              <p className="text-sm font-medium text-gray-500">Avg. order value</p>
              <p className="mt-2 text-2xl font-semibold tracking-tight text-gray-900">
                {formatCurrency(report.summary.avgOrderValue)}
              </p>
            </Card>
            <Card className="p-5">
              <p className="text-sm font-medium text-gray-500">Unique customers</p>
              <p className="mt-2 text-2xl font-semibold tracking-tight text-gray-900">{report.summary.uniqueCustomers}</p>
            </Card>
          </div>

          <Card className="p-5">
            <h2 className="mb-4 text-sm font-semibold text-gray-900">Daily revenue</h2>
            <div className="h-64">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={report.daily}>
                  <CartesianGrid strokeDasharray="3 3" vertical={false} />
                  <XAxis dataKey="day" tick={{ fontSize: 12 }} />
                  <YAxis tick={{ fontSize: 12 }} />
                  <Tooltip formatter={(v) => formatCurrency(Number(v))} />
                  <Bar dataKey="revenue" fill="#111827" radius={[4, 4, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </Card>

          <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
            <Card className="p-5">
              <h2 className="mb-4 text-sm font-semibold text-gray-900">Top items</h2>
              {report.topItems.length === 0 ? (
                <p className="text-sm text-gray-400">No data for this range</p>
              ) : (
                <ul className="space-y-2">
                  {report.topItems.map((item) => (
                    <li key={item.item_name} className="flex items-center justify-between text-sm">
                      <span className="text-gray-700">{item.item_name}</span>
                      <span className="text-gray-500">
                        {item.quantity_sold}× — {formatCurrency(item.revenue)}
                      </span>
                    </li>
                  ))}
                </ul>
              )}
            </Card>

            <Card className="p-5">
              <h2 className="mb-4 text-sm font-semibold text-gray-900">Payment methods</h2>
              {report.paymentBreakdown.length === 0 ? (
                <p className="text-sm text-gray-400">No payments for this range</p>
              ) : (
                <ul className="space-y-2">
                  {report.paymentBreakdown.map((p) => (
                    <li key={p.payment_method} className="flex items-center justify-between text-sm">
                      <span className="capitalize text-gray-700">{p.payment_method || "unspecified"}</span>
                      <span className="text-gray-500">
                        {p.count} orders — {formatCurrency(p.revenue)}
                      </span>
                    </li>
                  ))}
                </ul>
              )}
            </Card>
          </div>
        </>
      ) : null}
    </div>
  );
}
