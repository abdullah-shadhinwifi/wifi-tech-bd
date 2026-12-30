import crypto from "crypto";
import fs from "fs";
import path from "path";
import { createClient, SupabaseClient } from "@supabase/supabase-js";

const DB_PATH = path.resolve(process.cwd(), "data", "db.json");
const SESSION_TTL_MS = 24 * 60 * 60 * 1000;

export interface StoredAdminCredentials {
  username: string;
  salt: string;
  passwordHash: string;
  updatedAt: string;
}

export interface StoredSession {
  username: string;
  expiresAt: number;
}

const DEFAULT_ANALYTICS = {
  totalVisitors: 0,
  totalOrders: 0,
  whatsappClicks: 0,
  recentActivity: [] as Array<{
    id: string;
    action: string;
    details: string;
    timestamp: string;
  }>,
};

let cachedSupabase: SupabaseClient | null = null;
const memorySessions = new Map<string, StoredSession>();
let missingSchemaWarned = false;
let schemaMissingUntil = 0;

export class SupabaseSchemaError extends Error {
  public readonly statusCode = 503;
  constructor() {
    super(
      "Supabase টেবিলগুলো এখনো তৈরি হয়নি। আগে Supabase SQL Editor-এ supabase/schema.sql ও supabase/seed.sql রান করুন।"
    );
    this.name = "SupabaseSchemaError";
  }
}

export function isSchemaMissingError(err: any): boolean {
  if (!err) return false;
  const code = String(err.code || "");
  const msg = String(err.message || "");
  return (
    code === "PGRST205" ||
    code === "42P01" ||
    /could not find the table .* in the schema cache/i.test(msg) ||
    /relation .* does not exist/i.test(msg)
  );
}

function markSchemaMissing() {
  schemaMissingUntil = Date.now() + 10_000;
  if (!missingSchemaWarned) {
    missingSchemaWarned = true;
    console.warn(
      "[Supabase] Tables are not created yet (public.app_state missing). Serving local data/db.json for reads until you run supabase/schema.sql and supabase/seed.sql in Supabase SQL Editor."
    );
  }
}

function markSchemaReady() {
  schemaMissingUntil = 0;
  missingSchemaWarned = false;
}

function shouldAttemptSupabase(): boolean {
  return isSupabaseConfigured() && Date.now() >= schemaMissingUntil;
}

export function isSupabaseConfigured(): boolean {
  return Boolean(
    process.env.SUPABASE_URL?.trim() &&
      process.env.SUPABASE_SERVICE_ROLE_KEY?.trim()
  );
}

export async function checkSupabaseSchemaReady(): Promise<boolean> {
  if (!isSupabaseConfigured()) return true;
  try {
    const sb = getSupabase();
    const { error } = await sb.from("app_state").select("key").limit(1);
    if (error) {
      if (isSchemaMissingError(error)) {
        markSchemaMissing();
        return false;
      }
      return false;
    }
    markSchemaReady();
    return true;
  } catch {
    return false;
  }
}

function getSupabase(): SupabaseClient {
  if (!cachedSupabase) {
    const url = (process.env.SUPABASE_URL || "").trim();
    const serviceKey = (process.env.SUPABASE_SERVICE_ROLE_KEY || "").trim();
    if (!url || !serviceKey) {
      throw new Error("Supabase environment variables are missing");
    }
    cachedSupabase = createClient(url, serviceKey, {
      auth: {
        persistSession: false,
        autoRefreshToken: false,
      },
    });
  }
  return cachedSupabase;
}

function hashToken(token: string): string {
  return crypto.createHash("sha256").update(token).digest("hex");
}

function clampText(value: unknown, maxLen: number): string {
  if (typeof value !== "string") return "";
  return value.trim().slice(0, maxLen);
}

// ================= LOCAL JSON HELPERS (AI Studio / Dev Fallback) =================

function readLocalDb(): any | null {
  try {
    if (!fs.existsSync(DB_PATH)) return null;
    const raw = fs.readFileSync(DB_PATH, "utf-8");
    return JSON.parse(raw);
  } catch (err) {
    console.error("Failed to read local database:", err);
    return null;
  }
}

