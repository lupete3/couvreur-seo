import type {AuditCategory, ClientStatus, RooferClient} from '../types';

export interface DefaultAuditTemplate {
  id: string;
  category: AuditCategory;
  label: string;
  description: string;
  sortOrder: number;
}

export const FIELD_LIMITS = {
  displayName: 120,
  agencyName: 120,
  email: 200,
  phone: 40,
  name: 140,
  city: 100,
  postalCode: 12,
  address: 260,
  website: 260,
  departments: 180,
  services: 260,
  placeId: 200,
  siret: 30,
  notes: 1000,
  auditLabel: 140,
  auditDescription: 300,
  profileUrl: 320,
  auditNote: 500,
  authorName: 120,
  comment: 2000,
  reviewDate: 40,
  replyDraft: 2000,
  postTitle: 140,
  postBody: 2000,
  ctaType: 40,
  targetDate: 30,
} as const;

export function clampStr(val: string | undefined | null, max: number): string {
  return (val ?? '').trim().slice(0, max);
}

export const DEFAULT_ROOFING_AUDIT_ITEMS: DefaultAuditTemplate[] = [
  {
    id: 'gbp_cat_principale',
    category: 'gbp',
    label: 'Catégorie principale « Couvreur »',
    description: 'Vérifier que la catégorie principale Google est bien Couvreur, avec secondaires Zingueur / Charpentier.',
    sortOrder: 1,
  },
  {
    id: 'gbp_zone_intervention',
    category: 'gbp',
    label: 'Zones d’intervention (communes & rayon)',
    description: 'Déclarer les villes et départements couverts pour les recherches « couvreur + ville ».',
    sortOrder: 2,
  },
  {
    id: 'gbp_services',
    category: 'gbp',
    label: 'Prestations détaillées (toiture, fuite, démoussage)',
    description: 'Lister les services : rénovation tuile/ardoise, zinguerie, urgence fuite, démoussage, velux.',
    sortOrder: 3,
  },
  {
    id: 'gbp_horaires_urgence',
    category: 'gbp',
    label: 'Horaires exacts et disponibilité urgence',
    description: 'Renseigner les plages d’ouverture et jours fériés pour éviter les appels perdus.',
    sortOrder: 4,
  },
  {
    id: 'gbp_photos_chantiers',
    category: 'gbp',
    label: 'Photos avant / après chantiers et équipe',
    description: 'Publier au moins 15 photos réelles : toitures rénovées, camion floqué, équipe en tenue.',
    sortOrder: 5,
  },
  {
    id: 'gbp_description',
    category: 'gbp',
    label: 'Description optimisée (750 caractères)',
    description: 'Présenter l’expérience, la garantie décennale, les certifications (RGE) et la zone géographique.',
    sortOrder: 6,
  },
  {
    id: 'dir_pagesjaunes',
    category: 'annuaire',
    label: 'PagesJaunes (cohérence NAP)',
    description: 'Nom commercial, adresse et téléphone identiques à la fiche Google.',
    sortOrder: 7,
  },
  {
    id: 'dir_bing_places',
    category: 'annuaire',
    label: 'Bing Places for Business',
    description: 'Importer et vérifier la fiche depuis Google Business Profile.',
    sortOrder: 8,
  },
  {
    id: 'dir_apple_maps',
    category: 'annuaire',
    label: 'Apple Business Connect (Plans)',
    description: 'Indispensable pour les clients sur iPhone et Siri en France.',
    sortOrder: 9,
  },
  {
    id: 'dir_facebook',
    category: 'annuaire',
    label: 'Page Facebook entreprise',
    description: 'Même téléphone, ville, lien site web et publications de chantiers récents.',
    sortOrder: 10,
  },
  {
    id: 'dir_yelp',
    category: 'annuaire',
    label: 'Yelp France / 118712',
    description: 'Vérifier la fiche existante et corriger toute adresse ou numéro obsolète.',
    sortOrder: 11,
  },
  {
    id: 'dir_travaux_houzz',
    category: 'annuaire',
    label: 'Annuaires BTP (Travaux.com, Houzz, Qualibat)',
    description: 'Assurer la présence sur les plateformes habitat à forte autorité locale.',
    sortOrder: 12,
  },
  {
    id: 'site_nap_footer',
    category: 'site',
    label: 'NAP visible & numéro cliquable sur le site',
    description: 'Coordonnées complètes dans le pied de page + bouton d’appel mobile visible.',
    sortOrder: 13,
  },
  {
    id: 'site_schema_jsonld',
    category: 'site',
    label: 'Balise Schema.org RoofingContractor',
    description: 'Intégrer les données structurées générées dans ToitLocal sur la page d’accueil.',
    sortOrder: 14,
  },
  {
    id: 'site_pages_locales',
    category: 'site',
    label: 'Pages villes / services locales',
    description: 'Créer des pages dédiées pour les 3 à 5 communes les plus rentables autour du siège.',
    sortOrder: 15,
  },
];

