import crypto from "crypto";
import express, { Request, Response, NextFunction } from "express";
import {
  checkSupabaseSchemaReady,
  countProductsInCategory,
  createCategory,
  createProduct,
  createSession,
  deleteCategory,
  deleteOrder,
  deleteProduct,
  deleteSession,
  getAdminCredentials,
  getAnalytics,
  getCategories,
  getNextOrderId,
  getOrderById,
  getOrders,
  getProductById,
  getProducts,
  getSession,
  getSettings,
  getStorageMode,
  logActivity,
  placeOrder,
  saveAdminCredentials,
  saveSettings,
  SupabaseSchemaError,
  trackEvent,
  updateCategory,
  updateOrderStatus,
  updateProduct,
} from "./storage";

// Simple in-memory login throttle per IP (per runtime instance)
const loginAttempts = new Map<string, { count: number; resetAt: number }>();

const ALLOWED_PAYMENT_METHODS = new Set([
  "Cash on Delivery",
  "bKash",
  "Nagad",
  "Bank Transfer",
]);

const ALLOWED_ORDER_STATUSES = new Set([
  "Pending",
  "Confirmed",
  "Packing",
  "Shipped",
  "Delivered",
  "Cancelled",
]);

function getClientIp(req: Request): string {
  const fwd = req.headers["x-forwarded-for"];
  if (typeof fwd === "string" && fwd.trim()) {
    return fwd.split(",")[0].trim();
  }
  return req.socket.remoteAddress || "unknown";
}

function hashPassword(password: string, saltHex?: string): { salt: string; hash: string } {
  const salt = saltHex || crypto.randomBytes(16).toString("hex");
  const derived = crypto.scryptSync(password, salt, 64).toString("hex");
  return { salt, hash: derived };
}

function verifyPassword(password: string, salt: string, expectedHash: string): boolean {
  try {
    const derived = crypto.scryptSync(password, salt, 64);
    const expected = Buffer.from(expectedHash, "hex");
    if (derived.length !== expected.length) return false;
    return crypto.timingSafeEqual(derived, expected);
  } catch {
    return false;
  }
}

function safeCompareText(a: string, b: string): boolean {
  const bufA = Buffer.from(a);
  const bufB = Buffer.from(b);
  if (bufA.length !== bufB.length) return false;
  return crypto.timingSafeEqual(bufA, bufB);
}

