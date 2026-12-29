import Link from "next/link";

export default function NotFound() {
  return (
    <main className="min-h-screen bg-[#F8FAFC] text-[#090A0F] flex items-center justify-center px-4">
      <div className="max-w-md w-full bg-white border border-slate-200 rounded-2xl p-8 shadow-card">
        <p className="text-xs font-bold uppercase tracking-widest text-blue-700 mb-2">
          Erreur 404
        </p>
        <h1 className="font-serif text-2xl font-bold text-[#0A1628] mb-3">
          Cette page n&apos;existe pas sur THRON HOUNTO
        </h1>
        <p className="text-sm text-slate-600 leading-relaxed mb-6">
          Le lien suivi est peut-être obsolète ou incomplet. Vous pouvez revenir à l&apos;accueil de la communauté ou consulter la présentation des courants Thron.
        </p>
        <div className="flex flex-wrap gap-3">
          <Link
            href="/"
            className="px-4 py-2.5 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-sm font-semibold transition-colors"
          >
            Revenir à Togoun thronton
          </Link>
          <Link
            href="/a-propos"
            className="px-4 py-2.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-[#0A1628] text-sm font-semibold transition-colors"
          >
            À propos
          </Link>
        </div>
      </div>
    </main>
  );
}
