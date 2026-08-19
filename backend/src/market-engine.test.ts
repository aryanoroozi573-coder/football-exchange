import { describe, expect, it } from 'vitest';
import { matchOrder, type MarketOrder } from './market-engine';

const sellOrder: MarketOrder = {
  id: 'sell-1', userId: 'seller', clubId: 'arsenal', side: 'SELL', price: 120, remaining: 3, createdAt: 1
};

 describe('matchOrder', () => {
  it('matches a compatible buy order at the resting sell price', () => {
    const result = matchOrder({ id: 'buy-1', userId: 'buyer', clubId: 'arsenal', side: 'BUY', price: 125, remaining: 2, createdAt: 2 }, [sellOrder]);
    expect(result.trades).toEqual([{ buyOrderId: 'buy-1', sellOrderId: 'sell-1', buyerId: 'buyer', sellerId: 'seller', clubId: 'arsenal', price: 120, shares: 2 }]);
    expect(result.remaining.remaining).toBe(0);
    expect(result.book[0].remaining).toBe(1);
  });

  it('leaves incompatible orders untouched', () => {
    const result = matchOrder({ id: 'buy-2', userId: 'buyer', clubId: 'arsenal', side: 'BUY', price: 115, remaining: 2, createdAt: 2 }, [sellOrder]);
    expect(result.trades).toHaveLength(0);
    expect(result.remaining.remaining).toBe(2);
    expect(result.book[0].remaining).toBe(3);
  });

  it('does not match a user against their own order', () => {
    const result = matchOrder({ id: 'buy-3', userId: 'seller', clubId: 'arsenal', side: 'BUY', price: 125, remaining: 2, createdAt: 2 }, [sellOrder]);
    expect(result.trades).toHaveLength(0);
  });
});
