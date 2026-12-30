import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  limit,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
  writeBatch,
} from 'firebase/firestore';
import type {
  AuditItem,
  AuditStatus,
  ClientStatus,
  GooglePostDraft,
  KeywordGridEntry,
  LoggedReview,
  PostStatus,
  ReplyStatus,
  ReviewSnapshot,
  RooferClient,
  UserProfile,
} from '../types';
import {OperationType} from '../types';
import {db, handleFirestoreError} from './firebase';
import {
  clampStr,
  DEFAULT_ROOFING_AUDIT_ITEMS,
  DEFAULT_ZONE_LABELS,
  FIELD_LIMITS,
} from './roofingPresets';

function makeId(prefix: string): string {
  const random = Math.random().toString(36).slice(2, 10);
  return `${prefix}_${Date.now().toString(36)}_${random}`;
}

export async function getUserProfile(uid: string): Promise<UserProfile | null> {
  const path = `users/${uid}`;
  try {
    const snap = await getDoc(doc(db, 'users', uid));
    if (!snap.exists()) return null;
    return snap.data() as UserProfile;
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, path);
  }
}

export async function ensureUserProfile(
  uid: string,
  defaults: {displayName: string; email: string}
): Promise<UserProfile> {
  const existing = await getUserProfile(uid);
  if (existing) return existing;

  const payload = {
    uid,
    displayName: clampStr(defaults.displayName, FIELD_LIMITS.displayName),
    agencyName: 'ToitLocal Freelance',
    email: clampStr(defaults.email, FIELD_LIMITS.email),
    phone: '',
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  };

  try {
    await setDoc(doc(db, 'users', uid), payload);
    return {
      uid,
      displayName: payload.displayName,
      agencyName: payload.agencyName,
      email: payload.email,
      phone: payload.phone,
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, `users/${uid}`);
  }
}

