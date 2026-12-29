"use client";

import React, { useState, useEffect } from "react";
import { Volume2, VolumeX } from "lucide-react";

interface VoiceGuideButtonProps {
  text: string;
  label?: string;
  variant?: "light" | "dark";
}

/**
 * Bouton d'assistance vocale universelle (accessibilité cognitive & personnes peu/non instruites)
 * Lit l'instruction à voix haute via Web Speech API (sans dépendance externe).
 */
export const VoiceGuideButton: React.FC<VoiceGuideButtonProps> = ({
  text,
  label = "Écouter",
  variant = "light",
}) => {
  const [speaking, setSpeaking] = useState(false);
  const [supported, setSupported] = useState(false);

  useEffect(() => {
    setSupported(typeof window !== "undefined" && "speechSynthesis" in window);
    return () => {
      if (typeof window !== "undefined" && "speechSynthesis" in window) {
        window.speechSynthesis.cancel();
      }
    };
  }, []);

  if (!supported) return null;

  const handleToggle = () => {
    if (typeof window === "undefined" || !("speechSynthesis" in window)) return;
    if (speaking) {
      window.speechSynthesis.cancel();
      setSpeaking(false);
      return;
    }
    window.speechSynthesis.cancel();
    const utterance = new SpeechSynthesisUtterance(text);
    utterance.lang = "fr-FR";
    utterance.rate = 0.92;
    utterance.onend = () => setSpeaking(false);
    utterance.onerror = () => setSpeaking(false);
    setSpeaking(true);
    window.speechSynthesis.speak(utterance);
  };

  return (
    <button
      type="button"
      onClick={handleToggle}
      aria-label={speaking ? "Arrêter la lecture vocale" : "Écouter l'explication de cette page"}
      className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-bold transition-colors cursor-pointer min-h-[36px] ${
        variant === "dark"
          ? speaking
            ? "bg-blue-600 text-white"
            : "bg-white/10 hover:bg-white/20 text-blue-200 border border-white/15"
          : speaking
            ? "bg-blue-600 text-white"
            : "bg-blue-50 hover:bg-blue-100 text-blue-700 border border-blue-200"
      }`}
    >
      {speaking ? <VolumeX className="w-4 h-4" /> : <Volume2 className="w-4 h-4" />}
      <span>{speaking ? "Arrêter" : label}</span>
    </button>
  );
};
