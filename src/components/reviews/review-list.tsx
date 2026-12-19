"use client";

import { useMemo, useState } from "react";
import { useSearchParams } from "next/navigation";
import { filterReviews } from "@/lib/review-stats";
import type { Review } from "@/lib/reviews";
import { Stars } from "./stars";
import { SmartImage } from "../ui/smart-image";

const LONG = 280;
const chip = (on: boolean) => `press min-h-11 rounded-full border px-4 text-meta transition-colors ${on ? "border-white bg-white text-black" : "border-line text-silver hover:border-white/40 hover:text-white"}`;

function Item({ r, productTitle }: { r: Review; productTitle?: string }) {
  const [open, setOpen] = useState(false);
  const long = r.body.length > LONG;
  return (
    <li className="py-8">
      <div className="flex flex-wrap items-center gap-x-3 gap-y-1"><Stars n={r.rating} size={14} label={`${r.rating} out of 5 stars`} /><time className="t-small" dateTime={r.date}>{new Date(r.date + "T00:00:00Z").toLocaleDateString("en-GB", { day: "numeric", month: "long", year: "numeric", timeZone: "UTC" })}</time></div>
      {r.title && <h3 className="mt-3 text-ui font-medium text-white">{r.title}</h3>}
      <p className={`t-body mt-2 max-w-2xl whitespace-pre-line !text-white/80 ${long && !open ? "line-clamp-4" : ""}`}>{r.body}</p>
      {long && <button type="button" onClick={() => setOpen(!open)} aria-expanded={open} className="mt-2 inline-flex min-h-11 items-center text-meta text-silver underline-offset-4 hover:text-white hover:underline">{open ? "Show less" : "Read more"}</button>}
      {r.photos.length > 0 && (
        <div className="mt-4 flex gap-3">
          {r.photos.slice(0, 4).map((src) => <div key={src} className="relative size-24 overflow-hidden bg-obsidian"><SmartImage src={src} alt={`Photo from ${r.name}'s review`} fill sizes="96px" className="object-cover" /></div>)}
        </div>
      )}
      <p className="t-small mt-4">{r.name}{r.verified ? " · Verified purchase" : ""}{productTitle ? ` · ${productTitle}` : ""}</p>
    </li>
  );
}

export function ReviewList({ reviews, products, initialProduct }: { reviews: Review[]; products: { handle: string; title: string }[]; initialProduct?: string }) {
  const [product, setProduct] = useState(initialProduct ?? "");
  const [rating, setRating] = useState(0);
  const [verified, setVerified] = useState(false);
  const titles = useMemo(() => new Map(products.map((p) => [p.handle, p.title])), [products]);
  const shown = useMemo(() => filterReviews(reviews, { product: product || null, rating: rating || null, verifiedOnly: verified }), [reviews, product, rating, verified]);
  const withReviews = useMemo(() => products.filter((p) => reviews.some((r) => r.product === p.handle)), [products, reviews]);
  const filtered = Boolean(product || rating || verified);
  return (
    <div>
      <div className="flex flex-wrap items-center gap-2" role="group" aria-label="Filter reviews">
        {withReviews.length > 0 && (
          <label className="mr-2 flex items-center gap-2 text-meta text-silver">
            <span className="sr-only md:not-sr-only">Product</span>
            <select value={product} onChange={(e) => setProduct(e.target.value)} className="min-h-11 rounded-full border border-line bg-black px-4 text-meta text-white">
              <option value="">All products</option>
              {withReviews.map((p) => <option key={p.handle} value={p.handle}>{p.title}</option>)}
            </select>
          </label>
        )}
        {[0, 5, 4, 3, 2, 1].map((n) => <button key={n} type="button" aria-pressed={rating === n} onClick={() => setRating(n)} className={chip(rating === n)}>{n === 0 ? "All ratings" : `${n} star`}</button>)}
        {reviews.some((r) => r.verified) && <button type="button" aria-pressed={verified} onClick={() => setVerified(!verified)} className={chip(verified)}>Verified purchase</button>}
      </div>
      <p className="t-small mt-6" role="status">{shown.length} {shown.length === 1 ? "review" : "reviews"}{filtered ? " match your filters" : ""}</p>
      {shown.length === 0 ? <p className="t-body mt-6">No reviews match these filters.</p> : (
        <ul className="mt-2 divide-y divide-line border-t border-line">{shown.map((r) => <Item key={r.id} r={r} productTitle={r.product ? titles.get(r.product) : undefined} />)}</ul>
      )}
    </div>
  );
}

/** Reads ?product=handle (from a product page) inside Suspense, so the rest of the page stays fully static. */
export function ReviewListFromUrl(props: { reviews: Review[]; products: { handle: string; title: string }[] }) {
  const wanted = useSearchParams().get("product");
  const valid = wanted && props.products.some((p) => p.handle === wanted) ? wanted : undefined;
  return <ReviewList key={valid ?? ""} {...props} initialProduct={valid} />;
}
