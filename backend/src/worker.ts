interface D1StatementLike { bind(...values: unknown[]): D1StatementLike; first<T = unknown>(): Promise<T | null>; run(): Promise<unknown>; }
interface D1DatabaseLike { prepare(query: string): D1StatementLike; batch(statements: D1StatementLike[]): Promise<unknown>; }

export interface WorkerEnv {
    DB: D1DatabaseLike;
    ALLOWED_ORIGIN?: string;
    SESSION_TTL_SECONDS?: string;
    ADMIN_EMAIL?: string;
    TREASURY_WITHDRAWALS_ENABLED?: string;
    TREASURY_MARKET_MAKING_ENABLED?: string;
    TREASURY_MARKET_MAKING_BUDGET?: string;
  }

  const jsonHeaders = { 'Content-Type': 'application/json; charset=utf-8' };
  const encoder = new TextEncoder();

  function json(data: unknown, status = 200, origin = '') {
    return new Response(JSON.stringify(data), { status, headers: { ...jsonHeaders, 'Access-Control-Allow-Origin': origin, 'Access-Control-Allow-Headers': 'Authorization, Content-Type', 'Access-Control-Allow-Methods': 'GET, POST, OPTIONS', Vary: 'Origin' } });
  }

  function allowedOrigin(request: Request, env: WorkerEnv) { const origin = request.headers.get('Origin') || ''; return origin && origin === env.ALLOWED_ORIGIN ? origin : ''; }
  function id() { return crypto.randomUUID(); }
  function token() { const bytes = new Uint8Array(32); crypto.getRandomValues(bytes); return [...bytes].map(value => value.toString(16).padStart(2, '0')).join(''); }
  async function sha256(value: string) { const digest = await crypto.subtle.digest('SHA-256', encoder.encode(value)); return [...new Uint8Array(digest)].map(byte => byte.toString(16).padStart(2, '0')).join(''); }
  async function passwordHash(password: string, salt = token()) { const digest = await crypto.subtle.digest('SHA-256', encoder.encode(`${salt}:${password}`)); return `${salt}:${[...new Uint8Array(digest)].map(byte => byte.toString(16).padStart(2, '0')).join('')}`; }
  async function passwordMatches(password: string, stored: string) { const [salt] = stored.split(':'); return stored === await passwordHash(password, salt); }
  function expiry(env: WorkerEnv) { return Math.floor(Date.now() / 1000) + Number(env.SESSION_TTL_SECONDS || 60 * 60 * 24 * 7); }
  function bearer(request: Request) { return request.headers.get('Authorization')?.replace(/^Bearer\s+/i, ''); }

  async function currentUser(request: Request, env: WorkerEnv) {
    const raw = bearer(request); if (!raw) return undefined;
    return env.DB.prepare('SELECT u.* FROM sessions s JOIN users u ON u.id = s.user_id WHERE s.token_hash = ? AND s.expires_at > unixepoch()').bind(await sha256(raw)).first<Record<string, unknown>>();
  }

  async function rateLimit(request: Request, env: WorkerEnv, bucketName: string, limit = 30) {
    const key = `${bucketName}:${request.headers.get('CF-Connecting-IP') || 'unknown'}`; const now = Math.floor(Date.now() / 1000);
    const row = await env.DB.prepare('SELECT count, window_started FROM rate_limits WHERE bucket = ?').bind(key).first<{ count: number; window_started: number }>();
    if (!row || now - row.window_started >= 60) { await env.DB.prepare('INSERT OR REPLACE INTO rate_limits(bucket,count,window_started) VALUES(?,?,?)').bind(key, 1, now).run(); return true; }
    if (row.count >= limit) return false;
    await env.DB.prepare('UPDATE rate_limits SET count = count + 1 WHERE bucket = ?').bind(key).run(); return true;
  }

  async function register(request: Request, env: WorkerEnv, origin: string) {
    if (!await rateLimit(request, env, 'register', 10)) return json({ error: 'Too many requests' }, 429, origin);
    const body = await request.json() as { email?: string; password?: string; name?: string; referralCode?: string }; const email = body.email?.trim().toLowerCase() || '';
    if (!email.includes('@') || !body.password || body.password.length < 8) return json({ error: 'Invalid registration data' }, 400, origin);
    if (await env.DB.prepare('SELECT id FROM users WHERE email = ?').bind(email).first()) return json({ error: 'Email already exists' }, 409, origin);
    const referrer = body.referralCode ? await env.DB.prepare('SELECT id FROM users WHERE referral_code = ?').bind(body.referralCode).first<{ id: string }>() : undefined;
    if (body.referralCode && !referrer) return json({ error: 'Invalid referral code' }, 400, origin);
    const userId = id(); const code = token().slice(0, 10).toUpperCase(); const hash = await passwordHash(body.password); const role = email === env.ADMIN_EMAIL?.trim().toLowerCase() ? 'ADMIN' : 'USER';
    await env.DB.batch([
      env.DB.prepare('INSERT INTO users(id,email,name,password_hash,role,referral_code,referred_by) VALUES(?,?,?,?,?,?,?)').bind(userId, email, body.name?.trim() || null, hash, role, code, referrer?.id || null),
      env.DB.prepare('INSERT INTO wallets(user_id,balance_cents) VALUES(?,0)').bind(userId),
      env.DB.prepare('INSERT INTO audit_logs(id,actor_id,action,entity_type,entity_id,metadata_json) VALUES(?,?,?,?,?,?)').bind(id(), userId, 'REGISTER', 'USER', userId, JSON.stringify({ referral: Boolean(referrer) }))
    ]);
    return json({ user: { id: userId, email, name: body.name?.trim(), role, referralCode: code } }, 201, origin);
  }

  async function login(request: Request, env: WorkerEnv, origin: string) {
    if (!await rateLimit(request, env, 'login', 20)) return json({ error: 'Too many requests' }, 429, origin);
    const body = await request.json() as { email?: string; password?: string }; const user = await env.DB.prepare('SELECT * FROM users WHERE email = ?').bind(body.email?.trim().toLowerCase() || '').first<Record<string, string>>();
    if (!user || !body.password || !await passwordMatches(body.password, user.password_hash)) return json({ error: 'Invalid credentials' }, 401, origin);
    const raw = token(); const expiresAt = expiry(env); await env.DB.prepare('INSERT INTO sessions(token_hash,user_id,expires_at) VALUES(?,?,?)').bind(await sha256(raw), user.id, expiresAt).run();
    return json({ token: raw, expiresAt, user: { id: user.id, email: user.email, name: user.name, role: user.role, referralCode: user.referral_code } }, 200, origin);
  }

  async function app(request: Request, env: WorkerEnv) {
    const origin = allowedOrigin(request, env); if (request.method === 'OPTIONS') return json({}, 204, origin); const url = new URL(request.url);
    if (request.method === 'GET' && url.pathname === '/api/health') return json({ ok: true, service: 'football-exchange-worker' }, 200, origin);
    if (url.pathname === '/api/auth/register' && request.method === 'POST') return register(request, env, origin);
    if (url.pathname === '/api/auth/login' && request.method === 'POST') return login(request, env, origin);
    if (url.pathname === '/api/auth/logout' && request.method === 'POST') { const raw = bearer(request); if (raw) await env.DB.prepare('DELETE FROM sessions WHERE token_hash = ?').bind(await sha256(raw)).run(); return json({ ok: true }, 200, origin); }
    if (url.pathname === '/api/session' && request.method === 'GET') { const user = await currentUser(request, env); return user ? json({ user }, 200, origin) : json({ error: 'Unauthorized' }, 401, origin); }
    if (url.pathname === '/api/treasury/status' && request.method === 'GET') { const user = await currentUser(request, env); if (user?.role !== 'ADMIN') return json({ error: 'Admin access required' }, 403, origin); const treasury = await env.DB.prepare('SELECT balance_cents,market_making_budget_cents,market_making_spent_cents,withdrawals_enabled,market_making_enabled,daily_withdrawal_limit_cents FROM treasury WHERE id=1').first(); return json({ treasury }, 200, origin); }
    return json({ error: 'Not found' }, 404, origin);
  }

export default { fetch(request: Request, env: WorkerEnv) { return app(request, env); } };