function writeLocalDb(data: any): boolean {
  try {
    const dir = path.dirname(DB_PATH);
    if (!fs.existsSync(dir)) {
      fs.mkdirSync(dir, { recursive: true });
    }
    const tmpPath = `${DB_PATH}.tmp`;
    fs.writeFileSync(tmpPath, JSON.stringify(data, null, 2), "utf-8");
    fs.renameSync(tmpPath, DB_PATH);
    return true;
  } catch (err) {
    console.error("Failed to write local database:", err);
    return false;
  }
}

function appendActivityToObj(analytics: any, action: string, details: string) {
  const base = analytics && typeof analytics === "object" ? analytics : { ...DEFAULT_ANALYTICS };
  const prevList = Array.isArray(base.recentActivity) ? base.recentActivity : [];
  return {
    totalVisitors: Number(base.totalVisitors) || 0,
    totalOrders: Number(base.totalOrders) || 0,
    whatsappClicks: Number(base.whatsappClicks) || 0,
    recentActivity: [
      {
        id: `act-${Date.now()}-${Math.floor(Math.random() * 1000)}`,
        action: clampText(action, 80),
        details: clampText(details, 200),
        timestamp: new Date().toISOString(),
      },
      ...prevList.slice(0, 29),
    ],
  };
}

// ================= SUPABASE ROW MAPPERS =================

function mapCategoryFromRow(row: any) {
  return {
    id: row.id,
    name: row.name,
    slug: row.slug,
    description: row.description ?? "",
    imageUrl: row.image_url ?? "/images/product-router.jpg",
    sortOrder: Number(row.sort_order ?? 1),
  };
}

function mapProductFromRow(row: any) {
  return {
    id: row.id,
    name: row.name,
    sku: row.sku ?? "",
    categoryId: row.category_id,
    brand: row.brand ?? "",
    model: row.model ?? "",
    priceBDT: Number(row.price_bdt ?? 0),
    compareAtPriceBDT: Number(row.compare_at_price_bdt ?? 0),
    stock: Number(row.stock ?? 0),
    warranty: row.warranty ?? "১ বছর ওয়ারেন্টি",
    unit: row.unit ?? "পিস",
    featured: Boolean(row.featured),
    isActive: row.is_active !== false,
    images: Array.isArray(row.images) ? row.images : [],
    shortDescription: row.short_description ?? "",
    description: row.description ?? "",
    specs: Array.isArray(row.specs) ? row.specs : [],
    createdAt: row.created_at,
  };
}

function mapOrderFromRow(row: any) {
  return {
    id: row.id,
    createdAt: row.created_at,
    customerName: row.customer_name,
    customerPhone: row.customer_phone,
    customerEmail: row.customer_email ?? "",
    district: row.district,
    address: row.address,
    deliveryZone: row.delivery_zone === "outside_dhaka" ? "outside_dhaka" : "inside_dhaka",
    deliveryFeeBDT: Number(row.delivery_fee_bdt ?? 0),
    subtotalBDT: Number(row.subtotal_bdt ?? 0),
    totalBDT: Number(row.total_bdt ?? 0),
    paymentMethod: row.payment_method,
    paymentSenderRef: row.payment_sender_ref ?? "",
    notes: row.notes ?? "",
    items: Array.isArray(row.items) ? row.items : [],
    status: row.status,
  };
}

async function getAppStateValue<T>(key: string, fallback: T): Promise<T> {
  const sb = getSupabase();
  const { data, error } = await sb
    .from("app_state")
    .select("value")
    .eq("key", key)
    .maybeSingle();

  if (error) {
    if (isSchemaMissingError(error)) {
      markSchemaMissing();
      throw new SupabaseSchemaError();
    }
    console.error(`Supabase read app_state[${key}] failed:`, error.message);
    throw error;
  }
  markSchemaReady();
  return data?.value !== undefined && data?.value !== null ? (data.value as T) : fallback;
}

