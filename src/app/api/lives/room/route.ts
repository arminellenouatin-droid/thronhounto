import { NextResponse } from "next/server";
import { isDatabaseConfigured, queryNeon, withTransaction } from "@/lib/db";
import { getServerSession, isValidUuid, verifySameOrigin } from "@/lib/auth";
import { checkRateLimit, getClientIp } from "@/lib/rateLimit";
import { resolveUserPhoto } from "@/lib/avatar";

export const dynamic = "force-dynamic";

let roomTablesEnsured = false;

async function ensureLiveRoomTables() {
  if (!isDatabaseConfigured || roomTablesEnsured) return;
  try {
    await queryNeon(`
      CREATE TABLE IF NOT EXISTS live_guest_requests (
        id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
        live_id UUID NOT NULL,
        channel_name VARCHAR(120) NOT NULL,
        user_id VARCHAR(100) NOT NULL,
        user_nom VARCHAR(180) NOT NULL,
        user_grade VARCHAR(100) DEFAULT 'Membre',
        user_photo TEXT,
        followers_count INTEGER DEFAULT 0,
        status VARCHAR(24) NOT NULL DEFAULT 'pending',
        media_mode VARCHAR(16) DEFAULT 'video',
        agora_uid VARCHAR(64),
        host_muted_audio BOOLEAN DEFAULT FALSE,
        host_muted_video BOOLEAN DEFAULT FALSE,
        created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
        updated_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
        UNIQUE(live_id, user_id)
      );
    `);

    await queryNeon(`
      CREATE TABLE IF NOT EXISTS live_events (
        id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
        live_id UUID NOT NULL,
        event_type VARCHAR(30) NOT NULL DEFAULT 'comment',
        user_id VARCHAR(100),
        user_nom VARCHAR(180) NOT NULL,
        user_grade VARCHAR(100) DEFAULT 'Membre',
        user_photo TEXT,
        content TEXT NOT NULL,
        gift_icon VARCHAR(24),
        gift_name VARCHAR(120),
        gift_amount_fcfa INTEGER DEFAULT 0,
        is_deleted BOOLEAN DEFAULT FALSE,
        created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
      );
    `);

    await queryNeon(`
      CREATE TABLE IF NOT EXISTS live_presence (
        live_id UUID NOT NULL,
        viewer_key VARCHAR(120) NOT NULL,
        user_id VARCHAR(100),
        user_nom VARCHAR(180),
        last_seen TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
        PRIMARY KEY (live_id, viewer_key)
      );
    `);

    await queryNeon(`
      CREATE TABLE IF NOT EXISTS live_moderators (
        live_id UUID NOT NULL,
        user_id VARCHAR(100) NOT NULL,
        user_nom VARCHAR(180) NOT NULL,
        can_manage_comments BOOLEAN DEFAULT TRUE,
        can_manage_guests BOOLEAN DEFAULT TRUE,
        created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
        PRIMARY KEY (live_id, user_id)
      );
    `);

    await queryNeon(`
      CREATE TABLE IF NOT EXISTS live_bans (
        live_id UUID NOT NULL,
        user_id VARCHAR(100) NOT NULL,
        user_nom VARCHAR(180),
        ban_type VARCHAR(20) NOT NULL DEFAULT 'mute',
        reason VARCHAR(200),
        created_by VARCHAR(100),
        created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
        PRIMARY KEY (live_id, user_id, ban_type)
      );
    `);

    await queryNeon(`
      CREATE TABLE IF NOT EXISTS live_reports (
        id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
        live_id UUID NOT NULL,
        reporter_id VARCHAR(100),
        reason VARCHAR(200) NOT NULL,
        created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
      );
    `);

    await queryNeon(`CREATE INDEX IF NOT EXISTS idx_live_guests_live ON live_guest_requests(live_id, status)`).catch(() => {});
    await queryNeon(`CREATE INDEX IF NOT EXISTS idx_live_events_live ON live_events(live_id, created_at DESC)`).catch(() => {});
    await queryNeon(`CREATE INDEX IF NOT EXISTS idx_live_presence_live ON live_presence(live_id, last_seen)`).catch(() => {});
    roomTablesEnsured = true;
  } catch (err: any) {
    console.error("Notice ensureLiveRoomTables:", err?.message || err);
  }
}

const BANNED_SPAM_PATTERNS = [
  /https?:\/\/\S+/i,
  /www\.\S+/i,
  /\b(arnaque|scam|porn|viagra|casino)\b/i,
];

async function resolveLiveRow(liveId?: string | null, channelName?: string | null) {
  if (liveId && isValidUuid(liveId)) {
    const res = await queryNeon(`SELECT * FROM active_lives WHERE id = $1::uuid LIMIT 1`, [liveId]);
    return res.rows?.[0] || null;
  }
  if (channelName) {
    const res = await queryNeon(
      `SELECT * FROM active_lives WHERE channel_name = $1 ORDER BY started_at DESC LIMIT 1`,
      [channelName]
    );
    return res.rows?.[0] || null;
  }
  return null;
}

async function getModeratorRights(liveId: string, userId: string, hostId: string) {
  if (userId === hostId) {
    return { isHost: true, isModerator: false, canComments: true, canGuests: true };
  }
  const modRes = await queryNeon(
    `SELECT can_manage_comments, can_manage_guests FROM live_moderators WHERE live_id = $1::uuid AND user_id = $2 LIMIT 1`,
    [liveId, userId]
  ).catch(() => ({ rows: [] as any[] }));
  const row = modRes.rows?.[0];
  if (!row) return { isHost: false, isModerator: false, canComments: false, canGuests: false };
  return {
    isHost: false,
    isModerator: true,
    canComments: Boolean(row.can_manage_comments),
    canGuests: Boolean(row.can_manage_guests),
  };
}

