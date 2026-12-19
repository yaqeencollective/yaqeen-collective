import { futureFeaturesPublic } from "@/lib/launch-flags";
import { isUpcomingProduct } from "@/lib/availability";
import type { Metadata } from "next";
import { getProducts } from "@/lib/commerce";
import { loadReviews } from "@/lib/reviews-source";
import { statsOf } from "@/lib/review-stats";
import { googleLinks } from "@/lib/google-reviews";
import { CRITERIA, NEGATIVE_IS_NOT_A_REASON } from "@/lib/review-moderation";
import { RatingSummary } from "@/components/reviews/rating-summary";
import { Suspense } from "react";
import { ReviewList, ReviewListFromUrl } from "@/components/reviews/review-list";
import { btn } from "@/components/ui/button";

export const metadata: Metadata = {
  title: "Customer reviews",
  description: "What customers say about Yaqeen Collective, in their own words.",
  alternates: { canonical: "/reviews" },
};

/** Genuine customer reviews only. Google reviews of the business are shown separately and never counted in this rating. */
export default async function ReviewsPage() {
  const [reviews, products] = await Promise.all([loadReviews(), getProducts()]);
  const stats = statsOf(reviews);
  const list = products.filter((p) => futureFeaturesPublic() || !isUpcomingProduct(p)).map((p) => ({ handle: p.handle, title: p.title }));
  const google = googleLinks(process.env.GOOGLE_PLACE_ID);
  return (
    <div className="top-pad">
      <div className="wrap pb-[clamp(4rem,9vw,8rem)] pt-[clamp(2.5rem,6vw,5rem)]">
        <h1 className="t-display text-white">Customer reviews</h1>
        {stats.count > 0 ? (
          <>
            <div className="mt-10"><RatingSummary stats={stats} /></div>
            <p className="t-small mt-6 max-w-xl">Reviews from customers of Yaqeen Collective and our previous store, shown as written. Only reviews that were marked as a verified purchase say so.</p>
            <div className="mt-12 border-t border-line pt-10">
              <Suspense fallback={<ReviewList reviews={reviews} products={list} />}><ReviewListFromUrl reviews={reviews} products={list} /></Suspense>
            </div>
          </>
        ) : <p className="t-body mt-6 max-w-xl">Reviews will appear here once customers have shared them.</p>}

        {google && (
          <section aria-labelledby="g-h" className="mt-16 border-t border-line pt-10">
            <h2 id="g-h" className="t-sub">Google reviews</h2>
            <p className="t-body mt-3 max-w-xl">Reviews of Yaqeen Collective as a business live on Google, written by anyone who has used us. They are separate from the product reviews above.</p>
            <div className="mt-6 flex flex-wrap gap-3">
              <a href={google.write} target="_blank" rel="noopener noreferrer" className={btn("primary")}>Review us on Google</a>
              <a href={google.read} target="_blank" rel="noopener noreferrer" className={btn("outline")}>Read our Google reviews</a>
            </div>
          </section>
        )}

        <section aria-labelledby="rules-h" className="mt-16 border-t border-line pt-10">
          <h2 id="rules-h" className="t-sub">How we handle reviews</h2>
          <p className="t-body mt-3 max-w-xl">We invite customers to review what they bought after it has arrived. {NEGATIVE_IS_NOT_A_REASON} We hold back a review only for these reasons:</p>
          <ul className="t-body mt-3 max-w-xl list-disc space-y-1 pl-5">{CRITERIA.map((c) => <li key={c}>{c.replace(/\.$/, "")}</li>)}</ul>
        </section>
      </div>
    </div>
  );
}