async function setAppStateValue(key: string, value: any): Promise<boolean> {
  const sb = getSupabase();
  const { error } = await sb.from("app_state").upsert(
    {
      key,
      value,
      updated_at: new Date().toISOString(),
    },
    { onConflict: "key" }
  );

  if (error) {
    if (isSchemaMissingError(error)) {
      markSchemaMissing();
      throw new SupabaseSchemaError();
    }
    console.error(`Supabase write app_state[${key}] failed:`, error.message);
    return false;
  }
  markSchemaReady();
  return true;
}

// ================= PUBLIC STORAGE API =================

export function getStorageMode(): "supabase" | "local" {
  return isSupabaseConfigured() ? "supabase" : "local";
}

export async function getSettings(): Promise<any> {
  if (shouldAttemptSupabase()) {
    try {
      return await getAppStateValue("settings", {});
    } catch (err) {
      if (!(err instanceof SupabaseSchemaError)) throw err;
    }
  }
  const db = readLocalDb();
  return db?.settings || {};
}

export async function saveSettings(nextSettings: any): Promise<boolean> {
  if (isSupabaseConfigured()) {
    if (!shouldAttemptSupabase()) throw new SupabaseSchemaError();
    return setAppStateValue("settings", nextSettings);
  }
  const db = readLocalDb();
  if (!db) return false;
  db.settings = nextSettings;
  db.analytics = appendActivityToObj(
    db.analytics,
    "সেটিংস আপডেট",
    "স্টোর প্রোফাইল ও ডিজাইন সেটিংস আপডেট করা হয়েছে"
  );
  return writeLocalDb(db);
}

export async function getCategories(): Promise<any[]> {
  if (shouldAttemptSupabase()) {
    const sb = getSupabase();
    const { data, error } = await sb
      .from("categories")
      .select("*")
      .order("sort_order", { ascending: true })
      .order("created_at", { ascending: true });
    if (error) {
      if (!isSchemaMissingError(error)) throw error;
      markSchemaMissing();
    } else {
      markSchemaReady();
      return (data || []).map(mapCategoryFromRow);
    }
  }
  const db = readLocalDb();
  if (!db) throw new Error("Database unavailable");
  return Array.isArray(db.categories)
    ? [...db.categories].sort((a: any, b: any) => (a.sortOrder ?? 99) - (b.sortOrder ?? 99))
    : [];
}

export async function createCategory(newCat: any): Promise<any> {
  if (isSupabaseConfigured()) {
    if (!shouldAttemptSupabase()) throw new SupabaseSchemaError();
    const sb = getSupabase();
    const { data, error } = await sb
      .from("categories")
      .insert({
        id: newCat.id,
        name: newCat.name,
        slug: newCat.slug,
        description: newCat.description,
        image_url: newCat.imageUrl,
        sort_order: newCat.sortOrder,
      })
      .select()
      .single();
    if (error) {
      if (isSchemaMissingError(error)) {
        markSchemaMissing();
        throw new SupabaseSchemaError();
      }
      throw error;
    }
    await logActivity("নতুন ক্যাটাগরি", newCat.name);
    return mapCategoryFromRow(data);
  }
  const db = readLocalDb();
  if (!db) throw new Error("Database unavailable");
  db.categories = [...(Array.isArray(db.categories) ? db.categories : []), newCat];
  db.analytics = appendActivityToObj(db.analytics, "নতুন ক্যাটাগরি", newCat.name);
  writeLocalDb(db);
  return newCat;
}

