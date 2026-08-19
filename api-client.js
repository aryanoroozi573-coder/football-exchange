const NODAR_API_BASE = (window.NODAR_API_BASE || '').replace(/\/$/, '') + '/api';

async function nodarApi(path, options = {}) {
  const response = await fetch(`${NODAR_API_BASE}${path}`, { headers: { 'Content-Type': 'application/json', ...(options.headers || {}) }, ...options });
  if (!response.ok) throw new Error(`API_${response.status}`);
  return response.json();
}

async function hydrateMarketFromApi(currentState) {
  const [clubsResponse, ordersResponse] = await Promise.all([nodarApi('/clubs'), nodarApi('/orders')]);
  const existingById = new Map(currentState.clubs.map(club => [club.id, club]));
  currentState.clubs = clubsResponse.clubs.map(club => ({
    ...(existingById.get(club.id) || { change: 0, color: 'blue', shares: 0 }),
    id: club.id,
    name: club.name,
    code: club.code,
    price: Number(club.price),
    sharesIssued: club.sharesIssued,
    isFrozen: Boolean(club.isFrozen),
    frozenReason: club.frozenReason || ''
  }));
  currentState.orders = ordersResponse.orders.map(order => ({
    id: order.id,
    clubId: order.clubId,
    seller: order.userId,
    price: Number(order.price),
    shares: order.remaining
  }));
  return currentState;
}

async function walletApi(token) { return nodarApi('/wallet', { headers: { Authorization: `Bearer ${token}` } }); }
async function depositApi(token, amount) { return nodarApi('/wallet/deposit', { method: 'POST', headers: { Authorization: `Bearer ${token}` }, body: JSON.stringify({ amount }) }); }
async function withdrawApi(token, amount, reference) { return nodarApi('/wallet/withdraw', { method: 'POST', headers: { Authorization: `Bearer ${token}` }, body: JSON.stringify({ amount, reference }) }); }
async function transactionsApi(token) { return nodarApi('/wallet/transactions', { headers: { Authorization: `Bearer ${token}` } }); }
async function primaryPurchaseApi(token, clubId, shares) { return nodarApi('/primary-purchases', { method: 'POST', headers: { Authorization: `Bearer ${token}` }, body: JSON.stringify({ clubId, shares }) }); }
async function adminPriceApi(token, clubId, impact) { return nodarApi(`/admin/clubs/${encodeURIComponent(clubId)}/price`, { method: 'POST', headers: { Authorization: `Bearer ${token}` }, body: JSON.stringify({ impact }) }); }
async function registerApi(email, password, name, referralCode) { return nodarApi('/auth/register', { method: 'POST', body: JSON.stringify({ email, password, name, referralCode }) }); }
async function loginApi(email, password) { return nodarApi('/auth/login', { method: 'POST', body: JSON.stringify({ email, password }) }); }
async function sessionApi(token) { return nodarApi('/session', { headers: { Authorization: `Bearer ${token}` } }); }
async function logoutApi(token) { return nodarApi('/auth/logout', { method: 'POST', headers: { Authorization: `Bearer ${token}` } }); }
