import { NextResponse } from "next/server";
import { isDatabaseConfigured, queryNeon } from "@/lib/db";
import { checkRateLimit, getClientIp } from "@/lib/rateLimit";
import { ensureAuthColumns, getServerSession, isValidUuid, verifySameOrigin } from "@/lib/auth";
import { dispatchSiteNotification } from "@/lib/pushDispatcher";
import { checkPermissionAndWalletOwner } from "@/lib/delegation";

export const dynamic = "force-dynamic";

let annoncesTableEnsured = false;

async function ensureAnnoncesTable() {
  if (!isDatabaseConfigured || annoncesTableEnsured) return;
  try {
    await ensureAuthColumns();
    await queryNeon(`
      CREATE TABLE IF NOT EXISTS annonces_communaute (
        id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
        author_id UUID NOT NULL,
        author_nom VARCHAR(180) NOT NULL,
        author_grade VARCHAR(80) DEFAULT 'Hounnon',
        lignee_nom VARCHAR(160) DEFAULT 'Lignée Mantinkpon ò',
        temple_nom VARCHAR(200),
        titre VARCHAR(220) NOT NULL,
        contenu TEXT NOT NULL,
        target_grades JSONB DEFAULT '[]'::jsonb,
        target_user_ids JSONB DEFAULT '[]'::jsonb,
        recipients_count INTEGER DEFAULT 0,
        created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
      );
    `);
    await queryNeon(`CREATE INDEX IF NOT EXISTS idx_annonces_created ON annonces_communaute(created_at DESC)`).catch(() => {});
    annoncesTableEnsured = true;
  } catch (err: any) {
    console.error("Notice ensureAnnoncesTable:", err?.message || err);
  }
}

export async function GET(request: Request) {
  try {
    const clientIp = getClientIp(request);
    const rate = checkRateLimit(clientIp, "annonces_get", 60, 60 * 1000);
    if (!rate.allowed) {
      return NextResponse.json(
        { success: false, error: "Trop de requêtes." },
        { status: 429, headers: { "Retry-After": String(rate.retryAfterSeconds) } }
      );
    }

    const session = await getServerSession();
    if (!session) {
      return NextResponse.json({ success: false, error: "Connexion requise." }, { status: 401 });
    }
    if (!isDatabaseConfigured) {
      return NextResponse.json({ success: true, annonces: [], members: [] });
    }

    await ensureAnnoncesTable();

    const [permEvents, permPage] = await Promise.all([
      checkPermissionAndWalletOwner(session, "manage_events"),
      checkPermissionAndWalletOwner(session, "manage_page"),
    ]);
    const canCreateAnnonce = permEvents.allowed || permPage.allowed;

    const [aRes, mRes] = await Promise.all([
      queryNeon(`SELECT * FROM annonces_communaute ORDER BY created_at DESC LIMIT 50`),
      canCreateAnnonce
        ? queryNeon(
            `SELECT u.id::text AS id, u.prenom, u.nom, COALESCE(g.nom, u.grade_id, 'Hounvi') AS grade
             FROM utilisateurs u
             LEFT JOIN grades g ON g.id = u.grade_id
             WHERE u.lignee_id IS NOT NULL
             ORDER BY u.prenom ASC, u.nom ASC
             LIMIT 200`
          ).catch(() => ({ rows: [] as any[] }))
        : Promise.resolve({ rows: [] as any[] }),
    ]);

    const userGradeNorm = (session.grade || "").toLowerCase();
    const annonces = (aRes.rows || [])
      .filter((row: any) => {
        if (String(row.author_id) === session.id || session.role === "master_admin") return true;
        const grades: string[] = Array.isArray(row.target_grades) ? row.target_grades : [];
        const userIds: string[] = Array.isArray(row.target_user_ids) ? row.target_user_ids : [];
        if (grades.length === 0 && userIds.length === 0) return true;
        if (grades.includes("TOUS")) return true;
        if (userIds.includes(session.id)) return true;
        return grades.some((g) => userGradeNorm.includes(String(g).toLowerCase()));
      })
      .map((row: any) => ({
        id: String(row.id),
        authorId: String(row.author_id),
        authorNom: row.author_nom,
        authorGrade: row.author_grade,
        ligneeNom: row.lignee_nom,
        templeNom: row.temple_nom,
        titre: row.titre,
        contenu: row.contenu,
        targetGrades: Array.isArray(row.target_grades) ? row.target_grades : [],
        targetUserIds: Array.isArray(row.target_user_ids) ? row.target_user_ids : [],
        recipientsCount: Number(row.recipients_count || 0),
        createdAt: row.created_at,
      }));

    const members = (mRes.rows || []).map((m: any) => ({
      id: String(m.id),
      nomComplet: `${m.prenom || ""} ${m.nom || ""}`.trim(),
      grade: m.grade || "Hounvi",
    }));

    return NextResponse.json(
      {
        success: true,
        annonces,
        members,
        canCreate: canCreateAnnonce,
      },
      { headers: { "Cache-Control": "private, no-store, max-age=0" } }
    );
  } catch (error: any) {
    console.error("Erreur GET /api/annonces:", error?.message || error);
    return NextResponse.json({ success: false, error: "Impossible de charger les annonces." }, { status: 500 });
  }
}

