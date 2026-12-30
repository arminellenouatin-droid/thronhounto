import { NextResponse } from "next/server";
import { isDatabaseConfigured, queryNeon } from "@/lib/db";
import { getServerSession, verifySameOrigin } from "@/lib/auth";
import { checkRateLimit, getClientIp } from "@/lib/rateLimit";
import { resolveUserPhoto } from "@/lib/avatar";
import { dispatchSiteNotification } from "@/lib/pushDispatcher";

export const dynamic = "force-dynamic";

let messagingTablesEnsured = false;

async function ensureMessagingTables() {
  if (!isDatabaseConfigured || messagingTablesEnsured) return;
  try {
    await queryNeon(`
      CREATE TABLE IF NOT EXISTS togoun_groups (
        id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
        name VARCHAR(160) NOT NULL,
        privacy VARCHAR(20) DEFAULT 'Public',
        description TEXT,
        creator_id VARCHAR(100) NOT NULL,
        creator_nom VARCHAR(180) NOT NULL,
        avatar_url TEXT,
        members_count INTEGER DEFAULT 1,
        created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
      );
    `);
    await queryNeon(`
      CREATE TABLE IF NOT EXISTS togoun_group_members (
        group_id UUID NOT NULL,
        user_id VARCHAR(100) NOT NULL,
        joined_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
        PRIMARY KEY (group_id, user_id)
      );
    `);
    await queryNeon(`
      CREATE TABLE IF NOT EXISTS atinsa_messages (
        id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
        conv_id VARCHAR(140) NOT NULL,
        is_group BOOLEAN DEFAULT FALSE,
        sender_id VARCHAR(100) NOT NULL,
        sender_nom VARCHAR(180) NOT NULL,
        sender_photo TEXT,
        text TEXT,
        media_url TEXT,
        media_type VARCHAR(20),
        created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
      );
    `);
    messagingTablesEnsured = true;
  } catch (err: any) {
    console.error("Notice ensureMessagingTables:", err?.message || err);
  }
}

export async function GET(request: Request) {
  const session = await getServerSession().catch(() => null);
  if (!isDatabaseConfigured) {
    return NextResponse.json({ success: true, contacts: [], groups: [], messages: [] });
  }
  try {
    await ensureMessagingTables();
    const { searchParams } = new URL(request.url);
    const convId = searchParams.get("convId");

    if (convId) {
      if (!session) {
        return NextResponse.json({ success: false, error: "Connexion requise." }, { status: 401 });
      }
      const msgRes = await queryNeon(
        `SELECT id, conv_id, is_group, sender_id, sender_nom, sender_photo, text, media_url, media_type, created_at
         FROM atinsa_messages
         WHERE conv_id = $1
         ORDER BY created_at ASC
         LIMIT 100`,
        [convId]
      );
      return NextResponse.json(
        { success: true, messages: msgRes.rows || [] },
        { headers: { "Cache-Control": "no-store, max-age=0" } }
      );
    }

    // Contacts réels depuis utilisateurs (excluant l'utilisateur courant)
    const usersRes = await queryNeon(
      `SELECT id::text AS id, prenom, nom, role, sexe, photo_url, temple_id
       FROM utilisateurs
       ORDER BY created_at ASC
       LIMIT 50`
    );
    const contacts = (usersRes.rows || [])
      .filter((u: any) => !session || String(u.id) !== String(session.id))
      .map((u: any) => ({
        id: `dm-${[session?.id || "guest", u.id].sort().join("_")}`,
        peerUserId: String(u.id),
        name: `${u.prenom} ${u.nom}`.trim(),
        avatar: resolveUserPhoto(u.photo_url, u.sexe || "homme"),
        role: u.role,
        isGroup: false,
      }));

    // Groupes Togoun synchronisés (Publics visibles par tous, Privés visibles par créateur/membres)
    const groupsRes = await queryNeon(
      `SELECT g.id::text AS id, g.name, g.privacy, g.description, g.creator_id, g.creator_nom,
              g.avatar_url, g.members_count, g.created_at,
              EXISTS (
                SELECT 1 FROM togoun_group_members m
                WHERE m.group_id = g.id AND m.user_id = $1
              ) AS is_member
       FROM togoun_groups g
       WHERE g.privacy = 'Public'
          OR g.creator_id = $1
          OR EXISTS (SELECT 1 FROM togoun_group_members m WHERE m.group_id = g.id AND m.user_id = $1)
       ORDER BY g.created_at DESC
       LIMIT 50`,
      [session ? String(session.id) : "__visitor__"]
    );

    const groups = (groupsRes.rows || []).map((g: any) => ({
      id: `grp-${g.id}`,
      groupId: String(g.id),
      name: g.name,
      privacy: g.privacy === "Privé" ? "Privé" : "Public",
      description: g.description || "",
      creatorNom: g.creator_nom,
      membersCount: Number(g.members_count || 1),
      isMember: Boolean(g.is_member) || (session && String(g.creator_id) === String(session.id)),
      isGroup: true,
    }));

    return NextResponse.json(
      { success: true, contacts, groups },
      { headers: { "Cache-Control": "no-store, max-age=0" } }
    );
  } catch (error: any) {
    console.error("Erreur GET /api/messages:", error?.message || error);
    return NextResponse.json({ success: true, contacts: [], groups: [], messages: [] });
  }
}

