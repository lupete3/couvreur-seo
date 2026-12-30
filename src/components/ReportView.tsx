import {Printer} from 'lucide-react';
import type {
  AuditItem,
  GooglePostDraft,
  KeywordGridEntry,
  LoggedReview,
  ReviewSnapshot,
  RooferClient,
  UserProfile,
} from '../types';
import {AUDIT_STATUS_LABELS, formatMonthKeyLabel} from '../lib/roofingPresets';

interface ReportViewProps {
  client: RooferClient;
  profile: UserProfile | null;
  auditItems: AuditItem[];
  reviews: LoggedReview[];
  posts: GooglePostDraft[];
  snapshots: ReviewSnapshot[];
  keywords: KeywordGridEntry[];
}

export function ReportView({
  client,
  profile,
  auditItems,
  reviews,
  posts,
  snapshots,
  keywords,
}: ReportViewProps) {
  const doneCount = auditItems.filter((i) => i.status === 'valide').length;
  const pct = auditItems.length > 0 ? Math.round((doneCount / auditItems.length) * 100) : 0;
  const pendingItems = auditItems.filter((i) => i.status !== 'valide').slice(0, 8);
  const repliedCount = reviews.filter((r) => r.replyStatus === 'repondu').length;
  const publishedPosts = posts.filter((p) => p.status === 'publie').length;
  const dateLabel = new Intl.DateTimeFormat('fr-FR', {month: 'long', year: 'numeric'}).format(
    new Date()
  );
  const recentSnapshots = [...snapshots]
    .sort((a, b) => a.monthKey.localeCompare(b.monthKey))
    .slice(-6);
  const snapDelta =
    recentSnapshots.length >= 2
      ? recentSnapshots[recentSnapshots.length - 1].reviewCount - recentSnapshots[0].reviewCount
      : null;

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

        {/* Évolution mensuelle des avis */}
        {recentSnapshots.length > 0 && (
          <section className="pt-4 border-t border-[#E2E8F0] space-y-3">
            <div className="flex flex-wrap items-baseline justify-between gap-2">
              <h3 className="font-display text-base font-semibold text-[#0F172A]">
                Évolution mensuelle des avis
              </h3>
              {snapDelta !== null && (
                <span className="text-xs font-medium text-[#16A34A] tabular-nums">
                  Variation sur la période : {snapDelta > 0 ? `+${snapDelta}` : snapDelta} avis
                </span>
              )}
            </div>
            <table className="w-full text-left border-collapse text-sm">
              <thead>
                <tr className="border-b border-[#E2E8F0] text-xs text-[#64748B]">
                  <th className="py-2 pr-4">Mois</th>
                  <th className="py-2 px-2 text-right">Note Google</th>
                  <th className="py-2 px-2 text-right">Total avis</th>
                  <th className="py-2 pl-2">Remarque</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E2E8F0]">
                {recentSnapshots.map((s) => (
                  <tr key={s.id}>
                    <td className="py-2 pr-4 font-medium text-[#0F172A] whitespace-nowrap">
                      {formatMonthKeyLabel(s.monthKey)}
                    </td>
                    <td className="py-2 px-2 text-right tabular-nums">
                      {s.rating > 0 ? `${s.rating.toFixed(1).replace('.', ',')} / 5` : '—'}
                    </td>
                    <td className="py-2 px-2 text-right tabular-nums font-medium text-[#0F172A]">
                      {s.reviewCount}
                    </td>
                    <td className="py-2 pl-2 text-xs text-[#64748B]">{s.note || '—'}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </section>
        )}

        {/* Positions locales suivies */}
        {keywords.length > 0 && (
          <section className="pt-4 border-t border-[#E2E8F0] space-y-3">
            <h3 className="font-display text-base font-semibold text-[#0F172A]">
              Positions locales suivies (grille 3×3 Google Maps)
            </h3>
            <table className="w-full text-left border-collapse text-sm">
              <thead>
                <tr className="border-b border-[#E2E8F0] text-xs text-[#64748B]">
                  <th className="py-2 pr-4">Mot-clé local</th>
                  <th className="py-2 px-2 text-right">Rang moyen</th>
                  <th className="py-2 px-2 text-right">Zones Top 3</th>
                  <th className="py-2 pl-2 text-right">Dernier relevé</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E2E8F0]">
                {keywords.map((kw) => {
                  const valid = kw.ranks.filter((r) => r >= 1 && r <= 100);
                  const top3 = valid.filter((r) => r <= 3).length;
                  const avg =
                    valid.length > 0
                      ? (valid.reduce((sum, r) => sum + r, 0) / valid.length)
                          .toFixed(1)
                          .replace('.', ',')
                      : null;
                  return (
                    <tr key={kw.id}>
                      <td className="py-2 pr-4 font-medium text-[#0F172A]">{kw.keyword}</td>
                      <td className="py-2 px-2 text-right tabular-nums">
                        {avg ? `#${avg}` : 'NC'}
                      </td>
                      <td className="py-2 px-2 text-right tabular-nums text-[#16A34A] font-medium">
                        {top3} / 9
                      </td>
                      <td className="py-2 pl-2 text-right text-xs text-[#64748B] tabular-nums">
                        {kw.checkedDate || '—'}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </section>
        )}
      </article>
    </div>
  );
}
