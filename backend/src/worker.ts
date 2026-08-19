interface D1StatementLike { bind(...values: unknown[]): D1StatementLike; first<T = unknown>(): Promise<T | null>; all<T = unknown>(): Promise<{ results: T[] }>; run(): Promise<unknown>; }
interface D1DatabaseLike { prepare(query: string): D1StatementLike; batch(statements: D1StatementLike[]): Promise<unknown>; }
interface WorkerUser { id: string; email: string; role: 'USER' | 'ADMIN'; name?: string | null; referral_code?: string; referred_by?: string | null; }

export interface WorkerEnv {
    DB: D1DatabaseLike;
    ALLOWED_ORIGIN?: string;
    SESSION_TTL_SECONDS?: string;
    ADMIN_EMAIL?: string;
    TREASURY_WITHDRAWALS_ENABLED?: string;
    TREASURY_MARKET_MAKING_ENABLED?: string;
    TREASURY_MARKET_MAKING_BUDGET?: string;
    CUSTODY_WEBHOOK_ENABLED?: string;
    CUSTODY_WEBHOOK_SECRET?: string;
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
  async function passwordHash(password: string, salt = token()) { const key = await crypto.subtle.importKey('raw', encoder.encode(password), 'PBKDF2', false, ['deriveBits']); const bits = await crypto.subtle.deriveBits({ name: 'PBKDF2', salt: encoder.encode(salt), iterations: 120000, hash: 'SHA-256' }, key, 256); return `pbkdf2$${salt}$120000$${[...new Uint8Array(bits)].map(byte => byte.toString(16).padStart(2, '0')).join('')}`; }
  async function passwordMatches(password: string, stored: string) { const [scheme, salt, iterations, expected] = stored.split('$'); if (scheme !== 'pbkdf2' || !salt || iterations !== '120000' || !expected) return false; const actual = await passwordHash(password, salt); return actual === stored; }
  function expiry(env: WorkerEnv) { return Math.floor(Date.now() / 1000) + Number(env.SESSION_TTL_SECONDS || 60 * 60 * 24 * 7); }
  function bearer(request: Request) { return request.headers.get('Authorization')?.replace(/^Bearer\s+/i, ''); }

