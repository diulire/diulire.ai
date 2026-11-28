import { Router } from 'express';
import bcrypt from 'bcryptjs';
import { OAuth2Client } from 'google-auth-library';
import { z } from 'zod';
import { db, normalizeRow } from '../db/schema.js';
import { getUserById, requireAuth, signToken, type AuthRequest } from '../middleware/auth.js';

export const authRouter = Router();

const GOOGLE_OAUTH_PASSWORD_SENTINEL = '!google-oauth!';

function getGoogleClientId(): string {
  return (process.env.GOOGLE_CLIENT_ID || '').trim();
}

let cachedGoogleClient: { clientId: string; client: OAuth2Client } | null = null;
function getGoogleOAuthClient(clientId: string): OAuth2Client {
  if (!cachedGoogleClient || cachedGoogleClient.clientId !== clientId) {
    cachedGoogleClient = { clientId, client: new OAuth2Client(clientId) };
  }
  return cachedGoogleClient.client;
}

const registerSchema = z.object({
  email: z.string().email('请输入有效邮箱地址'),
  password: z.string().min(6, '密码至少 6 位'),
  name: z.string().min(1, '请输入昵称').max(40).optional(),
});

const loginSchema = z.object({
  email: z.string().email('请输入有效邮箱地址'),
  password: z.string().min(1, '请输入密码'),
});

const googleLoginSchema = z.object({
  credential: z.string().min(10, '无效的 Google 登录凭据'),
});

authRouter.get('/config', (_req, res) => {
  const clientId = getGoogleClientId();
  res.json({
    google_client_id: clientId || null,
    google_enabled: Boolean(clientId),
  });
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
  if (!r.password_hash || !r.password_hash.startsWith('$2')) {
    res.status(401).json({ error: '该账号通过 Google 注册，请使用 Google 账号登录' });
    return;
  }

  if (!bcrypt.compareSync(parsed.data.password, r.password_hash)) {
    res.status(401).json({ error: '邮箱或密码不正确' });
    return;
  }

  const user = getUserById(Number(r.id));
  const token = signToken(Number(r.id));
  res.json({ token, user });
});

authRouter.post('/google', async (req, res) => {
  const parsed = googleLoginSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.issues[0]?.message || '参数错误' });
    return;
  }

  const clientId = getGoogleClientId();
  if (!clientId) {
    res.status(503).json({ error: '服务端尚未配置 GOOGLE_CLIENT_ID，请先在根目录 .env 配置后重启服务' });
    return;
  }

  try {
    const client = getGoogleOAuthClient(clientId);
    const ticket = await client.verifyIdToken({
      idToken: parsed.data.credential,
      audience: clientId,
    });
    const payload = ticket.getPayload();
    if (!payload || !payload.sub || !payload.email) {
      res.status(401).json({ error: '无法从 Google 凭据中读取账号信息' });
      return;
    }
    if (!payload.email_verified) {
      res.status(401).json({ error: '该 Google 账号邮箱尚未完成验证，无法登录' });
      return;
    }

    const googleSub = payload.sub;
    const email = payload.email.trim().toLowerCase();
    const displayName = (payload.name || '').trim() || email.split('@')[0];
    const avatarUrl = payload.picture ? String(payload.picture) : null;

    let userId: number;
    let isNewUser = false;

    const bySub = db.prepare('SELECT id, avatar_url FROM users WHERE google_sub = ?').get(googleSub);
    if (bySub) {
      const existing = normalizeRow<{ id: number; avatar_url: string | null }>(bySub);
      userId = Number(existing.id);
      if (avatarUrl && existing.avatar_url !== avatarUrl) {
        db.prepare('UPDATE users SET avatar_url = ? WHERE id = ?').run(avatarUrl, userId);
      }
    } else {
      const byEmail = db
        .prepare('SELECT id, google_sub, avatar_url FROM users WHERE email = ?')
        .get(email);
      if (byEmail) {
        const existing = normalizeRow<{ id: number; google_sub: string | null; avatar_url: string | null }>(byEmail);
        if (existing.google_sub && existing.google_sub !== googleSub) {
          res.status(409).json({ error: '该邮箱已绑定其他 Google 账号' });
          return;
        }
        userId = Number(existing.id);
        db.prepare('UPDATE users SET google_sub = ?, avatar_url = COALESCE(?, avatar_url) WHERE id = ?').run(
          googleSub,
          avatarUrl,
          userId
        );
      } else {
        const result = db
          .prepare(
            'INSERT INTO users (email, password_hash, name, google_sub, avatar_url, role, membership_tier) VALUES (?, ?, ?, ?, ?, ?, ?)'
          )
          .run(email, GOOGLE_OAUTH_PASSWORD_SENTINEL, displayName, googleSub, avatarUrl, 'user', 'free');
        userId = Number(result.lastInsertRowid);
        isNewUser = true;
      }
    }

    const user = getUserById(userId);
    const token = signToken(userId);
    res.json({ token, user, is_new_user: isNewUser });
  } catch (err) {
    console.error('[Diulire.AI Auth] Google ID token verification failed:', (err as Error).message);
    res.status(401).json({ error: 'Google 授权校验失败或已过期，请重试' });
  }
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
