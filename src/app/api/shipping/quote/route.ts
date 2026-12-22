import { NextRequest, NextResponse } from "next/server";
import { getProducts } from "@/lib/commerce";
import { buildCheckoutLines } from "@/lib/commerce/checkout";
import { loadGiftConfig } from "@/lib/gifts/load";
import { allowRequest } from "@/lib/rate-limit";
import { loadIntlConfigFresh, loadWeightsByHandle } from "@/lib/shipping-settings";
import { bagWeightG, quotesForBag } from "@/lib/intl-quote";
import { offeredCountries, recommendedService, SERVICE_NOTE } from "@/lib/intl-shipping";

/**
 * Exact delivery prices for a destination BEFORE payment. The browser sends only variant ids, quantities and a country; weight and price are
 * computed here from recorded product weights and the founder's rate tables. Holds no stock and collects no personal data.
 */
export async function POST(req: NextRequest) {
  if (!(await allowRequest(req, "ship_quote", 60, 600))) return NextResponse.json({ error: "Too many requests. Please wait a moment." }, { status: 429 });
  const text = await req.text();
  if (text.length > 40_000) return NextResponse.json({ error: "Invalid request." }, { status: 413 });
  let body: { items?: unknown; bundles?: unknown; country?: unknown } | null = null;
  try { body = JSON.parse(text); } catch { /* below */ }
  const country = typeof body?.country === "string" ? body.country.toUpperCase() : "";
  if (!/^[A-Z]{2}$/.test(country)) return NextResponse.json({ error: "Choose a destination." }, { status: 400 });
  const cfg = await loadIntlConfigFresh();
  if (!offeredCountries(cfg).some((c) => c.code === country)) return NextResponse.json({ error: "We do not deliver to that destination yet." }, { status: 400 });
  const products = await getProducts();
  const built = buildCheckoutLines(body?.items, products, { bundles: body?.bundles, gifts: await loadGiftConfig() });
  if (!built.ok) return NextResponse.json({ error: built.error }, { status: built.status ?? 400 });
  const w = bagWeightG(cfg, products, built.demand, built.bundles.length > 0, await loadWeightsByHandle());
  const quotes = quotesForBag(cfg, country, w);
  const rec = recommendedService(quotes);
  const options = quotes.map((q) => (q.ok ? { service: q.service, label: q.label, note: SERVICE_NOTE[q.service], amountPence: q.amountPence, dutiesNote: q.dutiesNote, recommended: q.service === rec } : { error: q.error, message: q.message }));
  const priced = options.filter((o) => "amountPence" in o);
  if (!priced.length) return NextResponse.json({ error: (options[0] as { message: string }).message }, { status: 409 });
  priced.sort((a, b) => Number((b as { recommended?: boolean }).recommended) - Number((a as { recommended?: boolean }).recommended));
  return NextResponse.json({ country, options: priced });
}
