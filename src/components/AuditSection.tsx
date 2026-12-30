import {useMemo, useState} from 'react';
import {Check, Code2, Copy, Loader2, Sparkles} from 'lucide-react';
import type {AuditCategory, AuditItem, AuditStatus, RooferClient} from '../types';
import {AUDIT_STATUS_LABELS, buildRoofingSchemaJsonLd} from '../lib/roofingPresets';

interface AuditSectionProps {
  client: RooferClient;
  items: AuditItem[];
  onUpdateItem: (
    itemId: string,
    updates: {status: AuditStatus; profileUrl: string; note: string}
  ) => Promise<void>;
}

const CATEGORY_META: Array<{key: AuditCategory; title: string; subtitle: string}> = [
  {key: 'gbp', title: 'Fiche Google Business Profile', subtitle: 'Fondamentaux locaux et conversion appels'},
  {key: 'annuaire', title: 'Annuaires français & cohérence NAP', subtitle: 'Nom, adresse et téléphone identiques partout'},
  {key: 'site', title: 'Signaux SEO local sur le site web', subtitle: 'Données structurées et maillage communal'},
];

const STATUS_STYLE: Record<AuditStatus, string> = {
  a_faire: 'text-[#64748B]',
  en_cours: 'text-[#1E3A5F]',
  valide: 'text-[#16A34A]',
  incoherence: 'text-[#DC2626]',
};

interface AdviceItem {
  priority: string;
  title: string;
  explanation: string;
}