export async function POST(request: Request) {
  try {
    if (!verifySameOrigin(request)) {
      return NextResponse.json({ success: false, error: "Origine non autorisée." }, { status: 403 });
    }
    const clientIp = getClientIp(request);
    const rate = checkRateLimit(clientIp, "annonces_post", 15, 60 * 1000);
    if (!rate.allowed) {
      return NextResponse.json(
        { success: false, error: "Trop de requêtes." },
        { status: 429, headers: { "Retry-After": String(rate.retryAfterSeconds) } }
      );
    }

    const session = await getServerSession();
    if (!session || !isValidUuid(session.id)) {
      return NextResponse.json({ success: false, error: "Connexion requise." }, { status: 401 });
    }
    const [permEvents, permPage] = await Promise.all([
      checkPermissionAndWalletOwner(session, "manage_events"),
      checkPermissionAndWalletOwner(session, "manage_page"),
    ]);
    if (!permEvents.allowed && !permPage.allowed) {
      return NextResponse.json(
        { success: false, error: "Seul un compte Temple, Lignée ou un membre délégué autorisé peut diffuser une annonce officielle." },
        { status: 403 }
      );
    }

    if (!isDatabaseConfigured) {
      return NextResponse.json({ success: false, error: "Base de données indisponible." }, { status: 503 });
    }

    await ensureAnnoncesTable();

    const body = await request.json();
    const titre = String(body.titre || "").trim().slice(0, 200);
    const contenu = String(body.contenu || "").trim().slice(0, 3000);
    const targetGrades: string[] = Array.isArray(body.targetGrades)
      ? body.targetGrades.map((g: any) => String(g).trim().slice(0, 60)).filter(Boolean).slice(0, 20)
      : ["TOUS"];
    const targetUserIds: string[] = Array.isArray(body.targetUserIds)
      ? body.targetUserIds.map((id: any) => String(id).trim()).filter((id: string) => isValidUuid(id)).slice(0, 200)
      : [];

    if (!titre || !contenu) {
      return NextResponse.json({ success: false, error: "Titre et contenu obligatoires." }, { status: 400 });
    }

    // 1. Résoudre les destinataires réels dans Neon selon grades et/ou personnes ciblées
    const allUsersRes = await queryNeon(
      `SELECT u.id::text AS id, COALESCE(g.nom, u.grade_id, 'Hounvi') AS grade
       FROM utilisateurs u
       LEFT JOIN grades g ON g.id = u.grade_id
       WHERE u.id <> $1`,
      [session.id]
    ).catch(() => ({ rows: [] as any[] }));

    const isAllTarget = targetGrades.includes("TOUS") || (targetGrades.length === 0 && targetUserIds.length === 0);
    const matchedRecipientIds = (allUsersRes.rows || [])
      .filter((u: any) => {
        if (isAllTarget) return true;
        if (targetUserIds.includes(String(u.id))) return true;
        const gNorm = String(u.grade || "").toLowerCase();
        return targetGrades.some((tg) => gNorm.includes(tg.toLowerCase()));
      })
      .map((u: any) => String(u.id));

    const authorLabel = `${session.prenom} ${session.nom}`.trim();

    // 2. Sauvegarder l'annonce officielle
    const inserted = await queryNeon(
      `INSERT INTO annonces_communaute
        (author_id, author_nom, author_grade, lignee_nom, temple_nom, titre, contenu, target_grades, target_user_ids, recipients_count)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8::jsonb, $9::jsonb, $10)
       RETURNING id`,
      [
        session.id,
        authorLabel,
        session.grade || "Hounnon",
        session.lignee || "Lignée Mantinkpon ò",
        session.temple || null,
        titre,
        contenu,
        JSON.stringify(targetGrades),
        JSON.stringify(targetUserIds),
        matchedRecipientIds.length,
      ]
    );

    // 3. Diffuser automatiquement sur TOGOUN (togoun_posts)
    const targetBadge = isAllTarget
      ? "Toute la communauté"
      : [...targetGrades.filter((g) => g !== "TOUS"), ...(targetUserIds.length > 0 ? [`${targetUserIds.length} membre(s) ciblé(s)`] : [])].join(", ");

    await queryNeon(
      `INSERT INTO togoun_posts (author_id, author_nom, author_grade, author_photo, lignee, audience, content, is_boosted)
       VALUES ($1, $2, $3, $4, $5, 'public', $6, TRUE)`,
      [
        session.id,
        authorLabel,
        `Annonce Officielle • ${session.grade || "Tête"}`,
        session.photoUrl || null,
        session.lignee || "Lignée Mantinkpon ò",
        `📢 ANNONCE OFFICIELLE (${targetBadge})\n${titre}\n\n${contenu}`,
      ]
    ).catch(() => {});

    // 4. Diffuser automatiquement dans les NOTIFICATIONS & la MESSAGERIE ATINSA
    if (isAllTarget) {
      await dispatchSiteNotification({
        targetUserId: "all",
        excludeUserId: session.id,
        type: "annonce",
        title: `📢 Annonce : ${titre}`,
        body: `${authorLabel} : ${contenu.slice(0, 140)}`,
        targetTab: "outils",
        url: "/?tab=outils&tool=annonces",
      }).catch(() => {});
    } else {
      await Promise.all(
        matchedRecipientIds.slice(0, 100).map((uid: string) =>
          dispatchSiteNotification({
            targetUserId: uid,
            type: "annonce",
            title: `📢 Annonce : ${titre}`,
            body: `${authorLabel} : ${contenu.slice(0, 140)}`,
            targetTab: "outils",
            url: "/?tab=outils&tool=annonces",
          }).catch(() => {})
        )
      );
    }

    // Insérer dans la messagerie Atinsa (conversation d'annonces dédiée ou messages directs)
    try {
      await queryNeon(`
        CREATE TABLE IF NOT EXISTS atinsa_messages (
          id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
          conversation_id VARCHAR(120) NOT NULL,
          sender_id VARCHAR(100) NOT NULL,
          sender_nom VARCHAR(180) NOT NULL,
          content TEXT NOT NULL,
          created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
        );
      `).catch(() => {});
      await queryNeon(
        `INSERT INTO atinsa_messages (conversation_id, sender_id, sender_nom, content)
         VALUES ($1, $2, $3, $4)`,
        [
          "annonces-officielles",
          session.id,
          authorLabel,
          `📢 [${titre}] (${targetBadge}) — ${contenu}`,
        ]
      ).catch(() => {});
    } catch {
      // ignore if schema differs
    }

    return NextResponse.json(
      {
        success: true,
        id: inserted.rows[0]?.id,
        recipientsCount: matchedRecipientIds.length,
        message: `Annonce diffusée sur Togoun, dans les notifications et dans la messagerie (${matchedRecipientIds.length} destinataire(s)).`,
      },
      { status: 201 }
    );
  } catch (error: any) {
    console.error("Erreur POST /api/annonces:", error?.message || error);
    return NextResponse.json({ success: false, error: "Impossible de diffuser l'annonce." }, { status: 500 });
  }
}