export async function updateUserProfile(
  uid: string,
  updates: {displayName: string; agencyName: string; email: string; phone: string}
): Promise<void> {
  const path = `users/${uid}`;
  try {
    await updateDoc(doc(db, 'users', uid), {
      displayName: clampStr(updates.displayName, FIELD_LIMITS.displayName),
      agencyName: clampStr(updates.agencyName, FIELD_LIMITS.agencyName),
      email: clampStr(updates.email, FIELD_LIMITS.email),
      phone: clampStr(updates.phone, FIELD_LIMITS.phone),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function listClients(ownerId: string): Promise<RooferClient[]> {
  const path = 'clients';
  try {
    const q = query(collection(db, path), where('ownerId', '==', ownerId), limit(100));
    const snap = await getDocs(q);
    return snap.docs
      .map((d) => ({id: d.id, ...(d.data() as Omit<RooferClient, 'id'>)}))
      .sort((a, b) => a.name.localeCompare(b.name, 'fr'));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export interface CreateClientInput {
  name: string;
  city: string;
  postalCode?: string;
  address?: string;
  phone?: string;
  website?: string;
  departments?: string;
  services?: string;
  placeId?: string;
  siret?: string;
  targetRating?: number;
  manualRating?: number;
  manualReviewCount?: number;
  notes?: string;
  status?: ClientStatus;
}

export async function createClientWithDefaultAudit(
  ownerId: string,
  input: CreateClientInput
): Promise<RooferClient> {
  const clientId = makeId('cli');
  const totalCount = DEFAULT_ROOFING_AUDIT_ITEMS.length;
  const rating = Number.isFinite(input.manualRating)
    ? Math.min(5, Math.max(0, Number(input.manualRating)))
    : 0;
  const reviewCount = Number.isFinite(input.manualReviewCount)
    ? Math.max(0, Math.round(Number(input.manualReviewCount)))
    : 0;
  const targetRating = Number.isFinite(input.targetRating)
    ? Math.min(5, Math.max(1, Number(input.targetRating)))
    : 4.8;

  const clientData = {
    ownerId,
    name: clampStr(input.name, FIELD_LIMITS.name) || 'Nouveau couvreur',
    city: clampStr(input.city, FIELD_LIMITS.city) || 'France',
    postalCode: clampStr(input.postalCode, FIELD_LIMITS.postalCode),
    address: clampStr(input.address, FIELD_LIMITS.address),
    phone: clampStr(input.phone, FIELD_LIMITS.phone),
    website: clampStr(input.website, FIELD_LIMITS.website),
    departments: clampStr(input.departments, FIELD_LIMITS.departments),
    services: clampStr(
      input.services || 'Couverture tuile et ardoise, zinguerie, démoussage, réparation fuite',
      FIELD_LIMITS.services
    ),
    placeId: clampStr(input.placeId, FIELD_LIMITS.placeId),
    siret: clampStr(input.siret, FIELD_LIMITS.siret),
    targetRating,
    manualRating: rating,
    manualReviewCount: reviewCount,
    notes: clampStr(input.notes, FIELD_LIMITS.notes),
    auditDoneCount: 0,
    auditTotalCount: totalCount,
    status: input.status ?? (reviewCount < 15 ? 'priorite_avis' : 'a_optimiser'),
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  };

  try {
    const batch = writeBatch(db);
    batch.set(doc(db, 'clients', clientId), clientData);
    for (const item of DEFAULT_ROOFING_AUDIT_ITEMS) {
      batch.set(doc(db, 'clients', clientId, 'auditItems', item.id), {
        ownerId,
        clientId,
        category: item.category,
        label: clampStr(item.label, FIELD_LIMITS.auditLabel),
        description: clampStr(item.description, FIELD_LIMITS.auditDescription),
        status: 'a_faire' as AuditStatus,
        profileUrl: '',
        note: '',
        sortOrder: item.sortOrder,
        updatedAt: serverTimestamp(),
      });
    }
    await batch.commit();
    return {id: clientId, ...clientData};
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, `clients/${clientId}`);
  }
}

export async function updateClientDetails(
  clientId: string,
  updates: Partial<CreateClientInput> & {status?: ClientStatus}
): Promise<void> {
  const path = `clients/${clientId}`;
  try {
    const payload: Record<string, unknown> = {updatedAt: serverTimestamp()};
    if (updates.name !== undefined) payload.name = clampStr(updates.name, FIELD_LIMITS.name);
    if (updates.city !== undefined) payload.city = clampStr(updates.city, FIELD_LIMITS.city);
    if (updates.postalCode !== undefined) payload.postalCode = clampStr(updates.postalCode, FIELD_LIMITS.postalCode);
    if (updates.address !== undefined) payload.address = clampStr(updates.address, FIELD_LIMITS.address);
    if (updates.phone !== undefined) payload.phone = clampStr(updates.phone, FIELD_LIMITS.phone);
    if (updates.website !== undefined) payload.website = clampStr(updates.website, FIELD_LIMITS.website);
    if (updates.departments !== undefined) payload.departments = clampStr(updates.departments, FIELD_LIMITS.departments);
    if (updates.services !== undefined) payload.services = clampStr(updates.services, FIELD_LIMITS.services);
    if (updates.placeId !== undefined) payload.placeId = clampStr(updates.placeId, FIELD_LIMITS.placeId);
    if (updates.siret !== undefined) payload.siret = clampStr(updates.siret, FIELD_LIMITS.siret);
    if (updates.notes !== undefined) payload.notes = clampStr(updates.notes, FIELD_LIMITS.notes);
    if (updates.status !== undefined) payload.status = updates.status;
    if (updates.targetRating !== undefined) {
      payload.targetRating = Math.min(5, Math.max(1, Number(updates.targetRating) || 4.8));
    }
    if (updates.manualRating !== undefined) {
      payload.manualRating = Math.min(5, Math.max(0, Number(updates.manualRating) || 0));
    }
    if (updates.manualReviewCount !== undefined) {
      payload.manualReviewCount = Math.max(0, Math.round(Number(updates.manualReviewCount) || 0));
    }
    await updateDoc(doc(db, 'clients', clientId), payload);
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function deleteClientRecord(clientId: string): Promise<void> {
  const path = `clients/${clientId}`;
  try {
    await deleteDoc(doc(db, 'clients', clientId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function listAuditItems(ownerId: string, clientId: string): Promise<AuditItem[]> {
  const path = `clients/${clientId}/auditItems`;
  try {
    const q = query(collection(db, 'clients', clientId, 'auditItems'), where('ownerId', '==', ownerId), limit(50));
    const snap = await getDocs(q);
    return snap.docs
      .map((d) => ({id: d.id, ...(d.data() as Omit<AuditItem, 'id'>)}))
      .sort((a, b) => a.sortOrder - b.sortOrder);
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function updateAuditItemAndSyncCount(
  clientId: string,
  itemId: string,
  updates: {status: AuditStatus; profileUrl: string; note: string},
  nextDoneCount: number,
  totalCount: number
): Promise<void> {
  const path = `clients/${clientId}/auditItems/${itemId}`;
  try {
    const batch = writeBatch(db);
    batch.update(doc(db, 'clients', clientId, 'auditItems', itemId), {
      status: updates.status,
      profileUrl: clampStr(updates.profileUrl, FIELD_LIMITS.profileUrl),
      note: clampStr(updates.note, FIELD_LIMITS.auditNote),
      updatedAt: serverTimestamp(),
    });
    const nextClientStatus: ClientStatus =
      nextDoneCount >= totalCount && totalCount > 0 ? 'complet' : nextDoneCount >= Math.ceil(totalCount * 0.6) ? 'suivi_actif' : 'a_optimiser';
    batch.update(doc(db, 'clients', clientId), {
      auditDoneCount: Math.max(0, Math.min(200, nextDoneCount)),
      auditTotalCount: Math.max(0, Math.min(200, totalCount)),
      status: nextClientStatus,
      updatedAt: serverTimestamp(),
    });
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function listLoggedReviews(ownerId: string, clientId: string): Promise<LoggedReview[]> {
  const path = `clients/${clientId}/reviews`;
  try {
    const q = query(collection(db, 'clients', clientId, 'reviews'), where('ownerId', '==', ownerId), limit(100));
    const snap = await getDocs(q);
    return snap.docs
      .map((d) => ({id: d.id, ...(d.data() as Omit<LoggedReview, 'id'>)}))
      .sort((a, b) => (b.reviewDate || '').localeCompare(a.reviewDate || ''));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function createLoggedReview(
  ownerId: string,
  clientId: string,
  input: {
    authorName: string;
    rating: number;
    comment: string;
    reviewDate: string;
    replyDraft?: string;
    replyStatus?: ReplyStatus;
    source: 'manuel' | 'google';
  }
): Promise<LoggedReview> {
  const reviewId = makeId('rev');
  const data = {
    ownerId,
    clientId,
    authorName: clampStr(input.authorName, FIELD_LIMITS.authorName) || 'Client',
    rating: Math.min(5, Math.max(1, Math.round(input.rating || 5))),
    comment: clampStr(input.comment, FIELD_LIMITS.comment),
    reviewDate: clampStr(input.reviewDate, FIELD_LIMITS.reviewDate),
    replyDraft: clampStr(input.replyDraft, FIELD_LIMITS.replyDraft),
    replyStatus: input.replyStatus ?? ('a_repondre' as ReplyStatus),
    source: input.source,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  };

  try {
    await setDoc(doc(db, 'clients', clientId, 'reviews', reviewId), data);
    return {id: reviewId, ...data};
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, `clients/${clientId}/reviews/${reviewId}`);
  }
}

export async function updateLoggedReview(
  clientId: string,
  reviewId: string,
  updates: {
    authorName: string;
    rating: number;
    comment: string;
    reviewDate: string;
    replyDraft: string;
    replyStatus: ReplyStatus;
  }
): Promise<void> {
  const path = `clients/${clientId}/reviews/${reviewId}`;
  try {
    await updateDoc(doc(db, 'clients', clientId, 'reviews', reviewId), {
      authorName: clampStr(updates.authorName, FIELD_LIMITS.authorName) || 'Client',
      rating: Math.min(5, Math.max(1, Math.round(updates.rating || 5))),
      comment: clampStr(updates.comment, FIELD_LIMITS.comment),
      reviewDate: clampStr(updates.reviewDate, FIELD_LIMITS.reviewDate),
      replyDraft: clampStr(updates.replyDraft, FIELD_LIMITS.replyDraft),
      replyStatus: updates.replyStatus,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function deleteLoggedReview(clientId: string, reviewId: string): Promise<void> {
  const path = `clients/${clientId}/reviews/${reviewId}`;
  try {
    await deleteDoc(doc(db, 'clients', clientId, 'reviews', reviewId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function listGooglePosts(ownerId: string, clientId: string): Promise<GooglePostDraft[]> {
  const path = `clients/${clientId}/posts`;
  try {
    const q = query(collection(db, 'clients', clientId, 'posts'), where('ownerId', '==', ownerId), limit(50));
    const snap = await getDocs(q);
    return snap.docs
      .map((d) => ({id: d.id, ...(d.data() as Omit<GooglePostDraft, 'id'>)}))
      .sort((a, b) => (b.targetDate || '').localeCompare(a.targetDate || ''));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function createGooglePost(
  ownerId: string,
  clientId: string,
  input: {
    title: string;
    body: string;
    ctaType: string;
    status: PostStatus;
    targetDate: string;
  }
): Promise<GooglePostDraft> {
  const postId = makeId('post');
  const data = {
    ownerId,
    clientId,
    title: clampStr(input.title, FIELD_LIMITS.postTitle) || 'Publication Google',
    body: clampStr(input.body, FIELD_LIMITS.postBody),
    ctaType: clampStr(input.ctaType, FIELD_LIMITS.ctaType) || 'Appeler',
    status: input.status,
    targetDate: clampStr(input.targetDate, FIELD_LIMITS.targetDate),
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  };
  try {
    await setDoc(doc(db, 'clients', clientId, 'posts', postId), data);
    return {id: postId, ...data};
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, `clients/${clientId}/posts/${postId}`);
  }
}

export async function updateGooglePost(
  clientId: string,
  postId: string,
  updates: {
    title: string;
    body: string;
    ctaType: string;
    status: PostStatus;
    targetDate: string;
  }
): Promise<void> {
  const path = `clients/${clientId}/posts/${postId}`;
  try {
    await updateDoc(doc(db, 'clients', clientId, 'posts', postId), {
      title: clampStr(updates.title, FIELD_LIMITS.postTitle),
      body: clampStr(updates.body, FIELD_LIMITS.postBody),
      ctaType: clampStr(updates.ctaType, FIELD_LIMITS.ctaType),
      status: updates.status,
      targetDate: clampStr(updates.targetDate, FIELD_LIMITS.targetDate),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function deleteGooglePost(clientId: string, postId: string): Promise<void> {
  const path = `clients/${clientId}/posts/${postId}`;
  try {
    await deleteDoc(doc(db, 'clients', clientId, 'posts', postId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function listReviewSnapshots(
  ownerId: string,
  clientId: string
): Promise<ReviewSnapshot[]> {
  const path = `clients/${clientId}/reviewSnapshots`;
  try {
    const q = query(
      collection(db, 'clients', clientId, 'reviewSnapshots'),
      where('ownerId', '==', ownerId),
      limit(60)
    );
    const snap = await getDocs(q);
    return snap.docs
      .map((d) => ({id: d.id, ...(d.data() as Omit<ReviewSnapshot, 'id'>)}))
      .sort((a, b) => a.monthKey.localeCompare(b.monthKey));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function upsertReviewSnapshot(
  ownerId: string,
  clientId: string,
  input: {
    monthKey: string;
    rating: number;
    reviewCount: number;
    note: string;
  }
): Promise<ReviewSnapshot> {
  const cleanMonthKey = /^\d{4}-\d{2}$/.test(input.monthKey.trim())
    ? input.monthKey.trim()
    : new Date().toISOString().slice(0, 7);
  const snapshotId = `snap_${cleanMonthKey.replace('-', '_')}`;
  const rating = Number.isFinite(input.rating)
    ? Math.round(Math.min(5, Math.max(0, Number(input.rating))) * 10) / 10
    : 0;
  const reviewCount = Number.isFinite(input.reviewCount)
    ? Math.min(1000000, Math.max(0, Math.round(Number(input.reviewCount))))
    : 0;
  const note = clampStr(input.note, FIELD_LIMITS.snapshotNote);
  const docRef = doc(db, 'clients', clientId, 'reviewSnapshots', snapshotId);
  const path = `clients/${clientId}/reviewSnapshots/${snapshotId}`;

  try {
    const existing = await getDoc(docRef);
    if (existing.exists()) {
      await updateDoc(docRef, {
        rating,
        reviewCount,
        note,
        updatedAt: serverTimestamp(),
      });
      return {
        id: snapshotId,
        ownerId,
        clientId,
        monthKey: cleanMonthKey,
        rating,
        reviewCount,
        note,
      };
    }

    const data = {
      ownerId,
      clientId,
      monthKey: cleanMonthKey,
      rating,
      reviewCount,
      note,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    };
    await setDoc(docRef, data);
    return {id: snapshotId, ...data};
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function deleteReviewSnapshot(clientId: string, snapshotId: string): Promise<void> {
  const path = `clients/${clientId}/reviewSnapshots/${snapshotId}`;
  try {
    await deleteDoc(doc(db, 'clients', clientId, 'reviewSnapshots', snapshotId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

function normalizeZoneLabels(labels?: string[]): string[] {
  return Array.from({length: 9}, (_, idx) =>
    clampStr(labels?.[idx] ?? DEFAULT_ZONE_LABELS[idx], FIELD_LIMITS.zoneLabel) ||
    DEFAULT_ZONE_LABELS[idx]
  );
}

function normalizeRanks(ranks?: number[]): number[] {
  return Array.from({length: 9}, (_, idx) => {
    const raw = Number(ranks?.[idx] ?? 0);
    if (!Number.isFinite(raw)) return 0;
    return Math.min(100, Math.max(0, Math.round(raw)));
  });
}

export async function listKeywordGrid(
  ownerId: string,
  clientId: string
): Promise<KeywordGridEntry[]> {
  const path = `clients/${clientId}/keywordGrid`;
  try {
    const q = query(
      collection(db, 'clients', clientId, 'keywordGrid'),
      where('ownerId', '==', ownerId),
      limit(50)
    );
    const snap = await getDocs(q);
    return snap.docs
      .map((d) => {
        const raw = d.data() as Omit<KeywordGridEntry, 'id'>;
        return {
          id: d.id,
          ...raw,
          zoneLabels: normalizeZoneLabels(raw.zoneLabels),
          ranks: normalizeRanks(raw.ranks),
        };
      })
      .sort((a, b) => a.keyword.localeCompare(b.keyword, 'fr'));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function createKeywordGridEntry(
  ownerId: string,
  clientId: string,
  input: {
    keyword: string;
    zoneLabels?: string[];
    ranks?: number[];
    checkedDate?: string;
  }
): Promise<KeywordGridEntry> {
  const keywordId = makeId('kw');
  const data = {
    ownerId,
    clientId,
    keyword: clampStr(input.keyword, FIELD_LIMITS.keyword) || 'couvreur',
    zoneLabels: normalizeZoneLabels(input.zoneLabels),
    ranks: normalizeRanks(input.ranks),
    checkedDate: clampStr(
      input.checkedDate ?? new Date().toISOString().slice(0, 10),
      FIELD_LIMITS.checkedDate
    ),
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  };

  try {
    await setDoc(doc(db, 'clients', clientId, 'keywordGrid', keywordId), data);
    return {id: keywordId, ...data};
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, `clients/${clientId}/keywordGrid/${keywordId}`);
  }
}

export async function updateKeywordGridEntry(
  clientId: string,
  keywordId: string,
  updates: {
    keyword: string;
    zoneLabels: string[];
    ranks: number[];
    checkedDate: string;
  }
): Promise<void> {
  const path = `clients/${clientId}/keywordGrid/${keywordId}`;
  try {
    await updateDoc(doc(db, 'clients', clientId, 'keywordGrid', keywordId), {
      keyword: clampStr(updates.keyword, FIELD_LIMITS.keyword) || 'couvreur',
      zoneLabels: normalizeZoneLabels(updates.zoneLabels),
      ranks: normalizeRanks(updates.ranks),
      checkedDate: clampStr(updates.checkedDate, FIELD_LIMITS.checkedDate),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function deleteKeywordGridEntry(clientId: string, keywordId: string): Promise<void> {
  const path = `clients/${clientId}/keywordGrid/${keywordId}`;
  try {
    await deleteDoc(doc(db, 'clients', clientId, 'keywordGrid', keywordId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