export async function updateCategory(id: string, patch: any): Promise<any | null> {
  if (isSupabaseConfigured()) {
    const sb = getSupabase();
    const { data: existing, error: fetchErr } = await sb
      .from("categories")
      .select("*")
      .eq("id", id)
      .maybeSingle();
    if (fetchErr) throw fetchErr;
    if (!existing) return null;

    const { data, error } = await sb
      .from("categories")
      .update({
        name: patch.name ?? existing.name,
        description: patch.description ?? existing.description,
        image_url: patch.imageUrl ?? existing.image_url,
        sort_order: patch.sortOrder ?? existing.sort_order,
      })
      .eq("id", id)
      .select()
      .single();
    if (error) throw error;
    return mapCategoryFromRow(data);
  }
  const db = readLocalDb();
  if (!db) throw new Error("Database unavailable");
  const idx = (db.categories || []).findIndex((c: any) => c.id === id);
  if (idx === -1) return null;
  const existing = db.categories[idx];
  db.categories[idx] = {
    ...existing,
    name: patch.name ?? existing.name,
    description: patch.description ?? existing.description,
    imageUrl: patch.imageUrl ?? existing.imageUrl,
    sortOrder: patch.sortOrder ?? existing.sortOrder,
  };
  writeLocalDb(db);
  return db.categories[idx];
}

export async function countProductsInCategory(categoryId: string): Promise<number> {
  if (isSupabaseConfigured()) {
    const sb = getSupabase();
    const { count, error } = await sb
      .from("products")
      .select("id", { count: "exact", head: true })
      .eq("category_id", categoryId);
    if (error) throw error;
    return count ?? 0;
  }
  const db = readLocalDb();
  if (!db) throw new Error("Database unavailable");
  return (db.products || []).filter((p: any) => p.categoryId === categoryId).length;
}

export async function deleteCategory(id: string): Promise<boolean> {
  if (isSupabaseConfigured()) {
    const sb = getSupabase();
    const { error } = await sb.from("categories").delete().eq("id", id);
    if (error) throw error;
    return true;
  }
  const db = readLocalDb();
  if (!db) return false;
  db.categories = (db.categories || []).filter((c: any) => c.id !== id);
  return writeLocalDb(db);
}

export async function getProducts(activeOnly = false): Promise<any[]> {
  if (shouldAttemptSupabase()) {
    const sb = getSupabase();
    let query = sb.from("products").select("*").order("created_at", { ascending: false });
    if (activeOnly) {
      query = query.eq("is_active", true);
    }
    const { data, error } = await query;
    if (error) {
      if (!isSchemaMissingError(error)) throw error;
      markSchemaMissing();
    } else {
      markSchemaReady();
      return (data || []).map(mapProductFromRow);
    }
  }
  const db = readLocalDb();
  if (!db) throw new Error("Database unavailable");
  const list = Array.isArray(db.products) ? db.products : [];
  return activeOnly ? list.filter((p: any) => p.isActive !== false) : list;
}

export async function getProductById(id: string): Promise<any | null> {
  if (shouldAttemptSupabase()) {
    const sb = getSupabase();
    const { data, error } = await sb
      .from("products")
      .select("*")
      .eq("id", id)
      .maybeSingle();
    if (error) {
      if (!isSchemaMissingError(error)) throw error;
      markSchemaMissing();
    } else {
      markSchemaReady();
      return data ? mapProductFromRow(data) : null;
    }
  }
  const db = readLocalDb();
  if (!db) throw new Error("Database unavailable");
  return (db.products || []).find((p: any) => p.id === id) || null;
}

export async function createProduct(newProduct: any): Promise<any> {
  if (isSupabaseConfigured()) {
    const sb = getSupabase();
    const { data, error } = await sb
      .from("products")
      .insert({
        id: newProduct.id,
        name: newProduct.name,
        sku: newProduct.sku,
        category_id: newProduct.categoryId,
        brand: newProduct.brand,
        model: newProduct.model,
        price_bdt: newProduct.priceBDT,
        compare_at_price_bdt: newProduct.compareAtPriceBDT,
        stock: newProduct.stock,
        warranty: newProduct.warranty,
        unit: newProduct.unit,
        featured: newProduct.featured,
        is_active: newProduct.isActive,
        images: newProduct.images,
        short_description: newProduct.shortDescription,
        description: newProduct.description,
        specs: newProduct.specs,
        created_at: newProduct.createdAt,
      })
      .select()
      .single();
    if (error) throw error;
    await logActivity("নতুন পণ্য যোগ", `${newProduct.name} · ৳ ${newProduct.priceBDT}`);
    return mapProductFromRow(data);
  }
  const db = readLocalDb();
  if (!db) throw new Error("Database unavailable");
  db.products = [newProduct, ...(db.products || [])];
  db.analytics = appendActivityToObj(
    db.analytics,
    "নতুন পণ্য যোগ",
    `${newProduct.name} · ৳ ${newProduct.priceBDT}`
  );
  writeLocalDb(db);
  return newProduct;
}

