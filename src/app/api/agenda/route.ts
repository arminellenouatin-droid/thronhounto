import { NextResponse } from "next/server";
import { isDatabaseConfigured, queryNeon } from "@/lib/db";
import { checkRateLimit, getClientIp } from "@/lib/rateLimit";
import { ensureAuthColumns, getServerSession, isValidUuid, verifySameOrigin } from "@/lib/auth";
import { dispatchSiteNotification } from "@/lib/pushDispatcher";
import { checkPermissionAndWalletOwner } from "@/lib/delegation";

export const dynamic = "force-dynamic";

let agendaTableEnsured = false;

async function ensureAgendaTable() {
  if (!isDatabaseConfigured || agendaTableEnsured) return;
  try {
    await ensureAuthColumns();
    await queryNeon(`
      CREATE TABLE IF NOT EXISTS agenda_events (
        id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
        creator_id UUID NOT NULL,
        creator_nom VARCHAR(180) NOT NULL,
        lignee_nom VARCHAR(160) DEFAULT 'Lignée Mantinkpon ò',
        temple_nom VARCHAR(200),
        scope VARCHAR(30) NOT NULL DEFAULT 'personnel',
        event_type VARCHAR(30) NOT NULL DEFAULT 'rendez_vous',
        titre VARCHAR(220) NOT NULL,
        description TEXT,
        event_date VARCHAR(40) NOT NULL,
        event_time VARCHAR(20) DEFAULT '09:00',
        location VARCHAR(200),
        target_grades JSONB DEFAULT '[]'::jsonb,
        target_user_ids JSONB DEFAULT '[]'::jsonb,
        created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
      );
    `);
    await queryNeon(`CREATE INDEX IF NOT EXISTS idx_agenda_date ON agenda_events(event_date ASC)`).catch(() => {});
    agendaTableEnsured = true;
  } catch (err: any) {
    console.error("Notice ensureAgendaTable:", err?.message || err);
  }
}

