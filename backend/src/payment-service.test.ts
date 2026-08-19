import { describe, expect, it } from 'vitest';
import { PaymentService } from './payment-service';

describe('PaymentService', () => {
  it('creates a testnet intent and verifies its signature', () => {
    const service = new PaymentService('secret');
    const intent = service.createDepositIntent('user-1');
    const payload = JSON.stringify({ intentId: intent.id, txHash: 'tx-12345678', amount: 25, address: intent.address, network: 'TESTNET' });
    expect(intent.network).toBe('TESTNET');
    expect(service.verify(payload, service.sign(payload))).toBe(true);
    expect(service.verify(payload, 'bad-signature')).toBe(false);
  });
});
