"use client";

import React from "react";
import { CheckCircle2, UploadCloud } from "lucide-react";

interface UploadProgressBarProps {
  progress: number | null; // null = inactif, 0..99 = en cours, 100 = terminé
  label?: string;
  className?: string;
}

export const UploadProgressBar: React.FC<UploadProgressBarProps> = ({
  progress,
  label = "Téléversement",
  className = "",
}) => {
  if (progress === null) return null;

  const isDone = progress >= 100;

  return (
    <div
      role="status"
      aria-live="polite"
      className={`rounded-xl p-3 border text-xs space-y-1.5 transition-all ${
        isDone
          ? "bg-blue-50 border-blue-200 text-[#0A1628]"
          : "bg-slate-50 border-slate-200 text-[#0A1628]"
      } ${className}`}
    >
      <div className="flex items-center justify-between gap-2">
        <span className="font-bold flex items-center gap-1.5">
          {isDone ? (
            <>
              <CheckCircle2 className="w-4 h-4 text-blue-600 flex-shrink-0" />
              <span>Téléversement terminé</span>
            </>
          ) : (
            <>
              <UploadCloud className="w-4 h-4 text-blue-600 animate-pulse flex-shrink-0" />
              <span>{label} en cours…</span>
            </>
          )}
        </span>
        <span className="font-mono font-black text-blue-700">{Math.min(100, Math.max(0, progress))}%</span>
      </div>

      <div className="w-full h-2 rounded-full bg-slate-200 overflow-hidden">
        <div
          className="h-full rounded-full bg-blue-600 transition-all duration-200"
          style={{ width: `${Math.min(100, Math.max(0, progress))}%` }}
        />
      </div>
    </div>
  );
};
