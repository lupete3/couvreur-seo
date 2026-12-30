import {useMemo, useState} from 'react';
import {Check, Copy, ExternalLink, Loader2, Plus, Sparkles, Star, Trash2} from 'lucide-react';
import type {LiveGoogleReview, LoggedReview, ReplyStatus, RooferClient} from '../types';
import {buildGoogleMapsSearchUrl, REPLY_STATUS_LABELS} from '../lib/roofingPresets';

interface ReviewsSectionProps {
  client: RooferClient;
  reviews: LoggedReview[];
  liveReviews: LiveGoogleReview[];
  onCreateReview: (input: {
    authorName: string;
    rating: number;
    comment: string;
    reviewDate: string;
    replyDraft?: string;
    replyStatus?: ReplyStatus;
    source: 'manuel' | 'google';
  }) => Promise<void>;
  onUpdateReview: (
    reviewId: string,
    updates: {
      authorName: string;
      rating: number;
      comment: string;
      reviewDate: string;
      replyDraft: string;
      replyStatus: ReplyStatus;
    }
  ) => Promise<void>;
  onDeleteReview: (reviewId: string) => Promise<void>;
}

const TONE_OPTIONS = [
  {value: 'professionnel', label: 'Professionnel'},
  {value: 'chaleureux', label: 'Chaleureux'},
  {value: 'diplomate', label: 'Diplomate (litige)'},
] as const;