export async function updateProduct(id: string, normalized: any): Promise<any | null> {
  if (isSupabaseConfigured()) {
    const sb = getSupabase();
    const { data, error } = await sb
      .from("products")
      .update({
        name: normalized.name,
        sku: normalized.sku,
        category_id: normalized.categoryId,
        brand: normalized.brand,
        model: normalized.model,
        price_bdt: normalized.priceBDT,
        compare_at_price_bdt: normalized.compareAtPriceBDT,
        stock: normalized.stock,
        warranty: normalized.warranty,
        unit: normalized.unit,
        featured: normalized.featured,
        is_active: normalized.isActive,
        images: normalized.images,
        short_description: normalized.shortDescription,
        description: normalized.description,
        specs: normalized.specs,
      })
      .eq("id", id)
      .select()
      .maybeSingle();
    if (error) throw error;
    if (!data) return null;
    await logActivity("পণ্য আপডেট", normalized.name);
    return mapProductFromRow(data);
  }
  const db = readLocalDb();
  if (!db) throw new Error("Database unavailable");
  const idx = (db.products || []).findIndex((p: any) => p.id === id);
  if (idx === -1) return null;
  db.products[idx] = { ...db.products[idx], ...normalized, id: db.products[idx].id };
  db.analytics = appendActivityToObj(db.analytics, "পণ্য আপডেট", normalized.name);
  writeLocalDb(db);
  return db.products[idx];
}

export async function deleteProduct(id: string): Promise<{ deleted: boolean; name?: string }> {
  if (isSupabaseConfigured()) {
    const sb = getSupabase();
    const { data: target, error: fetchErr } = await sb
      .from("products")
      .select("id,name")
      .eq("id", id)
      .maybeSingle();
    if (fetchErr) throw fetchErr;
    if (!target) return { deleted: false };

    const { error } = await sb.from("products").delete().eq("id", id);
    if (error) throw error;
    await logActivity("পণ্য ডিলিট", target.name);
    return { deleted: true, name: target.name };
  }
  const db = readLocalDb();
  if (!db) throw new Error("Database unavailable");
  const target = (db.products || []).find((p: any) => p.id === id);
  if (!target) return { deleted: false };
  db.products = (db.products || []).filter((p: any) => p.id !== id);
  db.analytics = appendActivityToObj(db.analytics, "পণ্য ডিলিট", target.name);
  writeLocalDb(db);
  return { deleted: true, name: target.name };
}

export async function getOrders(): Promise<any[]> {
  if (shouldAttemptSupabase()) {
    const sb = getSupabase();
    const { data, error } = await sb
      .from("orders")
      .select("*")
      .order("created_at", { ascending: false });
    if (error) {
      if (!isSchemaMissingError(error)) throw error;
      markSchemaMissing();
    } else {
      markSchemaReady();
      return (data || []).map(mapOrderFromRow);
    }
  }
  const db = readLocalDb();
  if (!db) throw new Error("Database unavailable");
  return Array.isArray(db.orders) ? db.orders : [];
}

export async function getOrderById(id: string): Promise<any | null> {
  const normalizedId = id.toUpperCase();
  if (shouldAttemptSupabase()) {
    const sb = getSupabase();
    const { data, error } = await sb
      .from("orders")
      .select("*")
      .ilike("id", normalizedId)
      .maybeSingle();
    if (error) {
      if (!isSchemaMissingError(error)) throw error;
      markSchemaMissing();
    } else {
      markSchemaReady();
      return data ? mapOrderFromRow(data) : null;
    }
  }
  const db = readLocalDb();
  if (!db) throw new Error("Database unavailable");
  return (db.orders || []).find((o: any) => String(o.id).toUpperCase() === normalizedId) || null;
}

