import express from 'express';
import cors from 'cors';
import { z } from 'zod';
import { AuthService } from './auth-service.js';
import { MarketService } from './market-service.js';
import { PaymentService, type DepositWebhook } from './payment-service.js';
import { FootballService } from './football-service.js';

const app = express();
const port = Number(process.env.PORT ?? 4000);
const authService = new AuthService();
const marketService = new MarketService();
const paymentService = new PaymentService();
const footballService = new FootballService(marketService);
const requestBuckets = new Map<string, { count: number; resetAt: number }>();

app.use(cors());
app.use(express.json({ limit: '32kb' }));

function rateLimit(limit: number, windowMs: number) {
  return (request: express.Request, response: express.Response, next: express.NextFunction) => {
    const key = `${request.ip}:${request.path}`;
    const now = Date.now();
    const bucket = requestBuckets.get(key);
    if (!bucket || bucket.resetAt <= now) requestBuckets.set(key, { count: 1, resetAt: now + windowMs });
    else if (++bucket.count > limit) return response.status(429).json({ error: 'Too many requests' });
    return next();
  };
}

const sensitiveLimit = rateLimit(20, 60_000);

const authBody = z.object({ email: z.string().email(), password: z.string().min(8), name: z.string().max(80).optional(), referralCode: z.string().regex(/^[A-Z0-9]{10}$/).optional() });
function tokenFrom(request: express.Request) { return request.header('authorization')?.replace(/^Bearer\s+/i, ''); }
function currentUser(request: express.Request, response: express.Response) { const user = tokenFrom(request) ? authService.getUserByToken(tokenFrom(request)!) : undefined; if (!user) { response.status(401).json({ error: 'Unauthorized' }); return undefined; } return user; }
function adminUser(request: express.Request, response: express.Response) { const user = currentUser(request, response); if (!user) return undefined; if (user.role !== 'ADMIN') { response.status(403).json({ error: 'Admin access required' }); return undefined; } return user; }

app.get('/api/health', (_request, response) => {
  response.json({ ok: true, service: 'nodar-market-api' });
});

app.post('/api/auth/register', sensitiveLimit, (request, response) => {
  const result = authBody.safeParse(request.body);
  if (!result.success) return response.status(400).json({ error: 'Invalid registration data', details: result.error.flatten() });
  try { return response.status(201).json({ user: authService.register(result.data) }); } catch (error) { if (error instanceof Error && error.message === 'EMAIL_EXISTS') return response.status(409).json({ error: 'Email already exists' }); if (error instanceof Error && error.message === 'INVALID_REFERRAL_CODE') return response.status(400).json({ error: 'Invalid referral code' }); return response.status(500).json({ error: 'Registration failed' }); }
});

app.post('/api/auth/login', sensitiveLimit, (request, response) => {
  const result = authBody.pick({ email: true, password: true }).safeParse(request.body);
  if (!result.success) return response.status(400).json({ error: 'Invalid login data' });
  try { return response.json(authService.login(result.data.email, result.data.password)); } catch { return response.status(401).json({ error: 'Invalid credentials' }); }
});

app.post('/api/auth/logout', (request, response) => { const token = tokenFrom(request); return token && authService.logout(token) ? response.json({ ok: true }) : response.status(401).json({ error: 'Unauthorized' }); });

app.get('/api/wallet', (request, response) => { const user = currentUser(request, response); if (!user) return; return response.json({ balance: user.balance, currency: 'USDT' }); });

app.post('/api/wallet/deposit', (request, response) => { const user = currentUser(request, response); if (!user) return; const result = z.object({ amount: z.number().positive().finite().max(1_000_000) }).safeParse(request.body); if (!result.success) return response.status(400).json({ error: 'Invalid amount' }); return response.status(201).json({ balance: authService.deposit(user.id, result.data.amount), currency: 'USDT' }); });

app.post('/api/wallet/withdraw', (request, response) => { const user = currentUser(request, response); if (!user) return; const result = z.object({ amount: z.number().positive().finite().max(1_000_000), reference: z.string().max(120).optional() }).safeParse(request.body); if (!result.success) return response.status(400).json({ error: 'Invalid amount' }); try { return response.status(201).json({ balance: authService.withdraw(user.id, result.data.amount, result.data.reference), currency: 'USDT' }); } catch (error) { if (error instanceof Error && error.message === 'INSUFFICIENT_FUNDS') return response.status(409).json({ error: 'Insufficient funds' }); return response.status(400).json({ error: 'Withdrawal failed' }); } });

app.get('/api/wallet/transactions', (request, response) => { const user = currentUser(request, response); if (!user) return; return response.json({ currency: 'USDT', transactions: authService.transactions(user.id) }); });

app.post('/api/wallet/deposit-intents', (request, response) => { const user = currentUser(request, response); if (!user) return; return response.status(201).json(paymentService.createDepositIntent(user.id)); });

app.post('/api/payments/testnet-webhook', (request, response) => {
  const signature = request.header('x-payment-signature');
  const payload = JSON.stringify(request.body);
  if (!signature || !paymentService.verify(payload, signature)) return response.status(401).json({ error: 'Invalid webhook signature' });
  const result = z.object({ intentId: z.string().min(1), txHash: z.string().min(8), amount: z.number().positive().finite(), address: z.string().min(1), network: z.literal('TESTNET') }).safeParse(request.body);
  if (!result.success) return response.status(400).json({ error: 'Invalid payment webhook' });
  const payment: DepositWebhook = result.data;
  if (paymentService.hasProcessed(payment.txHash)) return response.json({ ok: true, duplicate: true });
  const intent = paymentService.getIntent(payment.intentId);
  if (!intent || intent.userId === '' || intent.address !== payment.address || intent.network !== payment.network || intent.status !== 'PENDING') return response.status(400).json({ error: 'Invalid deposit intent' });
  authService.deposit(intent.userId, payment.amount, payment.txHash);
  paymentService.markConfirmed(intent, payment.txHash);
  return response.status(200).json({ ok: true, balance: authService.balance(intent.userId) });
});

