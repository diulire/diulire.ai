import type { Request, Response, NextFunction } from 'express';
import jwt from 'jsonwebtoken';
import { db, normalizeRow } from '../db/schema.js';

export const JWT_SECRET = process.env.JWT_SECRET || 'diulire-ai-editorial-secret-2026';

export interface AuthUser {
  id: number;
  email: string;
  name: string;
  avatar_url: string | null;
  auth_provider: 'password' | 'google';
  role: 'user' | 'editor' | 'admin';
  membership_tier: 'free' | 'monthly' | 'yearly';
  membership_expires_at: string | null;
  ask_quota_used: number;
  ask_quota_limit: number;
  created_at: string;
}

export interface AuthRequest extends Request {
  user?: AuthUser | null;
}

export function signToken(userId: number): string {
  return jwt.sign({ uid: userId }, JWT_SECRET, { expiresIn: '30d' });
}

export function getUserById(id: number): AuthUser | null {
  const row = db
    .prepare(
      'SELECT id, email, name, google_sub, avatar_url, role, membership_tier, membership_expires_at, ask_quota_used, created_at FROM users WHERE id = ?'
    )
    .get(id);
  if (!row) return null;
  const r = normalizeRow<Record<string, unknown>>(row);
  const tier = (r.membership_tier as AuthUser['membership_tier']) || 'free';
  return {
    id: Number(r.id),
    email: String(r.email),
    name: String(r.name),
    avatar_url: r.avatar_url ? String(r.avatar_url) : null,
    auth_provider: r.google_sub ? 'google' : 'password',
    role: (r.role as AuthUser['role']) || 'user',
    membership_tier: tier,
    membership_expires_at: r.membership_expires_at ? String(r.membership_expires_at) : null,
    ask_quota_used: Number(r.ask_quota_used ?? 0),
    ask_quota_limit: tier === 'free' ? 5 : 30,
    created_at: String(r.created_at),
  };
}

export function optionalAuth(req: AuthRequest, _res: Response, next: NextFunction): void {
  const header = req.headers.authorization;
  if (header && header.startsWith('Bearer ')) {
    const token = header.slice(7).trim();
    try {
      const payload = jwt.verify(token, JWT_SECRET) as { uid?: number };
      if (payload.uid) {
        req.user = getUserById(payload.uid);
      }
    } catch {
      req.user = null;
    }
  }
  next();
}

export function requireAuth(req: AuthRequest, res: Response, next: NextFunction): void {
  optionalAuth(req, res, () => {
    if (!req.user) {
      res.status(401).json({ error: '请先登录 Diulire.AI 账号' });
      return;
    }
    next();
  });
}

export function requireAdmin(req: AuthRequest, res: Response, next: NextFunction): void {
  requireAuth(req, res, () => {
    if (!req.user || (req.user.role !== 'admin' && req.user.role !== 'editor')) {
      res.status(403).json({ error: '需要管理员或编辑权限' });
      return;
    }
    next();
  });
}
