/** Web app manifest for the Yaqeen Founder app (installable from /admin on iPhone, Android and laptop). Scoped to /admin only. */
export function GET() {
  const body = {
    name: "Yaqeen Founder", short_name: "Yaqeen", description: "Yaqeen Collective founder dashboard: content, approvals, orders and growth.",
    id: "/admin/", start_url: "/admin/growth#content", scope: "/admin/", display: "standalone", orientation: "portrait", background_color: "#0D0D0D", theme_color: "#0D0D0D", lang: "en-GB",
    icons: [
      { src: "/pwa/icon-192.png", sizes: "192x192", type: "image/png", purpose: "any" },
      { src: "/pwa/icon-512.png", sizes: "512x512", type: "image/png", purpose: "any" },
      { src: "/pwa/icon-maskable-512.png", sizes: "512x512", type: "image/png", purpose: "maskable" },
    ],
    shortcuts: [{ name: "Today's content", url: "/admin/growth#content" }, { name: "Approvals", url: "/admin/growth#approvals" }, { name: "Orders", url: "/admin/orders" }],
    share_target: { action: "/admin/growth", method: "GET", params: { title: "title", text: "text", url: "url" } },
  };
  return new Response(JSON.stringify(body), { headers: { "Content-Type": "application/manifest+json", "Cache-Control": "public, max-age=3600" } });
}
