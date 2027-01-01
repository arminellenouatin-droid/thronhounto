import { NextResponse } from "next/server";
import { isDatabaseConfigured, queryNeon, withTransaction } from "@/lib/db";
import { checkRateLimit, getClientIp } from "@/lib/rateLimit";
import { ensureAuthColumns, getServerSession, isValidUuid, verifySameOrigin } from "@/lib/auth";
import { dispatchSiteNotification } from "@/lib/pushDispatcher";
import { checkPermissionAndWalletOwner } from "@/lib/delegation";

export const dynamic = "force-dynamic";

let tontinesTablesEnsured = false;

async function ensureTontinesTables() {
  if (!isDatabaseConfigured || tontinesTablesEnsured) return;
  try {
    await ensureAuthColumns();
    await queryNeon(`
      CREATE TABLE IF NOT EXISTS tontines (
        id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
        nom VARCHAR(200) NOT NULL,
        type_tontine VARCHAR(30) NOT NULL DEFAULT 'rotative',
        mode_recouvrement VARCHAR(30) NOT NULL DEFAULT 'automatique',
        type_entite VARCHAR(30) NOT NULL DEFAULT 'temple',
        nom_entite VARCHAR(200) NOT NULL,
        lignee_nom VARCHAR(160) DEFAULT 'Lignée Mantinkpon ò',
        organisateur_id UUID NOT NULL,
        organisateur_nom VARCHAR(180) NOT NULL,
        organisateur_grade VARCHAR(80) DEFAULT 'Hounnon',
        quote_part_fcfa BIGINT NOT NULL DEFAULT 10000,
        periodicite VARCHAR(30) NOT NULL DEFAULT 'mensuelle',
        nb_participants_attendus INTEGER NOT NULL DEFAULT 10,
        date_demarrage VARCHAR(40),
        beneficiaire_ceremonie VARCHAR(180),
        solde_collecte_fcfa BIGINT NOT NULL DEFAULT 0,
        solde_reverse_fcfa BIGINT NOT NULL DEFAULT 0,
        statut VARCHAR(30) NOT NULL DEFAULT 'ouverte',
        bureau_json JSONB DEFAULT '{}'::jsonb,
        reglement_nom VARCHAR(200),
        created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
      );
    `);

    await queryNeon(`
      CREATE TABLE IF NOT EXISTS tontine_participants (
        id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
        tontine_id UUID NOT NULL REFERENCES tontines(id) ON DELETE CASCADE,
        user_id UUID NOT NULL,
        user_nom VARCHAR(180) NOT NULL,
        ordre_tour INTEGER NOT NULL DEFAULT 1,
        total_verse_fcfa BIGINT NOT NULL DEFAULT 0,
        nb_tours_payes INTEGER NOT NULL DEFAULT 0,
        a_recu_pot BOOLEAN NOT NULL DEFAULT FALSE,
        created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
        UNIQUE(tontine_id, user_id)
      );
    `);

    await queryNeon(`
      CREATE TABLE IF NOT EXISTS tontine_payments (
        id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
        tontine_id UUID NOT NULL REFERENCES tontines(id) ON DELETE CASCADE,
        participant_user_id UUID NOT NULL,
        participant_nom VARCHAR(180) NOT NULL,
        montant_fcfa BIGINT NOT NULL,
        mode VARCHAR(30) NOT NULL DEFAULT 'wallet',
        statut VARCHAR(30) NOT NULL DEFAULT 'valide',
        reference VARCHAR(120) UNIQUE NOT NULL,
        valide_par UUID,
        created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
      );
    `);

    await queryNeon(`CREATE INDEX IF NOT EXISTS idx_tontines_org ON tontines(organisateur_id)`).catch(() => {});
    await queryNeon(`CREATE INDEX IF NOT EXISTS idx_tontine_part_tid ON tontine_participants(tontine_id)`).catch(() => {});
    await queryNeon(`CREATE INDEX IF NOT EXISTS idx_tontine_pay_tid ON tontine_payments(tontine_id)`).catch(() => {});

    tontinesTablesEnsured = true;
  } catch (err: any) {
    console.error("Notice ensureTontinesTables:", err?.message || err);
  }
}