export async function POST(request: Request) {
  try {
    if (!verifySameOrigin(request)) {
      return NextResponse.json({ success: false, error: "Origine non autorisée." }, { status: 403 });
    }
    const ip = getClientIp(request);
    const rate = checkRateLimit(ip, "messages_post", 40, 60 * 1000);
    if (!rate.allowed) {
      return NextResponse.json({ success: false, error: "Trop de requêtes." }, { status: 429 });
    }
    const session = await getServerSession();
    if (!session) {
      return NextResponse.json({ success: false, error: "Connexion requise." }, { status: 401 });
    }
    if (!isDatabaseConfigured) {
      return NextResponse.json({ success: true });
    }
    await ensureMessagingTables();

    const body = await request.json();
    const action = String(body.action || "send_message");

    if (action === "create_group") {
      const name = String(body.name || "").trim().slice(0, 150);
      const privacy = body.privacy === "Privé" ? "Privé" : "Public";
      const description = String(body.description || "").trim().slice(0, 400);
      if (!name) {
        return NextResponse.json({ success: false, error: "Nom du groupe requis." }, { status: 400 });
      }
      const inserted = await queryNeon(
        `INSERT INTO togoun_groups (name, privacy, description, creator_id, creator_nom)
         VALUES ($1, $2, $3, $4, $5)
         RETURNING id, created_at`,
        [name, privacy, description, String(session.id), `${session.prenom} ${session.nom}`]
      );
      const gid = inserted.rows?.[0]?.id;
      if (gid) {
        await queryNeon(
          `INSERT INTO togoun_group_members (group_id, user_id) VALUES ($1, $2) ON CONFLICT DO NOTHING`,
          [gid, String(session.id)]
        );
      }
      return NextResponse.json(
        { success: true, id: gid, convId: `grp-${gid}`, name, privacy },
        { status: 201 }
      );
    }

    if (action === "join_group" && body.groupId) {
      await queryNeon(
        `INSERT INTO togoun_group_members (group_id, user_id) VALUES ($1, $2) ON CONFLICT DO NOTHING`,
        [String(body.groupId), String(session.id)]
      );
      await queryNeon(
        `UPDATE togoun_groups SET members_count = (SELECT COUNT(*) FROM togoun_group_members WHERE group_id = $1) WHERE id = $1`,
        [String(body.groupId)]
      );
      return NextResponse.json({ success: true });
    }

    // Envoi d'un message (DM ou Groupe)
    const convId = String(body.convId || "").trim().slice(0, 140);
    const isGroup = Boolean(body.isGroup) || convId.startsWith("grp-");
    const text = String(body.text || "").trim().slice(0, 2000);
    const mediaUrl =
      typeof body.mediaUrl === "string" && body.mediaUrl.startsWith("https://")
        ? body.mediaUrl
        : null;
    const mediaType = body.mediaType ? String(body.mediaType).slice(0, 20) : null;

    if (!convId || (!text && !mediaUrl)) {
      return NextResponse.json({ success: false, error: "Message vide." }, { status: 400 });
    }

    const senderNom = `${session.prenom} ${session.nom}`;
    const inserted = await queryNeon(
      `INSERT INTO atinsa_messages (conv_id, is_group, sender_id, sender_nom, sender_photo, text, media_url, media_type)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8)
       RETURNING id, created_at`,
      [convId, isGroup, String(session.id), senderNom, session.photoUrl || null, text, mediaUrl, mediaType]
    );

    // SYNCHRONISATION GROUPES MESSAGERIE -> FIL D'ACTUALITÉ TOGOUN
    // Si c'est un groupe PUBLIC, le message est automatiquement publié dans togoun_posts (visible par tous).
    // Si c'est un groupe PRIVÉ, seuls les membres du groupe le voient dans la messagerie / groupe.
    let publishedToFeed = false;
    if (isGroup && convId.startsWith("grp-")) {
      const groupUuid = convId.replace("grp-", "");
      const grpRes = await queryNeon(
        `SELECT name, privacy FROM togoun_groups WHERE id = $1 LIMIT 1`,
        [groupUuid]
      ).catch(() => ({ rows: [] }));
      const grp = grpRes.rows?.[0];
      if (grp && grp.privacy === "Public") {
        const postContent = text ? `[Groupe ${grp.name}] ${text}` : `[Groupe ${grp.name}] Nouveau média partagé`;
        await queryNeon(
          `INSERT INTO togoun_posts (author_id, author_nom, author_grade, author_photo, lignee, audience, content, image_url, video_url)
           VALUES ($1, $2, $3, $4, $5, 'public', $6, $7, $8)`,
          [
            String(session.id),
            senderNom,
            session.grade || "Membre",
            session.photoUrl || null,
            session.lignee || "Communauté Thron",
            postContent,
            mediaType === "image" ? mediaUrl : null,
            mediaType === "video" ? mediaUrl : null,
          ]
        ).catch(() => {});
        publishedToFeed = true;
      }
    }

    // Notification pour le destinataire si DM (ou pour tous si groupe public)
    if (!isGroup && body.peerUserId) {
      await dispatchSiteNotification({
        targetUserId: String(body.peerUserId),
        excludeUserId: String(session.id),
        type: "message",
        title: `Nouveau message de ${senderNom}`,
        body: text ? text.slice(0, 120) : "Pièce jointe envoyée",
        targetTab: "togoun",
        url: "/?tab=togoun",
      }).catch(() => {});
    } else if (publishedToFeed) {
      await dispatchSiteNotification({
        targetUserId: "all",
        excludeUserId: String(session.id),
        type: "group_message",
        title: `Nouvelle activité de ${senderNom}`,
        body: text ? text.slice(0, 120) : "Nouveau média partagé dans un groupe public.",
        targetTab: "togoun",
        url: "/?tab=togoun",
      }).catch(() => {});
    }

    return NextResponse.json(
      {
        success: true,
        id: inserted.rows?.[0]?.id,
        createdAt: inserted.rows?.[0]?.created_at,
        publishedToFeed,
      },
      { status: 201 }
    );
  } catch (error: any) {
    console.error("Erreur POST /api/messages:", error?.message || error);
    return NextResponse.json({ success: false, error: "Erreur lors de l'envoi du message." }, { status: 500 });
  }
}
