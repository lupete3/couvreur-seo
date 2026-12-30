# Spécification de Sécurité Firestore — ToitLocal

## Invariants de Données
1. Chaque profil utilisateur (`/users/{userId}`) appartient exclusivement au titulaire (`request.auth.uid == userId`). Aucune lecture globale ou par un tiers.
2. Chaque client couvreur (`/clients/{clientId}`) porte un `ownerId` égal à `request.auth.uid` (immuable après création).
3. Chaque sous-collection (`auditItems`, `reviews`, `posts`) vérifie la possession du document parent `/clients/{clientId}` via `get()` et garantit la cohérence `ownerId` + `clientId`.
4. Toutes les écritures exigent `request.auth.token.email_verified == true` et horodatent `createdAt` / `updatedAt` strictement avec `request.time`.
5. Aucun champ fantôme autorisé (`hasAll` + `hasOnly` à la création, `affectedKeys().hasOnly(...)` à la mise à jour).
6. Tous les identifiants de document respectent `^[a-zA-Z0-9_-]+$` et `size() <= 128`.

## Scénarios Adversariaux Vérifiés (« Dirty Dozen »)
1. **Lecture non authentifiée** d'un client -> Refusée (`request.auth != null`).
2. **Lecture cross-tenant** : utilisateur B lit `/clients/{clientA}` -> Refusée (`resource.data.ownerId == request.auth.uid`).
3. **Liste sans filtre** : utilisateur A liste `/clients` sans `where('ownerId', '==', uid)` -> Refusée (`allow list` évalue `resource.data.ownerId == request.auth.uid`).
4. **Usurpation d'identité à la création** : utilisateur B crée un client avec `ownerId: uidA` -> Refusée.
5. **Champ fantôme (Shadow Update)** : ajout de `isAdmin: true` sur `/users/{uid}` ou `/clients/{id}` -> Refusée (`hasOnly`).
6. **Email non vérifié** : écriture avec `email_verified: false` -> Refusée.
7. **Empoisonnement d'ID** : ID contenant `../` ou > 128 caractères -> Refusée (`isValidId`).
8. **Changement d'ownerId** lors d'une mise à jour client -> Refusée (champ immuable).
9. **Horodatage falsifié** : `createdAt` ou `updatedAt` différent de `request.time` -> Refusée.
10. **Sous-collection orpheline** : création d'un `auditItem` sous un `clientId` inexistant ou appartenant à un autre utilisateur -> Refusée (`get()` parent).
11. **Empoisonnement de valeur** : `manualRating` à 99 ou `comment` > 2000 caractères -> Refusée (contraintes de type et bornes).
12. **PII exposée** : lecture de `/users/{uidB}` par utilisateur A -> Refusée (`request.auth.uid == userId`).