async function checkActiveTempleSubscription(userId: string, role: string): Promise<{
  eligible: boolean;
  reason?: string;
}> {
  if (role === "master_admin") return { eligible: true };
  if (role !== "lineage_admin") {
    return {
      eligible: false,
      reason: "Seul un compte Temple ou Lignée peut lancer une tontine.",
    };
  }

  const uRes = await queryNeon(
    `SELECT subscription_status, subscription_exempt, exempt_fees, subscription_expires_at, created_at
     FROM utilisateurs WHERE id = $1 LIMIT 1`,
    [userId]
  );
  const u = uRes.rows?.[0];
  if (!u) return { eligible: false, reason: "Compte introuvable." };

  const exemptFees: string[] = Array.isArray(u.exempt_fees) ? u.exempt_fees : [];
  if (Boolean(u.subscription_exempt) || exemptFees.includes("subscription")) {
    return { eligible: true };
  }

  const exp = u.subscription_expires_at ? new Date(u.subscription_expires_at) : null;
  if (u.subscription_status === "active" && (!exp || exp.getTime() > Date.now())) {
    return { eligible: true };
  }

  // Période de grâce de 50 jours dès la création du temple
  const createdAt = u.created_at ? new Date(u.created_at) : null;
  if (createdAt) {
    const daysSinceCreation = (Date.now() - createdAt.getTime()) / (1000 * 60 * 60 * 24);
    if (daysSinceCreation <= 50) {
      return { eligible: true };
    }
  }

  return {
    eligible: false,
    reason:
      "Un abonnement actif de Temple ou Lignée est obligatoire pour lancer une tontine. Activez votre abonnement pour continuer.",
  };
}

