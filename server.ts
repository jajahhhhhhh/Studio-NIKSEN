import express from "express";
import session from "express-session";
import cookieParser from "cookie-parser";
import { createServer as createViteServer } from "vite";
import Database from "better-sqlite3";
import path from "path";
import bcrypt from "bcryptjs";

const db = new Database("pos.db");

// Initialize database
db.exec(`
  CREATE TABLE IF NOT EXISTS menu_items (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    name TEXT NOT NULL,
    category TEXT NOT NULL,
    price REAL NOT NULL,
    available INTEGER DEFAULT 1,
    image_url TEXT
  );

  CREATE TABLE IF NOT EXISTS orders (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    table_number INTEGER NOT NULL,
    status TEXT NOT NULL DEFAULT 'open',
    notes TEXT,
    discount_type TEXT,
    discount_value REAL DEFAULT 0,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    paid_at DATETIME,
    payment_method TEXT
  );

  CREATE TABLE IF NOT EXISTS order_items (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    order_id INTEGER NOT NULL,
    menu_item_id INTEGER NOT NULL,
    quantity INTEGER NOT NULL,
    price_at_time REAL NOT NULL,
    FOREIGN KEY (order_id) REFERENCES orders(id),
    FOREIGN KEY (menu_item_id) REFERENCES menu_items(id)
  );

  CREATE TABLE IF NOT EXISTS settings (
    key TEXT PRIMARY KEY,
    value TEXT
  );

  CREATE TABLE IF NOT EXISTS users (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    email TEXT UNIQUE NOT NULL,
    password TEXT NOT NULL,
    role TEXT NOT NULL,
    badge TEXT,
    color TEXT,
    label TEXT
  );
`);

// Seed initial settings for Google Business Profile
const gbpId = "6034-9040-5783-9332";
const storeCode = "13998080146830637367";

db.prepare("INSERT OR REPLACE INTO settings (key, value) VALUES (?, ?)").run("google_business_profile_id", gbpId);
db.prepare("INSERT OR REPLACE INTO settings (key, value) VALUES (?, ?)").run("google_store_code", storeCode);

// Seed initial menu items if empty
const count = db.prepare("SELECT COUNT(*) as count FROM menu_items").get() as { count: number };
if (count.count === 0) {
  const insert = db.prepare("INSERT INTO menu_items (name, category, price) VALUES (?, ?, ?)");
  const seedItems = [
    ["Bintang Beer", "Beers", 35000],
    ["Heineken", "Beers", 45000],
    ["San Miguel", "Beers", 40000],
    ["Classic Mojito", "Cocktails", 85000],
    ["Margarita", "Cocktails", 90000],
    ["Negroni", "Cocktails", 95000],
    ["Jack Daniels", "Spirits", 110000],
    ["Craft Cola", "Craft Soda", 30000],
    ["Ginger Beer", "Craft Soda", 35000],
    ["Lemonade", "Craft Soda", 25000],
    ["Hatten Aga White", "Local Wine", 250000],
    ["Two Islands Shiraz", "Local Wine", 350000],
    ["Sababay Ludisia", "Local Wine", 300000],
    ["Chardonnay", "Wine Other", 550000],
    ["Cabernet Sauvignon", "Wine Other", 600000],
    ["Nasi Goreng", "Food", 45000],
    ["Chicken Wings", "Food", 40000],
    ["French Fries", "Food", 25000],
    ["Beef Burger", "Food", 65000]
  ];
  for (const item of seedItems) {
    insert.run(...item);
  }
}

// Seed initial users if empty
const userCount = db.prepare("SELECT COUNT(*) as count FROM users").get() as { count: number };
if (userCount.count === 0) {
  const insert = db.prepare("INSERT INTO users (email, password, role, badge, color, label) VALUES (?, ?, ?, ?, ?, ?)");
  const demoAccounts = [
    { role: "owner",    email: "owner@niksen.co",   password: "niksen2024", badge: "👑", color: "#ffd43b", label: "Owner" },
    { role: "manager",  email: "manager@niksen.co", password: "manager123", badge: "🔷", color: "#4da8f7", label: "Manager" },
    { role: "staff",    email: "staff@niksen.co",   password: "staff123",   badge: "🟢", color: "#00e87a", label: "Staff" },
    { role: "customer", email: "customer@niksen.co",password: "guest123",   badge: "🛒", color: "#cc5de8", label: "Customer" },
  ];
  for (const acc of demoAccounts) {
    const hashedPassword = bcrypt.hashSync(acc.password, 10);
    insert.run(acc.email, hashedPassword, acc.role, acc.badge, acc.color, acc.label);
  }
}

