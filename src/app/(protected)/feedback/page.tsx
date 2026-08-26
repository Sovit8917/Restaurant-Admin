"use client";

import { useEffect, useState } from "react";
import { MessageSquare, Star } from "lucide-react";
import { api, ApiRequestError } from "@/lib/api";
import type { FeedbackSummary, OrderFeedback, PaginatedFeedback } from "@/lib/types";
import { formatDate } from "@/lib/format";
import { Card, EmptyState, ErrorBanner, PageHeader, Select, StatCard, Table, Td, Th } from "@/components/ui";

function formatRating(value: number | null, digits = 1) {
  if (value == null) return "—";
  const numericValue = Number(value);
  return Number.isFinite(numericValue) ? numericValue.toFixed(digits) : "—";
}

function Stars({ value }: { value: number | null }) {
  const numericValue = value == null ? null : Number(value);
  if (numericValue == null || !Number.isFinite(numericValue)) {
    return <span className="text-xs text-gray-300">—</span>;
  }
  return (
    <span className="inline-flex items-center gap-0.5">
      {[1, 2, 3, 4, 5].map((n) => (
        <Star
          key={n}
          size={14}
          className={n <= Math.round(numericValue) ? "fill-amber-400 text-amber-400" : "text-gray-200"}
        />
      ))}
      <span className="ml-1 text-xs text-gray-500">{formatRating(numericValue)}</span>
    </span>
  );
}

function RowSkeleton() {
  return (
    <tr className="border-b border-gray-50 last:border-0">
      {Array.from({ length: 5 }).map((_, i) => (
        <Td key={i}>
          <div className="h-3.5 w-full max-w-[110px] animate-pulse rounded bg-gray-100" />
        </Td>
      ))}
    </tr>
  );
}

export default function FeedbackPage() {
  const [summary, setSummary] = useState<FeedbackSummary | null>(null);
  const [list, setList] = useState<PaginatedFeedback | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [minRating, setMinRating] = useState("");
  const [page, setPage] = useState(1);
  const pageSize = 20;

  useEffect(() => {
    api.get<FeedbackSummary>("/api/admin/feedback/summary").catch(() => null).then((res) => {
      if (res) setSummary(res);
    });
  }, []);

  useEffect(() => {
    setLoading(true);
    setError("");
    const qs = new URLSearchParams({ page: String(page), pageSize: String(pageSize) });
    if (minRating) qs.set("minRating", minRating);

    api
      .get<PaginatedFeedback>(`/api/admin/feedback?${qs.toString()}`)
      .then(setList)
      .catch((e) => setError(e instanceof ApiRequestError ? e.message : "Failed to load feedback"))
      .finally(() => setLoading(false));
  }, [page, minRating]);

  const totalPages = list ? Math.max(1, Math.ceil(list.total / pageSize)) : 1;

  return (
    <div className="space-y-6">
      <PageHeader title="Feedback" subtitle="What guests are saying about their visits" />

      {summary && (
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <StatCard
            label="Overall rating"
            value={formatRating(summary.overall.avg_overall, 2)}
            sub={`${summary.overall.total} responses`}
            icon={Star}
          />
          <StatCard
            label="Service"
            value={formatRating(summary.overall.avg_service, 2)}
            icon={Star}
          />
          <StatCard
            label="Food"
            value={formatRating(summary.overall.avg_food, 2)}
            icon={Star}
          />
          <StatCard
            label="Ambience"
            value={formatRating(summary.overall.avg_ambience, 2)}
            icon={Star}
          />
        </div>
      )}

      {summary && (summary.byWaiter.length > 0 || summary.byMenuItem.length > 0) && (
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
          {summary.byWaiter.length > 0 && (
            <Card className="p-5">
              <h3 className="mb-3 text-sm font-semibold text-gray-800">By waiter</h3>
              <div className="space-y-2">
                {summary.byWaiter.map((w) => (
                  <div key={w.waiter_id} className="flex items-center justify-between text-sm">
                    <span className="text-gray-700">{w.waiter_name}</span>
                    <div className="flex items-center gap-3">
                      <span className="text-xs text-gray-400">{w.feedback_count} ratings</span>
                      <Stars value={w.avg_service_rating} />
                    </div>
                  </div>
                ))}
              </div>
            </Card>
          )}
          {summary.byMenuItem.length > 0 && (
            <Card className="p-5">
              <h3 className="mb-3 text-sm font-semibold text-gray-800">Top-rated dishes</h3>
              <div className="space-y-2">
                {summary.byMenuItem.slice(0, 8).map((m) => (
                  <div key={m.menu_item_id} className="flex items-center justify-between text-sm">
                    <span className="truncate text-gray-700">{m.menu_item_name}</span>
                    <div className="flex items-center gap-3">
                      <span className="text-xs text-gray-400">{m.feedback_count}</span>
                      <Stars value={m.avg_rating} />
                    </div>
                  </div>
                ))}
              </div>
            </Card>
          )}
        </div>
      )}

      <Card className="p-5">
        <div className="mb-4 flex items-center justify-between gap-3">
          <h3 className="text-sm font-semibold text-gray-800">Recent feedback</h3>
          <Select
            value={minRating}
            onChange={(e) => {
              setPage(1);
              setMinRating(e.target.value);
            }}
            className="w-40"
          >
            <option value="">All ratings</option>
            <option value="4">4+ stars</option>
            <option value="3">3+ stars</option>
            <option value="1">1+ stars</option>
          </Select>
        </div>

        {error && <ErrorBanner message={error} />}

        <Table>
          <thead>
            <tr>
              <Th>Order</Th>
              <Th>Overall</Th>
              <Th>Service</Th>
              <Th>Food</Th>
              <Th>Comment</Th>
            </tr>
          </thead>
          <tbody>
            {loading &&
              Array.from({ length: 5 }).map((_, i) => <RowSkeleton key={i} />)}
            {!loading && list?.data.length === 0 && (
              <tr>
                <td colSpan={5}>
                  <EmptyState message="No feedback yet" icon={MessageSquare} />
                </td>
              </tr>
            )}
            {!loading &&
              list?.data.map((row: OrderFeedback) => (
                <tr key={row.id} className="border-b border-gray-50 last:border-0">
                  <Td>
                    <div className="text-sm font-medium text-gray-800">#{row.order_number}</div>
                    <div className="text-xs text-gray-400">{formatDate(row.created_at)}</div>
                  </Td>
                  <Td>
                    <Stars value={row.overall_rating} />
                  </Td>
                  <Td>
                    <Stars value={row.service_rating} />
                  </Td>
                  <Td>
                    <Stars value={row.food_rating} />
                  </Td>
                  <Td className="max-w-xs">
                    <span className="line-clamp-2 text-sm text-gray-600">{row.comment || "—"}</span>
                  </Td>
                </tr>
              ))}
          </tbody>
        </Table>

        {list && list.total > pageSize && (
          <div className="mt-4 flex items-center justify-between text-sm text-gray-500">
            <span>
              Page {list.page} of {totalPages}
            </span>
            <div className="flex gap-2">
              <button
                disabled={page <= 1}
                onClick={() => setPage((p) => Math.max(1, p - 1))}
                className="rounded-lg border border-gray-200 px-3 py-1 disabled:opacity-40"
              >
                Prev
              </button>
              <button
                disabled={page >= totalPages}
                onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                className="rounded-lg border border-gray-200 px-3 py-1 disabled:opacity-40"
              >
                Next
              </button>
            </div>
          </div>
        )}
      </Card>
    </div>
  );
}