export function AuditSection({client, items, onUpdateItem}: AuditSectionProps) {
  const [activeCategory, setActiveCategory] = useState<'all' | AuditCategory>('all');
  const [expandedId, setExpandedId] = useState<string | null>(null);
  const [draftUrls, setDraftUrls] = useState<Record<string, string>>({});
  const [draftNotes, setDraftNotes] = useState<Record<string, string>>({});
  const [savingId, setSavingId] = useState<string | null>(null);
  const [copiedSchema, setCopiedSchema] = useState(false);

  const [advice, setAdvice] = useState<AdviceItem[]>([]);
  const [loadingAdvice, setLoadingAdvice] = useState(false);
  const [adviceError, setAdviceError] = useState<string | null>(null);

  const doneCount = useMemo(() => items.filter((i) => i.status === 'valide').length, [items]);
  const issueCount = useMemo(() => items.filter((i) => i.status === 'incoherence').length, [items]);
  const completionPct = items.length > 0 ? Math.round((doneCount / items.length) * 100) : 0;

  const schemaCode = useMemo(() => buildRoofingSchemaJsonLd(client), [client]);

  const missingLabels = useMemo(
    () => items.filter((i) => i.status !== 'valide').map((i) => `${i.label} (${AUDIT_STATUS_LABELS[i.status]})`),
    [items]
  );

  const handleGenerateAdvice = async () => {
    if (missingLabels.length === 0) return;
    setLoadingAdvice(true);
    setAdviceError(null);
    try {
      const res = await fetch('/api/ai/audit-advice', {
        method: 'POST',
        headers: {'Content-Type': 'application/json'},
        body: JSON.stringify({
          companyName: client.name,
          city: client.city,
          services: client.services,
          missingItems: missingLabels,
        }),
      });
      const data = (await res.json()) as {actions?: AdviceItem[]; error?: string};
      if (!res.ok) {
        setAdviceError(data.error || 'Impossible de générer le plan d’action.');
        return;
      }
      setAdvice(data.actions || []);
    } catch {
      setAdviceError('Erreur réseau lors de la génération des conseils.');
    } finally {
      setLoadingAdvice(false);
    }
  };

  const handleStatusChange = async (item: AuditItem, nextStatus: AuditStatus) => {
    setSavingId(item.id);
    try {
      await onUpdateItem(item.id, {
        status: nextStatus,
        profileUrl: draftUrls[item.id] ?? item.profileUrl,
        note: draftNotes[item.id] ?? item.note,
      });
    } finally {
      setSavingId(null);
    }
  };

  const handleSaveDetails = async (item: AuditItem) => {
    setSavingId(item.id);
    try {
      await onUpdateItem(item.id, {
        status: item.status,
        profileUrl: draftUrls[item.id] ?? item.profileUrl,
        note: draftNotes[item.id] ?? item.note,
      });
      setExpandedId(null);
    } finally {
      setSavingId(null);
    }
  };

  const handleCopySchema = async () => {
    const snippet = `<script type="application/ld+json">\n${schemaCode}\n</script>`;
    await navigator.clipboard.writeText(snippet);
    setCopiedSchema(true);
    setTimeout(() => setCopiedSchema(false), 2000);
  };

  const visibleGroups =
    activeCategory === 'all'
      ? CATEGORY_META
      : CATEGORY_META.filter((c) => c.key === activeCategory);

  return (
    <div className="space-y-6">
      {/* Progression réelle */}
      <div className="bg-white border border-[#E2E8F0] rounded-xl p-5">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <p className="text-xs font-medium text-[#64748B]">Avancement réel de la checklist</p>
            <div className="flex items-baseline gap-3 mt-1">
              <span className="font-display text-3xl font-bold text-[#0F172A] tabular-nums">
                {completionPct} %
              </span>
              <span className="text-sm text-[#475569] tabular-nums">
                {doneCount} / {items.length} points validés
                {issueCount > 0 ? ` · ${issueCount} incohérence${issueCount > 1 ? 's' : ''} NAP` : ''}
              </span>
            </div>
          </div>

          <button
            type="button"
            onClick={() => void handleGenerateAdvice()}
            disabled={loadingAdvice || missingLabels.length === 0}
            className="inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-lg bg-[#1E3A5F] text-white text-sm font-medium hover:bg-[#152B47] disabled:opacity-50 transition-colors whitespace-nowrap shrink-0 cursor-pointer min-h-[42px]"
          >
            {loadingAdvice ? (
              <Loader2 className="w-4 h-4 animate-spin" />
            ) : (
              <Sparkles className="w-4 h-4" />
            )}
            Plan d’action priorisé
          </button>
        </div>

        <div className="w-full h-2 bg-[#E2E8F0] rounded-full overflow-hidden mt-4">
          <div
            className="h-full bg-[#1E3A5F] transition-all duration-300"
            style={{width: `${completionPct}%`}}
          />
        </div>

        {adviceError && <p className="text-xs text-[#DC2626] mt-3">{adviceError}</p>}

        {advice.length > 0 && (
          <div className="mt-5 pt-5 border-t border-[#E2E8F0] grid grid-cols-1 md:grid-cols-2 gap-4">
            {advice.map((action, idx) => (
              <div key={`${action.title}-${idx}`} className="bg-[#F8FAFC] border border-[#E2E8F0] rounded-lg p-3.5">
                <p className="text-xs font-medium text-[#1E3A5F]">
                  Priorité {action.priority.toLowerCase()}
                </p>
                <p className="text-sm font-semibold text-[#0F172A] mt-1">{action.title}</p>
                <p className="text-xs text-[#475569] mt-1 leading-relaxed">{action.explanation}</p>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Filtre par catégorie */}
      <div className="flex items-center gap-1 p-1 bg-[#E2E8F0]/70 rounded-lg overflow-x-auto w-fit max-w-full">
        {[
          {key: 'all' as const, label: 'Tout'},
          {key: 'gbp' as const, label: 'Fiche Google'},
          {key: 'annuaire' as const, label: 'Annuaires NAP'},
          {key: 'site' as const, label: 'Site web'},
        ].map((tab) => (
          <button
            key={tab.key}
            type="button"
            onClick={() => setActiveCategory(tab.key)}
            className={`px-3 py-1.5 text-xs font-medium rounded-md whitespace-nowrap shrink-0 cursor-pointer min-h-[34px] ${
              activeCategory === tab.key
                ? 'bg-white text-[#0F172A] shadow-sm'
                : 'text-[#475569] hover:text-[#0F172A]'
            }`}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {/* Groupes de checklist */}
      {visibleGroups.map((group) => {
        const groupItems = items.filter((i) => i.category === group.key);
        return (
          <section key={group.key} className="bg-white border border-[#E2E8F0] rounded-xl overflow-hidden">
            <div className="px-5 py-4 border-b border-[#E2E8F0] bg-[#F8FAFC]">
              <h3 className="font-display text-sm font-semibold text-[#0F172A]">{group.title}</h3>
              <p className="text-xs text-[#64748B] mt-0.5">{group.subtitle}</p>
            </div>
            <ul className="divide-y divide-[#E2E8F0]">
              {groupItems.map((item) => {
                const isExpanded = expandedId === item.id;
                const urlValue = draftUrls[item.id] ?? item.profileUrl;
                const noteValue = draftNotes[item.id] ?? item.note;
                return (
                  <li key={item.id} className="p-4 sm:px-5">
                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                      <button
                        type="button"
                        onClick={() => setExpandedId(isExpanded ? null : item.id)}
                        className="text-left flex-1 min-w-0 cursor-pointer"
                      >
                        <p className="text-sm font-semibold text-[#0F172A]">{item.label}</p>
                        <p className="text-xs text-[#64748B] mt-0.5">{item.description}</p>
                        {(item.profileUrl || item.note) && !isExpanded && (
                          <p className="text-xs text-[#1E3A5F] mt-1 truncate">
                            {item.profileUrl ? item.profileUrl : item.note}
                          </p>
                        )}
                      </button>

                      <div className="flex items-center gap-2 shrink-0">
                        <select
                          aria-label={`État de ${item.label}`}
                          value={item.status}
                          disabled={savingId === item.id}
                          onChange={(e) => void handleStatusChange(item, e.target.value as AuditStatus)}
                          className={`text-xs font-medium px-3 py-2 rounded-lg border border-[#CBD5E1] bg-white cursor-pointer min-h-[38px] focus:outline-none focus:ring-2 focus:ring-[#1E3A5F]/20 ${STATUS_STYLE[item.status]}`}
                        >
                          <option value="a_faire">À faire</option>
                          <option value="en_cours">En cours</option>
                          <option value="valide">Validé</option>
                          <option value="incoherence">Incohérence NAP</option>
                        </select>
                        <button
                          type="button"
                          onClick={() => setExpandedId(isExpanded ? null : item.id)}
                          className="text-xs font-medium text-[#475569] hover:text-[#0F172A] px-2.5 py-2 rounded-lg hover:bg-[#F1F5F9] cursor-pointer whitespace-nowrap min-h-[38px]"
                        >
                          {isExpanded ? 'Fermer' : 'Détails'}
                        </button>
                      </div>
                    </div>

                    {isExpanded && (
                      <div className="mt-4 pt-4 border-t border-[#E2E8F0] grid grid-cols-1 sm:grid-cols-2 gap-3">
                        <div>
                          <label className="block text-xs font-medium text-[#475569] mb-1">
                            URL de la fiche / page vérifiée
                          </label>
                          <input
                            type="text"
                            value={urlValue}
                            onChange={(e) =>
                              setDraftUrls((prev) => ({...prev, [item.id]: e.target.value}))
                            }
                            placeholder="https://www.pagesjaunes.fr/..."
                            className="w-full px-3 py-2 text-xs border border-[#CBD5E1] rounded-lg focus:outline-none focus:ring-2 focus:ring-[#1E3A5F]/20"
                          />
                        </div>
                        <div>
                          <label className="block text-xs font-medium text-[#475569] mb-1">
                            Observation / action à faire
                          </label>
                          <input
                            type="text"
                            value={noteValue}
                            onChange={(e) =>
                              setDraftNotes((prev) => ({...prev, [item.id]: e.target.value}))
                            }
                            placeholder="Ex. : Ancien numéro affiché, demande de modif envoyée."
                            className="w-full px-3 py-2 text-xs border border-[#CBD5E1] rounded-lg focus:outline-none focus:ring-2 focus:ring-[#1E3A5F]/20"
                          />
                        </div>
                        <div className="sm:col-span-2 flex justify-end">
                          <button
                            type="button"
                            onClick={() => void handleSaveDetails(item)}
                            disabled={savingId === item.id}
                            className="px-4 py-2 rounded-lg bg-[#1E3A5F] text-white text-xs font-medium hover:bg-[#152B47] cursor-pointer min-h-[38px]"
                          >
                            {savingId === item.id ? 'Enregistrement…' : 'Enregistrer la note'}
                          </button>
                        </div>
                      </div>
                    )}
                  </li>
                );
              })}
            </ul>
          </section>
        );
      })}

      {/* Générateur Schema.org RoofingContractor */}
      <section className="bg-white border border-[#E2E8F0] rounded-xl p-5">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h3 className="font-display text-base font-semibold text-[#0F172A] flex items-center gap-2">
              <Code2 className="w-4 h-4 text-[#1E3A5F]" />
              Données structurées Schema.org (`RoofingContractor`)
            </h3>
            <p className="text-xs text-[#64748B] mt-0.5">
              À coller dans le &lt;head&gt; du site web du couvreur pour renforcer les signaux locaux Google.
            </p>
          </div>
          <button
            type="button"
            onClick={() => void handleCopySchema()}
            className="inline-flex items-center justify-center gap-1.5 px-3.5 py-2 rounded-lg border border-[#CBD5E1] text-xs font-medium text-[#0F172A] hover:bg-[#F1F5F9] cursor-pointer whitespace-nowrap min-h-[38px]"
          >
            {copiedSchema ? <Check className="w-4 h-4 text-[#16A34A]" /> : <Copy className="w-4 h-4" />}
            {copiedSchema ? 'Copié' : 'Copier la balise'}
          </button>
        </div>
        <pre className="mt-4 p-4 bg-[#0F172A] text-[#E2E8F0] text-xs font-mono rounded-lg overflow-x-auto leading-relaxed">
          {`<script type="application/ld+json">\n${schemaCode}\n</script>`}
        </pre>
      </section>
    </div>
  );
}