app.get('/api/clubs', (_request, response) => response.json({ clubs: marketService.listClubs() }));

app.post('/api/primary-purchases', sensitiveLimit, (request, response) => {
  const user = currentUser(request, response); if (!user) return;
  const result = z.object({ clubId: z.string().min(1), shares: z.number().int().positive().max(100_000) }).safeParse(request.body);
  if (!result.success) return response.status(400).json({ error: 'Invalid primary purchase' });
  const club = marketService.listClubs().find(item => item.id === result.data.clubId);
  if (!club) return response.status(404).json({ error: 'Club not found' });
  if ((authService.balance(user.id) ?? 0) < result.data.shares * club.price) return response.status(409).json({ error: 'Insufficient funds' });
  try {
    const purchase = marketService.primaryPurchase(result.data.clubId, result.data.shares);
    try {
      const settlement = authService.primaryPurchase(user.id, purchase.clubId, purchase.shares, purchase.unitPrice);
      return response.status(201).json({ ...purchase, ...settlement, referralRate: 0.3 });
    } catch (error) {
      marketService.restorePrimarySupply(purchase.clubId, purchase.shares);
      if (error instanceof Error && error.message === 'INSUFFICIENT_FUNDS') return response.status(409).json({ error: 'Insufficient funds' });
      throw error;
    }
  } catch (error) {
    if (error instanceof Error && error.message === 'CLUB_FROZEN') return response.status(403).json({ error: 'Club is currently frozen due to match schedule' });
    if (error instanceof Error && error.message === 'INSUFFICIENT_PRIMARY_SUPPLY') return response.status(409).json({ error: 'Insufficient primary supply' });
    return response.status(400).json({ error: 'Primary purchase failed' });
  }
});

app.get('/api/orders', (request, response) => {
  const clubId = typeof request.query.clubId === 'string' ? request.query.clubId : undefined;
  return response.json({ orders: marketService.listOrders(clubId) });
});

app.post('/api/orders', (request, response) => {
  const user = currentUser(request, response); if (!user) return;
  const result = z.object({ clubId: z.string().min(1), side: z.enum(['BUY', 'SELL']), price: z.number().positive().finite(), shares: z.number().int().positive() }).safeParse(request.body);
  if (!result.success) return response.status(400).json({ error: 'Invalid order', details: result.error.flatten() });
  try { return response.status(201).json(marketService.placeOrder({ ...result.data, userId: user.id })); }
  catch (error) {
    if (error instanceof Error && error.message === 'CLUB_NOT_FOUND') return response.status(404).json({ error: 'Club not found' });
    if (error instanceof Error && error.message === 'CLUB_FROZEN') return response.status(403).json({ error: 'Club is currently frozen due to match schedule' });
    return response.status(400).json({ error: 'Invalid order' });
  }
});

app.get('/api/football/matches', (_request, response) => {
  return response.json({
    matches: footballService.getMatches(),
    dailyQuotaUsed: footballService.getTodayRequestCount(),
    dailyQuotaLimit: 100
  });
});

app.post('/api/football/sync', async (request, response) => {
  const force = request.body?.force === true;
  const result = await footballService.syncMatches(force);
  return response.json({
    ...result,
    matches: footballService.getMatches(),
    dailyQuotaUsed: footballService.getTodayRequestCount(),
    dailyQuotaLimit: 100
  });
});

app.post('/api/events/preview', (request, response) => {
  const user = adminUser(request, response); if (!user) return;
  const schema = z.object({
    clubId: z.string().min(1),
    type: z.string().min(1),
    impact: z.number().finite().min(-100).max(100),
    title: z.string().min(1).max(160)
  });
  const result = schema.safeParse(request.body);
  if (!result.success) {
    response.status(400).json({ error: 'Invalid football event', details: result.error.flatten() });
    return;
  }
  response.status(202).json({ accepted: true, event: result.data });
});

app.post('/api/admin/clubs/:clubId/price', sensitiveLimit, (request, response) => {
  const user = adminUser(request, response); if (!user) return;
  const result = z.object({ impact: z.number().finite().min(-100).max(100).refine(value => value !== 0) }).safeParse(request.body);
  if (!result.success) return response.status(400).json({ error: 'Invalid price impact' });
  try { return response.status(200).json({ club: marketService.setClubPrice(String(request.params.clubId), result.data.impact), adminId: user.id }); }
  catch (error) { return error instanceof Error && error.message === 'CLUB_NOT_FOUND' ? response.status(404).json({ error: 'Club not found' }) : response.status(400).json({ error: 'Price update failed' }); }
});

if (process.env.NODE_ENV !== 'test') {
  app.listen(port, () => {
    console.log(`Nodar API listening on http://localhost:${port}`);
    // Initial football sync
    footballService.syncMatches(true).catch(console.error);
    // Periodically update freeze states
    setInterval(() => footballService.updateClubFreezeStates(), 60 * 1000);
  });
}

export { app };
