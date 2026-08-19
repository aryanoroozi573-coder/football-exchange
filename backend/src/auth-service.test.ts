import { describe, expect, it } from 'vitest';
import { AuthService } from './auth-service';

describe('AuthService', () => {
  it('registers, logs in, and deposits without exposing the password hash', () => {
    const service = new AuthService();
    const user = service.register({ email: 'User@Example.com', password: 'correct horse battery staple' });
    expect(user.email).toBe('user@example.com');
    expect(user.role).toBe('USER');
    expect(user).not.toHaveProperty('passwordHash');
    const session = service.login('user@example.com', 'correct horse battery staple');
    expect(service.getUserByToken(session.token)?.id).toBe(user.id);
    expect(service.deposit(user.id, 25)).toBe(25);
    expect(service.withdraw(user.id, 10, 'test-withdrawal')).toBe(15);
    expect(service.transactions(user.id).map(entry => entry.type)).toEqual(['WITHDRAWAL', 'DEPOSIT']);
  });

  it('rejects invalid credentials and duplicate email', () => {
    const service = new AuthService();
    service.register({ email: 'user@example.com', password: 'correct horse battery staple' });
    expect(() => service.register({ email: 'USER@example.com', password: 'another password' })).toThrow('EMAIL_EXISTS');
    expect(() => service.login('user@example.com', 'wrong password')).toThrow('INVALID_CREDENTIALS');
    const user = service.getUserByToken(service.login('user@example.com', 'correct horse battery staple').token);
    expect(() => service.withdraw(user!.id, 1)).toThrow('INSUFFICIENT_FUNDS');
  });
});