export const CLIENT_STATUS_LABELS: Record<ClientStatus, string> = {
  a_optimiser: 'À optimiser',
  priorite_avis: 'Priorité avis',
  suivi_actif: 'Suivi actif',
  complet: 'Complet',
};

export const AUDIT_STATUS_LABELS = {
  a_faire: 'À faire',
  en_cours: 'En cours',
  valide: 'Validé',
  incoherence: 'Incohérence NAP',
} as const;

export const REPLY_STATUS_LABELS = {
  a_repondre: 'À répondre',
  brouillon: 'Brouillon prêt',
  repondu: 'Répondu',
} as const;

export function buildGoogleReviewUrl(placeId: string): string {
  const clean = placeId.trim();
  if (!clean) return '';
  return `https://search.google.com/local/writereview?placeid=${encodeURIComponent(clean)}`;
}

export function buildGoogleMapsSearchUrl(name: string, city: string, placeId?: string): string {
  if (placeId?.trim()) {
    return `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(`${name} ${city}`)}&query_place_id=${encodeURIComponent(placeId.trim())}`;
  }
  return `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(`${name} couvreur ${city}`)}`;
}

export function buildReviewTemplates(client: RooferClient): {
  sms: string;
  whatsapp: string;
  emailSubject: string;
  emailBody: string;
} {
  const link = buildGoogleReviewUrl(client.placeId) || '[LIEN_AVIS_GOOGLE]';
  const cityLabel = client.city || 'votre commune';

  return {
    sms: `Bonjour, merci d'avoir fait confiance à ${client.name} pour vos travaux de toiture à ${cityLabel}. Un avis Google en 30 secondes nous aide énormément : ${link} — Merci !`,
    whatsapp: `Bonjour,\nMerci encore pour votre confiance envers *${client.name}* pour votre chantier à ${cityLabel}.\nSi notre intervention vous a donné satisfaction, pourriez-vous laisser un court avis sur Google ? Cela aide d'autres propriétaires locaux à nous trouver :\n${link}\n\nExcellente journée,\nL'équipe ${client.name}`,
    emailSubject: `Votre avis sur l'intervention de ${client.name} à ${cityLabel}`,
    emailBody: `Bonjour,\n\nNous espérons que vous êtes pleinement satisfait(e) de nos travaux réalisés à ${cityLabel}.\n\nEn tant qu'artisan local, les retours de nos clients sont essentiels. Pourriez-vous prendre moins d'une minute pour partager votre expérience sur Google ?\n\nLaisser un avis : ${link}\n\nUn grand merci pour votre aide et votre confiance.\n\nCordialement,\n${client.name}${client.phone ? `\nTél. : ${client.phone}` : ''}`,
  };
}

export function buildRoofingSchemaJsonLd(client: RooferClient): string {
  const areas = (client.departments || client.city)
    .split(',')
    .map((s) => s.trim())
    .filter(Boolean);

  const schema: Record<string, unknown> = {
    '@context': 'https://schema.org',
    '@type': 'RoofingContractor',
    name: client.name,
    url: client.website || undefined,
    telephone: client.phone || undefined,
    address: {
      '@type': 'PostalAddress',
      streetAddress: client.address || undefined,
      addressLocality: client.city,
      postalCode: client.postalCode || undefined,
      addressCountry: 'FR',
    },
    areaServed: areas.length > 0 ? areas : [client.city],
    priceRange: '€€',
  };

  if (client.services.trim()) {
    schema.hasOfferCatalog = {
      '@type': 'OfferCatalog',
      name: 'Prestations de couverture',
      itemListElement: client.services
        .split(',')
        .map((s) => s.trim())
        .filter(Boolean)
        .map((name) => ({
          '@type': 'Offer',
          itemOffered: {'@type': 'Service', name},
        })),
    };
  }

  return JSON.stringify(schema, null, 2);
}

export const SEASONAL_POST_THEMES = [
  'Démoussage et traitement hydrofuge de printemps',
  'Contrôle gratuit des tuiles et gouttières avant l’hiver',
  'Intervention rapide fuite toiture et bâchage d’urgence',
  'Rénovation de zinguerie, solins et abergements de cheminée',
  'Pose de fenêtre de toit et amélioration de l’étanchéité',
  'Diagnostic après intempéries, vent fort ou grêle',
];