export async function placeOrder(order: any): Promise<any> {
  if (isSupabaseConfigured()) {
    if (!shouldAttemptSupabase()) throw new SupabaseSchemaError();
    const sb = getSupabase();

    // Decrement stock for each verified item
    for (const item of order.items) {
      const { data: prod, error: fetchErr } = await sb
        .from("products")
        .select("stock")
        .eq("id", item.productId)
        .maybeSingle();
      if (fetchErr) throw fetchErr;
      if (prod) {
        const nextStock = Math.max(0, Number(prod.stock) - Number(item.quantity));
        const { error: updErr } = await sb
          .from("products")
          .update({ stock: nextStock })
          .eq("id", item.productId);
        if (updErr) throw updErr;
      }
    }

    const { data, error } = await sb
      .from("orders")
      .insert({
        id: order.id,
        created_at: order.createdAt,
        customer_name: order.customerName,
        customer_phone: order.customerPhone,
        customer_email: order.customerEmail,
        district: order.district,
        address: order.address,
        delivery_zone: order.deliveryZone,
        delivery_fee_bdt: order.deliveryFeeBDT,
        subtotal_bdt: order.subtotalBDT,
        total_bdt: order.totalBDT,
        payment_method: order.paymentMethod,
        payment_sender_ref: order.paymentSenderRef,
        notes: order.notes,
        items: order.items,
        status: order.status,
      })
      .select()
      .single();
    if (error) throw error;

    const currentAnalytics = await getAppStateValue("analytics", { ...DEFAULT_ANALYTICS });
    const nextAnalytics = appendActivityToObj(
      {
        ...currentAnalytics,
        totalOrders: (Number(currentAnalytics.totalOrders) || 0) + 1,
      },
      "নতুন অর্ডার",
      `${order.id} · ${order.customerName} (${order.district}) · ৳ ${order.totalBDT}`
    );
    await setAppStateValue("analytics", nextAnalytics);
    return mapOrderFromRow(data);
  }

  const db = readLocalDb();
  if (!db) throw new Error("Database unavailable");
  const products: any[] = Array.isArray(db.products) ? db.products : [];
  for (const item of order.items) {
    const product = products.find((p) => p.id === item.productId);
    if (product) {
      product.stock = Math.max(0, Number(product.stock) - item.quantity);
    }
  }
  db.orders = [order, ...(Array.isArray(db.orders) ? db.orders : [])];
  const currentAnalytics = db.analytics || { ...DEFAULT_ANALYTICS };
  db.analytics = appendActivityToObj(
    {
      ...currentAnalytics,
      totalOrders: (Number(currentAnalytics.totalOrders) || 0) + 1,
    },
    "নতুন অর্ডার",
    `${order.id} · ${order.customerName} (${order.district}) · ৳ ${order.totalBDT}`
  );
  if (!writeLocalDb(db)) throw new Error("Failed to save order");
  return order;
}

