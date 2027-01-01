import { NextResponse } from "next/server";
import { isDatabaseConfigured, queryNeon } from "@/lib/db";
import { getServerSession, isValidUuid, verifySameOrigin } from "@/lib/auth";
import { checkRateLimit, getClientIp } from "@/lib/rateLimit";
import { resolveUserPhoto } from "@/lib/avatar";
import { dispatchSiteNotification } from "@/lib/pushDispatcher";
import { decryptMessageText, encryptMessageText, MESSAGING_FEATURE_FLAGS } from "@/lib/messagingCrypto";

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
        role VARCHAR(24) DEFAULT 'member',
        joined_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
        PRIMARY KEY (group_id, user_id)
      );
    `);
    await queryNeon(`ALTER TABLE togoun_group_members ADD COLUMN IF NOT EXISTS role VARCHAR(24) DEFAULT 'member'`).catch(() => {});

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
        reply_to_id UUID,
        reply_preview TEXT,
        reactions JSONB DEFAULT '{}'::jsonb,
        edited_at TIMESTAMP WITH TIME ZONE,
        deleted_for_all BOOLEAN DEFAULT FALSE,
        is_pinned BOOLEAN DEFAULT FALSE,
        expires_at TIMESTAMP WITH TIME ZONE,
        created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
      );
    `);
    await queryNeon(`ALTER TABLE atinsa_messages ADD COLUMN IF NOT EXISTS reply_to_id UUID`).catch(() => {});
    await queryNeon(`ALTER TABLE atinsa_messages ADD COLUMN IF NOT EXISTS reply_preview TEXT`).catch(() => {});
    await queryNeon(`ALTER TABLE atinsa_messages ADD COLUMN IF NOT EXISTS reactions JSONB DEFAULT '{}'::jsonb`).catch(() => {});
    await queryNeon(`ALTER TABLE atinsa_messages ADD COLUMN IF NOT EXISTS edited_at TIMESTAMP WITH TIME ZONE`).catch(() => {});
    await queryNeon(`ALTER TABLE atinsa_messages ADD COLUMN IF NOT EXISTS deleted_for_all BOOLEAN DEFAULT FALSE`).catch(() => {});
    await queryNeon(`ALTER TABLE atinsa_messages ADD COLUMN IF NOT EXISTS is_pinned BOOLEAN DEFAULT FALSE`).catch(() => {});
    await queryNeon(`ALTER TABLE atinsa_messages ADD COLUMN IF NOT EXISTS expires_at TIMESTAMP WITH TIME ZONE`).catch(() => {});

    await queryNeon(`
      CREATE TABLE IF NOT EXISTS atinsa_read_receipts (
        conv_id VARCHAR(140) NOT NULL,
        user_id VARCHAR(100) NOT NULL,
        last_read_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
        PRIMARY KEY (conv_id, user_id)
      );
    `);

    await queryNeon(`
      CREATE TABLE IF NOT EXISTS atinsa_presence (
        user_id VARCHAR(100) PRIMARY KEY,
        last_seen TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
        typing_conv_id VARCHAR(140),
        typing_until TIMESTAMP WITH TIME ZONE
      );
    `);

    await queryNeon(`
      CREATE TABLE IF NOT EXISTS atinsa_user_prefs (
        user_id VARCHAR(100) NOT NULL,
        target_key VARCHAR(140) NOT NULL,
        is_pinned BOOLEAN DEFAULT FALSE,
        is_muted BOOLEAN DEFAULT FALSE,
        is_blocked BOOLEAN DEFAULT FALSE,
        PRIMARY KEY (user_id, target_key)
      );
    `);

    await queryNeon(`
      CREATE TABLE IF NOT EXISTS atinsa_calls (
        id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
        conv_id VARCHAR(140) NOT NULL,
        channel_name VARCHAR(120) NOT NULL,
        call_type VARCHAR(16) NOT NULL DEFAULT 'audio',
        caller_id VARCHAR(100) NOT NULL,
        caller_nom VARCHAR(180) NOT NULL,
        caller_photo TEXT,
        callee_id VARCHAR(100),
        callee_nom VARCHAR(180),
        status VARCHAR(20) NOT NULL DEFAULT 'ringing',
        started_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
        answered_at TIMESTAMP WITH TIME ZONE,
        ended_at TIMESTAMP WITH TIME ZONE
      );
    `);

    await queryNeon(`CREATE INDEX IF NOT EXISTS idx_atinsa_msg_conv_created ON atinsa_messages(conv_id, created_at DESC)`).catch(() => {});
    await queryNeon(`CREATE INDEX IF NOT EXISTS idx_atinsa_calls_callee ON atinsa_calls(callee_id, status, started_at DESC)`).catch(() => {});

    messagingTablesEnsured = true;
  } catch (err: any) {
    console.error("Notice ensureMessagingTables:", err?.message || err);
  }
}

/**
 * CONTRÔLE D'ACCÈS STRICT ANTI-IDOR :
 * Vérifie côté serveur que `userId` a bien le droit de lire / écrire dans `convId`.
 */
