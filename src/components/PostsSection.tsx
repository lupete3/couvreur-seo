import {useState} from 'react';
import {Check, Copy, Loader2, Sparkles, Trash2} from 'lucide-react';
import type {GooglePostDraft, PostStatus, RooferClient} from '../types';
import {SEASONAL_POST_THEMES} from '../lib/roofingPresets';

interface PostsSectionProps {
  client: RooferClient;
  posts: GooglePostDraft[];
  onCreatePost: (input: {
    title: string;
    body: string;
    ctaType: string;
    status: PostStatus;
    targetDate: string;
  }) => Promise<void>;
  onUpdatePost: (
    postId: string,
    updates: {title: string; body: string; ctaType: string; status: PostStatus; targetDate: string}
  ) => Promise<void>;
  onDeletePost: (postId: string) => Promise<void>;
}

export function PostsSection({
  client,
  posts,
  onCreatePost,
  onUpdatePost,
  onDeletePost,
}: PostsSectionProps) {
  const [theme, setTheme] = useState(SEASONAL_POST_THEMES[0]);
  const [ctaType, setCtaType] = useState('Appeler');
  const [targetDate, setTargetDate] = useState(() => new Date().toISOString().slice(0, 10));
  const [generating, setGenerating] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [copiedId, setCopiedId] = useState<string | null>(null);

  const handleGenerate = async () => {
    if (!theme.trim()) return;
    setGenerating(true);
    setError(null);
    try {
      const res = await fetch('/api/ai/generate-post', {
        method: 'POST',
        headers: {'Content-Type': 'application/json'},
        body: JSON.stringify({
          companyName: client.name,
          city: client.city,
          departments: client.departments,
          theme: theme.trim(),
          ctaType,
        }),
      });
      const data = (await res.json()) as {
        title?: string;
        body?: string;
        recommendedCta?: string;
        error?: string;
      };
      if (!res.ok || !data.body) {
        setError(data.error || 'Impossible de générer la publication.');
        return;
      }

      await onCreatePost({
        title: data.title || theme.trim(),
        body: data.body,
        ctaType: data.recommendedCta || ctaType,
        status: 'brouillon',
        targetDate,
      });
    } catch {
      setError('Erreur réseau lors de la génération.');
    } finally {
      setGenerating(false);
    }
  };

  const handleCopy = async (post: GooglePostDraft) => {
    await navigator.clipboard.writeText(`${post.title}\n\n${post.body}`);
    setCopiedId(post.id);
    setTimeout(() => setCopiedId(null), 2000);
  };

  return (
    <div className="space-y-6">
      {/* Générateur de post saisonnier */}
      <section className="bg-white border border-[#E2E8F0] rounded-xl p-5 space-y-4">
        <div>
          <h3 className="font-display text-base font-semibold text-[#0F172A]">
            Créer un Google Post saisonnier pour {client.name}
          </h3>
          <p className="text-xs text-[#64748B] mt-0.5">
            Publier 1 à 2 posts par mois montre à Google que la fiche est active et capte des appels locaux.
          </p>
        </div>

        <div className="flex flex-wrap gap-2">
          {SEASONAL_POST_THEMES.map((preset) => (
            <button
              key={preset}
              type="button"
              onClick={() => setTheme(preset)}
              className={`px-3 py-1.5 text-xs font-medium rounded-lg border transition-colors cursor-pointer ${
                theme === preset
                  ? 'border-[#1E3A5F] bg-[#EEF3F8] text-[#1E3A5F]'
                  : 'border-[#E2E8F0] text-[#475569] hover:bg-[#F8FAFC]'
              }`}
            >
              {preset}
            </button>
          ))}
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-12 gap-3">
          <div className="sm:col-span-6">
            <label className="block text-xs font-medium text-[#475569] mb-1">Sujet personnalisé</label>
            <input
              type="text"
              value={theme}
              onChange={(e) => setTheme(e.target.value)}
              className="w-full px-3 py-2.5 text-sm border border-[#CBD5E1] rounded-lg focus:outline-none focus:ring-2 focus:ring-[#1E3A5F]/20"
            />
          </div>
          <div className="sm:col-span-3">
            <label className="block text-xs font-medium text-[#475569] mb-1">Bouton Google</label>
            <select
              value={ctaType}
              onChange={(e) => setCtaType(e.target.value)}
              className="w-full px-3 py-2.5 text-sm border border-[#CBD5E1] rounded-lg bg-white"
            >
              <option value="Appeler">Appeler</option>
              <option value="En savoir plus">En savoir plus</option>
              <option value="Demander un devis">Demander un devis</option>
            </select>
          </div>
          <div className="sm:col-span-3">
            <label className="block text-xs font-medium text-[#475569] mb-1">Date prévue</label>
            <input
              type="date"
              value={targetDate}
              onChange={(e) => setTargetDate(e.target.value)}
              className="w-full px-3 py-2.5 text-sm border border-[#CBD5E1] rounded-lg tabular-nums"
            />
          </div>
        </div>

        {error && <p className="text-xs text-[#DC2626]">{error}</p>}

        <div className="flex justify-end">
          <button
            type="button"
            onClick={() => void handleGenerate()}
            disabled={generating || !theme.trim()}
            className="inline-flex items-center gap-2 px-5 py-2.5 rounded-lg bg-[#1E3A5F] text-white text-sm font-semibold hover:bg-[#152B47] disabled:opacity-50 cursor-pointer min-h-[42px]"
          >
            {generating ? <Loader2 className="w-4 h-4 animate-spin" /> : <Sparkles className="w-4 h-4" />}
            Générer le post
          </button>
        </div>
      </section>

      {/* Historique des posts */}
      {posts.length === 0 ? (
        <div className="bg-white border border-[#E2E8F0] rounded-xl p-8 text-center">
          <p className="text-sm text-[#475569]">
            Aucun Google Post préparé pour ce client. Choisissez un thème saisonnier ci-dessus pour générer votre première publication.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {posts.map((post) => (
            <article key={post.id} className="bg-white border border-[#E2E8F0] rounded-xl p-5 flex flex-col justify-between gap-4">
              <div>
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <p className="text-xs text-[#64748B] tabular-nums">
                      {post.targetDate || 'Sans date'} · CTA : {post.ctaType} ·{' '}
                      <span className={post.status === 'publie' ? 'text-[#16A34A] font-medium' : 'text-[#D97706] font-medium'}>
                        {post.status === 'publie' ? 'Publié' : 'Brouillon'}
                      </span>
                    </p>
                    <h4 className="font-display text-base font-semibold text-[#0F172A] mt-1">
                      {post.title}
                    </h4>
                  </div>
                  <button
                    type="button"
                    onClick={() => void onDeletePost(post.id)}
                    aria-label="Supprimer le post"
                    className="p-1.5 text-[#94A3B8] hover:text-[#DC2626] hover:bg-red-50 rounded-lg cursor-pointer"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
                <p className="text-sm text-[#475569] mt-2.5 whitespace-pre-line leading-relaxed">
                  {post.body}
                </p>
              </div>

              <div className="flex items-center justify-between gap-2 pt-3 border-t border-[#E2E8F0]">
                <button
                  type="button"
                  onClick={() => void handleCopy(post)}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-[#CBD5E1] text-xs font-medium text-[#0F172A] hover:bg-[#F1F5F9] cursor-pointer min-h-[36px]"
                >
                  {copiedId === post.id ? <Check className="w-3.5 h-3.5 text-[#16A34A]" /> : <Copy className="w-3.5 h-3.5" />}
                  {copiedId === post.id ? 'Copié' : 'Copier le texte'}
                </button>
                <button
                  type="button"
                  onClick={() =>
                    void onUpdatePost(post.id, {
                      title: post.title,
                      body: post.body,
                      ctaType: post.ctaType,
                      targetDate: post.targetDate,
                      status: post.status === 'publie' ? 'brouillon' : 'publie',
                    })
                  }
                  className="text-xs font-semibold text-[#1E3A5F] hover:underline cursor-pointer"
                >
                  {post.status === 'publie' ? 'Repasser en brouillon' : 'Marquer publié'}
                </button>
              </div>
            </article>
          ))}
        </div>
      )}
    </div>
  );
}
