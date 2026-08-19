import type { MarketOrder, Trade } from './market-engine.js';
import type { Club, OrderInput } from './market-service.js';

export type OrderResult = { order: MarketOrder; trades: Trade[] };

export interface MarketRepository {
  listClubs(): Club[];
  setClubFrozen(clubId: string, isFrozen: boolean, frozenReason?: string): void;
  listOrders(clubId?: string): MarketOrder[];
  placeOrder(input: OrderInput): OrderResult;
}

