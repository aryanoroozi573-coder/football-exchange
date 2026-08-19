import { createHmac, randomBytes, timingSafeEqual } from 'node:crypto';

export type DepositIntent = { id: string; userId: string; address: string; network: 'TESTNET'; status: 'PENDING' | 'CONFIRMED'; createdAt: string };
export type DepositWebhook = { intentId: string; txHash: string; amount: number; address: string; network: 'TESTNET' };

export class PaymentService {
  private readonly intents = new Map<string, DepositIntent>();
  private readonly processedTransactions = new Set<string>();
  private readonly secret: string;

  constructor(secret?: string) {
    const configuredSecret = secret || process.env.PAYMENT_WEBHOOK_SECRET;
    if (!configuredSecret && process.env.NODE_ENV === 'production') throw new Error('PAYMENT_WEBHOOK_SECRET_REQUIRED');
    this.secret = configuredSecret || 'local-test-secret';
    if (process.env.PAYMENT_NETWORK && process.env.PAYMENT_NETWORK !== 'TESTNET') throw new Error('ONLY_TESTNET_SUPPORTED');
  }

  createDepositIntent(userId: string) {
    const intent: DepositIntent = { id: randomBytes(12).toString('hex'), userId, address: `TEST_USDT_${randomBytes(16).toString('hex')}`, network: 'TESTNET', status: 'PENDING', createdAt: new Date().toISOString() };
    this.intents.set(intent.id, intent);
    return intent;
  }

  sign(payload: string) { return createHmac('sha256', this.secret).update(payload).digest('hex'); }
  verify(payload: string, signature: string) { const expected = Buffer.from(this.sign(payload), 'hex'); const received = Buffer.from(signature, 'hex'); return expected.length === received.length && timingSafeEqual(expected, received); }
  getIntent(id: string) { return this.intents.get(id); }
  hasProcessed(txHash: string) { return this.processedTransactions.has(txHash); }
  markConfirmed(intent: DepositIntent, txHash: string) { intent.status = 'CONFIRMED'; this.processedTransactions.add(txHash); }
}