export async function GET(request: Request) {
  try {
    const clientIp = getClientIp(request);
    const rate = checkRateLimit(clientIp, "tontines_get", 60, 60 * 1000);
    if (!rate.allowed) {
      return NextResponse.json(
        { success: false, error: "Trop de requêtes. Veuillez patienter." },
        { status: 429, headers: { "Retry-After": String(rate.retryAfterSeconds) } }
      );
    }

    const session = await getServerSession();
    if (!session) {
      return NextResponse.json({ success: false, error: "Authentification requise." }, { status: 401 });
    }

    if (!isDatabaseConfigured) {
      return NextResponse.json({ success: true, tontines: [], canCreate: false });
    }

    await ensureTontinesTables();

    const perm = isValidUuid(session.id)
      ? await checkPermissionAndWalletOwner(session, "manage_tontines")
      : { allowed: false, isDelegated: false, revenueWalletOwnerId: session.id };

    const subCheck = perm.allowed
      ? await checkActiveTempleSubscription(
          perm.revenueWalletOwnerId,
          perm.isDelegated ? "lineage_admin" : session.role
        )
      : { eligible: false, reason: "Seul un compte Temple, Lignée ou membre délégué (droit Tontines) peut lancer une tontine." };

    const [tRes, pRes, payRes] = await Promise.all([
      queryNeon(`SELECT * FROM tontines ORDER BY created_at DESC LIMIT 50`),
      queryNeon(`SELECT * FROM tontine_participants ORDER BY ordre_tour ASC, created_at ASC`),
      queryNeon(`SELECT * FROM tontine_payments ORDER BY created_at DESC LIMIT 200`),
    ]);

    const participantsByTontine = new Map<string, any[]>();
    for (const p of pRes.rows || []) {
      const tid = String(p.tontine_id);
      if (!participantsByTontine.has(tid)) participantsByTontine.set(tid, []);
      participantsByTontine.get(tid)!.push({
        id: String(p.id),
        userId: String(p.user_id),
        userNom: p.user_nom,
        ordreTour: Number(p.ordre_tour || 1),
        totalVerseFCFA: Number(p.total_verse_fcfa || 0),
        nbToursPayes: Number(p.nb_tours_payes || 0),
        aRecuPot: Boolean(p.a_recu_pot),
      });
    }

    const paymentsByTontine = new Map<string, any[]>();
    for (const pay of payRes.rows || []) {
      const tid = String(pay.tontine_id);
      if (!paymentsByTontine.has(tid)) paymentsByTontine.set(tid, []);
      paymentsByTontine.get(tid)!.push({
        id: String(pay.id),
        participantUserId: String(pay.participant_user_id),
        participantNom: pay.participant_nom,
        montantFCFA: Number(pay.montant_fcfa || 0),
        mode: pay.mode,
        statut: pay.statut,
        reference: pay.reference,
        createdAt: pay.created_at,
      });
    }

    const tontines = (tRes.rows || []).map((t: any) => {
      const tid = String(t.id);
      const participants = participantsByTontine.get(tid) || [];
      const payments = paymentsByTontine.get(tid) || [];
      return {
        id: tid,
        nom: t.nom,
        typeTontine: t.type_tontine as "rotative" | "periodique" | "ceremonie",
        modeRecouvrement: t.mode_recouvrement as "manuel" | "automatique",
        typeEntite: t.type_entite as "lignee" | "temple",
        nomEntite: t.nom_entite,
        ligneeNom: t.lignee_nom,
        organisateurId: String(t.organisateur_id),
        organisateurNom: t.organisateur_nom,
        organisateurGrade: t.organisateur_grade,
        quotePartFCFA: Number(t.quote_part_fcfa || 0),
        periodicite: t.periodicite,
        nbParticipantsAttendus: Number(t.nb_participants_attendus || 10),
        dateDemarrage: t.date_demarrage || "",
        beneficiaireCeremonie: t.beneficiaire_ceremonie || "",
        soldeCollecteFCFA: Number(t.solde_collecte_fcfa || 0),
        soldeReverseFCFA: Number(t.solde_reverse_fcfa || 0),
        statut: t.statut,
        bureau: t.bureau_json || {},
        reglementNom: t.reglement_nom || "",
        participants,
        payments,
        isOrganizer:
          String(t.organisateur_id) === String(session.id) ||
          (perm.isDelegated && String(t.organisateur_id) === String(perm.revenueWalletOwnerId)) ||
          session.role === "master_admin",
        isParticipant: participants.some((p) => p.userId === String(session.id)),
      };
    });

    return NextResponse.json(
      {
        success: true,
        tontines,
        canCreate: subCheck.eligible,
        createBlockReason: subCheck.reason || null,
      },
      { headers: { "Cache-Control": "no-store, max-age=0" } }
    );
  } catch (error: any) {
    console.error("Erreur GET /api/tontines:", error?.message || error);
    return NextResponse.json(
      { success: false, error: "Impossible de charger les tontines." },
      { status: 500 }
    );
  }
}

