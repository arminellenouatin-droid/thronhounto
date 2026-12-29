import { NextResponse } from "next/server";

export async function GET(request: Request) {
  // Vercel injecte automatiquement x-vercel-ip-country sur chaque requête en production
  const vercelCountry = request.headers.get("x-vercel-ip-country")?.toUpperCase() || "";
  const cfCountry = request.headers.get("cf-ipcountry")?.toUpperCase() || "";
  const acceptLang = request.headers.get("accept-language") || "";

  const countryCode = /^[A-Z]{2}$/.test(vercelCountry)
    ? vercelCountry
    : /^[A-Z]{2}$/.test(cfCountry)
      ? cfCountry
      : "BJ";

  const primaryLang = acceptLang.toLowerCase().startsWith("en") ? "EN" : "FR";

  return NextResponse.json({
    success: true,
    countryCode,
    detectedLanguage: primaryLang,
  });
}
