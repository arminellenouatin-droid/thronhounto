import { NextResponse } from "next/server";
import { getServerSession, isValidUuid } from "@/lib/auth";
import { isDatabaseConfigured, queryNeon } from "@/lib/db";

export async function GET() {
  try {
    const session = await getServerSession();
    if (!session) {
      return NextResponse.json({ authenticated: false, user: null });
    }

    // Rafraîchir le solde et le rôle depuis la base Neon (le serveur décide)
    if (isDatabaseConfigured && isValidUuid(session.id)) {
      try {
        const res = await queryNeon(
          "SELECT wallet_solde_fcfa, role, photo_url FROM utilisateurs WHERE id = $1 LIMIT 1",
          [session.id]
        );
        if (res.rows[0]) {
          session.walletBalance = Number(res.rows[0].wallet_solde_fcfa) || 0;
          if (res.rows[0].photo_url) {
            session.photoUrl = res.rows[0].photo_url;
          }
        }
      } catch (dbErr: any) {
        console.error("Erreur rafraîchissement session /api/auth/me:", dbErr?.message || dbErr);
      }
    }

    return NextResponse.json({
      authenticated: true,
      user: session,
    });
  } catch (error: any) {
    console.error("Erreur /api/auth/me:", error?.message || error);
    return NextResponse.json({ authenticated: false, user: null });
  }
}
