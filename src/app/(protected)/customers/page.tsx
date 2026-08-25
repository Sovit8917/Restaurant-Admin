"use client";

import { useEffect, useState } from "react";
import { api, ApiRequestError } from "@/lib/api";
import type { Customer } from "@/lib/types";
import { formatCurrency, formatDate } from "@/lib/format";
import { Card, EmptyState, ErrorBanner, PageHeader, Spinner, Table, Td, Th } from "@/components/ui";

export default function CustomersPage() {
  const [customers, setCustomers] = useState<Customer[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    api
      .get<Customer[]>("/api/admin/customers")
      .then(setCustomers)
      .catch((err) => setError(err instanceof ApiRequestError ? err.message : "Failed to load customers"))
      .finally(() => setLoading(false));
  }, []);

  if (loading) return <Spinner />;

  return (
    <div className="space-y-6">
      <PageHeader title="Customers" subtitle="Guest sessions from scanned tables" />

      {error && <ErrorBanner message={error} />}

      <Card>
        {customers.length === 0 ? (
          <EmptyState message="No customer sessions yet" />
        ) : (
          <Table>
            <thead>
              <tr className="border-b border-gray-100">
                <Th>Name</Th>
                <Th>Phone</Th>
                <Th>Table</Th>
                <Th>Orders</Th>
                <Th>Total spent</Th>
                <Th>First seen</Th>
              </tr>
            </thead>
            <tbody>
              {customers.map((c) => (
                <tr key={c.session_id} className="border-b border-gray-50 last:border-0 hover:bg-gray-50/60">
                  <Td className="font-medium text-gray-900">{c.name || "Guest"}</Td>
                  <Td className="text-gray-500">{c.phone || "—"}</Td>
                  <Td>Table {c.table_number}</Td>
                  <Td>{c.order_count}</Td>
                  <Td>{formatCurrency(c.total_spent)}</Td>
                  <Td className="text-gray-500">{formatDate(c.created_at)}</Td>
                </tr>
              ))}
            </tbody>
          </Table>
        )}
      </Card>
    </div>
  );
}
