import { NextResponse } from "next/server";
import { isDatabaseConfigured, queryNeon, withTransaction } from "@/lib/db";
import { getServerSession, isValidUuid, verifySameOrigin } from "@/lib/auth";
import { checkRateLimit, getClientIp } from "@/lib/rateLimit";
import { dispatchSiteNotification } from "@/lib/pushDispatcher";
import { getMaleGradeRank } from "@/lib/gradesHierarchy";

export const dynamic = "force-dynamic";

const MIN_LIVE_CAMPAIGN_FEE_FCFA = 5000;

let campaignsTablesEnsured = false;

async function ensureCampaignsTables() {
  if (!isDatabaseConfigured || campaignsTablesEnsured) return;
  try {
    await queryNeon(`
      CREATE TABLE IF NOT EXISTS community_campaigns (
        id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
        kind VARCHAR(20) NOT NULL,
        creator_id VARCHAR(100) NOT NULL,
        creator_nom VARCHAR(180) NOT NULL,
        beneficiary_temple_id VARCHAR(150),
        beneficiary_temple_nom VARCHAR(200) NOT NULL,
        beneficiary_wallet_owner_id VARCHAR(100),
        lignee_nom VARCHAR(160) DEFAULT 'Communauté Thron',
        title VARCHAR(200) NOT NULL,
        category VARCHAR(80) DEFAULT 'Aide',
        description TEXT,
        target_fcfa INTEGER DEFAULT 0,
        collected_fcfa INTEGER NOT NULL DEFAULT 0,
        initial_stake_fcfa INTEGER DEFAULT 0,
        contributors_count INTEGER NOT NULL DEFAULT 0,
        status VARCHAR(30) DEFAULT 'active',
        created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
      );
    `);
    await queryNeon(`
      CREATE TABLE IF NOT EXISTS campaign_contributions (
        id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
        campaign_id UUID NOT NULL,
        donor_id VARCHAR(100) NOT NULL,
        donor_nom VARCHAR(180) NOT NULL,
        amount_fcfa INTEGER NOT NULL,
        payment_method VARCHAR(30) DEFAULT 'wallet',
        reference VARCHAR(120) UNIQUE NOT NULL,
        created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
      );
    `);
    campaignsTablesEnsured = true;
  } catch (err: any) {
    console.error("ensureCampaignsTables:", err?.message || err);
  }
}

async function resolveBeneficiaryWalletOwner(templeId: string | null, templeNom: string): Promise<string | null> {
  if (!isDatabaseConfigured) return null;
  if (templeId) {
    const r = await queryNeon(
      `SELECT u.id
       FROM utilisateurs u
       WHERE u.temple_id = $1 AND u.role IN ('lineage_admin', 'master_admin')
       ORDER BY u.created_at ASC
       LIMIT 1`,
      [templeId]
    ).catch(() => ({ rows: [] as any[] }));
    if (r.rows?.[0]?.id) return String(r.rows[0].id);

    const tRes = await queryNeon(`SELECT responsable_nom FROM temples WHERE id = $1 LIMIT 1`, [templeId]).catch(() => ({
      rows: [] as any[],
    }));
    const respNom = tRes.rows?.[0]?.responsable_nom;
    if (respNom) {
      const r2 = await queryNeon(
        `SELECT id FROM utilisateurs
         WHERE role IN ('lineage_admin', 'master_admin')
           AND LENGTH(TRIM(nom)) >= 4
           AND LOWER($1) LIKE '%' || LOWER(TRIM(nom)) || '%'
         LIMIT 1`,
        [respNom]
      ).catch(() => ({ rows: [] as any[] }));
      if (r2.rows?.[0]?.id) return String(r2.rows[0].id);
    }
  }
  if (templeNom) {
    const r3 = await queryNeon(
      `SELECT u.id
       FROM utilisateurs u
       LEFT JOIN temples t ON t.id = u.temple_id
       WHERE u.role IN ('lineage_admin', 'master_admin')
         AND LOWER(COALESCE(t.nom, '')) LIKE '%' || LOWER($1) || '%'
       LIMIT 1`,
      [templeNom.slice(0, 40)]
    ).catch(() => ({ rows: [] as any[] }));
    if (r3.rows?.[0]?.id) return String(r3.rows[0].id);
  }
  return null;
}

