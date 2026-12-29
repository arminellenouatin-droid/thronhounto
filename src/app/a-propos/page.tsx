import type { Metadata } from "next";
import Link from "next/link";

export const metadata: Metadata = {
  title: "À propos de THRON HOUNTO — Courants, Lignées et Fonctionnement",
  description:
    "Présentation factuelle de THRON HOUNTO : les trois courants officiels (Alafia, Gokawodja, Vé), le fonctionnement des lignées, de Togoun thronton, Tognon et Nouyin thronton.",
  alternates: {
    canonical: "/a-propos",
  },
};

const FAQ_JSON_LD = {
  "@context": "https://schema.org",
  "@type": "FAQPage",
  mainEntity: [
    {
      "@type": "Question",
      name: "Qu'est-ce que THRON HOUNTO ?",
      acceptedAnswer: {
        "@type": "Answer",
        text: "THRON HOUNTO est une plateforme communautaire dédiée aux courants, lignées et temples Thron. Elle réunit le réseau social Togoun thronton, le fil vidéo Tognon, la médiathèque Nouyin thronton, la marketplace Thronhi, la messagerie Atinsa et les outils de gestion de lignée.",
      },
    },
    {
      "@type": "Question",
      name: "Quels sont les trois courants officiels reconnus sur la plateforme ?",
      acceptedAnswer: {
        "@type": "Answer",
        text: "La plateforme structure les lignées autour des trois courants officiels : Thron kpeto deka alafia, Thron kpeto deka gokawodja et Thron kpeto vé.",
      },
    },
    {
      "@type": "Question",
      name: "Faut-il être initié pour visiter THRON HOUNTO ?",
      acceptedAnswer: {
        "@type": "Answer",
        text: "Non. Toute personne peut consulter librement les publications publiques ou créer un compte visiteur (Agbilinon). Le rattachement à une lignée en tant que Hounvi ou Chef de lignée reste soumis à la validation du Maître spirituel concerné.",
      },
    },
  ],
};

export default function AProposPage() {
  return (
    <main className="min-h-screen bg-[#F8FAFC] text-[#090A0F] py-12 px-4">
      <script type="application/ld+json" suppressHydrationWarning>
        {JSON.stringify(FAQ_JSON_LD)}
      </script>
      <article className="max-w-3xl mx-auto bg-white border border-slate-200 rounded-2xl p-6 sm:p-10 shadow-card space-y-8">
        <header className="border-b border-slate-200 pb-6">
          <p className="text-xs font-bold uppercase tracking-widest text-blue-700 mb-2">
            Présentation officielle
          </p>
          <h1 className="font-serif text-3xl sm:text-4xl font-bold text-[#0A1628] leading-tight">
            À propos de THRON HOUNTO
          </h1>
          <p className="mt-4 text-base text-slate-700 leading-relaxed max-w-2xl">
            THRON HOUNTO est la plateforme numérique communautaire conçue pour structurer la vie des courants, lignées et temples Thron au Bénin et dans la diaspora.
          </p>
        </header>

        <section className="space-y-3">
          <h2 className="font-serif text-xl font-bold text-[#0A1628]">
            Les trois courants spirituels de référence
          </h2>
          <ul className="list-disc pl-5 space-y-2 text-sm text-slate-700 leading-relaxed">
            <li><strong>Thron kpeto deka alafia</strong> — Premier courant structuré sur la plateforme.</li>
            <li><strong>Thron kpeto deka gokawodja</strong> — Deuxième courant traditionnel majeur.</li>
            <li><strong>Thron kpeto vé</strong> — Troisième courant spirituel de la communauté Thron.</li>
          </ul>
        </section>

        <section className="space-y-3">
          <h2 className="font-serif text-xl font-bold text-[#0A1628]">
            Services accessibles sur la plateforme
          </h2>
          <ul className="list-disc pl-5 space-y-2 text-sm text-slate-700 leading-relaxed">
            <li><strong>Togoun thronton</strong> : espace de publications, d&apos;annonces cérémonielles et d&apos;échanges communautaires.</li>
            <li><strong>Tognon</strong> : fil vidéo vertical consacré aux vidéos publiées sur Togoun et aux directs en cours.</li>
            <li><strong>Nouyin thronton</strong> : médiathèque d&apos;enregistrements audio et vidéo.</li>
            <li><strong>Thronhi</strong> : espace d&apos;articles et de services proposés par des vendeurs rattachés aux lignées.</li>
            <li><strong>Lignées &amp; Arbre généalogique</strong> : suivi des affiliations (Agbilinon, Hounvi, Assi, Vidjidji, Hounnon et dignitaires).</li>
          </ul>
        </section>

        <section className="space-y-4">
          <h2 className="font-serif text-xl font-bold text-[#0A1628]">
            Questions fréquentes
          </h2>
          <div className="space-y-4 text-sm text-slate-700 leading-relaxed">
            <div>
              <h3 className="font-bold text-[#0A1628]">Faut-il être initié pour utiliser THRON HOUNTO ?</h3>
              <p className="mt-1">
                Non. La consultation publique est ouverte à tous sans connexion préalable. Un visiteur peut créer un compte <strong>Agbilinon</strong> et demander ultérieurement son rattachement à une lignée.
              </p>
            </div>
            <div>
              <h3 className="font-bold text-[#0A1628]">Comment est validée l&apos;appartenance à une lignée ?</h3>
              <p className="mt-1">
                Toute demande d&apos;affiliation en tant que membre initié (Hounvi) est transmise au Maître spirituel ou à la tête de branche indiquée, qui valide officiellement le rattachement.
              </p>
            </div>
          </div>
        </section>

        <footer className="pt-6 border-t border-slate-200 flex flex-wrap items-center justify-between gap-4 text-sm">
          <Link href="/" className="font-semibold text-blue-700 hover:underline">
            ← Retour à l&apos;application THRON HOUNTO
          </Link>
          <Link href="/confidentialite" className="text-slate-600 hover:text-[#0A1628] hover:underline">
            Confidentialité &amp; Mentions légales
          </Link>
        </footer>
      </article>
    </main>
  );
}
