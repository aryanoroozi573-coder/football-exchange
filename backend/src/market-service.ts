import { randomBytes } from 'node:crypto';
import { matchOrder, type MarketOrder } from './market-engine.js';
import type { MarketRepository, OrderResult } from './market-repository.js';

export type Club = { id: string; code: string; name: string; price: number; sharesIssued: number; isFrozen?: boolean; frozenReason?: string };
export type OrderInput = { userId: string; clubId: string; side: 'BUY' | 'SELL'; price: number; shares: number };

const seedClubs: Club[] = [
  { id: 'ars', code: 'ARS', name: 'Arsenal', price: 128.4, sharesIssued: 1000000, isFrozen: false },
  { id: 'mci', code: 'MCI', name: 'Manchester City', price: 184.2, sharesIssued: 1000000, isFrozen: false },
  { id: 'liv', code: 'LIV', name: 'Liverpool', price: 156.8, sharesIssued: 1000000, isFrozen: false },
  { id: 'mun', code: 'MUN', name: 'Manchester United', price: 94.6, sharesIssued: 1000000, isFrozen: false }
];

export class MarketService implements MarketRepository {
  private readonly clubs = new Map(seedClubs.map(club => [club.id, { ...club }]));
  private readonly orders: MarketOrder[] = [];

  primaryPurchase(clubId: string, shares: number) {
    const club = this.clubs.get(clubId);
    if (!club) throw new Error('CLUB_NOT_FOUND');
    if (club.isFrozen) throw new Error('CLUB_FROZEN');
    if (!Number.isInteger(shares) || shares < 1 || shares > club.sharesIssued) throw new Error('INSUFFICIENT_PRIMARY_SUPPLY');
    const unitPrice = club.price;
    club.sharesIssued -= shares;
    return { clubId, shares, unitPrice };
  }

  setClubPrice(clubId: string, impact: number) {
    const club = this.clubs.get(clubId);
    if (!club) throw new Error('CLUB_NOT_FOUND');
    if (!Number.isFinite(impact) || impact < -100 || impact > 100 || impact === 0) throw new Error('INVALID_IMPACT');
    club.price = Math.max(1, club.price * (1 + impact / 100));
    return { ...club, impact };
  }

  restorePrimarySupply(clubId: string, shares: number) {
    const club = this.clubs.get(clubId);
    if (club) club.sharesIssued += shares;
  }

  listClubs() { return [...this.clubs.values()]; }

  setClubFrozen(clubId: string, isFrozen: boolean, frozenReason?: string): void {
    const club = this.clubs.get(clubId);
    if (club) {
      club.isFrozen = isFrozen;
      club.frozenReason = isFrozen ? frozenReason : undefined;
    }
  }

  placeOrder(input: OrderInput): OrderResult {
    const club = this.clubs.get(input.clubId);
    if (!club) throw new Error('CLUB_NOT_FOUND');
    if (club.isFrozen) throw new Error('CLUB_FROZEN');
    if (!Number.isInteger(input.shares) || input.shares < 1 || !Number.isFinite(input.price) || input.price <= 0) throw new Error('INVALID_ORDER');
    const incoming: MarketOrder = { id: randomBytes(12).toString('hex'), userId: input.userId, clubId: input.clubId, side: input.side, price: input.price, remaining: input.shares, createdAt: Date.now() };
    const result = matchOrder(incoming, this.orders);
    this.orders.splice(0, this.orders.length, ...result.book);
    if (result.remaining.remaining > 0) this.orders.push(result.remaining);
    return { order: result.remaining, trades: result.trades };
  }

  listOrders(clubId?: string) { return this.orders.filter(order => !clubId || order.clubId === clubId).map(order => ({ ...order })); }
}