export async function GET(request: Request) {
  try {
    if (!isDatabaseConfigured) {
      return NextResponse.json({ success: false, error: "Base indisponible." }, { status: 503 });
    }
    await ensureLiveRoomTables();

    const { searchParams } = new URL(request.url);
    const liveIdParam = searchParams.get("liveId");
    const channelParam = searchParams.get("channel");
    const viewerKeyParam = (searchParams.get("viewerKey") || "").replace(/[^a-zA-Z0-9_-]/g, "").slice(0, 80);

    const liveRow = await resolveLiveRow(liveIdParam, channelParam);
    if (!liveRow) {
      return NextResponse.json({ success: false, error: "Salle Live introuvable." }, { status: 404 });
    }

    const liveId = String(liveRow.id);
    const session = await getServerSession().catch(() => null);
    const viewerKey = session?.id ? `u_${session.id}` : viewerKeyParam || `anon_${getClientIp(request)}`;

    // 1. Heartbeat de présence + expiration automatique des demandes en attente (> 2 min)
    await Promise.all([
      queryNeon(
        `INSERT INTO live_presence (live_id, viewer_key, user_id, user_nom, last_seen)
         VALUES ($1::uuid, $2, $3, $4, NOW())
         ON CONFLICT (live_id, viewer_key)
         DO UPDATE SET last_seen = NOW(), user_nom = COALESCE(EXCLUDED.user_nom, live_presence.user_nom)`,
        [
          liveId,
          viewerKey,
          session?.id ? String(session.id) : null,
          session ? `${session.prenom} ${session.nom}`.trim() : null,
        ]
      ).catch(() => {}),
      queryNeon(
        `UPDATE live_guest_requests
         SET status = 'expired', updated_at = NOW()
         WHERE live_id = $1::uuid AND status = 'pending' AND updated_at < NOW() - INTERVAL '120 seconds'`,
        [liveId]
      ).catch(() => {}),
    ]);

    // 2. Lecture de l'état complet de la salle (+ produits Live Shopping Thronhi si activé)
    const rawShopIds: string[] = Array.isArray(liveRow.shopping_product_ids)
      ? liveRow.shopping_product_ids.map((x: any) => String(x))
      : [];
    const isLiveShopping = Boolean(liveRow.is_live_shopping) || rawShopIds.length > 0;

    const [presenceRes, guestsRes, eventsRes, modsRes, donorsRes, bansRes, shopProductsRes] = await Promise.all([
      queryNeon(
        `SELECT COUNT(*)::int AS cnt FROM live_presence WHERE live_id = $1::uuid AND last_seen >= NOW() - INTERVAL '25 seconds'`,
        [liveId]
      ).catch(() => ({ rows: [{ cnt: 1 }] })),
      queryNeon(
        `SELECT * FROM live_guest_requests
         WHERE live_id = $1::uuid AND status IN ('pending', 'accepted', 'on_stage', 'rejected')
         ORDER BY created_at ASC`,
        [liveId]
      ).catch(() => ({ rows: [] as any[] })),
      queryNeon(
        `SELECT * FROM live_events
         WHERE live_id = $1::uuid AND is_deleted = FALSE
         ORDER BY created_at DESC
         LIMIT 60`,
        [liveId]
      ).catch(() => ({ rows: [] as any[] })),
      queryNeon(
        `SELECT user_id, user_nom, can_manage_comments, can_manage_guests FROM live_moderators WHERE live_id = $1::uuid`,
        [liveId]
      ).catch(() => ({ rows: [] as any[] })),
      queryNeon(
        `SELECT user_id, user_nom, MAX(user_photo) AS user_photo, SUM(gift_amount_fcfa)::int AS total_fcfa
         FROM live_events
         WHERE live_id = $1::uuid AND event_type = 'gift' AND gift_amount_fcfa > 0
         GROUP BY user_id, user_nom
         ORDER BY total_fcfa DESC
         LIMIT 5`,
        [liveId]
      ).catch(() => ({ rows: [] as any[] })),
      session?.id
        ? queryNeon(
            `SELECT ban_type FROM live_bans WHERE live_id = $1::uuid AND user_id = $2`,
            [liveId, String(session.id)]
          ).catch(() => ({ rows: [] as any[] }))
        : Promise.resolve({ rows: [] as any[] }),
      isLiveShopping
        ? rawShopIds.length > 0
          ? queryNeon(
              `SELECT id::text AS id, titre, categorie, type, prix_fcfa, stock, image_url, description, nb_vendus
               FROM thronhi_products
               WHERE status = 'active' AND id::text = ANY($1::text[])
               ORDER BY created_at DESC LIMIT 30`,
              [rawShopIds]
            ).catch(() => ({ rows: [] as any[] }))
          : queryNeon(
              `SELECT id::text AS id, titre, categorie, type, prix_fcfa, stock, image_url, description, nb_vendus
               FROM thronhi_products
               WHERE status = 'active' AND (seller_id = $1 OR revenue_wallet_owner_id = $1)
               ORDER BY created_at DESC LIMIT 30`,
              [String(liveRow.host_id)]
            ).catch(() => ({ rows: [] as any[] }))
        : Promise.resolve({ rows: [] as any[] }),
    ]);

    const activeViewers = Math.max(1, Number(presenceRes.rows?.[0]?.cnt || 1));
    const peakViewers = Math.max(activeViewers, Number(liveRow.peak_viewers || 1));

    // Mettre à jour viewers_count & peak_viewers sans bloquer
    if (activeViewers !== Number(liveRow.viewers_count || 1) || peakViewers !== Number(liveRow.peak_viewers || 1)) {
      queryNeon(
        `UPDATE active_lives SET viewers_count = $1, peak_viewers = GREATEST(COALESCE(peak_viewers, 1), $2) WHERE id = $3::uuid`,
        [activeViewers, peakViewers, liveId]
      ).catch(() => {});
    }

    const guests = (guestsRes.rows || []).map((g: any) => ({
      id: String(g.id),
      userId: String(g.user_id),
      userNom: g.user_nom,
      userGrade: g.user_grade || "Membre",
      userPhoto: resolveUserPhoto(g.user_photo, "homme"),
      followersCount: Number(g.followers_count || 0),
      status: g.status as "pending" | "accepted" | "on_stage" | "rejected",
      mediaMode: g.media_mode === "audio" ? "audio" : "video",
      agoraUid: g.agora_uid || null,
      hostMutedAudio: Boolean(g.host_muted_audio),
      hostMutedVideo: Boolean(g.host_muted_video),
      createdAt: g.created_at,
    }));

    const myGuestRequest = session?.id
      ? guests.find((g: any) => g.userId === String(session.id)) || null
      : null;

    const events = (eventsRes.rows || [])
      .reverse()
      .map((ev: any) => ({
        id: String(ev.id),
        eventType: ev.event_type as
          | "comment"
          | "join"
          | "guest_request"
          | "guest_accepted"
          | "guest_rejected"
          | "gift"
          | "mod_action",
        userId: ev.user_id ? String(ev.user_id) : null,
        userNom: ev.user_nom,
        userGrade: ev.user_grade || "Membre",
        userPhoto: resolveUserPhoto(ev.user_photo, "homme"),
        content: ev.content,
        giftIcon: ev.gift_icon || null,
        giftName: ev.gift_name || null,
        giftAmountFCFA: Number(ev.gift_amount_fcfa || 0),
        createdAt: ev.created_at,
      }));

    const pinnedEvent = liveRow.pinned_event_id
      ? events.find((e: any) => e.id === String(liveRow.pinned_event_id)) || null
      : null;

    const banTypes = new Set((bansRes.rows || []).map((b: any) => String(b.ban_type)));
    const myMod = session?.id
      ? (modsRes.rows || []).find((m: any) => String(m.user_id) === String(session.id))
      : null;

    const shoppingProducts = (shopProductsRes.rows || []).map((p: any) => ({
      id: String(p.id),
      titre: p.titre,
      categorie: p.categorie || "Thronhi",
      type: p.type || "physique",
      prixFCFA: Number(p.prix_fcfa || 0),
      stock: Number(p.stock ?? 0),
      nbVendus: Number(p.nb_vendus || 0),
      imageUrl: p.image_url || "https://images.unsplash.com/photo-1584308666744-24d5c474f2ae?w=400&auto=format&fit=crop&q=80",
      description: p.description || "",
    }));

    return NextResponse.json(
      {
        success: true,
        room: {
          id: liveId,
          hostId: String(liveRow.host_id),
          hostNom: liveRow.host_nom,
          hostGrade: liveRow.host_grade || "Dignitaire",
          title: liveRow.title,
          category: liveRow.category,
          channelName: liveRow.channel_name,
          status: liveRow.status,
          visibility: liveRow.visibility || "public",
          allowComments: liveRow.allow_comments !== false,
          allowGifts: liveRow.allow_gifts !== false,
          guestPolicy: liveRow.guest_policy || "all",
          audioOnly: Boolean(liveRow.audio_only),
          maxGuests: Number(liveRow.max_guests || 8),
          hideJoinEvents: Boolean(liveRow.hide_join_events),
          viewersCount: activeViewers,
          peakViewers,
          tapsCount: Number(liveRow.taps_count || 0),
          giftsTotalFCFA: Number(liveRow.gifts_total_fcfa || 0),
          isLiveShopping,
          pinnedProductId: liveRow.pinned_product_id ? String(liveRow.pinned_product_id) : null,
          shoppingSalesCount: Number(liveRow.shopping_sales_count || 0),
          shoppingRevenueFCFA: Number(liveRow.shopping_revenue_fcfa || 0),
          startedAt: liveRow.started_at,
          pinnedEvent,
        },
        shoppingProducts,
        guests,
        myGuestRequest,
        events,
        moderators: (modsRes.rows || []).map((m: any) => ({
          userId: String(m.user_id),
          userNom: m.user_nom,
          canManageComments: Boolean(m.can_manage_comments),
          canManageGuests: Boolean(m.can_manage_guests),
        })),
        topDonors: (donorsRes.rows || []).map((d: any) => ({
          userId: String(d.user_id || ""),
          userNom: d.user_nom,
          userPhoto: resolveUserPhoto(d.user_photo, "homme"),
          totalFCFA: Number(d.total_fcfa || 0),
        })),
        myStatus: {
          isHost: Boolean(session?.id && String(session.id) === String(liveRow.host_id)),
          isModerator: Boolean(myMod),
          canManageComments: Boolean(myMod?.can_manage_comments),
          canManageGuests: Boolean(myMod?.can_manage_guests),
          isBanned: banTypes.has("block"),
          isMuted: banTypes.has("mute"),
        },
      },
      { headers: { "Cache-Control": "no-store, max-age=0" } }
    );
  } catch (error: any) {
    console.error("Erreur GET /api/lives/room:", error?.message || error);
    return NextResponse.json({ success: false, error: "Erreur lecture salle Live." }, { status: 500 });
  }
}

