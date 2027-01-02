"use client";

import React, { useEffect, useState, useCallback } from "react";
import { Star, ShieldAlert, AlertTriangle, Send, CheckCircle2 } from "lucide-react";

interface ReviewItem {
  id: string;
  userId: string;
  userNom: string;
  userPhoto: string;
  rating: number;
  isFavorable: boolean;
  comment: string;
  createdAt: string;
}

interface ReviewSummary {
  total: number;
  avgRating: number;
  unfavorableCount: number;
  unfavorablePercent: number;
  redList: boolean;
  hcvtFlagged: boolean;
  removedAuto?: boolean;
}

interface ContentReviewsSectionProps {
  targetType: "thronhi" | "nouyin";
  targetId: string;
  isLoggedIn: boolean;
  onOpenLogin?: () => void;
  onRemovedAuto?: () => void;
}

export const ContentReviewsSection: React.FC<ContentReviewsSectionProps> = ({
  targetType,
  targetId,
  isLoggedIn,
  onOpenLogin,
  onRemovedAuto,
}) => {
  const [reviews, setReviews] = useState<ReviewItem[]>([]);
  const [summary, setSummary] = useState<ReviewSummary>({
    total: 0,
    avgRating: 5,
    unfavorableCount: 0,
    unfavorablePercent: 0,
    redList: false,
    hcvtFlagged: false,
  });
  const [rating, setRating] = useState(5);
  const [isFavorable, setIsFavorable] = useState(true);
  const [comment, setComment] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [feedback, setFeedback] = useState<string | null>(null);

  const loadReviews = useCallback(async () => {
    try {
      const res = await fetch(
        `/api/reviews?targetType=${targetType}&targetId=${encodeURIComponent(targetId)}`,
        { cache: "no-store" }
      );
      if (res.ok) {
        const data = await res.json();
        if (data?.success) {
          setReviews(Array.isArray(data.reviews) ? data.reviews : []);
          if (data.summary) setSummary(data.summary);
        }
      }
    } catch {
      // ignore
    }
  }, [targetType, targetId]);

  useEffect(() => {
    loadReviews();
  }, [loadReviews]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!isLoggedIn) {
      onOpenLogin?.();
      return;
    }
    if (!comment.trim()) return;
    setSubmitting(true);
    setFeedback(null);
    try {
      const res = await fetch("/api/reviews", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          targetType,
          targetId,
          rating,
          isFavorable,
          comment: comment.trim(),
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok || !data?.success) {
        setFeedback(data?.error || "Impossible d'enregistrer votre avis.");
        return;
      }
      setComment("");
      setFeedback("Merci ! Votre avis a été publié.");
      await loadReviews();
      if (data.moderationAction === "removed_auto_70") {
        onRemovedAuto?.();
      }
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="space-y-3 pt-3 border-t border-slate-200 text-xs">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <span className="font-bold text-[#0A1628] text-sm">
            Avis {targetType === "thronhi" ? "clients" : "des auditeurs / lecteurs"} ({summary.total})
          </span>
          {summary.total > 0 && (
            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-blue-50 text-blue-700 font-bold text-[11px]">
              <Star className="w-3 h-3 fill-blue-600 text-blue-600" /> {summary.avgRating}/5
            </span>
          )}
        </div>
        {targetType === "thronhi" && summary.redList && (
          <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-[#0A1628] text-white font-black text-[10px]">
            <ShieldAlert className="w-3 h-3 text-blue-400" /> LISTE ROUGE ({summary.unfavorablePercent}% défavorables)
          </span>
        )}
        {targetType === "thronhi" && !summary.redList && summary.hcvtFlagged && (
          <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-slate-800 text-white font-bold text-[10px]">
            <AlertTriangle className="w-3 h-3 text-blue-300" /> Signalé HCVT (50%)
          </span>
        )}
      </div>

      {/* Formulaire de dépôt d'avis */}
      <form onSubmit={handleSubmit} className="p-3 rounded-xl bg-slate-50 border border-slate-200 space-y-2.5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-1">
            {[1, 2, 3, 4, 5].map((n) => (
              <button
                key={n}
                type="button"
                onClick={() => {
                  setRating(n);
                  setIsFavorable(n >= 3);
                }}
                className="p-1 cursor-pointer"
                aria-label={`${n} étoile(s)`}
              >
                <Star
                  className={`w-4 h-4 ${
                    n <= rating ? "fill-blue-600 text-blue-600" : "text-slate-300"
                  }`}
                />
              </button>
            ))}
          </div>
          {targetType === "thronhi" && (
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={() => {
                  setIsFavorable(true);
                  if (rating < 3) setRating(4);
                }}
                className={`px-2.5 py-1 rounded-full text-[10px] font-bold cursor-pointer ${
                  isFavorable ? "bg-blue-600 text-white" : "bg-white border border-slate-200 text-slate-600"
                }`}
              >
                Favorable
              </button>
              <button
                type="button"
                onClick={() => {
                  setIsFavorable(false);
                  if (rating >= 3) setRating(2);
                }}
                className={`px-2.5 py-1 rounded-full text-[10px] font-bold cursor-pointer ${
                  !isFavorable ? "bg-[#0A1628] text-white" : "bg-white border border-slate-200 text-slate-600"
                }`}
              >
                Défavorable
              </button>
            </div>
          )}
        </div>

        <div className="flex items-center gap-2">
          <input
            type="text"
            value={comment}
            onChange={(e) => setComment(e.target.value)}
            placeholder={
              targetType === "thronhi"
                ? "Partagez votre avis sur ce produit acheté..."
                : "Donnez votre avis après écoute ou visionnage..."
            }
            className="flex-1 px-3 py-2 rounded-xl bg-white border border-slate-200 text-xs focus:outline-none focus:border-blue-600"
          />
          <button
            type="submit"
            disabled={submitting || !comment.trim()}
            className="px-3.5 py-2 rounded-xl bg-blue-600 hover:bg-blue-700 disabled:opacity-40 text-white font-bold flex items-center gap-1 cursor-pointer"
          >
            <Send className="w-3.5 h-3.5" />
            <span>Publier</span>
          </button>
        </div>
        {feedback && (
          <p className="text-[11px] font-semibold text-blue-700 flex items-center gap-1">
            <CheckCircle2 className="w-3.5 h-3.5" /> {feedback}
          </p>
        )}
      </form>

      {/* Liste des avis */}
      {reviews.length === 0 ? (
        <p className="text-[11px] text-slate-500 italic">Aucun avis pour le moment. Soyez le premier à donner votre avis.</p>
      ) : (
        <div className="space-y-2 max-h-48 overflow-y-auto pr-1">
          {reviews.map((rv) => (
            <div key={rv.id} className="p-2.5 rounded-xl bg-white border border-slate-100 space-y-1">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2 min-w-0">
                  <img src={rv.userPhoto} alt="" className="w-6 h-6 rounded-full object-cover flex-shrink-0" />
                  <span className="font-bold text-[#0A1628] truncate">{rv.userNom}</span>
                </div>
                <div className="flex items-center gap-1.5 flex-shrink-0">
                  <span className="text-[10px] font-bold text-blue-600">{"★".repeat(rv.rating)}</span>
                  {targetType === "thronhi" && (
                    <span
                      className={`px-1.5 py-0.5 rounded text-[9px] font-bold ${
                        rv.isFavorable ? "bg-blue-50 text-blue-700" : "bg-slate-900 text-white"
                      }`}
                    >
                      {rv.isFavorable ? "Favorable" : "Défavorable"}
                    </span>
                  )}
                </div>
              </div>
              <p className="text-[11px] text-slate-700 leading-relaxed">{rv.comment}</p>
            </div>
          ))}
        </div>
      )}
    </div>
  );
};
