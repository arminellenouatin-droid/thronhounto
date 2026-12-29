import type { Metadata } from "next";
import Link from "next/link";

export const metadata: Metadata = {
  title: "Politique de confidentialité et Mentions légales",
  description:
    "Protection des données personnelles sur THRON HOUNTO conformément au Code du numérique de la République du Bénin (APDP) et au RGPD.",
  alternates: {
    canonical: "/confidentialite",
  },
};

export default function ConfidentialitePage() {
  return (
    <main className="min-h-screen bg-[#F8FAFC] text-[#090A0F] py-12 px-4">
      <article className="max-w-3xl mx-auto bg-white border border-slate-200 rounded-2xl p-6 sm:p-10 shadow-card space-y-6">
        <header className="border-b border-slate-200 pb-6">
          <p className="text-xs font-bold uppercase tracking-widest text-blue-700 mb-2">
            Conformité &amp; Protection des données
          </p>
          <h1 className="font-serif text-3xl font-bold text-[#0A1628]">
            Politique de confidentialité et Mentions légales
          </h1>
          <p className="mt-2 text-sm text-slate-600">
            Cadre applicable : Livre Cinquième du Code du numérique en République du Bénin (APDP) et Règlement Général sur la Protection des Données (RGPD) pour les résidents de l&apos;Union européenne.
          </p>
        </header>

        <section className="space-y-2 text-sm text-slate-700 leading-relaxed">
          <h2 className="font-serif text-lg font-bold text-[#0A1628]">1. Données collectées</h2>
          <p>
            THRON HOUNTO applique le principe de collecte minimale. Seules les données nécessaires à la création de compte (nom, prénom, adresse email, numéro de téléphone, choix d&apos;affiliation) et au suivi comptable des transactions (grand livre sécurisé) sont enregistrées.
          </p>
        </section>

        <section className="space-y-2 text-sm text-slate-700 leading-relaxed">
          <h2 className="font-serif text-lg font-bold text-[#0A1628]">2. Sécurité des comptes et cookies</h2>
          <p>
            Les mots de passe sont chiffrés de manière irréversible côté serveur (algorithme scrypt avec sel individuel). L&apos;authentification repose exclusivement sur un cookie technique de session strictement nécessaire (`HttpOnly`, `Secure`, `SameSite=Lax`), sans traceur publicitaire tiers.
          </p>
        </section>

        <section className="space-y-2 text-sm text-slate-700 leading-relaxed">
          <h2 className="font-serif text-lg font-bold text-[#0A1628]">3. Vos droits</h2>
          <p>
            Conformément à la réglementation en vigueur (APDP Bénin et RGPD), vous disposez d&apos;un droit d&apos;accès, de rectification, de portabilité et de suppression de vos données personnelles. Toute demande peut être adressée via l&apos;administration officielle de la plateforme THRON HOUNTO.
          </p>
        </section>

        <footer className="pt-6 border-t border-slate-200 flex flex-wrap items-center justify-between gap-4 text-sm">
          <Link href="/" className="font-semibold text-blue-700 hover:underline">
            ← Retour à l&apos;application THRON HOUNTO
          </Link>
          <Link href="/a-propos" className="text-slate-600 hover:text-[#0A1628] hover:underline">
            À propos de THRON HOUNTO
          </Link>
        </footer>
      </article>
    </main>
  );
}
