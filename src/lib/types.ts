// Shared types mirroring the restaurant-backend API responses.

export type StaffRole = "admin" | "manager" | "waiter" | "kitchen";

export interface StaffUser {
  id: string;
  restaurant_id?: string;
  restaurantId?: string;
  name: string;
  email: string;
  phone?: string | null;
  role: StaffRole;
  is_active: boolean;
  created_at: string;
}

export interface LoginResponse {
  token: string;
  user: {
    id: string;
    name: string;
    email: string;
    role: StaffRole;
    restaurantId: string;
  };
}

export interface Restaurant {
  id: string;
  name: string;
  address?: string | null;
  phone?: string | null;
  logo_url?: string | null;
  currency: string;
  tax_percent: number;
  service_charge_percent: number;
  is_open: boolean;
  gstin?: string | null;
  fssai_number?: string | null;
  invoice_prefix?: string;
  payment_qr_url?: string | null;
  upi_id?: string | null;
}

export interface RestaurantTable {
  id: string;
  restaurant_id: string;
  table_number: string;
  seats: number;
  qr_token: string;
  status: "available" | "occupied" | "needs_cleaning" | "reserved";
  assigned_waiter_id?: string | null;
  assigned_waiter_name?: string | null;
  occupied_seats?: number;
}

export interface Category {
  id: string;
  restaurant_id: string;
  name: string;
  sort_order: number;
  is_active: boolean;
}

export interface AddonOption {
  id: string;
  group_id: string;
  name: string;
  price: number;
  is_available: boolean;
  sort_order: number;
}

export interface AddonGroup {
  id: string;
  item_id: string;
  name: string;
  required: boolean;
  min_select: number;
  max_select: number;
  sort_order: number;
  options: AddonOption[];
}

export interface MenuItem {
  id: string;
  restaurant_id: string;
  category_id: string | null;
  name: string;
  description?: string | null;
  price: number;
  is_veg: boolean;
  is_available: boolean;
  image_url?: string | null;
  sort_order: number;
  addonGroups?: AddonGroup[];
}

export type OrderStatus =
  | "pending"
  | "accepted"
  | "preparing"
  | "ready"
  | "served"
  | "completed"
  | "rejected"
  | "cancelled";

export interface OrderItem {
  id: string;
  order_id: string;
  item_name: string;
  quantity: number;
  unit_price: number;
  line_total: number;
  status: string;
  notes?: string | null;
}

export interface Order {
  id: string;
  restaurant_id: string;
  table_id: string;
  table_number?: string;
  status: OrderStatus;
  payment_status: "pending" | "paid" | "failed" | "refund_pending" | "refunded";
  payment_method?: string | null;
  subtotal: number;
  tax_amount: number;
  service_charge: number;
  discount?: number;
  tip_amount?: number;
  total: number;
  created_at: string;
  items?: OrderItem[];
}

export interface PaginatedOrders {
  data: Order[];
  page: number;
  pageSize: number;
  total: number;
}

export interface DashboardSnapshot {
  ordersToday: number;
  revenueToday: number;
  totalOrders: number;
  totalRevenue: number;
  statusBreakdown: Record<string, number>;
}

export interface SalesReport {
  range: { from: string; to: string };
  daily: { day: string; orders: number; revenue: number }[];
  topItems: { item_name: string; quantity_sold: number; revenue: number }[];
  paymentBreakdown: { payment_method: string; count: number; revenue: number }[];
  summary: {
    totalRevenue: number;
    totalOrders: number;
    avgOrderValue: number;
    uniqueCustomers: number;
    revenueGrowthPercent: number;
    orderGrowthPercent: number;
  };
}

export interface Customer {
  session_id: string;
  name: string | null;
  phone: string | null;
  email?: string | null;
  gst_number?: string | null;
  billing_address?: string | null;
  guest_count?: number;
  created_at: string;
  last_order_at?: string | null;
  table_number: string;
  order_count: number;
  total_spent: number;
  avg_order_value?: number;
}

export interface PaginatedCustomers {
  data: Customer[];
  page: number;
  pageSize: number;
  total: number;
}

export interface WaiterRequest {
  id: string;
  table_id: string;
  type: string;
  status: "pending" | "acknowledged" | "resolved";
  created_at: string;
}

export interface ApiError {
  error: string;
  message: string;
  details?: unknown;
}

// ---- Feedback ----
export interface OrderFeedback {
  id: string;
  order_id: string;
  order_number: string;
  table_number?: string | null;
  waiter_id?: string | null;
  waiter_name?: string | null;
  overall_rating: number;
  service_rating: number | null;
  food_rating: number | null;
  ambience_rating: number | null;
  comment: string | null;
  created_at: string;
}

export interface PaginatedFeedback {
  data: OrderFeedback[];
  page: number;
  pageSize: number;
  total: number;
}

export interface MenuItemFeedback {
  id: string;
  order_id: string;
  order_number: string;
  menu_item_id: string | null;
  menu_item_name: string | null;
  rating: number;
  comment: string | null;
  created_at: string;
}

export interface PaginatedMenuItemFeedback {
  data: MenuItemFeedback[];
  page: number;
  pageSize: number;
  total: number;
}

export interface FeedbackSummary {
  overall: {
    total: number;
    avg_overall: number | null;
    avg_service: number | null;
    avg_food: number | null;
    avg_ambience: number | null;
  };
  byWaiter: {
    waiter_id: string;
    waiter_name: string;
    feedback_count: number;
    avg_service_rating: number | null;
    avg_overall_rating: number | null;
  }[];
  byMenuItem: {
    menu_item_id: string;
    menu_item_name: string;
    feedback_count: number;
    avg_rating: number | null;
  }[];
  ratingDistribution: { overall_rating: number; count: number }[];
}
