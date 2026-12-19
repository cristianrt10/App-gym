import "server-only";
import type { FoodRef } from "@/lib/data/foods";

/**
 * Open Food Facts (https://world.openfoodfacts.org) — a free, open database of packaged foods.
 * No API key needed. Data is crowd-sourced, so values can be missing or wrong: results are shown
 * with their brand and stay editable before saving. Set FOOD_DB_ONLINE=false to turn this off.
 */
const BASE = "https://world.openfoodfacts.org";
const FIELDS = "code,product_name,product_name_es,product_name_en,brands,nutriments,serving_size,serving_quantity";
const HEADERS = { "User-Agent": "HunterSystem/0.1 (self-hosted fitness app)", Accept: "application/json" };

export function isOnlineFoodDbEnabled() {
  return process.env.FOOD_DB_ONLINE !== "false";
}

export class FoodDbError extends Error {}

type OffProduct = {
  code?: string;
  product_name?: string;
  product_name_es?: string;
  product_name_en?: string;
  brands?: string;
  serving_size?: string;
  serving_quantity?: number | string;
  nutriments?: Record<string, number | string | undefined>;
};

const num = (v: unknown) => {
  const n = typeof v === "string" ? Number(v) : typeof v === "number" ? v : NaN;
  return Number.isFinite(n) && n >= 0 ? n : null;
};
const r1 = (n: number) => Math.round(n * 10) / 10;

export function mapProduct(p: OffProduct): (FoodRef & { code: string }) | null {
  const n = p.nutriments ?? {};
  const kcal = num(n["energy-kcal_100g"]) ?? (num(n["energy_100g"]) !== null ? num(n["energy_100g"])! / 4.184 : null);
  const name = (p.product_name_es || p.product_name || p.product_name_en || "").trim();
  if (kcal === null || !name || kcal > 950) return null;
  const serving = num(p.serving_quantity);
  const brand = p.brands?.split(",")[0]?.trim() || undefined;
  return {
    code: p.code ?? "",
    name: name.slice(0, 70),
    brand,
    kcal: Math.round(kcal),
    protein: r1(num(n["proteins_100g"]) ?? 0),
    carbs: r1(num(n["carbohydrates_100g"]) ?? 0),
    fat: r1(num(n["fat_100g"]) ?? 0),
    fiber: r1(num(n["fiber_100g"]) ?? 0),
    unit: serving && serving > 0 && serving < 2000 ? "ración" : undefined,
    unitGrams: serving && serving > 0 && serving < 2000 ? serving : undefined,
    origin: "off",
  };
}

async function get(url: string) {
  let res: Response;
  try {
    res = await fetch(url, { headers: HEADERS, signal: AbortSignal.timeout(9000), next: { revalidate: 86400 } });
  } catch {
    throw new FoodDbError("La base de datos de alimentos online no responde. Revisa la conexión a internet del servidor o inténtalo de nuevo.");
  }
  if (res.status === 404) return null;
  if (!res.ok) throw new FoodDbError(`La base de datos de alimentos online devolvió un error (${res.status}). Inténtalo de nuevo en breve.`);
  return res.json() as Promise<unknown>;
}

export async function searchOpenFoodFacts(query: string, limit = 15) {
  const url = `${BASE}/cgi/search.pl?search_terms=${encodeURIComponent(query)}&search_simple=1&action=process&json=1&page_size=${limit * 2}&fields=${FIELDS}`;
  const data = (await get(url)) as { products?: OffProduct[] } | null;
  const seen = new Set<string>();
  const out: (FoodRef & { code: string })[] = [];
  for (const p of data?.products ?? []) {
    const m = mapProduct(p);
    if (!m) continue;
    const key = `${m.name}|${m.brand ?? ""}`.toLowerCase();
    if (seen.has(key)) continue;
    seen.add(key);
    out.push(m);
    if (out.length >= limit) break;
  }
  return out;
}

export async function lookupBarcode(code: string) {
  const data = (await get(`${BASE}/api/v2/product/${encodeURIComponent(code)}.json?fields=${FIELDS}`)) as { status?: number; product?: OffProduct } | null;
  if (!data || data.status !== 1 || !data.product) return null;
  return mapProduct({ ...data.product, code });
}
