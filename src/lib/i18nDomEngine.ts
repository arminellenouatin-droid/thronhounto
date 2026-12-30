"use client";

/**
 * Moteur réactif de traduction complète et de conversion universelle des prix (XOF -> Devise active).
 * Utilise un WeakMap pour préserver 100% des textes français originaux afin que chaque bascule
 * (FR <-> EN <-> FON <-> YOR <-> GUN et XOF <-> USD/EUR/...) soit totalement réversible.
 */

const originalTextMap = new WeakMap<Text, string>();
const originalPlaceholderMap = new WeakMap<Element, string>();

const PHRASE_DICTIONARIES: Record<string, Array<[string, string]>> = {
  EN: [
    ["communauté mondiale de thron", "worldwide thron community"],
    ["Communauté Mondiale des Lignées et Temples Thron", "Worldwide Community of Thron Lineages & Temples"],
    ["Rechercher publications, produits Thronhi, médias Nouyin...", "Search posts, Thronhi products, Nouyin media..."],
    ["Exprimez-vous sur Togoun thronton...", "Share something on Togoun thronton..."],
    ["Quoi de neuf dans votre temple ou lignée ?", "What's new in your temple or lineage?"],
    ["Temples et Lignées à suivre", "Temples & Lineages to follow"],
    ["Amis que vous connaissez peut-être", "People you may know"],
    ["Vidéos Tognon à découvrir", "Tognon videos to discover"],
    ["Produits boostés sur Thronhi", "Boosted products on Thronhi"],
    ["Vue d'ensemble (Tidewell)", "Overview"],
    ["Vue d'ensemble", "Overview"],
    ["Profil & Identité Sacrée", "Profile & Identity"],
    ["Profil & Identité", "Profile & Identity"],
    ["Portefeuilles & Dîmes", "Wallets & Offerings"],
    ["Portefeuille & Abonnements", "Wallet & Subscriptions"],
    ["Administration SaaS", "SaaS Administration"],
    ["Console Maître de Lignée", "Lineage Master Console"],
    ["Gestion du Rôle & Outils", "Role & Tools Management"],
    ["Sécurité & Sessions", "Security & Sessions"],
    ["Modifier profil", "Edit profile"],
    ["Navigation du profil", "Profile navigation"],
    ["Compte Vérifié", "Verified Account"],
    ["Déconnexion", "Log out"],
    ["Se connecter", "Sign in"],
    ["Connexion à THRON HOUNTO", "Sign in to THRON HOUNTO"],
    ["Inscription à THRON HOUNTO", "Sign up to THRON HOUNTO"],
    ["Créer un compte", "Create account"],
    ["S'inscrire", "Sign up"],
    ["Connexion", "Sign in"],
    ["Devise & Langue", "Currency & Language"],
    ["Devise d'affichage des prix", "Price display currency"],
    ["Pays détecté", "Detected country"],
    ["Mode automatique", "Auto mode"],
    ["Mode manuel", "Manual mode"],
    ["Mode clair", "Light mode"],
    ["Mode sombre", "Dark mode"],
    ["Apparence", "Appearance"],
    ["Thème d'affichage", "Display theme"],
    ["Valider", "Apply"],
    ["Langue", "Language"],
    ["Enregistrer", "Save"],
    ["Annuler", "Cancel"],
    ["Fermer", "Close"],
    ["Publier", "Post"],
    ["Publication", "Post"],
    ["Publications", "Posts"],
    ["Commenter", "Comment"],
    ["Commentaires", "Comments"],
    ["Partager", "Share"],
    ["J'aime", "Like"],
    ["Suivre", "Follow"],
    ["Suivi", "Following"],
    ["Abonnés", "Followers"],
    ["Abonnements", "Subscriptions"],
    ["Favoris", "Favorites"],
    ["Messages", "Messages"],
    ["Messagerie", "Messaging"],
    ["Notifications", "Notifications"],
    ["Panier", "Cart"],
    ["Catalogue", "Catalog"],
    ["Vendre", "Sell"],
    ["Commandes", "Orders"],
    ["Règles", "Rules"],
    ["Outils", "Tools"],
    ["Lignée", "Lineage"],
    ["Lignées", "Lineages"],
    ["Arbre généalogique", "Family Tree"],
    ["Annuaire des Temples & Lignées", "Temples & Lineages Directory"],
    ["Gestion des annonces", "Announcements"],
    ["Statistiques & Audience", "Analytics & Audience"],
    ["Statistiques", "Analytics"],
    ["Tontines, Cotisations & Dons", "Tontines, Dues & Donations"],
    ["Lives Agora & Directs", "Agora Live Streams"],
    ["Agenda, Yesoufifo & Rituels", "Calendar, Yesoufifo & Rituals"],
    ["Médiathèque", "Media Library"],
    ["Espace éditeur", "Creator Studio"],
    ["Tarifs et quota", "Pricing & Quotas"],
    ["Ouvrir l'outil", "Open tool"],
    ["Pour moi", "For you"],
    ["Suivis", "Following"],
    ["En direct", "Live"],
    ["Rechercher", "Search"],
    ["Filtres", "Filters"],
    ["Tous", "All"],
    ["Physiques", "Physical"],
    ["Services", "Services"],
    ["Groupes", "Groups"],
    ["Pages", "Pages"],
    ["Activités", "Activities"],
    ["Amis", "Friends"],
    ["Profil", "Profile"],
    ["Téléphone", "Phone"],
    ["Mot de passe", "Password"],
    ["Sponsorisé", "Sponsored"],
    ["En savoir plus", "Learn more"],
    ["Solde Consolidé Total", "Total Consolidated Balance"],
    ["Recharger le Wallet", "Top up Wallet"],
    ["Acheter maintenant", "Buy now"],
    ["Ajouter au panier", "Add to cart"],
    ["Lancer un LIVE", "Go LIVE"],
    ["Écouter l'aide", "Listen to help"],
    ["Envoyer", "Send"],
    ["Chargement...", "Loading..."],
    ["Membres", "Members"],
    ["Gratuit", "Free"],
    ["Par mois", "Per month"],
    ["Par an", "Per year"],
    ["par mois", "per month"],
    ["par an", "per year"],
  ],
  FON: [
    ["communauté mondiale de thron", "gbɛ̀ ɔ́ bí sín thron kplékplé"],
    ["Vue d'ensemble", "Nǔ bǐ kpɔ́n"],
    ["Profil & Identité", "Nyǐkɔ kpo wuntun kpo"],
    ["Portefeuilles & Dîmes", "Akwɛ́gbá kpo nǔnina kpo"],
    ["Déconnexion", "Tɔ́n sín mɛ"],
    ["Se connecter", "Byɔ́ mɛ"],
    ["Connexion", "Byɔ́ mɛ"],
    ["S'inscrire", "Wlán nyǐkɔ"],
    ["Devise & Langue", "Akwɛ́ kpo Gbè kpo"],
    ["Pays détecté", "Tò e mɛ a ɖè é"],
    ["Mode clair", "Wěwé"],
    ["Mode sombre", "Wìwì"],
    ["Apparence", "Nǔkpɔ́nkɔ́n"],
    ["Valider", "Sɔ́ gbe"],
    ["Langue", "Gbè"],
    ["Publier", "Ɖɔ́ wɛn"],
    ["Commenter", "Ɖɔ xó d'é jí"],
    ["Partager", "Má xá mɛ"],
    ["J'aime", "É nyɔ́ nǔ mì"],
    ["Suivre", "Xwedó"],
    ["Messages", "Wɛn lɛ"],
    ["Notifications", "Wɛn yɔ̌yɔ́"],
    ["Panier", "Agbǎ"],
    ["Catalogue", "Nǔxɔ́ lɛ"],
    ["Vendre", "Sà nǔ"],
    ["Commandes", "Nǔxɔ́xɔ́"],
    ["Règles", "Sɛ́n lɛ"],
    ["Rechercher", "Ba nǔ"],
    ["Fermer", "Sú"],
    ["Annuler", "Jò"],
    ["Envoyer", "Sɛ́ dó"],
    ["Amis", "Xɔ́ntɔn lɛ"],
    ["Profil", "Nyǐkɔ"],
    ["Sponsorisé", "Nǔjijlá"],
  ],
  YOR: [
    ["communauté mondiale de thron", "àwùjọ thron àgbáyé"],
    ["Vue d'ensemble", "Àkópọ̀"],
    ["Profil & Identité", "Profaili & Ìdánimọ̀"],
    ["Portefeuilles & Dîmes", "Àpò owó & Ìdámẹ́wàá"],
    ["Déconnexion", "Jáde"],
    ["Se connecter", "Wọlé"],
    ["Connexion", "Wọlé"],
    ["S'inscrire", "Forúkọsílẹ̀"],
    ["Devise & Langue", "Owó & Èdè"],
    ["Pays détecté", "Orílẹ̀-èdè"],
    ["Mode clair", "Ìmọ́lẹ̀"],
    ["Mode sombre", "Òkùnkùn"],
    ["Apparence", "Ìrísí"],
    ["Valider", "Fọwọ́sí"],
    ["Langue", "Èdè"],
    ["Publier", "Fìwéránṣẹ́"],
    ["Commenter", "Sọ̀rọ̀"],
    ["Partager", "Pín"],
    ["J'aime", "Fẹ́ràn"],
    ["Suivre", "Tẹ̀lé"],
    ["Messages", "Ìránṣẹ́"],
    ["Notifications", "Ìfitónilétí"],
    ["Panier", "Agbọ̀n"],
    ["Catalogue", "Àkójọ ọjà"],
    ["Vendre", "Tà"],
    ["Commandes", "Ìbéèrè"],
    ["Règles", "Òfin"],
    ["Rechercher", "Wá"],
    ["Fermer", "Tì"],
    ["Annuler", "Fagilé"],
    ["Envoyer", "Fi ránṣẹ́"],
    ["Amis", "Ọ̀rẹ́"],
    ["Profil", "Profaili"],
    ["Sponsorisé", "Ìpolówó"],
  ],
  GUN: [
    ["communauté mondiale de thron", "gbɛ̀ lɛ́ɛpo sín thron kplékplé"],
    ["Vue d'ensemble", "Nǔ lɛ́ɛpo kpɔ́n"],
    ["Déconnexion", "Tɔ́n sín mɛ"],
    ["Se connecter", "Biɔ́ mɛ"],
    ["Connexion", "Biɔ́ mɛ"],
    ["S'inscrire", "Kàn nyǐkɔ"],
    ["Devise & Langue", "Akwɛ́ kpo Ogbè kpo"],
    ["Mode clair", "Wěwé"],
    ["Mode sombre", "Wìwì"],
    ["Valider", "Yigbe"],
    ["Langue", "Ogbè"],
    ["Publier", "Dó wɛn"],
    ["Partager", "Má xá mɛ"],
    ["Messages", "Wɛn lɛ"],
    ["Panier", "Agbǎ"],
    ["Rechercher", "Dín"],
    ["Fermer", "Sú"],
    ["Envoyer", "Sɛ́ dó"],
    ["Amis", "Hɔ́ntɔn lɛ"],
    ["Sponsorisé", "Nǔjijlá"],
  ],
};