async function verifyConvAccess(convId: string, userId: string): Promise<{ allowed: boolean; isGroup: boolean; peerId?: string; groupUuid?: string }> {
  if (!convId || !userId) return { allowed: false, isGroup: false };

  if (convId === "annonces-officielles") {
    return { allowed: true, isGroup: true };
  }

  if (convId.startsWith("dm-")) {
    const parts = convId.slice(3).split("_").filter(Boolean);
    if (parts.length !== 2) return { allowed: false, isGroup: false };
    if (!parts.includes(userId)) {
      return { allowed: false, isGroup: false };
    }
    const peerId = parts[0] === userId ? parts[1] : parts[0];
    return { allowed: true, isGroup: false, peerId };
  }

  if (convId.startsWith("grp-")) {
    const groupUuid = convId.slice(4);
    if (!isValidUuid(groupUuid)) return { allowed: false, isGroup: true };
    const grpRes = await queryNeon(
      `SELECT g.privacy, g.creator_id,
              EXISTS (SELECT 1 FROM togoun_group_members m WHERE m.group_id = g.id AND m.user_id = $2) AS is_member
       FROM togoun_groups g
       WHERE g.id = $1::uuid
       LIMIT 1`,
      [groupUuid, userId]
    ).catch(() => ({ rows: [] as any[] }));
    const g = grpRes.rows?.[0];
    if (!g) return { allowed: false, isGroup: true };
    const allowed = g.privacy === "Public" || String(g.creator_id) === userId || Boolean(g.is_member);
    return { allowed, isGroup: true, groupUuid };
  }

  return { allowed: false, isGroup: false };
}