  async function currentUser(request: Request, env: WorkerEnv): Promise<WorkerUser | undefined> {
    const raw = bearer(request); if (!raw) return undefined;
    const user = await env.DB.prepare('SELECT u.* FROM sessions s JOIN users u ON u.id = s.user_id WHERE s.token_hash = ? AND s.expires_at > unixepoch()').bind(await sha256(raw)).first<WorkerUser>();
    return user || undefined;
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

  async function clubs(env: WorkerEnv, origin: string) {
    const rows = await env.DB.prepare('SELECT id,code,name,price_cents,shares_issued,is_frozen,frozen_reason FROM clubs ORDER BY name').all<{ id: string }>();
    return json({ clubs: rows.results }, 200, origin);
  }

  async function orders(env: WorkerEnv, origin: string) {
    const rows = await env.DB.prepare("SELECT id,user_id AS userId,club_id AS clubId,side,price_cents,shares,remaining FROM orders WHERE status='OPEN' AND remaining > 0 ORDER BY created_at").all<{ id: string }>();
    return json({ orders: rows.results }, 200, origin);
  }

  async function wallet(request: Request, env: WorkerEnv, origin: string) {
    const user = await currentUser(request, env); if (!user) return json({ error: 'Unauthorized' }, 401, origin);
    const row = await env.DB.prepare('SELECT balance_cents,reserved_cents FROM wallets WHERE user_id=?').bind(user.id).first<{ balance_cents: number; reserved_cents: number }>();
    return json({ balanceCents: row?.balance_cents || 0, reservedCents: row?.reserved_cents || 0, availableCents: (row?.balance_cents || 0) - (row?.reserved_cents || 0), currency: 'USDT' }, 200, origin);
  }

  async function transactions(request: Request, env: WorkerEnv, origin: string) {
    const user = await currentUser(request, env); if (!user) return json({ error: 'Unauthorized' }, 401, origin);
    const rows = await env.DB.prepare('SELECT * FROM transactions WHERE user_id=? ORDER BY created_at DESC LIMIT 100').bind(user.id).all(); return json({ transactions: rows.results, currency: 'USDT' }, 200, origin);
  }

  async function placeOrder(request: Request, env: WorkerEnv, origin: string) {
    const user = await currentUser(request, env); if (!user) return json({ error: 'Unauthorized' }, 401, origin);
    const body = await request.json() as { clubId?: string; side?: 'BUY' | 'SELL'; priceCents?: number; shares?: number };
    if (!body.clubId || !['BUY', 'SELL'].includes(body.side || '') || !Number.isInteger(body.priceCents) || (body.priceCents || 0) < 1 || !Number.isInteger(body.shares) || (body.shares || 0) < 1) return json({ error: 'Invalid order' }, 400, origin);
    const shares = body.shares as number; const priceCents = body.priceCents as number; const orderId = id();
    if (body.side === 'SELL') {
      const holding = await env.DB.prepare('SELECT shares FROM holdings WHERE user_id=? AND club_id=?').bind(user.id, body.clubId).first<{ shares: number }>(); if (!holding || holding.shares < shares) return json({ error: 'Insufficient shares' }, 409, origin);
      await env.DB.batch([env.DB.prepare('UPDATE holdings SET shares=shares-? WHERE user_id=? AND club_id=? AND shares>=?').bind(shares, user.id, body.clubId, shares), env.DB.prepare("INSERT INTO orders(id,user_id,club_id,side,status,price_cents,shares,remaining) VALUES(?,?,?,'SELL','OPEN',?,?,?)").bind(orderId, user.id, body.clubId, priceCents, shares, shares), env.DB.prepare('INSERT INTO audit_logs(id,actor_id,action,entity_type,entity_id,metadata_json) VALUES(?,?,?,?,?,?)').bind(id(), user.id, 'PLACE_ORDER', 'ORDER', orderId, JSON.stringify({ side: 'SELL', shares, priceCents }))]);
      return json({ id: orderId, status: 'OPEN', remaining: shares }, 201, origin);
    }
    const walletRow = await env.DB.prepare('SELECT balance_cents,reserved_cents FROM wallets WHERE user_id=?').bind(user.id).first<{ balance_cents: number; reserved_cents: number }>(); const total = priceCents * shares;
    if (!walletRow || walletRow.balance_cents - walletRow.reserved_cents < total) return json({ error: 'Insufficient funds' }, 409, origin);
    await env.DB.batch([env.DB.prepare('UPDATE wallets SET reserved_cents=reserved_cents+? WHERE user_id=? AND balance_cents-reserved_cents>=?').bind(total, user.id, total), env.DB.prepare("INSERT INTO orders(id,user_id,club_id,side,status,price_cents,shares,remaining) VALUES(?,?,?,'BUY','OPEN',?,?,?)").bind(orderId, user.id, body.clubId, priceCents, shares, shares), env.DB.prepare('INSERT INTO audit_logs(id,actor_id,action,entity_type,entity_id,metadata_json) VALUES(?,?,?,?,?,?)').bind(id(), user.id, 'PLACE_ORDER', 'ORDER', orderId, JSON.stringify({ side: 'BUY', shares, priceCents }))]);
    return json({ id: orderId, status: 'OPEN', remaining: shares }, 201, origin);
  }

  async function primaryPurchase(request: Request, env: WorkerEnv, origin: string) {
    const user = await currentUser(request, env); if (!user) return json({ error: 'Unauthorized' }, 401, origin);
    if (!await rateLimit(request, env, 'primary-purchase', 20)) return json({ error: 'Too many requests' }, 429, origin);
    const body = await request.json() as { clubId?: string; shares?: number }; const shares = body.shares || 0;
    if (!body.clubId || !Number.isInteger(shares) || shares < 1 || shares > 100000) return json({ error: 'Invalid primary purchase' }, 400, origin);
    const club = await env.DB.prepare('SELECT id,price_cents,shares_issued,is_frozen FROM clubs WHERE id = ?').bind(body.clubId).first<{ id: string; price_cents: number; shares_issued: number; is_frozen: number }>();
    const wallet = await env.DB.prepare('SELECT balance_cents FROM wallets WHERE user_id = ?').bind(user.id).first<{ balance_cents: number }>();
    if (!club) return json({ error: 'Club not found' }, 404, origin);
    const total = club.price_cents * shares; const commission = Math.floor(total * 0.3);
    if (club.is_frozen) return json({ error: 'Club is currently frozen' }, 403, origin);
    if (shares > club.shares_issued) return json({ error: 'Insufficient primary supply' }, 409, origin);
    if (!wallet || wallet.balance_cents < total) return json({ error: 'Insufficient funds' }, 409, origin);
    const referrer = await env.DB.prepare('SELECT referred_by FROM users WHERE id = ?').bind(user.id).first<{ referred_by: string | null }>();
    const referrerId = referrer?.referred_by || null;
    const statements = [
      env.DB.prepare('UPDATE wallets SET balance_cents = balance_cents - ? WHERE user_id = ? AND balance_cents >= ?').bind(total, user.id, total),
      env.DB.prepare('UPDATE clubs SET shares_issued = shares_issued - ? WHERE id = ? AND shares_issued >= ?').bind(shares, club.id, shares),
      env.DB.prepare('INSERT INTO holdings(user_id,club_id,shares) VALUES(?,?,?) ON CONFLICT(user_id,club_id) DO UPDATE SET shares = shares + excluded.shares').bind(user.id, club.id, shares),
      env.DB.prepare('INSERT INTO transactions(id,user_id,type,amount_cents,club_id,shares,reference) VALUES(?,?,?,?,?,?,?)').bind(id(), user.id, 'PRIMARY_BUY', total, club.id, shares, `primary:${club.id}:${shares}`),
      env.DB.prepare('INSERT INTO audit_logs(id,actor_id,action,entity_type,entity_id,metadata_json) VALUES(?,?,?,?,?,?)').bind(id(), user.id, 'PRIMARY_PURCHASE', 'CLUB', club.id, JSON.stringify({ shares, total, commission }))
    ];
    if (referrerId && commission > 0) {
      statements.push(env.DB.prepare('UPDATE wallets SET balance_cents = balance_cents + ? WHERE user_id = ?').bind(commission, referrerId));
      statements.push(env.DB.prepare('INSERT INTO transactions(id,user_id,type,amount_cents,reference) VALUES(?,?,?,?,?)').bind(id(), referrerId, 'REFERRAL_COMMISSION', commission, `referral:${user.id}`));
    }
    await env.DB.batch(statements);
    return json({ clubId: club.id, shares, unitPriceCents: club.price_cents, totalCents: total, commissionCents: commission, referralRate: 0.3 }, 201, origin);
  }

  async function admin(request: Request, env: WorkerEnv) { const user = await currentUser(request, env); return user?.role === 'ADMIN' ? user : undefined; }
  async function audit(env: WorkerEnv, actorId: string, action: string, entityType: string, entityId: string, metadata: unknown) {
    return env.DB.prepare('INSERT INTO audit_logs(id,actor_id,action,entity_type,entity_id,metadata_json) VALUES(?,?,?,?,?,?)').bind(id(), actorId, action, entityType, entityId, JSON.stringify(metadata)).run();
  }

  async function adminPrice(request: Request, env: WorkerEnv, origin: string, clubId: string) {
    const actor = await admin(request, env); if (!actor) return json({ error: 'Admin access required' }, 403, origin);
    const body = await request.json() as { impact?: number; title?: string; type?: string }; const impact = body.impact || 0;
    if (!Number.isFinite(impact) || impact < -100 || impact > 100 || impact === 0) return json({ error: 'Invalid price impact' }, 400, origin);
    const club = await env.DB.prepare('SELECT price_cents FROM clubs WHERE id = ?').bind(clubId).first<{ price_cents: number }>(); if (!club) return json({ error: 'Club not found' }, 404, origin);
    const price = Math.max(1, Math.round(club.price_cents * (1 + impact / 100)));
    await env.DB.batch([
      env.DB.prepare('UPDATE clubs SET price_cents = ?, updated_at = CURRENT_TIMESTAMP WHERE id = ?').bind(price, clubId),
      env.DB.prepare('INSERT INTO football_events(id,club_id,type,impact_basis_points,title) VALUES(?,?,?,?,?)').bind(id(), clubId, body.type || 'admin', Math.round(impact * 100), body.title || 'Admin market update'),
      env.DB.prepare('INSERT INTO audit_logs(id,actor_id,action,entity_type,entity_id,metadata_json) VALUES(?,?,?,?,?,?)').bind(id(), actor.id, 'UPDATE_PRICE', 'CLUB', clubId, JSON.stringify({ impact, price }))
    ]);
    return json({ clubId, priceCents: price, impact }, 200, origin);
  }

  async function adminSupply(request: Request, env: WorkerEnv, origin: string, clubId: string) {
    const actor = await admin(request, env); if (!actor) return json({ error: 'Admin access required' }, 403, origin);
    const body = await request.json() as { sharesIssued?: number }; const sharesIssued = body.sharesIssued;
    if (!Number.isInteger(sharesIssued) || (sharesIssued || 0) < 0) return json({ error: 'Invalid primary supply' }, 400, origin);
    const result = await env.DB.prepare('UPDATE clubs SET shares_issued = ?, updated_at = CURRENT_TIMESTAMP WHERE id = ?').bind(sharesIssued, clubId).run();
    await audit(env, actor.id, 'UPDATE_SUPPLY', 'CLUB', clubId, { sharesIssued });
    return json({ ok: true, sharesIssued, result }, 200, origin);
  }

  async function adminList(request: Request, env: WorkerEnv, origin: string, kind: string) {
    const actor = await admin(request, env); if (!actor) return json({ error: 'Admin access required' }, 403, origin);
    const queries: Record<string, string> = { users: 'SELECT id,email,name,role,created_at AS createdAt FROM users ORDER BY created_at DESC LIMIT 500', orders: 'SELECT * FROM orders ORDER BY created_at DESC LIMIT 500', transactions: 'SELECT * FROM transactions ORDER BY created_at DESC LIMIT 500', withdrawals: 'SELECT * FROM withdrawal_requests ORDER BY created_at DESC LIMIT 500' };
    const query = queries[kind]; if (!query) return json({ error: 'Unknown admin resource' }, 404, origin); const result = await env.DB.prepare(query).all(); return json({ [kind]: result.results }, 200, origin);
  }

  async function treasuryConfigure(request: Request, env: WorkerEnv, origin: string) {
    const actor = await admin(request, env); if (!actor) return json({ error: 'Admin access required' }, 403, origin);
    const body = await request.json() as { budgetCents?: number; dailyWithdrawalLimitCents?: number; marketMakingEnabled?: boolean; withdrawalsEnabled?: boolean };
    if (![body.budgetCents, body.dailyWithdrawalLimitCents].every(value => value === undefined || (Number.isInteger(value) && value >= 0))) return json({ error: 'Invalid treasury settings' }, 400, origin);
    await env.DB.prepare('UPDATE treasury SET market_making_budget_cents = COALESCE(?,market_making_budget_cents), daily_withdrawal_limit_cents = COALESCE(?,daily_withdrawal_limit_cents), market_making_enabled = COALESCE(?,market_making_enabled), withdrawals_enabled = COALESCE(?,withdrawals_enabled), updated_at = CURRENT_TIMESTAMP WHERE id=1').bind(body.budgetCents ?? null, body.dailyWithdrawalLimitCents ?? null, body.marketMakingEnabled === undefined ? null : body.marketMakingEnabled ? 1 : 0, body.withdrawalsEnabled === undefined ? null : body.withdrawalsEnabled ? 1 : 0).run();
    await audit(env, actor.id, 'CONFIGURE_TREASURY', 'TREASURY', '1', body); return json({ ok: true }, 200, origin);
  }

  async function withdrawalQueue(request: Request, env: WorkerEnv, origin: string) {
    const user = await currentUser(request, env); if (!user) return json({ error: 'Unauthorized' }, 401, origin);
    const settings = await env.DB.prepare('SELECT withdrawals_enabled,daily_withdrawal_limit_cents FROM treasury WHERE id=1').first<{ withdrawals_enabled: number; daily_withdrawal_limit_cents: number }>();
    if (!settings?.withdrawals_enabled || env.TREASURY_WITHDRAWALS_ENABLED !== 'true') return json({ error: 'Treasury withdrawals are disabled' }, 503, origin);
    const body = await request.json() as { amountCents?: number; address?: string; network?: string }; if (!Number.isInteger(body.amountCents) || (body.amountCents || 0) < 1 || !body.address || !body.network) return json({ error: 'Invalid withdrawal request' }, 400, origin);
    const wallet = await env.DB.prepare('SELECT balance_cents,reserved_cents FROM wallets WHERE user_id=?').bind(user.id).first<{ balance_cents: number; reserved_cents: number }>(); if (!wallet || wallet.balance_cents - wallet.reserved_cents < (body.amountCents || 0)) return json({ error: 'Insufficient funds' }, 409, origin);
    const usedToday = await env.DB.prepare("SELECT COALESCE(SUM(amount_cents),0) AS amount FROM withdrawal_requests WHERE created_at >= date('now') AND status != 'REJECTED'").first<{ amount: number }>();
    if (settings.daily_withdrawal_limit_cents > 0 && (usedToday?.amount || 0) + (body.amountCents || 0) > settings.daily_withdrawal_limit_cents) return json({ error: 'Daily withdrawal limit exceeded' }, 409, origin);
    const requestId = id(); await env.DB.batch([env.DB.prepare('UPDATE wallets SET reserved_cents = reserved_cents + ? WHERE user_id=? AND balance_cents - reserved_cents >= ?').bind(body.amountCents, user.id, body.amountCents), env.DB.prepare('INSERT INTO withdrawal_requests(id,user_id,amount_cents,address,network) VALUES(?,?,?,?,?)').bind(requestId, user.id, body.amountCents, body.address, body.network), env.DB.prepare('INSERT INTO transactions(id,user_id,type,amount_cents,reference) VALUES(?,?,?,?,?)').bind(id(), user.id, 'WITHDRAWAL_PENDING', body.amountCents, requestId)]);
    return json({ id: requestId, status: 'PENDING' }, 201, origin);
  }

  async function approveWithdrawal(request: Request, env: WorkerEnv, origin: string, requestId: string) {
    const actor = await admin(request, env); if (!actor) return json({ error: 'Admin access required' }, 403, origin); const body = await request.json() as { secondApproval?: boolean };
    const row = await env.DB.prepare('SELECT status,approved_by,second_approved_by FROM withdrawal_requests WHERE id=?').bind(requestId).first<{ status: string; approved_by: string | null; second_approved_by: string | null }>(); if (!row) return json({ error: 'Withdrawal not found' }, 404, origin);
    if (row.status !== 'PENDING' && row.status !== 'APPROVED') return json({ error: 'Withdrawal is not approvable' }, 409, origin);
    if (!row.approved_by) await env.DB.prepare('UPDATE withdrawal_requests SET status=\'APPROVED\',approved_by=?,updated_at=CURRENT_TIMESTAMP WHERE id=?').bind(actor.id, requestId).run();
    else if (row.approved_by !== actor.id && body.secondApproval) await env.DB.prepare('UPDATE withdrawal_requests SET second_approved_by=?,updated_at=CURRENT_TIMESTAMP WHERE id=?').bind(actor.id, requestId).run();
    else return json({ error: 'Second approval by a different admin is required' }, 409, origin);
    await audit(env, actor.id, 'APPROVE_WITHDRAWAL', 'WITHDRAWAL', requestId, { secondApproval: Boolean(row.approved_by) }); return json({ ok: true }, 200, origin);
  }

  async function rejectWithdrawal(request: Request, env: WorkerEnv, origin: string, requestId: string) {
    const actor = await admin(request, env); if (!actor) return json({ error: 'Admin access required' }, 403, origin);
    const row = await env.DB.prepare('SELECT user_id,amount_cents,status FROM withdrawal_requests WHERE id=?').bind(requestId).first<{ user_id: string; amount_cents: number; status: string }>();
    if (!row || row.status === 'SENT' || row.status === 'REJECTED') return json({ error: 'Withdrawal cannot be rejected' }, 409, origin);
    await env.DB.batch([env.DB.prepare("UPDATE withdrawal_requests SET status='REJECTED',updated_at=CURRENT_TIMESTAMP WHERE id=?").bind(requestId), env.DB.prepare('UPDATE wallets SET reserved_cents = reserved_cents - ? WHERE user_id=? AND reserved_cents >= ?').bind(row.amount_cents, row.user_id, row.amount_cents), env.DB.prepare('INSERT INTO audit_logs(id,actor_id,action,entity_type,entity_id,metadata_json) VALUES(?,?,?,?,?,?)').bind(id(), actor.id, 'REJECT_WITHDRAWAL', 'WITHDRAWAL', requestId, '{}')]);
    return json({ ok: true, status: 'REJECTED' }, 200, origin);
  }

  async function treasuryReport(request: Request, env: WorkerEnv, origin: string) {
    const actor = await admin(request, env); if (!actor) return json({ error: 'Admin access required' }, 403, origin);
    const [treasury, ledger, marketMaking] = await Promise.all([
      env.DB.prepare('SELECT * FROM treasury WHERE id=1').first(),
      env.DB.prepare('SELECT type,COALESCE(SUM(amount_cents),0) AS amountCents FROM treasury_ledger GROUP BY type').all(),
      env.DB.prepare('SELECT club_id AS clubId,COALESCE(SUM(amount_cents),0) AS volumeCents,COALESCE(SUM(realized_pnl_cents),0) AS realizedPnlCents,COUNT(*) AS fills FROM market_making_ledger GROUP BY club_id').all()
    ]);
    return json({ treasury, ledger: ledger.results, marketMaking: marketMaking.results }, 200, origin);
  }

  async function custodyWebhook(request: Request, env: WorkerEnv, origin: string) {
    if (env.CUSTODY_WEBHOOK_ENABLED !== 'true') return json({ error: 'Custody webhook is disabled' }, 503, origin);
    const eventId = request.headers.get('X-Custody-Event-Id'); const signature = request.headers.get('X-Custody-Signature');
    if (!eventId || !signature || !env.CUSTODY_WEBHOOK_SECRET) return json({ error: 'Invalid custody webhook' }, 401, origin);
    const body = await request.text(); const expected = await sha256(`${env.CUSTODY_WEBHOOK_SECRET}:${body}`); if (signature !== expected) return json({ error: 'Invalid custody signature' }, 401, origin);
    const payload = JSON.parse(body) as { network?: string; txHash?: string }; const payloadHash = await sha256(body);
    const existing = await env.DB.prepare('SELECT event_id FROM custody_webhooks WHERE event_id=?').bind(eventId).first(); if (existing) return json({ ok: true, duplicate: true }, 200, origin);
    await env.DB.prepare('INSERT INTO custody_webhooks(event_id,network,tx_hash,payload_hash) VALUES(?,?,?,?)').bind(eventId, payload.network || 'unknown', payload.txHash || null, payloadHash).run();
    return json({ ok: true, accepted: true }, 202, origin);
  }

  async function app(request: Request, env: WorkerEnv) {
    const origin = allowedOrigin(request, env); if (request.method === 'OPTIONS') return json({}, 204, origin); const url = new URL(request.url);
    if (request.method === 'GET' && url.pathname === '/api/health') return json({ ok: true, service: 'football-exchange-worker' }, 200, origin);
    if (url.pathname === '/api/auth/register' && request.method === 'POST') return register(request, env, origin);
    if (url.pathname === '/api/auth/login' && request.method === 'POST') return login(request, env, origin);
    if (url.pathname === '/api/auth/logout' && request.method === 'POST') { const raw = bearer(request); if (raw) await env.DB.prepare('DELETE FROM sessions WHERE token_hash = ?').bind(await sha256(raw)).run(); return json({ ok: true }, 200, origin); }
    if (url.pathname === '/api/session' && request.method === 'GET') { const user = await currentUser(request, env); return user ? json({ user }, 200, origin) : json({ error: 'Unauthorized' }, 401, origin); }
    if (url.pathname === '/api/clubs' && request.method === 'GET') return clubs(env, origin);
    if (url.pathname === '/api/orders' && request.method === 'GET') return orders(env, origin);
    if (url.pathname === '/api/orders' && request.method === 'POST') return placeOrder(request, env, origin);
    if (url.pathname === '/api/wallet' && request.method === 'GET') return wallet(request, env, origin);
    if (url.pathname === '/api/wallet/transactions' && request.method === 'GET') return transactions(request, env, origin);
    if (url.pathname === '/api/primary-purchases' && request.method === 'POST') return primaryPurchase(request, env, origin);
    if (url.pathname.startsWith('/api/admin/clubs/') && url.pathname.endsWith('/price') && request.method === 'POST') return adminPrice(request, env, origin, url.pathname.split('/')[4]);
    if (url.pathname.startsWith('/api/admin/clubs/') && url.pathname.endsWith('/supply') && request.method === 'POST') return adminSupply(request, env, origin, url.pathname.split('/')[4]);
    if (url.pathname.startsWith('/api/admin/') && request.method === 'GET') return adminList(request, env, origin, url.pathname.split('/')[3]);
    if (url.pathname === '/api/admin/treasury/configure' && request.method === 'POST') return treasuryConfigure(request, env, origin);
    if (url.pathname === '/api/withdrawals' && request.method === 'POST') return withdrawalQueue(request, env, origin);
    if (url.pathname.startsWith('/api/admin/withdrawals/') && url.pathname.endsWith('/approve') && request.method === 'POST') return approveWithdrawal(request, env, origin, url.pathname.split('/')[3]);
    if (url.pathname.startsWith('/api/admin/withdrawals/') && url.pathname.endsWith('/reject') && request.method === 'POST') return rejectWithdrawal(request, env, origin, url.pathname.split('/')[3]);
    if (url.pathname === '/api/admin/withdrawals' && request.method === 'GET') return adminList(request, env, origin, 'withdrawals');
    if (url.pathname === '/api/admin/reports/treasury' && request.method === 'GET') return treasuryReport(request, env, origin);
    if (url.pathname === '/api/custody/webhook' && request.method === 'POST') return custodyWebhook(request, env, origin);
    if (url.pathname === '/api/treasury/status' && request.method === 'GET') { const user = await currentUser(request, env); if (user?.role !== 'ADMIN') return json({ error: 'Admin access required' }, 403, origin); const treasury = await env.DB.prepare('SELECT balance_cents,market_making_budget_cents,market_making_spent_cents,withdrawals_enabled,market_making_enabled,daily_withdrawal_limit_cents FROM treasury WHERE id=1').first(); return json({ treasury }, 200, origin); }
    return json({ error: 'Not found' }, 404, origin);
  }

export default { fetch(request: Request, env: WorkerEnv) { return app(request, env); } };
