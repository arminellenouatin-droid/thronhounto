import { NextResponse } from "next/server";
import { clearSessionCookie } from "@/lib/auth";
import { clearAdmin2faCookie } from "@/lib/totp";

export async function POST() {
  const response = NextResponse.json({ success: true });
  clearSessionCookie(response);
  clearAdmin2faCookie(response);
  return response;
}
