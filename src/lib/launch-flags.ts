/**
 * One switch for everything that has not launched.
 *
 * `data/site.json` → `launch.futureFeaturesPublic` is false until the founder approves a launch. While it is false the public site
 * shows only products that are live: no winter, gifting or Ramadan pages, no coming-soon product pages, no waiting-list forms.
 * Catalogue records are never deleted; this only controls what the public can see. The preview and admin are not affected.
 */
import site from "../../data/site.json";

type Launch = { futureFeaturesPublic?: boolean; privateProducts?: string[] };

export const futureFeaturesPublic = (): boolean => ((site as { launch?: Launch }).launch?.futureFeaturesPublic ?? false) === true;

/**
 * Temporary contingency, prepared and NOT active. `data/site.json` → `launch.mode`:
 *   "store"      the normal shop (default).
 *   "enquiries"  the shop pages redirect to /enquiries, a plain page that asks customers to email support, and /api/checkout refuses.
 * Switching it needs a deploy (it is read at build time for the redirects) and the founder's approval.
 */
export const enquiriesOnly = (): boolean => (site as { launch?: { mode?: string } }).launch?.mode === "enquiries";

/**
 * Products that exist and keep their stock but are NOT sold on the public storefront (`launch.privateProducts` in data/site.json).
 * Example: the portable prayer mats, held back for TikTok Shop, complimentary customer gifts and private prospecting gifts.
 * Unlike `futureFeaturesPublic`, this is not opened by the launch switch: the handle must be removed from the list by the founder.
 * Filtered in the public data layer (src/lib/commerce/index.ts), so pages, search, feeds, the sitemap, the bag and checkout all follow.
 * Admin (stock counting, orders) reads the database directly and is unaffected. Nothing is deleted. No gifting rule is created.
 */
export const privateProductHandles = (): string[] => (site as { launch?: Launch }).launch?.privateProducts ?? [];
export const isPrivateProduct = (handle: string): boolean => privateProductHandles().includes(handle);