export async function GET(request: Request) {
  const session = await getServerSession().catch(() => null);
  if (!isDatabaseConfigured) {
    return NextResponse.json({
      success: true,
      contacts: [],
      groups: [],
      messages: [],
      calls: [],
      incomingCall: null,
      flags: MESSAGING_FEATURE_FLAGS,
    });
  }

  try {
    await ensureMessagingTables();
    const { searchParams } = new URL(request.url);
    const convId = searchParams.get("convId");
    const mode = searchParams.get("mode");

    if (session?.id) {
      // Heartbeat de présence en ligne réel
      queryNeon(
        `INSERT INTO atinsa_presence (user_id, last_seen) VALUES ($1, NOW())
         ON CONFLICT (user_id) DO UPDATE SET last_seen = NOW()`,
        [String(session.id)]
      ).catch(() => {});
    }

    // 0. COMPTEUR LÉGER DE MESSAGES NON LUS (POUR LE BADGE EN-TÊTE MOBILE & PC)
    if (mode === "unread_count") {
      if (!session) {
        return NextResponse.json({ success: true, unreadCount: 0 });
      }
      const uid = String(session.id);
      const cntRes = await queryNeon(
        `SELECT COUNT(*)::int AS cnt
         FROM atinsa_messages m
         LEFT JOIN atinsa_read_receipts r ON r.conv_id = m.conv_id AND r.user_id = $1
         LEFT JOIN togoun_groups g ON m.conv_id = ('grp-' || g.id::text)
         WHERE m.sender_id <> $1
           AND COALESCE(m.deleted_for_all, FALSE) = FALSE
           AND (m.expires_at IS NULL OR m.expires_at > NOW())
           AND m.created_at > COALESCE(r.last_read_at, '1970-01-01'::timestamptz)
           AND (
             (m.conv_id LIKE 'dm-%' AND (m.conv_id LIKE ('dm-' || $1 || '_%') OR m.conv_id LIKE ('%_' || $1)))
             OR (
               m.conv_id LIKE 'grp-%' AND (
                 g.creator_id = $1
                 OR EXISTS (SELECT 1 FROM togoun_group_members gm WHERE gm.group_id = g.id AND gm.user_id = $1)
               )
             )
           )`,
        [uid]
      ).catch(() => ({ rows: [{ cnt: 0 }] }));

      return NextResponse.json(
        { success: true, unreadCount: Number(cntRes.rows?.[0]?.cnt || 0) },
        { headers: { "Cache-Control": "no-store, max-age=0" } }
      );
    }

    // 1. LISTE DES APPELS & APPEL ENTRANT (SONNERIE)
    if (mode === "calls") {
      if (!session) return NextResponse.json({ success: false, error: "Connexion requise." }, { status: 401 });
      const uid = String(session.id);

      // Expirer les sonneries > 45 secondes -> missed
      await queryNeon(
        `UPDATE atinsa_calls SET status = 'missed', ended_at = NOW()
         WHERE status = 'ringing' AND started_at < NOW() - INTERVAL '45 seconds'`
      ).catch(() => {});

      const [callsRes, incomingRes] = await Promise.all([
        queryNeon(
          `SELECT * FROM atinsa_calls
           WHERE caller_id = $1 OR callee_id = $1
           ORDER BY started_at DESC
           LIMIT 40`,
          [uid]
        ).catch(() => ({ rows: [] as any[] })),
        queryNeon(
          `SELECT * FROM atinsa_calls
           WHERE callee_id = $1 AND status = 'ringing' AND started_at >= NOW() - INTERVAL '45 seconds'
           ORDER BY started_at DESC
           LIMIT 1`,
          [uid]
        ).catch(() => ({ rows: [] as any[] })),
      ]);

      return NextResponse.json(
        {
          success: true,
          calls: (callsRes.rows || []).map((c: any) => ({
            id: String(c.id),
            convId: c.conv_id,
            channelName: c.channel_name,
            callType: c.call_type === "video" ? "video" : "audio",
            callerId: String(c.caller_id),
            callerNom: c.caller_nom,
            callerPhoto: resolveUserPhoto(c.caller_photo, "homme"),
            calleeId: c.callee_id ? String(c.callee_id) : null,
            calleeNom: c.callee_nom || "Groupe",
            isOutgoing: String(c.caller_id) === uid,
            status: c.status,
            startedAt: c.started_at,
            answeredAt: c.answered_at,
            endedAt: c.ended_at,
          })),
          incomingCall: incomingRes.rows?.[0]
            ? {
                id: String(incomingRes.rows[0].id),
                convId: incomingRes.rows[0].conv_id,
                channelName: incomingRes.rows[0].channel_name,
                callType: incomingRes.rows[0].call_type === "video" ? "video" : "audio",
                callerId: String(incomingRes.rows[0].caller_id),
                callerNom: incomingRes.rows[0].caller_nom,
                callerPhoto: resolveUserPhoto(incomingRes.rows[0].caller_photo, "homme"),
              }
            : null,
        },
        { headers: { "Cache-Control": "no-store, max-age=0" } }
      );
    }

    // 2. MESSAGES D'UNE CONVERSATION SPÉCIFIQUE (PROTÉGÉ ANTI-IDOR)
    if (convId) {
      if (!session) {
        return NextResponse.json({ success: false, error: "Connexion requise." }, { status: 401 });
      }
      const uid = String(session.id);
      const access = await verifyConvAccess(convId, uid);
      if (!access.allowed) {
        return NextResponse.json(
          { success: false, error: "Accès refusé à cette conversation privée." },
          { status: 403 }
        );
      }

      // Marquer la conversation comme lue pour cet utilisateur
      await queryNeon(
        `INSERT INTO atinsa_read_receipts (conv_id, user_id, last_read_at)
         VALUES ($1, $2, NOW())
         ON CONFLICT (conv_id, user_id) DO UPDATE SET last_read_at = NOW()`,
        [convId, uid]
      ).catch(() => {});

      const [msgRes, peerReadRes, typingRes, groupMembersRes] = await Promise.all([
        queryNeon(
          `SELECT id, conv_id, is_group, sender_id, sender_nom, sender_photo, text, media_url, media_type,
                  reply_to_id, reply_preview, reactions, edited_at, deleted_for_all, is_pinned, expires_at, created_at
           FROM atinsa_messages
           WHERE conv_id = $1 AND (expires_at IS NULL OR expires_at > NOW())
           ORDER BY created_at DESC
           LIMIT 120`,
          [convId]
        ),
        access.peerId
          ? queryNeon(
              `SELECT r.last_read_at, p.last_seen
               FROM (SELECT $1::text AS uid) u
               LEFT JOIN atinsa_read_receipts r ON r.conv_id = $2 AND r.user_id = u.uid
               LEFT JOIN atinsa_presence p ON p.user_id = u.uid`,
              [access.peerId, convId]
            ).catch(() => ({ rows: [] as any[] }))
          : Promise.resolve({ rows: [] as any[] }),
        queryNeon(
          `SELECT p.user_id, u.prenom, u.nom
           FROM atinsa_presence p
           LEFT JOIN utilisateurs u ON u.id::text = p.user_id
           WHERE p.typing_conv_id = $1 AND p.typing_until > NOW() AND p.user_id <> $2`,
          [convId, uid]
        ).catch(() => ({ rows: [] as any[] })),
        access.isGroup && access.groupUuid
          ? queryNeon(
              `SELECT m.user_id, m.role, u.prenom, u.nom, u.photo_url, u.sexe
               FROM togoun_group_members m
               LEFT JOIN utilisateurs u ON u.id::text = m.user_id
               WHERE m.group_id = $1::uuid
               LIMIT 100`,
              [access.groupUuid]
            ).catch(() => ({ rows: [] as any[] }))
          : Promise.resolve({ rows: [] as any[] }),
      ]);

      const peerReadAt = peerReadRes.rows?.[0]?.last_read_at
        ? new Date(peerReadRes.rows[0].last_read_at).getTime()
        : 0;
      const peerLastSeen = peerReadRes.rows?.[0]?.last_seen
        ? new Date(peerReadRes.rows[0].last_seen).getTime()
        : 0;
      const peerOnline = peerLastSeen > 0 && Date.now() - peerLastSeen < 45_000;

      const messages = (msgRes.rows || [])
        .reverse()
        .map((m: any) => {
          const createdMs = m.created_at ? new Date(m.created_at).getTime() : 0;
          let status: "sent" | "delivered" | "read" = "sent";
          if (String(m.sender_id) === uid) {
            if (peerReadAt >= createdMs && peerReadAt > 0) status = "read";
            else if (peerLastSeen >= createdMs && peerLastSeen > 0) status = "delivered";
          }
          const plainText = m.deleted_for_all
            ? "Ce message a été supprimé"
            : decryptMessageText(m.text);

          return {
            id: String(m.id),
            conv_id: m.conv_id,
            sender_id: String(m.sender_id),
            sender_nom: m.sender_nom || "Membre",
            sender_photo: resolveUserPhoto(m.sender_photo, "homme"),
            text: plainText,
            media_url: m.deleted_for_all ? null : m.media_url,
            media_type: m.deleted_for_all ? null : m.media_type,
            reply_to_id: m.reply_to_id ? String(m.reply_to_id) : null,
            reply_preview: m.reply_preview ? decryptMessageText(m.reply_preview) : null,
            reactions: m.reactions && typeof m.reactions === "object" ? m.reactions : {},
            edited_at: m.edited_at || null,
            deleted_for_all: Boolean(m.deleted_for_all),
            is_pinned: Boolean(m.is_pinned),
            expires_at: m.expires_at || null,
            status,
            created_at: m.created_at,
          };
        });

      const typingUsers = (typingRes.rows || []).map(
        (t: any) => `${t.prenom || ""} ${t.nom || ""}`.trim() || "Membre"
      );

      const groupMembers = (groupMembersRes.rows || []).map((gm: any) => ({
        userId: String(gm.user_id),
        nomComplet: `${gm.prenom || ""} ${gm.nom || ""}`.trim() || "Membre",
        role: gm.role || "member",
        avatar: resolveUserPhoto(gm.photo_url, gm.sexe || "homme"),
      }));

      return NextResponse.json(
        {
          success: true,
          messages,
          peerOnline,
          peerLastSeen: peerLastSeen > 0 ? new Date(peerLastSeen).toISOString() : null,
          typingUsers,
          groupMembers,
        },
        { headers: { "Cache-Control": "no-store, max-age=0" } }
      );
    }

    // 3. LISTE DES CONVERSATIONS (AVEC VRAIS DERNIERS MESSAGES, NON-LUS, PRÉSENCE & APPEL ENTRANT)
    const uid = session ? String(session.id) : "__visitor__";

    const [usersRes, groupsRes, lastMsgsRes, unreadByConvRes, presenceRes, prefsRes, incomingRes] = await Promise.all([
      queryNeon(
        `SELECT id::text AS id, prenom, nom, role, sexe, photo_url, temple_id
         FROM utilisateurs
         ORDER BY created_at ASC
         LIMIT 80`
      ),
      queryNeon(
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
        [uid]
      ),
      queryNeon(
        `SELECT DISTINCT ON (conv_id) conv_id, text, media_type, sender_id, sender_nom, deleted_for_all, created_at
         FROM atinsa_messages
         WHERE expires_at IS NULL OR expires_at > NOW()
         ORDER BY conv_id, created_at DESC`
      ).catch(() => ({ rows: [] as any[] })),
      session
        ? queryNeon(
            `SELECT m.conv_id, COUNT(*)::int AS cnt
             FROM atinsa_messages m
             LEFT JOIN atinsa_read_receipts r ON r.conv_id = m.conv_id AND r.user_id = $1
             WHERE m.sender_id <> $1
               AND COALESCE(m.deleted_for_all, FALSE) = FALSE
               AND (m.expires_at IS NULL OR m.expires_at > NOW())
               AND m.created_at > COALESCE(r.last_read_at, '1970-01-01'::timestamptz)
             GROUP BY m.conv_id`,
            [uid]
          ).catch(() => ({ rows: [] as any[] }))
        : Promise.resolve({ rows: [] as any[] }),
      queryNeon(`SELECT user_id, last_seen FROM atinsa_presence`).catch(() => ({ rows: [] as any[] })),
      session
        ? queryNeon(`SELECT target_key, is_pinned, is_muted, is_blocked FROM atinsa_user_prefs WHERE user_id = $1`, [
            uid,
          ]).catch(() => ({ rows: [] as any[] }))
        : Promise.resolve({ rows: [] as any[] }),
      session
        ? queryNeon(
            `SELECT * FROM atinsa_calls
             WHERE callee_id = $1 AND status = 'ringing' AND started_at >= NOW() - INTERVAL '45 seconds'
             ORDER BY started_at DESC
             LIMIT 1`,
            [uid]
          ).catch(() => ({ rows: [] as any[] }))
        : Promise.resolve({ rows: [] as any[] }),
    ]);

    const lastMsgMap = new Map<string, any>();
    for (const lm of lastMsgsRes.rows || []) {
      lastMsgMap.set(String(lm.conv_id), lm);
    }
    const unreadMap = new Map<string, number>();
    for (const ur of unreadByConvRes.rows || []) {
      unreadMap.set(String(ur.conv_id), Number(ur.cnt || 0));
    }
    const presenceMap = new Map<string, number>();
    for (const pr of presenceRes.rows || []) {
      presenceMap.set(String(pr.user_id), new Date(pr.last_seen).getTime());
    }
    const prefsMap = new Map<string, { isPinned: boolean; isMuted: boolean; isBlocked: boolean }>();
    for (const pf of prefsRes.rows || []) {
      prefsMap.set(String(pf.target_key), {
        isPinned: Boolean(pf.is_pinned),
        isMuted: Boolean(pf.is_muted),
        isBlocked: Boolean(pf.is_blocked),
      });
    }

    const computePreview = (convKey: string, fallback: string) => {
      const lm = lastMsgMap.get(convKey);
      if (!lm) return { lastMessage: fallback, time: "", lastAt: 0, unread: 0 };
      const plain = lm.deleted_for_all
        ? "Message supprimé"
        : decryptMessageText(lm.text) ||
          (lm.media_type === "audio"
            ? "Note vocale"
            : lm.media_type === "image"
            ? "Photo"
            : lm.media_type === "video"
            ? "Vidéo"
            : "Document");
      const createdMs = lm.created_at ? new Date(lm.created_at).getTime() : 0;
      const unread = session ? unreadMap.get(convKey) || 0 : 0;
      const time = lm.created_at
        ? new Date(lm.created_at).toLocaleTimeString("fr-FR", { hour: "2-digit", minute: "2-digit" })
        : "";
      return { lastMessage: plain.slice(0, 80), time, lastAt: createdMs, unread };
    };

    const contacts = (usersRes.rows || [])
      .filter((u: any) => !session || String(u.id) !== uid)
      .map((u: any) => {
        const convKey = `dm-${[session?.id || "guest", u.id].sort().join("_")}`;
        const prev = computePreview(convKey, "Appuyez pour démarrer la discussion");
        const lastSeenMs = presenceMap.get(String(u.id)) || 0;
        const pref = prefsMap.get(convKey) || prefsMap.get(String(u.id));
        return {
          id: convKey,
          peerUserId: String(u.id),
          name: `${u.prenom} ${u.nom}`.trim(),
          avatar: resolveUserPhoto(u.photo_url, u.sexe || "homme"),
          role: u.role,
          isGroup: false,
          isOnline: lastSeenMs > 0 && Date.now() - lastSeenMs < 45_000,
          lastSeen: lastSeenMs > 0 ? new Date(lastSeenMs).toISOString() : null,
          isPinned: Boolean(pref?.isPinned),
          isMuted: Boolean(pref?.isMuted),
          isBlocked: Boolean(pref?.isBlocked),
          ...prev,
        };
      });

    const groups = (groupsRes.rows || []).map((g: any) => {
      const convKey = `grp-${g.id}`;
      const fallback =
        g.privacy === "Public"
          ? "Groupe Public • Synchronisé avec Togoun"
          : "Groupe Privé • Réservé aux membres";
      const prev = computePreview(convKey, fallback);
      const pref = prefsMap.get(convKey);
      return {
        id: convKey,
        groupId: String(g.id),
        name: g.name,
        privacy: g.privacy === "Privé" ? "Privé" : "Public",
        description: g.description || "",
        creatorId: String(g.creator_id),
        creatorNom: g.creator_nom,
        membersCount: Number(g.members_count || 1),
        isMember: Boolean(g.is_member) || (session && String(g.creator_id) === uid),
        isGroup: true,
        isPinned: Boolean(pref?.isPinned),
        isMuted: Boolean(pref?.isMuted),
        ...prev,
      };
    });

    const incomingCall = incomingRes.rows?.[0]
      ? {
          id: String(incomingRes.rows[0].id),
          convId: incomingRes.rows[0].conv_id,
          channelName: incomingRes.rows[0].channel_name,
          callType: incomingRes.rows[0].call_type === "video" ? "video" : "audio",
          callerId: String(incomingRes.rows[0].caller_id),
          callerNom: incomingRes.rows[0].caller_nom,
          callerPhoto: resolveUserPhoto(incomingRes.rows[0].caller_photo, "homme"),
        }
      : null;

    return NextResponse.json(
      {
        success: true,
        contacts,
        groups,
        incomingCall,
        flags: MESSAGING_FEATURE_FLAGS,
      },
      { headers: { "Cache-Control": "no-store, max-age=0" } }
    );
  } catch (error: any) {
    console.error("Erreur GET /api/messages:", error?.message || error);
    return NextResponse.json({
      success: true,
      contacts: [],
      groups: [],
      messages: [],
      incomingCall: null,
      flags: MESSAGING_FEATURE_FLAGS,
    });
  }
}

