export interface User {
  id: number;
  email: string;
  role: string;
  badge?: string;
  color?: string;
  label?: string;
}

export interface MenuItem {
  id: number;
  name: string;
  category: string;
  price: number;
  available: boolean;
  image_url?: string;
}

export interface Order {
  id: number;
  table_number: number;
  status: 'open' | 'preparing' | 'ready' | 'paid' | 'cancelled';
  notes?: string;
  discount_type?: 'percentage' | 'fixed';
  discount_value?: number;
  created_at: string;
  paid_at?: string;
  total?: number;
  items?: OrderItem[];
}

export interface OrderItem {
  id: number;
  order_id: number;
  menu_item_id: number;
  quantity: number;
  price_at_time: number;
  name?: string;
}

export interface DailyReport {
  summary: {
    total_orders: number;
    total_revenue: number;
  };
  categoryBreakdown: {
    category: string;
    revenue: number;
  }[];
  topItems: {
    name: string;
    total_quantity: number;
  }[];
}
