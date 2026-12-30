import {useMemo, useState} from 'react';
import {ArrowRight, Download, Plus, QrCode, Search, Star, Trash2} from 'lucide-react';
import type {ClientStatus, RooferClient} from '../types';
import {CLIENT_STATUS_LABELS, exportClientsToCsv} from '../lib/roofingPresets';

interface PortfolioViewProps {
  clients: RooferClient[];
  loading: boolean;
  onSelectClient: (client: RooferClient, targetSection?: 'overview' | 'collect') => void;
  onAddClient: () => void;
  onDeleteClient: (client: RooferClient) => void;
}

const FILTER_OPTIONS: Array<{value: 'all' | ClientStatus; label: string}> = [
  {value: 'all', label: 'Tous'},
  {value: 'priorite_avis', label: 'Priorité avis'},
  {value: 'a_optimiser', label: 'À optimiser'},
  {value: 'suivi_actif', label: 'Suivi actif'},
  {value: 'complet', label: 'Complet'},
];

const STATUS_TEXT_CLASS: Record<ClientStatus, string> = {
  a_optimiser: 'text-[#D97706]',
  priorite_avis: 'text-[#DC2626]',
  suivi_actif: 'text-[#1E3A5F]',
  complet: 'text-[#16A34A]',
};

export function PortfolioView({
  clients,
  loading,
  onSelectClient,
  onAddClient,
  onDeleteClient,
}: PortfolioViewProps) {
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<'all' | ClientStatus>('all');

  const stats = useMemo(() => {
    const total = clients.length;
    const withRating = clients.filter((c) => c.manualRating > 0);
    const avgRating =
      withRating.length > 0
        ? withRating.reduce((sum, c) => sum + c.manualRating, 0) / withRating.length
        : 0;
    const totalReviews = clients.reduce((sum, c) => sum + (c.manualReviewCount || 0), 0);
    const totalDone = clients.reduce((sum, c) => sum + (c.auditDoneCount || 0), 0);
    const totalTasks = clients.reduce((sum, c) => sum + (c.auditTotalCount || 0), 0);
    const auditPct = totalTasks > 0 ? Math.round((totalDone / totalTasks) * 100) : 0;
    return {total, avgRating, totalReviews, auditPct};
  }, [clients]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return clients.filter((c) => {
      if (statusFilter !== 'all' && c.status !== statusFilter) return false;
      if (!q) return true;
      return (
        c.name.toLowerCase().includes(q) ||
        c.city.toLowerCase().includes(q) ||
        c.departments.toLowerCase().includes(q)
      );
    });
  }, [clients, search, statusFilter]);

  return (
    <div className="space-y-6">
      {/* Synthèse portefeuille */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
        <div className="bg-white border border-[#E2E8F0] rounded-xl p-4 sm:p-5">
          <p className="text-xs font-medium text-[#64748B]">Couvreurs suivis</p>
          <p className="font-display text-2xl sm:text-3xl font-bold text-[#0F172A] mt-1 tabular-nums">
            {stats.total}
          </p>
        </div>
        <div className="bg-white border border-[#E2E8F0] rounded-xl p-4 sm:p-5">
          <p className="text-xs font-medium text-[#64748B]">Note moyenne Google</p>
          <p className="font-display text-2xl sm:text-3xl font-bold text-[#0F172A] mt-1 tabular-nums">
            {stats.avgRating > 0 ? `${stats.avgRating.toFixed(1).replace('.', ',')} / 5` : '—'}
          </p>
        </div>
        <div className="bg-white border border-[#E2E8F0] rounded-xl p-4 sm:p-5">
          <p className="text-xs font-medium text-[#64748B]">Total avis suivis</p>
          <p className="font-display text-2xl sm:text-3xl font-bold text-[#0F172A] mt-1 tabular-nums">
            {stats.totalReviews}
          </p>
        </div>
        <div className="bg-white border border-[#E2E8F0] rounded-xl p-4 sm:p-5">
          <p className="text-xs font-medium text-[#64748B]">Avancement checklists</p>
          <p className="font-display text-2xl sm:text-3xl font-bold text-[#0F172A] mt-1 tabular-nums">
            {stats.auditPct} %
          </p>
        </div>
      </div>

      {/* Barre de recherche & filtres segmentés */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
        <div className="relative flex-1 max-w-md">
          <Search className="w-4 h-4 text-[#64748B] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Filtrer par entreprise, ville ou département…"
            className="w-full pl-9 pr-3 py-2.5 text-sm bg-white border border-[#CBD5E1] rounded-lg focus:outline-none focus:ring-2 focus:ring-[#1E3A5F]/20 focus:border-[#1E3A5F]"
          />
        </div>

        <div className="flex items-center gap-2 overflow-x-auto">
          <div className="flex items-center gap-1 p-1 bg-[#E2E8F0]/70 rounded-lg overflow-x-auto">
            {FILTER_OPTIONS.map((opt) => (
              <button
                key={opt.value}
                type="button"
                onClick={() => setStatusFilter(opt.value)}
                className={`px-3 py-1.5 text-xs font-medium rounded-md whitespace-nowrap shrink-0 transition-colors cursor-pointer min-h-[34px] ${
                  statusFilter === opt.value
                    ? 'bg-white text-[#0F172A] shadow-sm'
                    : 'text-[#475569] hover:text-[#0F172A]'
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>
          <button
            type="button"
            disabled={filtered.length === 0}
            onClick={() => exportClientsToCsv(filtered)}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-white border border-[#CBD5E1] text-xs font-medium text-[#0F172A] hover:bg-[#F8FAFC] hover:border-[#1E3A5F] disabled:opacity-40 disabled:cursor-not-allowed whitespace-nowrap shrink-0 cursor-pointer min-h-[42px]"
          >
            <Download className="w-3.5 h-3.5" />
            Exporter CSV
          </button>
        </div>
      </div>

      {/* Liste / Table clients */}
      {loading ? (
        <div className="bg-white border border-[#E2E8F0] rounded-xl divide-y divide-[#E2E8F0]">
          {[1, 2, 3].map((n) => (
            <div key={n} className="p-5 flex items-center justify-between animate-pulse">
              <div className="space-y-2 w-1/2">
                <div className="h-4 bg-[#E2E8F0] rounded w-2/3" />
                <div className="h-3 bg-[#F1F5F9] rounded w-1/2" />
              </div>
              <div className="h-4 bg-[#E2E8F0] rounded w-20" />
            </div>
          ))}
        </div>
      ) : clients.length === 0 ? (
        <div className="bg-white border border-[#E2E8F0] rounded-xl p-10 text-center">
          <h2 className="font-display text-lg font-semibold text-[#0F172A]">
            Ajoutez votre premier client couvreur
          </h2>
          <p className="text-sm text-[#475569] mt-2 max-w-md mx-auto">
            Importez sa fiche directement depuis Google Maps pour obtenir son lien d’avis officiel, son QR code imprimable et sa checklist SEO local France.
          </p>
          <button
            type="button"
            onClick={onAddClient}
            className="mt-5 inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-lg bg-[#1E3A5F] text-white text-sm font-semibold hover:bg-[#152B47] cursor-pointer min-h-[44px]"
          >
            <Plus className="w-4 h-4" />
            Ajouter un couvreur
          </button>
        </div>
      ) : filtered.length === 0 ? (
        <div className="bg-white border border-[#E2E8F0] rounded-xl p-8 text-center">
          <p className="text-sm text-[#475569]">
            Aucun client ne correspond à votre recherche ou au filtre sélectionné.
          </p>
        </div>
      ) : (
        <div className="bg-white border border-[#E2E8F0] rounded-xl overflow-hidden">
          {/* Desktop Table */}
          <div className="hidden md:block overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-[#E2E8F0] text-xs font-medium text-[#64748B] bg-[#F8FAFC]">
                  <th className="py-3 px-5">Entreprise</th>
                  <th className="py-3 px-4">État</th>
                  <th className="py-3 px-4 text-right">Note Google</th>
                  <th className="py-3 px-4 text-right">Avis</th>
                  <th className="py-3 px-4 text-right">Checklist SEO</th>
                  <th className="py-3 px-5 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E2E8F0] text-sm">
                {filtered.map((client) => {
                  const pct =
                    client.auditTotalCount > 0
                      ? Math.round((client.auditDoneCount / client.auditTotalCount) * 100)
                      : 0;
                  return (
                    <tr
                      key={client.id}
                      className="hover:bg-[#F8FAFC] transition-colors"
                    >
                      <td className="py-3.5 px-5">
                        <button
                          type="button"
                          onClick={() => onSelectClient(client, 'overview')}
                          className="text-left group cursor-pointer"
                        >
                          <p className="font-semibold text-[#0F172A] group-hover:text-[#1E3A5F]">
                            {client.name}
                          </p>
                          <p className="text-xs text-[#64748B] mt-0.5">
                            {client.city}
                            {client.postalCode ? ` (${client.postalCode})` : ''}
                            {client.departments ? ` · ${client.departments}` : ''}
                          </p>
                        </button>
                      </td>
                      <td className="py-3.5 px-4">
                        <span className={`text-xs font-medium ${STATUS_TEXT_CLASS[client.status]}`}>
                          {CLIENT_STATUS_LABELS[client.status]}
                        </span>
                      </td>
                      <td className="py-3.5 px-4 text-right tabular-nums">
                        {client.manualRating > 0 ? (
                          <span className="inline-flex items-center justify-end gap-1 font-medium text-[#0F172A]">
                            <Star className="w-3.5 h-3.5 text-[#D97706] fill-[#D97706]" />
                            {client.manualRating.toFixed(1).replace('.', ',')}
                          </span>
                        ) : (
                          <span className="text-[#94A3B8]">—</span>
                        )}
                      </td>
                      <td className="py-3.5 px-4 text-right tabular-nums text-[#0F172A]">
                        {client.manualReviewCount}
                      </td>
                      <td className="py-3.5 px-4 text-right tabular-nums">
                        <span className="text-[#0F172A] font-medium">{pct} %</span>
                        <span className="text-xs text-[#64748B] ml-1.5">
                          ({client.auditDoneCount}/{client.auditTotalCount})
                        </span>
                      </td>
                      <td className="py-3.5 px-5 text-right">
                        <div className="inline-flex items-center gap-1">
                          <button
                            type="button"
                            onClick={() => onSelectClient(client, 'collect')}
                            title="Lien d’avis et QR code"
                            className="min-h-[36px] min-w-[36px] inline-flex items-center justify-center rounded-lg text-[#475569] hover:bg-[#EEF3F8] hover:text-[#1E3A5F] cursor-pointer"
                          >
                            <QrCode className="w-4 h-4" />
                          </button>
                          <button
                            type="button"
                            onClick={() => onSelectClient(client, 'overview')}
                            title="Ouvrir le dossier"
                            className="min-h-[36px] inline-flex items-center gap-1 px-2.5 rounded-lg text-xs font-medium text-[#1E3A5F] hover:bg-[#EEF3F8] cursor-pointer"
                          >
                            Ouvrir
                            <ArrowRight className="w-3.5 h-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => onDeleteClient(client)}
                            title="Supprimer ce client"
                            className="min-h-[36px] min-w-[36px] inline-flex items-center justify-center rounded-lg text-[#94A3B8] hover:bg-red-50 hover:text-[#DC2626] cursor-pointer"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>

          {/* Mobile Tap List Rows */}
          <div className="md:hidden divide-y divide-[#E2E8F0]">
            {filtered.map((client) => {
              const pct =
                client.auditTotalCount > 0
                  ? Math.round((client.auditDoneCount / client.auditTotalCount) * 100)
                  : 0;
              return (
                <div key={client.id} className="p-4 flex items-center justify-between gap-3">
                  <button
                    type="button"
                    onClick={() => onSelectClient(client, 'overview')}
                    className="flex-1 text-left min-w-0 cursor-pointer"
                  >
                    <p className="font-semibold text-[15px] text-[#0F172A] truncate">
                      {client.name}
                    </p>
                    <p className="text-xs text-[#64748B] mt-0.5 truncate tabular-nums">
                      {client.city} · {client.manualRating > 0 ? `${client.manualRating.toFixed(1).replace('.', ',')}/5` : 'Sans note'} · {client.manualReviewCount} avis · {pct} %
                    </p>
                    <p className={`text-xs font-medium mt-1 ${STATUS_TEXT_CLASS[client.status]}`}>
                      {CLIENT_STATUS_LABELS[client.status]}
                    </p>
                  </button>
                  <button
                    type="button"
                    onClick={() => onSelectClient(client, 'collect')}
                    aria-label="QR code et lien d’avis"
                    className="min-h-[44px] min-w-[44px] inline-flex items-center justify-center rounded-lg bg-[#EEF3F8] text-[#1E3A5F] shrink-0 cursor-pointer"
                  >
                    <QrCode className="w-5 h-5" />
                  </button>
                </div>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
}
