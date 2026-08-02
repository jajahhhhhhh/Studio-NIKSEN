import React, { useState, useEffect, useRef } from 'react';
import { 
  Beer, 
  Utensils, 
  ClipboardList, 
  BarChart3, 
  Plus, 
  Minus, 
  Trash2, 
  CheckCircle2, 
  Receipt,
  Search,
  Settings,
  X,
  Image as ImageIcon,
  Upload,
  Sparkles,
  MapPin,
  MessageSquare,
  Send,
  Loader2,
  Globe,
  Star,
  AlertTriangle,
  ShieldCheck,
  Lock,
  ShieldAlert,
  User,
  Shield
} from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import ReactMarkdown from 'react-markdown';
import { GoogleGenAI } from "@google/genai";
import { MenuItem, Order, DailyReport } from './types';
import { useAuth } from './context/AuthContext';
import LoginPage from './pages/LoginPage';
import { LogOut } from 'lucide-react';
import { PaymentModal } from './components/PaymentModal';
const App: React.FC = () => {
  const { user, loading: authLoading, logout } = useAuth();
  const [activeTab, setActiveTab] = useState<'menu' | 'orders' | 'reports' | 'manage' | 'intelligence' | 'reviews'>('menu');
  const [menuItems, setMenuItems] = useState<MenuItem[]>([]);
  const [orders, setOrders] = useState<Order[]>([]);
  const [currentOrder, setCurrentOrder] = useState<{ 
    table: number; 
    items: { item: MenuItem; quantity: number }[]; 
    notes: string;
    discountType: 'percentage' | 'fixed';
    discountValue: number;
  }>({
    table: 1,
    items: [],
    notes: '',
    discountType: 'percentage',
    discountValue: 0
  });
  const [showReceipt, setShowReceipt] = useState<Order | null>(null);
  const [showConfirmOrder, setShowConfirmOrder] = useState(false);
  const [paymentOrderId, setPaymentOrderId] = useState<number | null>(null);
  const [report, setReport] = useState<DailyReport | null>(null);
  const [securityAgents, setSecurityAgents] = useState([
    { id: 'securitycenter', name: 'Security Center', role: 'roles/securitycenter.serviceAgent', status: 'active', description: 'Core security monitoring and management.' },
    { id: 'containerthreat', name: 'Container Threat Detection', role: 'roles/containerthreatdetection.serviceAgent', status: 'active', description: 'Monitors GKE clusters for suspicious activity.' },
    { id: 'dspm', name: 'Data Security Posture (DSPM)', role: 'roles/dspm.serviceAgent', status: 'active', description: 'Discovers and protects sensitive data assets.' },
    { id: 'compliance', name: 'Cloud Security Compliance', role: 'roles/cloudsecuritycompliance.serviceAgent', status: 'active', description: 'Monitors compliance against industry standards.' }
  ]);
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedCategory, setSelectedCategory] = useState<string>('All');
  
  // Management state
  const [newItem, setNewItem] = useState({ name: '', category: 'Beers', price: '', image_url: '' });
  const [editingItem, setEditingItem] = useState<MenuItem | null>(null);
  const [itemToDelete, setItemToDelete] = useState<MenuItem | null>(null);
  const [settings, setSettings] = useState<Record<string, string>>({});
  const [googleConfigStatus, setGoogleConfigStatus] = useState<{ isConfigured: boolean, clientId: string | null }>({ isConfigured: false, clientId: null });
  const categories = ['All', ...Array.from(new Set(menuItems.map(i => i.category)))];

  useEffect(() => {
    if (user) {
      fetchMenu();
      fetchOrders();
      fetchSettings();
      fetchGoogleStatus();
    }
  }, [user]);

  const isAdmin = user?.role === 'owner' || user?.role === 'manager';

  const fetchSettings = async () => {
    try {
      const res = await fetch('/api/settings');
      if (res.ok) {
        const data = await res.json();
        setSettings(data);
      }
    } catch (error) {
      console.error("Error fetching settings:", error);
    }
  };

  const fetchGoogleStatus = async () => {
    try {
      const res = await fetch('/api/auth/google/status');
      if (res.ok) {
        const data = await res.json();
        setGoogleConfigStatus(data);
      }
    } catch (error) {
      console.error("Error fetching google status:", error);
    }
  };

  useEffect(() => {
    const handleMessage = (event: MessageEvent) => {
      if (event.data?.type === 'OAUTH_AUTH_SUCCESS') {
        fetchSettings();
      }
    };
    window.addEventListener('message', handleMessage);
    return () => window.removeEventListener('message', handleMessage);
  }, []);

  const handleConnectGoogle = async () => {
    try {
      const response = await fetch('/api/auth/google/url');
      if (!response.ok) throw new Error('Failed to get auth URL');
      const { url } = await response.json();
      window.open(url, 'google_oauth', 'width=600,height=700');
    } catch (error) {
      console.error('OAuth error:', error);
      alert('Failed to connect to Google. Please check your configuration.');
    }
  };

  const fetchMenu = async () => {
    const res = await fetch('/api/menu');
    const data = await res.json();
    setMenuItems(data.map((i: any) => ({ ...i, available: !!i.available })));
  };

  const fetchOrders = async () => {
    const res = await fetch('/api/orders');
    const data = await res.json();
    setOrders(data);
  };

  const fetchReport = async () => {
    const res = await fetch('/api/reports/daily');
    const data = await res.json();
    setReport(data);
  };

  const handleSaveItem = async (e: React.FormEvent) => {
    e.preventDefault();
    const url = editingItem ? `/api/menu/${editingItem.id}` : '/api/menu';
    const method = editingItem ? 'PATCH' : 'POST';
    
    const res = await fetch(url, {
      method,
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ ...newItem, price: parseFloat(newItem.price) })
    });
    
    if (res.ok) {
      setNewItem({ name: '', category: 'Beers', price: '', image_url: '' });
      setEditingItem(null);
      fetchMenu();
    }
  };

  const handleImageUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      const reader = new FileReader();
      reader.onloadend = () => {
        setNewItem(prev => ({ ...prev, image_url: reader.result as string }));
      };
      reader.readAsDataURL(file);
    }
  };

  const startEdit = (item: MenuItem) => {
    setEditingItem(item);
    setNewItem({
      name: item.name,
      category: item.category,
      price: item.price.toString(),
      image_url: item.image_url || ''
    });
    setActiveTab('manage');
  };

  const cancelEdit = () => {
    setEditingItem(null);
    setNewItem({ name: '', category: 'Beers', price: '', image_url: '' });
  };

  const confirmDelete = async () => {
    if (!itemToDelete) return;
    try {
      const res = await fetch(`/api/menu/${itemToDelete.id}`, { method: 'DELETE' });
      if (res.ok) {
        setMenuItems(prev => prev.filter(item => item.id !== itemToDelete.id));
        if (editingItem?.id === itemToDelete.id) {
          cancelEdit();
        }
      }
    } catch (error) {
      console.error("Failed to delete item:", error);
    } finally {
      setItemToDelete(null);
    }
  };

  const toggleAvailability = async (item: MenuItem) => {
    const res = await fetch(`/api/menu/${item.id}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ available: !item.available })
    });
    if (res.ok) fetchMenu();
  };

  const addToOrder = (item: MenuItem) => {
    setCurrentOrder(prev => {
      const existing = prev.items.find(i => i.item.id === item.id);
      if (existing) {
        return {
          ...prev,
          items: prev.items.map(i => i.item.id === item.id ? { ...i, quantity: i.quantity + 1 } : i)
        };
      }
      return { ...prev, items: [...prev.items, { item, quantity: 1 }] };
    });
  };

  const removeFromOrder = (itemId: number) => {
    setCurrentOrder(prev => ({
      ...prev,
      items: prev.items.map(i => i.item.id === itemId ? { ...i, quantity: Math.max(0, i.quantity - 1) } : i).filter(i => i.quantity > 0)
    }));
  };

  const submitOrder = async () => {
    if (currentOrder.items.length === 0) return;
    setShowConfirmOrder(true);
  };

  const confirmAndSubmitOrder = async () => {
    const res = await fetch('/api/orders', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        table_number: currentOrder.table,
        notes: currentOrder.notes,
        discount_type: currentOrder.discountType,
        discount_value: currentOrder.discountValue,
        items: currentOrder.items.map(i => ({
          menu_item_id: i.item.id,
          quantity: i.quantity,
          price: i.item.price
        }))
      })
    });
    if (res.ok) {
      setCurrentOrder({ table: 1, items: [], notes: '', discountType: 'percentage', discountValue: 0 });
      setShowConfirmOrder(false);
      fetchOrders();
      setActiveTab('orders');
    }
  };

  const markAsPaid = async (orderId: number, paymentMethod: string) => {
    const res = await fetch(`/api/orders/${orderId}/pay`, { 
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ payment_method: paymentMethod })
    });
    if (res.ok) {
      fetchOrders();
      const orderRes = await fetch(`/api/orders/${orderId}`);
      const orderData = await orderRes.json();
      setShowReceipt(orderData);
      setPaymentOrderId(null);
    }
  };

  const updateOrderStatus = async (orderId: number, status: Order['status']) => {
    const res = await fetch(`/api/orders/${orderId}/status`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ status })
    });
    if (res.ok) fetchOrders();
  };

  const formatCurrency = (amount: number) => {
    return new Intl.NumberFormat('th-TH', { style: 'currency', currency: 'THB' }).format(amount);
  };

  const filteredMenu = menuItems.filter(item => {
    const matchesSearch = item.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
                         item.category.toLowerCase().includes(searchQuery.toLowerCase());
    const matchesCategory = selectedCategory === 'All' || item.category === selectedCategory;
    return matchesSearch && matchesCategory;
  });

  const subtotal = currentOrder.items.reduce((sum, i) => sum + (i.item.price * i.quantity), 0);
  
  const discountAmount = currentOrder.discountType === 'percentage' 
    ? (subtotal * currentOrder.discountValue / 100)
    : currentOrder.discountValue;
  
  const discountedSubtotal = Math.max(0, subtotal - discountAmount);
  const tax = discountedSubtotal * 0.1;
  const service = discountedSubtotal * 0.05;
  const total = discountedSubtotal + tax + service;

  const calculateOrderTotal = (order: Order) => {
    const itemsTotal = order.items?.reduce((sum, i) => sum + (i.price_at_time * i.quantity), 0) || 0;
    const discAmount = order.discount_type === 'percentage'
      ? (itemsTotal * (order.discount_value || 0) / 100)
      : (order.discount_value || 0);
    const discSubtotal = Math.max(0, itemsTotal - discAmount);
    return discSubtotal * 1.15;
  };

  if (authLoading) {
    return (
      <div className="min-h-screen bg-stone-900 flex items-center justify-center">
        <Loader2 className="w-12 h-12 text-emerald-500 animate-spin" />
      </div>
    );
  }

  if (!user) {
    return <LoginPage />;
  }

  return (
    <div className="min-h-screen bg-stone-100 text-stone-900 font-sans flex flex-col">
      {/* Header */}
      <header className="bg-stone-900 text-stone-100 p-4 shadow-lg flex justify-between items-center">
        <div className="flex items-center gap-6">
          <div className="flex items-center gap-3">
            <div className="bg-emerald-500 p-2 rounded-lg">
              <Beer className="w-6 h-6 text-stone-900" />
            </div>
            <h1 className="text-2xl font-bold tracking-tight">NIKSEN BAR POS</h1>
          </div>

          <div className="h-8 w-px bg-stone-700 mx-2" />

          <div className="flex items-center gap-3 bg-stone-800 px-3 py-1.5 rounded-xl border border-stone-700">
            <span className="text-xl">{user.badge}</span>
            <div className="flex flex-col">
              <span className="text-xs font-bold" style={{ color: user.color }}>{user.label}</span>
              <span className="text-[10px] text-stone-400 font-mono">{user.email}</span>
            </div>
            <button 
              onClick={() => logout()}
              className="ml-2 p-1.5 hover:bg-stone-700 rounded-lg text-stone-400 hover:text-red-400 transition-colors"
              title="Logout"
            >
              <LogOut className="w-4 h-4" />
            </button>
          </div>
        </div>

        <nav className="flex gap-1 bg-stone-800 p-1 rounded-xl">
          <button 
            onClick={() => setActiveTab('menu')}
            className={`px-4 py-2 rounded-lg transition-all flex items-center gap-2 ${activeTab === 'menu' ? 'bg-stone-100 text-stone-900 shadow-sm' : 'hover:bg-stone-700'}`}
          >
            <Utensils className="w-4 h-4" />
            Menu
          </button>
          <button 
            onClick={() => setActiveTab('orders')}
            className={`px-4 py-2 rounded-lg transition-all flex items-center gap-2 ${activeTab === 'orders' ? 'bg-stone-100 text-stone-900 shadow-sm' : 'hover:bg-stone-700'}`}
          >
            <ClipboardList className="w-4 h-4" />
            Orders
          </button>

          {isAdmin && (
            <>
              <button 
                onClick={() => { setActiveTab('reports'); fetchReport(); }}
                className={`px-4 py-2 rounded-lg transition-all flex items-center gap-2 ${activeTab === 'reports' ? 'bg-stone-100 text-stone-900 shadow-sm' : 'hover:bg-stone-700'}`}
              >
                <BarChart3 className="w-4 h-4" />
                Reports
              </button>
              <button 
                onClick={() => setActiveTab('intelligence')}
                className={`px-4 py-2 rounded-lg transition-all flex items-center gap-2 ${activeTab === 'intelligence' ? 'bg-stone-100 text-stone-900 shadow-sm' : 'hover:bg-stone-700'}`}
              >
                <Sparkles className="w-4 h-4" />
                Intelligence
              </button>
              <button 
                onClick={() => setActiveTab('reviews')}
                className={`px-4 py-2 rounded-lg transition-all flex items-center gap-2 ${activeTab === 'reviews' ? 'bg-stone-100 text-stone-900 shadow-sm' : 'hover:bg-stone-700'}`}
              >
                <MessageSquare className="w-4 h-4" />
                Reviews
              </button>
              <button 
                onClick={() => setActiveTab('manage')}
                className={`px-4 py-2 rounded-lg transition-all flex items-center gap-2 ${activeTab === 'manage' ? 'bg-stone-100 text-stone-900 shadow-sm' : 'hover:bg-stone-700'}`}
              >
                <Settings className="w-4 h-4" />
                Manage
              </button>
            </>
          )}
        </nav>
      </header>

      <main className="flex-1 flex overflow-hidden">
        {/* Left Side: Content */}
        <div className="flex-1 overflow-y-auto p-6">
          {activeTab === 'menu' && (
            <div className="space-y-6">
              <div className="flex justify-between items-center">
                <h2 className="text-3xl font-bold">Menu Items</h2>
                <div className="relative">
                  <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-stone-400" />
                  <input 
                    type="text" 
                    placeholder="Search menu..." 
                    className="pl-10 pr-4 py-2 bg-white border border-stone-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-emerald-500 w-64"
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                  />
                </div>
              </div>

              {/* Category Filter */}
              <div className="flex gap-2 overflow-x-auto pb-2 scrollbar-hide">
                {categories.map(cat => (
                  <button
                    key={cat}
                    onClick={() => setSelectedCategory(cat)}
                    className={`px-4 py-2 rounded-full text-sm font-bold whitespace-nowrap transition-all ${selectedCategory === cat ? 'bg-emerald-500 text-white shadow-md' : 'bg-white text-stone-500 hover:bg-stone-200'}`}
                  >
                    {cat}
                  </button>
                ))}
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">
                {filteredMenu.map(item => (
                  <motion.div
                    key={item.id}
                    whileHover={{ scale: 1.02 }}
                    whileTap={{ scale: 0.98 }}
                    className={`relative p-0 overflow-hidden rounded-2xl bg-white border border-stone-200 shadow-sm text-left flex flex-col h-64 transition-all ${!item.available ? 'opacity-50 grayscale cursor-not-allowed' : 'hover:border-emerald-500 hover:shadow-md'}`}
                  >
                    <button
                      onClick={() => addToOrder(item)}
                      disabled={!item.available}
                      className="flex-1 flex flex-col w-full h-full"
                    >
                      <div className="h-32 bg-stone-100 relative overflow-hidden w-full">
                        {item.image_url ? (
                          <img 
                            src={item.image_url} 
                            alt={item.name} 
                            className="w-full h-full object-cover"
                            referrerPolicy="no-referrer"
                          />
                        ) : (
                          <div className="w-full h-full flex items-center justify-center text-stone-300">
                            <ImageIcon className="w-10 h-10" />
                          </div>
                        )}
                        {!item.available && (
                          <div className="absolute inset-0 bg-black/40 flex items-center justify-center">
                            <span className="text-xs bg-red-500 text-white px-3 py-1 rounded-full font-bold uppercase tracking-wider">Sold Out</span>
                          </div>
                        )}
                      </div>
                      <div className="p-4 flex-1 flex flex-col justify-between w-full">
                        <div>
                          <span className="text-[10px] font-semibold uppercase tracking-wider text-stone-400">{item.category}</span>
                          <h3 className="font-bold text-base leading-tight line-clamp-2">{item.name}</h3>
                        </div>
                        <div className="flex justify-between items-end mt-2">
                          <span className="font-mono text-emerald-600 font-bold">{formatCurrency(item.price)}</span>
                        </div>
                      </div>
                    </button>
                    {user?.role === 'owner' && (
                      <button
                        onClick={() => startEdit(item)}
                        className="absolute top-2 right-2 p-2 bg-white rounded-full shadow-md hover:bg-stone-100"
                      >
                        <Settings className="w-4 h-4" />
                      </button>
                    )}
                  </motion.div>
                ))}
              </div>
            </div>
          )}

          {activeTab === 'orders' && (
            <div className="space-y-6">
              <h2 className="text-3xl font-bold">Active & Past Orders</h2>
              <div className="grid grid-cols-1 gap-4">
                {orders.map(order => (
                  <div key={order.id} className="bg-white p-4 rounded-2xl border border-stone-200 shadow-sm flex justify-between items-center">
                    <div className="flex gap-6 items-center">
                      <div className="bg-stone-100 w-12 h-12 rounded-xl flex items-center justify-center font-bold text-xl">
                        {order.table_number}
                      </div>
                      <div>
                        <div className="flex items-center gap-2">
                          <span className="font-bold text-lg">Order #{order.id}</span>
                          <select 
                            value={order.status}
                            onChange={(e) => updateOrderStatus(order.id, e.target.value as Order['status'])}
                            className={`text-[10px] px-2 py-0.5 rounded-full font-bold uppercase cursor-pointer focus:outline-none focus:ring-2 focus:ring-emerald-500 ${
                              order.status === 'paid' ? 'bg-emerald-100 text-emerald-600' : 
                              order.status === 'cancelled' ? 'bg-red-100 text-red-600' :
                              order.status === 'preparing' ? 'bg-blue-100 text-blue-600' :
                              order.status === 'ready' ? 'bg-purple-100 text-purple-600' :
                              'bg-amber-100 text-amber-600'
                            }`}
                          >
                            <option value="open">Open</option>
                            <option value="preparing">Preparing</option>
                            <option value="ready">Ready</option>
                            <option value="paid">Paid</option>
                            <option value="cancelled">Cancelled</option>
                          </select>
                        </div>
                        <p className="text-sm text-stone-500">{new Date(order.created_at).toLocaleString()}</p>
                        {order.notes && (
                          <p className="text-xs text-amber-600 font-medium mt-1 italic">Note: {order.notes}</p>
                        )}
                      </div>
                    </div>
                    <div className="flex items-center gap-6">
                      <div className="text-right">
                        <p className="text-xs text-stone-400 uppercase font-bold tracking-wider">Total</p>
                        <p className="font-mono font-bold text-lg">{formatCurrency(order.total || 0)}</p>
                      </div>
                      {order.status !== 'paid' && order.status !== 'cancelled' && (
                        <button 
                          onClick={() => setPaymentOrderId(order.id)}
                          className="bg-emerald-500 hover:bg-emerald-600 text-white px-6 py-2 rounded-xl font-bold transition-colors flex items-center gap-2"
                        >
                          <CheckCircle2 className="w-4 h-4" />
                          Pay Now
                        </button>
                      )}
                      {order.status === 'paid' && (
                        <button 
                          onClick={async () => {
                            const res = await fetch(`/api/orders/${order.id}`);
                            const data = await res.json();
                            setShowReceipt(data);
                          }}
                          className="text-stone-400 hover:text-stone-900 p-2 transition-colors"
                        >
                          <Receipt className="w-6 h-6" />
                        </button>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {activeTab === 'reports' && report && (
            <div className="space-y-8">
              <h2 className="text-3xl font-bold">Daily Sales Report</h2>
              
              <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                <div className="bg-emerald-500 text-white p-6 rounded-3xl shadow-lg shadow-emerald-200">
                  <p className="text-emerald-100 uppercase text-xs font-bold tracking-widest mb-1">Total Revenue</p>
                  <p className="text-4xl font-mono font-bold">{formatCurrency(report.summary.total_revenue || 0)}</p>
                </div>
                <div className="bg-stone-900 text-white p-6 rounded-3xl shadow-lg shadow-stone-200">
                  <p className="text-stone-400 uppercase text-xs font-bold tracking-widest mb-1">Total Orders</p>
                  <p className="text-4xl font-mono font-bold">{report.summary.total_orders}</p>
                </div>
              </div>

              <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
                <div className="bg-white p-6 rounded-3xl border border-stone-200 shadow-sm">
                  <h3 className="text-xl font-bold mb-4 flex items-center gap-2">
                    <BarChart3 className="w-5 h-5 text-emerald-500" />
                    Category Breakdown
                  </h3>
                  <div className="space-y-4">
                    {report.categoryBreakdown.map(cat => (
                      <div key={cat.category}>
                        <div className="flex justify-between text-sm mb-1">
                          <span className="font-bold">{cat.category}</span>
                          <span className="font-mono">{formatCurrency(cat.revenue)}</span>
                        </div>
                        <div className="w-full bg-stone-100 h-2 rounded-full overflow-hidden">
                          <div 
                            className="bg-emerald-500 h-full" 
                            style={{ width: `${(cat.revenue / report.summary.total_revenue) * 100}%` }}
                          />
                        </div>
                      </div>
                    ))}
                  </div>
                </div>

                <div className="bg-white p-6 rounded-3xl border border-stone-200 shadow-sm">
                  <h3 className="text-xl font-bold mb-4 flex items-center gap-2">
                    <Utensils className="w-5 h-5 text-emerald-500" />
                    Top Selling Items
                  </h3>
                  <div className="space-y-4">
                    {report.topItems.map((item, idx) => (
                      <div key={item.name} className="flex items-center justify-between">
                        <div className="flex items-center gap-3">
                          <span className="text-stone-300 font-bold italic text-xl">0{idx + 1}</span>
                          <span className="font-bold">{item.name}</span>
                        </div>
                        <span className="bg-stone-100 px-3 py-1 rounded-full text-xs font-bold">
                          {item.total_quantity} sold
                        </span>
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            </div>
          )}

          {activeTab === 'reviews' && (
            <div className="space-y-8">
              <div className="flex justify-between items-end">
                <div>
                  <h2 className="text-3xl font-bold">Google Reviews</h2>
                  <p className="text-stone-500">Manage your bar's reputation from Google Business Profile.</p>
                </div>
                {!settings.google_access_token && (
                  <div className="bg-amber-50 border border-amber-200 p-4 rounded-2xl flex items-center gap-3 text-amber-800 text-sm">
                    <AlertTriangle className="w-5 h-5 text-amber-500" />
                    <span>Connect your Google account in the Manage tab to see real reviews.</span>
                  </div>
                )}
              </div>

              <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
                <div className="bg-white p-6 rounded-3xl border border-stone-200 shadow-sm">
                  <p className="text-stone-400 uppercase text-[10px] font-bold tracking-widest mb-1">Average Rating</p>
                  <div className="flex items-center gap-2">
                    <p className="text-4xl font-bold">4.8</p>
                    <div className="flex text-amber-400">
                      <Star className="w-5 h-5 fill-current" />
                      <Star className="w-5 h-5 fill-current" />
                      <Star className="w-5 h-5 fill-current" />
                      <Star className="w-5 h-5 fill-current" />
                      <Star className="w-5 h-5 fill-current" />
                    </div>
                  </div>
                </div>
                <div className="bg-white p-6 rounded-3xl border border-stone-200 shadow-sm">
                  <p className="text-stone-400 uppercase text-[10px] font-bold tracking-widest mb-1">Total Reviews</p>
                  <p className="text-4xl font-bold">1,248</p>
                </div>
                <div className="bg-white p-6 rounded-3xl border border-stone-200 shadow-sm">
                  <p className="text-stone-400 uppercase text-[10px] font-bold tracking-widest mb-1">Response Rate</p>
                  <p className="text-4xl font-bold text-emerald-500">98%</p>
                </div>
              </div>

              <div className="space-y-4">
                {[
                  { author: "Budi Santoso", rating: 5, text: "Best craft beer selection in Bali! The atmosphere is amazing and the staff is super friendly.", date: "2 days ago" },
                  { author: "Sarah Miller", rating: 4, text: "Great vibes, but can get a bit loud on weekends. The local wine selection is surprisingly good.", date: "1 week ago" },
                  { author: "John Doe", rating: 5, text: "Love the industrial design. Perfect spot for a sunset drink.", date: "2 weeks ago" }
                ].map((review, i) => (
                  <div key={i} className="bg-white p-6 rounded-3xl border border-stone-200 shadow-sm flex gap-4">
                    <div className="w-12 h-12 bg-stone-100 rounded-full flex-shrink-0 flex items-center justify-center font-bold text-stone-400">
                      {review.author[0]}
                    </div>
                    <div className="flex-1">
                      <div className="flex justify-between items-start mb-2">
                        <div>
                          <h4 className="font-bold">{review.author}</h4>
                          <div className="flex text-amber-400">
                            {[...Array(review.rating)].map((_, i) => <Star key={i} className="w-3 h-3 fill-current" />)}
                          </div>
                        </div>
                        <span className="text-xs text-stone-400">{review.date}</span>
                      </div>
                      <p className="text-stone-600 text-sm">{review.text}</p>
                      <div className="mt-4 flex gap-2">
                        <button className="text-xs font-bold text-emerald-600 hover:underline">Reply</button>
                        <button className="text-xs font-bold text-stone-400 hover:underline">Flag</button>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {activeTab === 'manage' && (
            <div className="space-y-8">
              <h2 className="text-3xl font-bold">Management</h2>

              {/* Google Business Profile Integration */}
              <div className="bg-white rounded-3xl border border-stone-200 shadow-sm p-6 overflow-hidden">
                {!googleConfigStatus.isConfigured && (
                  <div className="mb-6 bg-amber-50 border border-amber-200 p-4 rounded-2xl flex items-center gap-4 text-amber-800">
                    <AlertTriangle className="w-6 h-6 text-amber-500 flex-shrink-0" />
                    <div className="text-sm">
                      <p className="font-bold">Google Cloud Configuration Missing</p>
                      <p>You need to set <b>GOOGLE_CLIENT_ID</b> and <b>GOOGLE_CLIENT_SECRET</b> in the AI Studio Settings to enable this integration.</p>
                    </div>
                  </div>
                )}
                <div className="flex items-center justify-between gap-6">
                  <div className="flex items-center gap-4">
                    <div className="w-12 h-12 bg-blue-50 rounded-2xl flex items-center justify-center">
                      <Globe className="w-6 h-6 text-blue-600" />
                    </div>
                    <div>
                      <h3 className="font-bold text-lg">Google Business Profile</h3>
                      <p className="text-sm text-stone-500">Link your bar to Google to sync reviews and store info.</p>
                      <div className="mt-2 flex flex-wrap gap-2 items-center">
                        {settings.google_business_profile_id && (
                          <span className="text-[10px] bg-stone-100 px-2 py-1 rounded-lg font-mono text-stone-500">ID: {settings.google_business_profile_id}</span>
                        )}
                        {settings.google_store_code && (
                          <span className="text-[10px] bg-stone-100 px-2 py-1 rounded-lg font-mono text-stone-500">Store: {settings.google_store_code}</span>
                        )}
                        <button 
                          onClick={async () => {
                            const newId = prompt("Enter Google Business Profile ID:", settings.google_business_profile_id);
                            if (newId) {
                              await fetch('/api/settings', {
                                method: 'POST',
                                headers: { 'Content-Type': 'application/json' },
                                body: JSON.stringify({ key: 'google_business_profile_id', value: newId })
                              });
                              fetchSettings();
                            }
                          }}
                          className="text-[10px] text-blue-600 hover:underline font-bold"
                        >
                          Edit ID
                        </button>
                        <button 
                          onClick={async () => {
                            const newCode = prompt("Enter Store Code:", settings.google_store_code);
                            if (newCode) {
                              await fetch('/api/settings', {
                                method: 'POST',
                                headers: { 'Content-Type': 'application/json' },
                                body: JSON.stringify({ key: 'google_store_code', value: newCode })
                              });
                              fetchSettings();
                            }
                          }}
                          className="text-[10px] text-blue-600 hover:underline font-bold"
                        >
                          Edit Store Code
                        </button>
                      </div>
                    </div>
                  </div>
                  <button 
                    onClick={handleConnectGoogle}
                    className={`px-6 py-3 rounded-xl font-bold transition-all flex items-center gap-2 ${settings.google_access_token ? 'bg-emerald-100 text-emerald-600 hover:bg-emerald-200' : 'bg-blue-600 text-white hover:bg-blue-700 shadow-lg shadow-blue-100'}`}
                  >
                    {settings.google_access_token ? (
                      <>
                        <CheckCircle2 className="w-4 h-4" />
                        Connected
                      </>
                    ) : (
                      <>
                        <Globe className="w-4 h-4" />
                        Connect Google
                      </>
                    )}
                  </button>
                </div>
              </div>

              <div className="bg-white rounded-3xl border border-stone-200 shadow-sm p-6 overflow-hidden">
                <div className="flex items-center justify-between mb-6">
                  <div className="flex items-center gap-4">
                    <div className="w-12 h-12 bg-emerald-50 rounded-2xl flex items-center justify-center">
                      <ShieldCheck className="w-6 h-6 text-emerald-600" />
                    </div>
                    <div>
                      <h3 className="font-bold text-lg">Cloud Security Posture</h3>
                      <p className="text-sm text-stone-500">Monitoring Google Cloud Security Command Center agents.</p>
                    </div>
                  </div>
                  <div className="flex items-center gap-2 px-3 py-1 bg-emerald-50 text-emerald-700 rounded-full text-xs font-bold">
                    <div className="w-2 h-2 bg-emerald-500 rounded-full animate-pulse" />
                    All Agents Active
                  </div>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
                  {securityAgents.map(agent => (
                    <div key={agent.id} className="p-4 bg-stone-50 rounded-2xl border border-stone-100 hover:border-emerald-200 transition-all group">
                      <div className="flex items-center justify-between mb-2">
                        <Lock className="w-4 h-4 text-stone-400 group-hover:text-emerald-500 transition-colors" />
                        <span className="text-[10px] font-bold text-emerald-600 uppercase tracking-wider">Active</span>
                      </div>
                      <h4 className="font-bold text-sm mb-1">{agent.name}</h4>
                      <p className="text-[10px] text-stone-500 leading-relaxed mb-3">{agent.description}</p>
                      <div className="flex items-center gap-1.5">
                        <div className="w-1.5 h-1.5 bg-emerald-500 rounded-full" />
                        <span className="text-[9px] font-mono text-stone-400 truncate">{agent.role}</span>
                      </div>
                    </div>
                  ))}
                </div>

                <div className="mt-6 pt-6 border-t border-stone-100 flex items-center justify-between">
                  <div className="flex items-center gap-2 text-xs text-stone-500">
                    <ShieldAlert className="w-4 h-4 text-amber-500" />
                    <span>Project ID: <span className="font-mono font-bold">47138174804</span></span>
                  </div>
                  <button className="text-xs font-bold text-emerald-600 hover:underline">
                    Run Security Audit
                  </button>
                </div>
              </div>

              <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
                {/* Add/Edit Item Form */}
                {user?.role === 'owner' && (
                  <div className="lg:col-span-1 bg-white p-6 rounded-3xl border border-stone-200 shadow-sm h-fit">
                    <h3 className="text-xl font-bold mb-6 flex items-center gap-2">
                      {editingItem ? <Settings className="w-5 h-5 text-amber-500" /> : <Plus className="w-5 h-5 text-emerald-500" />}
                      {editingItem ? 'Edit Menu Item' : 'Add New Item'}
                    </h3>
                  <form onSubmit={handleSaveItem} className="space-y-4">
                    <div>
                      <label className="block text-xs font-bold text-stone-400 uppercase mb-1">Item Name</label>
                      <input 
                        type="text" 
                        required
                        className="w-full p-3 bg-stone-50 border border-stone-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-emerald-500"
                        value={newItem.name}
                        onChange={(e) => setNewItem({ ...newItem, name: e.target.value })}
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-bold text-stone-400 uppercase mb-1">Category</label>
                      <select 
                        className="w-full p-3 bg-stone-50 border border-stone-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-emerald-500"
                        value={newItem.category}
                        onChange={(e) => setNewItem({ ...newItem, category: e.target.value })}
                      >
                        <option>Beers</option>
                        <option>Craft Soda</option>
                        <option>Local Wine</option>
                        <option>Wine Other</option>
                        <option>Cocktails</option>
                        <option>Spirits</option>
                        <option>Food</option>
                      </select>
                    </div>
                    <div>
                      <label className="block text-xs font-bold text-stone-400 uppercase mb-1">Price (THB)</label>
                      <input 
                        type="number" 
                        required
                        className="w-full p-3 bg-stone-50 border border-stone-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-emerald-500"
                        value={newItem.price}
                        onChange={(e) => setNewItem({ ...newItem, price: e.target.value })}
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-bold text-stone-400 uppercase mb-1">Item Image</label>
                      <div className="mt-1 flex items-center gap-4">
                        <div className="w-16 h-16 rounded-xl bg-stone-100 border border-stone-200 overflow-hidden flex items-center justify-center">
                          {newItem.image_url ? (
                            <img src={newItem.image_url} alt="Preview" className="w-full h-full object-cover" referrerPolicy="no-referrer" />
                          ) : (
                            <ImageIcon className="w-6 h-6 text-stone-300" />
                          )}
                        </div>
                        <label className="flex-1 cursor-pointer">
                          <div className="flex items-center justify-center gap-2 p-3 bg-stone-50 border border-dashed border-stone-300 rounded-xl hover:bg-stone-100 transition-colors">
                            <Upload className="w-4 h-4 text-stone-400" />
                            <span className="text-xs font-bold text-stone-500">Upload Photo</span>
                          </div>
                          <input 
                            type="file" 
                            className="hidden" 
                            accept="image/*"
                            onChange={handleImageUpload}
                          />
                        </label>
                      </div>
                    </div>
                    <div className="flex gap-2">
                      {editingItem && (
                        <button 
                          type="button"
                          onClick={cancelEdit}
                          className="flex-1 bg-stone-100 text-stone-600 py-3 rounded-xl font-bold hover:bg-stone-200 transition-all"
                        >
                          Cancel
                        </button>
                      )}
                      <button 
                        type="submit"
                        className={`flex-[2] text-white py-3 rounded-xl font-bold transition-all shadow-lg ${editingItem ? 'bg-amber-500 hover:bg-amber-600 shadow-amber-100' : 'bg-emerald-500 hover:bg-emerald-600 shadow-emerald-100'}`}
                      >
                        {editingItem ? 'Update Item' : 'Save Item'}
                      </button>
                    </div>
                  </form>
                </div>
                )}

                {/* Menu List Table */}
                <div className={`bg-white rounded-3xl border border-stone-200 shadow-sm overflow-hidden ${user?.role === 'owner' ? 'lg:col-span-2' : 'lg:col-span-3'}`}>
                  <table className="w-full text-left border-collapse">
                    <thead>
                      <tr className="bg-stone-50 border-b border-stone-200">
                        <th className="p-4 text-xs font-bold text-stone-400 uppercase">Item</th>
                        <th className="p-4 text-xs font-bold text-stone-400 uppercase">Category</th>
                        <th className="p-4 text-xs font-bold text-stone-400 uppercase">Price</th>
                        <th className="p-4 text-xs font-bold text-stone-400 uppercase text-center">Status</th>
                      </tr>
                    </thead>
                    <tbody>
                      {menuItems.map(item => (
                        <tr key={item.id} className={`border-b border-stone-100 hover:bg-stone-50 transition-colors ${editingItem?.id === item.id ? 'bg-amber-50' : ''}`}>
                          <td className="p-4">
                            <div className="flex items-center gap-3">
                              <div className="w-10 h-10 rounded-lg bg-stone-100 overflow-hidden flex-shrink-0 flex items-center justify-center">
                                {item.image_url ? (
                                  <img src={item.image_url} alt={item.name} className="w-full h-full object-cover" referrerPolicy="no-referrer" />
                                ) : (
                                  <ImageIcon className="w-4 h-4 text-stone-300" />
                                )}
                              </div>
                              <span className="font-bold">{item.name}</span>
                            </div>
                          </td>
                          <td className="p-4">
                            <span className="text-xs bg-stone-100 px-2 py-1 rounded-full text-stone-600 font-bold uppercase">
                              {item.category}
                            </span>
                          </td>
                          <td className="p-4 font-mono">{formatCurrency(item.price)}</td>
                          <td className="p-4 text-center">
                            <div className="flex items-center justify-center gap-2">
                              <button 
                                onClick={() => toggleAvailability(item)}
                                className={`px-3 py-1 rounded-lg text-xs font-bold transition-all ${item.available ? 'bg-emerald-100 text-emerald-600 hover:bg-emerald-200' : 'bg-red-100 text-red-600 hover:bg-red-200'}`}
                              >
                                {item.available ? 'Available' : 'Sold Out'}
                              </button>
                              {user?.role === 'owner' && (
                                <>
                                  <button 
                                    onClick={() => startEdit(item)}
                                    className="p-2 text-stone-400 hover:text-amber-500 transition-colors"
                                    title="Edit Item"
                                  >
                                    <Settings className="w-4 h-4" />
                                  </button>
                                  <button 
                                    onClick={() => setItemToDelete(item)}
                                    className="p-2 text-stone-400 hover:text-red-500 transition-colors"
                                    title="Delete Item"
                                  >
                                    <Trash2 className="w-4 h-4" />
                                  </button>
                                </>
                              )}
                            </div>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            </div>
          )}

          {activeTab === 'intelligence' && <Intelligence />}
        </div>

        {/* Right Side: Current Order Sidebar */}
        <aside className="w-96 bg-white border-l border-stone-200 flex flex-col shadow-2xl z-10">
          <div className="p-6 border-b border-stone-100 flex justify-between items-center">
            <h2 className="text-xl font-bold">Current Order</h2>
            <div className="flex items-center gap-2 bg-stone-100 px-3 py-1 rounded-lg">
              <span className="text-xs font-bold text-stone-400 uppercase">Table</span>
              <input 
                type="number" 
                className="w-10 bg-transparent font-bold text-center focus:outline-none"
                value={currentOrder.table}
                onChange={(e) => setCurrentOrder(prev => ({ ...prev, table: parseInt(e.target.value) || 1 }))}
              />
            </div>
          </div>

          <div className="flex-1 overflow-y-auto p-6 space-y-4">
            {currentOrder.items.length === 0 ? (
              <div className="h-full flex flex-col items-center justify-center text-stone-300 space-y-4">
                <ClipboardList className="w-16 h-16" />
                <p className="font-bold">No items selected</p>
              </div>
            ) : (
              currentOrder.items.map(item => (
                <div key={item.item.id} className="flex justify-between items-center group">
                  <div className="flex-1">
                    <h4 className="font-bold leading-tight">{item.item.name}</h4>
                    <p className="text-xs text-stone-400 font-mono">{formatCurrency(item.item.price)}</p>
                  </div>
                  <div className="flex items-center gap-3">
                    <div className="flex items-center bg-stone-100 rounded-xl p-1">
                      <button onClick={() => removeFromOrder(item.item.id)} className="p-1 hover:bg-white rounded-lg transition-colors">
                        <Minus className="w-3 h-3" />
                      </button>
                      <span className="w-8 text-center font-bold text-sm">{item.quantity}</span>
                      <button onClick={() => addToOrder(item.item)} className="p-1 hover:bg-white rounded-lg transition-colors">
                        <Plus className="w-3 h-3" />
                      </button>
                    </div>
                    <span className="w-20 text-right font-mono font-bold text-sm">
                      {formatCurrency(item.item.price * item.quantity)}
                    </span>
                  </div>
                </div>
              ))
            )}
          </div>

          <div className="px-6 py-4 border-t border-stone-100">
            <label className="block text-xs font-bold text-stone-400 uppercase mb-2">Special Requests / Notes</label>
            <textarea 
              className="w-full p-3 bg-stone-50 border border-stone-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-emerald-500 text-sm h-20 resize-none"
              placeholder="Add notes (e.g., extra spicy, no ice...)"
              value={currentOrder.notes}
              onChange={(e) => setCurrentOrder(prev => ({ ...prev, notes: e.target.value }))}
            />
          </div>

          <div className="px-6 py-4 border-t border-stone-100">
            <div className="flex justify-between items-center mb-2">
              <label className="block text-xs font-bold text-stone-400 uppercase">Discount</label>
              <div className="flex bg-stone-100 p-1 rounded-lg">
                <button 
                  onClick={() => setCurrentOrder(prev => ({ ...prev, discountType: 'percentage' }))}
                  className={`px-2 py-1 text-[10px] font-bold rounded-md transition-all ${currentOrder.discountType === 'percentage' ? 'bg-white shadow-sm text-emerald-600' : 'text-stone-400'}`}
                >
                  %
                </button>
                <button 
                  onClick={() => setCurrentOrder(prev => ({ ...prev, discountType: 'fixed' }))}
                  className={`px-2 py-1 text-[10px] font-bold rounded-md transition-all ${currentOrder.discountType === 'fixed' ? 'bg-white shadow-sm text-emerald-600' : 'text-stone-400'}`}
                >
                  THB
                </button>
              </div>
            </div>
            <div className="relative">
              <input 
                type="number"
                className="w-full p-3 bg-stone-50 border border-stone-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-emerald-500 text-sm font-mono"
                placeholder={currentOrder.discountType === 'percentage' ? "Enter % (e.g., 10)" : "Enter amount (e.g., 5000)"}
                value={currentOrder.discountValue || ''}
                onChange={(e) => setCurrentOrder(prev => ({ ...prev, discountValue: Number(e.target.value) }))}
              />
              <span className="absolute right-4 top-1/2 -translate-y-1/2 text-stone-400 text-xs font-bold">
                {currentOrder.discountType === 'percentage' ? '%' : 'THB'}
              </span>
            </div>
          </div>

          <div className="p-6 bg-stone-50 space-y-3 border-t border-stone-200">
            <div className="flex justify-between text-sm text-stone-500">
              <span>Subtotal</span>
              <span className="font-mono">{formatCurrency(subtotal)}</span>
            </div>
            <div className="flex justify-between text-sm text-stone-500">
              <span>Tax (10%)</span>
              <span className="font-mono">{formatCurrency(tax)}</span>
            </div>
            <div className="flex justify-between text-sm text-stone-500">
              <span>Service (5%)</span>
              <span className="font-mono">{formatCurrency(service)}</span>
            </div>
            <div className="flex justify-between text-xl font-bold pt-2 border-t border-stone-200">
              <span>Total</span>
              <span className="font-mono text-emerald-600">{formatCurrency(total)}</span>
            </div>
            <button 
              onClick={submitOrder}
              disabled={currentOrder.items.length === 0}
              className="w-full bg-stone-900 text-white py-4 rounded-2xl font-bold text-lg mt-4 shadow-lg hover:bg-stone-800 transition-all disabled:opacity-50 disabled:cursor-not-allowed active:scale-95"
            >
              Place Order
            </button>
          </div>
        </aside>
      </main>

      {/* Receipt Modal */}
      <AnimatePresence>
        {showConfirmOrder && (
          <motion.div 
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 bg-black/60 backdrop-blur-sm z-50 flex items-center justify-center p-4"
          >
            <motion.div 
              initial={{ scale: 0.9, y: 20 }}
              animate={{ scale: 1, y: 0 }}
              exit={{ scale: 0.9, y: 20 }}
              className="bg-white w-full max-w-md rounded-3xl overflow-hidden shadow-2xl"
            >
              <div className="p-6 bg-stone-900 text-white flex justify-between items-center">
                <h3 className="text-xl font-bold">Confirm Order</h3>
                <button onClick={() => setShowConfirmOrder(false)} className="p-2 hover:bg-stone-800 rounded-full transition-colors">
                  <X className="w-5 h-5" />
                </button>
              </div>
              <div className="p-8 space-y-6">
                <div className="flex justify-between items-center pb-4 border-b border-stone-100">
                  <span className="text-stone-400 font-bold uppercase text-xs tracking-widest">Table Number</span>
                  <span className="text-2xl font-bold bg-stone-100 px-4 py-1 rounded-xl">{currentOrder.table}</span>
                </div>

                <div className="space-y-3 max-h-60 overflow-y-auto pr-2">
                  {currentOrder.items.map(item => (
                    <div key={item.item.id} className="flex justify-between text-sm">
                      <div className="flex-1">
                        <p className="font-bold">{item.item.name}</p>
                        <p className="text-xs text-stone-400">{item.quantity} x {formatCurrency(item.item.price)}</p>
                      </div>
                      <span className="font-mono font-bold">{formatCurrency(item.item.price * item.quantity)}</span>
                    </div>
                  ))}
                </div>

                {currentOrder.notes && (
                  <div className="p-3 bg-amber-50 rounded-xl border border-amber-100">
                    <p className="text-[10px] font-bold text-amber-600 uppercase mb-1">Notes</p>
                    <p className="text-sm italic text-amber-800">{currentOrder.notes}</p>
                  </div>
                )}

                <div className="pt-4 border-t border-stone-100 space-y-2">
                  <div className="flex justify-between text-sm text-stone-500">
                    <span>Subtotal</span>
                    <span className="font-mono">{formatCurrency(subtotal)}</span>
                  </div>
                  {discountAmount > 0 && (
                    <div className="flex justify-between text-sm text-red-500 font-medium">
                      <span>Discount ({currentOrder.discountType === 'percentage' ? `${currentOrder.discountValue}%` : 'Fixed'})</span>
                      <span className="font-mono">-{formatCurrency(discountAmount)}</span>
                    </div>
                  )}
                  <div className="flex justify-between text-xl font-bold pt-2">
                    <span>Total Amount</span>
                    <span className="font-mono text-emerald-600">{formatCurrency(total)}</span>
                  </div>
                </div>

                <div className="flex gap-3 pt-4">
                  <button 
                    onClick={() => setShowConfirmOrder(false)}
                    className="flex-1 bg-stone-100 text-stone-600 py-4 rounded-2xl font-bold hover:bg-stone-200 transition-all"
                  >
                    Back
                  </button>
                  <button 
                    onClick={confirmAndSubmitOrder}
                    className="flex-[2] bg-emerald-500 text-white py-4 rounded-2xl font-bold text-lg shadow-lg shadow-emerald-100 hover:bg-emerald-600 transition-all active:scale-95"
                  >
                    Confirm & Place
                  </button>
                </div>
              </div>
            </motion.div>
          </motion.div>
        )}

        {showReceipt && (
          <motion.div 
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 bg-black/60 backdrop-blur-sm z-50 flex items-center justify-center p-4"
          >
            <motion.div 
              initial={{ scale: 0.9, y: 20 }}
              animate={{ scale: 1, y: 0 }}
              exit={{ scale: 0.9, y: 20 }}
              className="bg-white w-full max-w-md rounded-3xl overflow-hidden shadow-2xl"
            >
              <div className="p-6 bg-stone-900 text-white flex justify-between items-center">
                <h3 className="text-xl font-bold">Receipt</h3>
                <button onClick={() => setShowReceipt(null)} className="p-2 hover:bg-stone-800 rounded-full transition-colors">
                  <X className="w-5 h-5" />
                </button>
              </div>
              <div className="p-8 space-y-6 max-h-[70vh] overflow-y-auto font-mono text-sm">
                <div className="text-center space-y-1">
                  <h4 className="text-xl font-bold font-sans">NIKSEN BAR</h4>
                  <p className="text-stone-400">Jl. Pantai Berawa No. 123</p>
                  <p className="text-stone-400">Canggu, Bali</p>
                </div>
                
                <div className="border-y border-dashed border-stone-200 py-4 space-y-1">
                  <div className="flex justify-between">
                    <span>Order ID:</span>
                    <span>#{showReceipt.id}</span>
                  </div>
                  <div className="flex justify-between">
                    <span>Table:</span>
                    <span>{showReceipt.table_number}</span>
                  </div>
                  <div className="flex justify-between">
                    <span>Date:</span>
                    <span>{new Date(showReceipt.paid_at || showReceipt.created_at).toLocaleString()}</span>
                  </div>
                  {showReceipt.notes && (
                    <div className="flex justify-between text-amber-600 italic">
                      <span>Note:</span>
                      <span>{showReceipt.notes}</span>
                    </div>
                  )}
                </div>

                <div className="space-y-3">
                  {showReceipt.items?.map(item => (
                    <div key={item.id} className="flex justify-between">
                      <div className="flex-1">
                        <p>{item.name}</p>
                        <p className="text-xs text-stone-400">{item.quantity} x {formatCurrency(item.price_at_time)}</p>
                      </div>
                      <span className="font-bold">{formatCurrency(item.quantity * item.price_at_time)}</span>
                    </div>
                  ))}
                </div>

                <div className="border-t border-dashed border-stone-200 pt-4 space-y-2">
                  <div className="flex justify-between">
                    <span>Subtotal</span>
                    <span>{formatCurrency(showReceipt.items?.reduce((s, i) => s + (i.quantity * i.price_at_time), 0) || 0)}</span>
                  </div>
                  {showReceipt.discount_value && showReceipt.discount_value > 0 && (
                    <div className="flex justify-between text-red-500">
                      <span>Discount ({showReceipt.discount_type === 'percentage' ? `${showReceipt.discount_value}%` : 'Fixed'})</span>
                      <span>-{formatCurrency(
                        showReceipt.discount_type === 'percentage'
                          ? ((showReceipt.items?.reduce((s, i) => s + (i.quantity * i.price_at_time), 0) || 0) * showReceipt.discount_value / 100)
                          : showReceipt.discount_value
                      )}</span>
                    </div>
                  )}
                  <div className="flex justify-between">
                    <span>Tax (10%)</span>
                    <span>{formatCurrency(
                      Math.max(0, (showReceipt.items?.reduce((s, i) => s + (i.quantity * i.price_at_time), 0) || 0) - (
                        showReceipt.discount_type === 'percentage'
                          ? ((showReceipt.items?.reduce((s, i) => s + (i.quantity * i.price_at_time), 0) || 0) * showReceipt.discount_value / 100)
                          : showReceipt.discount_value
                      )) * 0.1
                    )}</span>
                  </div>
                  <div className="flex justify-between">
                    <span>Service (5%)</span>
                    <span>{formatCurrency(
                      Math.max(0, (showReceipt.items?.reduce((s, i) => s + (i.quantity * i.price_at_time), 0) || 0) - (
                        showReceipt.discount_type === 'percentage'
                          ? ((showReceipt.items?.reduce((s, i) => s + (i.quantity * i.price_at_time), 0) || 0) * showReceipt.discount_value / 100)
                          : showReceipt.discount_value
                      )) * 0.05
                    )}</span>
                  </div>
                  <div className="flex justify-between text-lg font-bold pt-2 border-t border-stone-200">
                    <span>TOTAL</span>
                    <span>{formatCurrency(calculateOrderTotal(showReceipt))}</span>
                  </div>
                </div>

                <div className="text-center pt-6 space-y-2">
                  <p className="font-sans font-bold">Thank you for visiting!</p>
                  <p className="text-xs text-stone-400 italic">Please come again</p>
                </div>
              </div>
              <div className="p-6 bg-stone-50 border-t border-stone-200">
                <button 
                  onClick={() => window.print()}
                  className="w-full bg-emerald-500 text-white py-3 rounded-2xl font-bold shadow-lg hover:bg-emerald-600 transition-all flex items-center justify-center gap-2"
                >
                  <Receipt className="w-5 h-5" />
                  Print Receipt
                </button>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Payment Modal */}
      <PaymentModal 
        orderId={paymentOrderId} 
        onClose={() => setPaymentOrderId(null)}
        onPay={markAsPaid}
      />

      {/* Delete Confirmation Modal */}
      <AnimatePresence>
        {itemToDelete && (
          <motion.div 
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 bg-black/60 backdrop-blur-sm z-50 flex items-center justify-center p-4"
          >
            <motion.div 
              initial={{ scale: 0.9, y: 20 }}
              animate={{ scale: 1, y: 0 }}
              exit={{ scale: 0.9, y: 20 }}
              className="bg-white rounded-3xl p-6 max-w-sm w-full shadow-xl"
            >
              <h3 className="text-xl font-bold mb-2">Delete Item</h3>
              <p className="text-stone-500 mb-6">
                Are you sure you want to delete <span className="font-bold text-stone-900">"{itemToDelete.name}"</span>? This action cannot be undone.
              </p>
              <div className="flex gap-3">
                <button 
                  onClick={() => setItemToDelete(null)} 
                  className="flex-1 py-3 rounded-xl font-bold bg-stone-100 text-stone-600 hover:bg-stone-200 transition-colors"
                >
                  Cancel
                </button>
                <button 
                  onClick={confirmDelete} 
                  className="flex-1 py-3 rounded-xl font-bold bg-red-500 text-white hover:bg-red-600 transition-colors"
                >
                  Delete
                </button>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
};

const Intelligence: React.FC = () => {
  const [mode, setMode] = useState<'recipes' | 'nearby' | 'chat'>('recipes');
  const [query, setQuery] = useState('');
  const [loading, setLoading] = useState(false);
  const [response, setResponse] = useState('');
  const [chatHistory, setChatHistory] = useState<{ role: 'user' | 'model', text: string }[]>([]);
  const chatEndRef = useRef<HTMLDivElement>(null);

  const scrollToBottom = () => {
    chatEndRef.current?.scrollIntoView({ behavior: "smooth" });
  };

  useEffect(() => {
    scrollToBottom();
  }, [chatHistory]);

  const handleAction = async () => {
    if (!query.trim() && mode !== 'chat') return;
    setLoading(true);
    setResponse('');

    const ai = new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY! });

    try {
      if (mode === 'recipes') {
        const result = await ai.models.generateContent({
          model: "gemini-3-flash-preview",
          contents: `Find a cocktail recipe for: ${query}. Include ingredients and preparation steps.`,
          config: {
            tools: [{ googleSearch: {} }]
          }
        });
        setResponse(result.text || 'No recipe found.');
      } else if (mode === 'nearby') {
        // Get user location
        navigator.geolocation.getCurrentPosition(async (position) => {
          const { latitude, longitude } = position.coords;
          const result = await ai.models.generateContent({
            model: "gemini-2.5-flash",
            contents: `Find bars or cocktail lounges near me for: ${query}.`,
            config: {
              tools: [{ googleMaps: {} }],
              toolConfig: {
                retrievalConfig: {
                  latLng: { latitude, longitude }
                }
              }
            }
          });
          setResponse(result.text || 'No nearby places found.');
          setLoading(false);
        }, (err) => {
          console.error(err);
          setResponse("Location access denied. Please enable location to find nearby bars.");
          setLoading(false);
        });
        return; // Handled in callback
      } else if (mode === 'chat') {
        const userMsg = query;
        setQuery('');
        setChatHistory(prev => [...prev, { role: 'user', text: userMsg }]);
        
        const chat = ai.chats.create({
          model: "gemini-3.1-pro-preview",
          config: {
            systemInstruction: "You are a helpful bar management assistant for NIKSEN BAR. You help with menu ideas, staff management, and general bar operations."
          }
        });

        // For simplicity in this demo, we're not sending full history to sendMessage yet
        // but we'll simulate the response
        const result = await chat.sendMessage({ message: userMsg });
        setChatHistory(prev => [...prev, { role: 'model', text: result.text || 'I am not sure how to help with that.' }]);
      }
    } catch (error) {
      console.error(error);
      setResponse("An error occurred while fetching information.");
    } finally {
      if (mode !== 'nearby') setLoading(false);
    }
  };

  return (
    <div className="space-y-6 h-full flex flex-col">
      <div className="flex justify-between items-center">
        <h2 className="text-3xl font-bold">Google Intelligence</h2>
        <div className="flex bg-stone-100 p-1 rounded-2xl">
          <button 
            onClick={() => { setMode('recipes'); setResponse(''); setQuery(''); }}
            className={`px-4 py-2 rounded-xl text-xs font-bold transition-all ${mode === 'recipes' ? 'bg-white shadow-sm text-emerald-600' : 'text-stone-400'}`}
          >
            Cocktail Genius
          </button>
          <button 
            onClick={() => { setMode('nearby'); setResponse(''); setQuery(''); }}
            className={`px-4 py-2 rounded-xl text-xs font-bold transition-all ${mode === 'nearby' ? 'bg-white shadow-sm text-emerald-600' : 'text-stone-400'}`}
          >
            Nearby Explorer
          </button>
          <button 
            onClick={() => { setMode('chat'); setResponse(''); setQuery(''); }}
            className={`px-4 py-2 rounded-xl text-xs font-bold transition-all ${mode === 'chat' ? 'bg-white shadow-sm text-emerald-600' : 'text-stone-400'}`}
          >
            AI Assistant
          </button>
        </div>
      </div>

      <div className="flex-1 bg-white rounded-3xl border border-stone-200 shadow-sm overflow-hidden flex flex-col">
        {mode === 'chat' ? (
          <div className="flex-1 flex flex-col p-6">
            <div className="flex-1 overflow-y-auto space-y-4 mb-4 pr-2">
              {chatHistory.length === 0 && (
                <div className="h-full flex flex-col items-center justify-center text-stone-300 space-y-4">
                  <MessageSquare className="w-16 h-16" />
                  <p className="font-bold">Ask me anything about bar management</p>
                </div>
              )}
              {chatHistory.map((msg, idx) => (
                <div key={idx} className={`flex ${msg.role === 'user' ? 'justify-end' : 'justify-start'}`}>
                  <div className={`max-w-[80%] p-4 rounded-2xl ${msg.role === 'user' ? 'bg-emerald-500 text-white' : 'bg-stone-100 text-stone-800'}`}>
                    <div className="prose prose-sm max-w-none">
                      <ReactMarkdown>{msg.text}</ReactMarkdown>
                    </div>
                  </div>
                </div>
              ))}
              <div ref={chatEndRef} />
            </div>
            <div className="flex gap-2">
              <input 
                className="flex-1 p-4 bg-stone-50 border border-stone-200 rounded-2xl focus:outline-none focus:ring-2 focus:ring-emerald-500"
                placeholder="Type your message..."
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                onKeyDown={(e) => e.key === 'Enter' && handleAction()}
              />
              <button 
                onClick={handleAction}
                disabled={loading || !query.trim()}
                className="bg-emerald-500 text-white p-4 rounded-2xl shadow-lg shadow-emerald-100 hover:bg-emerald-600 transition-all disabled:opacity-50"
              >
                {loading ? <Loader2 className="w-6 h-6 animate-spin" /> : <Send className="w-6 h-6" />}
              </button>
            </div>
          </div>
        ) : (
          <div className="flex-1 flex flex-col p-6">
            <div className="flex gap-2 mb-6">
              <div className="flex-1 relative">
                <input 
                  className="w-full p-4 pl-12 bg-stone-50 border border-stone-200 rounded-2xl focus:outline-none focus:ring-2 focus:ring-emerald-500"
                  placeholder={mode === 'recipes' ? "Search for a cocktail recipe..." : "Find bars nearby (e.g., 'rooftop', 'speakeasy')..."}
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                  onKeyDown={(e) => e.key === 'Enter' && handleAction()}
                />
                {mode === 'recipes' ? <Sparkles className="absolute left-4 top-1/2 -translate-y-1/2 text-stone-400 w-5 h-5" /> : <MapPin className="absolute left-4 top-1/2 -translate-y-1/2 text-stone-400 w-5 h-5" />}
              </div>
              <button 
                onClick={handleAction}
                disabled={loading || !query.trim()}
                className="bg-stone-900 text-white px-8 py-4 rounded-2xl font-bold hover:bg-stone-800 transition-all disabled:opacity-50 flex items-center gap-2"
              >
                {loading && <Loader2 className="w-4 h-4 animate-spin" />}
                {mode === 'recipes' ? 'Find Recipe' : 'Explore Nearby'}
              </button>
            </div>

            <div className="flex-1 overflow-y-auto bg-stone-50 rounded-2xl p-6 border border-stone-100">
              {loading ? (
                <div className="h-full flex flex-col items-center justify-center text-stone-300 space-y-4">
                  <Loader2 className="w-12 h-12 animate-spin" />
                  <p className="font-bold">Consulting Google Intelligence...</p>
                </div>
              ) : response ? (
                <div className="prose prose-stone max-w-none">
                  <ReactMarkdown>{response}</ReactMarkdown>
                </div>
              ) : (
                <div className="h-full flex flex-col items-center justify-center text-stone-300 space-y-4">
                  {mode === 'recipes' ? <Sparkles className="w-16 h-16" /> : <MapPin className="w-16 h-16" />}
                  <p className="font-bold">{mode === 'recipes' ? 'Search for cocktail inspiration' : 'Find your competitors or partners'}</p>
                </div>
              )}
            </div>
          </div>
        )}
      </div>
    </div>
  );
};

export default App;