export async function POST(request: Request) {
  try {
    if (!verifySameOrigin(request)) {
      return NextResponse.json({ success: false, error: "Origine non autorisée." }, { status: 403 });
    }
    const ip = getClientIp(request);
    const rate = checkRateLimit(ip, "lives_room_post", 60, 60 * 1000);
    if (!rate.allowed) {
      return NextResponse.json({ success: false, error: "Trop d'actions rapides. Patientez un instant." }, { status: 429 });
    }
    if (!isDatabaseConfigured) {
      return NextResponse.json({ success: false, error: "Base de données indisponible." }, { status: 503 });
    }

    await ensureLiveRoomTables();
    const session = await getServerSession().catch(() => null);
    const body = await request.json();
    const action = String(body.action || "");
    const liveRow = await resolveLiveRow(body.liveId, body.channelName);
    if (!liveRow) {
      return NextResponse.json({ success: false, error: "Salle Live introuvable." }, { status: 404 });
    }

    const liveId = String(liveRow.id);
    const hostId = String(liveRow.host_id);
    const channelName = String(liveRow.channel_name);

    // 1. ENTRÉE DANS LA SALLE (événement système "join" dans le fil)
    if (action === "join") {
      if (session) {
        const senderName = `${session.prenom} ${session.nom}`.trim();
        const existingJoin = await queryNeon(
          `SELECT id FROM live_events WHERE live_id = $1::uuid AND event_type = 'join' AND user_id = $2 LIMIT 1`,
          [liveId, String(session.id)]
        );
        if (existingJoin.rows.length === 0 && !liveRow.hide_join_events) {
          await queryNeon(
            `INSERT INTO live_events (live_id, event_type, user_id, user_nom, user_grade, user_photo, content)
             VALUES ($1::uuid, 'join', $2, $3, $4, $5, $6)`,
            [
              liveId,
              String(session.id),
              senderName,
              session.grade || "Membre",
              session.photoUrl || null,
              "a rejoint le LIVE",
            ]
          ).catch(() => {});
        }
      }
      return NextResponse.json({ success: true });
    }

    // 2. SORTIE DE LA SALLE
    if (action === "leave") {
      const viewerKey = session?.id ? `u_${session.id}` : String(body.viewerKey || "");
      if (viewerKey) {
        await queryNeon(`DELETE FROM live_presence WHERE live_id = $1::uuid AND viewer_key = $2`, [
          liveId,
          viewerKey,
        ]).catch(() => {});
      }
      if (session?.id) {
        await queryNeon(
          `UPDATE live_guest_requests SET status = 'removed', updated_at = NOW()
           WHERE live_id = $1::uuid AND user_id = $2 AND status IN ('pending', 'accepted', 'on_stage')`,
          [liveId, String(session.id)]
        ).catch(() => {});
      }
      return NextResponse.json({ success: true });
    }

    // Toutes les actions suivantes exigent une session authentifiée
    if (!session) {
      return NextResponse.json({ success: false, error: "Connexion requise." }, { status: 401 });
    }

    const userId = String(session.id);
    const senderName = `${session.prenom} ${session.nom}`.trim();
    const senderGrade = session.grade || "Membre";
    const senderPhoto = session.photoUrl || null;

    // Vérifier si l'utilisateur est bloqué de ce live
    const banCheck = await queryNeon(
      `SELECT ban_type FROM live_bans WHERE live_id = $1::uuid AND user_id = $2`,
      [liveId, userId]
    ).catch(() => ({ rows: [] as any[] }));
    const userBans = new Set((banCheck.rows || []).map((b: any) => String(b.ban_type)));
    if (userBans.has("block") && userId !== hostId) {
      return NextResponse.json({ success: false, error: "Vous avez été retiré de ce LIVE." }, { status: 403 });
    }

    // 3. DEMANDE DE MONTÉE PAR UN SPECTATEUR
    if (action === "request_stage") {
      if (liveRow.guest_policy === "off") {
        return NextResponse.json(
          { success: false, error: "Le créateur a désactivé les demandes de montée." },
          { status: 403 }
        );
      }
      const reqRate = checkRateLimit(userId, `live_req_${liveId}`, 5, 10 * 60 * 1000);
      if (!reqRate.allowed) {
        return NextResponse.json(
          { success: false, error: "Trop de demandes de montée. Patientez quelques minutes." },
          { status: 429 }
        );
      }

      await queryNeon(
        `INSERT INTO live_guest_requests
          (live_id, channel_name, user_id, user_nom, user_grade, user_photo, status, updated_at)
         VALUES ($1::uuid, $2, $3, $4, $5, $6, 'pending', NOW())
         ON CONFLICT (live_id, user_id)
         DO UPDATE SET status = 'pending', host_muted_audio = FALSE, host_muted_video = FALSE, updated_at = NOW()`,
        [liveId, channelName, userId, senderName, senderGrade, senderPhoto]
      );

      await queryNeon(
        `INSERT INTO live_events (live_id, event_type, user_id, user_nom, user_grade, user_photo, content)
         VALUES ($1::uuid, 'guest_request', $2, $3, $4, $5, $6)`,
        [liveId, userId, senderName, senderGrade, senderPhoto, "demande à monter en co-live"]
      ).catch(() => {});

      return NextResponse.json({
        success: true,
        status: "pending",
        message: "Demande envoyée au créateur du LIVE.",
      });
    }

    // 4. ANNULER SA DEMANDE OU DESCENDRE DE SCÈNE (PAR L'INVITÉ)
    if (action === "cancel_stage" || action === "leave_stage") {
      await queryNeon(
        `UPDATE live_guest_requests SET status = 'removed', updated_at = NOW()
         WHERE live_id = $1::uuid AND user_id = $2`,
        [liveId, userId]
      );
      return NextResponse.json({ success: true });
    }

    // 5. CONFIRMER LA MONTÉE SUR SCÈNE (APRÈS TEST CAMÉRA/MICRO PAR L'INVITÉ ACCEPTÉ)
    if (action === "confirm_join_stage") {
      const mediaMode = body.mediaMode === "audio" ? "audio" : "video";
      const agoraUid = String(body.agoraUid || "").slice(0, 64) || null;
      const upd = await queryNeon(
        `UPDATE live_guest_requests
         SET status = 'on_stage', media_mode = $1, agora_uid = $2, updated_at = NOW()
         WHERE live_id = $3::uuid AND user_id = $4 AND status IN ('accepted', 'on_stage')
         RETURNING id`,
        [mediaMode, agoraUid, liveId, userId]
      );
      if (upd.rows.length === 0) {
        return NextResponse.json(
          { success: false, error: "Votre demande doit d'abord être acceptée par le créateur." },
          { status: 403 }
        );
      }
      return NextResponse.json({ success: true, status: "on_stage" });
    }

    // 6. ACTIONS CRÉATEUR / MODÉRATEUR SUR LES INVITÉS
    if (
      ["accept_guest", "reject_guest", "remove_guest", "mute_guest_audio", "mute_guest_video"].includes(action)
    ) {
      const rights = await getModeratorRights(liveId, userId, hostId);
      if (!rights.canGuests) {
        return NextResponse.json({ success: false, error: "Action réservée au créateur ou modérateur." }, { status: 403 });
      }
      const targetUserId = String(body.targetUserId || "");
      if (!targetUserId) {
        return NextResponse.json({ success: false, error: "Invité introuvable." }, { status: 400 });
      }

      const gRes = await queryNeon(
        `SELECT user_nom, host_muted_audio, host_muted_video FROM live_guest_requests WHERE live_id = $1::uuid AND user_id = $2 LIMIT 1`,
        [liveId, targetUserId]
      );
      const targetRow = gRes.rows?.[0];
      if (!targetRow) {
        return NextResponse.json({ success: false, error: "Demande d'invité introuvable." }, { status: 404 });
      }

      if (action === "accept_guest") {
        // Vérifier limite max_guests
        const countRes = await queryNeon(
          `SELECT COUNT(*)::int AS cnt FROM live_guest_requests WHERE live_id = $1::uuid AND status IN ('accepted', 'on_stage')`,
          [liveId]
        );
        const maxGuests = Number(liveRow.max_guests || 8);
        if (Number(countRes.rows?.[0]?.cnt || 0) >= maxGuests) {
          return NextResponse.json(
            { success: false, error: `Limite atteinte (${maxGuests} invités maximum sur scène).` },
            { status: 400 }
          );
        }
        await queryNeon(
          `UPDATE live_guest_requests SET status = 'accepted', updated_at = NOW() WHERE live_id = $1::uuid AND user_id = $2`,
          [liveId, targetUserId]
        );
        await queryNeon(
          `INSERT INTO live_events (live_id, event_type, user_id, user_nom, content)
           VALUES ($1::uuid, 'guest_accepted', $2, $3, $4)`,
          [liveId, targetUserId, targetRow.user_nom, "a été accepté pour monter sur scène"]
        ).catch(() => {});
      } else if (action === "reject_guest") {
        await queryNeon(
          `UPDATE live_guest_requests SET status = 'rejected', updated_at = NOW() WHERE live_id = $1::uuid AND user_id = $2`,
          [liveId, targetUserId]
        );
        await queryNeon(
          `INSERT INTO live_events (live_id, event_type, user_id, user_nom, content)
           VALUES ($1::uuid, 'guest_rejected', $2, $3, $4)`,
          [liveId, targetUserId, targetRow.user_nom, "n'a pas pu monter cette fois"]
        ).catch(() => {});
      } else if (action === "remove_guest") {
        await queryNeon(
          `UPDATE live_guest_requests SET status = 'removed', updated_at = NOW() WHERE live_id = $1::uuid AND user_id = $2`,
          [liveId, targetUserId]
        );
      } else if (action === "mute_guest_audio") {
        const nextMuted = !Boolean(targetRow.host_muted_audio);
        await queryNeon(
          `UPDATE live_guest_requests SET host_muted_audio = $1, updated_at = NOW() WHERE live_id = $2::uuid AND user_id = $3`,
          [nextMuted, liveId, targetUserId]
        );
      } else if (action === "mute_guest_video") {
        const nextMuted = !Boolean(targetRow.host_muted_video);
        await queryNeon(
          `UPDATE live_guest_requests SET host_muted_video = $1, updated_at = NOW() WHERE live_id = $2::uuid AND user_id = $3`,
          [nextMuted, liveId, targetUserId]
        );
      }

      if (rights.isModerator) {
        await queryNeon(
          `INSERT INTO live_events (live_id, event_type, user_id, user_nom, content)
           VALUES ($1::uuid, 'mod_action', $2, $3, $4)`,
          [liveId, userId, senderName, `Modération invités (${action}) sur ${targetRow.user_nom}`]
        ).catch(() => {});
      }

      return NextResponse.json({ success: true });
    }

    // 7. COMMENTAIRE EN TEMPS RÉEL (AVEC ANTI-SPAM & VÉRIFICATION MUTE)
    if (action === "comment") {
      if (liveRow.allow_comments === false && userId !== hostId) {
        return NextResponse.json({ success: false, error: "Les commentaires sont désactivés." }, { status: 403 });
      }
      if (userBans.has("mute") && userId !== hostId) {
        return NextResponse.json({ success: false, error: "Vous êtes temporairement muet dans ce chat." }, { status: 403 });
      }
      const cRate = checkRateLimit(userId, `live_cm_${liveId}`, 15, 30 * 1000);
      if (!cRate.allowed) {
        return NextResponse.json({ success: false, error: "Doucement ! Anti-spam activé." }, { status: 429 });
      }
      const text = String(body.text || "").trim().slice(0, 300);
      if (!text) return NextResponse.json({ success: false, error: "Message vide." }, { status: 400 });
      if (userId !== hostId && BANNED_SPAM_PATTERNS.some((re) => re.test(text))) {
        return NextResponse.json(
          { success: false, error: "Les liens externes et messages non autorisés sont filtrés dans le LIVE." },
          { status: 400 }
        );
      }

      const ins = await queryNeon(
        `INSERT INTO live_events (live_id, event_type, user_id, user_nom, user_grade, user_photo, content)
         VALUES ($1::uuid, 'comment', $2, $3, $4, $5, $6)
         RETURNING id, created_at`,
        [liveId, userId, senderName, senderGrade, senderPhoto, text]
      );
      return NextResponse.json({ success: true, id: ins.rows?.[0]?.id });
    }

    // 8. ÉPINGLER OU SUPPRIMER UN COMMENTAIRE (HÔTE OU MODÉRATEUR)
    if (action === "pin_comment" || action === "delete_comment") {
      const rights = await getModeratorRights(liveId, userId, hostId);
      if (!rights.canComments) {
        return NextResponse.json({ success: false, error: "Accès refusé." }, { status: 403 });
      }
      const eventId = String(body.eventId || "");
      if (action === "pin_comment") {
        await queryNeon(
          `UPDATE active_lives SET pinned_event_id = $1 WHERE id = $2::uuid`,
          [isValidUuid(eventId) ? eventId : null, liveId]
        );
      } else if (isValidUuid(eventId)) {
        await queryNeon(`UPDATE live_events SET is_deleted = TRUE WHERE id = $1::uuid AND live_id = $2::uuid`, [
          eventId,
          liveId,
        ]);
        if (rights.isModerator) {
          await queryNeon(
            `INSERT INTO live_events (live_id, event_type, user_id, user_nom, content)
             VALUES ($1::uuid, 'mod_action', $2, $3, 'a supprimé un commentaire')`,
            [liveId, userId, senderName]
          ).catch(() => {});
        }
      }
      return NextResponse.json({ success: true });
    }

    // 9. ENVOI DE CADEAU ATOMIQUE (DÉBIT DONATEUR + CRÉDIT CRÉATEUR + ÉVÉNEMENT DIFFUSÉ)
    if (action === "send_gift") {
      if (liveRow.allow_gifts === false) {
        return NextResponse.json({ success: false, error: "Les cadeaux sont désactivés pour ce LIVE." }, { status: 403 });
      }
      const giftName = String(body.giftName || "Cadeau").trim().slice(0, 80);
      const giftIcon = String(body.giftIcon || "🎁").trim().slice(0, 16);
      const amount = Math.round(Number(body.amountFCFA || 0));
      if (!Number.isInteger(amount) || amount < 100 || amount > 5_000_000) {
        return NextResponse.json({ success: false, error: "Montant de cadeau invalide." }, { status: 400 });
      }
      if (!isValidUuid(userId)) {
        return NextResponse.json({ success: false, error: "Session utilisateur invalide." }, { status: 400 });
      }

      const ref = `LIVEGIFT-${liveId.slice(0, 8)}-${userId.slice(0, 6)}-${Date.now()}`;
      const txRes = await withTransaction(async (txQuery) => {
        const senderRow = (
          await txQuery(`SELECT wallet_solde_fcfa FROM utilisateurs WHERE id = $1::uuid FOR UPDATE`, [userId])
        ).rows[0];
        const senderBefore = Number(senderRow?.wallet_solde_fcfa || 0);
        if (senderBefore < amount) throw new Error("INSUFFICIENT_BALANCE");

        const senderAfter = senderBefore - amount;
        await txQuery(`UPDATE utilisateurs SET wallet_solde_fcfa = $1 WHERE id = $2::uuid`, [
          senderAfter,
          userId,
        ]);
        await txQuery(
          `INSERT INTO wallet_transactions (user_id, type, montant_fcfa, solde_avant_fcfa, solde_apres_fcfa, reference, description)
           VALUES ($1::uuid, 'don_live', $2, $3, $4, $5, $6)`,
          [userId, -amount, senderBefore, senderAfter, ref, `Cadeau LIVE (${giftName}) à ${liveRow.host_nom}`]
        ).catch(() => {});

        // Créditer le créateur (si différent de l'expéditeur et UUID valide)
        if (isValidUuid(hostId) && hostId !== userId) {
          const hostRow = (
            await txQuery(`SELECT wallet_solde_fcfa FROM utilisateurs WHERE id = $1::uuid FOR UPDATE`, [hostId])
          ).rows[0];
          if (hostRow) {
            const hostBefore = Number(hostRow.wallet_solde_fcfa || 0);
            const hostAfter = hostBefore + amount;
            await txQuery(`UPDATE utilisateurs SET wallet_solde_fcfa = $1 WHERE id = $2::uuid`, [
              hostAfter,
              hostId,
            ]);
            await txQuery(
              `INSERT INTO wallet_transactions (user_id, type, montant_fcfa, solde_avant_fcfa, solde_apres_fcfa, reference, description)
               VALUES ($1::uuid, 'recette_live', $2, $3, $4, $5, $6)`,
              [hostId, amount, hostBefore, hostAfter, `${ref}-HOST`, `Cadeau LIVE (${giftName}) reçu de ${senderName}`]
            ).catch(() => {});
          }
        }

        await txQuery(
          `UPDATE active_lives SET gifts_total_fcfa = COALESCE(gifts_total_fcfa, 0) + $1 WHERE id = $2::uuid`,
          [amount, liveId]
        );

        await txQuery(
          `INSERT INTO live_events (live_id, event_type, user_id, user_nom, user_grade, user_photo, content, gift_icon, gift_name, gift_amount_fcfa)
           VALUES ($1::uuid, 'gift', $2, $3, $4, $5, $6, $7, $8, $9)`,
          [
            liveId,
            userId,
            senderName,
            senderGrade,
            senderPhoto,
            `a offert ${giftIcon} ${giftName} (${amount.toLocaleString("fr-FR")} F)`,
            giftIcon,
            giftName,
            amount,
          ]
        );

        return { senderAfter };
      });

      return NextResponse.json({
        success: true,
        soldeApresFCFA: txRes.senderAfter,
      });
    }

    // 10. MODÉRATION : AJOUTER/RETIRER MODÉRATEUR, MUTE/BLOQUER UTILISATEUR
    if (action === "add_moderator" || action === "remove_moderator") {
      if (userId !== hostId) {
        return NextResponse.json({ success: false, error: "Seul le créateur peut gérer les modérateurs." }, { status: 403 });
      }
      const targetUserId = String(body.targetUserId || "");
      const targetUserNom = String(body.targetUserNom || "Modérateur").slice(0, 150);
      if (!targetUserId || targetUserId === hostId) {
        return NextResponse.json({ success: false, error: "Utilisateur invalide." }, { status: 400 });
      }
      if (action === "add_moderator") {
        await queryNeon(
          `INSERT INTO live_moderators (live_id, user_id, user_nom, can_manage_comments, can_manage_guests)
           VALUES ($1::uuid, $2, $3, TRUE, TRUE)
           ON CONFLICT (live_id, user_id) DO UPDATE SET can_manage_comments = TRUE, can_manage_guests = TRUE`,
          [liveId, targetUserId, targetUserNom]
        );
      } else {
        await queryNeon(`DELETE FROM live_moderators WHERE live_id = $1::uuid AND user_id = $2`, [
          liveId,
          targetUserId,
        ]);
      }
      return NextResponse.json({ success: true });
    }

    if (action === "mute_user" || action === "ban_user") {
      const rights = await getModeratorRights(liveId, userId, hostId);
      if (!rights.canComments) {
        return NextResponse.json({ success: false, error: "Accès refusé." }, { status: 403 });
      }
      const targetUserId = String(body.targetUserId || "");
      const targetUserNom = String(body.targetUserNom || "Utilisateur").slice(0, 150);
      if (!targetUserId || targetUserId === hostId) {
        return NextResponse.json({ success: false, error: "Impossible sur le créateur." }, { status: 400 });
      }
      const banType = action === "ban_user" ? "block" : "mute";
      await queryNeon(
        `INSERT INTO live_bans (live_id, user_id, user_nom, ban_type, created_by)
         VALUES ($1::uuid, $2, $3, $4, $5)
         ON CONFLICT (live_id, user_id, ban_type) DO NOTHING`,
        [liveId, targetUserId, targetUserNom, banType, userId]
      );
      if (banType === "block") {
        await queryNeon(
          `UPDATE live_guest_requests SET status = 'removed', updated_at = NOW() WHERE live_id = $1::uuid AND user_id = $2`,
          [liveId, targetUserId]
        ).catch(() => {});
      }
      await queryNeon(
        `INSERT INTO live_events (live_id, event_type, user_id, user_nom, content)
         VALUES ($1::uuid, 'mod_action', $2, $3, $4)`,
        [
          liveId,
          userId,
          senderName,
          banType === "block"
            ? `a retiré ${targetUserNom} du LIVE`
            : `a rendu muet ${targetUserNom} dans le chat`,
        ]
      ).catch(() => {});
      return NextResponse.json({ success: true });
    }

    // 11. SIGNALEMENT DU LIVE
    if (action === "report_live") {
      const reason = String(body.reason || "Contenu inapproprié").trim().slice(0, 180);
      await queryNeon(
        `INSERT INTO live_reports (live_id, reporter_id, reason) VALUES ($1::uuid, $2, $3)`,
        [liveId, userId, reason]
      );
      return NextResponse.json({ success: true, message: "Signalement transmis à l'équipe de modération." });
    }

    // 12. PARAMÈTRES LIVE EN COURS (HÔTE UNIQUEMENT)
    if (action === "update_settings") {
      if (userId !== hostId) {
        return NextResponse.json({ success: false, error: "Réservé au créateur." }, { status: 403 });
      }
      const allowComments = body.allowComments !== undefined ? Boolean(body.allowComments) : undefined;
      const allowGifts = body.allowGifts !== undefined ? Boolean(body.allowGifts) : undefined;
      const hideJoinEvents = body.hideJoinEvents !== undefined ? Boolean(body.hideJoinEvents) : undefined;
      const guestPolicy = ["all", "followers", "off"].includes(String(body.guestPolicy || ""))
        ? String(body.guestPolicy)
        : undefined;
      const maxGuests =
        body.maxGuests !== undefined ? Math.max(1, Math.min(8, Math.round(Number(body.maxGuests)))) : undefined;

      await queryNeon(
        `UPDATE active_lives
         SET allow_comments = COALESCE($1, allow_comments),
             allow_gifts = COALESCE($2, allow_gifts),
             hide_join_events = COALESCE($3, hide_join_events),
             guest_policy = COALESCE($4, guest_policy),
             max_guests = COALESCE($5, max_guests)
         WHERE id = $6::uuid`,
        [
          allowComments ?? null,
          allowGifts ?? null,
          hideJoinEvents ?? null,
          guestPolicy ?? null,
          maxGuests ?? null,
          liveId,
        ]
      );
      return NextResponse.json({ success: true });
    }

    // 13. LIVE SHOPPING : CONFIGURER / ÉPINGLER PRODUITS THRONHI (CRÉATEUR TEMPLE / LIGNÉE)
    if (action === "set_shopping_products" || action === "pin_product") {
      if (userId !== hostId) {
        return NextResponse.json({ success: false, error: "Réservé au créateur du LIVE." }, { status: 403 });
      }
      if (action === "pin_product") {
        const productId = body.productId ? String(body.productId).trim().slice(0, 100) : null;
        await queryNeon(`UPDATE active_lives SET pinned_product_id = $1 WHERE id = $2::uuid`, [
          productId,
          liveId,
        ]);
        return NextResponse.json({ success: true });
      }
      const isEnabled = Boolean(body.isLiveShopping);
      const ids: string[] = Array.isArray(body.productIds)
        ? body.productIds.map((x: any) => String(x).trim().slice(0, 80)).filter(Boolean).slice(0, 30)
        : [];
      const nextPinned = isEnabled && ids.length > 0 ? String(body.pinnedProductId || ids[0]) : null;
      await queryNeon(
        `UPDATE active_lives
         SET is_live_shopping = $1,
             shopping_product_ids = $2::jsonb,
             pinned_product_id = $3
         WHERE id = $4::uuid`,
        [isEnabled, JSON.stringify(ids), nextPinned, liveId]
      );
      return NextResponse.json({ success: true });
    }

    // 14. LIVE SHOPPING : ACHAT DIRECT PAR WALLET DANS LE LIVE (TRANSACTION ATOMIQUE, PRIX & STOCK SERVEUR)
    if (action === "buy_product_wallet") {
      const productId = String(body.productId || "").trim();
      const quantity = Math.max(1, Math.min(20, Math.round(Number(body.quantity || 1))));
      if (!productId || !isValidUuid(userId)) {
        return NextResponse.json({ success: false, error: "Produit ou session invalide." }, { status: 400 });
      }

      const ref = `LIVESHOP-${liveId.slice(0, 8)}-${userId.slice(0, 6)}-${Date.now()}`;
      const buyRes = await withTransaction(async (txQuery) => {
        const pRow = (
          await txQuery(
            `SELECT id, titre, prix_fcfa, stock, seller_id, revenue_wallet_owner_id
             FROM thronhi_products
             WHERE id::text = $1 AND status = 'active'
             FOR UPDATE`,
            [productId]
          )
        ).rows[0];
        if (!pRow) throw new Error("PRODUCT_NOT_FOUND");
        const availableStock = Number(pRow.stock ?? 0);
        if (availableStock < quantity) throw new Error("OUT_OF_STOCK");

        // LE SERVEUR DÉCIDE DU PRIX TOTAL
        const unitPrice = Number(pRow.prix_fcfa || 0);
        const totalAmount = unitPrice * quantity;
        if (totalAmount <= 0) throw new Error("INVALID_PRICE");

        const buyerRow = (
          await txQuery(`SELECT wallet_solde_fcfa FROM utilisateurs WHERE id = $1::uuid FOR UPDATE`, [userId])
        ).rows[0];
        const buyerBefore = Number(buyerRow?.wallet_solde_fcfa || 0);
        if (buyerBefore < totalAmount) throw new Error("INSUFFICIENT_BALANCE");

        const buyerAfter = buyerBefore - totalAmount;
        await txQuery(`UPDATE utilisateurs SET wallet_solde_fcfa = $1 WHERE id = $2::uuid`, [
          buyerAfter,
          userId,
        ]);
        await txQuery(
          `INSERT INTO wallet_transactions (user_id, type, montant_fcfa, solde_avant_fcfa, solde_apres_fcfa, reference, description)
           VALUES ($1::uuid, 'achat_live_thronhi', $2, $3, $4, $5, $6)`,
          [userId, -totalAmount, buyerBefore, buyerAfter, ref, `Live Shopping : ${pRow.titre} ×${quantity}`]
        ).catch(() => {});

        // Décrémenter stock & incrémenter ventes atomiquement
        await txQuery(
          `UPDATE thronhi_products SET stock = GREATEST(0, stock - $1), nb_vendus = COALESCE(nb_vendus, 0) + $1 WHERE id = $2`,
          [quantity, pRow.id]
        );

        // Créditer le Wallet du vendeur (ou du responsable de la tête si délégué !)
        const payoutOwnerId = String(pRow.revenue_wallet_owner_id || pRow.seller_id || hostId);
        if (isValidUuid(payoutOwnerId) && payoutOwnerId !== userId) {
          const sellerRow = (
            await txQuery(
              `SELECT wallet_solde_fcfa, exempt_fees FROM utilisateurs WHERE id = $1::uuid FOR UPDATE`,
              [payoutOwnerId]
            )
          ).rows[0];
          if (sellerRow) {
            const exemptFees: string[] = Array.isArray(sellerRow.exempt_fees) ? sellerRow.exempt_fees : [];
            const commissionPct = exemptFees.includes("marketplace_commission") ? 0 : 8;
            const netSeller = Math.round(totalAmount * (1 - commissionPct / 100));
            const sellerBefore = Number(sellerRow.wallet_solde_fcfa || 0);
            const sellerAfter = sellerBefore + netSeller;
            await txQuery(`UPDATE utilisateurs SET wallet_solde_fcfa = $1 WHERE id = $2::uuid`, [
              sellerAfter,
              payoutOwnerId,
            ]);
            await txQuery(
              `INSERT INTO wallet_transactions (user_id, type, montant_fcfa, solde_avant_fcfa, solde_apres_fcfa, reference, description)
               VALUES ($1::uuid, 'vente_live_thronhi', $2, $3, $4, $5, $6)`,
              [
                payoutOwnerId,
                netSeller,
                sellerBefore,
                sellerAfter,
                `${ref}-SELLER`,
                `Vente Live Thronhi : ${pRow.titre} ×${quantity} (net après ${commissionPct}% comm.)`,
              ]
            ).catch(() => {});
          }
        }

        // Mettre à jour stats Live Shopping + diffuser événement d'achat dans le chat
        await txQuery(
          `UPDATE active_lives
           SET shopping_sales_count = COALESCE(shopping_sales_count, 0) + $1,
               shopping_revenue_fcfa = COALESCE(shopping_revenue_fcfa, 0) + $2
           WHERE id = $3::uuid`,
          [quantity, totalAmount, liveId]
        );

        await txQuery(
          `INSERT INTO live_events (live_id, event_type, user_id, user_nom, user_grade, user_photo, content, gift_amount_fcfa)
           VALUES ($1::uuid, 'purchase', $2, $3, $4, $5, $6, $7)`,
          [
            liveId,
            userId,
            senderName,
            senderGrade,
            senderPhoto,
            `vient de commander ${pRow.titre} ×${quantity}`,
            totalAmount,
          ]
        );

        return { buyerAfter, titre: pRow.titre, totalAmount, reference: ref };
      });

      return NextResponse.json({
        success: true,
        soldeApresFCFA: buyRes.buyerAfter,
        reference: buyRes.reference,
        message: `Commande confirmée : ${buyRes.titre} ×${quantity} (${buyRes.totalAmount.toLocaleString("fr-FR")} F CFA).`,
      });
    }

    return NextResponse.json({ success: false, error: "Action inconnue." }, { status: 400 });
  } catch (error: any) {
    if (error?.message === "INSUFFICIENT_BALANCE") {
      return NextResponse.json({ success: false, error: "Solde Wallet insuffisant. Utilisez Moneroo (Mobile Money / Carte)." }, { status: 402 });
    }
    if (error?.message === "OUT_OF_STOCK") {
      return NextResponse.json({ success: false, error: "Stock insuffisant pour cette quantité." }, { status: 409 });
    }
    if (error?.message === "PRODUCT_NOT_FOUND") {
      return NextResponse.json({ success: false, error: "Ce produit n'est plus disponible." }, { status: 404 });
    }
    console.error("Erreur POST /api/lives/room:", error?.message || error);
    return NextResponse.json({ success: false, error: "Impossible de traiter cette action LIVE." }, { status: 500 });
  }
}
