"use client";

import React, { useState, useEffect } from "react";
import {
  Search,
  ShoppingBag,
  ShoppingCart,
  CheckCircle2,
  X,
  Package,
  Video,
  Headphones,
  FileText,
  GraduationCap,
  Download,
  Calendar,
  Plus,
  ShieldAlert,
  Heart,
  Trash2,
  Minus,
  Receipt,
  TrendingUp,
} from "lucide-react";
import { VoiceGuideButton } from "./VoiceGuideButton";

export type ProductType =
  | "physique"
  | "service"
  | "telechargeable"
  | "document"
  | "video"
  | "audio"
  | "formation";

export interface ThronhiProduct {
  id: string;
  titre: string;
  type: ProductType;
  categorie: string;
  prixFCFA: number;
  imageUrl: string;
  description: string;
  vendeurNom: string;
  vendeurGrade: string;
  vendeurPhoto: string;
  lignee: string;
  estCertifie: boolean;
  nbProduitsVendus: number;
  nbClients: number;
  tauxAvisPositifs: number;
  isBoosted?: boolean;
  stock?: number;
  delaiLivraison?: string;
}

interface CartItem {
  product: ThronhiProduct;
  qty: number;
}

interface OrderRecord {
  id: string;
  reference: string;
  date: string;
  itemsCount: number;
  totalFCFA: number;
  commissionFCFA: number;
  statut: "En séquestre" | "Confirmée";
}

interface MarketplaceProps {
  currentUser?: {
    nom: string;
    prenom: string;
    grade: string;
    lignee: string;
    walletBalance?: number;
    photoUrl?: string;
  } | null;
  onOpenLogin?: () => void;
  onBalanceUpdate?: (newBal: number) => void;
  onCartCountChange?: (count: number) => void;
  openCartSignal?: number;
  externalSearch?: string;
}