export function ReviewsSection({
  client,
  reviews,
  liveReviews,
  onCreateReview,
  onUpdateReview,
  onDeleteReview,
}: ReviewsSectionProps) {
  const [filter, setFilter] = useState<'all' | 'a_repondre' | 'negative'>('all');
  const [showAdd, setShowAdd] = useState(false);

  const [newAuthor, setNewAuthor] = useState('');
  const [newRating, setNewRating] = useState(5);
  const [newComment, setNewComment] = useState('');
  const [newDate, setNewDate] = useState(() => new Date().toISOString().slice(0, 10));
  const [adding, setAdding] = useState(false);

  const [tones, setTones] = useState<Record<string, string>>({});
  const [draftReplies, setDraftReplies] = useState<Record<string, string>>({});
  const [generatingId, setGeneratingId] = useState<string | null>(null);
  const [savingId, setSavingId] = useState<string | null>(null);
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [errorById, setErrorById] = useState<Record<string, string>>({});

  const filtered = useMemo(() => {
    return reviews.filter((r) => {
      if (filter === 'a_repondre') return r.replyStatus !== 'repondu';
      if (filter === 'negative') return r.rating <= 3;
      return true;
    });
  }, [reviews, filter]);

  const handleAddSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newAuthor.trim()) return;
    setAdding(true);
    try {
      await onCreateReview({
        authorName: newAuthor.trim(),
        rating: newRating,
        comment: newComment.trim(),
        reviewDate: newDate,
        source: 'manuel',
      });
      setNewAuthor('');
      setNewRating(5);
      setNewComment('');
      setShowAdd(false);
    } finally {
      setAdding(false);
    }
  };

  const handleImportLive = async (rev: LiveGoogleReview) => {
    await onCreateReview({
      authorName: rev.authorName,
      rating: rev.rating || 5,
      comment: rev.text,
      reviewDate: new Date().toISOString().slice(0, 10),
      source: 'google',
    });
  };

  const handleGenerateReply = async (rev: LoggedReview) => {
    setGeneratingId(rev.id);
    setErrorById((prev) => ({...prev, [rev.id]: ''}));
    const tone = tones[rev.id] || (rev.rating <= 3 ? 'diplomate' : 'professionnel');
    try {
      const res = await fetch('/api/ai/reply-review', {
        method: 'POST',
        headers: {'Content-Type': 'application/json'},
        body: JSON.stringify({
          companyName: client.name,
          city: client.city,
          services: client.services,
          authorName: rev.authorName,
          reviewText: rev.comment,
          rating: rev.rating,
          tone,
        }),
      });
      const data = (await res.json()) as {reply?: string; error?: string};
      if (!res.ok || !data.reply) {
        setErrorById((prev) => ({
          ...prev,
          [rev.id]: data.error || 'Impossible de générer la réponse.',
        }));
        return;
      }
      setDraftReplies((prev) => ({...prev, [rev.id]: data.reply!}));
      await onUpdateReview(rev.id, {
        authorName: rev.authorName,
        rating: rev.rating,
        comment: rev.comment,
        reviewDate: rev.reviewDate,
        replyDraft: data.reply,
        replyStatus: rev.replyStatus === 'repondu' ? 'repondu' : 'brouillon',
      });
    } catch {
      setErrorById((prev) => ({
        ...prev,
        [rev.id]: 'Erreur réseau. Vérifiez la connexion et réessayez.',
      }));
    } finally {
      setGeneratingId(null);
    }
  };

  const handleSaveReply = async (rev: LoggedReview, nextStatus: ReplyStatus) => {
    setSavingId(rev.id);
    try {
      await onUpdateReview(rev.id, {
        authorName: rev.authorName,
        rating: rev.rating,
        comment: rev.comment,
        reviewDate: rev.reviewDate,
        replyDraft: draftReplies[rev.id] ?? rev.replyDraft,
        replyStatus: nextStatus,
      });
    } finally {
      setSavingId(null);
    }
  };

  const handleCopy = async (revId: string, text: string) => {
    await navigator.clipboard.writeText(text);
    setCopiedId(revId);
    setTimeout(() => setCopiedId(null), 2000);
  };

  const mapsUrl = buildGoogleMapsSearchUrl(client.name, client.city, client.placeId);

  return (
    <div className="space-y-6">
      {/* Avis en direct depuis Google Places */}
      {liveReviews.length > 0 && (
        <section className="bg-white border border-[#E2E8F0] rounded-xl overflow-hidden">
          <div className="px-5 py-4 border-b border-[#E2E8F0] flex flex-wrap items-center justify-between gap-3 bg-[#F8FAFC]">
            <div>
              <h3 className="font-display text-sm font-semibold text-[#0F172A]">
                Derniers avis publics sur Google Maps
              </h3>
              <p className="text-xs text-[#64748B] mt-0.5">
                Données Google Places en direct · Copiez un avis dans votre suivi pour préparer une réponse.
              </p>
            </div>
            <a
              href={mapsUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1 text-xs font-medium text-[#1E3A5F] hover:underline whitespace-nowrap"
            >
              Voir sur Google Maps
              <ExternalLink className="w-3.5 h-3.5" />
            </a>
          </div>
          <ul className="divide-y divide-[#E2E8F0]">
            {liveReviews.map((rev, idx) => (
              <li key={`${rev.authorName}-${idx}`} className="p-4 sm:px-5 flex flex-col sm:flex-row sm:items-start justify-between gap-3">
                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-2 flex-wrap text-xs">
                    {rev.authorUri ? (
                      <a
                        href={rev.authorUri}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="font-semibold text-[#0F172A] hover:underline"
                      >
                        {rev.authorName}
                      </a>
                    ) : (
                      <span className="font-semibold text-[#0F172A]">{rev.authorName}</span>
                    )}
                    <span className="inline-flex items-center gap-0.5 tabular-nums text-[#0F172A]">
                      <Star className="w-3.5 h-3.5 text-[#D97706] fill-[#D97706]" />
                      {rev.rating}/5
                    </span>
                    {rev.relativeTime && (
                      <span className="text-[#64748B]">· {rev.relativeTime}</span>
                    )}
                  </div>
                  <p className="text-sm text-[#475569] mt-1.5 leading-relaxed">
                    {rev.text || 'Note publiée sans commentaire.'}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => void handleImportLive(rev)}
                  className="px-3 py-2 rounded-lg border border-[#CBD5E1] text-xs font-medium text-[#1E3A5F] hover:bg-[#EEF3F8] whitespace-nowrap shrink-0 cursor-pointer min-h-[38px]"
                >
                  Préparer la réponse
                </button>
              </li>
            ))}
          </ul>
        </section>
      )}

      {/* En-tête de suivi + filtres */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="flex items-center gap-1 p-1 bg-[#E2E8F0]/70 rounded-lg overflow-x-auto w-fit">
          {[
            {key: 'all' as const, label: `Tous (${reviews.length})`},
            {
              key: 'a_repondre' as const,
              label: `À traiter (${reviews.filter((r) => r.replyStatus !== 'repondu').length})`,
            },
            {
              key: 'negative' as const,
              label: `Notes ≤ 3 (${reviews.filter((r) => r.rating <= 3).length})`,
            },
          ].map((tab) => (
            <button
              key={tab.key}
              type="button"
              onClick={() => setFilter(tab.key)}
              className={`px-3 py-1.5 text-xs font-medium rounded-md whitespace-nowrap shrink-0 cursor-pointer min-h-[34px] tabular-nums ${
                filter === tab.key
                  ? 'bg-white text-[#0F172A] shadow-sm'
                  : 'text-[#475569] hover:text-[#0F172A]'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>

        <button
          type="button"
          onClick={() => setShowAdd((v) => !v)}
          className="inline-flex items-center justify-center gap-1.5 px-4 py-2 rounded-lg bg-[#1E3A5F] text-white text-sm font-medium hover:bg-[#152B47] cursor-pointer whitespace-nowrap min-h-[42px]"
        >
          <Plus className="w-4 h-4" />
          Ajouter un avis
        </button>
      </div>

      {/* Formulaire d'ajout manuel */}
      {showAdd && (
        <form
          onSubmit={(e) => void handleAddSubmit(e)}
          className="bg-white border border-[#E2E8F0] rounded-xl p-5 space-y-4"
        >
          <h3 className="font-display text-sm font-semibold text-[#0F172A]">
            Enregistrer un avis client à traiter
          </h3>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div>
              <label className="block text-xs font-medium text-[#475569] mb-1">Auteur *</label>
              <input
                type="text"
                required
                value={newAuthor}
                onChange={(e) => setNewAuthor(e.target.value)}
                placeholder="Ex. : Sophie Laurent"
                className="w-full px-3 py-2 text-sm border border-[#CBD5E1] rounded-lg"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-[#475569] mb-1">Note</label>
              <select
                value={newRating}
                onChange={(e) => setNewRating(Number(e.target.value))}
                className="w-full px-3 py-2 text-sm border border-[#CBD5E1] rounded-lg bg-white"
              >
                <option value={5}>5 / 5 étoiles</option>
                <option value={4}>4 / 5 étoiles</option>
                <option value={3}>3 / 5 étoiles</option>
                <option value={2}>2 / 5 étoiles</option>
                <option value={1}>1 / 5 étoile</option>
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium text-[#475569] mb-1">Date</label>
              <input
                type="date"
                value={newDate}
                onChange={(e) => setNewDate(e.target.value)}
                className="w-full px-3 py-2 text-sm border border-[#CBD5E1] rounded-lg tabular-nums"
              />
            </div>
            <div className="sm:col-span-3">
              <label className="block text-xs font-medium text-[#475569] mb-1">
                Commentaire reçu
              </label>
              <textarea
                rows={3}
                value={newComment}
                onChange={(e) => setNewComment(e.target.value)}
                placeholder="Collez ici le texte de l’avis Google…"
                className="w-full px-3 py-2 text-sm border border-[#CBD5E1] rounded-lg"
              />
            </div>
          </div>
          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setShowAdd(false)}
              className="px-4 py-2 rounded-lg border border-[#CBD5E1] text-xs font-medium text-[#475569] cursor-pointer min-h-[38px]"
            >
              Annuler
            </button>
            <button
              type="submit"
              disabled={adding}
              className="px-4 py-2 rounded-lg bg-[#1E3A5F] text-white text-xs font-medium hover:bg-[#152B47] cursor-pointer min-h-[38px]"
            >
              {adding ? 'Enregistrement…' : 'Enregistrer'}
            </button>
          </div>
        </form>
      )}

      {/* Liste des avis suivis + assistant de réponse */}
      {filtered.length === 0 ? (
        <div className="bg-white border border-[#E2E8F0] rounded-xl p-8 text-center">
          <p className="text-sm text-[#475569]">
            Aucun avis dans cette vue. Ajoutez un avis manuellement ou importez-en un depuis les avis Google ci-dessus pour générer une réponse prête à copier.
          </p>
        </div>
      ) : (
        <div className="space-y-4">
          {filtered.map((rev) => {
            const draft = draftReplies[rev.id] ?? rev.replyDraft;
            const tone = tones[rev.id] || (rev.rating <= 3 ? 'diplomate' : 'professionnel');
            const isLow = rev.rating <= 3;

            return (
              <article key={rev.id} className="bg-white border border-[#E2E8F0] rounded-xl p-5 space-y-4">
                <div className="flex items-start justify-between gap-4">
                  <div>
                    <div className="flex items-center gap-2 flex-wrap text-xs">
                      <span className="font-semibold text-sm text-[#0F172A]">{rev.authorName}</span>
                      <span
                        className={`inline-flex items-center gap-1 font-medium tabular-nums ${
                          isLow ? 'text-[#DC2626]' : 'text-[#0F172A]'
                        }`}
                      >
                        <Star
                          className={`w-3.5 h-3.5 ${
                            isLow ? 'text-[#DC2626] fill-[#DC2626]' : 'text-[#D97706] fill-[#D97706]'
                          }`}
                        />
                        {rev.rating} / 5
                      </span>
                      {rev.reviewDate && <span className="text-[#64748B] tabular-nums">· {rev.reviewDate}</span>}
                      <span
                        className={`font-medium ${
                          rev.replyStatus === 'repondu'
                            ? 'text-[#16A34A]'
                            : rev.replyStatus === 'brouillon'
                            ? 'text-[#1E3A5F]'
                            : 'text-[#D97706]'
                        }`}
                      >
                        · {REPLY_STATUS_LABELS[rev.replyStatus]}
                      </span>
                    </div>
                    <p className="text-sm text-[#475569] mt-2 leading-relaxed">
                      {rev.comment || 'Aucun commentaire écrit.'}
                    </p>
                  </div>

                  <button
                    type="button"
                    onClick={() => void onDeleteReview(rev.id)}
                    aria-label="Supprimer cet avis"
                    className="p-2 rounded-lg text-[#94A3B8] hover:bg-red-50 hover:text-[#DC2626] shrink-0 cursor-pointer"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>

                {/* Générateur IA + Éditeur de réponse */}
                <div className="pt-4 border-t border-[#E2E8F0] space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <label htmlFor={`tone-${rev.id}`} className="text-xs font-medium text-[#475569]">
                        Ton :
                      </label>
                      <select
                        id={`tone-${rev.id}`}
                        value={tone}
                        onChange={(e) => setTones((prev) => ({...prev, [rev.id]: e.target.value}))}
                        className="text-xs border border-[#CBD5E1] rounded-lg px-2.5 py-1.5 bg-white min-h-[36px]"
                      >
                        {TONE_OPTIONS.map((t) => (
                          <option key={t.value} value={t.value}>
                            {t.label}
                          </option>
                        ))}
                      </select>
                    </div>

                    <button
                      type="button"
                      onClick={() => void handleGenerateReply(rev)}
                      disabled={generatingId === rev.id}
                      className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-[#EEF3F8] text-[#1E3A5F] text-xs font-semibold hover:bg-[#DCE7F2] disabled:opacity-50 cursor-pointer min-h-[38px]"
                    >
                      {generatingId === rev.id ? (
                        <Loader2 className="w-3.5 h-3.5 animate-spin" />
                      ) : (
                        <Sparkles className="w-3.5 h-3.5" />
                      )}
                      {draft ? 'Régénérer la réponse' : 'Générer une réponse IA'}
                    </button>
                  </div>

                  {errorById[rev.id] && (
                    <p className="text-xs text-[#DC2626]">{errorById[rev.id]}</p>
                  )}

                  <textarea
                    rows={3}
                    value={draft}
                    onChange={(e) => setDraftReplies((prev) => ({...prev, [rev.id]: e.target.value}))}
                    placeholder="Rédigez ou générez ici la réponse optimisée SEO local…"
                    className="w-full px-3 py-2.5 text-sm border border-[#CBD5E1] rounded-lg focus:outline-none focus:ring-2 focus:ring-[#1E3A5F]/20 focus:border-[#1E3A5F]"
                  />

                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        disabled={!draft.trim()}
                        onClick={() => void handleCopy(rev.id, draft)}
                        className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-[#CBD5E1] text-xs font-medium text-[#0F172A] hover:bg-[#F1F5F9] disabled:opacity-40 cursor-pointer min-h-[38px]"
                      >
                        {copiedId === rev.id ? (
                          <Check className="w-3.5 h-3.5 text-[#16A34A]" />
                        ) : (
                          <Copy className="w-3.5 h-3.5" />
                        )}
                        {copiedId === rev.id ? 'Copié' : 'Copier'}
                      </button>

                      <a
                        href={mapsUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1 px-2.5 py-2 text-xs font-medium text-[#1E3A5F] hover:underline whitespace-nowrap"
                      >
                        Ouvrir fiche Google
                        <ExternalLink className="w-3.5 h-3.5" />
                      </a>
                    </div>

                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => void handleSaveReply(rev, rev.replyStatus === 'repondu' ? 'repondu' : 'brouillon')}
                        disabled={savingId === rev.id}
                        className="px-3 py-2 rounded-lg border border-[#CBD5E1] text-xs font-medium text-[#475569] hover:bg-[#F1F5F9] cursor-pointer min-h-[38px]"
                      >
                        Sauvegarder
                      </button>
                      <button
                        type="button"
                        onClick={() => void handleSaveReply(rev, 'repondu')}
                        disabled={savingId === rev.id}
                        className="px-3.5 py-2 rounded-lg bg-[#16A34A] text-white text-xs font-semibold hover:bg-[#15803D] cursor-pointer min-h-[38px]"
                      >
                        Marquer répondu
                      </button>
                    </div>
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      )}
    </div>
  );
}
