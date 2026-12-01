import type { RequestHandler } from 'express';
import { firebaseAdmin } from '../../integrations/firebase-admin/admin.js';

export interface AuthenticatedUser {
  uid: string;
  role: string;
}

export interface RoleRepository {
  verifyToken(token: string): Promise<string | null>;
  getRole(uid: string): Promise<string | null>;
}

declare module 'express-serve-static-core' {
  interface Locals {
    authUser?: AuthenticatedUser;
  }
}

class FirebaseRoleRepository implements RoleRepository {
  async verifyToken(token: string) {
    try {
      return (await firebaseAdmin.auth().verifyIdToken(token)).uid;
    } catch (error) {
      const code = error && typeof error === 'object' && 'code' in error
        ? error.code
        : undefined;
      if (typeof code === 'string' && [
        'auth/argument-error',
        'auth/id-token-expired',
        'auth/id-token-revoked',
        'auth/invalid-id-token',
        'auth/invalid-argument',
      ].includes(code)) {
        return null;
      }
      throw error;
    }
  }

  async getRole(uid: string) {
    const snapshot = await firebaseAdmin.firestore().doc(`users/${uid}`).get();
    const role = snapshot.data()?.role;
    return typeof role === 'string' ? role : null;
  }
}

export function createRequireRoleMiddleware(
  allowedRoles: readonly string[],
  repository: RoleRepository,
): RequestHandler {
  if (allowedRoles.length === 0) throw new Error('At least one role must be allowed.');

  return (req, res, next) => {
    const authorization = req.headers.authorization;
    const token = authorization?.startsWith('Bearer ') ? authorization.slice(7).trim() : '';
    if (!token) {
      res.status(401).json({ error: 'Unauthorized' });
      return;
    }

    void (async () => {
      const uid = await repository.verifyToken(token);
      if (!uid) {
        res.status(401).json({ error: 'Unauthorized' });
        return;
      }

      const role = await repository.getRole(uid);
      if (!role || !allowedRoles.includes(role)) {
        res.status(403).json({ error: 'Forbidden' });
        return;
      }
      res.locals.authUser = { uid, role };
      next();
    })().catch(next);
  };
}

const firebaseRoleRepository = new FirebaseRoleRepository();

export function requireRole(...allowedRoles: string[]): RequestHandler {
  return createRequireRoleMiddleware(allowedRoles, firebaseRoleRepository);
}
