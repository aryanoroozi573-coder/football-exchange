export type OrderSide = 'BUY' | 'SELL';

export type MarketOrder = {
  id: string;
  userId: string;
  clubId: string;
  side: OrderSide;
  price: number;
  remaining: number;
  createdAt: number;
};

export type Trade = {
  buyOrderId: string;
  sellOrderId: string;
  buyerId: string;
  sellerId: string;
  clubId: string;
  price: number;
  shares: number;
};

export function matchOrder(incoming: MarketOrder, book: MarketOrder[]): { trades: Trade[]; remaining: MarketOrder; book: MarketOrder[] } {
  const candidates = book
    .filter(order => order.clubId === incoming.clubId && order.side !== incoming.side && order.remaining > 0 && order.userId !== incoming.userId)
    .filter(order => incoming.side === 'BUY' ? incoming.price >= order.price : incoming.price <= order.price)
    .sort((left, right) => incoming.side === 'BUY' ? left.price - right.price || left.createdAt - right.createdAt : right.price - left.price || left.createdAt - right.createdAt);

  let remaining = { ...incoming };
  const trades: Trade[] = [];
  const updatedBook = book.map(order => ({ ...order }));

  for (const candidate of candidates) {
    if (remaining.remaining <= 0) break;
    const available = updatedBook.find(order => order.id === candidate.id);
    if (!available || available.remaining <= 0) continue;
    const shares = Math.min(remaining.remaining, available.remaining);
    const buyOrder = incoming.side === 'BUY' ? remaining : available;
    const sellOrder = incoming.side === 'SELL' ? remaining : available;
    trades.push({ buyOrderId: buyOrder.id, sellOrderId: sellOrder.id, buyerId: buyOrder.userId, sellerId: sellOrder.userId, clubId: incoming.clubId, price: available.price, shares });
    remaining.remaining -= shares;
    available.remaining -= shares;
  }

  return { trades, remaining, book: updatedBook.filter(order => order.remaining > 0) };
}
