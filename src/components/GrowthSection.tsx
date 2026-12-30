import {useEffect, useMemo, useState} from 'react';
import {Camera, Grid3x3, Plus, Star, Trash2, TrendingUp} from 'lucide-react';
import type {KeywordGridEntry, LivePlaceData, ReviewSnapshot, RooferClient} from '../types';
import {
  buildDefaultRoofingKeywords,
  DEFAULT_ZONE_LABELS,
  formatMonthKeyLabel,
} from '../lib/roofingPresets';

interface GrowthSectionProps {
  client: RooferClient;
  livePlaceData: LivePlaceData | null;
  snapshots: ReviewSnapshot[];
  keywords: KeywordGridEntry[];
  onUpsertSnapshot: (input: {
    monthKey: string;
    rating: number;
    reviewCount: number;
    note: string;
  }) => Promise<void>;
  onDeleteSnapshot: (snapshotId: string) => Promise<void>;
  onCreateKeyword: (input: {
    keyword: string;
    zoneLabels?: string[];
    ranks?: number[];
    checkedDate?: string;
  }) => Promise<void>;
  onUpdateKeyword: (
    keywordId: string,
    updates: {
      keyword: string;
      zoneLabels: string[];
      ranks: number[];
      checkedDate: string;
    }
  ) => Promise<void>;
  onDeleteKeyword: (keywordId: string) => Promise<void>;
}

function getRankStyle(rank: number): {
  bg: string;
  border: string;
  text: string;
  label: string;
} {
  if (rank >= 1 && rank <= 3) {
    return {
      bg: 'bg-[#F0FDF4]',
      border: 'border-[#86EFAC]',
      text: 'text-[#15803D]',
      label: 'Top 3',
    };
  }
  if (rank >= 4 && rank <= 10) {
    return {
      bg: 'bg-[#FFFBEB]',
      border: 'border-[#FCD34D]',
      text: 'text-[#B45309]',
      label: 'Top 10',
    };
  }
  if (rank >= 11 && rank <= 20) {
    return {
      bg: 'bg-[#FEF2F2]',
      border: 'border-[#FCA5A5]',
      text: 'text-[#B91C1C]',
      label: 'Pos. 11–20',
    };
  }
  return {
    bg: 'bg-[#F8FAFC]',
    border: 'border-[#CBD5E1]',
    text: 'text-[#64748B]',
    label: rank > 20 ? 'Hors top 20' : 'Non classé',
  };
}

function computeKeywordStats(ranks: number[]): {
  top3Count: number;
  rankedCount: number;
  avgRank: number | null;
} {
  const valid = ranks.filter((r) => r >= 1 && r <= 100);
  const top3Count = valid.filter((r) => r <= 3).length;
  const avgRank =
    valid.length > 0
      ? Math.round((valid.reduce((sum, r) => sum + r, 0) / valid.length) * 10) / 10
      : null;
  return {top3Count, rankedCount: valid.length, avgRank};
}