function sanitizeUrl(value: unknown, fallback = ""): string {
  if (typeof value !== "string") return fallback;
  const trimmed = value.trim();
  if (!trimmed) return "";
  if (trimmed.startsWith("/") && !trimmed.startsWith("//")) return trimmed;
  if (/^https?:\/\//i.test(trimmed)) return trimmed;
  if (/^data:image\/(png|jpeg|jpg|webp|gif);base64,/i.test(trimmed)) return trimmed;
  return fallback;
}

function clampString(value: unknown, maxLen = 500, fallback = ""): string {
  if (typeof value !== "string") return fallback;
  return value.trim().slice(0, maxLen);
}

function sanitizeHexColor(value: unknown, fallback: string): string {
  if (typeof value !== "string") return fallback;
  const trimmed = value.trim();
  return /^#[0-9a-fA-F]{6}$/.test(trimmed) ? trimmed : fallback;
}

function extractBearerToken(req: Request): string | null {
  const auth = req.headers.authorization;
  if (!auth || !auth.startsWith("Bearer ")) return null;
  const token = auth.slice(7).trim();
  return token || null;
}

function getEnvPasscode(): string {
  return (process.env.ADMIN_PASSCODE || "").trim();
}

async function requireAdmin(req: Request, res: Response, next: NextFunction) {
  try {
    const token = extractBearerToken(req);
    if (!token) {
      return res.status(401).json({ error: "অ্যাডমিন লগইন প্রয়োজন" });
    }
    const session = await getSession(token);
    if (!session) {
      return res.status(401).json({ error: "সেশন মেয়াদোত্তীর্ণ হয়েছে, আবার লগইন করুন" });
    }
    next();
  } catch (err) {
    console.error("Auth check failed:", err);
    return res.status(500).json({ error: "সেশন যাচাই করতে সমস্যা হয়েছে" });
  }
}

function normalizeProductPayload(body: any, existing?: any) {
  const specs = Array.isArray(body.specs)
    ? body.specs
        .map((s: any) => ({
          label: clampString(s?.label, 60),
          value: clampString(s?.value, 140),
        }))
        .filter((s: any) => s.label && s.value)
        .slice(0, 20)
    : existing?.specs || [];

  const images = Array.isArray(body.images)
    ? body.images
        .map((img: any) => sanitizeUrl(img))
        .filter((img: string) => Boolean(img))
        .slice(0, 6)
    : existing?.images || [];

  const priceBDT = Math.max(0, Math.round(Number(body.priceBDT ?? existing?.priceBDT) || 0));
  const compareRaw = Number(body.compareAtPriceBDT ?? existing?.compareAtPriceBDT ?? 0);
  const compareAtPriceBDT = compareRaw > priceBDT ? Math.round(compareRaw) : 0;

  return {
    name: clampString(body.name, 160, existing?.name || ""),
    sku: clampString(
      body.sku,
      40,
      existing?.sku || `WTB-${Math.floor(1000 + Math.random() * 9000)}`
    ).toUpperCase(),
    categoryId: clampString(body.categoryId, 80, existing?.categoryId || ""),
    brand: clampString(body.brand, 60, existing?.brand || ""),
    model: clampString(body.model, 80, existing?.model || ""),
    priceBDT,
    compareAtPriceBDT,
    stock: Math.max(0, Math.floor(Number(body.stock ?? existing?.stock) || 0)),
    warranty: clampString(body.warranty, 80, existing?.warranty || "১ বছর ওয়ারেন্টি"),
    unit: clampString(body.unit, 20, existing?.unit || "পিস"),
    featured: body.featured !== undefined ? Boolean(body.featured) : Boolean(existing?.featured),
    isActive: body.isActive !== undefined ? Boolean(body.isActive) : existing?.isActive !== false,
    images: images.length > 0 ? images : ["/images/product-router.jpg"],
    shortDescription: clampString(body.shortDescription, 260, existing?.shortDescription || ""),
    description: clampString(body.description, 2000, existing?.description || ""),
    specs,
  };
}

export function createApp() {
  const app = express();
  app.set("trust proxy", true);
  app.use(express.json({ limit: "12mb" }));
  app.use(express.urlencoded({ extended: true, limit: "12mb" }));

  // Health check endpoint for deployment probes
  app.get("/api/health", async (_req, res) => {
    const storage = getStorageMode();
    const schemaReady = storage === "supabase" ? await checkSupabaseSchemaReady() : true;
    res.status(200).json({
      status: "ok",
      storage,
      schemaReady,
      ...(!schemaReady
        ? { setupHint: "Run supabase/schema.sql and supabase/seed.sql in Supabase SQL Editor" }
        : {}),
    });
  });

  // ================= PUBLIC STOREFRONT ROUTES =================

  app.get("/api/store", async (_req, res) => {
    try {
      const [settings, categories, products] = await Promise.all([
        getSettings(),
        getCategories(),
        getProducts(true),
      ]);
      res.json({ settings: settings || {}, categories, products });
    } catch (err) {
      console.error("GET /api/store failed:", err);
      res.status(500).json({ error: "ডেটাবেস পড়তে সমস্যা হয়েছে" });
    }
  });

  app.post("/api/analytics/track", async (req, res) => {
    try {
      const type = clampString(req.body?.type, 40);
      const details = clampString(req.body?.details, 140);
      if (type === "pageview" || type === "whatsapp_click") {
        await trackEvent(type, details);
      }
      res.json({ success: true });
    } catch (err) {
      console.error("POST /api/analytics/track failed:", err);
      res.status(500).json({ error: "ডেটাবেস ত্রুটি" });
    }
  });

  // Public order placement with server-side price & stock calculation
  app.post("/api/orders", async (req, res) => {
    try {
      const customerName = clampString(req.body?.customerName, 120);
      const customerPhone = clampString(req.body?.customerPhone, 30);
      const customerEmail = clampString(req.body?.customerEmail, 120);
      const district = clampString(req.body?.district, 60);
      const address = clampString(req.body?.address, 400);
      const deliveryZone = req.body?.deliveryZone === "outside_dhaka" ? "outside_dhaka" : "inside_dhaka";
      const paymentMethod = ALLOWED_PAYMENT_METHODS.has(req.body?.paymentMethod)
        ? req.body.paymentMethod
        : "Cash on Delivery";
      const paymentSenderRef = clampString(req.body?.paymentSenderRef, 80);
      const notes = clampString(req.body?.notes, 500);
      const requestedItems = Array.isArray(req.body?.items) ? req.body.items : [];

      if (!customerName || customerName.length < 2) {
        return res.status(400).json({ error: "আপনার সঠিক নাম লিখুন" });
      }
      const phoneDigits = customerPhone.replace(/[^\d]/g, "");
      if (phoneDigits.length < 10 || phoneDigits.length > 15) {
        return res.status(400).json({ error: "সঠিক মোবাইল নম্বর দিন (যেমন: 017XXXXXXXX)" });
      }
      if (!district || !address || address.length < 5) {
        return res.status(400).json({ error: "জেলা ও সম্পূর্ণ ডেলিভারি ঠিকানা লিখুন" });
      }
      if (requestedItems.length === 0 || requestedItems.length > 50) {
        return res.status(400).json({ error: "কার্টে অন্তত ১টি পণ্য থাকতে হবে" });
      }

      const [products, settings] = await Promise.all([getProducts(true), getSettings()]);
      const verifiedItems: any[] = [];
      let subtotalBDT = 0;

      for (const rawItem of requestedItems) {
        const productId = clampString(rawItem?.productId, 80);
        const qty = Math.floor(Number(rawItem?.quantity));
        if (!productId || !Number.isFinite(qty) || qty < 1 || qty > 100) {
          return res.status(400).json({ error: "অর্ডারের পণ্যের পরিমাণ সঠিক নয়" });
        }
        const product = products.find((p) => p.id === productId);
        if (!product) {
          return res.status(400).json({ error: "নির্বাচিত একটি পণ্য বর্তমানে পাওয়া যাচ্ছে না" });
        }
        if (Number(product.stock) < qty) {
          return res.status(400).json({
            error: `"${product.name}" পণ্যটি স্টকে মাত্র ${product.stock} টি আছে`,
          });
        }
        const unitPriceBDT = Math.max(0, Math.round(Number(product.priceBDT) || 0));
        subtotalBDT += unitPriceBDT * qty;
        verifiedItems.push({
          productId: product.id,
          name: product.name,
          sku: product.sku || "",
          unitPriceBDT,
          quantity: qty,
          imageUrl: sanitizeUrl(product.images?.[0]),
        });
      }

      const threshold = Number(settings?.freeDeliveryThresholdBDT) || 0;
      const zoneFee =
        deliveryZone === "inside_dhaka"
          ? Number(settings?.deliveryFeeInsideDhakaBDT) || 70
          : Number(settings?.deliveryFeeOutsideDhakaBDT) || 130;
      const deliveryFeeBDT = threshold > 0 && subtotalBDT >= threshold ? 0 : Math.max(0, zoneFee);
      const totalBDT = subtotalBDT + deliveryFeeBDT;

      const orderId = await getNextOrderId();
      const newOrder = {
        id: orderId,
        createdAt: new Date().toISOString(),
        customerName,
        customerPhone,
        customerEmail,
        district,
        address,
        deliveryZone,
        deliveryFeeBDT,
        subtotalBDT,
        totalBDT,
        paymentMethod,
        paymentSenderRef,
        notes,
        items: verifiedItems,
        status: "Pending",
      };

      const saved = await placeOrder(newOrder);
      res.status(201).json({ success: true, order: saved });
    } catch (err) {
      if (err instanceof SupabaseSchemaError) {
        return res.status(503).json({ error: err.message });
      }
      console.error("POST /api/orders failed:", err);
      res.status(500).json({ error: "অর্ডার সংরক্ষণ করা যায়নি" });
    }
  });

  // Public order tracking — returns non-PII summary unless phone matches
  app.get("/api/orders/track", async (req, res) => {
    try {
      const orderId = clampString(req.query.orderId, 40).toUpperCase();
      const phone = clampString(req.query.phone, 30).replace(/[^\d]/g, "");

      if (!orderId) {
        return res.status(400).json({ error: "অর্ডার আইডি দিন (যেমন: WTB-1041)" });
      }

      const order = await getOrderById(orderId);
      if (!order) {
        return res.status(404).json({ error: "এই আইডির কোনো অর্ডার পাওয়া যায়নি" });
      }

      const storedDigits = String(order.customerPhone || "").replace(/[^\d]/g, "");
      const phoneMatched = Boolean(phone && storedDigits.endsWith(phone.slice(-10)));

      if (phone && !phoneMatched) {
        return res.status(403).json({ error: "অর্ডার আইডি ও মোবাইল নম্বর মিলেনি" });
      }

      res.json({
        order: {
          id: order.id,
          createdAt: order.createdAt,
          status: order.status,
          district: order.district,
          deliveryFeeBDT: order.deliveryFeeBDT,
          subtotalBDT: order.subtotalBDT,
          totalBDT: order.totalBDT,
          paymentMethod: order.paymentMethod,
          items: order.items,
          ...(phoneMatched ? { customerName: order.customerName, address: order.address } : {}),
        },
      });
    } catch (err) {
      console.error("GET /api/orders/track failed:", err);
      res.status(500).json({ error: "ডেটাবেস ত্রুটি" });
    }
  });

  // ================= ADMIN AUTH ROUTES =================

  app.get("/api/admin/status", async (req, res) => {
    try {
      const envPass = getEnvPasscode();
      const savedCreds = await getAdminCredentials();
      const token = extractBearerToken(req);
      const session = await getSession(token);

      res.json({
        usesEnvPasscode: Boolean(envPass),
        needsSetup: !envPass && !savedCreds,
        authenticated: Boolean(session),
        username: session?.username || null,
      });
    } catch (err) {
      console.error("GET /api/admin/status failed:", err);
      res.status(500).json({ error: "ডেটাবেস ত্রুটি" });
    }
  });

  app.post("/api/admin/setup", async (req, res) => {
    try {
      if (getEnvPasscode()) {
        return res.status(403).json({
          error: "ADMIN_PASSCODE সেট করা আছে; সেটির মাধ্যমে লগইন করুন",
        });
      }
      const existing = await getAdminCredentials();
      if (existing) {
        return res.status(409).json({
          error: "অ্যাডমিন অ্যাকাউন্ট আগেই সেট করা হয়েছে। অনুগ্রহ করে লগইন করুন।",
        });
      }

      const username = clampString(req.body?.username, 50) || "admin";
      const password = typeof req.body?.password === "string" ? req.body.password.trim() : "";

      if (password.length < 6) {
        return res.status(400).json({ error: "পাসওয়ার্ড অন্তত ৬ অক্ষরের হতে হবে" });
      }

      const { salt, hash } = hashPassword(password);
      const ok = await saveAdminCredentials({
        username,
        salt,
        passwordHash: hash,
        updatedAt: new Date().toISOString(),
      });
      if (!ok) {
        return res.status(500).json({ error: "অ্যাডমিন পাসওয়ার্ড সংরক্ষণ করা যায়নি" });
      }

      const token = await createSession(username);
      res.status(201).json({ success: true, token, user: { username } });
    } catch (err) {
      console.error("POST /api/admin/setup failed:", err);
      res.status(500).json({ error: "ডেটাবেস ত্রুটি" });
    }
  });

  app.post("/api/admin/login", async (req, res) => {
    try {
      const ip = getClientIp(req);
      const now = Date.now();
      const attempt = loginAttempts.get(ip);
      if (attempt && attempt.resetAt > now && attempt.count >= 8) {
        return res.status(429).json({ error: "অনেকবার ভুল চেষ্টা হয়েছে। কিছুক্ষণ পরে আবার চেষ্টা করুন।" });
      }

      const username = clampString(req.body?.username, 60) || "admin";
      const password = typeof req.body?.password === "string" ? req.body.password.trim() : "";
      if (!password) {
        return res.status(400).json({ error: "পাসওয়ার্ড লিখুন" });
      }

      const envPass = getEnvPasscode();
      const savedCreds = await getAdminCredentials();

      let valid = false;
      let resolvedUsername = username;

      if (envPass) {
        valid = safeCompareText(password, envPass);
        resolvedUsername = "admin";
      } else if (savedCreds) {
        const userOk = safeCompareText(
          username.toLowerCase(),
          String(savedCreds.username || "admin").toLowerCase()
        );
        const passOk = verifyPassword(password, savedCreds.salt, savedCreds.passwordHash);
        valid = userOk && passOk;
        resolvedUsername = savedCreds.username || "admin";
      } else {
        return res.status(403).json({
          error: "প্রথমে অ্যাডমিন পাসওয়ার্ড সেটআপ করুন",
          needsSetup: true,
        });
      }

      if (!valid) {
        const nextCount = attempt && attempt.resetAt > now ? attempt.count + 1 : 1;
        loginAttempts.set(ip, { count: nextCount, resetAt: now + 5 * 60 * 1000 });
        return res.status(401).json({ error: "ইউজারনেম বা পাসওয়ার্ড সঠিক নয়" });
      }

      loginAttempts.delete(ip);
      const token = await createSession(resolvedUsername);
      res.json({ success: true, token, user: { username: resolvedUsername } });
    } catch (err) {
      if (err instanceof SupabaseSchemaError) {
        return res.status(503).json({ error: err.message });
      }
      console.error("POST /api/admin/login failed:", err);
      res.status(500).json({ error: "লগইন যাচাই করতে সমস্যা হয়েছে" });
    }
  });

  app.post("/api/admin/logout", async (req, res) => {
    try {
      const token = extractBearerToken(req);
      await deleteSession(token);
      res.json({ success: true });
    } catch {
      res.json({ success: true });
    }
  });

  app.post("/api/admin/change-password", requireAdmin, async (req, res) => {
    try {
      if (getEnvPasscode()) {
        return res.status(400).json({
          error:
            "পাসওয়ার্ড সার্ভারের ADMIN_PASSCODE থেকে নিয়ন্ত্রিত হচ্ছে। পরিবর্তন করতে Environment Variables আপডেট করুন।",
        });
      }

      const savedCreds = await getAdminCredentials();
      const currentPassword =
        typeof req.body?.currentPassword === "string" ? req.body.currentPassword.trim() : "";
      const newUsername = clampString(req.body?.newUsername, 50);
      const newPassword =
        typeof req.body?.newPassword === "string" ? req.body.newPassword.trim() : "";

      if (!savedCreds) {
        return res.status(400).json({ error: "আগে অ্যাডমিন অ্যাকাউন্ট সেটআপ করুন" });
      }
      if (!verifyPassword(currentPassword, savedCreds.salt, savedCreds.passwordHash)) {
        return res.status(403).json({ error: "বর্তমান পাসওয়ার্ডটি সঠিক নয়" });
      }
      if (newPassword.length < 6) {
        return res.status(400).json({ error: "নতুন পাসওয়ার্ড অন্তত ৬ অক্ষরের হতে হবে" });
      }

      const { salt, hash } = hashPassword(newPassword);
      const ok = await saveAdminCredentials({
        username: newUsername || savedCreds.username || "admin",
        salt,
        passwordHash: hash,
        updatedAt: new Date().toISOString(),
      });
      if (!ok) {
        return res.status(500).json({ error: "পাসওয়ার্ড আপডেট করা যায়নি" });
      }

      res.json({ success: true, message: "অ্যাডমিন পাসওয়ার্ড সফলভাবে আপডেট হয়েছে" });
    } catch (err) {
      console.error("POST /api/admin/change-password failed:", err);
      res.status(500).json({ error: "ডেটাবেস ত্রুটি" });
    }
  });

  // ================= PROTECTED ADMIN ROUTES =================

  app.get("/api/admin/overview", requireAdmin, async (_req, res) => {
    try {
      const [settings, categories, products, orders, analytics] = await Promise.all([
        getSettings(),
        getCategories(),
        getProducts(false),
        getOrders(),
        getAnalytics(),
      ]);
      res.json({ settings: settings || {}, categories, products, orders, analytics });
    } catch (err) {
      console.error("GET /api/admin/overview failed:", err);
      res.status(500).json({ error: "ডেটাবেস ত্রুটি" });
    }
  });

  app.put("/api/settings", requireAdmin, async (req, res) => {
    try {
      const existing = (await getSettings()) || {};
      const body = req.body || {};
      const nextSettings = {
        ...existing,
        storeName: clampString(body.storeName, 100, existing.storeName || "ওয়াইফাই টেক বিডি"),
        tagline: clampString(body.tagline, 200, existing.tagline || ""),
        description: clampString(body.description, 800, existing.description || ""),
        announcementEnabled: Boolean(body.announcementEnabled),
        announcementText: clampString(body.announcementText, 240, ""),
        heroTitle: clampString(body.heroTitle, 200, existing.heroTitle || ""),
        heroTitleEn: clampString(body.heroTitleEn, 200, existing.heroTitleEn || ""),
        heroSubtitle: clampString(body.heroSubtitle, 400, existing.heroSubtitle || ""),
        heroSubtitleEn: clampString(body.heroSubtitleEn, 400, existing.heroSubtitleEn || ""),
        heroImageUrl: sanitizeUrl(
          body.heroImageUrl,
          existing.heroImageUrl || "/images/hero-wifi-banner.jpg"
        ),
        heroBgImageUrl: sanitizeUrl(body.heroBgImageUrl, ""),
        heroBgColor: sanitizeHexColor(body.heroBgColor, "#041A47"),
        heroBgColorEnd: sanitizeHexColor(body.heroBgColorEnd, "#093E9E"),
        heroTextColor: sanitizeHexColor(body.heroTextColor, "#FFFFFF"),
        heroShowSideImage:
          body.heroShowSideImage !== undefined ? Boolean(body.heroShowSideImage) : false,
        heroPrimaryCta: clampString(body.heroPrimaryCta, 60, "সকল পণ্য দেখুন"),
        heroPrimaryCtaEn: clampString(body.heroPrimaryCtaEn, 60, "Browse Products"),
        heroSecondaryCta: clampString(body.heroSecondaryCta, 60, "অর্ডার ট্র্যাক"),
        heroSecondaryCtaEn: clampString(body.heroSecondaryCtaEn, 60, "Track Order"),
        globalBgColor: sanitizeHexColor(body.globalBgColor, "#F3F6FB"),
        globalBgImageUrl: sanitizeUrl(body.globalBgImageUrl, ""),
        primaryColor: sanitizeHexColor(body.primaryColor, "#0B63F6"),
        secondaryColor: sanitizeHexColor(body.secondaryColor, "#041A47"),
        trustItems: Array.isArray(body.trustItems)
          ? body.trustItems.slice(0, 4).map((item: any) => ({
              title: clampString(item?.title, 80, ""),
              subtitle: clampString(item?.subtitle, 120, ""),
              titleEn: clampString(item?.titleEn, 80, ""),
              subtitleEn: clampString(item?.subtitleEn, 120, ""),
            }))
          : existing.trustItems,
        logoType: body.logoType === "image" ? "image" : "badge",
        logoUrl: sanitizeUrl(body.logoUrl, ""),
        logoText: clampString(body.logoText, 4, "WT").toUpperCase(),
        phone: clampString(body.phone, 40, ""),
        whatsappNumber: clampString(body.whatsappNumber, 30, ""),
        email: clampString(body.email, 120, ""),
        address: clampString(body.address, 300, ""),
        businessHours: clampString(body.businessHours, 120, ""),
        deliveryFeeInsideDhakaBDT: Math.max(0, Math.round(Number(body.deliveryFeeInsideDhakaBDT) || 0)),
        deliveryFeeOutsideDhakaBDT: Math.max(
          0,
          Math.round(Number(body.deliveryFeeOutsideDhakaBDT) || 0)
        ),
        freeDeliveryThresholdBDT: Math.max(0, Math.round(Number(body.freeDeliveryThresholdBDT) || 0)),
        bkashNumber: clampString(body.bkashNumber, 80, ""),
        nagadNumber: clampString(body.nagadNumber, 80, ""),
        bankDetails: clampString(body.bankDetails, 300, ""),
        facebookUrl: sanitizeUrl(body.facebookUrl, ""),
        youtubeUrl: sanitizeUrl(body.youtubeUrl, ""),
        footerCopyright: clampString(body.footerCopyright, 120, "সর্বস্বত্ব সংরক্ষিত।"),
      };

      const ok = await saveSettings(nextSettings);
      if (!ok) {
        return res.status(500).json({ error: "সেটিংস সংরক্ষণ করা যায়নি" });
      }
      if (getStorageMode() === "supabase") {
        await logActivity("সেটিংস আপডেট", "স্টোর প্রোফাইল ও ডিজাইন সেটিংস আপডেট করা হয়েছে");
      }

      res.json({ success: true, settings: nextSettings });
    } catch (err) {
      console.error("PUT /api/settings failed:", err);
      res.status(500).json({ error: "ডেটাবেস ত্রুটি" });
    }
  });

  // Categories CRUD
  app.post("/api/categories", requireAdmin, async (req, res) => {
    try {
      const name = clampString(req.body?.name, 80);
      if (!name) return res.status(400).json({ error: "ক্যাটাগরির নাম লিখুন" });

      const categories = await getCategories();
      const slugBase =
        clampString(req.body?.slug, 60)
          .toLowerCase()
          .replace(/[^a-z0-9-]+/g, "-")
          .replace(/^-+|-+$/g, "") || `cat-${Date.now()}`;

      const newCat = {
        id: `cat-${Date.now()}`,
        name,
        slug: slugBase,
        description: clampString(req.body?.description, 200),
        imageUrl:
          sanitizeUrl(req.body?.imageUrl, "/images/product-router.jpg") ||
          "/images/product-router.jpg",
        sortOrder: Number.isFinite(Number(req.body?.sortOrder))
          ? Number(req.body.sortOrder)
          : categories.length + 1,
      };

      const saved = await createCategory(newCat);
      res.status(201).json({ success: true, category: saved });
    } catch (err) {
      console.error("POST /api/categories failed:", err);
      res.status(500).json({ error: "ডেটাবেস ত্রুটি" });
    }
  });

  app.put("/api/categories/:id", requireAdmin, async (req, res) => {
    try {
      const id = String(req.params.id);
      const saved = await updateCategory(id, {
        name: req.body?.name !== undefined ? clampString(req.body.name, 80) : undefined,
        description:
          req.body?.description !== undefined ? clampString(req.body.description, 200) : undefined,
        imageUrl:
          req.body?.imageUrl !== undefined
            ? sanitizeUrl(req.body.imageUrl, "/images/product-router.jpg") ||
              "/images/product-router.jpg"
            : undefined,
        sortOrder: Number.isFinite(Number(req.body?.sortOrder))
          ? Number(req.body.sortOrder)
          : undefined,
      });
      if (!saved) return res.status(404).json({ error: "ক্যাটাগরি পাওয়া যায়নি" });
      res.json({ success: true, category: saved });
    } catch (err) {
      console.error("PUT /api/categories/:id failed:", err);
      res.status(500).json({ error: "ডেটাবেস ত্রুটি" });
    }
  });

  app.delete("/api/categories/:id", requireAdmin, async (req, res) => {
    try {
      const id = String(req.params.id);
      const usedCount = await countProductsInCategory(id);
      if (usedCount > 0) {
        return res.status(400).json({
          error: `এই ক্যাটাগরিতে ${usedCount}টি পণ্য আছে। আগে পণ্যগুলো অন্য ক্যাটাগরিতে সরান বা ডিলিট করুন।`,
        });
      }
      await deleteCategory(id);
      res.json({ success: true });
    } catch (err) {
      console.error("DELETE /api/categories/:id failed:", err);
      res.status(500).json({ error: "ডেটাবেস ত্রুটি" });
    }
  });

  // Products CRUD
  app.post("/api/products", requireAdmin, async (req, res) => {
    try {
      const normalized = normalizeProductPayload(req.body || {});
      if (!normalized.name) return res.status(400).json({ error: "পণ্যের নাম লিখুন" });
      if (!normalized.categoryId)
        return res.status(400).json({ error: "একটি ক্যাটাগরি নির্বাচন করুন" });
      if (normalized.priceBDT <= 0)
        return res.status(400).json({ error: "পণ্যের সঠিক মূল্য (BDT) দিন" });

      const saved = await createProduct({
        id: `prod-${Date.now()}`,
        ...normalized,
        createdAt: new Date().toISOString(),
      });
      res.status(201).json({ success: true, product: saved });
    } catch (err) {
      console.error("POST /api/products failed:", err);
      res.status(500).json({ error: "ডেটাবেস ত্রুটি" });
    }
  });

  app.put("/api/products/:id", requireAdmin, async (req, res) => {
    try {
      const id = String(req.params.id);
      const existing = await getProductById(id);
      if (!existing) return res.status(404).json({ error: "পণ্যটি পাওয়া যায়নি" });

      const normalized = normalizeProductPayload(req.body || {}, existing);
      if (!normalized.name) return res.status(400).json({ error: "পণ্যের নাম লিখুন" });
      if (normalized.priceBDT <= 0) return res.status(400).json({ error: "পণ্যের সঠিক মূল্য দিন" });

      const saved = await updateProduct(id, normalized);
      res.json({ success: true, product: saved });
    } catch (err) {
      console.error("PUT /api/products/:id failed:", err);
      res.status(500).json({ error: "ডেটাবেস ত্রুটি" });
    }
  });

  app.delete("/api/products/:id", requireAdmin, async (req, res) => {
    try {
      const id = String(req.params.id);
      const result = await deleteProduct(id);
      if (!result.deleted) return res.status(404).json({ error: "পণ্যটি পাওয়া যায়নি" });
      res.json({ success: true });
    } catch (err) {
      console.error("DELETE /api/products/:id failed:", err);
      res.status(500).json({ error: "ডেটাবেস ত্রুটি" });
    }
  });

  // Orders CRUD (Admin)
  app.get("/api/orders", requireAdmin, async (_req, res) => {
    try {
      const orders = await getOrders();
      res.json({ orders });
    } catch (err) {
      console.error("GET /api/orders failed:", err);
      res.status(500).json({ error: "ডেটাবেস ত্রুটি" });
    }
  });

  app.put("/api/orders/:id/status", requireAdmin, async (req, res) => {
    try {
      const id = String(req.params.id);
      const status = clampString(req.body?.status, 30);
      if (!ALLOWED_ORDER_STATUSES.has(status)) {
        return res.status(400).json({ error: "সঠিক অর্ডার স্ট্যাটাস নির্বাচন করুন" });
      }
      const updated = await updateOrderStatus(id, status);
      if (!updated) return res.status(404).json({ error: "অর্ডারটি পাওয়া যায়নি" });
      res.json({ success: true, order: updated });
    } catch (err) {
      console.error("PUT /api/orders/:id/status failed:", err);
      res.status(500).json({ error: "ডেটাবেস ত্রুটি" });
    }
  });

  app.delete("/api/orders/:id", requireAdmin, async (req, res) => {
    try {
      const id = String(req.params.id);
      await deleteOrder(id);
      res.json({ success: true });
    } catch (err) {
      console.error("DELETE /api/orders/:id failed:", err);
      res.status(500).json({ error: "ডেটাবেস ত্রুটি" });
    }
  });

  return app;
}