export const Marketplace: React.FC<MarketplaceProps> = ({
  currentUser,
  onOpenLogin,
  onBalanceUpdate,
  onCartCountChange,
  openCartSignal = 0,
  externalSearch = "",
}) => {
  const [activeTab, setActiveTab] = useState<"catalogue" | "vendeur" | "commandes" | "sanctions">("catalogue");
  const [searchQuery, setSearchQuery] = useState("");
  const [selectedType, setSelectedType] = useState<string>("Tous");
  const [selectedProduct, setSelectedProduct] = useState<ThronhiProduct | null>(null);

  // Panier réel & commandes
  const [cart, setCart] = useState<CartItem[]>([]);
  const [cartOpen, setCartOpen] = useState(false);
  const [orders, setOrders] = useState<OrderRecord[]>([]);
  const [wishlistIds, setWishlistIds] = useState<Set<string>>(new Set());

  // Boost
  const [boostProductId, setBoostProductId] = useState<string>("prod-1");
  const [boostDays, setBoostDays] = useState(3);
  const [boostAudience, setBoostAudience] = useState(5000);

  // Création d'article
  const [showCreateModal, setShowCreateModal] = useState(false);
  const [newTitle, setNewTitle] = useState("");
  const [newType, setNewType] = useState<ProductType>("physique");
  const [newCategory, setNewCategory] = useState("Objets Rituels");
  const [newPrice, setNewPrice] = useState(15000);
  const [newDesc, setNewDesc] = useState("");
  const [newImageUrl, setNewImageUrl] = useState("");

  // Toast
  const [toastMsg, setToastMsg] = useState<string | null>(null);
  const showToast = (msg: string) => {
    setToastMsg(msg);
    setTimeout(() => setToastMsg(null), 3200);
  };

  useEffect(() => {
    const totalCount = cart.reduce((sum, item) => sum + item.qty, 0);
    onCartCountChange?.(totalCount);
  }, [cart, onCartCountChange]);

  useEffect(() => {
    if (openCartSignal > 0) {
      setCartOpen(true);
    }
  }, [openCartSignal]);

  const typesLabels: { id: ProductType | "Tous"; label: string; icon: any }[] = [
    { id: "Tous", label: "Tous", icon: ShoppingBag },
    { id: "physique", label: "Physiques", icon: Package },
    { id: "service", label: "Services", icon: Calendar },
    { id: "telechargeable", label: "Téléchargeables", icon: Download },
    { id: "document", label: "Documents", icon: FileText },
    { id: "video", label: "Vidéos", icon: Video },
    { id: "audio", label: "Audios", icon: Headphones },
    { id: "formation", label: "Formations", icon: GraduationCap },
  ];

  const [products, setProducts] = useState<ThronhiProduct[]>([
    {
      id: "prod-1",
      titre: "Colas Sacrées Blanches et Rouges Consacrées (Lot de 16)",
      type: "physique",
      categorie: "Objets Rituels",
      prixFCFA: 6000,
      imageUrl: "https://images.unsplash.com/photo-1596040033229-a9821ebd058d?w=800&auto=format&fit=crop&q=80",
      description: "Colas sélectionnées et préparées pour les libations, offrandes et prières communautaires Alafia.",
      vendeurNom: "Hounnon Ayikodji MONSIA",
      vendeurGrade: "Hounnon",
      vendeurPhoto: "https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?w=400&auto=format&fit=crop&q=80",
      lignee: "Lignée Mantinkpon ò",
      estCertifie: true,
      nbProduitsVendus: 142,
      nbClients: 115,
      tauxAvisPositifs: 99,
      isBoosted: true,
      stock: 45,
      delaiLivraison: "24h - 48h (Cotonou / Calavi ou retrait au Hounto)",
    },
    {
      id: "prod-2",
      titre: "Consultation Spirituelle & Prière de Purification (Agora Live)",
      type: "service",
      categorie: "Services & Rituels",
      prixFCFA: 15000,
      imageUrl: "https://images.unsplash.com/photo-1506126613408-eca07ce68773?w=800&auto=format&fit=crop&q=80",
      description: "Séance privée d'intercession et lecture des oracles en direct via Agora Live ou au temple.",
      vendeurNom: "Togbé Mintoniu bo tozé",
      vendeurGrade: "Togbegan daho",
      vendeurPhoto: "https://images.unsplash.com/photo-1500648767791-00dcc994a43e?w=400&auto=format&fit=crop&q=80",
      lignee: "Lignée Mantinkpon ò",
      estCertifie: true,
      nbProduitsVendus: 89,
      nbClients: 76,
      tauxAvisPositifs: 100,
      isBoosted: true,
      delaiLivraison: "45 min sur rendez-vous",
    },
    {
      id: "prod-3",
      titre: "Pagne Blanc Cérémoniel Pur Coton Thron",
      type: "physique",
      categorie: "Habits Cultuels",
      prixFCFA: 18500,
      imageUrl: "https://images.unsplash.com/photo-1544427920-c49ccfb85579?w=800&auto=format&fit=crop&q=80",
      description: "Pagne cérémoniel pur coton pour les rituels d'Atinkindoudou et les assemblées dominicales.",
      vendeurNom: "Hounnon Mahugnon DOSSOU",
      vendeurGrade: "Hounnon",
      vendeurPhoto: "https://images.unsplash.com/photo-1522075469751-3a6694fb2f61?w=400&auto=format&fit=crop&q=80",
      lignee: "Lignée Mantinkpon ò",
      estCertifie: true,
      nbProduitsVendus: 84,
      nbClients: 69,
      tauxAvisPositifs: 98,
      stock: 20,
      delaiLivraison: "Livraison locale 48h",
    },
    {
      id: "prod-4",
      titre: "Manuel des Rituels d'Atinkindoudou (PDF Téléchargeable)",
      type: "document",
      categorie: "Documents & Grimoires",
      prixFCFA: 5000,
      imageUrl: "https://images.unsplash.com/photo-1544716278-ca5e3f4abd8c?w=800&auto=format&fit=crop&q=80",
      description: "Guide méthodologique des prières et invocations matinales sous le courant Thron kpeto deka alafia.",
      vendeurNom: "Hounnon Ayikodji MONSIA",
      vendeurGrade: "Hounnon",
      vendeurPhoto: "https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?w=400&auto=format&fit=crop&q=80",
      lignee: "Lignée Mantinkpon ò",
      estCertifie: true,
      nbProduitsVendus: 210,
      nbClients: 195,
      tauxAvisPositifs: 99,
      delaiLivraison: "Téléchargement immédiat",
    },
    {
      id: "prod-5",
      titre: "Cantiques et Éloges Thron (Album MP3 Haute Définition)",
      type: "audio",
      categorie: "Audios & Chants",
      prixFCFA: 3000,
      imageUrl: "https://images.unsplash.com/photo-1511671782779-c97d3d27a1d4?w=800&auto=format&fit=crop&q=80",
      description: "12 morceaux enregistrés lors des cérémonies Yesoufifo en qualité studio 320 kbps.",
      vendeurNom: "Chœur Sacré Temple Alafia",
      vendeurGrade: "Groupe Initié",
      vendeurPhoto: "https://images.unsplash.com/photo-1566492031773-4f4e44671857?w=400&auto=format&fit=crop&q=80",
      lignee: "Lignée Mantinkpon ò",
      estCertifie: true,
      nbProduitsVendus: 340,
      nbClients: 310,
      tauxAvisPositifs: 97,
      delaiLivraison: "Téléchargement immédiat",
    },
    {
      id: "prod-6",
      titre: "Initiation aux Fondements d'Alafia (Formation Vidéo 6 Modules)",
      type: "formation",
      categorie: "Formations Initiatiques",
      prixFCFA: 25000,
      imageUrl: "https://images.unsplash.com/photo-1492684223066-81342ee5ff30?w=800&auto=format&fit=crop&q=80",
      description: "Parcours de formation en 6 modules vidéo préparant les Hounvis aux étapes d'élévation.",
      vendeurNom: "Togbé Mintoniu bo tozé",
      vendeurGrade: "Togbegan daho",
      vendeurPhoto: "https://images.unsplash.com/photo-1500648767791-00dcc994a43e?w=400&auto=format&fit=crop&q=80",
      lignee: "Lignée Mantinkpon ò",
      estCertifie: true,
      nbProduitsVendus: 56,
      nbClients: 52,
      tauxAvisPositifs: 100,
      delaiLivraison: "Accès immédiat",
    },
  ]);

  const addToCart = (product: ThronhiProduct) => {
    setCart((prev) => {
      const existing = prev.find((i) => i.product.id === product.id);
      if (existing) {
        return prev.map((i) => (i.product.id === product.id ? { ...i, qty: i.qty + 1 } : i));
      }
      return [...prev, { product, qty: 1 }];
    });
    showToast(`« ${product.titre.slice(0, 32)}… » ajouté au panier.`);
  };

  const updateCartQty = (productId: string, delta: number) => {
    setCart((prev) =>
      prev
        .map((i) => (i.product.id === productId ? { ...i, qty: i.qty + delta } : i))
        .filter((i) => i.qty > 0)
    );
  };

  const cartTotal = cart.reduce((sum, i) => sum + i.product.prixFCFA * i.qty, 0);
  const cartCommission = Math.round(cartTotal * 0.08);

  const handleCheckout = async () => {
    if (!currentUser) {
      setCartOpen(false);
      onOpenLogin?.();
      return;
    }
    if (cart.length === 0) return;

    const currentBal = currentUser.walletBalance ?? 0;
    if (currentBal < cartTotal) {
      showToast(`Solde Wallet insuffisant (${currentBal.toLocaleString("fr-FR")} FCFA disponibles).`);
      return;
    }

    const ref = `THRONHI-${Date.now()}`;
    try {
      await fetch("/api/wallet", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          type: "vente_marketplace",
          montant: cartTotal,
          reference: ref,
          description: `Commande Thronhi (${cart.length} article(s))`,
        }),
      });
    } catch {
      // fallback local si mode démo sans DB
    }

    onBalanceUpdate?.(currentBal - cartTotal);

    const newOrder: OrderRecord = {
      id: `ord-${Date.now()}`,
      reference: ref,
      date: new Date().toLocaleDateString("fr-FR"),
      itemsCount: cart.reduce((s, i) => s + i.qty, 0),
      totalFCFA: cartTotal,
      commissionFCFA: cartCommission,
      statut: "En séquestre",
    };

    setOrders((prev) => [newOrder, ...prev]);
    setCart([]);
    setCartOpen(false);
    setActiveTab("commandes");
    showToast(`Commande ${ref} validée ! Fonds protégés en séquestre.`);
  };

  const handleProductImagePick = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === "string") setNewImageUrl(reader.result);
    };
    reader.readAsDataURL(file);
  };

  const handleCreateProduct = (e: React.FormEvent) => {
    e.preventDefault();
    if (!currentUser) {
      onOpenLogin?.();
      return;
    }
    const created: ThronhiProduct = {
      id: `prod-${Date.now()}`,
      titre: newTitle.trim(),
      type: newType,
      categorie: newCategory,
      prixFCFA: Number(newPrice),
      imageUrl:
        newImageUrl ||
        "https://images.unsplash.com/photo-1607344645866-009c320c5ab8?w=800&auto=format&fit=crop&q=80",
      description: newDesc.trim(),
      vendeurNom: `${currentUser.prenom} ${currentUser.nom}`,
      vendeurGrade: currentUser.grade || "Vendeur",
      vendeurPhoto:
        currentUser.photoUrl ||
        "https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?w=400&auto=format&fit=crop&q=80",
      lignee: currentUser.lignee || "Communauté Thron",
      estCertifie: true,
      nbProduitsVendus: 0,
      nbClients: 0,
      tauxAvisPositifs: 100,
      stock: 10,
      delaiLivraison: "24h - 48h",
    };
    setProducts((prev) => [created, ...prev]);
    setShowCreateModal(false);
    setNewTitle("");
    setNewDesc("");
    setNewImageUrl("");
    setActiveTab("catalogue");
    showToast(`« ${created.titre} » est maintenant en vente sur Thronhi.`);
  };

  const boostCost = (boostAudience / 1000) * 100 * boostDays;

  const handleActivateBoost = () => {
    if (!currentUser) {
      onOpenLogin?.();
      return;
    }
    setProducts((prev) =>
      prev.map((p) => (p.id === boostProductId ? { ...p, isBoosted: true } : p))
    );
    showToast(`Boost activé (${boostCost.toLocaleString("fr-FR")} FCFA) — produit mis en tête du catalogue.`);
  };

  const effectiveSearch = (externalSearch || searchQuery).trim().toLowerCase();
  const filteredProducts = products
    .filter((p) => {
      const matchesQuery =
        !effectiveSearch ||
        p.titre.toLowerCase().includes(effectiveSearch) ||
        p.description.toLowerCase().includes(effectiveSearch) ||
        p.vendeurNom.toLowerCase().includes(effectiveSearch);
      const matchesType = selectedType === "Tous" || p.type === selectedType;
      return matchesQuery && matchesType;
    })
    .sort((a, b) => Number(Boolean(b.isBoosted)) - Number(Boolean(a.isBoosted)));

  const totalCartItems = cart.reduce((s, i) => s + i.qty, 0);

  return (
    <div className="w-full max-w-5xl mx-auto px-3 sm:px-4 py-3 space-y-4 font-sans">
      {toastMsg && (
        <div className="fixed bottom-20 md:bottom-6 left-1/2 -translate-x-1/2 z-50 bg-[#0A1628] text-white text-xs font-semibold px-4 py-2.5 rounded-full shadow-xl border border-blue-500/40 flex items-center gap-2">
          <CheckCircle2 className="w-4 h-4 text-blue-400" />
          <span>{toastMsg}</span>
        </div>
      )}

      {/* 1. EN-TÊTE THRONHI */}
      <div className="bg-white rounded-2xl p-4 sm:p-5 border border-slate-200 shadow-subtle space-y-3.5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <div className="w-10 h-10 rounded-xl bg-[#0A1628] text-white flex items-center justify-center">
              <ShoppingBag className="w-5 h-5 text-blue-400" />
            </div>
            <div>
              <h1 className="font-serif font-bold text-xl sm:text-2xl text-[#0A1628]">Thronhi</h1>
              <p className="text-xs text-slate-600">Boutique communautaire — votre argent est protégé jusqu&apos;à la livraison</p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <VoiceGuideButton
              text="Bienvenue sur la boutique Thronhi. Touchez un article pour voir ses détails, ou appuyez sur le bouton bleu Panier pour commander. Votre argent reste protégé jusqu'à ce que vous receviez votre commande."
            />
            {[
              { id: "catalogue" as const, label: "Catalogue" },
              { id: "vendeur" as const, label: "Vendre" },
              { id: "commandes" as const, label: `Commandes (${orders.length})` },
              { id: "sanctions" as const, label: "Règles 50% / 70%" },
            ].map((t) => (
              <button
                key={t.id}
                type="button"
                onClick={() => setActiveTab(t.id)}
                className={`px-3.5 py-1.5 rounded-full text-xs font-bold transition-colors cursor-pointer ${
                  activeTab === t.id
                    ? "bg-[#0A1628] text-white"
                    : "bg-slate-100 text-slate-700 hover:bg-slate-200"
                }`}
              >
                {t.label}
              </button>
            ))}

            <button
              type="button"
              onClick={() => setCartOpen(true)}
              className="px-3.5 py-1.5 rounded-full bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold flex items-center gap-1.5 cursor-pointer"
            >
              <ShoppingCart className="w-3.5 h-3.5" />
              <span>Panier ({totalCartItems})</span>
            </button>
          </div>
        </div>

        {activeTab === "catalogue" && (
          <div className="space-y-3 pt-1">
            <div className="relative">
              <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Rechercher colas, pagnes, consultations, cantiques, formations..."
                className="w-full pl-10 pr-4 py-2.5 bg-slate-50 border border-slate-200 rounded-full text-xs font-medium focus:outline-none focus:ring-2 focus:ring-blue-600/30 focus:border-blue-600"
              />
            </div>

            <div className="flex items-center gap-1.5 overflow-x-auto pb-1">
              {typesLabels.map((t) => {
                const Icon = t.icon;
                const isSelected = selectedType === t.id;
                return (
                  <button
                    key={t.id}
                    type="button"
                    onClick={() => setSelectedType(t.id)}
                    className={`flex items-center gap-1.5 px-3 py-1.5 rounded-full whitespace-nowrap text-xs font-semibold transition-colors cursor-pointer ${
                      isSelected
                        ? "bg-blue-600 text-white"
                        : "bg-slate-100 text-slate-700 hover:bg-slate-200"
                    }`}
                  >
                    <Icon className="w-3.5 h-3.5" />
                    <span>{t.label}</span>
                  </button>
                );
              })}
            </div>
          </div>
        )}
      </div>

      {/* 2. CATALOGUE */}
      {activeTab === "catalogue" && (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {filteredProducts.map((p) => {
            const isFav = wishlistIds.has(p.id);
            return (
              <div
                key={p.id}
                onClick={() => setSelectedProduct(p)}
                className={`bg-white rounded-2xl overflow-hidden border transition-all cursor-pointer flex flex-col justify-between ${
                  p.isBoosted ? "border-blue-600 shadow-sm" : "border-slate-200 hover:border-blue-400"
                }`}
              >
                <div className="relative h-44 bg-slate-100 overflow-hidden">
                  <img src={p.imageUrl} alt={p.titre} className="w-full h-full object-cover" />
                  {p.isBoosted && (
                    <span className="absolute top-2.5 left-2.5 px-2.5 py-0.5 rounded-full bg-blue-600 text-white text-[10px] font-bold flex items-center gap-1">
                      <TrendingUp className="w-3 h-3" /> En avant
                    </span>
                  )}
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      setWishlistIds((prev) => {
                        const next = new Set(prev);
                        if (next.has(p.id)) next.delete(p.id);
                        else next.add(p.id);
                        return next;
                      });
                    }}
                    className="absolute top-2.5 right-2.5 p-1.5 rounded-full bg-black/60 text-white hover:bg-black cursor-pointer"
                    aria-label="Favori"
                  >
                    <Heart className={`w-4 h-4 ${isFav ? "fill-blue-400 text-blue-400" : ""}`} />
                  </button>
                  <span className="absolute bottom-2.5 left-2.5 px-2 py-0.5 rounded-full bg-black/75 text-white text-[10px] font-semibold uppercase">
                    {p.type}
                  </span>
                </div>

                <div className="p-4 space-y-2.5 flex-1 flex flex-col justify-between">
                  <div>
                    <span className="text-[10px] font-bold text-blue-600 uppercase">{p.categorie}</span>
                    <h3 className="font-bold text-sm text-[#0A1628] line-clamp-2 mt-0.5">{p.titre}</h3>
                  </div>

                  <div className="p-2 bg-slate-50 rounded-xl border border-slate-200 text-[10px] text-slate-600 space-y-1">
                    <div className="flex items-center justify-between font-bold">
                      <span className="text-[#0A1628] truncate">{p.vendeurNom}</span>
                      {p.estCertifie && (
                        <span className="text-blue-700 flex items-center gap-0.5 flex-shrink-0">
                          <CheckCircle2 className="w-3 h-3 text-blue-600" /> Certifié
                        </span>
                      )}
                    </div>
                    <div className="flex items-center justify-between text-slate-500 pt-0.5 border-t border-slate-200/70">
                      <span>{p.nbProduitsVendus} vendus</span>
                      <span>•</span>
                      <span>{p.nbClients} clients</span>
                      <span>•</span>
                      <span className="text-[#0A1628] font-bold">{p.tauxAvisPositifs}% +</span>
                    </div>
                  </div>

                  <div className="pt-2 flex items-center justify-between border-t border-slate-100 gap-2">
                    <div>
                      <span className="text-[10px] text-slate-500 block">Prix</span>
                      <span className="text-sm font-extrabold text-[#0A1628]">
                        {p.prixFCFA.toLocaleString("fr-FR")} FCFA
                      </span>
                    </div>
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        addToCart(p);
                      }}
                      className="px-3.5 py-2 rounded-full bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold transition-colors cursor-pointer"
                    >
                      + Panier
                    </button>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* 3. ESPACE VENDEUR */}
      {activeTab === "vendeur" && (
        <div className="bg-white rounded-2xl p-5 border border-slate-200 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="font-serif font-bold text-lg text-[#0A1628]">Espace Vendeur Thronhi</h2>
              <p className="text-xs text-slate-600">
                Publiez vos articles physiques, services, documents ou formations. Commission plateforme de 8% au versement.
              </p>
            </div>
            <button
              type="button"
              onClick={() => (currentUser ? setShowCreateModal(true) : onOpenLogin?.())}
              className="px-4 py-2.5 bg-blue-600 hover:bg-blue-700 text-white rounded-full text-xs font-bold flex items-center gap-1.5 cursor-pointer"
            >
              <Plus className="w-4 h-4" /> Publier un article
            </button>
          </div>

          <div className="p-4 bg-slate-50 rounded-2xl border border-slate-200 space-y-3 text-xs">
            <h3 className="font-bold text-sm text-[#0A1628]">Mettre un produit en avant (Boost)</h3>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div>
                <label className="block font-semibold text-slate-700 mb-1">Produit à booster</label>
                <select
                  value={boostProductId}
                  onChange={(e) => setBoostProductId(e.target.value)}
                  className="w-full px-3 py-2 bg-white border border-slate-200 rounded-xl"
                >
                  {products.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.titre.slice(0, 42)}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block font-semibold text-slate-700 mb-1">Audience</label>
                <select
                  value={boostAudience}
                  onChange={(e) => setBoostAudience(Number(e.target.value))}
                  className="w-full px-3 py-2 bg-white border border-slate-200 rounded-xl"
                >
                  <option value={1000}>1 000 personnes</option>
                  <option value={5000}>5 000 personnes</option>
                  <option value={10000}>10 000 personnes</option>
                </select>
              </div>
              <div>
                <label className="block font-semibold text-slate-700 mb-1">Durée</label>
                <select
                  value={boostDays}
                  onChange={(e) => setBoostDays(Number(e.target.value))}
                  className="w-full px-3 py-2 bg-white border border-slate-200 rounded-xl"
                >
                  <option value={1}>1 jour</option>
                  <option value={3}>3 jours</option>
                  <option value={7}>7 jours</option>
                </select>
              </div>
            </div>
            <div className="flex items-center justify-between pt-1">
              <span>
                Total estimé : <strong className="text-[#0A1628]">{boostCost.toLocaleString("fr-FR")} FCFA</strong>
              </span>
              <button
                type="button"
                onClick={handleActivateBoost}
                className="px-4 py-2 rounded-full bg-[#0A1628] hover:bg-blue-600 text-white font-bold cursor-pointer"
              >
                Activer le Boost
              </button>
            </div>
          </div>
        </div>
      )}

      {/* 4. MES COMMANDES */}
      {activeTab === "commandes" && (
        <div className="bg-white rounded-2xl p-5 border border-slate-200 space-y-4">
          <h2 className="font-serif font-bold text-lg text-[#0A1628]">Mes Commandes &amp; Séquestre</h2>
          {orders.length === 0 ? (
            <p className="text-xs text-slate-500 py-6 text-center">
              Vous n&apos;avez pas encore passé de commande sur Thronhi.
            </p>
          ) : (
            <div className="space-y-3">
              {orders.map((ord) => (
                <div
                  key={ord.id}
                  className="p-4 rounded-xl bg-slate-50 border border-slate-200 flex flex-wrap items-center justify-between gap-3 text-xs"
                >
                  <div className="flex items-center gap-3">
                    <Receipt className="w-5 h-5 text-blue-600" />
                    <div>
                      <p className="font-bold text-[#0A1628]">{ord.reference}</p>
                      <p className="text-slate-500">
                        {ord.date} • {ord.itemsCount} article(s)
                      </p>
                    </div>
                  </div>
                  <div className="text-right">
                    <p className="font-extrabold text-[#0A1628]">{ord.totalFCFA.toLocaleString("fr-FR")} FCFA</p>
                    <span className="px-2 py-0.5 rounded-full bg-blue-100 text-blue-800 text-[10px] font-bold">
                      {ord.statut}
                    </span>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* 5. RÈGLES 50% / 70% */}
      {activeTab === "sanctions" && (
        <div className="bg-white rounded-2xl p-5 border border-slate-200 space-y-4">
          <div className="flex items-center gap-2">
            <ShieldAlert className="w-5 h-5 text-blue-600" />
            <h2 className="font-serif font-bold text-lg text-[#0A1628]">
              Règles d&apos;Intégrité Commerciale &amp; Sanctions
            </h2>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-xs">
            <div className="p-4 rounded-xl bg-slate-50 border border-slate-200 space-y-1.5">
              <span className="px-2.5 py-0.5 rounded-full bg-slate-200 text-[#0A1628] font-bold text-[10px]">
                SEUIL 1 : 50% D&apos;AVIS NÉGATIFS
              </span>
              <h3 className="font-bold text-[#0A1628]">Suspension de la boutique</h3>
              <p className="text-slate-600 leading-relaxed">
                À 50% d&apos;avis négatifs, la boutique est suspendue jusqu&apos;à vérification et réactivation par sa lignée spirituelle.
              </p>
            </div>
            <div className="p-4 rounded-xl bg-[#0A1628] text-white space-y-1.5">
              <span className="px-2.5 py-0.5 rounded-full bg-blue-600 text-white font-bold text-[10px]">
                SEUIL 2 : 70% D&apos;AVIS NÉGATIFS
              </span>
              <h3 className="font-bold">Bannissement définitif</h3>
              <p className="text-slate-300 leading-relaxed">
                À 70% d&apos;avis négatifs, le compte vendeur est banni. Toute réouverture dépend de l&apos;Autorité Nationale Thron.
              </p>
            </div>
          </div>
        </div>
      )}

      {/* MODALE DÉTAIL PRODUIT */}
      {selectedProduct && (
        <div className="fixed inset-0 z-50 bg-black/75 flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl p-6 max-w-lg w-full border border-slate-200 space-y-4">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <span className="text-xs font-bold text-blue-600 uppercase">{selectedProduct.categorie}</span>
              <button type="button" onClick={() => setSelectedProduct(null)} className="p-1 text-slate-400 cursor-pointer">
                <X className="w-5 h-5" />
              </button>
            </div>
            <img src={selectedProduct.imageUrl} alt={selectedProduct.titre} className="w-full h-52 object-cover rounded-xl" />
            <div>
              <h3 className="font-serif font-bold text-lg text-[#0A1628]">{selectedProduct.titre}</h3>
              <p className="text-xs text-slate-600 mt-1 leading-relaxed">{selectedProduct.description}</p>
              {selectedProduct.delaiLivraison && (
                <p className="text-[11px] font-semibold text-blue-700 mt-2">
                  Livraison / Accès : {selectedProduct.delaiLivraison}
                </p>
              )}
            </div>
            <div className="p-3 rounded-xl bg-blue-50 border border-blue-100 text-xs text-[#0A1628] leading-relaxed">
              <strong>Paiement protégé :</strong> le vendeur n&apos;est payé qu&apos;après confirmation que vous avez bien reçu votre commande.
            </div>
            <div className="pt-3 border-t border-slate-100 flex flex-wrap items-center justify-between gap-3">
              <span className="text-lg font-extrabold text-[#0A1628]">
                {selectedProduct.prixFCFA.toLocaleString("fr-FR")} FCFA
              </span>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => {
                    addToCart(selectedProduct);
                    setSelectedProduct(null);
                  }}
                  className="min-h-[44px] px-4 py-2.5 rounded-full bg-slate-100 hover:bg-slate-200 text-[#0A1628] text-xs font-bold cursor-pointer"
                >
                  + Panier
                </button>
                <button
                  type="button"
                  onClick={() => {
                    addToCart(selectedProduct);
                    setSelectedProduct(null);
                    setCartOpen(true);
                  }}
                  className="min-h-[44px] px-5 py-2.5 rounded-full bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold cursor-pointer"
                >
                  Acheter maintenant
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* TIROIR PANIER */}
      {cartOpen && (
        <div className="fixed inset-0 z-50 bg-black/75 flex justify-end">
          <div className="w-full max-w-md bg-white h-full p-6 flex flex-col justify-between">
            <div className="flex items-center justify-between border-b border-slate-200 pb-4">
              <h3 className="font-serif font-bold text-lg text-[#0A1628]">
                Mon Panier Thronhi ({totalCartItems})
              </h3>
              <button type="button" onClick={() => setCartOpen(false)} className="p-1 text-slate-400 cursor-pointer">
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="flex-1 overflow-y-auto py-4 space-y-3">
              {cart.length === 0 ? (
                <p className="text-xs text-slate-500 text-center py-12">Votre panier est vide.</p>
              ) : (
                cart.map((item) => (
                  <div key={item.product.id} className="p-3 rounded-xl bg-slate-50 border border-slate-200 flex items-center gap-3">
                    <img src={item.product.imageUrl} alt="" className="w-14 h-14 rounded-lg object-cover" />
                    <div className="flex-1 min-w-0">
                      <p className="text-xs font-bold text-[#0A1628] truncate">{item.product.titre}</p>
                      <p className="text-xs font-extrabold text-blue-700 mt-0.5">
                        {(item.product.prixFCFA * item.qty).toLocaleString("fr-FR")} FCFA
                      </p>
                      <div className="flex items-center gap-2 mt-1.5">
                        <button
                          type="button"
                          onClick={() => updateCartQty(item.product.id, -1)}
                          className="p-1 rounded bg-white border border-slate-200 cursor-pointer"
                        >
                          <Minus className="w-3 h-3" />
                        </button>
                        <span className="text-xs font-bold">{item.qty}</span>
                        <button
                          type="button"
                          onClick={() => updateCartQty(item.product.id, 1)}
                          className="p-1 rounded bg-white border border-slate-200 cursor-pointer"
                        >
                          <Plus className="w-3 h-3" />
                        </button>
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => updateCartQty(item.product.id, -item.qty)}
                      className="p-1.5 text-slate-400 hover:text-[#0A1628] cursor-pointer"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                ))
              )}
            </div>

            <div className="border-t border-slate-200 pt-4 space-y-3 text-xs">
              <div className="flex justify-between">
                <span className="text-slate-600">Total TTC (séquestre inclus)</span>
                <strong className="text-base text-[#0A1628]">{cartTotal.toLocaleString("fr-FR")} FCFA</strong>
              </div>
              <p className="text-[11px] text-slate-500">
                Commission plateforme (8%) : {cartCommission.toLocaleString("fr-FR")} FCFA prélevée côté vendeur.
              </p>
              <button
                type="button"
                disabled={cart.length === 0}
                onClick={handleCheckout}
                className="w-full py-3 rounded-full bg-blue-600 hover:bg-blue-700 disabled:opacity-40 text-white font-bold cursor-pointer"
              >
                {currentUser ? "Confirmer et payer via Wallet" : "Se connecter pour commander"}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* MODALE CRÉATION DE PRODUIT */}
      {showCreateModal && (
        <div className="fixed inset-0 z-50 bg-black/75 flex items-center justify-center p-4">
          <form onSubmit={handleCreateProduct} className="bg-white rounded-2xl p-6 max-w-md w-full border border-slate-200 space-y-3.5 text-xs">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <h3 className="font-serif font-bold text-base text-[#0A1628]">Publier un article sur Thronhi</h3>
              <button type="button" onClick={() => setShowCreateModal(false)} className="p-1 text-slate-400 cursor-pointer">
                <X className="w-5 h-5" />
              </button>
            </div>
            <div>
              <label className="block font-semibold text-slate-700 mb-1">Type d&apos;article</label>
              <select
                value={newType}
                onChange={(e) => setNewType(e.target.value as ProductType)}
                className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl"
              >
                <option value="physique">Produit Physique</option>
                <option value="service">Service &amp; Consultation</option>
                <option value="telechargeable">Téléchargeable</option>
                <option value="document">Document PDF</option>
                <option value="video">Vidéo</option>
                <option value="audio">Audio MP3</option>
                <option value="formation">Formation</option>
              </select>
            </div>
            <div>
              <label className="block font-semibold text-slate-700 mb-1">Titre</label>
              <input
                type="text"
                value={newTitle}
                onChange={(e) => setNewTitle(e.target.value)}
                placeholder="Ex: Pagne blanc cérémoniel"
                className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl"
                required
              />
            </div>
            <div>
              <label className="block font-semibold text-slate-700 mb-1">Prix (FCFA)</label>
              <input
                type="number"
                min={100}
                value={newPrice}
                onChange={(e) => setNewPrice(Number(e.target.value))}
                className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl"
                required
              />
            </div>
            <div>
              <label className="block font-semibold text-slate-700 mb-1">Photo (facultatif)</label>
              <input type="file" accept="image/*" onChange={handleProductImagePick} className="w-full text-xs" />
            </div>
            <div>
              <label className="block font-semibold text-slate-700 mb-1">Description</label>
              <textarea
                value={newDesc}
                onChange={(e) => setNewDesc(e.target.value)}
                rows={3}
                className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl"
                required
              />
            </div>
            <button type="submit" className="w-full py-2.5 rounded-full bg-blue-600 hover:bg-blue-700 text-white font-bold cursor-pointer">
              Mettre en vente
            </button>
          </form>
        </div>
      )}
    </div>
  );
};