export async function GET(request: Request) {
  try {
    const clientIp = getClientIp(request);
    const rate = checkRateLimit(clientIp, "agenda_get", 60, 60 * 1000);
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
      return NextResponse.json({ success: true, events: [], members: [], isHead: false });
    }

    await ensureAgendaTable();

    const permEvents = await checkPermissionAndWalletOwner(session, "manage_events");
    const isHead = permEvents.allowed;

    const [eRes, mRes] = await Promise.all([
      queryNeon(`SELECT * FROM agenda_events ORDER BY event_date ASC, event_time ASC LIMIT 120`),
      isHead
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
    const events = (eRes.rows || [])
      .filter((row: any) => {
        if (String(row.creator_id) === session.id) return true;
        if (row.scope === "personnel") return false;
        if (session.role === "master_admin") return true;
        const grades: string[] = Array.isArray(row.target_grades) ? row.target_grades : [];
        const userIds: string[] = Array.isArray(row.target_user_ids) ? row.target_user_ids : [];
        if (grades.length === 0 && userIds.length === 0) return true;
        if (grades.includes("TOUS")) return true;
        if (userIds.includes(session.id)) return true;
        return grades.some((g) => userGradeNorm.includes(String(g).toLowerCase()));
      })
      .map((row: any) => ({
        id: String(row.id),
        creatorId: String(row.creator_id),
        creatorNom: row.creator_nom,
        ligneeNom: row.lignee_nom,
        templeNom: row.temple_nom,
        scope: row.scope as "personnel" | "communaute",
        eventType: row.event_type as "rendez_vous" | "ceremonie" | "evenement" | "yesoufifo" | "rituel",
        titre: row.titre,
        description: row.description || "",
        eventDate: row.event_date,
        eventTime: row.event_time || "09:00",
        location: row.location || "",
        targetGrades: Array.isArray(row.target_grades) ? row.target_grades : [],
        targetUserIds: Array.isArray(row.target_user_ids) ? row.target_user_ids : [],
        isOwner: String(row.creator_id) === session.id || session.role === "master_admin",
      }));

    const members = (mRes.rows || []).map((m: any) => ({
      id: String(m.id),
      nomComplet: `${m.prenom || ""} ${m.nom || ""}`.trim(),
      grade: m.grade || "Hounvi",
    }));

    return NextResponse.json(
      { success: true, events, members, isHead },
      { headers: { "Cache-Control": "private, no-store, max-age=0" } }
    );
  } catch (error: any) {
    console.error("Erreur GET /api/agenda:", error?.message || error);
    return NextResponse.json({ success: false, error: "Impossible de charger l'agenda." }, { status: 500 });
  }
}

export async function POST(request: Request) {
  try {
    if (!verifySameOrigin(request)) {
      return NextResponse.json({ success: false, error: "Origine non autorisée." }, { status: 403 });
    }
    const clientIp = getClientIp(request);
    const rate = checkRateLimit(clientIp, "agenda_post", 20, 60 * 1000);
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
    if (!isDatabaseConfigured) {
      return NextResponse.json({ success: false, error: "Base de données indisponible." }, { status: 503 });
    }

    await ensureAgendaTable();

    const body = await request.json();
    const permEvents = await checkPermissionAndWalletOwner(session, "manage_events");
    const isHead = permEvents.allowed;
    const requestedScope = body.scope === "communaute" && isHead ? "communaute" : "personnel";
    const allowedTypes = ["rendez_vous", "ceremonie", "evenement", "yesoufifo", "rituel"];
    const eventType = allowedTypes.includes(body.eventType) ? body.eventType : "rendez_vous";
    const titre = String(body.titre || "").trim().slice(0, 200);
    const description = String(body.description || "").trim().slice(0, 2000);
    const eventDate = String(body.eventDate || "").trim().slice(0, 40);
    const eventTime = String(body.eventTime || "09:00").trim().slice(0, 20);
    const location = String(body.location || "").trim().slice(0, 180);
    const targetGrades: string[] =
      requestedScope === "communaute" && Array.isArray(body.targetGrades)
        ? body.targetGrades.map((g: any) => String(g).trim().slice(0, 60)).filter(Boolean)
        : [];
    const targetUserIds: string[] =
      requestedScope === "communaute" && Array.isArray(body.targetUserIds)
        ? body.targetUserIds.map((id: any) => String(id).trim()).filter((id: string) => isValidUuid(id))
        : [];

    if (!titre || !eventDate) {
      return NextResponse.json({ success: false, error: "Titre et date obligatoires." }, { status: 400 });
    }

    const creatorLabel = `${session.prenom} ${session.nom}`.trim();
    const inserted = await queryNeon(
      `INSERT INTO agenda_events
        (creator_id, creator_nom, lignee_nom, temple_nom, scope, event_type, titre, description, event_date, event_time, location, target_grades, target_user_ids)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12::jsonb, $13::jsonb)
       RETURNING id`,
      [
        session.id,
        creatorLabel,
        session.lignee || "Lignée Mantinkpon ò",
        session.temple || null,
        requestedScope,
        eventType,
        titre,
        description || null,
        eventDate,
        eventTime,
        location || null,
        JSON.stringify(targetGrades),
        JSON.stringify(targetUserIds),
      ]
    );

    if (requestedScope === "communaute") {
      const targetTabUrl =
        eventType === "ceremonie"
          ? "/?tab=outils&tool=ceremonies"
          : eventType === "yesoufifo" || eventType === "rituel"
          ? "/?tab=outils&tool=yesoufifo"
          : "/?tab=outils&tool=agenda";

      if (targetUserIds.length > 0 && !targetGrades.includes("TOUS")) {
        await Promise.all(
          targetUserIds.slice(0, 100).map((uid) =>
            dispatchSiteNotification({
              targetUserId: uid,
              type: "agenda",
              title: eventType === "ceremonie" ? `🔥 Cérémonie : ${titre}` : `📅 Agenda : ${titre}`,
              body: `Programmé par ${creatorLabel} le ${eventDate} à ${eventTime}${location ? ` (${location})` : ""}.`,
              targetTab: "outils",
              url: targetTabUrl,
            }).catch(() => {})
          )
        );
      } else {
        await dispatchSiteNotification({
          targetUserId: "all",
          excludeUserId: session.id,
          type: "agenda",
          title: eventType === "ceremonie" ? `🔥 Cérémonie : ${titre}` : `📅 Agenda : ${titre}`,
          body: `Programmé par ${creatorLabel} le ${eventDate} à ${eventTime}${location ? ` (${location})` : ""}.`,
          targetTab: "outils",
          url: targetTabUrl,
        }).catch(() => {});
      }
    }

    return NextResponse.json(
      {
        success: true,
        id: inserted.rows[0]?.id,
        message:
          requestedScope === "communaute"
            ? eventType === "ceremonie"
              ? "Cérémonie programmée dans l'Agenda et l'espace Cérémonies des membres concernés."
              : "Événement diffusé dans l'Agenda des personnes concernées."
            : "Rendez-vous ajouté à votre agenda personnel.",
      },
      { status: 201 }
    );
  } catch (error: any) {
    console.error("Erreur POST /api/agenda:", error?.message || error);
    return NextResponse.json({ success: false, error: "Impossible d'enregistrer cet événement." }, { status: 500 });
  }
}

export async function DELETE(request: Request) {
  try {
    if (!verifySameOrigin(request)) {
      return NextResponse.json({ success: false, error: "Origine non autorisée." }, { status: 403 });
    }
    const session = await getServerSession();
    if (!session || !isValidUuid(session.id)) {
      return NextResponse.json({ success: false, error: "Connexion requise." }, { status: 401 });
    }
    const { searchParams } = new URL(request.url);
    const id = String(searchParams.get("id") || "");
    if (!isValidUuid(id)) {
      return NextResponse.json({ success: false, error: "Identifiant invalide." }, { status: 400 });
    }
    await ensureAgendaTable();
    if (session.role === "master_admin") {
      await queryNeon(`DELETE FROM agenda_events WHERE id = $1`, [id]);
    } else {
      await queryNeon(`DELETE FROM agenda_events WHERE id = $1 AND creator_id = $2`, [id, session.id]);
    }
    return NextResponse.json({ success: true });
  } catch (error: any) {
    console.error("Erreur DELETE /api/agenda:", error?.message || error);
    return NextResponse.json({ success: false, error: "Suppression impossible." }, { status: 500 });
  }
}