export async function POST(request: Request) {
  try {
    if (!verifySameOrigin(request)) {
      return NextResponse.json({ success: false, error: "Origine non autorisée." }, { status: 403 });
    }

    const clientIp = getClientIp(request);
    const rate = checkRateLimit(clientIp, "tontines_post", 25, 60 * 1000);
    if (!rate.allowed) {
      return NextResponse.json(
        { success: false, error: "Trop de requêtes. Veuillez patienter." },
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

    await ensureTontinesTables();

    const body = await request.json();
    const action = String(body.action || "create");

    // 1. CRÉATION D'UNE TONTINE (TEMPLE / LIGNÉE OU DÉLÉGUÉ AUTORISÉ, AVEC ABONNEMENT ACTIF DU RESPONSABLE)
    if (action === "create") {
      const perm = await checkPermissionAndWalletOwner(session, "manage_tontines");
      if (!perm.allowed) {
        return NextResponse.json(
          {
            success: false,
            code: "PERMISSION_DENIED",
            error: "Seul un compte Temple, Lignée ou un membre disposant du droit délégué « Tontines » peut lancer une tontine.",
          },
          { status: 403 }
        );
      }

      const subCheck = await checkActiveTempleSubscription(
        perm.revenueWalletOwnerId,
        perm.isDelegated ? "lineage_admin" : session.role
      );
      if (!subCheck.eligible) {
        return NextResponse.json(
          {
            success: false,
            code: "SUBSCRIPTION_REQUIRED",
            error: subCheck.reason || "Abonnement actif requis pour lancer une tontine.",
          },
          { status: 402 }
        );
      }

      // RÈGLE FINANCIÈRE STRICTE : l'organisateur financier est TOUJOURS le responsable de la tête
      const financialOwnerId = perm.revenueWalletOwnerId;

      const nom = String(body.nom || "").trim().slice(0, 180);
      const typeTontine = ["rotative", "periodique", "ceremonie"].includes(body.typeTontine)
        ? body.typeTontine
        : "rotative";
      const modeRecouvrement = body.modeRecouvrement === "manuel" ? "manuel" : "automatique";
      const typeEntite = body.typeEntite === "lignee" ? "lignee" : "temple";
      const nomEntite = String(
        body.nomEntite || (typeEntite === "lignee" ? session.lignee : session.temple) || "Temple Thron"
      )
        .trim()
        .slice(0, 180);
      const quotePart = Math.max(500, Math.min(50_000_000, Math.round(Number(body.quotePartFCFA || 0))));
      const periodicite = ["hebdomadaire", "bimensuelle", "mensuelle"].includes(body.periodicite)
        ? body.periodicite
        : "mensuelle";
      const nbParticipants = Math.max(2, Math.min(500, Math.round(Number(body.nbParticipantsAttendus || 10))));
      const dateDemarrage = String(body.dateDemarrage || new Date().toISOString().slice(0, 10)).slice(0, 40);
      const beneficiaireCeremonie = String(body.beneficiaireCeremonie || "").trim().slice(0, 180);
      const bureau = {
        president: String(body.president || `${session.prenom} ${session.nom}`).trim().slice(0, 120),
        secretaire: String(body.secretaire || "").trim().slice(0, 120),
        tresorier: String(body.tresorier || "").trim().slice(0, 120),
      };

      if (!nom || quotePart < 500) {
        return NextResponse.json(
          { success: false, error: "Nom de tontine et montant de part (min. 500 F CFA) obligatoires." },
          { status: 400 }
        );
      }

      const inserted = await queryNeon(
        `INSERT INTO tontines
          (nom, type_tontine, mode_recouvrement, type_entite, nom_entite, lignee_nom,
           organisateur_id, organisateur_nom, organisateur_grade, quote_part_fcfa,
           periodicite, nb_participants_attendus, date_demarrage, beneficiaire_ceremonie, bureau_json)
         VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14, $15::jsonb)
         RETURNING id`,
        [
          nom,
          typeTontine,
          modeRecouvrement,
          typeEntite,
          nomEntite,
          session.lignee || "Lignée Mantinkpon ò",
          financialOwnerId,
          `${session.prenom} ${session.nom}${perm.isDelegated ? " (Délégué)" : ""}`,
          session.grade || "Hounnon",
          quotePart,
          periodicite,
          nbParticipants,
          dateDemarrage,
          beneficiaireCeremonie || null,
          JSON.stringify(bureau),
        ]
      );

      const tontineId = inserted.rows[0]?.id;
      if (tontineId) {
        // Inscrire automatiquement l'organisateur en tour #1
        await queryNeon(
          `INSERT INTO tontine_participants (tontine_id, user_id, user_nom, ordre_tour)
           VALUES ($1, $2, $3, 1)
           ON CONFLICT (tontine_id, user_id) DO NOTHING`,
          [tontineId, session.id, `${session.prenom} ${session.nom}`]
        ).catch(() => {});

        await dispatchSiteNotification({
          targetUserId: "all",
          excludeUserId: session.id,
          type: "tontine",
          title: `Nouvelle tontine ${typeTontine} : ${nom}`,
          body: `${nomEntite} a lancé une tontine (${quotePart.toLocaleString("fr-FR")} F CFA • mode ${modeRecouvrement}).`,
          targetTab: "outils",
          url: "/?tab=outils&tool=tontines",
        }).catch(() => {});
      }

      return NextResponse.json({
        success: true,
        id: tontineId,
        message: `Tontine « ${nom} » créée avec succès (${typeTontine} • recouvrement ${modeRecouvrement}).`,
      });
    }

    // 2. REJOINDRE UNE TONTINE
    if (action === "join") {
      const tontineId = String(body.tontineId || "");
      if (!isValidUuid(tontineId)) {
        return NextResponse.json({ success: false, error: "Identifiant de tontine invalide." }, { status: 400 });
      }
      const cntRes = await queryNeon(
        `SELECT COUNT(*)::int AS cnt FROM tontine_participants WHERE tontine_id = $1`,
        [tontineId]
      );
      const nextOrder = Number(cntRes.rows?.[0]?.cnt || 0) + 1;
      await queryNeon(
        `INSERT INTO tontine_participants (tontine_id, user_id, user_nom, ordre_tour)
         VALUES ($1, $2, $3, $4)
         ON CONFLICT (tontine_id, user_id) DO NOTHING`,
        [tontineId, session.id, `${session.prenom} ${session.nom}`, nextOrder]
      );
      return NextResponse.json({ success: true, message: "Vous avez rejoint cette tontine." });
    }

    // 3. PAIEMENT AUTOMATIQUE PAR WALLET (TRANSACTION ATOMIQUE + GRAND LIVRE)
    if (action === "pay_wallet") {
      const tontineId = String(body.tontineId || "");
      if (!isValidUuid(tontineId)) {
        return NextResponse.json({ success: false, error: "Tontine invalide." }, { status: 400 });
      }
      const ref = String(body.reference || `TONT-WAL-${tontineId.slice(0, 8)}-${session.id.slice(0, 6)}-${Date.now()}`).slice(0, 120);

      const txResult = await withTransaction(async (txQuery) => {
        const tRow = (
          await txQuery(`SELECT * FROM tontines WHERE id = $1 FOR UPDATE`, [tontineId])
        ).rows[0];
        if (!tRow) throw new Error("TONTINE_NOT_FOUND");

        const montant = Number(tRow.quote_part_fcfa || 0);
        const uRow = (
          await txQuery(`SELECT wallet_solde_fcfa FROM utilisateurs WHERE id = $1 FOR UPDATE`, [session.id])
        ).rows[0];
        const currentBal = Number(uRow?.wallet_solde_fcfa || 0);
        if (currentBal < montant) throw new Error("INSUFFICIENT_BALANCE");

        const nextBal = currentBal - montant;
        await txQuery(`UPDATE utilisateurs SET wallet_solde_fcfa = $1 WHERE id = $2`, [nextBal, session.id]);

        await txQuery(
          `INSERT INTO wallet_transactions (user_id, type, montant_fcfa, solde_avant_fcfa, solde_apres_fcfa, reference, description)
           VALUES ($1, 'tontine', $2, $3, $4, $5, $6)`,
          [session.id, -montant, currentBal, nextBal, ref, `Part tontine : ${tRow.nom}`]
        ).catch(() => {});

        await txQuery(
          `INSERT INTO tontine_participants (tontine_id, user_id, user_nom, ordre_tour, total_verse_fcfa, nb_tours_payes)
           VALUES ($1, $2, $3, (SELECT COALESCE(MAX(ordre_tour), 0) + 1 FROM tontine_participants WHERE tontine_id = $1), $4, 1)
           ON CONFLICT (tontine_id, user_id)
           DO UPDATE SET total_verse_fcfa = tontine_participants.total_verse_fcfa + EXCLUDED.total_verse_fcfa,
                         nb_tours_payes = tontine_participants.nb_tours_payes + 1`,
          [tontineId, session.id, `${session.prenom} ${session.nom}`, montant]
        );

        await txQuery(
          `INSERT INTO tontine_payments (tontine_id, participant_user_id, participant_nom, montant_fcfa, mode, statut, reference)
           VALUES ($1, $2, $3, $4, 'wallet', 'valide', $5)`,
          [tontineId, session.id, `${session.prenom} ${session.nom}`, montant, ref]
        );

        await txQuery(
          `UPDATE tontines SET solde_collecte_fcfa = solde_collecte_fcfa + $1 WHERE id = $2`,
          [montant, tontineId]
        );

        return { nextBal, montant, tontineNom: tRow.nom };
      });

      return NextResponse.json({
        success: true,
        soldeApresFCFA: txResult.nextBal,
        message: `Votre part de ${txResult.montant.toLocaleString("fr-FR")} F CFA pour « ${txResult.tontineNom} » a été réglée par Wallet.`,
      });
    }

    // 4. CONFIRMATION MANUELLE PAR LE RESPONSABLE (MODE MANUEL)
    if (action === "confirm_manual") {
      const tontineId = String(body.tontineId || "");
      const participantUserId = String(body.participantUserId || "");
      if (!isValidUuid(tontineId) || !isValidUuid(participantUserId)) {
        return NextResponse.json({ success: false, error: "Paramètres invalides." }, { status: 400 });
      }

      const tRes = await queryNeon(`SELECT * FROM tontines WHERE id = $1 LIMIT 1`, [tontineId]);
      const tRow = tRes.rows?.[0];
      if (!tRow) return NextResponse.json({ success: false, error: "Tontine introuvable." }, { status: 404 });
      const perm = await checkPermissionAndWalletOwner(session, "manage_tontines");
      const canManageThisTontine =
        String(tRow.organisateur_id) === session.id ||
        session.role === "master_admin" ||
        (perm.isDelegated && String(tRow.organisateur_id) === perm.revenueWalletOwnerId);
      if (!canManageThisTontine) {
        return NextResponse.json({ success: false, error: "Seul le responsable de la tontine ou son délégué autorisé peut confirmer un versement manuel." }, { status: 403 });
      }

      const montant = Number(tRow.quote_part_fcfa || 0);
      const ref = `TONT-MAN-${tontineId.slice(0, 8)}-${participantUserId.slice(0, 6)}-${Date.now()}`;

      const partRes = await queryNeon(
        `SELECT user_nom FROM tontine_participants WHERE tontine_id = $1 AND user_id = $2 LIMIT 1`,
        [tontineId, participantUserId]
      );
      const participantNom = partRes.rows?.[0]?.user_nom || "Participant";

      await withTransaction(async (txQuery) => {
        await txQuery(
          `UPDATE tontine_participants
           SET total_verse_fcfa = total_verse_fcfa + $1, nb_tours_payes = nb_tours_payes + 1
           WHERE tontine_id = $2 AND user_id = $3`,
          [montant, tontineId, participantUserId]
        );
        await txQuery(
          `INSERT INTO tontine_payments (tontine_id, participant_user_id, participant_nom, montant_fcfa, mode, statut, reference, valide_par)
           VALUES ($1, $2, $3, $4, 'manuel', 'valide', $5, $6)`,
          [tontineId, participantUserId, participantNom, montant, ref, session.id]
        );
        await txQuery(
          `UPDATE tontines SET solde_collecte_fcfa = solde_collecte_fcfa + $1 WHERE id = $2`,
          [montant, tontineId]
        );
      });

      return NextResponse.json({
        success: true,
        message: `Versement manuel de ${montant.toLocaleString("fr-FR")} F CFA confirmé pour ${participantNom}.`,
      });
    }

    // 5. REVERSEMENT VERS LE WALLET DU BÉNÉFICIAIRE OU DU RESPONSABLE DE LA TÊTE (JAMAIS LE WALLET DU DÉLÉGUÉ)
    if (action === "disburse") {
      const tontineId = String(body.tontineId || "");
      const perm = await checkPermissionAndWalletOwner(session, "manage_tontines");
      let beneficiaryUserId = String(body.beneficiaryUserId || (perm.isDelegated ? perm.revenueWalletOwnerId : session.id));
      const requestedAmount = Math.round(Number(body.montantFCFA || 0));

      if (!isValidUuid(tontineId) || !isValidUuid(beneficiaryUserId) || requestedAmount <= 0) {
        return NextResponse.json({ success: false, error: "Paramètres de reversement invalides." }, { status: 400 });
      }

      const ref = `TONT-REV-${tontineId.slice(0, 8)}-${Date.now()}`;
      const result = await withTransaction(async (txQuery) => {
        const tRow = (await txQuery(`SELECT * FROM tontines WHERE id = $1 FOR UPDATE`, [tontineId])).rows[0];
        if (!tRow) throw new Error("TONTINE_NOT_FOUND");
        const canManageThisTontine =
          String(tRow.organisateur_id) === session.id ||
          session.role === "master_admin" ||
          (perm.isDelegated && String(tRow.organisateur_id) === perm.revenueWalletOwnerId);
        if (!canManageThisTontine) {
          throw new Error("FORBIDDEN");
        }
        // RÈGLE FINANCIÈRE STRICTE : si un membre délégué effectue un retrait sans bénéficiaire tiers,
        // l'argent est obligatoirement versé sur le Wallet du responsable de la tête (organisateur_id).
        if (perm.isDelegated && beneficiaryUserId === session.id) {
          beneficiaryUserId = String(tRow.organisateur_id);
        }
        const available = Number(tRow.solde_collecte_fcfa || 0) - Number(tRow.solde_reverse_fcfa || 0);
        if (requestedAmount > available) throw new Error("INSUFFICIENT_POT");

        const bRow = (
          await txQuery(`SELECT wallet_solde_fcfa, prenom, nom FROM utilisateurs WHERE id = $1 FOR UPDATE`, [
            beneficiaryUserId,
          ])
        ).rows[0];
        if (!bRow) throw new Error("BENEFICIARY_NOT_FOUND");

        const beforeBal = Number(bRow.wallet_solde_fcfa || 0);
        const afterBal = beforeBal + requestedAmount;

        await txQuery(`UPDATE utilisateurs SET wallet_solde_fcfa = $1 WHERE id = $2`, [
          afterBal,
          beneficiaryUserId,
        ]);
        await txQuery(
          `INSERT INTO wallet_transactions (user_id, type, montant_fcfa, solde_avant_fcfa, solde_apres_fcfa, reference, description)
           VALUES ($1, 'tontine_reversement', $2, $3, $4, $5, $6)`,
          [beneficiaryUserId, requestedAmount, beforeBal, afterBal, ref, `Reversement tontine : ${tRow.nom}`]
        ).catch(() => {});

        await txQuery(
          `UPDATE tontines SET solde_reverse_fcfa = solde_reverse_fcfa + $1 WHERE id = $2`,
          [requestedAmount, tontineId]
        );
        await txQuery(
          `UPDATE tontine_participants SET a_recu_pot = TRUE WHERE tontine_id = $1 AND user_id = $2`,
          [tontineId, beneficiaryUserId]
        );

        return {
          beneficiaryName: `${bRow.prenom || ""} ${bRow.nom || ""}`.trim(),
          amount: requestedAmount,
        };
      });

      await dispatchSiteNotification({
        targetUserId: beneficiaryUserId,
        type: "tontine_payout",
        title: "Reversement Tontine reçu dans votre Wallet",
        body: `Vous avez reçu ${result.amount.toLocaleString("fr-FR")} F CFA sur votre Wallet. Vous pouvez effectuer un retrait à tout moment.`,
        targetTab: "outils",
        url: "/?tab=outils&tool=wallet",
      }).catch(() => {});

      return NextResponse.json({
        success: true,
        message: `${result.amount.toLocaleString("fr-FR")} F CFA reversés dans le Wallet de ${result.beneficiaryName}.`,
      });
    }

    return NextResponse.json({ success: false, error: "Action inconnue." }, { status: 400 });
  } catch (error: any) {
    const code = error?.message || "";
    if (code === "INSUFFICIENT_BALANCE") {
      return NextResponse.json({ success: false, error: "Solde Wallet insuffisant. Rechargez ou utilisez Mobile Money (Moneroo)." }, { status: 402 });
    }
    if (code === "INSUFFICIENT_POT") {
      return NextResponse.json({ success: false, error: "Montant supérieur au solde disponible de la tontine." }, { status: 400 });
    }
    if (code === "FORBIDDEN") {
      return NextResponse.json({ success: false, error: "Action réservée au responsable de la tontine." }, { status: 403 });
    }
    console.error("Erreur POST /api/tontines:", error?.message || error);
    return NextResponse.json(
      { success: false, error: "Impossible de traiter cette opération de tontine." },
      { status: 500 }
    );
  }
}