export async function POST(request: Request) {
  try {
    if (!verifySameOrigin(request)) {
      return NextResponse.json({ success: false, error: "Origine non autorisée." }, { status: 403 });
    }
    const ip = getClientIp(request);
    const rate = checkRateLimit(ip, "messages_post", 60, 60 * 1000);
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
    const uid = String(session.id);
    const senderNom = `${session.prenom} ${session.nom}`.trim();

    // 1. INDICATEUR "EN TRAIN D'ÉCRIRE..."
    if (action === "typing") {
      const convId = String(body.convId || "").slice(0, 140);
      await queryNeon(
        `INSERT INTO atinsa_presence (user_id, last_seen, typing_conv_id, typing_until)
         VALUES ($1, NOW(), $2, NOW() + INTERVAL '5 seconds')
         ON CONFLICT (user_id)
         DO UPDATE SET last_seen = NOW(), typing_conv_id = $2, typing_until = NOW() + INTERVAL '5 seconds'`,
        [uid, convId || null]
      ).catch(() => {});
      return NextResponse.json({ success: true });
    }

    // 2. PRÉFÉRENCES (ÉPINGLER / MUTER / BLOQUER)
    if (action === "toggle_pin_conv" || action === "toggle_mute_conv" || action === "block_user") {
      const targetKey = String(body.targetKey || body.convId || "").slice(0, 140);
      if (!targetKey) return NextResponse.json({ success: false, error: "Cible manquante." }, { status: 400 });
      const col =
        action === "toggle_pin_conv"
          ? "is_pinned"
          : action === "toggle_mute_conv"
          ? "is_muted"
          : "is_blocked";
      await queryNeon(
        `INSERT INTO atinsa_user_prefs (user_id, target_key, ${col})
         VALUES ($1, $2, TRUE)
         ON CONFLICT (user_id, target_key)
         DO UPDATE SET ${col} = NOT atinsa_user_prefs.${col}`,
        [uid, targetKey]
      );
      return NextResponse.json({ success: true });
    }

    // 3. APPELS AGORA (DÉMARRER / ACCEPTER / TERMINER)
    if (action === "start_call") {
      const convId = String(body.convId || "").slice(0, 140);
      const access = await verifyConvAccess(convId, uid);
      if (!access.allowed) {
        return NextResponse.json({ success: false, error: "Accès refusé." }, { status: 403 });
      }
      const callType = body.callType === "video" ? "video" : "audio";
      const calleeId = body.calleeId ? String(body.calleeId) : access.peerId || null;
      const calleeNom = String(body.calleeNom || "Contact").slice(0, 150);
      const safeSlug = uid.replace(/[^a-zA-Z0-9]/g, "").slice(0, 10);
      const channelName = `atinsa-call-${safeSlug}-${Date.now().toString(36)}`;

      const ins = await queryNeon(
        `INSERT INTO atinsa_calls (conv_id, channel_name, call_type, caller_id, caller_nom, caller_photo, callee_id, callee_nom, status)
         VALUES ($1, $2, $3, $4, $5, $6, $7, $8, 'ringing')
         RETURNING id, channel_name`,
        [convId, channelName, callType, uid, senderNom, session.photoUrl || null, calleeId, calleeNom]
      );

      if (calleeId) {
        await dispatchSiteNotification({
          targetUserId: calleeId,
          excludeUserId: uid,
          type: "call",
          title: `📞 Appel ${callType === "video" ? "vidéo" : "vocal"} de ${senderNom}`,
          body: "Ouvrez Atinsa Messenger pour répondre.",
          targetTab: "togoun",
          url: "/?tab=togoun",
        }).catch(() => {});
      }

      return NextResponse.json({
        success: true,
        callId: String(ins.rows?.[0]?.id),
        channelName: ins.rows?.[0]?.channel_name || channelName,
      });
    }

    if (action === "answer_call" && body.callId && isValidUuid(String(body.callId))) {
      await queryNeon(
        `UPDATE atinsa_calls SET status = 'active', answered_at = NOW() WHERE id = $1::uuid`,
        [String(body.callId)]
      );
      return NextResponse.json({ success: true });
    }

    if (action === "end_call" && body.callId && isValidUuid(String(body.callId))) {
      const nextStatus = body.declined ? "declined" : "ended";
      await queryNeon(
        `UPDATE atinsa_calls
         SET status = CASE WHEN status = 'ringing' AND $2 = 'ended' THEN 'missed' ELSE $2 END,
             ended_at = NOW()
         WHERE id = $1::uuid`,
        [String(body.callId), nextStatus]
      );
      return NextResponse.json({ success: true });
    }

    // 4. GROUPES (CRÉER, REJOINDRE, AJOUTER/RETIRER MEMBRE)
    if (action === "create_group") {
      const name = String(body.name || "").trim().slice(0, 150);
      const privacy = body.privacy === "Privé" ? "Privé" : "Public";
      const description = String(body.description || "").trim().slice(0, 400);
      const initialMembers: string[] = Array.isArray(body.memberIds)
        ? body.memberIds.map((x: any) => String(x)).filter(Boolean).slice(0, 50)
        : [];
      if (!name) {
        return NextResponse.json({ success: false, error: "Nom du groupe requis." }, { status: 400 });
      }
      const inserted = await queryNeon(
        `INSERT INTO togoun_groups (name, privacy, description, creator_id, creator_nom)
         VALUES ($1, $2, $3, $4, $5)
         RETURNING id, created_at`,
        [name, privacy, description, uid, senderNom]
      );
      const gid = inserted.rows?.[0]?.id;
      if (gid) {
        await queryNeon(
          `INSERT INTO togoun_group_members (group_id, user_id, role) VALUES ($1, $2, 'admin') ON CONFLICT DO NOTHING`,
          [gid, uid]
        );
        for (const mId of initialMembers) {
          if (mId !== uid) {
            await queryNeon(
              `INSERT INTO togoun_group_members (group_id, user_id, role) VALUES ($1, $2, 'member') ON CONFLICT DO NOTHING`,
              [gid, mId]
            ).catch(() => {});
          }
        }
        await queryNeon(
          `UPDATE togoun_groups SET members_count = (SELECT COUNT(*) FROM togoun_group_members WHERE group_id = $1) WHERE id = $1`,
          [gid]
        ).catch(() => {});
      }
      return NextResponse.json(
        { success: true, id: gid, convId: `grp-${gid}`, name, privacy },
        { status: 201 }
      );
    }

    if (action === "join_group" && body.groupId && isValidUuid(String(body.groupId))) {
      await queryNeon(
        `INSERT INTO togoun_group_members (group_id, user_id, role) VALUES ($1::uuid, $2, 'member') ON CONFLICT DO NOTHING`,
        [String(body.groupId), uid]
      );
      await queryNeon(
        `UPDATE togoun_groups SET members_count = (SELECT COUNT(*) FROM togoun_group_members WHERE group_id = $1::uuid) WHERE id = $1::uuid`,
        [String(body.groupId)]
      );
      return NextResponse.json({ success: true });
    }

    if ((action === "add_group_member" || action === "remove_group_member") && body.groupId && isValidUuid(String(body.groupId))) {
      const targetUserId = String(body.targetUserId || "");
      if (!targetUserId) return NextResponse.json({ success: false, error: "Membre invalide." }, { status: 400 });
      const grp = (
        await queryNeon(`SELECT creator_id FROM togoun_groups WHERE id = $1::uuid LIMIT 1`, [String(body.groupId)])
      ).rows?.[0];
      if (!grp || (String(grp.creator_id) !== uid && session.role !== "master_admin")) {
        return NextResponse.json({ success: false, error: "Réservé à l'administrateur du groupe." }, { status: 403 });
      }
      if (action === "add_group_member") {
        await queryNeon(
          `INSERT INTO togoun_group_members (group_id, user_id, role) VALUES ($1::uuid, $2, 'member') ON CONFLICT DO NOTHING`,
          [String(body.groupId), targetUserId]
        );
      } else if (targetUserId !== String(grp.creator_id)) {
        await queryNeon(
          `DELETE FROM togoun_group_members WHERE group_id = $1::uuid AND user_id = $2`,
          [String(body.groupId), targetUserId]
        );
      }
      await queryNeon(
        `UPDATE togoun_groups SET members_count = (SELECT COUNT(*) FROM togoun_group_members WHERE group_id = $1::uuid) WHERE id = $1::uuid`,
        [String(body.groupId)]
      );
      return NextResponse.json({ success: true });
    }

    // 5. ACTIONS SUR UN MESSAGE EXISTANT (MODIFIER, SUPPRIMER, RÉAGIR, ÉPINGLER)
    if (["edit_message", "delete_message", "react_message", "pin_message"].includes(action)) {
      const msgId = String(body.messageId || "");
      if (!isValidUuid(msgId)) return NextResponse.json({ success: false, error: "Message invalide." }, { status: 400 });
      const mRow = (
        await queryNeon(`SELECT id, conv_id, sender_id, reactions, is_pinned FROM atinsa_messages WHERE id = $1::uuid LIMIT 1`, [
          msgId,
        ])
      ).rows?.[0];
      if (!mRow) return NextResponse.json({ success: false, error: "Message introuvable." }, { status: 404 });

      const access = await verifyConvAccess(String(mRow.conv_id), uid);
      if (!access.allowed) return NextResponse.json({ success: false, error: "Accès refusé." }, { status: 403 });

      if (action === "edit_message") {
        if (String(mRow.sender_id) !== uid) {
          return NextResponse.json({ success: false, error: "Seul l'auteur peut modifier son message." }, { status: 403 });
        }
        const newText = String(body.text || "").trim().slice(0, 2000);
        if (!newText) return NextResponse.json({ success: false, error: "Texte vide." }, { status: 400 });
        await queryNeon(
          `UPDATE atinsa_messages SET text = $1, edited_at = NOW() WHERE id = $2::uuid`,
          [encryptMessageText(newText), msgId]
        );
        return NextResponse.json({ success: true });
      }

      if (action === "delete_message") {
        if (String(mRow.sender_id) !== uid && session.role !== "master_admin") {
          return NextResponse.json({ success: false, error: "Seul l'auteur peut supprimer ce message." }, { status: 403 });
        }
        await queryNeon(
          `UPDATE atinsa_messages SET deleted_for_all = TRUE, text = '', media_url = NULL WHERE id = $1::uuid`,
          [msgId]
        );
        return NextResponse.json({ success: true });
      }

      if (action === "react_message") {
        const emoji = String(body.emoji || "").trim().slice(0, 8);
        if (!emoji) return NextResponse.json({ success: false, error: "Réaction vide." }, { status: 400 });
        const reactions: Record<string, string[]> =
          mRow.reactions && typeof mRow.reactions === "object" ? { ...mRow.reactions } : {};
        const list = Array.isArray(reactions[emoji]) ? [...reactions[emoji]] : [];
        if (list.includes(uid)) {
          reactions[emoji] = list.filter((x) => x !== uid);
          if (reactions[emoji].length === 0) delete reactions[emoji];
        } else {
          reactions[emoji] = [...list, uid];
        }
        await queryNeon(`UPDATE atinsa_messages SET reactions = $1::jsonb WHERE id = $2::uuid`, [
          JSON.stringify(reactions),
          msgId,
        ]);
        return NextResponse.json({ success: true, reactions });
      }

      if (action === "pin_message") {
        await queryNeon(`UPDATE atinsa_messages SET is_pinned = NOT is_pinned WHERE id = $1::uuid`, [msgId]);
        return NextResponse.json({ success: true });
      }
    }

    // 6. ENVOI D'UN MESSAGE (PROTÉGÉ ANTI-IDOR + CHIFFREMENT AU REPOS AES-256-GCM)
    const convId = String(body.convId || "").trim().slice(0, 140);
    const access = await verifyConvAccess(convId, uid);
    if (!access.allowed) {
      return NextResponse.json(
        { success: false, error: "Vous n'êtes pas autorisé à écrire dans cette conversation." },
        { status: 403 }
      );
    }

    // Vérifier blocage mutuel en DM
    if (!access.isGroup && access.peerId) {
      const blkRes = await queryNeon(
        `SELECT 1 FROM atinsa_user_prefs
         WHERE ((user_id = $1 AND target_key IN ($2, $3)) OR (user_id = $2 AND target_key IN ($1, $3)))
           AND is_blocked = TRUE
         LIMIT 1`,
        [uid, access.peerId, convId]
      ).catch(() => ({ rows: [] as any[] }));
      if (blkRes.rows.length > 0) {
        return NextResponse.json(
          { success: false, error: "Impossible d'envoyer un message : cette conversation est bloquée." },
          { status: 403 }
        );
      }
    }

    const isGroup = access.isGroup;
    const text = String(body.text || "").trim().slice(0, 2000);
    const mediaUrl =
      typeof body.mediaUrl === "string" && body.mediaUrl.startsWith("https://")
        ? body.mediaUrl
        : null;
    const mediaType = body.mediaType ? String(body.mediaType).slice(0, 20) : null;
    const replyToId = body.replyToId && isValidUuid(String(body.replyToId)) ? String(body.replyToId) : null;
    const replyPreview = body.replyPreview ? encryptMessageText(String(body.replyPreview).slice(0, 160)) : null;
    const ephemeralHours = Number(body.ephemeralHours || 0);
    const expiresAt =
      ephemeralHours > 0 && ephemeralHours <= 168
        ? new Date(Date.now() + ephemeralHours * 3600 * 1000).toISOString()
        : null;

    if (!convId || (!text && !mediaUrl)) {
      return NextResponse.json({ success: false, error: "Message vide." }, { status: 400 });
    }

    const storedText = text ? encryptMessageText(text) : "";
    const inserted = await queryNeon(
      `INSERT INTO atinsa_messages
        (conv_id, is_group, sender_id, sender_nom, sender_photo, text, media_url, media_type, reply_to_id, reply_preview, expires_at)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11)
       RETURNING id, created_at`,
      [
        convId,
        isGroup,
        uid,
        senderNom,
        session.photoUrl || null,
        storedText,
        mediaUrl,
        mediaType,
        replyToId,
        replyPreview,
        expiresAt,
      ]
    );

    // Effacer l'indicateur typing après envoi
    queryNeon(`UPDATE atinsa_presence SET typing_conv_id = NULL, typing_until = NULL WHERE user_id = $1`, [uid]).catch(
      () => {}
    );

    // SYNCHRONISATION GROUPES PUBLICS -> FIL TOGOUN
    let publishedToFeed = false;
    if (isGroup && access.groupUuid) {
      const grpRes = await queryNeon(
        `SELECT name, privacy FROM togoun_groups WHERE id = $1::uuid LIMIT 1`,
        [access.groupUuid]
      ).catch(() => ({ rows: [] as any[] }));
      const grp = grpRes.rows?.[0];
      if (grp && grp.privacy === "Public") {
        const postContent = text ? `[Groupe ${grp.name}] ${text}` : `[Groupe ${grp.name}] Nouveau média partagé`;
        await queryNeon(
          `INSERT INTO togoun_posts (author_id, author_nom, author_grade, author_photo, lignee, audience, content, image_url, video_url)
           VALUES ($1, $2, $3, $4, $5, 'public', $6, $7, $8)`,
          [
            uid,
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

    // Notifications Push (in-app + barre OS + FCM) :
    // - DM : vers le destinataire (sauf si conversation en sourdine)
    // - Groupe Privé : vers tous les membres du groupe (sauf l'expéditeur et ceux en sourdine)
    // - Groupe Public : vers la communauté
    const notifBody = text
      ? text.slice(0, 120)
      : mediaType === "audio"
      ? "Note vocale reçue"
      : mediaType === "image"
      ? "Photo reçue"
      : mediaType === "video"
      ? "Vidéo reçue"
      : "Pièce jointe reçue";

    if (!isGroup && access.peerId) {
      const mutedRes = await queryNeon(
        `SELECT 1 FROM atinsa_user_prefs WHERE user_id = $1 AND target_key = $2 AND is_muted = TRUE LIMIT 1`,
        [access.peerId, convId]
      ).catch(() => ({ rows: [] as any[] }));
      if (mutedRes.rows.length === 0) {
        await dispatchSiteNotification({
          targetUserId: access.peerId,
          excludeUserId: uid,
          type: "message",
          title: `💬 Nouveau message de ${senderNom}`,
          body: notifBody,
          targetTab: "togoun",
          url: "/?tab=togoun",
        }).catch(() => {});
      }
    } else if (isGroup && access.groupUuid && !publishedToFeed) {
      const membersRes = await queryNeon(
        `SELECT m.user_id
         FROM togoun_group_members m
         LEFT JOIN atinsa_user_prefs p ON p.user_id = m.user_id AND p.target_key = $2 AND p.is_muted = TRUE
         WHERE m.group_id = $1::uuid AND m.user_id <> $3 AND p.user_id IS NULL
         LIMIT 80`,
        [access.groupUuid, convId, uid]
      ).catch(() => ({ rows: [] as any[] }));
      await Promise.all(
        (membersRes.rows || []).map((mr: any) =>
          dispatchSiteNotification({
            targetUserId: String(mr.user_id),
            excludeUserId: uid,
            type: "group_message",
            title: `💬 ${senderNom} dans un groupe`,
            body: notifBody,
            targetTab: "togoun",
            url: "/?tab=togoun",
          }).catch(() => {})
        )
      );
    } else if (publishedToFeed) {
      await dispatchSiteNotification({
        targetUserId: "all",
        excludeUserId: uid,
        type: "group_message",
        title: `💬 ${senderNom} dans un groupe public`,
        body: notifBody,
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
