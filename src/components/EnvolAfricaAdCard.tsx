"use client";

import React, { useEffect, useRef } from "react";
import { ExternalLink, Megaphone } from "lucide-react";

export interface EnvolAfricaAd {
  id: string;
  advertiser_name: string;
  title: string;
  description?: string | null;
  cta_label?: string | null;
  target_url: string;
  image_url?: string | null;
  video_url?: string | null;
  placement?: string;
}

export const EnvolAfricaAdCard: React.FC<{
  ad: EnvolAfricaAd;
  variant?: "togoun" | "tognon";
}> = ({ ad, variant = "togoun" }) => {
  const trackedRef = useRef(false);

  useEffect(() => {
    if (trackedRef.current || !ad?.id) return;
    trackedRef.current = true;
    fetch("/api/ads/envol", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ id: ad.id, event: "impression" }),
    }).catch(() => {});
  }, [ad?.id]);

  const handleClick = () => {
    fetch("/api/ads/envol", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ id: ad.id, event: "click" }),
    }).catch(() => {});
  };

  if (variant === "tognon") {
    return (
      <div className="relative w-full h-full bg-[#090A0F] text-white flex flex-col justify-end overflow-hidden">
        {ad.video_url ? (
          <video
            src={ad.video_url}
            autoPlay
            loop
            muted
            playsInline
            className="absolute inset-0 w-full h-full object-cover"
          />
        ) : ad.image_url ? (
          <img
            src={ad.image_url}
            alt={ad.title}
            className="absolute inset-0 w-full h-full object-cover"
          />
        ) : (
          <div className="absolute inset-0 bg-gradient-to-b from-[#0A1628] via-[#090A0F] to-black" />
        )}
        <div className="absolute inset-0 bg-gradient-to-t from-black/90 via-black/30 to-transparent" />
        <div className="relative z-10 p-5 pb-24 max-w-md space-y-2.5">
          <div className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-white/15 backdrop-blur-md border border-white/20 text-[10px] font-bold uppercase tracking-wider text-blue-200">
            <Megaphone className="w-3 h-3" />
            <span>Sponsorisé • Envol Africa Ads</span>
          </div>
          <p className="text-xs font-bold text-slate-300">{ad.advertiser_name}</p>
          <h3 className="text-lg font-extrabold leading-snug text-white">{ad.title}</h3>
          {ad.description && (
            <p className="text-xs text-slate-200 line-clamp-3">{ad.description}</p>
          )}
          <a
            href={ad.target_url}
            target="_blank"
            rel="noopener noreferrer sponsored"
            onClick={handleClick}
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-full bg-blue-600 hover:bg-blue-500 text-white text-xs font-black shadow-lg transition-colors"
          >
            <span>{ad.cta_label || "En savoir plus"}</span>
            <ExternalLink className="w-3.5 h-3.5" />
          </a>
        </div>
      </div>
    );
  }

  // Variant Togoun (style Google AdSense propre intégré au flux)
  return (
    <article className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden">
      <div className="px-4 py-2.5 border-b border-slate-100 flex items-center justify-between gap-2 bg-slate-50/80">
        <div className="flex items-center gap-2 min-w-0">
          <span className="w-7 h-7 rounded-full bg-[#0A1628] text-white flex items-center justify-center flex-shrink-0">
            <Megaphone className="w-3.5 h-3.5" />
          </span>
          <div className="min-w-0">
            <p className="text-xs font-bold text-slate-900 truncate">{ad.advertiser_name}</p>
            <p className="text-[10px] font-semibold text-blue-700">Sponsorisé • Envol Africa Ads</p>
          </div>
        </div>
        <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-slate-200/80 text-slate-600 uppercase tracking-wider">
          Annonce
        </span>
      </div>

      {ad.video_url ? (
        <div className="bg-black max-h-[420px] overflow-hidden">
          <video src={ad.video_url} controls playsInline muted className="w-full max-h-[420px] object-contain" />
        </div>
      ) : ad.image_url ? (
        <a href={ad.target_url} target="_blank" rel="noopener noreferrer sponsored" onClick={handleClick}>
          <img
            src={ad.image_url}
            alt={ad.title}
            className="w-full max-h-[380px] object-cover"
          />
        </a>
      ) : null}

      <div className="p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="min-w-0">
          <h4 className="text-sm font-extrabold text-slate-900 leading-snug">{ad.title}</h4>
          {ad.description && (
            <p className="text-xs text-slate-600 mt-1 line-clamp-2">{ad.description}</p>
          )}
        </div>
        <a
          href={ad.target_url}
          target="_blank"
          rel="noopener noreferrer sponsored"
          onClick={handleClick}
          className="inline-flex items-center justify-center gap-1.5 px-4 py-2 rounded-full bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold whitespace-nowrap transition-colors flex-shrink-0"
        >
          <span>{ad.cta_label || "En savoir plus"}</span>
          <ExternalLink className="w-3.5 h-3.5" />
        </a>
      </div>
    </article>
  );
};