export async function updateOrderStatus(id: string, status: string): Promise<any | null> {
  if (isSupabaseConfigured()) {
    const sb = getSupabase();
    const { data: order, error: fetchErr } = await sb
      .from("orders")
      .select("*")
      .eq("id", id)
      .maybeSingle();
    if (fetchErr) throw fetchErr;
    if (!order) return null;

    const prevStatus = order.status;
    const { data: updated, error: updErr } = await sb
      .from("orders")
      .update({ status })
      .eq("id", id)
      .select()
      .single();
    if (updErr) throw updErr;

    // Restore stock when moving into Cancelled for the first time
    if (prevStatus !== "Cancelled" && status === "Cancelled" && Array.isArray(order.items)) {
      for (const item of order.items) {
        const { data: prod } = await sb
          .from("products")
          .select("stock")
          .eq("id", item.productId)
          .maybeSingle();
        if (prod) {
          await sb
            .from("products")
            .update({ stock: (Number(prod.stock) || 0) + (Number(item.quantity) || 0) })
            .eq("id", item.productId);
        }
      }
    }

    await logActivity("অর্ডার স্ট্যাটাস আপডেট", `${id} → ${status}`);
    return mapOrderFromRow(updated);
  }

  const db = readLocalDb();
  if (!db) throw new Error("Database unavailable");
  const order = (db.orders || []).find((o: any) => o.id === id);
  if (!order) return null;

  const prevStatus = order.status;
  order.status = status;
  if (prevStatus !== "Cancelled" && status === "Cancelled" && Array.isArray(order.items)) {
    for (const item of order.items) {
      const product = (db.products || []).find((p: any) => p.id === item.productId);
      if (product) {
        product.stock = (Number(product.stock) || 0) + (Number(item.quantity) || 0);
      }
    }
  }
  db.analytics = appendActivityToObj(db.analytics, "অর্ডার স্ট্যাটাস আপডেট", `${order.id} → ${status}`);
  writeLocalDb(db);
  return order;
}

export async function deleteOrder(id: string): Promise<boolean> {
  if (isSupabaseConfigured()) {
    const sb = getSupabase();
    const { error } = await sb.from("orders").delete().eq("id", id);
    if (error) throw error;
    return true;
  }
  const db = readLocalDb();
  if (!db) return false;
  db.orders = (db.orders || []).filter((o: any) => o.id !== id);
  return writeLocalDb(db);
}

export async function getNextOrderId(): Promise<string> {
  const orders = await getOrders();
  let maxNum = 1042;
  for (const o of orders) {
    const match = String(o.id || "").match(/(\d+)$/);
    if (match) {
      const parsed = Number(match[1]);
      if (Number.isFinite(parsed) && parsed > maxNum) maxNum = parsed;
    }
  }
  return `WTB-${maxNum + 1}`;
}

export async function getAnalytics(): Promise<any> {
  if (shouldAttemptSupabase()) {
    try {
      return await getAppStateValue("analytics", { ...DEFAULT_ANALYTICS });
    } catch (err) {
      if (!(err instanceof SupabaseSchemaError)) throw err;
    }
  }
  const db = readLocalDb();
  return db?.analytics || { ...DEFAULT_ANALYTICS };
}

export async function logActivity(action: string, details: string): Promise<void> {
  try {
    if (shouldAttemptSupabase()) {
      const current = await getAppStateValue("analytics", { ...DEFAULT_ANALYTICS });
      await setAppStateValue("analytics", appendActivityToObj(current, action, details));
      return;
    }
    if (isSupabaseConfigured()) return;
    const db = readLocalDb();
    if (!db) return;
    db.analytics = appendActivityToObj(db.analytics, action, details);
    writeLocalDb(db);
  } catch (err) {
    if (!(err instanceof SupabaseSchemaError)) {
      console.error("Failed to record activity:", err);
    }
  }
}

export async function trackEvent(type: string, details?: string): Promise<void> {
  if (isSupabaseConfigured()) {
    if (!shouldAttemptSupabase()) return;
    try {
      const current = await getAppStateValue("analytics", { ...DEFAULT_ANALYTICS });
      if (type === "pageview") {
        await setAppStateValue("analytics", {
          ...current,
          totalVisitors: (Number(current.totalVisitors) || 0) + 1,
        });
      } else if (type === "whatsapp_click") {
        await setAppStateValue(
          "analytics",
          appendActivityToObj(
            {
              ...current,
              whatsappClicks: (Number(current.whatsappClicks) || 0) + 1,
            },
            "হোয়াটসঅ্যাপ যোগাযোগ",
            details || "কাস্টমার হোয়াটসঅ্যাপে ক্লিক করেছেন"
          )
        );
      }
      return;
    } catch (err) {
      if (err instanceof SupabaseSchemaError) return;
      throw err;
    }
  }
  const db = readLocalDb();
  if (!db) throw new Error("Database unavailable");
  if (!db.analytics) db.analytics = { ...DEFAULT_ANALYTICS };
  if (type === "pageview") {
    db.analytics.totalVisitors = (Number(db.analytics.totalVisitors) || 0) + 1;
    writeLocalDb(db);
  } else if (type === "whatsapp_click") {
    db.analytics.whatsappClicks = (Number(db.analytics.whatsappClicks) || 0) + 1;
    db.analytics = appendActivityToObj(
      db.analytics,
      "হোয়াটসঅ্যাপ যোগাযোগ",
      details || "কাস্টমার হোয়াটসঅ্যাপে ক্লিক করেছেন"
    );
    writeLocalDb(db);
  }
}

