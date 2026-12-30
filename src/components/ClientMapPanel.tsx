import {useEffect, useRef, useState} from 'react';
import {AdvancedMarker, Map as GoogleMap, Pin, useMapsLibrary} from '@vis.gl/react-google-maps';
import {ExternalLink, Loader2, RefreshCw} from 'lucide-react';
import type {LivePlaceData, RooferClient} from '../types';
import {buildGoogleMapsSearchUrl, extractPlaceId} from '../lib/roofingPresets';

interface ClientMapPanelProps {
  client: RooferClient;
  onLiveDataLoaded: (data: LivePlaceData) => void;
}

const DEFAULT_FRANCE_CENTER = {lat: 46.603354, lng: 1.888334};

export function ClientMapPanel({client, onLiveDataLoaded}: ClientMapPanelProps) {
  const placesLibrary = useMapsLibrary('places');
  const [livePlace, setLivePlace] = useState<LivePlaceData | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [reloadNonce, setReloadNonce] = useState(0);

  const onLoadedRef = useRef(onLiveDataLoaded);
  onLoadedRef.current = onLiveDataLoaded;
  const lastKeyRef = useRef<string>('');

  const placeId = extractPlaceId(client.placeId);

  useEffect(() => {
    if (!placesLibrary || !placeId) {
      setLivePlace(null);
      setError(null);
      return;
    }

    const requestKey = `${placeId}|${reloadNonce}`;
    if (lastKeyRef.current === requestKey) return;
    let cancelled = false;

    const load = async () => {
      setLoading(true);
      setError(null);
      try {
        const place = new placesLibrary.Place({id: placeId});
        await place.fetchFields({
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
            'reviews',
          ],
        });

        if (cancelled) return;
        lastKeyRef.current = requestKey;

        const mapped: LivePlaceData = {
          placeId: place.id || placeId,
          displayName: place.displayName || client.name,
          formattedAddress: place.formattedAddress || client.address,
          nationalPhoneNumber: place.nationalPhoneNumber || undefined,
          websiteURI: place.websiteURI || undefined,
          googleMapsURI: place.googleMapsURI || undefined,
          rating: typeof place.rating === 'number' ? place.rating : undefined,
          userRatingCount: typeof place.userRatingCount === 'number' ? place.userRatingCount : undefined,
          location: place.location
            ? {lat: place.location.lat(), lng: place.location.lng()}
            : undefined,
          reviews: ((place.reviews ?? []) as Array<{
            authorAttribution?: {displayName?: string; uri?: string};
            rating?: number;
            text?: string;
            relativePublishTimeDescription?: string;
          }>).map((r) => ({
            authorName: r.authorAttribution?.displayName || 'Client Google',
            authorUri: r.authorAttribution?.uri || undefined,
            rating: typeof r.rating === 'number' ? r.rating : 0,
            text: r.text || '',
            relativeTime: r.relativePublishTimeDescription || '',
          })),
        };

        setLivePlace(mapped);
        onLoadedRef.current(mapped);
      } catch (err) {
        if (cancelled) return;
        lastKeyRef.current = requestKey;
        const msg = err instanceof Error ? err.message : String(err);
        if (msg.includes('RESOURCE_EXHAUSTED') || msg.includes('429') || msg.includes('OVER_QUERY_LIMIT')) {
          window.dispatchEvent(new CustomEvent('gmp-quota-exceeded'));
          setError('Quota Google Maps atteint. Les données enregistrées restent consultables.');
        } else {
          setError('Impossible de charger les données Google Maps en direct pour ce Place ID.');
        }
      } finally {
        if (!cancelled) setLoading(false);
      }
    };

    void load();
    return () => {
      cancelled = true;
    };
  }, [placesLibrary, placeId, reloadNonce, client.name, client.address]);

  const mapsUrl = livePlace?.googleMapsURI || buildGoogleMapsSearchUrl(client.name, client.city, client.placeId);
  const center = livePlace?.location || DEFAULT_FRANCE_CENTER;
  const zoom = livePlace?.location ? 14 : 5;

  return (
    <section className="bg-white border border-[#E2E8F0] rounded-xl overflow-hidden">
      <div className="px-5 py-4 border-b border-[#E2E8F0] flex flex-wrap items-center justify-between gap-3">
        <div>
          <h3 className="font-display text-base font-semibold text-[#0F172A]">
            Localisation & fiche Google Maps
          </h3>
          <p className="text-xs text-[#64748B] mt-0.5">
            {placeId
              ? 'Données chargées en direct via Google Places API.'
              : 'Ajoutez un Place ID dans la fiche client pour activer la carte précise et les avis en direct.'}
          </p>
        </div>

        <div className="flex items-center gap-2">
          {placeId && (
            <button
              type="button"
              onClick={() => setReloadNonce((n) => n + 1)}
              disabled={loading}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-[#CBD5E1] text-xs font-medium text-[#0F172A] hover:bg-[#F1F5F9] disabled:opacity-50 cursor-pointer whitespace-nowrap"
            >
              {loading ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <RefreshCw className="w-3.5 h-3.5" />}
              Actualiser
            </button>
          )}
          <a
            href={mapsUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#F1F5F9] text-xs font-medium text-[#1E3A5F] hover:bg-[#E2E8F0] whitespace-nowrap"
          >
            Ouvrir sur Google Maps
            <ExternalLink className="w-3.5 h-3.5" />
          </a>
        </div>
      </div>

      {error && (
        <div className="px-5 py-2.5 bg-amber-50 border-b border-amber-200 text-xs text-amber-900">
          {error}
        </div>
      )}

      <div className="h-[280px] sm:h-[320px] w-full bg-[#EEF3F8]">
        <GoogleMap
          key={`${center.lat.toFixed(4)}_${center.lng.toFixed(4)}_${zoom}`}
          defaultCenter={center}
          defaultZoom={zoom}
          mapId="DEMO_MAP_ID"
          internalUsageAttributionIds={['gmp_mcp_codeassist_v1_aistudio']}
          gestureHandling="cooperative"
          disableDefaultUI={false}
          streetViewControl={false}
          mapTypeControl={false}
          className="w-full h-full"
        >
          {livePlace?.location && (
            <AdvancedMarker position={livePlace.location} title={livePlace.displayName}>
              <Pin background="#1E3A5F" glyphColor="#FFFFFF" borderColor="#FFFFFF" />
            </AdvancedMarker>
          )}
        </GoogleMap>
      </div>
    </section>
  );
}
