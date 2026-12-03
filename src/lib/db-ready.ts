import "server-only";
/** True when a real database is connected. Forms answer 503 honestly otherwise — they never pretend to save. */
export const dbReady = () => process.env.COMMERCE_PROVIDER === "supabase" && Boolean(process.env.SUPABASE_SERVICE_ROLE_KEY) && Boolean(process.env.NEXT_PUBLIC_SUPABASE_URL);
