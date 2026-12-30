import {useState} from 'react';
import {X} from 'lucide-react';
import type {LivePlaceData, RooferClient} from '../types';
import type {CreateClientInput} from '../lib/firestoreService';
import {extractPlaceId} from '../lib/roofingPresets';
import {GooglePlaceSearch} from './GooglePlaceSearch';

interface ClientFormModalProps {
  initialClient?: RooferClient | null;
  mapsEnabled: boolean;
  onClose: () => void;
  onSave: (data: CreateClientInput) => Promise<void>;
}

function extractFrenchPostalAndCity(address: string): {postalCode: string; city: string} {
  const match = address.match(/\b(\d{5})\s+([^,]+)/);
  if (match) {
    return {postalCode: match[1], city: match[2].trim()};
  }
  const parts = address.split(',').map((s) => s.trim());
  return {postalCode: '', city: parts.length >= 2 ? parts[parts.length - 2] : ''};
}

export function ClientFormModal({initialClient, mapsEnabled, onClose, onSave}: ClientFormModalProps) {
  const [name, setName] = useState(initialClient?.name ?? '');
  const [city, setCity] = useState(initialClient?.city ?? '');
  const [postalCode, setPostalCode] = useState(initialClient?.postalCode ?? '');
  const [address, setAddress] = useState(initialClient?.address ?? '');
  const [phone, setPhone] = useState(initialClient?.phone ?? '');
  const [website, setWebsite] = useState(initialClient?.website ?? '');
  const [departments, setDepartments] = useState(initialClient?.departments ?? '');
  const [services, setServices] = useState(
    initialClient?.services ?? 'Couverture tuile et ardoise, zinguerie, démoussage, réparation fuite'
  );
  const [placeId, setPlaceId] = useState(initialClient?.placeId ?? '');
  const [siret, setSiret] = useState(initialClient?.siret ?? '');
  const [manualRating, setManualRating] = useState(
    initialClient && initialClient.manualRating > 0 ? String(initialClient.manualRating) : ''
  );
  const [manualReviewCount, setManualReviewCount] = useState(
    initialClient && initialClient.manualReviewCount > 0 ? String(initialClient.manualReviewCount) : ''
  );
  const [targetRating, setTargetRating] = useState(String(initialClient?.targetRating ?? 4.8));
  const [notes, setNotes] = useState(initialClient?.notes ?? '');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleSelectPlace = (place: LivePlaceData) => {
    setName(place.displayName || name);
    setAddress(place.formattedAddress || address);
    const parsed = extractFrenchPostalAndCity(place.formattedAddress || '');
    if (parsed.postalCode) setPostalCode(parsed.postalCode);
    if (parsed.city) setCity(parsed.city);
    if (place.nationalPhoneNumber) setPhone(place.nationalPhoneNumber);
    if (place.websiteURI) setWebsite(place.websiteURI);
    if (place.placeId) setPlaceId(place.placeId);
    if (typeof place.rating === 'number') setManualRating(place.rating.toFixed(1));
    if (typeof place.userRatingCount === 'number') setManualReviewCount(String(place.userRatingCount));
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim() || !city.trim()) {
      setError('Veuillez renseigner au moins le nom de l’entreprise et la ville principale.');
      return;
    }

    setSaving(true);
    setError(null);
    try {
      await onSave({
        name: name.trim(),
        city: city.trim(),
        postalCode: postalCode.trim(),
        address: address.trim(),
        phone: phone.trim(),
        website: website.trim(),
        departments: departments.trim(),
        services: services.trim(),
        placeId: extractPlaceId(placeId),
        siret: siret.trim(),
        manualRating: manualRating ? Number(manualRating.replace(',', '.')) : 0,
        manualReviewCount: manualReviewCount ? Number(manualReviewCount) : 0,
        targetRating: targetRating ? Number(targetRating.replace(',', '.')) : 4.8,
        notes: notes.trim(),
      });
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Erreur lors de l’enregistrement.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/50 p-0 sm:p-4">
      <div className="w-full sm:max-w-2xl bg-white rounded-t-2xl sm:rounded-xl border border-[#E2E8F0] max-h-[92vh] flex flex-col">
        <div className="flex items-center justify-between gap-4 px-5 py-4 border-b border-[#E2E8F0]">
          <h2 className="font-display text-lg font-semibold text-[#0F172A]">
            {initialClient ? 'Modifier la fiche couvreur' : 'Ajouter un client couvreur'}
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Fermer"
            className="min-h-[40px] min-w-[40px] flex items-center justify-center rounded-lg text-[#64748B] hover:bg-[#F1F5F9] hover:text-[#0F172A] cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <form onSubmit={(e) => void handleSubmit(e)} className="overflow-y-auto p-5 space-y-5">
          {mapsEnabled && <GooglePlaceSearch onSelectPlace={handleSelectPlace} />}

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="sm:col-span-2">
              <label htmlFor="cli-name" className="block text-xs font-medium text-[#475569] mb-1">
                Nom commercial de l’entreprise *
              </label>
              <input
                id="cli-name"
                type="text"
                required
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="Ex. : Martin Couverture & Zinguerie"
                className="w-full px-3 py-2.5 text-sm border border-[#CBD5E1] rounded-lg focus:outline-none focus:ring-2 focus:ring-[#1E3A5F]/20 focus:border-[#1E3A5F]"
              />
            </div>

            <div>
              <label htmlFor="cli-city" className="block text-xs font-medium text-[#475569] mb-1">
                Ville principale *
              </label>
              <input
                id="cli-city"
                type="text"
                required
                value={city}
                onChange={(e) => setCity(e.target.value)}
                placeholder="Ex. : Toulouse"
                className="w-full px-3 py-2.5 text-sm border border-[#CBD5E1] rounded-lg focus:outline-none focus:ring-2 focus:ring-[#1E3A5F]/20 focus:border-[#1E3A5F]"
              />
            </div>

            <div>
              <label htmlFor="cli-cp" className="block text-xs font-medium text-[#475569] mb-1">
                Code postal
              </label>
              <input
                id="cli-cp"
                type="text"
                value={postalCode}
                onChange={(e) => setPostalCode(e.target.value)}
                placeholder="Ex. : 31000"
                className="w-full px-3 py-2.5 text-sm border border-[#CBD5E1] rounded-lg tabular-nums focus:outline-none focus:ring-2 focus:ring-[#1E3A5F]/20 focus:border-[#1E3A5F]"
              />
            </div>

            <div className="sm:col-span-2">
              <label htmlFor="cli-address" className="block text-xs font-medium text-[#475569] mb-1">
                Adresse complète (cohérence NAP)
              </label>
              <input
                id="cli-address"
                type="text"
                value={address}
                onChange={(e) => setAddress(e.target.value)}
                placeholder="Ex. : 14 rue des Artisans, 31000 Toulouse"
                className="w-full px-3 py-2.5 text-sm border border-[#CBD5E1] rounded-lg focus:outline-none focus:ring-2 focus:ring-[#1E3A5F]/20 focus:border-[#1E3A5F]"
              />
            </div>

            <div>
              <label htmlFor="cli-phone" className="block text-xs font-medium text-[#475569] mb-1">
                Téléphone
              </label>
              <input
                id="cli-phone"
                type="tel"
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                placeholder="06 12 34 56 78"
                className="w-full px-3 py-2.5 text-sm border border-[#CBD5E1] rounded-lg tabular-nums focus:outline-none focus:ring-2 focus:ring-[#1E3A5F]/20 focus:border-[#1E3A5F]"
              />
            </div>

            <div>
              <label htmlFor="cli-website" className="block text-xs font-medium text-[#475569] mb-1">
                Site web
              </label>
              <input
                id="cli-website"
                type="text"
                value={website}
                onChange={(e) => setWebsite(e.target.value)}
                placeholder="https://www.martin-couverture.fr"
                className="w-full px-3 py-2.5 text-sm border border-[#CBD5E1] rounded-lg focus:outline-none focus:ring-2 focus:ring-[#1E3A5F]/20 focus:border-[#1E3A5F]"
              />
            </div>

            <div className="sm:col-span-2">
              <label htmlFor="cli-depts" className="block text-xs font-medium text-[#475569] mb-1">
                Communes / départements couverts (séparés par des virgules)
              </label>
              <input
                id="cli-depts"
                type="text"
                value={departments}
                onChange={(e) => setDepartments(e.target.value)}
                placeholder="Ex. : Toulouse, Colomiers, Blagnac, Haute-Garonne (31)"
                className="w-full px-3 py-2.5 text-sm border border-[#CBD5E1] rounded-lg focus:outline-none focus:ring-2 focus:ring-[#1E3A5F]/20 focus:border-[#1E3A5F]"
              />
            </div>

            <div className="sm:col-span-2">
              <label htmlFor="cli-services" className="block text-xs font-medium text-[#475569] mb-1">
                Prestations principales
              </label>
              <input
                id="cli-services"
                type="text"
                value={services}
                onChange={(e) => setServices(e.target.value)}
                className="w-full px-3 py-2.5 text-sm border border-[#CBD5E1] rounded-lg focus:outline-none focus:ring-2 focus:ring-[#1E3A5F]/20 focus:border-[#1E3A5F]"
              />
            </div>

            <div>
              <label htmlFor="cli-placeid" className="block text-xs font-medium text-[#475569] mb-1">
                Google Place ID ou lien d’avis Google
              </label>
              <input
                id="cli-placeid"
                type="text"
                value={placeId}
                onChange={(e) => setPlaceId(extractPlaceId(e.target.value))}
                placeholder="ChIJ... ou lien writereview?placeid=..."
                className="w-full px-3 py-2.5 text-xs font-mono border border-[#CBD5E1] rounded-lg focus:outline-none focus:ring-2 focus:ring-[#1E3A5F]/20 focus:border-[#1E3A5F]"
              />
            </div>

            <div>
              <label htmlFor="cli-siret" className="block text-xs font-medium text-[#475569] mb-1">
                SIRET (optionnel)
              </label>
              <input
                id="cli-siret"
                type="text"
                value={siret}
                onChange={(e) => setSiret(e.target.value)}
                placeholder="123 456 789 00012"
                className="w-full px-3 py-2.5 text-sm tabular-nums border border-[#CBD5E1] rounded-lg focus:outline-none focus:ring-2 focus:ring-[#1E3A5F]/20 focus:border-[#1E3A5F]"
              />
            </div>

            <div>
              <label htmlFor="cli-rating" className="block text-xs font-medium text-[#475569] mb-1">
                Note Google de référence (/5)
              </label>
              <input
                id="cli-rating"
                type="number"
                step="0.1"
                min="0"
                max="5"
                value={manualRating}
                onChange={(e) => setManualRating(e.target.value)}
                placeholder="4.7"
                className="w-full px-3 py-2.5 text-sm tabular-nums border border-[#CBD5E1] rounded-lg focus:outline-none focus:ring-2 focus:ring-[#1E3A5F]/20 focus:border-[#1E3A5F]"
              />
            </div>

            <div>
              <label htmlFor="cli-reviews" className="block text-xs font-medium text-[#475569] mb-1">
                Nombre d’avis Google
              </label>
              <input
                id="cli-reviews"
                type="number"
                min="0"
                value={manualReviewCount}
                onChange={(e) => setManualReviewCount(e.target.value)}
                placeholder="24"
                className="w-full px-3 py-2.5 text-sm tabular-nums border border-[#CBD5E1] rounded-lg focus:outline-none focus:ring-2 focus:ring-[#1E3A5F]/20 focus:border-[#1E3A5F]"
              />
            </div>

            <div>
              <label htmlFor="cli-target" className="block text-xs font-medium text-[#475569] mb-1">
                Objectif de note (/5)
              </label>
              <input
                id="cli-target"
                type="number"
                step="0.1"
                min="1"
                max="5"
                value={targetRating}
                onChange={(e) => setTargetRating(e.target.value)}
                className="w-full px-3 py-2.5 text-sm tabular-nums border border-[#CBD5E1] rounded-lg focus:outline-none focus:ring-2 focus:ring-[#1E3A5F]/20 focus:border-[#1E3A5F]"
              />
            </div>

            <div className="sm:col-span-2">
              <label htmlFor="cli-notes" className="block text-xs font-medium text-[#475569] mb-1">
                Notes internes freelance
              </label>
              <textarea
                id="cli-notes"
                rows={2}
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                placeholder="Ex. : Priorité sur les avis urgence fuite + création fiche PagesJaunes."
                className="w-full px-3 py-2.5 text-sm border border-[#CBD5E1] rounded-lg focus:outline-none focus:ring-2 focus:ring-[#1E3A5F]/20 focus:border-[#1E3A5F]"
              />
            </div>
          </div>

          {error && <p className="text-sm text-[#DC2626]">{error}</p>}

          <div className="flex items-center justify-end gap-3 pt-2 border-t border-[#E2E8F0]">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2.5 rounded-lg border border-[#CBD5E1] text-sm font-medium text-[#475569] hover:bg-[#F1F5F9] cursor-pointer min-h-[42px]"
            >
              Annuler
            </button>
            <button
              type="submit"
              disabled={saving}
              className="px-5 py-2.5 rounded-lg bg-[#1E3A5F] text-white text-sm font-semibold hover:bg-[#152B47] disabled:opacity-60 cursor-pointer min-h-[42px]"
            >
              {saving ? 'Enregistrement…' : initialClient ? 'Mettre à jour' : 'Ajouter le couvreur'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
