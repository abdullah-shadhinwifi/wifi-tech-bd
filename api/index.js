// server/createApp.ts
import crypto2 from "crypto";
import express from "express";

// server/storage.ts
import crypto from "crypto";
import fs from "fs";
import path from "path";
import { createClient } from "@supabase/supabase-js";
var DB_PATH = path.resolve(process.cwd(), "data", "db.json");
var SESSION_TTL_MS = 24 * 60 * 60 * 1e3;
var DEFAULT_ANALYTICS = {
  totalVisitors: 0,
  totalOrders: 0,
  whatsappClicks: 0,
  recentActivity: []
};
var cachedSupabase = null;
var memorySessions = /* @__PURE__ */ new Map();
var missingSchemaWarned = false;
var schemaMissingUntil = 0;
var lastSupabaseStatus = "ok";
var SupabaseSchemaError = class extends Error {
  constructor(message) {
    super(
      message || "Supabase \u099F\u09C7\u09AC\u09BF\u09B2\u0997\u09C1\u09B2\u09CB \u098F\u0996\u09A8\u09CB \u09A4\u09C8\u09B0\u09BF \u09B9\u09AF\u09BC\u09A8\u09BF\u0964 \u0986\u0997\u09C7 Supabase SQL Editor-\u098F supabase/schema.sql \u0993 supabase/seed.sql \u09B0\u09BE\u09A8 \u0995\u09B0\u09C1\u09A8\u0964"
    );
    this.statusCode = 503;
    this.name = "SupabaseSchemaError";
  }
};
function isSchemaMissingError(err) {
  if (!err) return false;
  const code = String(err.code || "");
  const msg = String(err.message || "");
  return code === "PGRST205" || code === "42P01" || /could not find the table .* in the schema cache/i.test(msg) || /relation .* does not exist/i.test(msg);
}
function isSupabaseConnectionOrAuthError(err) {
  if (!err) return null;
  const code = String(err.code || "");
  const msg = String(err.message || "");
  if (code === "PGRST301" || /invalid api key/i.test(msg) || /jwt/i.test(msg) || /unauthorized/i.test(msg)) {
    return "auth_error";
  }
  if (/fetch failed/i.test(msg) || /enotfound/i.test(msg) || /econnrefused/i.test(msg) || /etimedout/i.test(msg) || /network/i.test(msg) || /getaddrinfo/i.test(msg)) {
    return "connection_error";
  }
  return null;
}
function markSchemaMissing(reason = "missing_tables") {
  lastSupabaseStatus = reason;
  schemaMissingUntil = Date.now() + 1e4;
  if (!missingSchemaWarned) {
    missingSchemaWarned = true;
    if (reason === "missing_tables") {
      console.warn(
        "[Supabase] Tables are not created yet (public.app_state missing). Serving local data/db.json for reads until you run supabase/schema.sql and supabase/seed.sql in Supabase SQL Editor."
      );
    } else if (reason === "auth_error") {
      console.warn(
        "[Supabase] Authentication failed. Check SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY in environment variables."
      );
    } else {
      console.warn(
        "[Supabase] Connection failed (unreachable or paused project). Temporarily serving local data/db.json for reads."
      );
    }
  }
}
function markSchemaReady() {
  lastSupabaseStatus = "ok";
  schemaMissingUntil = 0;
  missingSchemaWarned = false;
}
function getSupabaseStatus() {
  return lastSupabaseStatus;
}
function shouldAttemptSupabase() {
  return isSupabaseConfigured() && Date.now() >= schemaMissingUntil;
}
function isSupabaseConfigured() {
  return Boolean(
    process.env.SUPABASE_URL?.trim() && process.env.SUPABASE_SERVICE_ROLE_KEY?.trim()
  );
}
async function checkSupabaseSchemaReady() {
  if (!isSupabaseConfigured()) return true;
  try {
    const sb = getSupabase();
    const { error } = await sb.from("app_state").select("key").limit(1);
    if (error) {
      if (isSchemaMissingError(error)) {
        markSchemaMissing("missing_tables");
      } else {
        const connErr = isSupabaseConnectionOrAuthError(error);
        markSchemaMissing(connErr || "connection_error");
      }
      return false;
    }
    markSchemaReady();
    return true;
  } catch (err) {
    const connErr = isSupabaseConnectionOrAuthError(err);
    markSchemaMissing(connErr || "connection_error");
    return false;
  }
}
function getSupabase() {
  if (!cachedSupabase) {
    const url = (process.env.SUPABASE_URL || "").trim();
    const serviceKey = (process.env.SUPABASE_SERVICE_ROLE_KEY || "").trim();
    if (!url || !serviceKey) {
      throw new Error("Supabase environment variables are missing");
    }
    cachedSupabase = createClient(url, serviceKey, {
      auth: {
        persistSession: false,
        autoRefreshToken: false
      }
    });
  }
  return cachedSupabase;
}
function hashToken(token) {
  return crypto.createHash("sha256").update(token).digest("hex");
}
function clampText(value, maxLen) {
  if (typeof value !== "string") return "";
  return value.trim().slice(0, maxLen);
}
function readLocalDb() {
  try {
    if (!fs.existsSync(DB_PATH)) return null;
    const raw = fs.readFileSync(DB_PATH, "utf-8");
    return JSON.parse(raw);
  } catch (err) {
    console.error("Failed to read local database:", err);
    return null;
  }
}
function writeLocalDb(data) {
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
function appendActivityToObj(analytics, action, details) {
  const base = analytics && typeof analytics === "object" ? analytics : { ...DEFAULT_ANALYTICS };
  const prevList = Array.isArray(base.recentActivity) ? base.recentActivity : [];
  return {
    totalVisitors: Number(base.totalVisitors) || 0,
    totalOrders: Number(base.totalOrders) || 0,
    whatsappClicks: Number(base.whatsappClicks) || 0,
    recentActivity: [
      {
        id: `act-${Date.now()}-${Math.floor(Math.random() * 1e3)}`,
        action: clampText(action, 80),
        details: clampText(details, 200),
        timestamp: (/* @__PURE__ */ new Date()).toISOString()
      },
      ...prevList.slice(0, 29)
    ]
  };
}
function mapCategoryFromRow(row) {
  return {
    id: row.id,
    name: row.name,
    slug: row.slug,
    description: row.description ?? "",
    imageUrl: row.image_url ?? "/images/product-router.jpg",
    sortOrder: Number(row.sort_order ?? 1)
  };
}
function mapProductFromRow(row) {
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
    warranty: row.warranty ?? "\u09E7 \u09AC\u099B\u09B0 \u0993\u09AF\u09BC\u09BE\u09B0\u09C7\u09A8\u09CD\u099F\u09BF",
    unit: row.unit ?? "\u09AA\u09BF\u09B8",
    featured: Boolean(row.featured),
    isActive: row.is_active !== false,
    images: Array.isArray(row.images) ? row.images : [],
    shortDescription: row.short_description ?? "",
    description: row.description ?? "",
    specs: Array.isArray(row.specs) ? row.specs : [],
    createdAt: row.created_at
  };
}
function mapOrderFromRow(row) {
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
    status: row.status
  };
}
async function getAppStateValue(key, fallback) {
  const sb = getSupabase();
  const { data, error } = await sb.from("app_state").select("value").eq("key", key).maybeSingle();
  if (error) {
    if (isSchemaMissingError(error)) {
      markSchemaMissing();
      throw new SupabaseSchemaError();
    }
    console.error(`Supabase read app_state[${key}] failed:`, error.message);
    throw error;
  }
  markSchemaReady();
  return data?.value !== void 0 && data?.value !== null ? data.value : fallback;
}
async function setAppStateValue(key, value) {
  const sb = getSupabase();
  const { error } = await sb.from("app_state").upsert(
    {
      key,
      value,
      updated_at: (/* @__PURE__ */ new Date()).toISOString()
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
function getStorageMode() {
  return isSupabaseConfigured() ? "supabase" : "local";
}
async function getSettings() {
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
async function saveSettings(nextSettings) {
  if (isSupabaseConfigured()) {
    if (!shouldAttemptSupabase()) throw new SupabaseSchemaError();
    return setAppStateValue("settings", nextSettings);
  }
  const db = readLocalDb();
  if (!db) return false;
  db.settings = nextSettings;
  db.analytics = appendActivityToObj(
    db.analytics,
    "\u09B8\u09C7\u099F\u09BF\u0982\u09B8 \u0986\u09AA\u09A1\u09C7\u099F",
    "\u09B8\u09CD\u099F\u09CB\u09B0 \u09AA\u09CD\u09B0\u09CB\u09AB\u09BE\u0987\u09B2 \u0993 \u09A1\u09BF\u099C\u09BE\u0987\u09A8 \u09B8\u09C7\u099F\u09BF\u0982\u09B8 \u0986\u09AA\u09A1\u09C7\u099F \u0995\u09B0\u09BE \u09B9\u09AF\u09BC\u09C7\u099B\u09C7"
  );
  return writeLocalDb(db);
}
async function getCategories() {
  if (shouldAttemptSupabase()) {
    const sb = getSupabase();
    const { data, error } = await sb.from("categories").select("*").order("sort_order", { ascending: true }).order("created_at", { ascending: true });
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
  return Array.isArray(db.categories) ? [...db.categories].sort((a, b) => (a.sortOrder ?? 99) - (b.sortOrder ?? 99)) : [];
}
async function createCategory(newCat) {
  if (isSupabaseConfigured()) {
    if (!shouldAttemptSupabase()) throw new SupabaseSchemaError();
    const sb = getSupabase();
    const { data, error } = await sb.from("categories").insert({
      id: newCat.id,
      name: newCat.name,
      slug: newCat.slug,
      description: newCat.description,
      image_url: newCat.imageUrl,
      sort_order: newCat.sortOrder
    }).select().single();
    if (error) {
      if (isSchemaMissingError(error)) {
        markSchemaMissing();
        throw new SupabaseSchemaError();
      }
      throw error;
    }
    await logActivity("\u09A8\u09A4\u09C1\u09A8 \u0995\u09CD\u09AF\u09BE\u099F\u09BE\u0997\u09B0\u09BF", newCat.name);
    return mapCategoryFromRow(data);
  }
  const db = readLocalDb();
  if (!db) throw new Error("Database unavailable");
  db.categories = [...Array.isArray(db.categories) ? db.categories : [], newCat];
  db.analytics = appendActivityToObj(db.analytics, "\u09A8\u09A4\u09C1\u09A8 \u0995\u09CD\u09AF\u09BE\u099F\u09BE\u0997\u09B0\u09BF", newCat.name);
  writeLocalDb(db);
  return newCat;
}
async function updateCategory(id, patch) {
  if (isSupabaseConfigured()) {
    const sb = getSupabase();
    const { data: existing2, error: fetchErr } = await sb.from("categories").select("*").eq("id", id).maybeSingle();
    if (fetchErr) throw fetchErr;
    if (!existing2) return null;
    const { data, error } = await sb.from("categories").update({
      name: patch.name ?? existing2.name,
      description: patch.description ?? existing2.description,
      image_url: patch.imageUrl ?? existing2.image_url,
      sort_order: patch.sortOrder ?? existing2.sort_order
    }).eq("id", id).select().single();
    if (error) throw error;
    return mapCategoryFromRow(data);
  }
  const db = readLocalDb();
  if (!db) throw new Error("Database unavailable");
  const idx = (db.categories || []).findIndex((c) => c.id === id);
  if (idx === -1) return null;
  const existing = db.categories[idx];
  db.categories[idx] = {
    ...existing,
    name: patch.name ?? existing.name,
    description: patch.description ?? existing.description,
    imageUrl: patch.imageUrl ?? existing.imageUrl,
    sortOrder: patch.sortOrder ?? existing.sortOrder
  };
  writeLocalDb(db);
  return db.categories[idx];
}
async function countProductsInCategory(categoryId) {
  if (isSupabaseConfigured()) {
    const sb = getSupabase();
    const { count, error } = await sb.from("products").select("id", { count: "exact", head: true }).eq("category_id", categoryId);
    if (error) throw error;
    return count ?? 0;
  }
  const db = readLocalDb();
  if (!db) throw new Error("Database unavailable");
  return (db.products || []).filter((p) => p.categoryId === categoryId).length;
}
async function deleteCategory(id) {
  if (isSupabaseConfigured()) {
    const sb = getSupabase();
    const { error } = await sb.from("categories").delete().eq("id", id);
    if (error) throw error;
    return true;
  }
  const db = readLocalDb();
  if (!db) return false;
  db.categories = (db.categories || []).filter((c) => c.id !== id);
  return writeLocalDb(db);
}
async function getProducts(activeOnly = false) {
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
  return activeOnly ? list.filter((p) => p.isActive !== false) : list;
}
async function getProductById(id) {
  if (shouldAttemptSupabase()) {
    const sb = getSupabase();
    const { data, error } = await sb.from("products").select("*").eq("id", id).maybeSingle();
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
  return (db.products || []).find((p) => p.id === id) || null;
}
async function createProduct(newProduct) {
  if (isSupabaseConfigured()) {
    const sb = getSupabase();
    const { data, error } = await sb.from("products").insert({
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
      created_at: newProduct.createdAt
    }).select().single();
    if (error) throw error;
    await logActivity("\u09A8\u09A4\u09C1\u09A8 \u09AA\u09A3\u09CD\u09AF \u09AF\u09CB\u0997", `${newProduct.name} \xB7 \u09F3 ${newProduct.priceBDT}`);
    return mapProductFromRow(data);
  }
  const db = readLocalDb();
  if (!db) throw new Error("Database unavailable");
  db.products = [newProduct, ...db.products || []];
  db.analytics = appendActivityToObj(
    db.analytics,
    "\u09A8\u09A4\u09C1\u09A8 \u09AA\u09A3\u09CD\u09AF \u09AF\u09CB\u0997",
    `${newProduct.name} \xB7 \u09F3 ${newProduct.priceBDT}`
  );
  writeLocalDb(db);
  return newProduct;
}
async function updateProduct(id, normalized) {
  if (isSupabaseConfigured()) {
    const sb = getSupabase();
    const { data, error } = await sb.from("products").update({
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
      specs: normalized.specs
    }).eq("id", id).select().maybeSingle();
    if (error) throw error;
    if (!data) return null;
    await logActivity("\u09AA\u09A3\u09CD\u09AF \u0986\u09AA\u09A1\u09C7\u099F", normalized.name);
    return mapProductFromRow(data);
  }
  const db = readLocalDb();
  if (!db) throw new Error("Database unavailable");
  const idx = (db.products || []).findIndex((p) => p.id === id);
  if (idx === -1) return null;
  db.products[idx] = { ...db.products[idx], ...normalized, id: db.products[idx].id };
  db.analytics = appendActivityToObj(db.analytics, "\u09AA\u09A3\u09CD\u09AF \u0986\u09AA\u09A1\u09C7\u099F", normalized.name);
  writeLocalDb(db);
  return db.products[idx];
}
async function deleteProduct(id) {
  if (isSupabaseConfigured()) {
    const sb = getSupabase();
    const { data: target2, error: fetchErr } = await sb.from("products").select("id,name").eq("id", id).maybeSingle();
    if (fetchErr) throw fetchErr;
    if (!target2) return { deleted: false };
    const { error } = await sb.from("products").delete().eq("id", id);
    if (error) throw error;
    await logActivity("\u09AA\u09A3\u09CD\u09AF \u09A1\u09BF\u09B2\u09BF\u099F", target2.name);
    return { deleted: true, name: target2.name };
  }
  const db = readLocalDb();
  if (!db) throw new Error("Database unavailable");
  const target = (db.products || []).find((p) => p.id === id);
  if (!target) return { deleted: false };
  db.products = (db.products || []).filter((p) => p.id !== id);
  db.analytics = appendActivityToObj(db.analytics, "\u09AA\u09A3\u09CD\u09AF \u09A1\u09BF\u09B2\u09BF\u099F", target.name);
  writeLocalDb(db);
  return { deleted: true, name: target.name };
}
async function getOrders() {
  if (shouldAttemptSupabase()) {
    const sb = getSupabase();
    const { data, error } = await sb.from("orders").select("*").order("created_at", { ascending: false });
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
async function getOrderById(id) {
  const normalizedId = id.toUpperCase();
  if (shouldAttemptSupabase()) {
    const sb = getSupabase();
    const { data, error } = await sb.from("orders").select("*").ilike("id", normalizedId).maybeSingle();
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
  return (db.orders || []).find((o) => String(o.id).toUpperCase() === normalizedId) || null;
}
async function placeOrder(order) {
  if (isSupabaseConfigured()) {
    if (!shouldAttemptSupabase()) throw new SupabaseSchemaError();
    const sb = getSupabase();
    for (const item of order.items) {
      const { data: prod, error: fetchErr } = await sb.from("products").select("stock").eq("id", item.productId).maybeSingle();
      if (fetchErr) throw fetchErr;
      if (prod) {
        const nextStock = Math.max(0, Number(prod.stock) - Number(item.quantity));
        const { error: updErr } = await sb.from("products").update({ stock: nextStock }).eq("id", item.productId);
        if (updErr) throw updErr;
      }
    }
    const { data, error } = await sb.from("orders").insert({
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
      status: order.status
    }).select().single();
    if (error) throw error;
    const currentAnalytics2 = await getAppStateValue("analytics", { ...DEFAULT_ANALYTICS });
    const nextAnalytics = appendActivityToObj(
      {
        ...currentAnalytics2,
        totalOrders: (Number(currentAnalytics2.totalOrders) || 0) + 1
      },
      "\u09A8\u09A4\u09C1\u09A8 \u0985\u09B0\u09CD\u09A1\u09BE\u09B0",
      `${order.id} \xB7 ${order.customerName} (${order.district}) \xB7 \u09F3 ${order.totalBDT}`
    );
    await setAppStateValue("analytics", nextAnalytics);
    return mapOrderFromRow(data);
  }
  const db = readLocalDb();
  if (!db) throw new Error("Database unavailable");
  const products = Array.isArray(db.products) ? db.products : [];
  for (const item of order.items) {
    const product = products.find((p) => p.id === item.productId);
    if (product) {
      product.stock = Math.max(0, Number(product.stock) - item.quantity);
    }
  }
  db.orders = [order, ...Array.isArray(db.orders) ? db.orders : []];
  const currentAnalytics = db.analytics || { ...DEFAULT_ANALYTICS };
  db.analytics = appendActivityToObj(
    {
      ...currentAnalytics,
      totalOrders: (Number(currentAnalytics.totalOrders) || 0) + 1
    },
    "\u09A8\u09A4\u09C1\u09A8 \u0985\u09B0\u09CD\u09A1\u09BE\u09B0",
    `${order.id} \xB7 ${order.customerName} (${order.district}) \xB7 \u09F3 ${order.totalBDT}`
  );
  if (!writeLocalDb(db)) throw new Error("Failed to save order");
  return order;
}
async function updateOrderStatus(id, status) {
  if (isSupabaseConfigured()) {
    const sb = getSupabase();
    const { data: order2, error: fetchErr } = await sb.from("orders").select("*").eq("id", id).maybeSingle();
    if (fetchErr) throw fetchErr;
    if (!order2) return null;
    const prevStatus2 = order2.status;
    const { data: updated, error: updErr } = await sb.from("orders").update({ status }).eq("id", id).select().single();
    if (updErr) throw updErr;
    if (prevStatus2 !== "Cancelled" && status === "Cancelled" && Array.isArray(order2.items)) {
      for (const item of order2.items) {
        const { data: prod } = await sb.from("products").select("stock").eq("id", item.productId).maybeSingle();
        if (prod) {
          await sb.from("products").update({ stock: (Number(prod.stock) || 0) + (Number(item.quantity) || 0) }).eq("id", item.productId);
        }
      }
    }
    await logActivity("\u0985\u09B0\u09CD\u09A1\u09BE\u09B0 \u09B8\u09CD\u099F\u09CD\u09AF\u09BE\u099F\u09BE\u09B8 \u0986\u09AA\u09A1\u09C7\u099F", `${id} \u2192 ${status}`);
    return mapOrderFromRow(updated);
  }
  const db = readLocalDb();
  if (!db) throw new Error("Database unavailable");
  const order = (db.orders || []).find((o) => o.id === id);
  if (!order) return null;
  const prevStatus = order.status;
  order.status = status;
  if (prevStatus !== "Cancelled" && status === "Cancelled" && Array.isArray(order.items)) {
    for (const item of order.items) {
      const product = (db.products || []).find((p) => p.id === item.productId);
      if (product) {
        product.stock = (Number(product.stock) || 0) + (Number(item.quantity) || 0);
      }
    }
  }
  db.analytics = appendActivityToObj(db.analytics, "\u0985\u09B0\u09CD\u09A1\u09BE\u09B0 \u09B8\u09CD\u099F\u09CD\u09AF\u09BE\u099F\u09BE\u09B8 \u0986\u09AA\u09A1\u09C7\u099F", `${order.id} \u2192 ${status}`);
  writeLocalDb(db);
  return order;
}
async function deleteOrder(id) {
  if (isSupabaseConfigured()) {
    const sb = getSupabase();
    const { error } = await sb.from("orders").delete().eq("id", id);
    if (error) throw error;
    return true;
  }
  const db = readLocalDb();
  if (!db) return false;
  db.orders = (db.orders || []).filter((o) => o.id !== id);
  return writeLocalDb(db);
}
async function getNextOrderId() {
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
async function getAnalytics() {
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
async function logActivity(action, details) {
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
async function trackEvent(type, details) {
  if (isSupabaseConfigured()) {
    if (!shouldAttemptSupabase()) return;
    try {
      const current = await getAppStateValue("analytics", { ...DEFAULT_ANALYTICS });
      if (type === "pageview") {
        await setAppStateValue("analytics", {
          ...current,
          totalVisitors: (Number(current.totalVisitors) || 0) + 1
        });
      } else if (type === "whatsapp_click") {
        await setAppStateValue(
          "analytics",
          appendActivityToObj(
            {
              ...current,
              whatsappClicks: (Number(current.whatsappClicks) || 0) + 1
            },
            "\u09B9\u09CB\u09AF\u09BC\u09BE\u099F\u09B8\u0985\u09CD\u09AF\u09BE\u09AA \u09AF\u09CB\u0997\u09BE\u09AF\u09CB\u0997",
            details || "\u0995\u09BE\u09B8\u09CD\u099F\u09AE\u09BE\u09B0 \u09B9\u09CB\u09AF\u09BC\u09BE\u099F\u09B8\u0985\u09CD\u09AF\u09BE\u09AA\u09C7 \u0995\u09CD\u09B2\u09BF\u0995 \u0995\u09B0\u09C7\u099B\u09C7\u09A8"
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
      "\u09B9\u09CB\u09AF\u09BC\u09BE\u099F\u09B8\u0985\u09CD\u09AF\u09BE\u09AA \u09AF\u09CB\u0997\u09BE\u09AF\u09CB\u0997",
      details || "\u0995\u09BE\u09B8\u09CD\u099F\u09AE\u09BE\u09B0 \u09B9\u09CB\u09AF\u09BC\u09BE\u099F\u09B8\u0985\u09CD\u09AF\u09BE\u09AA\u09C7 \u0995\u09CD\u09B2\u09BF\u0995 \u0995\u09B0\u09C7\u099B\u09C7\u09A8"
    );
    writeLocalDb(db);
  }
}
async function getAdminCredentials() {
  if (shouldAttemptSupabase()) {
    try {
      const val = await getAppStateValue("admin_credentials", null);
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
async function saveAdminCredentials(creds) {
  if (isSupabaseConfigured()) {
    if (!shouldAttemptSupabase()) throw new SupabaseSchemaError();
    return setAppStateValue("admin_credentials", creds);
  }
  const db = readLocalDb();
  if (!db) return false;
  db.adminCredentials = creds;
  return writeLocalDb(db);
}
async function createSession(username) {
  const token = crypto.randomBytes(32).toString("hex");
  const tokenHash = hashToken(token);
  const expiresAtMs = Date.now() + SESSION_TTL_MS;
  if (isSupabaseConfigured()) {
    if (!shouldAttemptSupabase()) throw new SupabaseSchemaError();
    const sb = getSupabase();
    const { error } = await sb.from("admin_sessions").insert({
      token_hash: tokenHash,
      username,
      expires_at: new Date(expiresAtMs).toISOString()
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
async function getSession(token) {
  if (!token) return null;
  const tokenHash = hashToken(token);
  if (shouldAttemptSupabase()) {
    const sb = getSupabase();
    const { data, error } = await sb.from("admin_sessions").select("username, expires_at").eq("token_hash", tokenHash).maybeSingle();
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
async function deleteSession(token) {
  if (!token) return;
  const tokenHash = hashToken(token);
  if (isSupabaseConfigured()) {
    const sb = getSupabase();
    await sb.from("admin_sessions").delete().eq("token_hash", tokenHash);
    return;
  }
  memorySessions.delete(tokenHash);
}

// server/createApp.ts
var loginAttempts = /* @__PURE__ */ new Map();
var ALLOWED_PAYMENT_METHODS = /* @__PURE__ */ new Set([
  "Cash on Delivery",
  "bKash",
  "Nagad",
  "Bank Transfer"
]);
var ALLOWED_ORDER_STATUSES = /* @__PURE__ */ new Set([
  "Pending",
  "Confirmed",
  "Packing",
  "Shipped",
  "Delivered",
  "Cancelled"
]);
function getClientIp(req) {
  const fwd = req.headers["x-forwarded-for"];
  if (typeof fwd === "string" && fwd.trim()) {
    return fwd.split(",")[0].trim();
  }
  return req.socket.remoteAddress || "unknown";
}
function hashPassword(password, saltHex) {
  const salt = saltHex || crypto2.randomBytes(16).toString("hex");
  const derived = crypto2.scryptSync(password, salt, 64).toString("hex");
  return { salt, hash: derived };
}
function verifyPassword(password, salt, expectedHash) {
  try {
    const derived = crypto2.scryptSync(password, salt, 64);
    const expected = Buffer.from(expectedHash, "hex");
    if (derived.length !== expected.length) return false;
    return crypto2.timingSafeEqual(derived, expected);
  } catch {
    return false;
  }
}
function safeCompareText(a, b) {
  const bufA = Buffer.from(a);
  const bufB = Buffer.from(b);
  if (bufA.length !== bufB.length) return false;
  return crypto2.timingSafeEqual(bufA, bufB);
}
function sanitizeUrl(value, fallback = "") {
  if (typeof value !== "string") return fallback;
  const trimmed = value.trim();
  if (!trimmed) return "";
  if (trimmed.startsWith("/") && !trimmed.startsWith("//")) return trimmed;
  if (/^https?:\/\//i.test(trimmed)) return trimmed;
  if (/^data:image\/(png|jpeg|jpg|webp|gif);base64,/i.test(trimmed)) return trimmed;
  return fallback;
}
function clampString(value, maxLen = 500, fallback = "") {
  if (typeof value !== "string") return fallback;
  return value.trim().slice(0, maxLen);
}
function sanitizeHexColor(value, fallback) {
  if (typeof value !== "string") return fallback;
  const trimmed = value.trim();
  return /^#[0-9a-fA-F]{6}$/.test(trimmed) ? trimmed : fallback;
}
function extractBearerToken(req) {
  const auth = req.headers.authorization;
  if (!auth || !auth.startsWith("Bearer ")) return null;
  const token = auth.slice(7).trim();
  return token || null;
}
function getEnvPasscode() {
  return (process.env.ADMIN_PASSCODE || "").trim();
}
async function requireAdmin(req, res, next) {
  try {
    const token = extractBearerToken(req);
    if (!token) {
      return res.status(401).json({ error: "\u0985\u09CD\u09AF\u09BE\u09A1\u09AE\u09BF\u09A8 \u09B2\u0997\u0987\u09A8 \u09AA\u09CD\u09B0\u09AF\u09BC\u09CB\u099C\u09A8" });
    }
    const session = await getSession(token);
    if (!session) {
      return res.status(401).json({ error: "\u09B8\u09C7\u09B6\u09A8 \u09AE\u09C7\u09AF\u09BC\u09BE\u09A6\u09CB\u09A4\u09CD\u09A4\u09C0\u09B0\u09CD\u09A3 \u09B9\u09AF\u09BC\u09C7\u099B\u09C7, \u0986\u09AC\u09BE\u09B0 \u09B2\u0997\u0987\u09A8 \u0995\u09B0\u09C1\u09A8" });
    }
    next();
  } catch (err) {
    console.error("Auth check failed:", err);
    return res.status(500).json({ error: "\u09B8\u09C7\u09B6\u09A8 \u09AF\u09BE\u099A\u09BE\u0987 \u0995\u09B0\u09A4\u09C7 \u09B8\u09AE\u09B8\u09CD\u09AF\u09BE \u09B9\u09AF\u09BC\u09C7\u099B\u09C7" });
  }
}
function normalizeProductPayload(body, existing) {
  const specs = Array.isArray(body.specs) ? body.specs.map((s) => ({
    label: clampString(s?.label, 60),
    value: clampString(s?.value, 140)
  })).filter((s) => s.label && s.value).slice(0, 20) : existing?.specs || [];
  const images = Array.isArray(body.images) ? body.images.map((img) => sanitizeUrl(img)).filter((img) => Boolean(img)).slice(0, 6) : existing?.images || [];
  const priceBDT = Math.max(0, Math.round(Number(body.priceBDT ?? existing?.priceBDT) || 0));
  const compareRaw = Number(body.compareAtPriceBDT ?? existing?.compareAtPriceBDT ?? 0);
  const compareAtPriceBDT = compareRaw > priceBDT ? Math.round(compareRaw) : 0;
  return {
    name: clampString(body.name, 160, existing?.name || ""),
    sku: clampString(
      body.sku,
      40,
      existing?.sku || `WTB-${Math.floor(1e3 + Math.random() * 9e3)}`
    ).toUpperCase(),
    categoryId: clampString(body.categoryId, 80, existing?.categoryId || ""),
    brand: clampString(body.brand, 60, existing?.brand || ""),
    model: clampString(body.model, 80, existing?.model || ""),
    priceBDT,
    compareAtPriceBDT,
    stock: Math.max(0, Math.floor(Number(body.stock ?? existing?.stock) || 0)),
    warranty: clampString(body.warranty, 80, existing?.warranty || "\u09E7 \u09AC\u099B\u09B0 \u0993\u09AF\u09BC\u09BE\u09B0\u09C7\u09A8\u09CD\u099F\u09BF"),
    unit: clampString(body.unit, 20, existing?.unit || "\u09AA\u09BF\u09B8"),
    featured: body.featured !== void 0 ? Boolean(body.featured) : Boolean(existing?.featured),
    isActive: body.isActive !== void 0 ? Boolean(body.isActive) : existing?.isActive !== false,
    images: images.length > 0 ? images : ["/images/product-router.jpg"],
    shortDescription: clampString(body.shortDescription, 260, existing?.shortDescription || ""),
    description: clampString(body.description, 2e3, existing?.description || ""),
    specs
  };
}
function createApp() {
  const app2 = express();
  app2.set("trust proxy", true);
  app2.use(express.json({ limit: "12mb" }));
  app2.use(express.urlencoded({ extended: true, limit: "12mb" }));
  app2.get("/api/health", async (_req, res) => {
    const storage = getStorageMode();
    const schemaReady = storage === "supabase" ? await checkSupabaseSchemaReady() : true;
    const supabaseStatus = storage === "supabase" ? getSupabaseStatus() : "ok";
    res.status(200).json({
      status: "ok",
      storage,
      schemaReady,
      ...storage === "supabase" ? { supabaseStatus } : {},
      ...!schemaReady && supabaseStatus === "missing_tables" ? { setupHint: "Run supabase/schema.sql and supabase/seed.sql in Supabase SQL Editor" } : !schemaReady && supabaseStatus === "auth_error" ? { setupHint: "Check SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY in environment variables" } : !schemaReady ? { setupHint: "Check that your Supabase project is active and reachable" } : {}
    });
  });
  app2.get("/api/store", async (_req, res) => {
    try {
      const [settings, categories, products] = await Promise.all([
        getSettings(),
        getCategories(),
        getProducts(true)
      ]);
      res.json({ settings: settings || {}, categories, products });
    } catch (err) {
      console.error("GET /api/store failed:", err);
      res.status(500).json({ error: "\u09A1\u09C7\u099F\u09BE\u09AC\u09C7\u09B8 \u09AA\u09A1\u09BC\u09A4\u09C7 \u09B8\u09AE\u09B8\u09CD\u09AF\u09BE \u09B9\u09AF\u09BC\u09C7\u099B\u09C7" });
    }
  });
  app2.post("/api/analytics/track", async (req, res) => {
    try {
      const type = clampString(req.body?.type, 40);
      const details = clampString(req.body?.details, 140);
      if (type === "pageview" || type === "whatsapp_click") {
        await trackEvent(type, details);
      }
      res.json({ success: true });
    } catch (err) {
      console.error("POST /api/analytics/track failed:", err);
      res.status(500).json({ error: "\u09A1\u09C7\u099F\u09BE\u09AC\u09C7\u09B8 \u09A4\u09CD\u09B0\u09C1\u099F\u09BF" });
    }
  });
  app2.post("/api/orders", async (req, res) => {
    try {
      const customerName = clampString(req.body?.customerName, 120);
      const customerPhone = clampString(req.body?.customerPhone, 30);
      const customerEmail = clampString(req.body?.customerEmail, 120);
      const district = clampString(req.body?.district, 60);
      const address = clampString(req.body?.address, 400);
      const deliveryZone = req.body?.deliveryZone === "outside_dhaka" ? "outside_dhaka" : "inside_dhaka";
      const paymentMethod = ALLOWED_PAYMENT_METHODS.has(req.body?.paymentMethod) ? req.body.paymentMethod : "Cash on Delivery";
      const paymentSenderRef = clampString(req.body?.paymentSenderRef, 80);
      const notes = clampString(req.body?.notes, 500);
      const requestedItems = Array.isArray(req.body?.items) ? req.body.items : [];
      if (!customerName || customerName.length < 2) {
        return res.status(400).json({ error: "\u0986\u09AA\u09A8\u09BE\u09B0 \u09B8\u09A0\u09BF\u0995 \u09A8\u09BE\u09AE \u09B2\u09BF\u0996\u09C1\u09A8" });
      }
      const phoneDigits = customerPhone.replace(/[^\d]/g, "");
      if (phoneDigits.length < 10 || phoneDigits.length > 15) {
        return res.status(400).json({ error: "\u09B8\u09A0\u09BF\u0995 \u09AE\u09CB\u09AC\u09BE\u0987\u09B2 \u09A8\u09AE\u09CD\u09AC\u09B0 \u09A6\u09BF\u09A8 (\u09AF\u09C7\u09AE\u09A8: 017XXXXXXXX)" });
      }
      if (!district || !address || address.length < 5) {
        return res.status(400).json({ error: "\u099C\u09C7\u09B2\u09BE \u0993 \u09B8\u09AE\u09CD\u09AA\u09C2\u09B0\u09CD\u09A3 \u09A1\u09C7\u09B2\u09BF\u09AD\u09BE\u09B0\u09BF \u09A0\u09BF\u0995\u09BE\u09A8\u09BE \u09B2\u09BF\u0996\u09C1\u09A8" });
      }
      if (requestedItems.length === 0 || requestedItems.length > 50) {
        return res.status(400).json({ error: "\u0995\u09BE\u09B0\u09CD\u099F\u09C7 \u0985\u09A8\u09CD\u09A4\u09A4 \u09E7\u099F\u09BF \u09AA\u09A3\u09CD\u09AF \u09A5\u09BE\u0995\u09A4\u09C7 \u09B9\u09AC\u09C7" });
      }
      const [products, settings] = await Promise.all([getProducts(true), getSettings()]);
      const verifiedItems = [];
      let subtotalBDT = 0;
      for (const rawItem of requestedItems) {
        const productId = clampString(rawItem?.productId, 80);
        const qty = Math.floor(Number(rawItem?.quantity));
        if (!productId || !Number.isFinite(qty) || qty < 1 || qty > 100) {
          return res.status(400).json({ error: "\u0985\u09B0\u09CD\u09A1\u09BE\u09B0\u09C7\u09B0 \u09AA\u09A3\u09CD\u09AF\u09C7\u09B0 \u09AA\u09B0\u09BF\u09AE\u09BE\u09A3 \u09B8\u09A0\u09BF\u0995 \u09A8\u09AF\u09BC" });
        }
        const product = products.find((p) => p.id === productId);
        if (!product) {
          return res.status(400).json({ error: "\u09A8\u09BF\u09B0\u09CD\u09AC\u09BE\u099A\u09BF\u09A4 \u098F\u0995\u099F\u09BF \u09AA\u09A3\u09CD\u09AF \u09AC\u09B0\u09CD\u09A4\u09AE\u09BE\u09A8\u09C7 \u09AA\u09BE\u0993\u09AF\u09BC\u09BE \u09AF\u09BE\u099A\u09CD\u099B\u09C7 \u09A8\u09BE" });
        }
        if (Number(product.stock) < qty) {
          return res.status(400).json({
            error: `"${product.name}" \u09AA\u09A3\u09CD\u09AF\u099F\u09BF \u09B8\u09CD\u099F\u0995\u09C7 \u09AE\u09BE\u09A4\u09CD\u09B0 ${product.stock} \u099F\u09BF \u0986\u099B\u09C7`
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
          imageUrl: sanitizeUrl(product.images?.[0])
        });
      }
      const threshold = Number(settings?.freeDeliveryThresholdBDT) || 0;
      const zoneFee = deliveryZone === "inside_dhaka" ? Number(settings?.deliveryFeeInsideDhakaBDT) || 70 : Number(settings?.deliveryFeeOutsideDhakaBDT) || 130;
      const deliveryFeeBDT = threshold > 0 && subtotalBDT >= threshold ? 0 : Math.max(0, zoneFee);
      const totalBDT = subtotalBDT + deliveryFeeBDT;
      const orderId = await getNextOrderId();
      const newOrder = {
        id: orderId,
        createdAt: (/* @__PURE__ */ new Date()).toISOString(),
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
        status: "Pending"
      };
      const saved = await placeOrder(newOrder);
      res.status(201).json({ success: true, order: saved });
    } catch (err) {
      if (err instanceof SupabaseSchemaError) {
        return res.status(503).json({ error: err.message });
      }
      console.error("POST /api/orders failed:", err);
      res.status(500).json({ error: "\u0985\u09B0\u09CD\u09A1\u09BE\u09B0 \u09B8\u0982\u09B0\u0995\u09CD\u09B7\u09A3 \u0995\u09B0\u09BE \u09AF\u09BE\u09AF\u09BC\u09A8\u09BF" });
    }
  });
  app2.get("/api/orders/track", async (req, res) => {
    try {
      const orderId = clampString(req.query.orderId, 40).toUpperCase();
      const phone = clampString(req.query.phone, 30).replace(/[^\d]/g, "");
      if (!orderId) {
        return res.status(400).json({ error: "\u0985\u09B0\u09CD\u09A1\u09BE\u09B0 \u0986\u0987\u09A1\u09BF \u09A6\u09BF\u09A8 (\u09AF\u09C7\u09AE\u09A8: WTB-1041)" });
      }
      const order = await getOrderById(orderId);
      if (!order) {
        return res.status(404).json({ error: "\u098F\u0987 \u0986\u0987\u09A1\u09BF\u09B0 \u0995\u09CB\u09A8\u09CB \u0985\u09B0\u09CD\u09A1\u09BE\u09B0 \u09AA\u09BE\u0993\u09AF\u09BC\u09BE \u09AF\u09BE\u09AF\u09BC\u09A8\u09BF" });
      }
      const storedDigits = String(order.customerPhone || "").replace(/[^\d]/g, "");
      const phoneMatched = Boolean(phone && storedDigits.endsWith(phone.slice(-10)));
      if (phone && !phoneMatched) {
        return res.status(403).json({ error: "\u0985\u09B0\u09CD\u09A1\u09BE\u09B0 \u0986\u0987\u09A1\u09BF \u0993 \u09AE\u09CB\u09AC\u09BE\u0987\u09B2 \u09A8\u09AE\u09CD\u09AC\u09B0 \u09AE\u09BF\u09B2\u09C7\u09A8\u09BF" });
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
          ...phoneMatched ? { customerName: order.customerName, address: order.address } : {}
        }
      });
    } catch (err) {
      console.error("GET /api/orders/track failed:", err);
      res.status(500).json({ error: "\u09A1\u09C7\u099F\u09BE\u09AC\u09C7\u09B8 \u09A4\u09CD\u09B0\u09C1\u099F\u09BF" });
    }
  });
  app2.get("/api/admin/status", async (req, res) => {
    try {
      const envPass = getEnvPasscode();
      const savedCreds = await getAdminCredentials();
      const token = extractBearerToken(req);
      const session = await getSession(token);
      res.json({
        usesEnvPasscode: Boolean(envPass),
        needsSetup: !envPass && !savedCreds,
        authenticated: Boolean(session),
        username: session?.username || null
      });
    } catch (err) {
      console.error("GET /api/admin/status failed:", err);
      res.status(500).json({ error: "\u09A1\u09C7\u099F\u09BE\u09AC\u09C7\u09B8 \u09A4\u09CD\u09B0\u09C1\u099F\u09BF" });
    }
  });
  app2.post("/api/admin/setup", async (req, res) => {
    try {
      if (getEnvPasscode()) {
        return res.status(403).json({
          error: "ADMIN_PASSCODE \u09B8\u09C7\u099F \u0995\u09B0\u09BE \u0986\u099B\u09C7; \u09B8\u09C7\u099F\u09BF\u09B0 \u09AE\u09BE\u09A7\u09CD\u09AF\u09AE\u09C7 \u09B2\u0997\u0987\u09A8 \u0995\u09B0\u09C1\u09A8"
        });
      }
      const existing = await getAdminCredentials();
      if (existing) {
        return res.status(409).json({
          error: "\u0985\u09CD\u09AF\u09BE\u09A1\u09AE\u09BF\u09A8 \u0985\u09CD\u09AF\u09BE\u0995\u09BE\u0989\u09A8\u09CD\u099F \u0986\u0997\u09C7\u0987 \u09B8\u09C7\u099F \u0995\u09B0\u09BE \u09B9\u09AF\u09BC\u09C7\u099B\u09C7\u0964 \u0985\u09A8\u09C1\u0997\u09CD\u09B0\u09B9 \u0995\u09B0\u09C7 \u09B2\u0997\u0987\u09A8 \u0995\u09B0\u09C1\u09A8\u0964"
        });
      }
      const username = clampString(req.body?.username, 50) || "admin";
      const password = typeof req.body?.password === "string" ? req.body.password.trim() : "";
      if (password.length < 6) {
        return res.status(400).json({ error: "\u09AA\u09BE\u09B8\u0993\u09AF\u09BC\u09BE\u09B0\u09CD\u09A1 \u0985\u09A8\u09CD\u09A4\u09A4 \u09EC \u0985\u0995\u09CD\u09B7\u09B0\u09C7\u09B0 \u09B9\u09A4\u09C7 \u09B9\u09AC\u09C7" });
      }
      const { salt, hash } = hashPassword(password);
      const ok = await saveAdminCredentials({
        username,
        salt,
        passwordHash: hash,
        updatedAt: (/* @__PURE__ */ new Date()).toISOString()
      });
      if (!ok) {
        return res.status(500).json({ error: "\u0985\u09CD\u09AF\u09BE\u09A1\u09AE\u09BF\u09A8 \u09AA\u09BE\u09B8\u0993\u09AF\u09BC\u09BE\u09B0\u09CD\u09A1 \u09B8\u0982\u09B0\u0995\u09CD\u09B7\u09A3 \u0995\u09B0\u09BE \u09AF\u09BE\u09AF\u09BC\u09A8\u09BF" });
      }
      const token = await createSession(username);
      res.status(201).json({ success: true, token, user: { username } });
    } catch (err) {
      console.error("POST /api/admin/setup failed:", err);
      res.status(500).json({ error: "\u09A1\u09C7\u099F\u09BE\u09AC\u09C7\u09B8 \u09A4\u09CD\u09B0\u09C1\u099F\u09BF" });
    }
  });
  app2.post("/api/admin/login", async (req, res) => {
    try {
      const ip = getClientIp(req);
      const now = Date.now();
      const attempt = loginAttempts.get(ip);
      if (attempt && attempt.resetAt > now && attempt.count >= 8) {
        return res.status(429).json({ error: "\u0985\u09A8\u09C7\u0995\u09AC\u09BE\u09B0 \u09AD\u09C1\u09B2 \u099A\u09C7\u09B7\u09CD\u099F\u09BE \u09B9\u09AF\u09BC\u09C7\u099B\u09C7\u0964 \u0995\u09BF\u099B\u09C1\u0995\u09CD\u09B7\u09A3 \u09AA\u09B0\u09C7 \u0986\u09AC\u09BE\u09B0 \u099A\u09C7\u09B7\u09CD\u099F\u09BE \u0995\u09B0\u09C1\u09A8\u0964" });
      }
      const username = clampString(req.body?.username, 60) || "admin";
      const password = typeof req.body?.password === "string" ? req.body.password.trim() : "";
      if (!password) {
        return res.status(400).json({ error: "\u09AA\u09BE\u09B8\u0993\u09AF\u09BC\u09BE\u09B0\u09CD\u09A1 \u09B2\u09BF\u0996\u09C1\u09A8" });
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
          error: "\u09AA\u09CD\u09B0\u09A5\u09AE\u09C7 \u0985\u09CD\u09AF\u09BE\u09A1\u09AE\u09BF\u09A8 \u09AA\u09BE\u09B8\u0993\u09AF\u09BC\u09BE\u09B0\u09CD\u09A1 \u09B8\u09C7\u099F\u0986\u09AA \u0995\u09B0\u09C1\u09A8",
          needsSetup: true
        });
      }
      if (!valid) {
        const nextCount = attempt && attempt.resetAt > now ? attempt.count + 1 : 1;
        loginAttempts.set(ip, { count: nextCount, resetAt: now + 5 * 60 * 1e3 });
        return res.status(401).json({ error: "\u0987\u0989\u099C\u09BE\u09B0\u09A8\u09C7\u09AE \u09AC\u09BE \u09AA\u09BE\u09B8\u0993\u09AF\u09BC\u09BE\u09B0\u09CD\u09A1 \u09B8\u09A0\u09BF\u0995 \u09A8\u09AF\u09BC" });
      }
      loginAttempts.delete(ip);
      const token = await createSession(resolvedUsername);
      res.json({ success: true, token, user: { username: resolvedUsername } });
    } catch (err) {
      if (err instanceof SupabaseSchemaError) {
        return res.status(503).json({ error: err.message });
      }
      console.error("POST /api/admin/login failed:", err);
      res.status(500).json({ error: "\u09B2\u0997\u0987\u09A8 \u09AF\u09BE\u099A\u09BE\u0987 \u0995\u09B0\u09A4\u09C7 \u09B8\u09AE\u09B8\u09CD\u09AF\u09BE \u09B9\u09AF\u09BC\u09C7\u099B\u09C7" });
    }
  });
  app2.post("/api/admin/logout", async (req, res) => {
    try {
      const token = extractBearerToken(req);
      await deleteSession(token);
      res.json({ success: true });
    } catch {
      res.json({ success: true });
    }
  });
  app2.post("/api/admin/change-password", requireAdmin, async (req, res) => {
    try {
      if (getEnvPasscode()) {
        return res.status(400).json({
          error: "\u09AA\u09BE\u09B8\u0993\u09AF\u09BC\u09BE\u09B0\u09CD\u09A1 \u09B8\u09BE\u09B0\u09CD\u09AD\u09BE\u09B0\u09C7\u09B0 ADMIN_PASSCODE \u09A5\u09C7\u0995\u09C7 \u09A8\u09BF\u09AF\u09BC\u09A8\u09CD\u09A4\u09CD\u09B0\u09BF\u09A4 \u09B9\u099A\u09CD\u099B\u09C7\u0964 \u09AA\u09B0\u09BF\u09AC\u09B0\u09CD\u09A4\u09A8 \u0995\u09B0\u09A4\u09C7 Environment Variables \u0986\u09AA\u09A1\u09C7\u099F \u0995\u09B0\u09C1\u09A8\u0964"
        });
      }
      const savedCreds = await getAdminCredentials();
      const currentPassword = typeof req.body?.currentPassword === "string" ? req.body.currentPassword.trim() : "";
      const newUsername = clampString(req.body?.newUsername, 50);
      const newPassword = typeof req.body?.newPassword === "string" ? req.body.newPassword.trim() : "";
      if (!savedCreds) {
        return res.status(400).json({ error: "\u0986\u0997\u09C7 \u0985\u09CD\u09AF\u09BE\u09A1\u09AE\u09BF\u09A8 \u0985\u09CD\u09AF\u09BE\u0995\u09BE\u0989\u09A8\u09CD\u099F \u09B8\u09C7\u099F\u0986\u09AA \u0995\u09B0\u09C1\u09A8" });
      }
      if (!verifyPassword(currentPassword, savedCreds.salt, savedCreds.passwordHash)) {
        return res.status(403).json({ error: "\u09AC\u09B0\u09CD\u09A4\u09AE\u09BE\u09A8 \u09AA\u09BE\u09B8\u0993\u09AF\u09BC\u09BE\u09B0\u09CD\u09A1\u099F\u09BF \u09B8\u09A0\u09BF\u0995 \u09A8\u09AF\u09BC" });
      }
      if (newPassword.length < 6) {
        return res.status(400).json({ error: "\u09A8\u09A4\u09C1\u09A8 \u09AA\u09BE\u09B8\u0993\u09AF\u09BC\u09BE\u09B0\u09CD\u09A1 \u0985\u09A8\u09CD\u09A4\u09A4 \u09EC \u0985\u0995\u09CD\u09B7\u09B0\u09C7\u09B0 \u09B9\u09A4\u09C7 \u09B9\u09AC\u09C7" });
      }
      const { salt, hash } = hashPassword(newPassword);
      const ok = await saveAdminCredentials({
        username: newUsername || savedCreds.username || "admin",
        salt,
        passwordHash: hash,
        updatedAt: (/* @__PURE__ */ new Date()).toISOString()
      });
      if (!ok) {
        return res.status(500).json({ error: "\u09AA\u09BE\u09B8\u0993\u09AF\u09BC\u09BE\u09B0\u09CD\u09A1 \u0986\u09AA\u09A1\u09C7\u099F \u0995\u09B0\u09BE \u09AF\u09BE\u09AF\u09BC\u09A8\u09BF" });
      }
      res.json({ success: true, message: "\u0985\u09CD\u09AF\u09BE\u09A1\u09AE\u09BF\u09A8 \u09AA\u09BE\u09B8\u0993\u09AF\u09BC\u09BE\u09B0\u09CD\u09A1 \u09B8\u09AB\u09B2\u09AD\u09BE\u09AC\u09C7 \u0986\u09AA\u09A1\u09C7\u099F \u09B9\u09AF\u09BC\u09C7\u099B\u09C7" });
    } catch (err) {
      console.error("POST /api/admin/change-password failed:", err);
      res.status(500).json({ error: "\u09A1\u09C7\u099F\u09BE\u09AC\u09C7\u09B8 \u09A4\u09CD\u09B0\u09C1\u099F\u09BF" });
    }
  });
  app2.get("/api/admin/overview", requireAdmin, async (_req, res) => {
    try {
      const [settings, categories, products, orders, analytics] = await Promise.all([
        getSettings(),
        getCategories(),
        getProducts(false),
        getOrders(),
        getAnalytics()
      ]);
      res.json({ settings: settings || {}, categories, products, orders, analytics });
    } catch (err) {
      console.error("GET /api/admin/overview failed:", err);
      res.status(500).json({ error: "\u09A1\u09C7\u099F\u09BE\u09AC\u09C7\u09B8 \u09A4\u09CD\u09B0\u09C1\u099F\u09BF" });
    }
  });
  app2.put("/api/settings", requireAdmin, async (req, res) => {
    try {
      const existing = await getSettings() || {};
      const body = req.body || {};
      const nextSettings = {
        ...existing,
        storeName: clampString(body.storeName, 100, existing.storeName || "\u0993\u09AF\u09BC\u09BE\u0987\u09AB\u09BE\u0987 \u099F\u09C7\u0995 \u09AC\u09BF\u09A1\u09BF"),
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
        heroShowSideImage: body.heroShowSideImage !== void 0 ? Boolean(body.heroShowSideImage) : false,
        heroPrimaryCta: clampString(body.heroPrimaryCta, 60, "\u09B8\u0995\u09B2 \u09AA\u09A3\u09CD\u09AF \u09A6\u09C7\u0996\u09C1\u09A8"),
        heroPrimaryCtaEn: clampString(body.heroPrimaryCtaEn, 60, "Browse Products"),
        heroSecondaryCta: clampString(body.heroSecondaryCta, 60, "\u0985\u09B0\u09CD\u09A1\u09BE\u09B0 \u099F\u09CD\u09B0\u09CD\u09AF\u09BE\u0995"),
        heroSecondaryCtaEn: clampString(body.heroSecondaryCtaEn, 60, "Track Order"),
        globalBgColor: sanitizeHexColor(body.globalBgColor, "#F3F6FB"),
        globalBgImageUrl: sanitizeUrl(body.globalBgImageUrl, ""),
        primaryColor: sanitizeHexColor(body.primaryColor, "#0B63F6"),
        secondaryColor: sanitizeHexColor(body.secondaryColor, "#041A47"),
        trustItems: Array.isArray(body.trustItems) ? body.trustItems.slice(0, 4).map((item) => ({
          title: clampString(item?.title, 80, ""),
          subtitle: clampString(item?.subtitle, 120, ""),
          titleEn: clampString(item?.titleEn, 80, ""),
          subtitleEn: clampString(item?.subtitleEn, 120, "")
        })) : existing.trustItems,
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
        footerCopyright: clampString(body.footerCopyright, 120, "\u09B8\u09B0\u09CD\u09AC\u09B8\u09CD\u09AC\u09A4\u09CD\u09AC \u09B8\u0982\u09B0\u0995\u09CD\u09B7\u09BF\u09A4\u0964")
      };
      const ok = await saveSettings(nextSettings);
      if (!ok) {
        return res.status(500).json({ error: "\u09B8\u09C7\u099F\u09BF\u0982\u09B8 \u09B8\u0982\u09B0\u0995\u09CD\u09B7\u09A3 \u0995\u09B0\u09BE \u09AF\u09BE\u09AF\u09BC\u09A8\u09BF" });
      }
      if (getStorageMode() === "supabase") {
        await logActivity("\u09B8\u09C7\u099F\u09BF\u0982\u09B8 \u0986\u09AA\u09A1\u09C7\u099F", "\u09B8\u09CD\u099F\u09CB\u09B0 \u09AA\u09CD\u09B0\u09CB\u09AB\u09BE\u0987\u09B2 \u0993 \u09A1\u09BF\u099C\u09BE\u0987\u09A8 \u09B8\u09C7\u099F\u09BF\u0982\u09B8 \u0986\u09AA\u09A1\u09C7\u099F \u0995\u09B0\u09BE \u09B9\u09AF\u09BC\u09C7\u099B\u09C7");
      }
      res.json({ success: true, settings: nextSettings });
    } catch (err) {
      console.error("PUT /api/settings failed:", err);
      res.status(500).json({ error: "\u09A1\u09C7\u099F\u09BE\u09AC\u09C7\u09B8 \u09A4\u09CD\u09B0\u09C1\u099F\u09BF" });
    }
  });
  app2.post("/api/categories", requireAdmin, async (req, res) => {
    try {
      const name = clampString(req.body?.name, 80);
      if (!name) return res.status(400).json({ error: "\u0995\u09CD\u09AF\u09BE\u099F\u09BE\u0997\u09B0\u09BF\u09B0 \u09A8\u09BE\u09AE \u09B2\u09BF\u0996\u09C1\u09A8" });
      const categories = await getCategories();
      const slugBase = clampString(req.body?.slug, 60).toLowerCase().replace(/[^a-z0-9-]+/g, "-").replace(/^-+|-+$/g, "") || `cat-${Date.now()}`;
      const newCat = {
        id: `cat-${Date.now()}`,
        name,
        slug: slugBase,
        description: clampString(req.body?.description, 200),
        imageUrl: sanitizeUrl(req.body?.imageUrl, "/images/product-router.jpg") || "/images/product-router.jpg",
        sortOrder: Number.isFinite(Number(req.body?.sortOrder)) ? Number(req.body.sortOrder) : categories.length + 1
      };
      const saved = await createCategory(newCat);
      res.status(201).json({ success: true, category: saved });
    } catch (err) {
      console.error("POST /api/categories failed:", err);
      res.status(500).json({ error: "\u09A1\u09C7\u099F\u09BE\u09AC\u09C7\u09B8 \u09A4\u09CD\u09B0\u09C1\u099F\u09BF" });
    }
  });
  app2.put("/api/categories/:id", requireAdmin, async (req, res) => {
    try {
      const id = String(req.params.id);
      const saved = await updateCategory(id, {
        name: req.body?.name !== void 0 ? clampString(req.body.name, 80) : void 0,
        description: req.body?.description !== void 0 ? clampString(req.body.description, 200) : void 0,
        imageUrl: req.body?.imageUrl !== void 0 ? sanitizeUrl(req.body.imageUrl, "/images/product-router.jpg") || "/images/product-router.jpg" : void 0,
        sortOrder: Number.isFinite(Number(req.body?.sortOrder)) ? Number(req.body.sortOrder) : void 0
      });
      if (!saved) return res.status(404).json({ error: "\u0995\u09CD\u09AF\u09BE\u099F\u09BE\u0997\u09B0\u09BF \u09AA\u09BE\u0993\u09AF\u09BC\u09BE \u09AF\u09BE\u09AF\u09BC\u09A8\u09BF" });
      res.json({ success: true, category: saved });
    } catch (err) {
      console.error("PUT /api/categories/:id failed:", err);
      res.status(500).json({ error: "\u09A1\u09C7\u099F\u09BE\u09AC\u09C7\u09B8 \u09A4\u09CD\u09B0\u09C1\u099F\u09BF" });
    }
  });
  app2.delete("/api/categories/:id", requireAdmin, async (req, res) => {
    try {
      const id = String(req.params.id);
      const usedCount = await countProductsInCategory(id);
      if (usedCount > 0) {
        return res.status(400).json({
          error: `\u098F\u0987 \u0995\u09CD\u09AF\u09BE\u099F\u09BE\u0997\u09B0\u09BF\u09A4\u09C7 ${usedCount}\u099F\u09BF \u09AA\u09A3\u09CD\u09AF \u0986\u099B\u09C7\u0964 \u0986\u0997\u09C7 \u09AA\u09A3\u09CD\u09AF\u0997\u09C1\u09B2\u09CB \u0985\u09A8\u09CD\u09AF \u0995\u09CD\u09AF\u09BE\u099F\u09BE\u0997\u09B0\u09BF\u09A4\u09C7 \u09B8\u09B0\u09BE\u09A8 \u09AC\u09BE \u09A1\u09BF\u09B2\u09BF\u099F \u0995\u09B0\u09C1\u09A8\u0964`
        });
      }
      await deleteCategory(id);
      res.json({ success: true });
    } catch (err) {
      console.error("DELETE /api/categories/:id failed:", err);
      res.status(500).json({ error: "\u09A1\u09C7\u099F\u09BE\u09AC\u09C7\u09B8 \u09A4\u09CD\u09B0\u09C1\u099F\u09BF" });
    }
  });
  app2.post("/api/products", requireAdmin, async (req, res) => {
    try {
      const normalized = normalizeProductPayload(req.body || {});
      if (!normalized.name) return res.status(400).json({ error: "\u09AA\u09A3\u09CD\u09AF\u09C7\u09B0 \u09A8\u09BE\u09AE \u09B2\u09BF\u0996\u09C1\u09A8" });
      if (!normalized.categoryId)
        return res.status(400).json({ error: "\u098F\u0995\u099F\u09BF \u0995\u09CD\u09AF\u09BE\u099F\u09BE\u0997\u09B0\u09BF \u09A8\u09BF\u09B0\u09CD\u09AC\u09BE\u099A\u09A8 \u0995\u09B0\u09C1\u09A8" });
      if (normalized.priceBDT <= 0)
        return res.status(400).json({ error: "\u09AA\u09A3\u09CD\u09AF\u09C7\u09B0 \u09B8\u09A0\u09BF\u0995 \u09AE\u09C2\u09B2\u09CD\u09AF (BDT) \u09A6\u09BF\u09A8" });
      const saved = await createProduct({
        id: `prod-${Date.now()}`,
        ...normalized,
        createdAt: (/* @__PURE__ */ new Date()).toISOString()
      });
      res.status(201).json({ success: true, product: saved });
    } catch (err) {
      console.error("POST /api/products failed:", err);
      res.status(500).json({ error: "\u09A1\u09C7\u099F\u09BE\u09AC\u09C7\u09B8 \u09A4\u09CD\u09B0\u09C1\u099F\u09BF" });
    }
  });
  app2.put("/api/products/:id", requireAdmin, async (req, res) => {
    try {
      const id = String(req.params.id);
      const existing = await getProductById(id);
      if (!existing) return res.status(404).json({ error: "\u09AA\u09A3\u09CD\u09AF\u099F\u09BF \u09AA\u09BE\u0993\u09AF\u09BC\u09BE \u09AF\u09BE\u09AF\u09BC\u09A8\u09BF" });
      const normalized = normalizeProductPayload(req.body || {}, existing);
      if (!normalized.name) return res.status(400).json({ error: "\u09AA\u09A3\u09CD\u09AF\u09C7\u09B0 \u09A8\u09BE\u09AE \u09B2\u09BF\u0996\u09C1\u09A8" });
      if (normalized.priceBDT <= 0) return res.status(400).json({ error: "\u09AA\u09A3\u09CD\u09AF\u09C7\u09B0 \u09B8\u09A0\u09BF\u0995 \u09AE\u09C2\u09B2\u09CD\u09AF \u09A6\u09BF\u09A8" });
      const saved = await updateProduct(id, normalized);
      res.json({ success: true, product: saved });
    } catch (err) {
      console.error("PUT /api/products/:id failed:", err);
      res.status(500).json({ error: "\u09A1\u09C7\u099F\u09BE\u09AC\u09C7\u09B8 \u09A4\u09CD\u09B0\u09C1\u099F\u09BF" });
    }
  });
  app2.delete("/api/products/:id", requireAdmin, async (req, res) => {
    try {
      const id = String(req.params.id);
      const result = await deleteProduct(id);
      if (!result.deleted) return res.status(404).json({ error: "\u09AA\u09A3\u09CD\u09AF\u099F\u09BF \u09AA\u09BE\u0993\u09AF\u09BC\u09BE \u09AF\u09BE\u09AF\u09BC\u09A8\u09BF" });
      res.json({ success: true });
    } catch (err) {
      console.error("DELETE /api/products/:id failed:", err);
      res.status(500).json({ error: "\u09A1\u09C7\u099F\u09BE\u09AC\u09C7\u09B8 \u09A4\u09CD\u09B0\u09C1\u099F\u09BF" });
    }
  });
  app2.get("/api/orders", requireAdmin, async (_req, res) => {
    try {
      const orders = await getOrders();
      res.json({ orders });
    } catch (err) {
      console.error("GET /api/orders failed:", err);
      res.status(500).json({ error: "\u09A1\u09C7\u099F\u09BE\u09AC\u09C7\u09B8 \u09A4\u09CD\u09B0\u09C1\u099F\u09BF" });
    }
  });
  app2.put("/api/orders/:id/status", requireAdmin, async (req, res) => {
    try {
      const id = String(req.params.id);
      const status = clampString(req.body?.status, 30);
      if (!ALLOWED_ORDER_STATUSES.has(status)) {
        return res.status(400).json({ error: "\u09B8\u09A0\u09BF\u0995 \u0985\u09B0\u09CD\u09A1\u09BE\u09B0 \u09B8\u09CD\u099F\u09CD\u09AF\u09BE\u099F\u09BE\u09B8 \u09A8\u09BF\u09B0\u09CD\u09AC\u09BE\u099A\u09A8 \u0995\u09B0\u09C1\u09A8" });
      }
      const updated = await updateOrderStatus(id, status);
      if (!updated) return res.status(404).json({ error: "\u0985\u09B0\u09CD\u09A1\u09BE\u09B0\u099F\u09BF \u09AA\u09BE\u0993\u09AF\u09BC\u09BE \u09AF\u09BE\u09AF\u09BC\u09A8\u09BF" });
      res.json({ success: true, order: updated });
    } catch (err) {
      console.error("PUT /api/orders/:id/status failed:", err);
      res.status(500).json({ error: "\u09A1\u09C7\u099F\u09BE\u09AC\u09C7\u09B8 \u09A4\u09CD\u09B0\u09C1\u099F\u09BF" });
    }
  });
  app2.delete("/api/orders/:id", requireAdmin, async (req, res) => {
    try {
      const id = String(req.params.id);
      await deleteOrder(id);
      res.json({ success: true });
    } catch (err) {
      console.error("DELETE /api/orders/:id failed:", err);
      res.status(500).json({ error: "\u09A1\u09C7\u099F\u09BE\u09AC\u09C7\u09B8 \u09A4\u09CD\u09B0\u09C1\u099F\u09BF" });
    }
  });
  return app2;
}

// server/vercelEntry.ts
var app = createApp();
var vercelEntry_default = app;
export {
  vercelEntry_default as default
};

