import { randomBytes, scryptSync, timingSafeEqual } from 'node:crypto';

type UserRecord = { id: string; email: string; name?: string; passwordHash: string; balance: number; role: 'USER' | 'ADMIN'; referralCode: string; referredBy?: string };
export type LedgerEntry = { id: string; userId: string; type: 'DEPOSIT' | 'WITHDRAWAL' | 'PRIMARY_BUY' | 'REFERRAL_COMMISSION' | 'FEE'; amount: number; balanceAfter: number; reference?: string; createdAt: string };

export class AuthService {
  private readonly users = new Map<string, UserRecord>();
  private readonly tokens = new Map<string, string>();
  private readonly ledger: LedgerEntry[] = [];

  register(data: { email: string; password: string; name?: string; referralCode?: string }) {
    const email = data.email.trim().toLowerCase();
    if (this.users.has(email)) throw new Error('EMAIL_EXISTS');
    const referredBy = data.referralCode ? [...this.users.values()].find(item => item.referralCode === data.referralCode)?.id : undefined;
    if (data.referralCode && !referredBy) throw new Error('INVALID_REFERRAL_CODE');
    const user: UserRecord = { id: randomBytes(12).toString('hex'), email, name: data.name?.trim(), passwordHash: this.hash(data.password), balance: 0, role: email === process.env.ADMIN_EMAIL?.trim().toLowerCase() ? 'ADMIN' : 'USER', referralCode: this.newReferralCode(), referredBy };
    this.users.set(email, user);
    return this.publicUser(user);
  }

  login(email: string, password: string) {
    const user = this.users.get(email.trim().toLowerCase());
    if (!user || !this.verify(password, user.passwordHash)) throw new Error('INVALID_CREDENTIALS');
    const token = randomBytes(32).toString('hex');
    this.tokens.set(token, user.id);
    return { user: this.publicUser(user), token };
  }

  getUserByToken(token: string) {
    const userId = this.tokens.get(token);
    if (!userId) return undefined;
    return [...this.users.values()].find(user => user.id === userId);
  }

  logout(token: string) { return this.tokens.delete(token); }

  deposit(userId: string, amount: number, reference?: string) {
    const user = [...this.users.values()].find(item => item.id === userId);
    if (!user) throw new Error('USER_NOT_FOUND');
    user.balance += amount;
    this.record(user.id, 'DEPOSIT', amount, user.balance, reference);
    return user.balance;
  }

  withdraw(userId: string, amount: number, reference?: string) {
    const user = [...this.users.values()].find(item => item.id === userId);
    if (!user) throw new Error('USER_NOT_FOUND');
    if (user.balance < amount) throw new Error('INSUFFICIENT_FUNDS');
    user.balance -= amount;
    this.record(user.id, 'WITHDRAWAL', amount, user.balance, reference);
    return user.balance;
  }

  transactions(userId: string) { return this.ledger.filter(entry => entry.userId === userId).reverse(); }
  balance(userId: string) { return [...this.users.values()].find(item => item.id === userId)?.balance; }

  primaryPurchase(userId: string, clubId: string, shares: number, unitPrice: number) {
    const buyer = this.findUser(userId);
    const total = shares * unitPrice;
    if (buyer.balance < total) throw new Error('INSUFFICIENT_FUNDS');
    const referrer = buyer.referredBy ? [...this.users.values()].find(item => item.id === buyer.referredBy) : undefined;
    if (referrer?.id === buyer.id) throw new Error('SELF_REFERRAL');
    const commission = referrer ? Number((total * 0.3).toFixed(8)) : 0;
    buyer.balance -= total;
    this.record(buyer.id, 'PRIMARY_BUY', total, buyer.balance, `primary:${clubId}:${shares}`);
    if (referrer && commission > 0) {
      referrer.balance += commission;
      this.record(referrer.id, 'REFERRAL_COMMISSION', commission, referrer.balance, `referral:${buyer.id}`);
    }
    return { total, commission, buyerBalance: buyer.balance, referrerId: referrer?.id };
  }

  private findUser(userId: string) { const user = [...this.users.values()].find(item => item.id === userId); if (!user) throw new Error('USER_NOT_FOUND'); return user; }
  private newReferralCode() { let code = ''; do code = randomBytes(5).toString('hex').toUpperCase(); while ([...this.users.values()].some(user => user.referralCode === code)); return code; }
  private hash(password: string) { const salt = randomBytes(16).toString('hex'); return `${salt}:${scryptSync(password, salt, 64).toString('hex')}`; }
  private verify(password: string, stored: string) { const [salt, hash] = stored.split(':'); if (!salt || !hash) return false; const actual = scryptSync(password, salt, 64); return timingSafeEqual(actual, Buffer.from(hash, 'hex')); }
  private record(userId: string, type: LedgerEntry['type'], amount: number, balanceAfter: number, reference?: string) { this.ledger.push({ id: randomBytes(12).toString('hex'), userId, type, amount, balanceAfter, reference, createdAt: new Date().toISOString() }); }
  private publicUser(user: UserRecord) { return { id: user.id, email: user.email, name: user.name, balance: user.balance, role: user.role, referralCode: user.referralCode }; }
}
