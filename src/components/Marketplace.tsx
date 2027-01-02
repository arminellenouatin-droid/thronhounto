"use client";

import React, { useState, useEffect } from "react";
import { uploadFileToR2 } from "@/lib/uploadClient";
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
  SlidersHorizontal,
} from "lucide-react";
import { VoiceGuideButton } from "./VoiceGuideButton";
import { UploadProgressBar } from "./UploadProgressBar";
import { useLocaleCurrency } from "@/lib/localeCurrency";
import { ContentReviewsSection } from "./ContentReviewsSection";

export type ProductType =
  | "physique"
  | "formation"
  | "telechargeable"
  | "service"
  | "consultation"
  | "rituels";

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
    id?: string;
    role?: string;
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
  onOrdersCountChange?: (count: number) => void;
  openCartSignal?: number;
  externalSearch?: string;
  controlledTab?: "catalogue" | "vendeur" | "commandes" | "sanctions";
  onTabChange?: (tab: "catalogue" | "vendeur" | "commandes" | "sanctions") => void;
}

export const Marketplace: React.FC<MarketplaceProps> = ({
  currentUser,
  onOpenLogin,
  onBalanceUpdate,
  onCartCountChange,
  onOrdersCountChange,
  openCartSignal = 0,
  externalSearch = "",
  controlledTab,
  onTabChange,
}) => {
  const { formatPrice } = useLocaleCurrency();
  const [internalTab, setInternalTab] = useState<"catalogue" | "vendeur" | "commandes" | "sanctions">("catalogue");
  const activeTab = controlledTab ?? internalTab;
  const setActiveTab = (tab: "catalogue" | "vendeur" | "commandes" | "sanctions") => {
    setInternalTab(tab);
    onTabChange?.(tab);
  };
  const [searchQuery, setSearchQuery] = useState("");
  const [mobileSearchOpen, setMobileSearchOpen] = useState(false);
  const [mobileFilterOpen, setMobileFilterOpen] = useState(false);
  const [selectedType, setSelectedType] = useState<string>("Tous");
  const [selectedProduct, setSelectedProduct] = useState<ThronhiProduct | null>(null);

  // Panier réel & commandes
  const [cart, setCart] = useState<CartItem[]>([]);
  const [cartOpen, setCartOpen] = useState(false);
  const [checkoutMethod, setCheckoutMethod] = useState<"wallet" | "moneroo">("moneroo");
  const [isCheckingOut, setIsCheckingOut] = useState(false);
  const [checkoutError, setCheckoutError] = useState<string | null>(null);
  const [orders, setOrders] = useState<OrderRecord[]>([]);
  const [wishlistIds, setWishlistIds] = useState<Set<string>>(new Set());
  const isVisitor = currentUser?.role === "visitor";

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
  const [imageUploadProgress, setImageUploadProgress] = useState<number | null>(null);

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
    onOrdersCountChange?.(orders.length);
  }, [orders.length, onOrdersCountChange]);

  useEffect(() => {
    if (openCartSignal > 0) {
      setCartOpen(true);
    }
  }, [openCartSignal]);

  const typesLabels: { id: ProductType | "Tous"; label: string; icon: any }[] = [
    { id: "Tous", label: "Tous", icon: ShoppingBag },
    { id: "physique", label: "Physique", icon: Package },
    { id: "formation", label: "Formation", icon: GraduationCap },
    { id: "telechargeable", label: "Téléchargeable", icon: Download },
    { id: "service", label: "Service", icon: Calendar },
    { id: "consultation", label: "Consultation", icon: FileText },
    { id: "rituels", label: "Rituels", icon: TrendingUp },
  ];

  const [products, setProducts] = useState<ThronhiProduct[]>([]);
  const [myProducts, setMyProducts] = useState<(ThronhiProduct & { status?: string })[]>([]);
  const [isPublishingProduct, setIsPublishingProduct] = useState(false);

  const loadMarketplaceProducts = async () => {
    try {
      const res = await fetch("/api/marketplace", { cache: "no-store" });
      if (res.ok) {
        const data = await res.json();
        if (data?.success && Array.isArray(data.products)) {
          setProducts(data.products);
          if (data.products[0]) setBoostProductId(data.products[0].id);
        }
      }
      if (currentUser) {
        const mineRes = await fetch("/api/marketplace?mine=1", { cache: "no-store" });
        if (mineRes.ok) {
          const mineData = await mineRes.json();
          if (mineData?.success && Array.isArray(mineData.products)) {
            setMyProducts(mineData.products);
          }
        }
      }
    } catch {
      // ignore
    }
  };

  useEffect(() => {
    loadMarketplaceProducts();
  }, [currentUser]);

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

  // Sélection automatique du moyen de paiement par défaut : Wallet si solde suffisant, sinon Moneroo
  useEffect(() => {
    const bal = currentUser?.walletBalance ?? 0;
    if (bal >= cartTotal && cartTotal > 0) {
      setCheckoutMethod("wallet");
    } else {
      setCheckoutMethod("moneroo");
    }
  }, [cartTotal, currentUser?.walletBalance, cartOpen]);

  const handleCheckout = async () => {
    if (!currentUser) {
      setCartOpen(false);
      onOpenLogin?.();
      return;
    }
    if (cart.length === 0) return;

    if (checkoutMethod === "moneroo") {
      setCheckoutError(null);
      setIsCheckingOut(true);
      try {
        const res = await fetch("/api/payments/moneroo/initialize", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            amount: cartTotal,
            purpose: "marketplace",
            description: `Commande Thronhi (${cart.reduce((s, i) => s + i.qty, 0)} article(s))`,
          }),
        });
        const data = await res.json().catch(() => ({}));
        if (!res.ok || !data?.success || !data?.checkoutUrl) {
          const err = data?.error || "Impossible d'ouvrir le paiement Moneroo.";
          setCheckoutError(err);
          showToast(err);
          return;
        }
        window.location.href = data.checkoutUrl;
      } catch {
        const err = "Erreur réseau lors de la connexion à Moneroo.";
        setCheckoutError(err);
        showToast(err);
      } finally {
        setIsCheckingOut(false);
      }
      return;
    }

    const currentBal = currentUser.walletBalance ?? 0;
    if (currentBal < cartTotal) {
      setCheckoutMethod("moneroo");
      showToast(`Solde Wallet insuffisant (${formatPrice(currentBal)}). Passez par Moneroo ci-dessous.`);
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

  const handleProductImagePick = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setImageUploadProgress(1);
    try {
      const { fileUrl } = await uploadFileToR2(file, "uploads", (pct) => {
        setImageUploadProgress(pct);
      });
      setNewImageUrl(fileUrl);
      setImageUploadProgress(100);
      showToast("Téléversement terminé (100 %) !");
    } catch (err: any) {
      setImageUploadProgress(null);
      showToast(err?.message || "Erreur lors du téléversement vers R2.");
    }
  };

  const handleCreateProduct = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!currentUser) {
      onOpenLogin?.();
      return;
    }
    if (!newTitle.trim()) {
      showToast("Veuillez saisir le titre du produit.");
      return;
    }
    setIsPublishingProduct(true);
    try {
      const res = await fetch("/api/marketplace", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          titre: newTitle.trim(),
          type: newType,
          categorie: newCategory,
          prixFCFA: Number(newPrice),
          imageUrl: newImageUrl || undefined,
          description: newDesc.trim(),
          stock: 10,
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok || !data?.success) {
        showToast(data?.error || "Impossible de publier ce produit.");
        return;
      }
      setShowCreateModal(false);
      setNewTitle("");
      setNewDesc("");
      setNewImageUrl("");
      setImageUploadProgress(null);
      await loadMarketplaceProducts();
      setActiveTab("catalogue");
      showToast(`« ${newTitle.trim()} » est publié et visible sur Thronhi !`);
    } catch {
      showToast("Erreur réseau lors de la publication du produit.");
    } finally {
      setIsPublishingProduct(false);
    }
  };

  const handleToggleProductStatus = async (prodId: string, currentStatus?: string) => {
    const nextStatus = currentStatus === "paused" ? "active" : "paused";
    const res = await fetch("/api/marketplace", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ id: prodId, status: nextStatus }),
    });
    if (res.ok) {
      await loadMarketplaceProducts();
      showToast(nextStatus === "active" ? "Produit réactivé dans le catalogue." : "Produit mis en pause.");
    }
  };

  const handleDeleteProduct = async (prodId: string) => {
    if (!confirm("Supprimer définitivement ce produit du marketplace ?")) return;
    const res = await fetch(`/api/marketplace?id=${encodeURIComponent(prodId)}`, { method: "DELETE" });
    if (res.ok) {
      await loadMarketplaceProducts();
      showToast("Produit supprimé.");
    }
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

      {/* 1. EN-TÊTE THRONHI (SANS ICÔNE DEVANT LE TITRE + CONTRÔLES COMPACTS MOBILE) */}
      <div className="bg-white rounded-2xl p-4 sm:p-5 border border-slate-200 shadow-subtle space-y-3">
        <div className="flex items-center justify-between gap-2">
          <div className="min-w-0">
            <h1 className="font-serif font-bold text-xl sm:text-2xl text-[#0A1628]">Thronhi</h1>
            <p className="text-[11px] sm:text-xs text-slate-600 truncate">
              Boutique communautaire · Paiement sécurisé en séquestre
            </p>
          </div>

          {/* Boutons mobiles Recherche dépliable + Filtre (cibles 44px) */}
          {activeTab === "catalogue" && (
            <div className="flex sm:hidden items-center gap-1.5 flex-shrink-0">
              <button
                type="button"
                onClick={() => {
                  setMobileSearchOpen((o) => !o);
                  setMobileFilterOpen(false);
                }}
                className={`w-11 h-11 flex items-center justify-center rounded-full border cursor-pointer ${
                  mobileSearchOpen || searchQuery
                    ? "bg-blue-600 text-white border-blue-600"
                    : "bg-slate-100 text-[#0A1628] border-slate-200"
                }`}
                aria-label="Rechercher dans Thronhi"
              >
                <Search className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={() => {
                  setMobileFilterOpen((o) => !o);
                  setMobileSearchOpen(false);
                }}
                className={`relative w-11 h-11 flex items-center justify-center rounded-full border cursor-pointer ${
                  mobileFilterOpen || selectedType !== "Tous"
                    ? "bg-blue-600 text-white border-blue-600"
                    : "bg-slate-100 text-[#0A1628] border-slate-200"
                }`}
                aria-label="Filtrer par catégorie"
              >
                <SlidersHorizontal className="w-4 h-4" />
                {selectedType !== "Tous" && (
                  <span className="absolute top-1 right-1 w-2.5 h-2.5 rounded-full bg-[#0A1628] border border-white" />
                )}
              </button>
            </div>
          )}

          {/* Navigation Desktop (xl+) — sur mobile/tablette pilotée par la 2ᵉ ligne du Header */}
          <div className="hidden xl:flex flex-wrap items-center gap-2">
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
          <div className="space-y-2.5">
            {/* Barre de recherche : toujours visible sur sm+, dépliable sur mobile */}
            <div className={`${mobileSearchOpen ? "block" : "hidden sm:block"} relative`}>
              <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Rechercher colas, pagnes, consultations, cantiques, formations..."
                className="w-full pl-10 pr-8 py-2.5 bg-slate-50 border border-slate-200 rounded-full text-xs font-medium focus:outline-none focus:ring-2 focus:ring-blue-600/30 focus:border-blue-600"
              />
              {searchQuery && (
                <button
                  type="button"
                  onClick={() => setSearchQuery("")}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-700 cursor-pointer"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              )}
            </div>

            {/* Menu filtre mobile dépliable */}
            {mobileFilterOpen && (
              <div className="sm:hidden p-3 rounded-xl bg-slate-50 border border-slate-200 grid grid-cols-2 gap-1.5">
                {typesLabels.map((t) => {
                  const Icon = t.icon;
                  const isSelected = selectedType === t.id;
                  return (
                    <button
                      key={t.id}
                      type="button"
                      onClick={() => {
                        setSelectedType(t.id);
                        setMobileFilterOpen(false);
                      }}
                      className={`flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-bold cursor-pointer ${
                        isSelected
                          ? "bg-blue-600 text-white"
                          : "bg-white text-slate-700 border border-slate-200"
                      }`}
                    >
                      <Icon className="w-3.5 h-3.5" />
                      <span>{t.label}</span>
                    </button>
                  );
                })}
              </div>
            )}

            {/* Pilules catégories sur Desktop/Tablette (sm+) — retour à la ligne propre sans débordement à 768px */}
            <div className="hidden sm:flex flex-wrap items-center gap-1.5 pb-1 max-w-full">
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
        <div className="grid grid-cols-2 sm:grid-cols-2 lg:grid-cols-3 gap-2.5 sm:gap-4">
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
                        {formatPrice(p.prixFCFA)}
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
            {!isVisitor ? (
              <button
                type="button"
                onClick={() => (currentUser ? setShowCreateModal(true) : onOpenLogin?.())}
                className="px-4 py-2.5 bg-blue-600 hover:bg-blue-700 text-white rounded-full text-xs font-bold flex items-center gap-1.5 cursor-pointer"
              >
                <Plus className="w-4 h-4" /> Publier un article
              </button>
            ) : (
              <span className="px-3 py-1.5 rounded-full bg-slate-100 text-slate-600 text-[11px] font-bold">
                Réservé aux membres affiliés &amp; temples
              </span>
            )}
          </div>
          {isVisitor && (
            <div className="p-4 rounded-2xl bg-blue-50 border border-blue-200 text-xs text-slate-700">
              Les comptes <strong>Visiteurs</strong> ne peuvent pas publier d&apos;articles sur Thronhi. Rejoignez un temple ou une lignée pour ouvrir votre boutique vendeur.
            </div>
          )}

          {/* MES PRODUITS PUBLIÉS (ADMINISTRATION VENDEUR) */}
          <div className="space-y-3">
            <div className="flex items-center justify-between">
              <h3 className="font-bold text-sm text-[#0A1628]">
                Mes produits publiés ({myProducts.length})
              </h3>
              <span className="text-[11px] text-slate-500">Gestion directe en temps réel</span>
            </div>
            {myProducts.length === 0 ? (
              <div className="p-5 rounded-2xl bg-slate-50 border border-dashed border-slate-300 text-center text-xs text-slate-500">
                Vous n&apos;avez encore publié aucun produit. Cliquez sur « Publier un article » pour lancer votre premier produit sur Thronhi.
              </div>
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                {myProducts.map((mp) => (
                  <div
                    key={mp.id}
                    className="p-3 rounded-2xl border border-slate-200 bg-slate-50 flex items-center gap-3"
                  >
                    <img
                      src={mp.imageUrl}
                      alt={mp.titre}
                      className="w-16 h-16 rounded-xl object-cover border border-slate-200 flex-shrink-0"
                    />
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-1.5">
                        <p className="font-bold text-xs text-[#0A1628] truncate">{mp.titre}</p>
                        <span
                          className={`px-2 py-0.5 rounded-full text-[9px] font-black uppercase ${
                            mp.status === "paused"
                              ? "bg-slate-200 text-slate-700"
                              : "bg-blue-100 text-blue-800"
                          }`}
                        >
                          {mp.status === "paused" ? "Pause" : "En ligne"}
                        </span>
                      </div>
                      <p className="text-xs font-extrabold text-blue-700 mt-0.5">
                        {formatPrice(mp.prixFCFA)}
                      </p>
                      <div className="mt-2 flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => handleToggleProductStatus(mp.id, mp.status)}
                          className="px-2.5 py-1 rounded-lg bg-white border border-slate-200 hover:border-blue-500 text-[11px] font-bold text-slate-700 cursor-pointer"
                        >
                          {mp.status === "paused" ? "Réactiver" : "Mettre en pause"}
                        </button>
                        <button
                          type="button"
                          onClick={() => handleDeleteProduct(mp.id)}
                          className="px-2.5 py-1 rounded-lg bg-slate-900 hover:bg-slate-800 text-[11px] font-bold text-white cursor-pointer"
                        >
                          Supprimer
                        </button>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            )}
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
                Total estimé : <strong className="text-[#0A1628]">{formatPrice(boostCost)}</strong>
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
          <div className="bg-white rounded-2xl p-6 max-w-lg w-full border border-slate-200 space-y-4 max-h-[90vh] overflow-y-auto">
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
                {formatPrice(selectedProduct.prixFCFA)}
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

            {/* AVIS CLIENTS THRONHI + MODÉRATION AUTOMATIQUE (1/3, 50% HCVT, >50% LISTE ROUGE, 70% RETRAIT) */}
            <ContentReviewsSection
              targetType="thronhi"
              targetId={selectedProduct.id}
              isLoggedIn={Boolean(currentUser)}
              onOpenLogin={() => {
                setSelectedProduct(null);
                onOpenLogin?.();
              }}
              onRemovedAuto={() => {
                setSelectedProduct(null);
                loadMarketplaceProducts();
                showToast("Ce produit a atteint 70% d'avis défavorables et a été retiré automatiquement.");
              }}
            />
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
                        {formatPrice(item.product.prixFCFA * item.qty)}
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
                <strong className="text-base text-[#0A1628]">{formatPrice(cartTotal)}</strong>
              </div>
              <p className="text-[11px] text-slate-500">
                Commission plateforme (8%) : {formatPrice(cartCommission)} prélevée côté vendeur.
              </p>

              {/* CHOIX DU MODE DE PAIEMENT : WALLET (par défaut si solde suffisant) OU MONEROO (par défaut sinon) */}
              {currentUser && cart.length > 0 && (
                <div className="space-y-1.5">
                  <span className="block text-[10px] font-black uppercase tracking-wider text-slate-500">
                    Moyen de paiement
                  </span>
                  <div className="grid grid-cols-2 gap-2">
                    <button
                      type="button"
                      onClick={() => setCheckoutMethod("wallet")}
                      className={`p-2.5 rounded-xl border-2 text-left transition-all cursor-pointer ${
                        checkoutMethod === "wallet"
                          ? "border-blue-600 bg-blue-50 text-[#0A1628]"
                          : "border-slate-200 bg-white text-slate-600"
                      }`}
                    >
                      <span className="block font-bold text-xs">Portefeuille Wallet</span>
                      <span className="block text-[10px] text-slate-500 mt-0.5">
                        Solde : {formatPrice(currentUser.walletBalance ?? 0)}
                      </span>
                    </button>
                    <button
                      type="button"
                      onClick={() => setCheckoutMethod("moneroo")}
                      className={`p-2.5 rounded-xl border-2 text-left transition-all cursor-pointer ${
                        checkoutMethod === "moneroo"
                          ? "border-blue-600 bg-blue-50 text-[#0A1628]"
                          : "border-slate-200 bg-white text-slate-600"
                      }`}
                    >
                      <span className="block font-bold text-xs">Moneroo</span>
                      <span className="block text-[10px] text-slate-500 mt-0.5">
                        Mobile Money / Carte
                      </span>
                    </button>
                  </div>
                </div>
              )}

              {checkoutError && (
                <div className="p-3 rounded-xl bg-slate-900 text-white text-xs font-semibold">
                  {checkoutError}
                </div>
              )}

              <button
                type="button"
                disabled={cart.length === 0 || isCheckingOut}
                onClick={handleCheckout}
                className="w-full py-3 rounded-full bg-blue-600 hover:bg-blue-700 disabled:opacity-40 text-white font-bold cursor-pointer"
              >
                {!currentUser
                  ? "Se connecter pour commander"
                  : isCheckingOut
                  ? "Redirection vers Moneroo..."
                  : checkoutMethod === "moneroo"
                  ? `Payer ${formatPrice(cartTotal)} avec Moneroo`
                  : `Confirmer et payer via Wallet`}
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
                <option value="physique">Physique</option>
                <option value="formation">Formation</option>
                <option value="telechargeable">Téléchargeable</option>
                <option value="service">Service</option>
                <option value="consultation">Consultation</option>
                <option value="rituels">Rituels</option>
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
              <UploadProgressBar
                progress={imageUploadProgress}
                label="Téléversement de la photo"
                className="mt-2"
              />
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