export async function GET(request: Request) {
  if (!isDatabaseConfigured) {
    return NextResponse.json({ success: true, campaigns: [], temples: [] });
  }
  try {
    await ensureCampaignsTables();
    const { searchParams } = new URL(request.url);
    const kind = searchParams.get("kind"); // 'cagnotte' | 'zindo' | null
    const campaignId = searchParams.get("id");

    if (campaignId && isValidUuid(campaignId)) {
      const [cRes, contribRes] = await Promise.all([
        queryNeon(`SELECT * FROM community_campaigns WHERE id = $1 LIMIT 1`, [campaignId]),
        queryNeon(
          `SELECT id, donor_nom, amount_fcfa, payment_method, created_at
           FROM campaign_contributions
           WHERE campaign_id = $1
           ORDER BY created_at DESC
           LIMIT 30`,
          [campaignId]
        ),
      ]);
      const c = cRes.rows?.[0];
      if (!c) return NextResponse.json({ success: false, error: "Campagne introuvable." }, { status: 404 });
      return NextResponse.json(
        {
          success: true,
          campaign: {
            id: String(c.id),
            kind: c.kind,
            creatorId: c.creator_id,
            creatorNom: c.creator_nom,
            beneficiaryTempleId: c.beneficiary_temple_id,
            beneficiaryTempleNom: c.beneficiary_temple_nom,
            ligneeNom: c.lignee_nom,
            title: c.title,
            category: c.category,
            description: c.description,
            targetFCFA: Number(c.target_fcfa || 0),
            collectedFCFA: Number(c.collected_fcfa || 0),
            initialStakeFCFA: Number(c.initial_stake_fcfa || 0),
            contributorsCount: Number(c.contributors_count || 0),
            status: c.status,
            createdAt: c.created_at,
          },
          contributions: contribRes.rows || [],
        },
        { headers: { "Cache-Control": "no-store, max-age=0" } }
      );
    }

    const [listRes, templesRes] = await Promise.all([
      kind === "cagnotte" || kind === "zindo"
        ? queryNeon(
            `SELECT * FROM community_campaigns WHERE kind = $1 AND status = 'active' ORDER BY created_at DESC LIMIT 60`,
            [kind]
          )
        : queryNeon(`SELECT * FROM community_campaigns WHERE status = 'active' ORDER BY created_at DESC LIMIT 60`),
      queryNeon(`SELECT id, nom, responsable_nom FROM temples ORDER BY nom ASC LIMIT 120`).catch(() => ({ rows: [] })),
    ]);

    return NextResponse.json(
      {
        success: true,
        campaigns: (listRes.rows || []).map((c: any) => ({
          id: String(c.id),
          kind: c.kind,
          creatorId: c.creator_id,
          creatorNom: c.creator_nom,
          beneficiaryTempleId: c.beneficiary_temple_id,
          beneficiaryTempleNom: c.beneficiary_temple_nom,
          ligneeNom: c.lignee_nom,
          title: c.title,
          category: c.category,
          description: c.description,
          targetFCFA: Number(c.target_fcfa || 0),
          collectedFCFA: Number(c.collected_fcfa || 0),
          initialStakeFCFA: Number(c.initial_stake_fcfa || 0),
          contributorsCount: Number(c.contributors_count || 0),
          status: c.status,
          createdAt: c.created_at,
        })),
        temples: templesRes.rows || [],
      },
      { headers: { "Cache-Control": "no-store, max-age=0" } }
    );
  } catch (err: any) {
    console.error("GET /api/campaigns:", err?.message || err);
    return NextResponse.json({ success: false, error: "Impossible de charger les campagnes." }, { status: 500 });
  }
}