export function GrowthSection({
  client,
  livePlaceData,
  snapshots,
  keywords,
  onUpsertSnapshot,
  onDeleteSnapshot,
  onCreateKeyword,
  onUpdateKeyword,
  onDeleteKeyword,
}: GrowthSectionProps) {
  const currentMonthKey = new Date().toISOString().slice(0, 7);
  const todayIso = new Date().toISOString().slice(0, 10);

  const liveRating = livePlaceData?.rating ?? client.manualRating;
  const liveCount = livePlaceData?.userRatingCount ?? client.manualReviewCount;

  // Formulaire suivi mensuel
  const [monthKey, setMonthKey] = useState(currentMonthKey);
  const [ratingInput, setRatingInput] = useState(() =>
    liveRating > 0 ? liveRating.toFixed(1) : ''
  );
  const [countInput, setCountInput] = useState(() => String(liveCount || 0));
  const [noteInput, setNoteInput] = useState('');
  const [savingSnap, setSavingSnap] = useState(false);

  useEffect(() => {
    setRatingInput(liveRating > 0 ? liveRating.toFixed(1) : '');
    setCountInput(String(liveCount || 0));
  }, [client.id, liveRating, liveCount]);

  // État grille 3x3
  const [newKeyword, setNewKeyword] = useState('');
  const [addingKeyword, setAddingKeyword] = useState(false);
  const [activeKeywordId, setActiveKeywordId] = useState<string | null>(keywords[0]?.id ?? null);
  const [editingCellIndex, setEditingCellIndex] = useState<number | null>(null);
  const [cellZoneDraft, setCellZoneDraft] = useState('');
  const [cellRankDraft, setCellRankDraft] = useState('0');
  const [savingCell, setSavingCell] = useState(false);

  useEffect(() => {
    if (keywords.length === 0) {
      setActiveKeywordId(null);
      setEditingCellIndex(null);
      return;
    }
    if (!activeKeywordId || !keywords.some((k) => k.id === activeKeywordId)) {
      setActiveKeywordId(keywords[0].id);
      setEditingCellIndex(null);
    }
  }, [keywords, activeKeywordId]);

  const activeKeyword = useMemo(
    () => keywords.find((k) => k.id === activeKeywordId) ?? null,
    [keywords, activeKeywordId]
  );

  const sortedSnapshots = useMemo(
    () => [...snapshots].sort((a, b) => a.monthKey.localeCompare(b.monthKey)),
    [snapshots]
  );

  const snapStats = useMemo(() => {
    if (sortedSnapshots.length === 0) return null;
    const first = sortedSnapshots[0];
    const last = sortedSnapshots[sortedSnapshots.length - 1];
    const reviewDelta = last.reviewCount - first.reviewCount;
    const ratingDelta =
      first.rating > 0 && last.rating > 0
        ? Math.round((last.rating - first.rating) * 10) / 10
        : null;
    const avgPerMonth =
      sortedSnapshots.length >= 2
        ? Math.round((reviewDelta / (sortedSnapshots.length - 1)) * 10) / 10
        : null;
    return {first, last, reviewDelta, ratingDelta, avgPerMonth};
  }, [sortedSnapshots]);

  const presetKeywords = useMemo(
    () => buildDefaultRoofingKeywords(client.city),
    [client.city]
  );

  const handleSaveSnapshot = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!/^\d{4}-\d{2}$/.test(monthKey)) return;
    setSavingSnap(true);
    try {
      await onUpsertSnapshot({
        monthKey,
        rating: Number(ratingInput.replace(',', '.')) || 0,
        reviewCount: Math.max(0, Math.round(Number(countInput) || 0)),
        note: noteInput.trim(),
      });
      setNoteInput('');
    } finally {
      setSavingSnap(false);
    }
  };

  const handleCaptureCurrent = async () => {
    setSavingSnap(true);
    try {
      await onUpsertSnapshot({
        monthKey: currentMonthKey,
        rating: liveRating > 0 ? liveRating : 0,
        reviewCount: liveCount || 0,
        note: livePlaceData
          ? 'Relevé direct Google Places'
          : 'Relevé depuis les données de la fiche',
      });
    } finally {
      setSavingSnap(false);
    }
  };

  const handleEditSnapshotRow = (snap: ReviewSnapshot) => {
    setMonthKey(snap.monthKey);
    setRatingInput(snap.rating > 0 ? snap.rating.toFixed(1) : '');
    setCountInput(String(snap.reviewCount));
    setNoteInput(snap.note);
  };

  const handleAddKeyword = async (rawKw: string) => {
    const clean = rawKw.trim();
    if (!clean) return;
    setAddingKeyword(true);
    try {
      await onCreateKeyword({
        keyword: clean,
        zoneLabels: [...DEFAULT_ZONE_LABELS],
        ranks: Array(9).fill(0),
        checkedDate: todayIso,
      });
      setNewKeyword('');
    } finally {
      setAddingKeyword(false);
    }
  };

  const openCellEditor = (idx: number) => {
    if (!activeKeyword) return;
    setEditingCellIndex(idx);
    setCellZoneDraft(activeKeyword.zoneLabels[idx] ?? DEFAULT_ZONE_LABELS[idx]);
    setCellRankDraft(String(activeKeyword.ranks[idx] ?? 0));
  };

  const handleSaveCell = async (overrideRank?: number) => {
    if (!activeKeyword || editingCellIndex === null) return;
    setSavingCell(true);
    try {
      const nextZones = [...activeKeyword.zoneLabels];
      const nextRanks = [...activeKeyword.ranks];
      nextZones[editingCellIndex] =
        cellZoneDraft.trim() || DEFAULT_ZONE_LABELS[editingCellIndex];
      const rawRank = overrideRank !== undefined ? overrideRank : Number(cellRankDraft);
      nextRanks[editingCellIndex] = Number.isFinite(rawRank)
        ? Math.min(100, Math.max(0, Math.round(rawRank)))
        : 0;
      await onUpdateKeyword(activeKeyword.id, {
        keyword: activeKeyword.keyword,
        zoneLabels: nextZones,
        ranks: nextRanks,
        checkedDate: todayIso,
      });
      if (overrideRank !== undefined) {
        setCellRankDraft(String(overrideRank));
      }
      setEditingCellIndex(null);
    } finally {
      setSavingCell(false);
    }
  };

  // Calcul géométrie SVG pour le graphique d'évolution
  const chartHeight = 180;
  const chartWidth = Math.max(520, sortedSnapshots.length * 76);
  const padLeft = 40;
  const padRight = 24;
  const padTop = 28;
  const padBottom = 42;
  const plotW = chartWidth - padLeft - padRight;
  const plotH = chartHeight - padTop - padBottom;
  const maxReviews = Math.max(
    10,
    ...sortedSnapshots.map((s) => s.reviewCount)
  );
  const slotW = sortedSnapshots.length > 0 ? plotW / sortedSnapshots.length : plotW;
  const barW = Math.min(44, Math.max(18, slotW * 0.56));

  return (
    <div className="space-y-8">
      {/* SECTION A : Suivi mensuel chiffré de l'évolution des avis */}
      <section className="bg-white border border-[#E2E8F0] rounded-xl overflow-hidden">
        <div className="p-5 border-b border-[#E2E8F0] flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h2 className="font-display text-base font-semibold text-[#0F172A] flex items-center gap-2">
              <TrendingUp className="w-4 h-4 text-[#1E3A5F]" />
              Suivi mensuel de l’évolution des avis
            </h2>
            <p className="text-xs text-[#64748B] mt-0.5">
              Enregistrez le total d’avis et la note Google chaque mois pour prouver votre progression dans le rapport client.
            </p>
          </div>
          <button
            type="button"
            disabled={savingSnap}
            onClick={() => void handleCaptureCurrent()}
            className="inline-flex items-center justify-center gap-1.5 px-4 py-2 rounded-lg bg-[#EEF3F8] text-[#1E3A5F] text-xs font-semibold hover:bg-[#DCE7F2] disabled:opacity-50 whitespace-nowrap shrink-0 cursor-pointer min-h-[40px]"
          >
            <Camera className="w-3.5 h-3.5" />
            Capturer ce mois ({currentMonthKey})
          </button>
        </div>

        <div className="p-5 space-y-6">
          {/* KPIs d'évolution */}
          {snapStats && (
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div className="border border-[#E2E8F0] rounded-lg p-4 bg-[#F8FAFC]">
                <p className="text-xs text-[#64748B]">Avis gagnés (période suivie)</p>
                <p
                  className={`font-display text-2xl font-bold mt-1 tabular-nums ${
                    snapStats.reviewDelta > 0
                      ? 'text-[#16A34A]'
                      : snapStats.reviewDelta < 0
                      ? 'text-[#DC2626]'
                      : 'text-[#0F172A]'
                  }`}
                >
                  {snapStats.reviewDelta > 0 ? `+${snapStats.reviewDelta}` : snapStats.reviewDelta}
                </p>
                <p className="text-[11px] text-[#64748B] mt-0.5 tabular-nums">
                  {snapStats.first.reviewCount} → {snapStats.last.reviewCount} avis
                </p>
              </div>
              <div className="border border-[#E2E8F0] rounded-lg p-4 bg-[#F8FAFC]">
                <p className="text-xs text-[#64748B]">Évolution de la note</p>
                <p
                  className={`font-display text-2xl font-bold mt-1 tabular-nums ${
                    snapStats.ratingDelta !== null && snapStats.ratingDelta > 0
                      ? 'text-[#16A34A]'
                      : snapStats.ratingDelta !== null && snapStats.ratingDelta < 0
                      ? 'text-[#DC2626]'
                      : 'text-[#0F172A]'
                  }`}
                >
                  {snapStats.ratingDelta === null
                    ? '—'
                    : `${snapStats.ratingDelta > 0 ? '+' : ''}${snapStats.ratingDelta
                        .toFixed(1)
                        .replace('.', ',')}`}
                </p>
                <p className="text-[11px] text-[#64748B] mt-0.5 tabular-nums">
                  Dernière note :{' '}
                  {snapStats.last.rating > 0
                    ? `${snapStats.last.rating.toFixed(1).replace('.', ',')} / 5`
                    : '—'}
                </p>
              </div>
              <div className="border border-[#E2E8F0] rounded-lg p-4 bg-[#F8FAFC]">
                <p className="text-xs text-[#64748B]">Rythme moyen / mois</p>
                <p className="font-display text-2xl font-bold text-[#0F172A] mt-1 tabular-nums">
                  {snapStats.avgPerMonth === null
                    ? '—'
                    : `${snapStats.avgPerMonth > 0 ? '+' : ''}${snapStats.avgPerMonth
                        .toFixed(1)
                        .replace('.', ',')}`}
                </p>
                <p className="text-[11px] text-[#64748B] mt-0.5 tabular-nums">
                  Sur {sortedSnapshots.length} relevé{sortedSnapshots.length > 1 ? 's' : ''}
                </p>
              </div>
            </div>
          )}

          {/* Graphique SVG inline */}
          {sortedSnapshots.length > 0 ? (
            <div className="border border-[#E2E8F0] rounded-lg p-4 bg-white overflow-x-auto">
              <p className="text-xs font-medium text-[#475569] mb-2">
                Nombre total d’avis Google par mois
              </p>
              <svg
                viewBox={`0 0 ${chartWidth} ${chartHeight}`}
                className="w-full h-auto min-w-[420px] max-h-[210px]"
                role="img"
                aria-label="Graphique mensuel du nombre d'avis Google"
              >
                {[0, 0.5, 1].map((ratio) => {
                  const y = padTop + plotH * (1 - ratio);
                  const val = Math.round(maxReviews * ratio);
                  return (
                    <g key={ratio}>
                      <line
                        x1={padLeft}
                        x2={chartWidth - padRight}
                        y1={y}
                        y2={y}
                        stroke="#E2E8F0"
                        strokeWidth={1}
                      />
                      <text
                        x={padLeft - 8}
                        y={y + 4}
                        textAnchor="end"
                        fontSize={10}
                        fill="#64748B"
                      >
                        {val}
                      </text>
                    </g>
                  );
                })}

                {sortedSnapshots.map((snap, idx) => {
                  const cx = padLeft + slotW * idx + slotW / 2;
                  const h = maxReviews > 0 ? (snap.reviewCount / maxReviews) * plotH : 0;
                  const y = padTop + plotH - h;
                  return (
                    <g key={snap.id}>
                      <rect
                        x={cx - barW / 2}
                        y={y}
                        width={barW}
                        height={Math.max(2, h)}
                        rx={4}
                        fill="#1E3A5F"
                      />
                      <text
                        x={cx}
                        y={y - 6}
                        textAnchor="middle"
                        fontSize={11}
                        fontWeight={600}
                        fill="#0F172A"
                      >
                        {snap.reviewCount}
                      </text>
                      <text
                        x={cx}
                        y={chartHeight - 20}
                        textAnchor="middle"
                        fontSize={10}
                        fill="#475569"
                      >
                        {formatMonthKeyLabel(snap.monthKey)}
                      </text>
                      {snap.rating > 0 && (
                        <text
                          x={cx}
                          y={chartHeight - 6}
                          textAnchor="middle"
                          fontSize={10}
                          fill="#B45309"
                        >
                          {snap.rating.toFixed(1).replace('.', ',')} ★
                        </text>
                      )}
                    </g>
                  );
                })}
              </svg>
            </div>
          ) : (
            <div className="border border-dashed border-[#CBD5E1] rounded-lg p-6 text-center text-sm text-[#64748B]">
              Aucun relevé mensuel enregistré pour ce couvreur. Cliquez sur{' '}
              <strong className="text-[#0F172A]">Capturer ce mois</strong> ou saisissez un mois ci-dessous.
            </div>
          )}

          {/* Formulaire ajout / mise à jour d'un mois */}
          <form
            onSubmit={(e) => void handleSaveSnapshot(e)}
            className="grid grid-cols-1 sm:grid-cols-12 gap-3 pt-2 border-t border-[#E2E8F0] items-end"
          >
            <div className="sm:col-span-3">
              <label className="block text-xs font-medium text-[#475569] mb-1">Mois</label>
              <input
                type="month"
                required
                value={monthKey}
                onChange={(e) => setMonthKey(e.target.value)}
                className="w-full px-3 py-2 text-sm border border-[#CBD5E1] rounded-lg tabular-nums bg-white"
              />
            </div>
            <div className="sm:col-span-2">
              <label className="block text-xs font-medium text-[#475569] mb-1">
                Note / 5
              </label>
              <input
                type="number"
                step="0.1"
                min="0"
                max="5"
                value={ratingInput}
                onChange={(e) => setRatingInput(e.target.value)}
                placeholder="4.8"
                className="w-full px-3 py-2 text-sm border border-[#CBD5E1] rounded-lg tabular-nums"
              />
            </div>
            <div className="sm:col-span-2">
              <label className="block text-xs font-medium text-[#475569] mb-1">
                Total avis
              </label>
              <input
                type="number"
                min="0"
                max="1000000"
                required
                value={countInput}
                onChange={(e) => setCountInput(e.target.value)}
                placeholder="32"
                className="w-full px-3 py-2 text-sm border border-[#CBD5E1] rounded-lg tabular-nums"
              />
            </div>
            <div className="sm:col-span-3">
              <label className="block text-xs font-medium text-[#475569] mb-1">
                Remarque (optionnel)
              </label>
              <input
                type="text"
                maxLength={300}
                value={noteInput}
                onChange={(e) => setNoteInput(e.target.value)}
                placeholder="Ex. : campagne SMS lancée"
                className="w-full px-3 py-2 text-sm border border-[#CBD5E1] rounded-lg"
              />
            </div>
            <div className="sm:col-span-2">
              <button
                type="submit"
                disabled={savingSnap}
                className="w-full inline-flex items-center justify-center gap-1.5 px-4 py-2 rounded-lg bg-[#1E3A5F] text-white text-xs font-semibold hover:bg-[#152B47] disabled:opacity-50 cursor-pointer min-h-[40px]"
              >
                <Plus className="w-3.5 h-3.5" />
                Enregistrer
              </button>
            </div>
          </form>

          {/* Tableau historique */}
          {sortedSnapshots.length > 0 && (
            <div className="overflow-x-auto border border-[#E2E8F0] rounded-lg">
              <table className="w-full text-left border-collapse text-sm">
                <thead>
                  <tr className="bg-[#F8FAFC] border-b border-[#E2E8F0] text-xs font-medium text-[#64748B]">
                    <th className="py-2.5 px-4">Mois</th>
                    <th className="py-2.5 px-3 text-right">Note</th>
                    <th className="py-2.5 px-3 text-right">Avis</th>
                    <th className="py-2.5 px-3 text-right">Évolution</th>
                    <th className="py-2.5 px-3">Remarque</th>
                    <th className="py-2.5 px-4 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#E2E8F0]">
                  {sortedSnapshots.map((snap, idx) => {
                    const prev = idx > 0 ? sortedSnapshots[idx - 1] : null;
                    const diff = prev ? snap.reviewCount - prev.reviewCount : null;
                    return (
                      <tr key={snap.id} className="hover:bg-[#F8FAFC]">
                        <td className="py-2.5 px-4 font-medium text-[#0F172A] whitespace-nowrap">
                          {formatMonthKeyLabel(snap.monthKey)}{' '}
                          <span className="text-[11px] text-[#64748B] font-mono">
                            ({snap.monthKey})
                          </span>
                        </td>
                        <td className="py-2.5 px-3 text-right tabular-nums">
                          {snap.rating > 0 ? (
                            <span className="inline-flex items-center justify-end gap-1 text-[#0F172A]">
                              <Star className="w-3.5 h-3.5 text-[#D97706] fill-[#D97706]" />
                              {snap.rating.toFixed(1).replace('.', ',')}
                            </span>
                          ) : (
                            <span className="text-[#94A3B8]">—</span>
                          )}
                        </td>
                        <td className="py-2.5 px-3 text-right tabular-nums font-medium text-[#0F172A]">
                          {snap.reviewCount}
                        </td>
                        <td className="py-2.5 px-3 text-right tabular-nums text-xs font-medium">
                          {diff === null ? (
                            <span className="text-[#94A3B8]">—</span>
                          ) : diff > 0 ? (
                            <span className="text-[#16A34A]">+{diff}</span>
                          ) : diff < 0 ? (
                            <span className="text-[#DC2626]">{diff}</span>
                          ) : (
                            <span className="text-[#64748B]">0</span>
                          )}
                        </td>
                        <td className="py-2.5 px-3 text-xs text-[#475569]">
                          {snap.note || '—'}
                        </td>
                        <td className="py-2.5 px-4 text-right whitespace-nowrap">
                          <button
                            type="button"
                            onClick={() => handleEditSnapshotRow(snap)}
                            className="text-xs font-medium text-[#1E3A5F] hover:underline mr-3 cursor-pointer"
                          >
                            Modifier
                          </button>
                          <button
                            type="button"
                            onClick={() => void onDeleteSnapshot(snap.id)}
                            aria-label="Supprimer ce relevé"
                            className="p-1.5 rounded-lg text-[#94A3B8] hover:bg-red-50 hover:text-[#DC2626] cursor-pointer align-middle"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </section>

      {/* SECTION B : Grille de mots-clés locaux 3×3 */}
      <section className="bg-white border border-[#E2E8F0] rounded-xl overflow-hidden">
        <div className="p-5 border-b border-[#E2E8F0]">
          <h2 className="font-display text-base font-semibold text-[#0F172A] flex items-center gap-2">
            <Grid3x3 className="w-4 h-4 text-[#1E3A5F]" />
            Grille locale 3×3 des mots-clés (Google Maps)
          </h2>
          <p className="text-xs text-[#64748B] mt-0.5">
            Suivez manuellement la position du couvreur sur 9 quartiers ou communes autour de{' '}
            {client.city}. Cliquez sur une case pour renseigner la zone et le rang observé.
          </p>
        </div>

        <div className="p-5 space-y-5">
          {/* Ajout mot-clé + suggestions */}
          <div className="space-y-2.5">
            <form
              onSubmit={(e) => {
                e.preventDefault();
                void handleAddKeyword(newKeyword);
              }}
              className="flex flex-col sm:flex-row gap-2"
            >
              <input
                type="text"
                maxLength={120}
                value={newKeyword}
                onChange={(e) => setNewKeyword(e.target.value)}
                placeholder={`Ex. : couvreur ${client.city || 'Lyon'}`}
                className="flex-1 px-3 py-2 text-sm border border-[#CBD5E1] rounded-lg"
              />
              <button
                type="submit"
                disabled={addingKeyword || !newKeyword.trim()}
                className="inline-flex items-center justify-center gap-1.5 px-4 py-2 rounded-lg bg-[#1E3A5F] text-white text-xs font-semibold hover:bg-[#152B47] disabled:opacity-50 cursor-pointer whitespace-nowrap min-h-[40px]"
              >
                <Plus className="w-3.5 h-3.5" />
                Ajouter le mot-clé
              </button>
            </form>

            <div className="flex flex-wrap items-center gap-1.5">
              <span className="text-[11px] text-[#64748B] mr-1">Suggestions :</span>
              {presetKeywords.map((preset) => {
                const alreadyAdded = keywords.some(
                  (k) => k.keyword.toLowerCase() === preset.toLowerCase()
                );
                return (
                  <button
                    key={preset}
                    type="button"
                    disabled={addingKeyword || alreadyAdded}
                    onClick={() => void handleAddKeyword(preset)}
                    className="px-2.5 py-1 rounded-md border border-[#CBD5E1] text-[11px] font-medium text-[#475569] hover:border-[#1E3A5F] hover:text-[#1E3A5F] disabled:opacity-40 disabled:cursor-default cursor-pointer"
                  >
                    + {preset}
                  </button>
                );
              })}
            </div>
          </div>

          {keywords.length === 0 ? (
            <div className="border border-dashed border-[#CBD5E1] rounded-lg p-6 text-center text-sm text-[#64748B]">
              Aucun mot-clé suivi pour le moment. Choisissez une suggestion ci-dessus ou ajoutez une requête locale pour créer votre grille 3×3.
            </div>
          ) : (
            <div className="space-y-5">
              {/* Sélecteur de mots-clés */}
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
                {keywords.map((kw) => {
                  const st = computeKeywordStats(kw.ranks);
                  const active = kw.id === activeKeywordId;
                  return (
                    <button
                      key={kw.id}
                      type="button"
                      onClick={() => {
                        setActiveKeywordId(kw.id);
                        setEditingCellIndex(null);
                      }}
                      className={`p-3.5 rounded-lg border text-left transition-colors cursor-pointer ${
                        active
                          ? 'border-[#1E3A5F] bg-[#EEF3F8]/60'
                          : 'border-[#E2E8F0] bg-white hover:border-[#CBD5E1]'
                      }`}
                    >
                      <p className="text-sm font-semibold text-[#0F172A] truncate">
                        {kw.keyword}
                      </p>
                      <p className="text-xs text-[#475569] mt-1 tabular-nums">
                        Moy. :{' '}
                        <strong className="text-[#0F172A]">
                          {st.avgRank !== null
                            ? `#${st.avgRank.toFixed(1).replace('.', ',')}`
                            : 'NC'}
                        </strong>{' '}
                        · Top 3 : <strong className="text-[#16A34A]">{st.top3Count}/9</strong>
                      </p>
                    </button>
                  );
                })}
              </div>

              {activeKeyword && (
                <div className="border border-[#E2E8F0] rounded-xl p-4 sm:p-5 space-y-4 bg-[#F8FAFC]/50">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <h3 className="font-display text-sm font-semibold text-[#0F172A]">
                        {activeKeyword.keyword}
                      </h3>
                      <p className="text-xs text-[#64748B] tabular-nums">
                        Dernier relevé : {activeKeyword.checkedDate || '—'} ·{' '}
                        {computeKeywordStats(activeKeyword.ranks).rankedCount}/9 zones classées
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => void onDeleteKeyword(activeKeyword.id)}
                      className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-medium text-[#DC2626] hover:bg-red-50 cursor-pointer"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                      Supprimer ce mot-clé
                    </button>
                  </div>

                  {/* Légende explicite (texte + couleur) */}
                  <div className="flex flex-wrap items-center gap-4 text-[11px] text-[#475569]">
                    <span className="inline-flex items-center gap-1.5">
                      <span className="w-3 h-3 rounded bg-[#F0FDF4] border border-[#86EFAC]" />
                      Top 3 (1–3)
                    </span>
                    <span className="inline-flex items-center gap-1.5">
                      <span className="w-3 h-3 rounded bg-[#FFFBEB] border border-[#FCD34D]" />
                      Page 1 (4–10)
                    </span>
                    <span className="inline-flex items-center gap-1.5">
                      <span className="w-3 h-3 rounded bg-[#FEF2F2] border border-[#FCA5A5]" />
                      Pos. 11–20
                    </span>
                    <span className="inline-flex items-center gap-1.5">
                      <span className="w-3 h-3 rounded bg-[#F8FAFC] border border-[#CBD5E1]" />
                      &gt; 20 / NC
                    </span>
                  </div>

                  {/* Grille 3×3 */}
                  <div className="grid grid-cols-3 gap-2.5 sm:gap-3 max-w-xl">
                    {Array.from({length: 9}, (_, idx) => {
                      const rank = activeKeyword.ranks[idx] ?? 0;
                      const zone = activeKeyword.zoneLabels[idx] ?? DEFAULT_ZONE_LABELS[idx];
                      const style = getRankStyle(rank);
                      const isSelected = editingCellIndex === idx;
                      return (
                        <button
                          key={idx}
                          type="button"
                          onClick={() => openCellEditor(idx)}
                          className={`rounded-xl border p-3 sm:p-4 text-center transition-all cursor-pointer min-h-[92px] flex flex-col items-center justify-center ${
                            style.bg
                          } ${
                            isSelected
                              ? 'ring-2 ring-[#1E3A5F] border-[#1E3A5F]'
                              : style.border
                          } hover:border-[#1E3A5F]`}
                        >
                          <span className="text-[11px] font-medium text-[#475569] truncate max-w-full">
                            {zone}
                          </span>
                          <span
                            className={`font-display text-2xl font-bold mt-1 tabular-nums leading-none ${style.text}`}
                          >
                            {rank > 0 ? `#${rank}` : 'NC'}
                          </span>
                          <span className={`text-[10px] font-medium mt-1 ${style.text}`}>
                            {style.label}
                          </span>
                        </button>
                      );
                    })}
                  </div>

                  {/* Éditeur de la cellule sélectionnée */}
                  {editingCellIndex !== null && (
                    <div className="bg-white border border-[#CBD5E1] rounded-lg p-4 max-w-xl space-y-3">
                      <p className="text-xs font-semibold text-[#0F172A]">
                        Modifier la zone #{editingCellIndex + 1}
                      </p>
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                        <div>
                          <label className="block text-xs text-[#475569] mb-1">
                            Nom du quartier / commune
                          </label>
                          <input
                            type="text"
                            maxLength={40}
                            value={cellZoneDraft}
                            onChange={(e) => setCellZoneDraft(e.target.value)}
                            className="w-full px-3 py-2 text-sm border border-[#CBD5E1] rounded-lg"
                          />
                        </div>
                        <div>
                          <label className="block text-xs text-[#475569] mb-1">
                            Position Google Maps (0 = NC)
                          </label>
                          <input
                            type="number"
                            min="0"
                            max="100"
                            value={cellRankDraft}
                            onChange={(e) => setCellRankDraft(e.target.value)}
                            className="w-full px-3 py-2 text-sm border border-[#CBD5E1] rounded-lg tabular-nums"
                          />
                        </div>
                      </div>
                      <div className="flex flex-wrap items-center gap-1.5">
                        <span className="text-[11px] text-[#64748B] mr-1">Accès rapide :</span>
                        {[1, 2, 3, 5, 10, 15, 0].map((val) => (
                          <button
                            key={val}
                            type="button"
                            disabled={savingCell}
                            onClick={() => void handleSaveCell(val)}
                            className="px-2.5 py-1 rounded border border-[#CBD5E1] text-xs font-medium text-[#0F172A] hover:bg-[#EEF3F8] hover:border-[#1E3A5F] tabular-nums cursor-pointer min-h-[32px]"
                          >
                            {val === 0 ? 'NC' : `#${val}`}
                          </button>
                        ))}
                      </div>
                      <div className="flex justify-end gap-2 pt-1">
                        <button
                          type="button"
                          onClick={() => setEditingCellIndex(null)}
                          className="px-3 py-1.5 rounded-lg border border-[#CBD5E1] text-xs font-medium text-[#475569] cursor-pointer min-h-[36px]"
                        >
                          Fermer
                        </button>
                        <button
                          type="button"
                          disabled={savingCell}
                          onClick={() => void handleSaveCell()}
                          className="px-4 py-1.5 rounded-lg bg-[#1E3A5F] text-white text-xs font-semibold hover:bg-[#152B47] disabled:opacity-50 cursor-pointer min-h-[36px]"
                        >
                          {savingCell ? 'Enregistrement…' : 'Enregistrer la case'}
                        </button>
                      </div>
                    </div>
                  )}
                </div>
              )}
            </div>
          )}
        </div>
      </section>
    </div>
  );
}