// Regex qui capte les montants en FCFA / F CFA / XOF écrits en dur dans l'interface
const XOF_PRICE_REGEX = /\b(\d{1,3}(?:[\s\u00A0.,]\d{3})+|\d+)\s*(?:F\s*CFA|FCFA|XOF)\b/gi;

function parseXofAmount(numStr: string): number | null {
  const cleaned = numStr.replace(/[\s\u00A0.,]/g, "");
  const val = Number(cleaned);
  return Number.isFinite(val) ? val : null;
}

function escapeRegExp(str: string): string {
  return str.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

function transformString(
  original: string,
  language: string,
  currencyCode: string,
  formatPrice: (amountXof: number) => string
): string {
  let out = original;

  // 1. Conversion automatique des montants FCFA / XOF si une autre devise est choisie
  if (currencyCode !== "XOF" && currencyCode !== "XAF") {
    out = out.replace(XOF_PRICE_REGEX, (match, numPart) => {
      const parsed = parseXofAmount(numPart);
      if (parsed === null) return match;
      return formatPrice(parsed);
    });
  }

  // 2. Traduction selon la langue sélectionnée
  if (language !== "FR" && PHRASE_DICTIONARIES[language]) {
    const entries = PHRASE_DICTIONARIES[language];
    for (const [src, dst] of entries) {
      if (out.includes(src)) {
        // Pour les mots simples courts, respecter les frontières de mots pour éviter les corruptions partielles
        if (src.length <= 8 && !src.includes(" ")) {
          const re = new RegExp(`(?<![\\p{L}\\p{N}])${escapeRegExp(src)}(?![\\p{L}\\p{N}])`, "gu");
          out = out.replace(re, dst);
        } else {
          out = out.split(src).join(dst);
        }
      }
    }
  }

  return out;
}

const SKIP_TAGS = new Set(["SCRIPT", "STYLE", "NOSCRIPT", "CODE", "PRE", "TEXTAREA", "SVG"]);

function isSkippableNode(node: Node): boolean {
  let el: Element | null = node.nodeType === Node.ELEMENT_NODE ? (node as Element) : node.parentElement;
  while (el) {
    if (SKIP_TAGS.has(el.tagName)) return true;
    if (el.getAttribute("data-no-translate") === "true") return true;
    el = el.parentElement;
  }
  return false;
}

export function applyDomLocaleAndCurrency(
  language: string,
  currencyCode: string,
  formatPrice: (amountXof: number) => string
) {
  if (typeof document === "undefined" || !document.body) return;

  const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
  let current: Node | null = walker.nextNode();
  while (current) {
    const textNode = current as Text;
    if (!isSkippableNode(textNode)) {
      const currentVal = textNode.nodeValue || "";
      if (currentVal.trim().length > 0) {
        if (!originalTextMap.has(textNode)) {
          originalTextMap.set(textNode, currentVal);
        }
        const orig = originalTextMap.get(textNode) || currentVal;
        const nextVal =
          language === "FR" && (currencyCode === "XOF" || currencyCode === "XAF")
            ? orig
            : transformString(orig, language, currencyCode, formatPrice);
        if (textNode.nodeValue !== nextVal) {
          textNode.nodeValue = nextVal;
        }
      }
    }
    current = walker.nextNode();
  }

  // Placeholders des inputs
  const inputs = document.querySelectorAll("input[placeholder], textarea[placeholder]");
  inputs.forEach((el) => {
    if (isSkippableNode(el)) return;
    const currentPh = el.getAttribute("placeholder") || "";
    if (!originalPlaceholderMap.has(el)) {
      originalPlaceholderMap.set(el, currentPh);
    }
    const orig = originalPlaceholderMap.get(el) || currentPh;
    const nextPh =
      language === "FR" && (currencyCode === "XOF" || currencyCode === "XAF")
        ? orig
        : transformString(orig, language, currencyCode, formatPrice);
    if (currentPh !== nextPh) {
      el.setAttribute("placeholder", nextPh);
    }
  });
}