export async function POST(request: Request) {
  try {
    if (!verifySameOrigin(request)) {
      return NextResponse.json({ success: false, error: "Origine non autorisée." }, { status: 403 });
    }
    const ip = getClientIp(request);
    const rate = checkRateLimit(ip, "campaigns_post", 20, 60 * 1000);
    if (!rate.allowed) {
      return NextResponse.json({ success: false, error: "Trop de requêtes." }, { status: 429 });
    }
    const session = await getServerSession();
    if (!session || !isValidUuid(session.id)) {
      return NextResponse.json({ success: false, error: "Connexion requise." }, { status: 401 });
    }
    if (!isDatabaseConfigured) {
      return NextResponse.json({ success: false, error: "Base indisponible." }, { status: 503 });
    }

    await ensureCampaignsTables();
    const body = await request.json();
    const action = String(body.action || "").trim();
    const userNom = `${session.prenom} ${session.nom}`.trim();

    // 1. CRÉER UNE CAGNOTTE / ALLODO (strictement réservé aux responsables de temple : Hounnon ou +)
    if (action === "create_cagnotte") {
      const isHead =
        session.role === "lineage_admin" ||
        session.role === "master_admin" ||
        getMaleGradeRank(session.grade || "") >= 5;
      if (!isHead) {
        return NextResponse.json(
          {
            success: false,
            error: "Seuls les responsables de temple (Hounnon ou supérieur) peuvent lancer une Cagnotte / Allodo.",
          },
          { status: 403 }
        );
      }

      const title = String(body.title || "").trim().slice(0, 200);
      const category = String(body.category || "Construction").trim().slice(0, 80);
      const description = String(body.description || "").trim().slice(0, 1500);
      const targetFCFA = Math.max(0, Math.round(Number(body.targetFCFA || 0)));
      if (!title) {
        return NextResponse.json({ success: false, error: "Veuillez indiquer l'objet de la Cagnotte / Allodo." }, { status: 400 });
      }

      const uRes = await queryNeon(
        `SELECT u.temple_id, t.nom AS temple_nom, l.nom AS lignee_nom
         FROM utilisateurs u
         LEFT JOIN temples t ON t.id = u.temple_id
         LEFT JOIN lignees l ON l.id = u.lignee_id
         WHERE u.id = $1 LIMIT 1`,
        [session.id]
      );
      const u = uRes.rows?.[0] || {};
      const templeId = u.temple_id || null;
      const templeNom = u.temple_nom || session.temple || `Temple de ${userNom}`;
      const ligneeNom = u.lignee_nom || session.lignee || "Communauté Thron";

      const ins = await queryNeon(
        `INSERT INTO community_campaigns
          (kind, creator_id, creator_nom, beneficiary_temple_id, beneficiary_temple_nom, beneficiary_wallet_owner_id, lignee_nom, title, category, description, target_fcfa, collected_fcfa, contributors_count)
         VALUES ('cagnotte', $1, $2, $3, $4, $5, $6, $7, $8, $9, $10, 0, 0)
         RETURNING id`,
        [String(session.id), userNom, templeId, templeNom, String(session.id), ligneeNom, title, category, description, targetFCFA]
      );
      const campId = String(ins.rows?.[0]?.id || "");

      // Publication automatique dans le fil Togoun de la communauté
      const postText = `🤝 CAGNOTTE / ALLODO — ${title}\nObjet : ${category}${
        targetFCFA > 0 ? ` • Objectif : ${targetFCFA.toLocaleString("fr-FR")} F CFA` : " • Sans limite"
      }\nTemple bénéficiaire : ${templeNom}\n${description}`;
      await queryNeon(
        `INSERT INTO togoun_posts (author_id, author_nom, author_grade, author_photo, lignee, content, location)
         VALUES ($1, $2, $3, $4, $5, $6, $7)`,
        [String(session.id), userNom, session.grade || "Hounnon", session.photoUrl || null, ligneeNom, postText, templeNom]
      ).catch(() => {});

      await dispatchSiteNotification({
        targetUserId: "all",
        excludeUserId: String(session.id),
        type: "cagnotte",
        title: `Nouvelle Cagnotte / Allodo : ${title}`,
        body: `${userNom} (${templeNom}) a lancé une mobilisation solidaire (${category}).`,
        targetTab: "outils",
        url: "/?tab=outils&tool=cagnotte",
      }).catch(() => {});

      return NextResponse.json({ success: true, id: campId }, { status: 201 });
    }

    // 2. CRÉER UN ZINDO (ouvert à toute personne connectée, avec mise de départ vers le Wallet du temple bénéficiaire)
    if (action === "create_zindo") {
      const title = String(body.title || "").trim().slice(0, 200);
      const description = String(body.description || "").trim().slice(0, 1500);
      const beneficiaryTempleId = String(body.beneficiaryTempleId || "").trim() || null;
      const beneficiaryTempleNom = String(body.beneficiaryTempleNom || "").trim().slice(0, 200);
      const initialStakeFCFA = Math.round(Number(body.initialStakeFCFA || 0));
      const targetFCFA = Math.max(0, Math.round(Number(body.targetFCFA || 0)));

      if (!title || !beneficiaryTempleNom || !Number.isInteger(initialStakeFCFA) || initialStakeFCFA < 500) {
        return NextResponse.json(
          { success: false, error: "Objet du Zindo, temple bénéficiaire et mise de départ (min 500 F CFA) requis." },
          { status: 400 }
        );
      }

      const walletOwnerId = await resolveBeneficiaryWalletOwner(beneficiaryTempleId, beneficiaryTempleNom);
      let campId = "";
      let newBalance = 0;
      try {
        const txResult = await withTransaction(async (txQuery) => {
          const balRes = await txQuery(
            `SELECT COALESCE(wallet_solde_fcfa, 0)::int AS solde FROM utilisateurs WHERE id = $1 FOR UPDATE`,
            [session.id]
          );
          const currentSolde = Number(balRes.rows?.[0]?.solde || 0);
          if (currentSolde < initialStakeFCFA) {
            return {
              insufficient: true as const,
              currentSolde,
            };
          }

          // Débit du créateur du Zindo
          const deb = await txQuery(
            `UPDATE utilisateurs SET wallet_solde_fcfa = COALESCE(wallet_solde_fcfa, 0) - $1 WHERE id = $2 RETURNING wallet_solde_fcfa`,
            [initialStakeFCFA, session.id]
          );
          const nextBal = Number(deb.rows?.[0]?.wallet_solde_fcfa || 0);

          // Crédit DIRECT dans le Wallet du temple bénéficiaire (jamais celui du créateur si différent)
          if (walletOwnerId && isValidUuid(walletOwnerId)) {
            await txQuery(
              `UPDATE utilisateurs SET wallet_solde_fcfa = COALESCE(wallet_solde_fcfa, 0) + $1 WHERE id = $2`,
              [initialStakeFCFA, walletOwnerId]
            );
            await txQuery(
              `INSERT INTO wallet_transactions (utilisateur_id, type, montant_fcfa, reference, description, statut)
               VALUES ($1, 'don_zindo_recu', $2, $3, $4, 'valide')`,
              [
                walletOwnerId,
                initialStakeFCFA,
                `ZINDO-IN-${Date.now()}-${Math.floor(Math.random() * 9999)}`,
                `Mise de départ Zindo « ${title} » par ${userNom}`,
              ]
            ).catch(() => {});
          }

          const refOut = `ZINDO-INIT-${Date.now()}-${Math.floor(Math.random() * 9999)}`;
          await txQuery(
            `INSERT INTO wallet_transactions (utilisateur_id, type, montant_fcfa, reference, description, statut)
             VALUES ($1, 'don_zindo', $2, $3, $4, 'valide')`,
            [session.id, -initialStakeFCFA, refOut, `Mise de départ Zindo « ${title} » pour ${beneficiaryTempleNom}`]
          ).catch(() => {});

          const ins = await txQuery(
            `INSERT INTO community_campaigns
              (kind, creator_id, creator_nom, beneficiary_temple_id, beneficiary_temple_nom, beneficiary_wallet_owner_id, lignee_nom, title, category, description, target_fcfa, collected_fcfa, initial_stake_fcfa, contributors_count)
             VALUES ('zindo', $1, $2, $3, $4, $5, $6, $7, 'Zindo', $8, $9, $10, $10, 1)
             RETURNING id`,
            [
              String(session.id),
              userNom,
              beneficiaryTempleId,
              beneficiaryTempleNom,
              walletOwnerId,
              session.lignee || "Communauté Thron",
              title,
              description,
              targetFCFA,
              initialStakeFCFA,
            ]
          );
          const createdId = String(ins.rows?.[0]?.id || "");

          await txQuery(
            `INSERT INTO campaign_contributions (campaign_id, donor_id, donor_nom, amount_fcfa, payment_method, reference)
             VALUES ($1, $2, $3, $4, 'wallet', $5)`,
            [createdId, String(session.id), userNom, initialStakeFCFA, refOut]
          );

          return { insufficient: false as const, createdId, nextBal };
        });

        if (txResult.insufficient) {
          return NextResponse.json(
            {
              success: false,
              code: "INSUFFICIENT_WALLET",
              error: `Solde Wallet insuffisant (${txResult.currentSolde.toLocaleString("fr-FR")} F CFA) pour votre mise de départ de ${initialStakeFCFA.toLocaleString("fr-FR")} F CFA.`,
            },
            { status: 400 }
          );
        }
        campId = txResult.createdId;
        newBalance = txResult.nextBal;
      } catch (txErr) {
        throw txErr;
      }

      // Publication automatique dans Togoun
      const postText = `🔥 ZINDO LANCÉ — ${title}\n${userNom} a posé une mise de départ de ${initialStakeFCFA.toLocaleString("fr-FR")} F CFA au profit de ${beneficiaryTempleNom} ! Qui suit le mouvement ?\n${description}`;
      await queryNeon(
        `INSERT INTO togoun_posts (author_id, author_nom, author_grade, author_photo, lignee, content, location)
         VALUES ($1, $2, $3, $4, $5, $6, $7)`,
        [String(session.id), userNom, session.grade || "Membre", session.photoUrl || null, session.lignee || "Communauté Thron", postText, beneficiaryTempleNom]
      ).catch(() => {});

      return NextResponse.json({ success: true, id: campId, newBalance }, { status: 201 });
    }

    // 3. CONTRIBUER À UNE CAGNOTTE / ALLODO OU UN ZINDO (crédit direct au Wallet du temple bénéficiaire)
    if (action === "contribute") {
      const campaignId = String(body.campaignId || "").trim();
      const amountFCFA = Math.round(Number(body.amountFCFA || 0));
      const reference = String(body.reference || `CAMP-${Date.now()}-${Math.floor(Math.random() * 99999)}`).slice(0, 120);
      if (!isValidUuid(campaignId) || !Number.isInteger(amountFCFA) || amountFCFA < 100) {
        return NextResponse.json({ success: false, error: "Campagne ou montant invalide (min 100 F CFA)." }, { status: 400 });
      }

      const txResult = await withTransaction(async (txQuery) => {
        const cRes = await txQuery(`SELECT * FROM community_campaigns WHERE id = $1 FOR UPDATE`, [campaignId]);
        const camp = cRes.rows?.[0];
        if (!camp) {
          return { error: "not_found" as const };
        }

        const balRes = await txQuery(
          `SELECT COALESCE(wallet_solde_fcfa, 0)::int AS solde FROM utilisateurs WHERE id = $1 FOR UPDATE`,
          [session.id]
        );
        const currentSolde = Number(balRes.rows?.[0]?.solde || 0);
        if (currentSolde < amountFCFA) {
          return { error: "insufficient" as const };
        }

        const deb = await txQuery(
          `UPDATE utilisateurs SET wallet_solde_fcfa = COALESCE(wallet_solde_fcfa, 0) - $1 WHERE id = $2 RETURNING wallet_solde_fcfa`,
          [amountFCFA, session.id]
        );
        const nextBal = Number(deb.rows?.[0]?.wallet_solde_fcfa || 0);

        const destOwnerId = camp.beneficiary_wallet_owner_id;
        if (destOwnerId && isValidUuid(destOwnerId)) {
          await txQuery(
            `UPDATE utilisateurs SET wallet_solde_fcfa = COALESCE(wallet_solde_fcfa, 0) + $1 WHERE id = $2`,
            [amountFCFA, destOwnerId]
          );
          await txQuery(
            `INSERT INTO wallet_transactions (utilisateur_id, type, montant_fcfa, reference, description, statut)
             VALUES ($1, 'collecte_recue', $2, $3, $4, 'valide')`,
            [destOwnerId, amountFCFA, `${reference}-IN`, `Contribution ${camp.kind.toUpperCase()} « ${camp.title} » par ${userNom}`]
          ).catch(() => {});
        }

        await txQuery(
          `INSERT INTO wallet_transactions (utilisateur_id, type, montant_fcfa, reference, description, statut)
           VALUES ($1, 'contribution_campagne', $2, $3, $4, 'valide')`,
          [session.id, -amountFCFA, reference, `Contribution ${camp.kind.toUpperCase()} « ${camp.title} » (${camp.beneficiary_temple_nom})`]
        ).catch(() => {});

        await txQuery(
          `INSERT INTO campaign_contributions (campaign_id, donor_id, donor_nom, amount_fcfa, payment_method, reference)
           VALUES ($1, $2, $3, $4, 'wallet', $5)`,
          [campaignId, String(session.id), userNom, amountFCFA, reference]
        );

        const upd = await txQuery(
          `UPDATE community_campaigns
           SET collected_fcfa = collected_fcfa + $1, contributors_count = contributors_count + 1
           WHERE id = $2
           RETURNING collected_fcfa`,
          [amountFCFA, campaignId]
        );
        return { error: null, nextBal, updatedCollected: Number(upd.rows?.[0]?.collected_fcfa || 0) };
      });

      if (txResult.error === "not_found") {
        return NextResponse.json({ success: false, error: "Campagne introuvable." }, { status: 404 });
      }
      if (txResult.error === "insufficient") {
        return NextResponse.json(
          { success: false, code: "INSUFFICIENT_WALLET", error: "Solde Wallet insuffisant." },
          { status: 400 }
        );
      }

      return NextResponse.json({ success: true, newBalance: txResult.nextBal, collectedFCFA: txResult.updatedCollected });
    }

    // 4. PAYER LES FRAIS DE LIVE SOLIDAIRE (5 000 XOF min) POUR RELAYER UNE CAGNOTTE / ZINDO EN DIRECT
    if (action === "pay_live_fee") {
      const campaignId = String(body.campaignId || "").trim();
      if (!isValidUuid(campaignId)) {
        return NextResponse.json({ success: false, error: "Campagne invalide." }, { status: 400 });
      }
      const feeRes = await withTransaction(async (txQuery) => {
        const balRes = await txQuery(
          `SELECT COALESCE(wallet_solde_fcfa, 0)::int AS solde FROM utilisateurs WHERE id = $1 FOR UPDATE`,
          [session.id]
        );
        const currentSolde = Number(balRes.rows?.[0]?.solde || 0);
        if (currentSolde < MIN_LIVE_CAMPAIGN_FEE_FCFA) {
          return { insufficient: true as const };
        }
        const deb = await txQuery(
          `UPDATE utilisateurs SET wallet_solde_fcfa = COALESCE(wallet_solde_fcfa, 0) - $1 WHERE id = $2 RETURNING wallet_solde_fcfa`,
          [MIN_LIVE_CAMPAIGN_FEE_FCFA, session.id]
        );
        const nextBal = Number(deb.rows?.[0]?.wallet_solde_fcfa || 0);
        await txQuery(
          `INSERT INTO wallet_transactions (utilisateur_id, type, montant_fcfa, reference, description, statut)
           VALUES ($1, 'frais_live_cagnotte', $2, $3, $4, 'valide')`,
          [session.id, -MIN_LIVE_CAMPAIGN_FEE_FCFA, `LIVE-FEE-${Date.now()}`, `Frais d'ouverture Live Cagnotte/Zindo (${campaignId})`]
        ).catch(() => {});
        return { insufficient: false as const, nextBal };
      });
      if (feeRes.insufficient) {
        return NextResponse.json(
          {
            success: false,
            code: "INSUFFICIENT_WALLET",
            error: `Il faut au moins ${MIN_LIVE_CAMPAIGN_FEE_FCFA.toLocaleString("fr-FR")} F CFA sur votre Wallet pour lancer un Live de collecte.`,
          },
          { status: 400 }
        );
      }
      return NextResponse.json({ success: true, newBalance: feeRes.nextBal });
    }

    return NextResponse.json({ success: false, error: "Action inconnue." }, { status: 400 });
  } catch (err: any) {
    console.error("POST /api/campaigns:", err?.message || err);
    return NextResponse.json({ success: false, error: "Erreur traitement campagne." }, { status: 500 });
  }
}
