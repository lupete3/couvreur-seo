import {Printer} from 'lucide-react';
import type {AuditItem, GooglePostDraft, LoggedReview, RooferClient, UserProfile} from '../types';
import {AUDIT_STATUS_LABELS} from '../lib/roofingPresets';

interface ReportViewProps {
  client: RooferClient;
  profile: UserProfile | null;
  auditItems: AuditItem[];
  reviews: LoggedReview[];
  posts: GooglePostDraft[];
}

export function ReportView({client, profile, auditItems, reviews, posts}: ReportViewProps) {
  const doneCount = auditItems.filter((i) => i.status === 'valide').length;
  const pct = auditItems.length > 0 ? Math.round((doneCount / auditItems.length) * 100) : 0;
  const pendingItems = auditItems.filter((i) => i.status !== 'valide').slice(0, 8);
  const repliedCount = reviews.filter((r) => r.replyStatus === 'repondu').length;
  const publishedPosts = posts.filter((p) => p.status === 'publie').length;
  const dateLabel = new Intl.DateTimeFormat('fr-FR', {month: 'long', year: 'numeric'}).format(
    new Date()
  );

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between gap-3 no-print">
        <p className="text-sm text-[#475569]">
          Aperçu prêt à envoyer en PDF via l’impression navigateur (« Enregistrer au format PDF »).
        </p>
        <button
          type="button"
          onClick={() => window.print()}
          className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg bg-[#1E3A5F] text-white text-sm font-semibold hover:bg-[#152B47] cursor-pointer whitespace-nowrap min-h-[42px]"
        >
          <Printer className="w-4 h-4" />
          Imprimer / Export PDF
        </button>
      </div>

      <article className="bg-white border border-[#E2E8F0] rounded-xl p-6 sm:p-10 space-y-8 print-full">
        {/* En-tête rapport marque blanche */}
        <header className="flex flex-col sm:flex-row sm:items-start justify-between gap-4 pb-6 border-b border-[#E2E8F0]">
          <div>
            <p className="text-xs font-medium text-[#1E3A5F]">
              Rapport mensuel SEO local & avis Google Maps · {dateLabel}
            </p>
            <h2 className="font-display text-2xl sm:text-3xl font-bold text-[#0F172A] mt-1">
              {client.name}
            </h2>
            <p className="text-sm text-[#475569] mt-1">
              {client.address || `${client.postalCode} ${client.city}`.trim()}
              {client.phone ? ` · ${client.phone}` : ''}
            </p>
          </div>
          <div className="sm:text-right text-xs text-[#64748B]">
            <p className="font-semibold text-[#0F172A] text-sm">
              {profile?.agencyName || 'ToitLocal Freelance'}
            </p>
            {profile?.displayName && <p>{profile.displayName}</p>}
            {profile?.email && <p>{profile.email}</p>}
            {profile?.phone && <p className="tabular-nums">{profile.phone}</p>}
          </div>
        </header>

        {/* Indicateurs clés */}
        <section className="grid grid-cols-2 sm:grid-cols-4 gap-4">
          <div className="border border-[#E2E8F0] rounded-lg p-4">
            <p className="text-xs text-[#64748B]">Note Google</p>
            <p className="font-display text-2xl font-bold text-[#0F172A] mt-1 tabular-nums">
              {client.manualRating > 0 ? `${client.manualRating.toFixed(1).replace('.', ',')} / 5` : '—'}
            </p>
          </div>
          <div className="border border-[#E2E8F0] rounded-lg p-4">
            <p className="text-xs text-[#64748B]">Avis Google</p>
            <p className="font-display text-2xl font-bold text-[#0F172A] mt-1 tabular-nums">
              {client.manualReviewCount}
            </p>
          </div>
          <div className="border border-[#E2E8F0] rounded-lg p-4">
            <p className="text-xs text-[#64748B]">Checklist SEO</p>
            <p className="font-display text-2xl font-bold text-[#0F172A] mt-1 tabular-nums">
              {pct} %
            </p>
          </div>
          <div className="border border-[#E2E8F0] rounded-lg p-4">
            <p className="text-xs text-[#64748B]">Posts publiés</p>
            <p className="font-display text-2xl font-bold text-[#0F172A] mt-1 tabular-nums">
              {publishedPosts}
            </p>
          </div>
        </section>

        {/* Actions restantes */}
        <section className="space-y-3">
          <h3 className="font-display text-base font-semibold text-[#0F172A]">
            Points d’optimisation prioritaires ({pendingItems.length} affichés)
          </h3>
          {pendingItems.length === 0 ? (
            <p className="text-sm text-[#16A34A]">
              Tous les points de la checklist SEO local et des annuaires français sont validés.
            </p>
          ) : (
            <table className="w-full text-left border-collapse text-sm">
              <thead>
                <tr className="border-b border-[#E2E8F0] text-xs text-[#64748B]">
                  <th className="py-2 pr-4">Point vérifié</th>
                  <th className="py-2 px-2">État</th>
                  <th className="py-2 pl-2">Remarque</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E2E8F0]">
                {pendingItems.map((item) => (
                  <tr key={item.id}>
                    <td className="py-2.5 pr-4 font-medium text-[#0F172A]">{item.label}</td>
                    <td className="py-2.5 px-2 text-xs text-[#475569] whitespace-nowrap">
                      {AUDIT_STATUS_LABELS[item.status]}
                    </td>
                    <td className="py-2.5 pl-2 text-xs text-[#64748B]">
                      {item.note || 'Action planifiée'}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </section>

        {/* Suivi avis */}
        <section className="pt-4 border-t border-[#E2E8F0] text-sm text-[#475569]">
          <h3 className="font-display text-base font-semibold text-[#0F172A] mb-2">
            Synthèse de la gestion des avis
          </h3>
          <p className="tabular-nums">
            {reviews.length} avis suivis dans le dossier · {repliedCount} marqués comme répondus · Objectif de note : {client.targetRating.toFixed(1).replace('.', ',')} / 5.
          </p>
          {client.notes && (
            <p className="mt-3 text-xs text-[#64748B]">
              <strong>Note consultant :</strong> {client.notes}
            </p>
          )}
        </section>
      </article>
    </div>
  );
}
