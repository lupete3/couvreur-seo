import {useState} from 'react';
import {useMapsLibrary} from '@vis.gl/react-google-maps';
import {Loader2, MapPin, Search, Star} from 'lucide-react';
import type {LivePlaceData} from '../types';

interface GooglePlaceSearchProps {
  onSelectPlace: (place: LivePlaceData) => void;
}

export function GooglePlaceSearch({onSelectPlace}: GooglePlaceSearchProps) {
  const placesLibrary = useMapsLibrary('places');
  const [queryText, setQueryText] = useState('');
  const [results, setResults] = useState<LivePlaceData[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [hasSearched, setHasSearched] = useState(false);

  const handleSearch = async () => {
    const trimmed = queryText.trim();
    if (!trimmed) return;
    if (!placesLibrary) {
      setError('Service Google Maps en cours de chargement. Réessayez dans un instant.');
      return;
    }

    setLoading(true);
    setError(null);
    setHasSearched(true);

    try {
      const {places} = await placesLibrary.Place.searchByText({
        textQuery: trimmed,
        fields: [
          'id',
          'displayName',
          'formattedAddress',
          'nationalPhoneNumber',
          'websiteURI',
          'googleMapsURI',
          'rating',
          'userRatingCount',
          'location',
        ],
        language: 'fr',
        region: 'fr',
        maxResultCount: 5,
      });

      const mapped: LivePlaceData[] = ((places ?? []) as Array<{
        id?: string;
        displayName?: string;
        formattedAddress?: string;
        nationalPhoneNumber?: string;
        websiteURI?: string;
        googleMapsURI?: string;
        rating?: number;
        userRatingCount?: number;
        location?: {lat: () => number; lng: () => number};
      }>).map((p) => ({
        placeId: p.id || '',
        displayName: p.displayName || '',
        formattedAddress: p.formattedAddress || '',
        nationalPhoneNumber: p.nationalPhoneNumber || undefined,
        websiteURI: p.websiteURI || undefined,
        googleMapsURI: p.googleMapsURI || undefined,
        rating: typeof p.rating === 'number' ? p.rating : undefined,
        userRatingCount: typeof p.userRatingCount === 'number' ? p.userRatingCount : undefined,
        location: p.location ? {lat: p.location.lat(), lng: p.location.lng()} : undefined,
        reviews: [],
      }));

      setResults(mapped);
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      if (msg.includes('RESOURCE_EXHAUSTED') || msg.includes('429') || msg.includes('OVER_QUERY_LIMIT')) {
        window.dispatchEvent(new CustomEvent('gmp-quota-exceeded'));
        setError('Quota Google Maps atteint pour le moment. Vous pouvez saisir la fiche manuellement ci-dessous.');
      } else {
        setError('Impossible de rechercher cette fiche Google Maps. Vérifiez votre saisie ou remplissez manuellement.');
      }
      setResults([]);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="bg-[#F6F7F9] border border-[#E2E8F0] rounded-lg p-4">
      <label htmlFor="gmp-search-input" className="block text-sm font-medium text-[#0F172A]">
        Rechercher la fiche Google Maps du couvreur
      </label>
      <p className="text-xs text-[#64748B] mt-0.5">
        Récupère automatiquement le Place ID (lien d’avis direct), l’adresse, le téléphone et la note Google.
      </p>

      <div className="mt-3 flex gap-2">
        <div className="relative flex-1">
          <Search className="w-4 h-4 text-[#64748B] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            id="gmp-search-input"
            type="text"
            value={queryText}
            onChange={(e) => setQueryText(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter') {
                e.preventDefault();
                void handleSearch();
              }
            }}
            placeholder="Ex. : Entreprise Dupont Couverture Lyon"
            className="w-full pl-9 pr-3 py-2.5 text-sm bg-white border border-[#CBD5E1] rounded-lg text-[#0F172A] placeholder:text-[#94A3B8] focus:outline-none focus:ring-2 focus:ring-[#1E3A5F]/20 focus:border-[#1E3A5F]"
          />
        </div>
        <button
          type="button"
          onClick={() => void handleSearch()}
          disabled={loading || !queryText.trim()}
          className="inline-flex items-center justify-center gap-1.5 px-4 py-2.5 rounded-lg bg-[#1E3A5F] text-white text-sm font-medium hover:bg-[#152B47] disabled:opacity-50 transition-colors whitespace-nowrap shrink-0 cursor-pointer min-h-[42px]"
        >
          {loading ? <Loader2 className="w-4 h-4 animate-spin" /> : 'Rechercher'}
        </button>
      </div>

      {error && <p className="mt-2.5 text-xs text-[#DC2626]">{error}</p>}

      {hasSearched && !loading && !error && results.length === 0 && (
        <p className="mt-2.5 text-xs text-[#64748B]">
          Aucune fiche trouvée pour cette recherche. Essayez avec le nom exact et la ville, ou saisissez les informations manuellement.
        </p>
      )}

      {results.length > 0 && (
        <ul className="mt-3 divide-y divide-[#E2E8F0] border border-[#E2E8F0] rounded-lg bg-white overflow-hidden">
          {results.map((item) => (
            <li key={item.placeId}>
              <button
                type="button"
                onClick={() => {
                  onSelectPlace(item);
                  setResults([]);
                }}
                className="w-full text-left px-3.5 py-3 hover:bg-[#F1F5F9] transition-colors flex items-start justify-between gap-3 cursor-pointer"
              >
                <div className="min-w-0">
                  <p className="text-sm font-semibold text-[#0F172A] truncate">
                    {item.displayName}
                  </p>
                  <p className="text-xs text-[#475569] mt-0.5 flex items-center gap-1 truncate">
                    <MapPin className="w-3.5 h-3.5 shrink-0 text-[#64748B]" />
                    <span className="truncate">{item.formattedAddress}</span>
                  </p>
                  <p className="text-xs text-[#64748B] mt-1 tabular-nums flex items-center gap-1.5">
                    {typeof item.rating === 'number' ? (
                      <>
                        <Star className="w-3.5 h-3.5 text-[#D97706] fill-[#D97706]" />
                        <span>{item.rating.toFixed(1).replace('.', ',')}</span>
                        <span aria-hidden="true">·</span>
                        <span>{item.userRatingCount ?? 0} avis</span>
                      </>
                    ) : (
                      <span>Aucun avis Google</span>
                    )}
                    {item.nationalPhoneNumber && (
                      <>
                        <span aria-hidden="true">·</span>
                        <span>{item.nationalPhoneNumber}</span>
                      </>
                    )}
                  </p>
                </div>
                <span className="text-xs font-medium text-[#1E3A5F] whitespace-nowrap shrink-0 self-center">
                  Importer
                </span>
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
