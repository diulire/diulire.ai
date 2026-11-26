import { Router } from 'express';
import bcrypt from 'bcryptjs';
import { z } from 'zod';
import { db, normalizeRow } from '../db/schema.js';
import { getUserById, requireAuth, signToken, type AuthRequest } from '../middleware/auth.js';

export const authRouter = Router();

const registerSchema = z.object({
  email: z.string().email('请输入有效邮箱地址'),
  password: z.string().min(6, '密码至少 6 位'),
  name: z.string().min(1, '请输入昵称').max(40).optional(),
});

const loginSchema = z.object({
  email: z.string().email('请输入有效邮箱地址'),
  password: z.string().min(1, '请输入密码'),
});

authRouter.post('/register', (req, res) => {
  const parsed = registerSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.issues[0]?.message || '参数错误' });
    return;
  }

  const email = parsed.data.email.trim().toLowerCase();
  const existing = db.prepare('SELECT id FROM users WHERE email = ?').get(email);
  if (existing) {
    res.status(409).json({ error: '该邮箱已注册，请直接登录' });
    return;
  }

  const name = parsed.data.name?.trim() || email.split('@')[0];
  const hash = bcrypt.hashSync(parsed.data.password, 10);
  const result = db
    .prepare('INSERT INTO users (email, password_hash, name, role, membership_tier) VALUES (?, ?, ?, ?, ?)')
    .run(email, hash, name, 'user', 'free');

  const userId = Number(result.lastInsertRowid);
  const user = getUserById(userId);
  const token = signToken(userId);
  res.status(201).json({ token, user });
});

authRouter.post('/login', (req, res) => {
  const parsed = loginSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.issues[0]?.message || '参数错误' });
    return;
  }

  const email = parsed.data.email.trim().toLowerCase();
  const row = db.prepare('SELECT id, password_hash FROM users WHERE email = ?').get(email);
  if (!row) {
    res.status(401).json({ error: '邮箱或密码不正确' });
    return;
  }

  const r = normalizeRow<{ id: number; password_hash: string }>(row);
  if (!bcrypt.compareSync(parsed.data.password, r.password_hash)) {
    res.status(401).json({ error: '邮箱或密码不正确' });
    return;
  }

  const user = getUserById(Number(r.id));
  const token = signToken(Number(r.id));
  res.json({ token, user });
});

authRouter.get('/me', requireAuth, (req: AuthRequest, res) => {
  res.json({ user: req.user });
});

authRouter.post('/upgrade', requireAuth, (req: AuthRequest, res) => {
  const tier = req.body?.tier === 'monthly' ? 'monthly' : 'yearly';
  const days = tier === 'monthly' ? 30 : 365;
  const expires = new Date(Date.now() + days * 86400_000).toISOString().slice(0, 10);

  db.prepare('UPDATE users SET membership_tier = ?, membership_expires_at = ? WHERE id = ?').run(
    tier,
    expires,
    req.user!.id
  );
  res.json({ user: getUserById(req.user!.id), message: `已开通 Diulire.AI ${tier === 'yearly' ? '年度' : '月度'}会员` });
});

authRouter.post('/redeem', requireAuth, (req: AuthRequest, res) => {
  const code = String(req.body?.code || '')
    .trim()
    .toUpperCase();
  const validCodes = ['DIULIRE2026', 'DIULIREVIP', 'EARLYBIRD'];
  if (!validCodes.includes(code)) {
    res.status(400).json({ error: '激活码无效（演示可用：DIULIRE2026）' });
    return;
  }
  const expires = new Date(Date.now() + 365 * 86400_000).toISOString().slice(0, 10);
  db.prepare('UPDATE users SET membership_tier = ?, membership_expires_at = ? WHERE id = ?').run(
    'yearly',
    expires,
    req.user!.id
  );
  res.json({ user: getUserById(req.user!.id), message: '激活码兑换成功！已升级为年度会员。' });
});