// ================= ADMIN CREDENTIALS & SESSIONS =================

export async function getAdminCredentials(): Promise<StoredAdminCredentials | null> {
  if (shouldAttemptSupabase()) {
    try {
      const val = await getAppStateValue<StoredAdminCredentials | null>("admin_credentials", null);
      if (val && val.passwordHash && val.salt) return val;
      return null;
    } catch (err) {
      if (!(err instanceof SupabaseSchemaError)) throw err;
    }
  }
  const db = readLocalDb();
  if (db?.adminCredentials?.passwordHash && db?.adminCredentials?.salt) {
    return db.adminCredentials;
  }
  return null;
}

export async function saveAdminCredentials(creds: StoredAdminCredentials): Promise<boolean> {
  if (isSupabaseConfigured()) {
    if (!shouldAttemptSupabase()) throw new SupabaseSchemaError();
    return setAppStateValue("admin_credentials", creds);
  }
  const db = readLocalDb();
  if (!db) return false;
  db.adminCredentials = creds;
  return writeLocalDb(db);
}

export async function createSession(username: string): Promise<string> {
  const token = crypto.randomBytes(32).toString("hex");
  const tokenHash = hashToken(token);
  const expiresAtMs = Date.now() + SESSION_TTL_MS;

  if (isSupabaseConfigured()) {
    if (!shouldAttemptSupabase()) throw new SupabaseSchemaError();
    const sb = getSupabase();
    const { error } = await sb.from("admin_sessions").insert({
      token_hash: tokenHash,
      username,
      expires_at: new Date(expiresAtMs).toISOString(),
    });
    if (error) {
      if (isSchemaMissingError(error)) {
        markSchemaMissing();
        throw new SupabaseSchemaError();
      }
      throw error;
    }
    return token;
  }

  memorySessions.set(tokenHash, { username, expiresAt: expiresAtMs });
  return token;
}

export async function getSession(token: string | null): Promise<StoredSession | null> {
  if (!token) return null;
  const tokenHash = hashToken(token);

  if (shouldAttemptSupabase()) {
    const sb = getSupabase();
    const { data, error } = await sb
      .from("admin_sessions")
      .select("username, expires_at")
      .eq("token_hash", tokenHash)
      .maybeSingle();
    if (error) {
      if (isSchemaMissingError(error)) {
        markSchemaMissing();
        return null;
      }
      return null;
    }
    if (!data) return null;

    const expiresAt = new Date(data.expires_at).getTime();
    if (!Number.isFinite(expiresAt) || expiresAt < Date.now()) {
      await sb.from("admin_sessions").delete().eq("token_hash", tokenHash);
      return null;
    }
    return { username: data.username, expiresAt };
  }

  if (isSupabaseConfigured()) return null;

  const session = memorySessions.get(tokenHash);
  if (!session) return null;
  if (session.expiresAt < Date.now()) {
    memorySessions.delete(tokenHash);
    return null;
  }
  return session;
}

export async function deleteSession(token: string | null): Promise<void> {
  if (!token) return;
  const tokenHash = hashToken(token);

  if (isSupabaseConfigured()) {
    const sb = getSupabase();
    await sb.from("admin_sessions").delete().eq("token_hash", tokenHash);
    return;
  }

  memorySessions.delete(tokenHash);
}
