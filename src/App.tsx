import {useCallback, useEffect, useMemo, useState} from 'react';
import {APIProvider} from '@vis.gl/react-google-maps';
import {onAuthStateChanged, signInWithPopup, signOut, type User} from 'firebase/auth';
import {
  ArrowLeft,
  Building2,
  ClipboardCheck,
  FileText,
  LayoutDashboard,
  Megaphone,
  MessageSquareText,
  Pencil,
  Plus,
  QrCode,
  Settings,
  Star,
  TrendingUp,
  Users,
} from 'lucide-react';
import type {
  AppSection,
  AuditItem,
  AuditStatus,
  GooglePostDraft,
  KeywordGridEntry,
  LivePlaceData,
  LoggedReview,
  PostStatus,
  ReplyStatus,
  ReviewSnapshot,
  RooferClient,
  UserProfile,
} from './types';
import {auth, googleProvider} from './lib/firebase';
import {
  createClientWithDefaultAudit,
  createGooglePost,
  createKeywordGridEntry,
  createLoggedReview,
  deleteClientRecord,
  deleteGooglePost,
  deleteKeywordGridEntry,
  deleteLoggedReview,
  deleteReviewSnapshot,
  ensureUserProfile,
  listAuditItems,
  listClients,
  listGooglePosts,
  listKeywordGrid,
  listLoggedReviews,
  listReviewSnapshots,
  updateAuditItemAndSyncCount,
  updateClientDetails,
  updateGooglePost,
  updateKeywordGridEntry,
  updateLoggedReview,
  updateUserProfile,
  upsertReviewSnapshot,
  type CreateClientInput,
} from './lib/firestoreService';
import {buildGoogleReviewUrl, CLIENT_STATUS_LABELS} from './lib/roofingPresets';
import {LoginView} from './components/LoginView';
import {PortfolioView} from './components/PortfolioView';
import {ClientFormModal} from './components/ClientFormModal';
import {ClientMapPanel} from './components/ClientMapPanel';
import {AuditSection} from './components/AuditSection';
import {ReviewsSection} from './components/ReviewsSection';
import {GrowthSection} from './components/GrowthSection';
import {CollectSection} from './components/CollectSection';
import {PostsSection} from './components/PostsSection';
import {ReportView} from './components/ReportView';
import {SettingsView} from './components/SettingsView';
import {OfflineIndicator, PWAInstallButton} from './components/PWAControls';

const MAPS_API_KEY = (import.meta.env.VITE_GOOGLE_MAPS_API_KEY as string | undefined) || '';