async function startServer() {
  const app = express();
  const PORT = 3000;

  app.use(express.json());
  app.use(cookieParser());
  app.use(session({
    secret: process.env.SESSION_SECRET || 'niksen-pos-secret',
    resave: false,
    saveUninitialized: false,
    cookie: {
      secure: true,
      sameSite: 'none',
      httpOnly: true,
      maxAge: 24 * 60 * 60 * 1000 // 24 hours
    }
  }));

  // Auth Routes
  app.post("/api/auth/login", (req, res) => {
    const { email, password } = req.body;
    const user = db.prepare("SELECT * FROM users WHERE email = ?").get(email) as any;
    
    if (!user || !bcrypt.compareSync(password, user.password)) {
      return res.status(401).json({ error: "Invalid email or password" });
    }

    const { password: _, ...userWithoutPassword } = user;
    (req.session as any).user = userWithoutPassword;
    res.json(userWithoutPassword);
  });

  app.post("/api/auth/logout", (req, res) => {
    req.session.destroy((err) => {
      if (err) return res.status(500).json({ error: "Could not log out" });
      res.clearCookie('connect.sid');
      res.json({ success: true });
    });
  });

  app.get("/api/auth/me", (req, res) => {
    if (!(req.session as any).user) {
      return res.status(401).json({ error: "Not authenticated" });
    }
    res.json((req.session as any).user);
  });

  app.get("/api/auth/google/enabled", (req, res) => {
    res.json({ enabled: !!(process.env.GOOGLE_CLIENT_ID && process.env.GOOGLE_CLIENT_SECRET) });
  });

  // API Routes
  app.get("/api/settings", (req, res) => {
    const settings = db.prepare("SELECT * FROM settings").all();
    const settingsMap = settings.reduce((acc: any, s: any) => {
      acc[s.key] = s.value;
      return acc;
    }, {});
    res.json(settingsMap);
  });

  app.post("/api/settings", (req, res) => {
    const { key, value } = req.body;
    if (!key) return res.status(400).json({ error: "Key is required" });
    db.prepare("INSERT OR REPLACE INTO settings (key, value) VALUES (?, ?)").run(key, value);
    res.json({ success: true });
  });

  // Google OAuth Endpoints
  // Google Business Profile Reviews Endpoint
  app.get("/api/google/reviews", async (req, res) => {
    const accessTokenRow = db.prepare("SELECT value FROM settings WHERE key = ?").get("google_access_token") as { value: string } | undefined;
    const refreshTokenRow = db.prepare("SELECT value FROM settings WHERE key = ?").get("google_refresh_token") as { value: string } | undefined;

    if (!accessTokenRow) {
      return res.status(401).json({ error: "Not connected to Google" });
    }

    let accessToken = accessTokenRow.value;

    const fetchFromGoogle = async (token: string) => {
      // 1. Get Account ID
      const accountsRes = await fetch('https://mybusinessbusinessinformation.googleapis.com/v1/accounts', {
        headers: { 'Authorization': `Bearer ${token}` }
      });
      const accountsData = await accountsRes.json();
      
      if (accountsData.error) throw new Error(accountsData.error.message);
      if (!accountsData.accounts || accountsData.accounts.length === 0) return { reviews: [], stats: null };

      const accountId = accountsData.accounts[0].name;

      // 2. Get Location ID
      const locationsRes = await fetch(`https://mybusinessbusinessinformation.googleapis.com/v1/${accountId}/locations?readMask=name,title`, {
        headers: { 'Authorization': `Bearer ${token}` }
      });
      const locationsData = await locationsRes.json();
      
      if (!locationsData.locations || locationsData.locations.length === 0) return { reviews: [], stats: null };
      const locationId = locationsData.locations[0].name;

      // 3. Get Reviews
      // Note: Reviews API is actually under mybusinessreviews.googleapis.com
      const reviewsRes = await fetch(`https://mybusinessreviews.googleapis.com/v1/${locationId}/reviews`, {
        headers: { 'Authorization': `Bearer ${token}` }
      });
      const reviewsData = await reviewsRes.json();

      return {
        reviews: reviewsData.reviews || [],
        locationName: locationsData.locations[0].title,
        averageRating: reviewsData.averageRating,
        totalReviewCount: reviewsData.totalReviewCount
      };
    };

    try {
      try {
        const data = await fetchFromGoogle(accessToken);
        res.json(data);
      } catch (err: any) {
        // If unauthorized, try to refresh token
        if (err.message?.includes('401') || err.message?.includes('unauthorized') || err.message?.includes('expired')) {
          if (refreshTokenRow) {
            const refreshRes = await fetch('https://oauth2.googleapis.com/token', {
              method: 'POST',
              headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
              body: new URLSearchParams({
                client_id: process.env.GOOGLE_CLIENT_ID || '',
                client_secret: process.env.GOOGLE_CLIENT_SECRET || '',
                refresh_token: refreshTokenRow.value,
                grant_type: 'refresh_token'
              })
            });
            const refreshData = await refreshRes.json();
            if (refreshData.access_token) {
              accessToken = refreshData.access_token;
              db.prepare("INSERT OR REPLACE INTO settings (key, value) VALUES (?, ?)").run("google_access_token", accessToken);
              const data = await fetchFromGoogle(accessToken);
              return res.json(data);
            }
          }
        }
        throw err;
      }
    } catch (error: any) {
      console.error("Google API Error:", error);
      res.status(500).json({ error: error.message || "Failed to fetch Google data" });
    }
  });

  app.get("/api/auth/google/status", (req, res) => {
    res.json({
      isConfigured: !!(process.env.GOOGLE_CLIENT_ID && process.env.GOOGLE_CLIENT_SECRET),
      clientId: process.env.GOOGLE_CLIENT_ID ? `${process.env.GOOGLE_CLIENT_ID.substring(0, 10)}...` : null
    });
  });

  app.get("/api/auth/google/url", (req, res) => {
    const redirectUri = `${req.protocol}://${req.get('host')}/auth/google/callback`;
    const params = new URLSearchParams({
      client_id: process.env.GOOGLE_CLIENT_ID || '',
      redirect_uri: redirectUri,
      response_type: 'code',
      scope: 'https://www.googleapis.com/auth/business.manage',
      access_type: 'offline',
      prompt: 'consent'
    });
    res.json({ url: `https://accounts.google.com/o/oauth2/v2/auth?${params.toString()}` });
  });

  app.get("/auth/google/callback", async (req, res) => {
    const { code } = req.query;
    const redirectUri = `${req.protocol}://${req.get('host')}/auth/google/callback`;

    try {
      const tokenResponse = await fetch('https://oauth2.googleapis.com/token', {
        method: 'POST',
        headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
        body: new URLSearchParams({
          code: code as string,
          client_id: process.env.GOOGLE_CLIENT_ID || '',
          client_secret: process.env.GOOGLE_CLIENT_SECRET || '',
          redirect_uri: redirectUri,
          grant_type: 'authorization_code'
        })
      });

      const tokens = await tokenResponse.json();
      if (tokens.access_token) {
        db.prepare("INSERT OR REPLACE INTO settings (key, value) VALUES (?, ?)").run("google_access_token", tokens.access_token);
        if (tokens.refresh_token) {
          db.prepare("INSERT OR REPLACE INTO settings (key, value) VALUES (?, ?)").run("google_refresh_token", tokens.refresh_token);
        }
      }

      res.send(`
        <html>
          <body style="font-family: sans-serif; display: flex; align-items: center; justify-content: center; height: 100vh; background: #f5f5f4;">
            <div style="text-align: center; background: white; padding: 2rem; border-radius: 1rem; box-shadow: 0 4px 6px -1px rgb(0 0 0 / 0.1);">
              <h2 style="color: #10b981;">Connected Successfully!</h2>
              <p style="color: #78716c;">Your Google Business Profile is now linked.</p>
              <script>
                if (window.opener) {
                  window.opener.postMessage({ type: 'OAUTH_AUTH_SUCCESS' }, '*');
                  window.close();
                } else {
                  window.location.href = '/';
                }
              </script>
            </div>
          </body>
        </html>
      `);
    } catch (error) {
      console.error("Google OAuth Error:", error);
      res.status(500).send("Authentication failed");
    }
  });
  app.get("/api/menu", (req, res) => {
    const items = db.prepare("SELECT * FROM menu_items").all();
    res.json(items);
  });

  app.post("/api/menu", (req, res) => {
    if (!(req.session as any).user || (req.session as any).user.role !== 'owner') {
      return res.status(403).json({ error: "Unauthorized" });
    }
    const { name, category, price, image_url } = req.body;
    const result = db.prepare("INSERT INTO menu_items (name, category, price, image_url) VALUES (?, ?, ?, ?)").run(name, category, price, image_url);
    res.json({ id: result.lastInsertRowid });
  });

  app.patch("/api/menu/:id", (req, res) => {
    const user = (req.session as any).user;
    if (!user || (user.role !== 'owner' && user.role !== 'manager')) {
      return res.status(403).json({ error: "Unauthorized" });
    }
    const { name, category, price, available, image_url } = req.body;
    
    // If manager, they can only update availability
    if (user.role === 'manager') {
      if (name !== undefined || category !== undefined || price !== undefined || image_url !== undefined) {
        return res.status(403).json({ error: "Only owners can edit item details" });
      }
    }

    const updates: string[] = [];
    const params: any[] = [];

    if (name !== undefined) {
      updates.push("name = ?");
      params.push(name);
    }
    if (category !== undefined) {
      updates.push("category = ?");
      params.push(category);
    }
    if (price !== undefined) {
      updates.push("price = ?");
      params.push(price);
    }
    if (available !== undefined) {
      updates.push("available = ?");
      params.push(available ? 1 : 0);
    }
    if (image_url !== undefined) {
      updates.push("image_url = ?");
      params.push(image_url);
    }

    if (updates.length > 0) {
      params.push(req.params.id);
      db.prepare(`UPDATE menu_items SET ${updates.join(", ")} WHERE id = ?`).run(...params);
    }
    
    res.json({ success: true });
  });

  app.delete("/api/menu/:id", (req, res) => {
    const user = (req.session as any).user;
    if (!user || user.role !== 'owner') {
      return res.status(403).json({ error: "Unauthorized" });
    }
    db.prepare("DELETE FROM menu_items WHERE id = ?").run(req.params.id);
    res.json({ success: true });
  });

  app.get("/api/orders", (req, res) => {
    const orders = db.prepare(`
      SELECT o.*, 
             (SELECT SUM(quantity * price_at_time) FROM order_items WHERE order_id = o.id) as subtotal
      FROM orders o
      ORDER BY created_at DESC
    `).all();
    
    const ordersWithTotal = orders.map((o: any) => {
      const discAmount = o.discount_type === 'percentage'
        ? (o.subtotal * (o.discount_value || 0) / 100)
        : (o.discount_value || 0);
      const discSubtotal = Math.max(0, o.subtotal - discAmount);
      return { ...o, total: discSubtotal * 1.15 };
    });
    
    res.json(ordersWithTotal);
  });

  app.get("/api/orders/:id", (req, res) => {
    const order = db.prepare(`
      SELECT o.*, 
             (SELECT SUM(quantity * price_at_time) FROM order_items WHERE order_id = o.id) as subtotal
      FROM orders o
      WHERE o.id = ?
    `).get(req.params.id);
    
    const items = db.prepare(`
      SELECT oi.*, mi.name 
      FROM order_items oi
      JOIN menu_items mi ON oi.menu_item_id = mi.id
      WHERE oi.order_id = ?
    `).all(req.params.id);
    
    const discAmount = order.discount_type === 'percentage'
      ? (order.subtotal * (order.discount_value || 0) / 100)
      : (order.discount_value || 0);
    const discSubtotal = Math.max(0, order.subtotal - discAmount);
    const total = discSubtotal * 1.15;
    
    res.json({ ...order, total, items });
  });

  app.post("/api/orders", (req, res) => {
    const { table_number, items, notes, discount_type, discount_value } = req.body;
    const transaction = db.transaction(() => {
      const orderResult = db.prepare("INSERT INTO orders (table_number, notes, discount_type, discount_value) VALUES (?, ?, ?, ?)").run(table_number, notes, discount_type, discount_value);
      const orderId = orderResult.lastInsertRowid;
      
      const insertItem = db.prepare("INSERT INTO order_items (order_id, menu_item_id, quantity, price_at_time) VALUES (?, ?, ?, ?)");
      for (const item of items) {
        insertItem.run(orderId, item.menu_item_id, item.quantity, item.price);
      }
      return orderId;
    });
    const orderId = transaction();
    res.json({ id: orderId });
  });

  app.post("/api/orders/:id/pay", (req, res) => {
    const { payment_method } = req.body;
    db.prepare("UPDATE orders SET status = 'paid', paid_at = CURRENT_TIMESTAMP, payment_method = ? WHERE id = ?").run(payment_method, req.params.id);
    res.json({ success: true });
  });

  app.patch("/api/orders/:id/status", (req, res) => {
    const { status } = req.body;
    const updates: string[] = ["status = ?"];
    const params: any[] = [status];

    if (status === 'paid') {
      updates.push("paid_at = CURRENT_TIMESTAMP");
    }

    params.push(req.params.id);
    db.prepare(`UPDATE orders SET ${updates.join(", ")} WHERE id = ?`).run(...params);
    res.json({ success: true });
  });

  app.get("/api/reports/daily", (req, res) => {
    const date = req.query.date || new Date().toISOString().split('T')[0];
    
    const paidOrders = db.prepare(`
      SELECT o.*, 
             (SELECT SUM(quantity * price_at_time) FROM order_items WHERE order_id = o.id) as subtotal
      FROM orders o
      WHERE status = 'paid' AND date(paid_at) = date(?)
    `).all(date);

    let totalRevenue = 0;
    for (const o of paidOrders) {
      const discAmount = o.discount_type === 'percentage'
        ? (o.subtotal * (o.discount_value || 0) / 100)
        : (o.discount_value || 0);
      const discSubtotal = Math.max(0, o.subtotal - discAmount);
      totalRevenue += discSubtotal * 1.15;
    }

    const summary = {
      total_orders: paidOrders.length,
      total_revenue: totalRevenue
    };

    const categoryBreakdown = db.prepare(`
      SELECT mi.category, SUM(oi.quantity * oi.price_at_time) as revenue
      FROM order_items oi
      JOIN menu_items mi ON oi.menu_item_id = mi.id
      JOIN orders o ON oi.order_id = o.id
      WHERE o.status = 'paid' AND date(o.paid_at) = date(?)
      GROUP BY mi.category
    `).all(date);

    const topItems = db.prepare(`
      SELECT mi.name, SUM(oi.quantity) as total_quantity
      FROM order_items oi
      JOIN menu_items mi ON oi.menu_item_id = mi.id
      JOIN orders o ON oi.order_id = o.id
      WHERE o.status = 'paid' AND date(o.paid_at) = date(?)
      GROUP BY mi.id
      ORDER BY total_quantity DESC
      LIMIT 5
    `).all(date);

    res.json({ summary, categoryBreakdown, topItems });
  });

  // Vite middleware for development
  if (process.env.NODE_ENV !== "production") {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: "spa",
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.join(process.cwd(), "dist");
    app.use(express.static(distPath));
    app.get("*", (req, res) => {
      res.sendFile(path.join(distPath, "index.html"));
    });
  }

  app.listen(PORT, "0.0.0.0", () => {
    console.log(`Server running on http://localhost:${PORT}`);
  });
}

startServer();
