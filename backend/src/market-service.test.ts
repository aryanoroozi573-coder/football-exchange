import { describe, expect, it } from 'vitest';
import { MarketService } from './market-service';

describe('MarketService', () => {
  it('lists seeded English Premier League clubs', () => {
    const service = new MarketService();
    expect(service.listClubs().map(club => club.code)).toEqual(['ARS', 'MCI', 'LIV', 'MUN']);
  });

  it('keeps an unmatched order in the order book', () => {
    const service = new MarketService();
    const result = service.placeOrder({ userId: 'seller', clubId: 'ars', side: 'SELL', price: 120, shares: 4 });
    expect(result.trades).toHaveLength(0);
    expect(service.listOrders('ars')[0].remaining).toBe(4);
  });

  it('matches compatible orders and leaves the remainder', () => {
    const service = new MarketService();
    service.placeOrder({ userId: 'seller', clubId: 'ars', side: 'SELL', price: 120, shares: 4 });
    const result = service.placeOrder({ userId: 'buyer', clubId: 'ars', side: 'BUY', price: 125, shares: 2 });
    expect(result.trades[0].shares).toBe(2);
    expect(service.listOrders('ars')[0].remaining).toBe(2);
  });
});