export default function App() {
  const [authReady, setAuthReady] = useState(false);
  const [user, setUser] = useState<User | null>(null);
  const [authError, setAuthError] = useState<string | null>(null);
  const [profile, setProfile] = useState<UserProfile | null>(null);

  const [clients, setClients] = useState<RooferClient[]>([]);
  const [clientsLoading, setClientsLoading] = useState(false);
  const [selectedClientId, setSelectedClientId] = useState<string | null>(null);
  const [section, setSection] = useState<AppSection>('portfolio');

  const [auditItems, setAuditItems] = useState<AuditItem[]>([]);
  const [reviews, setReviews] = useState<LoggedReview[]>([]);
  const [posts, setPosts] = useState<GooglePostDraft[]>([]);
  const [snapshots, setSnapshots] = useState<ReviewSnapshot[]>([]);
  const [keywords, setKeywords] = useState<KeywordGridEntry[]>([]);
  const [clientDataLoading, setClientDataLoading] = useState(false);
  const [livePlaceData, setLivePlaceData] = useState<LivePlaceData | null>(null);

  const [showClientModal, setShowClientModal] = useState(false);
  const [editingClient, setEditingClient] = useState<RooferClient | null>(null);
  const [clientToDelete, setClientToDelete] = useState<RooferClient | null>(null);
  const [toast, setToast] = useState<string | null>(null);
  const [mapsQuotaHit, setMapsQuotaHit] = useState(false);

  const showToast = useCallback((message: string) => {
    setToast(message);
    setTimeout(() => setToast((curr) => (curr === message ? null : curr)), 2800);
  }, []);

  useEffect(() => {
    const onQuota = () => setMapsQuotaHit(true);
    window.addEventListener('gmp-quota-exceeded', onQuota);
    return () => window.removeEventListener('gmp-quota-exceeded', onQuota);
  }, []);

  useEffect(() => {
    const unsub = onAuthStateChanged(auth, (u) => {
      setUser(u);
      setAuthReady(true);
    });
    return unsub;
  }, []);

  // Chargement initial profil + clients une fois authentifié
  useEffect(() => {
    if (!authReady || !user) {
      setProfile(null);
      setClients([]);
      setSelectedClientId(null);
      return;
    }

    let cancelled = false;
    const load = async () => {
      setClientsLoading(true);
      try {
        const [prof, list] = await Promise.all([
          ensureUserProfile(user.uid, {
            displayName: user.displayName || 'Freelance SEO',
            email: user.email || '',
          }),
          listClients(user.uid),
        ]);
        if (cancelled) return;
        setProfile(prof);
        setClients(list);
      } finally {
        if (!cancelled) setClientsLoading(false);
      }
    };

    void load();
    return () => {
      cancelled = true;
    };
  }, [authReady, user]);

  const selectedClient = useMemo(
    () => clients.find((c) => c.id === selectedClientId) ?? null,
    [clients, selectedClientId]
  );

  // Chargement des sous-collections pour le couvreur actif
  useEffect(() => {
    if (!authReady || !user || !selectedClientId) {
      setAuditItems([]);
      setReviews([]);
      setPosts([]);
      setSnapshots([]);
      setKeywords([]);
      setLivePlaceData(null);
      return;
    }

    let cancelled = false;
    const loadClientData = async () => {
      setClientDataLoading(true);
      setLivePlaceData(null);
      try {
        const [auditList, revList, postList, snapList, kwList] = await Promise.all([
          listAuditItems(user.uid, selectedClientId),
          listLoggedReviews(user.uid, selectedClientId),
          listGooglePosts(user.uid, selectedClientId),
          listReviewSnapshots(user.uid, selectedClientId),
          listKeywordGrid(user.uid, selectedClientId),
        ]);
        if (cancelled) return;
        setAuditItems(auditList);
        setReviews(revList);
        setPosts(postList);
        setSnapshots(snapList);
        setKeywords(kwList);
      } finally {
        if (!cancelled) setClientDataLoading(false);
      }
    };

    void loadClientData();
    return () => {
      cancelled = true;
    };
  }, [authReady, user, selectedClientId]);

  const handleSignIn = async () => {
    setAuthError(null);
    try {
      await signInWithPopup(auth, googleProvider);
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      if (msg.includes('popup-closed-by-user')) return;
      setAuthError('Connexion impossible. Autorisez la fenêtre Google et réessayez.');
    }
  };

  const handleSignOut = async () => {
    await signOut(auth);
    setSection('portfolio');
  };

  const handleSaveClient = async (input: CreateClientInput) => {
    if (!user) return;
    if (editingClient) {
      await updateClientDetails(editingClient.id, input);
      setClients((prev) =>
        prev
          .map((c) =>
            c.id === editingClient.id
              ? {
                  ...c,
                  ...input,
                  postalCode: input.postalCode ?? c.postalCode,
                  address: input.address ?? c.address,
                  phone: input.phone ?? c.phone,
                  website: input.website ?? c.website,
                  departments: input.departments ?? c.departments,
                  services: input.services ?? c.services,
                  placeId: input.placeId ?? c.placeId,
                  siret: input.siret ?? c.siret,
                  notes: input.notes ?? c.notes,
                  manualRating: input.manualRating ?? c.manualRating,
                  manualReviewCount: input.manualReviewCount ?? c.manualReviewCount,
                  targetRating: input.targetRating ?? c.targetRating,
                }
              : c
          )
          .sort((a, b) => a.name.localeCompare(b.name, 'fr'))
      );
      showToast('Fiche couvreur mise à jour.');
    } else {
      const created = await createClientWithDefaultAudit(user.uid, input);
      setClients((prev) => [...prev, created].sort((a, b) => a.name.localeCompare(b.name, 'fr')));
      setSelectedClientId(created.id);
      setSection('overview');
      showToast('Couvreur ajouté avec checklist SEO local prête.');
    }
    setEditingClient(null);
  };

  const handleConfirmDeleteClient = async () => {
    if (!clientToDelete) return;
    const id = clientToDelete.id;
    await deleteClientRecord(id);
    setClients((prev) => prev.filter((c) => c.id !== id));
    if (selectedClientId === id) {
      setSelectedClientId(null);
      setSection('portfolio');
    }
    setClientToDelete(null);
    showToast('Client supprimé.');
  };

  const handleUpdateAuditItem = async (
    itemId: string,
    updates: {status: AuditStatus; profileUrl: string; note: string}
  ) => {
    if (!selectedClient) return;
    const nextItems = auditItems.map((i) => (i.id === itemId ? {...i, ...updates} : i));
    const nextDone = nextItems.filter((i) => i.status === 'valide').length;
    await updateAuditItemAndSyncCount(selectedClient.id, itemId, updates, nextDone, nextItems.length);
    setAuditItems(nextItems);
    const nextStatus =
      nextDone >= nextItems.length && nextItems.length > 0
        ? 'complet'
        : nextDone >= Math.ceil(nextItems.length * 0.6)
        ? 'suivi_actif'
        : 'a_optimiser';
    setClients((prev) =>
      prev.map((c) =>
        c.id === selectedClient.id
          ? {...c, auditDoneCount: nextDone, auditTotalCount: nextItems.length, status: nextStatus}
          : c
      )
    );
  };

  const handleCreateReview = async (input: {
    authorName: string;
    rating: number;
    comment: string;
    reviewDate: string;
    replyDraft?: string;
    replyStatus?: ReplyStatus;
    source: 'manuel' | 'google';
  }) => {
    if (!user || !selectedClient) return;
    const created = await createLoggedReview(user.uid, selectedClient.id, input);
    setReviews((prev) => [created, ...prev]);
    showToast('Avis ajouté au suivi des réponses.');
  };

  const handleUpdateReview = async (
    reviewId: string,
    updates: {
      authorName: string;
      rating: number;
      comment: string;
      reviewDate: string;
      replyDraft: string;
      replyStatus: ReplyStatus;
    }
  ) => {
    if (!selectedClient) return;
    await updateLoggedReview(selectedClient.id, reviewId, updates);
    setReviews((prev) => prev.map((r) => (r.id === reviewId ? {...r, ...updates} : r)));
    showToast('Avis mis à jour.');
  };

  const handleDeleteReview = async (reviewId: string) => {
    if (!selectedClient) return;
    await deleteLoggedReview(selectedClient.id, reviewId);
    setReviews((prev) => prev.filter((r) => r.id !== reviewId));
  };

  const handleCreatePost = async (input: {
    title: string;
    body: string;
    ctaType: string;
    status: PostStatus;
    targetDate: string;
  }) => {
    if (!user || !selectedClient) return;
    const created = await createGooglePost(user.uid, selectedClient.id, input);
    setPosts((prev) => [created, ...prev]);
    showToast('Google Post ajouté aux brouillons.');
  };

  const handleUpdatePost = async (
    postId: string,
    updates: {title: string; body: string; ctaType: string; status: PostStatus; targetDate: string}
  ) => {
    if (!selectedClient) return;
    await updateGooglePost(selectedClient.id, postId, updates);
    setPosts((prev) => prev.map((p) => (p.id === postId ? {...p, ...updates} : p)));
  };

  const handleDeletePost = async (postId: string) => {
    if (!selectedClient) return;
    await deleteGooglePost(selectedClient.id, postId);
    setPosts((prev) => prev.filter((p) => p.id !== postId));
  };

  const handleUpsertSnapshot = async (input: {
    monthKey: string;
    rating: number;
    reviewCount: number;
    note: string;
  }) => {
    if (!user || !selectedClient) return;
    const saved = await upsertReviewSnapshot(user.uid, selectedClient.id, input);
    setSnapshots((prev) =>
      [...prev.filter((s) => s.id !== saved.id), saved].sort((a, b) =>
        a.monthKey.localeCompare(b.monthKey)
      )
    );
    showToast(`Relevé ${saved.monthKey} enregistré.`);
  };

  const handleDeleteSnapshot = async (snapshotId: string) => {
    if (!selectedClient) return;
    await deleteReviewSnapshot(selectedClient.id, snapshotId);
    setSnapshots((prev) => prev.filter((s) => s.id !== snapshotId));
    showToast('Relevé mensuel supprimé.');
  };

  const handleCreateKeyword = async (input: {
    keyword: string;
    zoneLabels?: string[];
    ranks?: number[];
    checkedDate?: string;
  }) => {
    if (!user || !selectedClient) return;
    const created = await createKeywordGridEntry(user.uid, selectedClient.id, input);
    setKeywords((prev) => [...prev, created].sort((a, b) => a.keyword.localeCompare(b.keyword, 'fr')));
    showToast('Mot-clé ajouté à la grille 3×3.');
  };

  const handleUpdateKeyword = async (
    keywordId: string,
    updates: {
      keyword: string;
      zoneLabels: string[];
      ranks: number[];
      checkedDate: string;
    }
  ) => {
    if (!selectedClient) return;
    await updateKeywordGridEntry(selectedClient.id, keywordId, updates);
    setKeywords((prev) =>
      prev
        .map((k) => (k.id === keywordId ? {...k, ...updates} : k))
        .sort((a, b) => a.keyword.localeCompare(b.keyword, 'fr'))
    );
    showToast('Position locale mise à jour.');
  };

  const handleDeleteKeyword = async (keywordId: string) => {
    if (!selectedClient) return;
    await deleteKeywordGridEntry(selectedClient.id, keywordId);
    setKeywords((prev) => prev.filter((k) => k.id !== keywordId));
    showToast('Mot-clé supprimé.');
  };

  const handleSaveProfile = async (updates: {
    displayName: string;
    agencyName: string;
    email: string;
    phone: string;
  }) => {
    if (!user) return;
    await updateUserProfile(user.uid, updates);
    setProfile((prev) => (prev ? {...prev, ...updates} : {uid: user.uid, ...updates}));
    showToast('Profil enregistré.');
  };

  const clientNavItems: Array<{key: AppSection; label: string; shortLabel: string; icon: typeof LayoutDashboard}> = [
    {key: 'overview', label: 'Synthèse', shortLabel: 'Fiche', icon: LayoutDashboard},
    {key: 'audit', label: 'Audit & NAP', shortLabel: 'Audit', icon: ClipboardCheck},
    {key: 'reviews', label: 'Avis & IA', shortLabel: 'Avis', icon: MessageSquareText},
    {key: 'growth', label: 'Suivi & Grille', shortLabel: 'Suivi', icon: TrendingUp},
    {key: 'collect', label: 'Collecte & QR', shortLabel: 'QR Code', icon: QrCode},
    {key: 'posts', label: 'Posts Google', shortLabel: 'Posts', icon: Megaphone},
    {key: 'report', label: 'Rapport PDF', shortLabel: 'Rapport', icon: FileText},
  ];

  const pageTitle = (() => {
    if (section === 'portfolio') return 'Mes couvreurs';
    if (section === 'settings') return 'Paramètres';
    if (!selectedClient) return 'Mes couvreurs';
    const found = clientNavItems.find((i) => i.key === section);
    return found ? `${selectedClient.name} · ${found.label}` : selectedClient.name;
  })();

  const mapsBanner = mapsQuotaHit ? (
    <div className="bg-amber-50 border-b border-amber-200 text-amber-900 px-4 py-2.5 text-xs md:text-sm text-center sticky top-0 z-50 no-print">
      <span>
        Google Maps Platform quota reached. If you are the app owner, visit{' '}
        <a
          href="https://developers.google.com/maps/ai/ai-studio?utm_campaign=gmp_mcp_codeassist_v1_aistudio#quota_exceeded_errors"
          target="_blank"
          rel="noopener noreferrer"
          className="underline font-semibold text-amber-950 hover:text-amber-800"
        >
          maps developer site
        </a>{' '}
        for instructions to update your account.
      </span>
    </div>
  ) : null;

  const content = !authReady ? (
    <div className="min-h-screen flex items-center justify-center bg-[#F6F7F9]">
      <p className="text-sm text-[#475569]">Chargement de ToitLocal…</p>
    </div>
  ) : !user ? (
    <LoginView onSignIn={handleSignIn} error={authError} />
  ) : (
    <div className="min-h-screen bg-[#F6F7F9] flex flex-col lg:flex-row">
      {/* Sidebar Desktop */}
      <aside className="hidden lg:flex lg:flex-col lg:w-[248px] lg:fixed lg:inset-y-0 bg-white border-r border-[#E2E8F0] z-30 no-print">
        <div className="px-5 py-5 border-b border-[#E2E8F0] flex items-center gap-3">
          <img
            src="/src/assets/images/toitlocal_app_icon_1798617947036.jpg"
            alt="Logo ToitLocal"
            referrerPolicy="no-referrer"
            className="w-8 h-8 rounded-lg object-cover border border-[#E2E8F0]"
          />
          <span className="font-display text-lg font-bold tracking-tight text-[#0F172A] whitespace-nowrap">
            ToitLocal
          </span>
        </div>

        <nav className="flex-1 overflow-y-auto px-3 py-4 space-y-5">
          <div className="space-y-1">
            <button
              type="button"
              onClick={() => setSection('portfolio')}
              className={`w-full flex items-center gap-2.5 px-3 py-2 rounded-lg text-sm font-medium transition-colors cursor-pointer whitespace-nowrap ${
                section === 'portfolio'
                  ? 'bg-[#EEF3F8] text-[#1E3A5F]'
                  : 'text-[#475569] hover:bg-[#F8FAFC] hover:text-[#0F172A]'
              }`}
            >
              <Users className="w-4 h-4 shrink-0" />
              Portefeuille clients
            </button>
          </div>

          {selectedClient && (
            <div className="space-y-1 pt-4 border-t border-[#E2E8F0]">
              <div className="px-3 pb-2">
                <p className="text-[11px] font-medium text-[#64748B]">Client sélectionné</p>
                <p className="text-sm font-semibold text-[#0F172A] truncate mt-0.5">
                  {selectedClient.name}
                </p>
                <p className="text-xs text-[#64748B] truncate">{selectedClient.city}</p>
              </div>
              {clientNavItems.map((item) => {
                const Icon = item.icon;
                const active = section === item.key;
                return (
                  <button
                    key={item.key}
                    type="button"
                    onClick={() => setSection(item.key)}
                    className={`w-full flex items-center gap-2.5 px-3 py-2 rounded-lg text-sm font-medium transition-colors cursor-pointer whitespace-nowrap ${
                      active
                        ? 'bg-[#EEF3F8] text-[#1E3A5F]'
                        : 'text-[#475569] hover:bg-[#F8FAFC] hover:text-[#0F172A]'
                    }`}
                  >
                    <Icon className="w-4 h-4 shrink-0" />
                    {item.label}
                  </button>
                );
              })}
            </div>
          )}

          <div className="space-y-1 pt-4 border-t border-[#E2E8F0]">
            <button
              type="button"
              onClick={() => setSection('settings')}
              className={`w-full flex items-center gap-2.5 px-3 py-2 rounded-lg text-sm font-medium transition-colors cursor-pointer whitespace-nowrap ${
                section === 'settings'
                  ? 'bg-[#EEF3F8] text-[#1E3A5F]'
                  : 'text-[#475569] hover:bg-[#F8FAFC] hover:text-[#0F172A]'
              }`}
            >
              <Settings className="w-4 h-4 shrink-0" />
              Paramètres
            </button>
          </div>
        </nav>

        <div className="p-3 border-t border-[#E2E8F0] space-y-2.5">
          <PWAInstallButton />
          <div className="px-2 py-1">
            <p className="text-xs font-medium text-[#0F172A] truncate">
              {profile?.displayName || user.displayName}
            </p>
            <p className="text-[11px] text-[#64748B] truncate">
              {profile?.agencyName || 'Freelance SEO'}
            </p>
          </div>
        </div>
      </aside>

      {/* Contenu principal */}
      <div className="flex-1 lg:pl-[248px] flex flex-col min-w-0">
        {/* Top bar compacte */}
        <header className="sticky top-0 z-20 h-[56px] bg-white/95 backdrop-blur-md border-b border-[#E2E8F0] px-4 lg:px-8 flex items-center justify-between gap-4 no-print">
          <div className="flex items-center gap-2.5 min-w-0">
            {section !== 'portfolio' && section !== 'settings' && selectedClient && (
              <button
                type="button"
                onClick={() => setSection('portfolio')}
                aria-label="Retour aux clients"
                className="lg:hidden min-h-[40px] min-w-[40px] -ml-2 inline-flex items-center justify-center rounded-lg text-[#475569] hover:bg-[#F1F5F9] cursor-pointer shrink-0"
              >
                <ArrowLeft className="w-5 h-5" />
              </button>
            )}
            <img
              src="/src/assets/images/toitlocal_app_icon_1798617947036.jpg"
              alt="Logo ToitLocal"
              referrerPolicy="no-referrer"
              className="lg:hidden w-7 h-7 rounded-md object-cover shrink-0"
            />
            <h1 className="font-display text-base sm:text-lg font-semibold text-[#0F172A] truncate">
              {pageTitle}
            </h1>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            {selectedClient && section !== 'portfolio' && section !== 'settings' && (
              <button
                type="button"
                onClick={() => {
                  setEditingClient(selectedClient);
                  setShowClientModal(true);
                }}
                className="hidden sm:inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-[#CBD5E1] text-xs font-medium text-[#0F172A] hover:bg-[#F1F5F9] cursor-pointer whitespace-nowrap min-h-[38px]"
              >
                <Pencil className="w-3.5 h-3.5" />
                Modifier fiche
              </button>
            )}

            <button
              type="button"
              onClick={() => {
                setEditingClient(null);
                setShowClientModal(true);
              }}
              className="inline-flex items-center justify-center gap-1.5 px-3.5 sm:px-4 py-2 rounded-lg bg-[#1E3A5F] text-white text-xs sm:text-sm font-semibold hover:bg-[#152B47] cursor-pointer whitespace-nowrap min-h-[40px]"
            >
              <Plus className="w-4 h-4" />
              <span className="hidden sm:inline">Ajouter un couvreur</span>
              <span className="sm:hidden">Ajouter</span>
            </button>
          </div>
        </header>

        {/* Main viewport */}
        <main className="flex-1 p-4 lg:p-8 pb-24 lg:pb-10 max-w-[1280px] w-full mx-auto">
          {section === 'portfolio' && (
            <PortfolioView
              clients={clients}
              loading={clientsLoading}
              onSelectClient={(c, target) => {
                setSelectedClientId(c.id);
                setSection(target || 'overview');
              }}
              onAddClient={() => {
                setEditingClient(null);
                setShowClientModal(true);
              }}
              onDeleteClient={(c) => setClientToDelete(c)}
            />
          )}

          {section === 'settings' && (
            <SettingsView
              profile={profile}
              onSaveProfile={handleSaveProfile}
              onSignOut={handleSignOut}
            />
          )}

          {selectedClient && section === 'overview' && (
            <div className="space-y-6">
              {/* Carte identité */}
              <section className="bg-white border border-[#E2E8F0] rounded-xl p-5 sm:p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div className="min-w-0">
                  <div className="flex items-center gap-2 flex-wrap text-xs text-[#64748B]">
                    <span>{CLIENT_STATUS_LABELS[selectedClient.status]}</span>
                    <span aria-hidden="true">·</span>
                    <span>{selectedClient.city}{selectedClient.postalCode ? ` (${selectedClient.postalCode})` : ''}</span>
                    {selectedClient.phone && (
                      <>
                        <span aria-hidden="true">·</span>
                        <span className="tabular-nums">{selectedClient.phone}</span>
                      </>
                    )}
                  </div>
                  <h2 className="font-display text-2xl font-bold text-[#0F172A] mt-1">
                    {selectedClient.name}
                  </h2>
                  <p className="text-sm text-[#475569] mt-1">{selectedClient.services}</p>
                </div>

                <div className="flex flex-wrap items-center gap-2 shrink-0">
                  <button
                    type="button"
                    onClick={() => {
                      setEditingClient(selectedClient);
                      setShowClientModal(true);
                    }}
                    className="sm:hidden inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-[#CBD5E1] text-xs font-medium text-[#0F172A] min-h-[40px] cursor-pointer"
                  >
                    <Pencil className="w-3.5 h-3.5" />
                    Modifier
                  </button>
                  <button
                    type="button"
                    onClick={() => setSection('report')}
                    className="inline-flex items-center gap-1.5 px-3 py-2.5 rounded-lg border border-[#CBD5E1] text-[#0F172A] text-xs font-medium hover:bg-[#F8FAFC] cursor-pointer whitespace-nowrap min-h-[42px]"
                  >
                    <FileText className="w-4 h-4" />
                    Rapport PDF
                  </button>
                  <button
                    type="button"
                    onClick={() => setSection('collect')}
                    className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-lg bg-[#EEF3F8] text-[#1E3A5F] text-xs font-semibold hover:bg-[#DCE7F2] cursor-pointer whitespace-nowrap min-h-[42px]"
                  >
                    <QrCode className="w-4 h-4" />
                    QR code & lien d’avis
                  </button>
                </div>
              </section>

              {/* Indicateurs client */}
              <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
                <div className="bg-white border border-[#E2E8F0] rounded-xl p-4 sm:p-5">
                  <p className="text-xs text-[#64748B]">Note Google</p>
                  <p className="font-display text-2xl font-bold text-[#0F172A] mt-1 tabular-nums inline-flex items-center gap-1.5">
                    {typeof livePlaceData?.rating === 'number' || selectedClient.manualRating > 0 ? (
                      <>
                        <Star className="w-5 h-5 text-[#D97706] fill-[#D97706]" />
                        {(livePlaceData?.rating ?? selectedClient.manualRating)
                          .toFixed(1)
                          .replace('.', ',')}
                      </>
                    ) : (
                      '—'
                    )}
                  </p>
                </div>
                <div className="bg-white border border-[#E2E8F0] rounded-xl p-4 sm:p-5">
                  <p className="text-xs text-[#64748B]">Avis Google</p>
                  <p className="font-display text-2xl font-bold text-[#0F172A] mt-1 tabular-nums">
                    {livePlaceData?.userRatingCount ?? selectedClient.manualReviewCount}
                  </p>
                </div>
                <div className="bg-white border border-[#E2E8F0] rounded-xl p-4 sm:p-5">
                  <p className="text-xs text-[#64748B]">Checklist SEO</p>
                  <p className="font-display text-2xl font-bold text-[#0F172A] mt-1 tabular-nums">
                    {selectedClient.auditTotalCount > 0
                      ? `${Math.round(
                          (selectedClient.auditDoneCount / selectedClient.auditTotalCount) * 100
                        )} %`
                      : '0 %'}
                  </p>
                </div>
                <div className="bg-white border border-[#E2E8F0] rounded-xl p-4 sm:p-5">
                  <p className="text-xs text-[#64748B]">Lien d’avis direct</p>
                  <p className="text-sm font-semibold mt-2">
                    {buildGoogleReviewUrl(selectedClient.placeId) ? (
                      <span className="text-[#16A34A]">Actif (Place ID lié)</span>
                    ) : (
                      <span className="text-[#D97706]">Place ID manquant</span>
                    )}
                  </p>
                </div>
              </div>

              {/* Carte Google Maps live */}
              {MAPS_API_KEY ? (
                <ClientMapPanel
                  client={selectedClient}
                  onLiveDataLoaded={(data) => setLivePlaceData(data)}
                />
              ) : (
                <div className="bg-white border border-[#E2E8F0] rounded-xl p-6 text-sm text-[#475569]">
                  <p className="font-semibold text-[#0F172A] flex items-center gap-2">
                    <Building2 className="w-4 h-4 text-[#1E3A5F]" />
                    Carte interactive Google Maps non configurée
                  </p>
                  <p className="text-xs text-[#64748B] mt-1">
                    Renseignez la variable d’environnement `VITE_GOOGLE_MAPS_API_KEY` pour afficher la carte interactive et importer les avis Google en direct.
                  </p>
                </div>
              )}

              {/* Accès rapides aux modules */}
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                {[
                  {
                    section: 'audit' as AppSection,
                    title: 'Audit & annuaires NAP',
                    desc: `${selectedClient.auditDoneCount}/${selectedClient.auditTotalCount} points validés · Balise Schema.org`,
                  },
                  {
                    section: 'reviews' as AppSection,
                    title: 'Avis & réponses IA',
                    desc: `${reviews.length} avis suivis · Réponses en français`,
                  },
                  {
                    section: 'growth' as AppSection,
                    title: 'Suivi & Grille 3×3',
                    desc: `${snapshots.length} relevé${snapshots.length > 1 ? 's' : ''} mensuel${snapshots.length > 1 ? 's' : ''} · ${keywords.length} mot${keywords.length > 1 ? 's' : ''}-clé${keywords.length > 1 ? 's' : ''}`,
                  },
                  {
                    section: 'posts' as AppSection,
                    title: 'Google Posts & rapport',
                    desc: `${posts.length} posts préparés · Export PDF marque blanche`,
                  },
                ].map((card) => (
                  <button
                    key={card.section}
                    type="button"
                    onClick={() => setSection(card.section)}
                    className="bg-white border border-[#E2E8F0] rounded-xl p-5 text-left hover:border-[#1E3A5F] transition-colors cursor-pointer"
                  >
                    <p className="font-display text-sm font-semibold text-[#0F172A]">
                      {card.title}
                    </p>
                    <p className="text-xs text-[#64748B] mt-1 tabular-nums">{card.desc}</p>
                  </button>
                ))}
              </div>
            </div>
          )}

          {selectedClient && section === 'audit' && (
            clientDataLoading ? (
              <p className="text-sm text-[#64748B]">Chargement de la checklist…</p>
            ) : (
              <AuditSection
                client={selectedClient}
                items={auditItems}
                onUpdateItem={handleUpdateAuditItem}
              />
            )
          )}

          {selectedClient && section === 'reviews' && (
            clientDataLoading ? (
              <p className="text-sm text-[#64748B]">Chargement des avis…</p>
            ) : (
              <ReviewsSection
                client={selectedClient}
                reviews={reviews}
                liveReviews={livePlaceData?.reviews ?? []}
                onCreateReview={handleCreateReview}
                onUpdateReview={handleUpdateReview}
                onDeleteReview={handleDeleteReview}
              />
            )
          )}

          {selectedClient && section === 'growth' && (
            clientDataLoading ? (
              <p className="text-sm text-[#64748B]">Chargement du suivi et de la grille…</p>
            ) : (
              <GrowthSection
                client={selectedClient}
                livePlaceData={livePlaceData}
                snapshots={snapshots}
                keywords={keywords}
                onUpsertSnapshot={handleUpsertSnapshot}
                onDeleteSnapshot={handleDeleteSnapshot}
                onCreateKeyword={handleCreateKeyword}
                onUpdateKeyword={handleUpdateKeyword}
                onDeleteKeyword={handleDeleteKeyword}
              />
            )
          )}

          {selectedClient && section === 'collect' && (
            <CollectSection
              client={selectedClient}
              onEditClient={() => {
                setEditingClient(selectedClient);
                setShowClientModal(true);
              }}
            />
          )}

          {selectedClient && section === 'posts' && (
            <PostsSection
              client={selectedClient}
              posts={posts}
              onCreatePost={handleCreatePost}
              onUpdatePost={handleUpdatePost}
              onDeletePost={handleDeletePost}
            />
          )}

          {selectedClient && section === 'report' && (
            <ReportView
              client={selectedClient}
              profile={profile}
              auditItems={auditItems}
              reviews={reviews}
              posts={posts}
              snapshots={snapshots}
              keywords={keywords}
            />
          )}
        </main>
      </div>

      {/* Barre d'onglets basse mobile (zone du pouce) */}
      <nav className="lg:hidden fixed bottom-0 left-0 right-0 z-30 h-[62px] bg-white/95 backdrop-blur-md border-t border-[#E2E8F0] grid grid-cols-5 items-center no-print">
        {selectedClient && section !== 'portfolio' && section !== 'settings' ? (
          <>
            {clientNavItems.slice(0, 5).map((item) => {
              const Icon = item.icon;
              const active = section === item.key;
              return (
                <button
                  key={item.key}
                  type="button"
                  onClick={() => setSection(item.key)}
                  className={`flex flex-col items-center justify-center min-h-[48px] text-[10px] font-medium cursor-pointer ${
                    active ? 'text-[#1E3A5F]' : 'text-[#64748B]'
                  }`}
                >
                  <Icon className="w-5 h-5" />
                  <span className="mt-1 truncate">{item.shortLabel}</span>
                </button>
              );
            })}
          </>
        ) : (
          <>
            <button
              type="button"
              onClick={() => setSection('portfolio')}
              className={`col-span-2 flex flex-col items-center justify-center min-h-[48px] text-[10px] font-medium cursor-pointer ${
                section === 'portfolio' ? 'text-[#1E3A5F]' : 'text-[#64748B]'
              }`}
            >
              <Users className="w-5 h-5" />
              <span className="mt-1">Clients</span>
            </button>
            <button
              type="button"
              onClick={() => {
                setEditingClient(null);
                setShowClientModal(true);
              }}
              className="flex flex-col items-center justify-center min-h-[48px] text-[10px] font-semibold text-[#1E3A5F] cursor-pointer"
            >
              <Plus className="w-5 h-5" />
              <span className="mt-1">Ajouter</span>
            </button>
            <button
              type="button"
              onClick={() => setSection('settings')}
              className={`col-span-2 flex flex-col items-center justify-center min-h-[48px] text-[10px] font-medium cursor-pointer ${
                section === 'settings' ? 'text-[#1E3A5F]' : 'text-[#64748B]'
              }`}
            >
              <Settings className="w-5 h-5" />
              <span className="mt-1">Paramètres</span>
            </button>
          </>
        )}
      </nav>

      {/* Modales */}
      {showClientModal && (
        <ClientFormModal
          initialClient={editingClient}
          mapsEnabled={Boolean(MAPS_API_KEY)}
          onClose={() => {
            setShowClientModal(false);
            setEditingClient(null);
          }}
          onSave={handleSaveClient}
        />
      )}

      {clientToDelete && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
          <div className="w-full max-w-sm bg-white border border-[#E2E8F0] rounded-xl p-6">
            <h3 className="font-display text-base font-semibold text-[#0F172A]">
              Supprimer {clientToDelete.name} ?
            </h3>
            <p className="text-sm text-[#475569] mt-2">
              Cette fiche sera retirée de votre portefeuille clients.
            </p>
            <div className="mt-5 flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setClientToDelete(null)}
                className="px-4 py-2 rounded-lg border border-[#CBD5E1] text-sm font-medium text-[#475569] cursor-pointer min-h-[40px]"
              >
                Annuler
              </button>
              <button
                type="button"
                onClick={() => void handleConfirmDeleteClient()}
                className="px-4 py-2 rounded-lg bg-[#DC2626] text-white text-sm font-semibold hover:bg-red-700 cursor-pointer min-h-[40px]"
              >
                Supprimer
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Toast discret */}
      {toast && (
        <div className="fixed top-16 right-4 z-50 bg-[#0F172A] text-white text-xs font-medium px-4 py-2.5 rounded-lg shadow-md no-print">
          {toast}
        </div>
      )}

      <OfflineIndicator />
    </div>
  );

  return (
    <>
      {mapsBanner}
      {MAPS_API_KEY ? (
        <APIProvider apiKey={MAPS_API_KEY} language="fr" region="FR">
          {content}
        </APIProvider>
      ) : (
        content
      )}
    </>
  );
}
