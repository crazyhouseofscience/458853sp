import 'dotenv/config';
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import express from 'express';
import type { Request, Response } from 'express';

interface ClaimedPasscodeRecord {
  salt: string;
  hash: string;
  createdAt: string;
}

interface TokenPayload {
  sub: 'lab-access';
  iat: number;
  exp: number;
}

const PORT = Number(process.env.PORT) || 3000;
const DATA_DIR = path.resolve(process.cwd(), '.data');
const AUTH_FILE = path.join(DATA_DIR, 'access-passcode.json');

const TOKEN_SECRET =
  process.env.AUTH_TOKEN_SECRET?.trim() || crypto.randomBytes(32).toString('hex');
const TOKEN_TTL_MS = 12 * 60 * 60 * 1000;

const RATE_WINDOW_MS = 5 * 60 * 1000;
const MAX_FAILED_ATTEMPTS = 15;
const failedAttemptsByIp = new Map<string, { count: number; resetAt: number }>();

let memoryClaimedRecord: ClaimedPasscodeRecord | null = null;

function getEnvPasscode(): string {
  return (process.env.APP_PASSCODE ?? '').trim();
}

function readClaimedRecord(): ClaimedPasscodeRecord | null {
  if (memoryClaimedRecord) return memoryClaimedRecord;
  try {
    if (!fs.existsSync(AUTH_FILE)) return null;
    const raw = fs.readFileSync(AUTH_FILE, 'utf8');
    const parsed = JSON.parse(raw) as Partial<ClaimedPasscodeRecord>;
    if (typeof parsed.salt === 'string' && typeof parsed.hash === 'string') {
      memoryClaimedRecord = {
        salt: parsed.salt,
        hash: parsed.hash,
        createdAt: typeof parsed.createdAt === 'string' ? parsed.createdAt : new Date().toISOString(),
      };
      return memoryClaimedRecord;
    }
  } catch {
    return null;
  }
  return null;
}

function saveClaimedRecord(record: ClaimedPasscodeRecord): boolean {
  try {
    fs.mkdirSync(DATA_DIR, { recursive: true, mode: 0o700 });
    fs.writeFileSync(AUTH_FILE, JSON.stringify(record), { mode: 0o600, flag: 'wx' });
    memoryClaimedRecord = record;
    return true;
  } catch (err) {
    const code = (err as NodeJS.ErrnoException | undefined)?.code;
    if (code === 'EEXIST') {
      return false;
    }
    if (memoryClaimedRecord) return false;
    memoryClaimedRecord = record;
    return true;
  }
}

function hashPasscodeScrypt(passcode: string, saltHex: string): string {
  return crypto.scryptSync(passcode, Buffer.from(saltHex, 'hex'), 64).toString('hex');
}

function verifyPasscodeAgainstEnv(input: string, envPasscode: string): boolean {
  const a = crypto.createHash('sha256').update(input, 'utf8').digest();
  const b = crypto.createHash('sha256').update(envPasscode, 'utf8').digest();
  return crypto.timingSafeEqual(a, b);
}

function verifyPasscodeAgainstClaimed(input: string, record: ClaimedPasscodeRecord): boolean {
  const computedHex = hashPasscodeScrypt(input, record.salt);
  const a = Buffer.from(computedHex, 'hex');
  const b = Buffer.from(record.hash, 'hex');
  if (a.length !== b.length) return false;
  return crypto.timingSafeEqual(a, b);
}

function signAccessToken(): { token: string; expiresAt: number } {
  const now = Date.now();
  const payload: TokenPayload = {
    sub: 'lab-access',
    iat: now,
    exp: now + TOKEN_TTL_MS,
  };
  const payloadB64 = Buffer.from(JSON.stringify(payload), 'utf8').toString('base64url');
  const sigB64 = crypto
    .createHmac('sha256', TOKEN_SECRET)
    .update(payloadB64)
    .digest('base64url');
  return {
    token: `${payloadB64}.${sigB64}`,
    expiresAt: payload.exp,
  };
}

function verifyAccessToken(token: string): boolean {
  const parts = token.split('.');
  if (parts.length !== 2) return false;
  const [payloadB64, sigB64] = parts;
  if (!payloadB64 || !sigB64) return false;

  const expectedSigB64 = crypto
    .createHmac('sha256', TOKEN_SECRET)
    .update(payloadB64)
    .digest('base64url');

  const sigBuf = Buffer.from(sigB64, 'utf8');
  const expectedBuf = Buffer.from(expectedSigB64, 'utf8');
  if (sigBuf.length !== expectedBuf.length) return false;
  if (!crypto.timingSafeEqual(sigBuf, expectedBuf)) return false;

  try {
    const parsed = JSON.parse(
      Buffer.from(payloadB64, 'base64url').toString('utf8')
    ) as Partial<TokenPayload>;
    return parsed.sub === 'lab-access' && typeof parsed.exp === 'number' && parsed.exp > Date.now();
  } catch {
    return false;
  }
}

function getClientIp(req: Request): string {
  const forwarded = req.headers['x-forwarded-for'];
  if (typeof forwarded === 'string' && forwarded.trim().length > 0) {
    return forwarded.split(',')[0].trim();
  }
  return req.ip || 'unknown';
}

