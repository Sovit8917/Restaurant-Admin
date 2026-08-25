"use client";

import { useEffect, useState } from "react";
import { ClipboardList, Wallet, Package, TrendingUp } from "lucide-react";
import { api, ApiRequestError } from "@/lib/api";
import type { DashboardSnapshot } from "@/lib/types";
import { formatCurrency } from "@/lib/format";
import { Card, ErrorBanner, PageHeader, Spinner, StatCard } from "@/components/ui";
import Badge from "@/components/Badge";

export default function DashboardPage() {
  const [data, setData] = useState<DashboardSnapshot | null>(null);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    api
      .get<DashboardSnapshot>("/api/admin/dashboard")
      .then(setData)
      .catch((err) => setError(err instanceof ApiRequestError ? err.message : "Failed to load dashboard"))
      .finally(() => setLoading(false));
  }, []);

  if (loading) return <Spinner />;
  if (error) return <ErrorBanner message={error} />;
  if (!data) return null;

  return (
    <div className="space-y-6">
      <PageHeader title="Dashboard" subtitle="Today's snapshot of your restaurant" />

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <StatCard label="Orders today" value={data.ordersToday} icon={ClipboardList} />
        <StatCard label="Revenue today" value={formatCurrency(data.revenueToday)} icon={Wallet} />
        <StatCard label="Total orders" value={data.totalOrders} sub="All time" icon={Package} />
        <StatCard label="Total revenue" value={formatCurrency(data.totalRevenue)} sub="All time" icon={TrendingUp} />
      </div>

      <Card className="p-5">
        <h2 className="mb-4 text-sm font-semibold text-gray-900">Order status breakdown (today)</h2>
        <div className="flex flex-wrap gap-3">
          {Object.entries(data.statusBreakdown).map(([status, count]) => (
            <div key={status} className="flex items-center gap-2 rounded-lg border border-gray-100 px-3 py-2">
              <Badge status={status} />
              <span className="text-sm font-semibold text-gray-900">{count}</span>
            </div>
          ))}
        </div>
      </Card>
    </div>
  );
}
