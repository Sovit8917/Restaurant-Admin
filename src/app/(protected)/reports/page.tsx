"use client";

import { useEffect, useState } from "react";
import { api, ApiRequestError } from "@/lib/api";
import type { SalesReport } from "@/lib/types";
import { formatCurrency } from "@/lib/format";
import { Card, ErrorBanner, Input, Label, PageHeader, Spinner } from "@/components/ui";
import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";

function isoDaysAgo(days: number) {
  return new Date(Date.now() - days * 86400000).toISOString().slice(0, 10);
}

export default function ReportsPage() {
  const [from, setFrom] = useState(isoDaysAgo(6));
  const [to, setTo] = useState(isoDaysAgo(0));
  const [report, setReport] = useState<SalesReport | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    setLoading(true);
    setError("");
    api
      .get<SalesReport>(`/api/admin/reports/sales?from=${from}&to=${to}`)
      .then(setReport)
      .catch((err) => setError(err instanceof ApiRequestError ? err.message : "Failed to load report"))
      .finally(() => setLoading(false));
  }, [from, to]);

  return (
    <div className="space-y-6">
      <PageHeader
        title="Reports"
        subtitle="Sales performance for the selected range"
        action={
          <div className="flex gap-3">
            <div>
              <Label>From</Label>
              <Input type="date" value={from} onChange={(e) => setFrom(e.target.value)} />
            </div>
            <div>
              <Label>To</Label>
              <Input type="date" value={to} onChange={(e) => setTo(e.target.value)} />
            </div>
          </div>
        }
      />

      {error && <ErrorBanner message={error} />}
      {loading ? (
        <Spinner />
      ) : report ? (
        <>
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