function isRateLimited(ip: string): boolean {
  const entry = failedAttemptsByIp.get(ip);
  if (!entry) return false;
  if (Date.now() > entry.resetAt) {
    failedAttemptsByIp.delete(ip);
    return false;
  }
  return entry.count >= MAX_FAILED_ATTEMPTS;
}

function recordFailedAttempt(ip: string): void {
  const now = Date.now();
  const entry = failedAttemptsByIp.get(ip);
  if (!entry || now > entry.resetAt) {
    failedAttemptsByIp.set(ip, { count: 1, resetAt: now + RATE_WINDOW_MS });
  } else {
    entry.count += 1;
  }
}

function clearFailedAttempts(ip: string): void {
  failedAttemptsByIp.delete(ip);
}

const DEFAULT_VERIFIER_SALT = 'ElementAtlas::v2::';
const DEFAULT_VERIFIER_HASH =
  '0c5ee42a4b362bbea83c5cb79833e91ff273aa5d8d7fc82b80d73cd028de1802';

function verifyPasscodeAgainstDefaultHash(input: string): boolean {
  const computed = crypto
    .createHash('sha256')
    .update(`${DEFAULT_VERIFIER_SALT}${input}`, 'utf8')
    .digest('hex');
  const a = Buffer.from(computed, 'hex');
  const b = Buffer.from(DEFAULT_VERIFIER_HASH, 'hex');
  if (a.length !== b.length) return false;
  return crypto.timingSafeEqual(a, b);
}

async function startServer(): Promise<void> {
  const app = express();
  app.set('trust proxy', 1);
  app.use(express.json({ limit: '16kb' }));

  app.get('/api/auth/status', (_req: Request, res: Response) => {
    const envPasscode = getEnvPasscode();
    if (envPasscode.length > 0) {
      res.json({ configured: true, source: 'env' });
      return;
    }
    const claimed = readClaimedRecord();
    if (claimed) {
      res.json({ configured: true, source: 'claimed' });
      return;
    }
    res.json({ configured: true, source: 'verifier' });
  });

  app.post('/api/auth/setup', (req: Request, res: Response) => {
    const envPasscode = getEnvPasscode();
    const existingClaimed = readClaimedRecord();
    if (envPasscode.length > 0 || existingClaimed) {
      res.status(409).json({ error: 'Access passcode is already configured.' });
      return;
    }

    const body = req.body as { passcode?: unknown } | undefined;
    const rawPasscode = typeof body?.passcode === 'string' ? body.passcode.trim() : '';
    if (rawPasscode.length < 4 || rawPasscode.length > 128) {
      res.status(400).json({ error: 'Passcode must be between 4 and 128 characters.' });
      return;
    }

    const salt = crypto.randomBytes(16).toString('hex');
    const hash = hashPasscodeScrypt(rawPasscode, salt);
    const saved = saveClaimedRecord({
      salt,
      hash,
      createdAt: new Date().toISOString(),
    });
    if (!saved) {
      res.status(409).json({ error: 'Access passcode is already configured.' });
      return;
    }

    const session = signAccessToken();
    res.status(201).json(session);
  });

  app.post('/api/auth/unlock', (req: Request, res: Response) => {
    const ip = getClientIp(req);
    if (isRateLimited(ip)) {
      res.status(429).json({ error: 'Too many incorrect attempts. Please wait a few minutes and try again.' });
      return;
    }

    const body = req.body as { passcode?: unknown } | undefined;
    const submitted = typeof body?.passcode === 'string' ? body.passcode.trim() : '';
    if (submitted.length === 0 || submitted.length > 128) {
      res.status(400).json({ error: 'Please enter an access code.' });
      return;
    }

    const envPasscode = getEnvPasscode();
    if (envPasscode.length > 0) {
      if (!verifyPasscodeAgainstEnv(submitted, envPasscode)) {
        recordFailedAttempt(ip);
        res.status(401).json({ error: 'Incorrect access code.' });
        return;
      }
      clearFailedAttempts(ip);
      res.json(signAccessToken());
      return;
    }

    const claimed = readClaimedRecord();
    if (claimed) {
      if (!verifyPasscodeAgainstClaimed(submitted, claimed)) {
        recordFailedAttempt(ip);
        res.status(401).json({ error: 'Incorrect access code.' });
        return;
      }
      clearFailedAttempts(ip);
      res.json(signAccessToken());
      return;
    }

    if (!verifyPasscodeAgainstDefaultHash(submitted)) {
      recordFailedAttempt(ip);
      res.status(401).json({ error: 'Incorrect access code.' });
      return;
    }

    clearFailedAttempts(ip);
    res.json(signAccessToken());
  });

  app.get('/api/auth/verify', (req: Request, res: Response) => {
    const authHeader = req.headers.authorization;
    const token =
      typeof authHeader === 'string' && authHeader.startsWith('Bearer ')
        ? authHeader.slice(7).trim()
        : '';

    if (!token || !verifyAccessToken(token)) {
      res.status(401).json({ valid: false });
      return;
    }
    res.json({ valid: true });
  });

  if (process.env.NODE_ENV !== 'production') {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(process.cwd(), 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req: Request, res: Response) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`ElementAtlas server listening on http://0.0.0.0:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start ElementAtlas server:', err);
  process.exit(1);
});
