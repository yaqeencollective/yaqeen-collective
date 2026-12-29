import { NextResponse } from "next/server";
import QRCode from "qrcode";
import { withAdmin } from "@/lib/admin-route";

/** Branded QR code for a public Yaqeen URL (black on white, generous quiet zone, high error correction). Admin only; only our own domain is accepted. */
export async function GET(req: Request) {
  return withAdmin(req, async () => {
    const u = new URL(req.url); const target = u.searchParams.get("url") ?? ""; const fmt = u.searchParams.get("format") === "png" ? "png" : "svg";
    const site = (process.env.NEXT_PUBLIC_SITE_URL || "https://yaqeencollective.com").replace(/\/$/, "");
    if (!target.startsWith(`${site}/`)) return NextResponse.json({ error: "Only yaqeencollective.com links can be turned into a QR code." }, { status: 400 });
    const opts = { errorCorrectionLevel: "H" as const, margin: 4, color: { dark: "#000000", light: "#ffffff" } };
    if (fmt === "svg") return new NextResponse(await QRCode.toString(target, { ...opts, type: "svg" }), { headers: { "Content-Type": "image/svg+xml", "Content-Disposition": 'attachment; filename="yaqeen-qr.svg"' } });
    const buf = await QRCode.toBuffer(target, { ...opts, width: 1200 });
    return new NextResponse(new Uint8Array(buf), { headers: { "Content-Type": "image/png", "Content-Disposition": 'attachment; filename="yaqeen-qr.png"' } });
  });
}
