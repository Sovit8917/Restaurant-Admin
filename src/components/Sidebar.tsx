"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import clsx from "clsx";
import {
  LayoutDashboard,
  ClipboardList,
  UtensilsCrossed,
  Armchair,
  Users,
  ChefHat,
  BarChart3,
  Settings,
  LogOut,
  Star,
  type LucideIcon
} from "lucide-react";
import { useAuth } from "@/lib/auth-context";
import { useRealtimeStatus } from "@/lib/useRealtime";

const NAV: { href: string; label: string; icon: LucideIcon; adminOnly?: boolean }[] = [
  { href: "/dashboard", label: "Dashboard", icon: LayoutDashboard },
  { href: "/orders", label: "Orders", icon: ClipboardList },
  { href: "/menu", label: "Menu", icon: UtensilsCrossed },
  { href: "/tables", label: "Tables", icon: Armchair },
  { href: "/customers", label: "Customers", icon: Users },
  { href: "/feedback", label: "Feedback", icon: Star },
  { href: "/staff", label: "Staff", icon: ChefHat, adminOnly: true },
  { href: "/reports", label: "Reports", icon: BarChart3 },
  { href: "/settings", label: "Settings", icon: Settings, adminOnly: true }
];

export default function Sidebar() {
  const pathname = usePathname();
  const { user, logout } = useAuth();
  const status = useRealtimeStatus();

  return (
    <aside className="flex h-screen w-64 shrink-0 flex-col border-r border-gray-100 bg-white">
      <div className="flex items-center gap-2.5 px-5 py-5">
        <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-indigo-600 text-sm font-bold text-white">
          R
        </div>
        <span className="text-sm font-semibold text-gray-900">Restaurant Admin</span>
      </div>

      <div className="mx-3 mb-2 flex items-center gap-1.5 rounded-lg bg-gray-50 px-2.5 py-1.5">
        <span
          className={clsx(
            "h-1.5 w-1.5 rounded-full",
            status === "connected" && "bg-emerald-500",
            status === "connecting" && "animate-pulse bg-amber-400",
            status === "disconnected" && "bg-red-400"
          )}
        />
        <span className="text-[11px] font-medium text-gray-500">
          {status === "connected" ? "Live" : status === "connecting" ? "Connecting…" : "Reconnecting…"}
        </span>
      </div>

      <nav className="flex-1 space-y-0.5 overflow-y-auto px-3">
        {NAV.filter((item) => !item.adminOnly || user?.role === "admin").map((item) => {
          const active = pathname === item.href || pathname.startsWith(item.href + "/");
          const Icon = item.icon;
          return (
            <Link
              key={item.href}
              href={item.href}
              className={clsx(
                "flex items-center gap-3 rounded-lg px-3 py-2 text-sm font-medium transition",
                active ? "bg-indigo-50 text-indigo-700" : "text-gray-500 hover:bg-gray-50 hover:text-gray-900"
              )}
            >
              <Icon size={17} strokeWidth={active ? 2.3 : 1.9} />
              {item.label}
            </Link>
          );
        })}
      </nav>

      <div className="border-t border-gray-100 p-3">
        <div className="mb-2 flex items-center gap-2.5 rounded-lg px-2 py-1.5">
          <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-gray-100 text-xs font-semibold text-gray-600">
            {user?.name?.slice(0, 1)?.toUpperCase()}
          </div>
          <div className="min-w-0">
            <p className="truncate text-sm font-medium text-gray-900">{user?.name}</p>
            <p className="truncate text-xs capitalize text-gray-400">{user?.role}</p>
          </div>
        </div>
        <button
          onClick={logout}
          className="flex w-full items-center gap-2 rounded-lg px-3 py-2 text-left text-sm font-medium text-gray-500 hover:bg-gray-50 hover:text-gray-900"
        >
          <LogOut size={16} />
          Log out
        </button>
      </div>
    </aside>
  );
}
