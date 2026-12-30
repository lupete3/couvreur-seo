export enum OperationType {
  CREATE = 'create',
  UPDATE = 'update',
  DELETE = 'delete',
  LIST = 'list',
  GET = 'get',
  WRITE = 'write',
}

export type ClientStatus = 'a_optimiser' | 'priorite_avis' | 'suivi_actif' | 'complet';
export type AuditCategory = 'gbp' | 'annuaire' | 'site';
export type AuditStatus = 'a_faire' | 'en_cours' | 'valide' | 'incoherence';
export type ReplyStatus = 'a_repondre' | 'brouillon' | 'repondu';
export type ReviewSource = 'manuel' | 'google';
export type PostStatus = 'brouillon' | 'publie';

export interface UserProfile {
  uid: string;
  displayName: string;
  agencyName: string;
  email: string;
  phone: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface RooferClient {
  id: string;
  ownerId: string;
  name: string;
  city: string;
  postalCode: string;
  address: string;
  phone: string;
  website: string;
  departments: string;
  services: string;
  placeId: string;
  siret: string;
  targetRating: number;
  manualRating: number;
  manualReviewCount: number;
  notes: string;
  auditDoneCount: number;
  auditTotalCount: number;
  status: ClientStatus;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface AuditItem {
  id: string;
  ownerId: string;
  clientId: string;
  category: AuditCategory;
  label: string;
  description: string;
  status: AuditStatus;
  profileUrl: string;
  note: string;
  sortOrder: number;
  updatedAt?: unknown;
}

export interface LoggedReview {
  id: string;
  ownerId: string;
  clientId: string;
  authorName: string;
  rating: number;
  comment: string;
  reviewDate: string;
  replyDraft: string;
  replyStatus: ReplyStatus;
  source: ReviewSource;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface GooglePostDraft {
  id: string;
  ownerId: string;
  clientId: string;
  title: string;
  body: string;
  ctaType: string;
  status: PostStatus;
  targetDate: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface LiveGoogleReview {
  authorName: string;
  authorUri?: string;
  rating: number;
  text: string;
  relativeTime: string;
  publishTime?: string;
}

export interface LivePlaceData {
  placeId: string;
  displayName: string;
  formattedAddress: string;
  nationalPhoneNumber?: string;
  websiteURI?: string;
  googleMapsURI?: string;
  rating?: number;
  userRatingCount?: number;
  location?: { lat: number; lng: number };
  reviews: LiveGoogleReview[];
}

export interface ReviewSnapshot {
  id: string;
  ownerId: string;
  clientId: string;
  monthKey: string;
  rating: number;
  reviewCount: number;
  note: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface KeywordGridEntry {
  id: string;
  ownerId: string;
  clientId: string;
  keyword: string;
  zoneLabels: string[];
  ranks: number[];
  checkedDate: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export type AppSection =
  | 'portfolio'
  | 'overview'
  | 'audit'
  | 'reviews'
  | 'growth'
  | 'collect'
  | 'posts'
  | 'report'
  | 'settings';
