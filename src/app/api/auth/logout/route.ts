import { NextResponse } from "next/server";
import { clearSessionCookie, verifySameOrigin } from "@/lib/auth";
import { clearAdmin2faCookie } from "@/lib/totp";
import { checkRateLimit, getClientIp } from "@/lib/rateLimit";

export async function POST(request: Request) {
  if (!verifySameOrigin(request)) {
    return NextResponse.json({ success: false, error: "Origine non autorisée." }, { status: 403 });
  }
  const ip = getClientIp(request);
  const rate = checkRateLimit(ip, "auth_logout", 20, 60 * 1000);
  if (!rate.allowed) {
    return NextResponse.json({ success: false, error: "Trop de requêtes." }, { status: 429 });
  }
  const response = NextResponse.json({ success: true });
  clearSessionCookie(response);
  clearAdmin2faCookie(response);
  return response;
}
