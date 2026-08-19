import request from 'supertest';
import { describe, expect, it } from 'vitest';
import { app } from './server';
import { PaymentService } from './payment-service';

describe('Nodar API', () => {
  it('registers, logs in, reads the wallet, and deposits USDT', async () => {
    const email = `user-${Date.now()}@example.com`;
    const register = await request(app).post('/api/auth/register').send({ email, password: 'correct horse battery staple' });
    expect(register.status).toBe(201);

    const login = await request(app).post('/api/auth/login').send({ email, password: 'correct horse battery staple' });
    expect(login.status).toBe(200);
    const token = login.body.token;

    const wallet = await request(app).get('/api/wallet').set('Authorization', `Bearer ${token}`);
    expect(wallet.body.balance).toBe(0);

    const deposit = await request(app).post('/api/wallet/deposit').set('Authorization', `Bearer ${token}`).send({ amount: 100 });
    expect(deposit.status).toBe(201);
    expect(deposit.body.balance).toBe(100);

    const withdrawal = await request(app).post('/api/wallet/withdraw').set('Authorization', `Bearer ${token}`).send({ amount: 25, reference: 'test' });
    expect(withdrawal.status).toBe(201);
    expect(withdrawal.body.balance).toBe(75);

    const transactions = await request(app).get('/api/wallet/transactions').set('Authorization', `Bearer ${token}`);
    expect(transactions.body.transactions.map((entry: { type: string }) => entry.type)).toEqual(['WITHDRAWAL', 'DEPOSIT']);
  });

  it('requires authorization for order creation', async () => {
    const response = await request(app).post('/api/orders').send({ clubId: 'ars', side: 'BUY', price: 120, shares: 1 });
    expect(response.status).toBe(401);
  });

  it('assigns 30% of a primary purchase to the immutable referrer', async () => {
    const referrerEmail = `referrer-${Date.now()}@example.com`;
    const buyerEmail = `buyer-${Date.now()}@example.com`;
    const referrer = await request(app).post('/api/auth/register').send({ email: referrerEmail, password: 'correct horse battery staple' });
    const buyer = await request(app).post('/api/auth/register').send({ email: buyerEmail, password: 'correct horse battery staple', referralCode: referrer.body.user.referralCode });
    const referrerSession = await request(app).post('/api/auth/login').send({ email: referrerEmail, password: 'correct horse battery staple' });
    const buyerSession = await request(app).post('/api/auth/login').send({ email: buyerEmail, password: 'correct horse battery staple' });
    await request(app).post('/api/wallet/deposit').set('Authorization', `Bearer ${buyerSession.body.token}`).send({ amount: 200 });
    const purchase = await request(app).post('/api/primary-purchases').set('Authorization', `Bearer ${buyerSession.body.token}`).send({ clubId: 'ars', shares: 1 });
    expect(purchase.status).toBe(201);
    expect(purchase.body.commission).toBeCloseTo(38.52, 8);
    const referrerTransactions = await request(app).get('/api/wallet/transactions').set('Authorization', `Bearer ${referrerSession.body.token}`);
    expect(referrerTransactions.body.transactions[0]).toMatchObject({ type: 'REFERRAL_COMMISSION', amount: 38.52 });
  });

  it('protects admin price changes with the server-side role', async () => {
    const userEmail = `regular-${Date.now()}@example.com`;
    const user = await request(app).post('/api/auth/register').send({ email: userEmail, password: 'correct horse battery staple' });
    const userSession = await request(app).post('/api/auth/login').send({ email: userEmail, password: 'correct horse battery staple' });
    expect(await request(app).post('/api/admin/clubs/ars/price').set('Authorization', `Bearer ${userSession.body.token}`).send({ impact: 2 })).toHaveProperty('status', 403);
    process.env.ADMIN_EMAIL = `admin-${Date.now()}@example.com`;
    await request(app).post('/api/auth/register').send({ email: process.env.ADMIN_EMAIL, password: 'correct horse battery staple' });
    const adminSession = await request(app).post('/api/auth/login').send({ email: process.env.ADMIN_EMAIL, password: 'correct horse battery staple' });
    const response = await request(app).post('/api/admin/clubs/ars/price').set('Authorization', `Bearer ${adminSession.body.token}`).send({ impact: 2 });
    expect(response.status).toBe(200);
    expect(response.body.club.impact).toBe(2);
  });

  it('allows an admin account to use the demo withdrawal endpoint', async () => {
    process.env.ADMIN_EMAIL = `withdraw-admin-${Date.now()}@example.com`;
    await request(app).post('/api/auth/register').send({ email: process.env.ADMIN_EMAIL, password: 'correct horse battery staple' });
    const session = await request(app).post('/api/auth/login').send({ email: process.env.ADMIN_EMAIL, password: 'correct horse battery staple' });
    const token = session.body.token;
    await request(app).post('/api/wallet/deposit').set('Authorization', `Bearer ${token}`).send({ amount: 50 });
    const withdrawal = await request(app).post('/api/wallet/withdraw').set('Authorization', `Bearer ${token}`).send({ amount: 20, reference: 'admin-demo-withdrawal' });
    expect(withdrawal.status).toBe(201);
    expect(withdrawal.body.balance).toBe(30);
  });

  it('credits a signed testnet deposit webhook once', async () => {
    const email = `payment-${Date.now()}@example.com`;
    const login = await request(app).post('/api/auth/login').send({ email, password: 'correct horse battery staple' });
    const register = login.status === 200 ? login : await request(app).post('/api/auth/register').send({ email, password: 'correct horse battery staple' });
    const session = login.status === 200 ? login : await request(app).post('/api/auth/login').send({ email, password: 'correct horse battery staple' });
    const intentResponse = await request(app).post('/api/wallet/deposit-intents').set('Authorization', `Bearer ${session.body.token}`);
    expect(intentResponse.status).toBe(201);
    const intent = intentResponse.body;
    const payment = { intentId: intent.id, txHash: `tx-${Date.now()}-1234`, amount: 42, address: intent.address, network: 'TESTNET' as const };
    const paymentService = new PaymentService();
    const signature = paymentService.sign(JSON.stringify(payment));
    const webhook = await request(app).post('/api/payments/testnet-webhook').set('x-payment-signature', signature).send(payment);
    expect(webhook.status).toBe(200);
    expect(webhook.body.balance).toBe(42);
    const duplicate = await request(app).post('/api/payments/testnet-webhook').set('x-payment-signature', signature).send(payment);
    expect(duplicate.body.duplicate).toBe(true);
  });
});
