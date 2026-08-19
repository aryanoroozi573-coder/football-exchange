import { describe, expect, it, beforeEach } from 'vitest';
import { FootballService } from './football-service';
import { MarketService } from './market-service';

describe('FootballService', () => {
  let marketService: MarketService;
  let footballService: FootballService;

  beforeEach(() => {
    marketService = new MarketService();
    footballService = new FootballService(marketService, 'test-api-key');
  });

  it('tracks API daily quota correctly', () => {
    expect(footballService.getTodayRequestCount()).toBe(0);
    expect(footballService.canMakeApiCall()).toBe(true);

    for (let i = 0; i < 95; i++) {
      footballService.incrementRequestCount();
    }

    expect(footballService.getTodayRequestCount()).toBe(95);
    expect(footballService.canMakeApiCall()).toBe(false);
  });

  it('freezes clubs starting match within 5 minutes', () => {
    const now = Date.now();
    const fourMinsFromNow = new Date(now + 4 * 60 * 1000).toISOString();

    footballService.setMockMatches([
      {
        id: '1',
        externalId: '1',
        homeTeam: 'Arsenal FC',
        awayTeam: 'Manchester City FC',
        utcDate: fourMinsFromNow,
        status: 'TIMED'
      }
    ]);

    const clubs = marketService.listClubs();
    const arsenal = clubs.find(c => c.id === 'ars');
    const mci = clubs.find(c => c.id === 'mci');
    const liverpool = clubs.find(c => c.id === 'liv');

    expect(arsenal?.isFrozen).toBe(true);
    expect(mci?.isFrozen).toBe(true);
    expect(liverpool?.isFrozen).toBe(false);
  });

  it('freezes live matches during IN_PLAY status', () => {
    const now = Date.now();
    const oneHourAgo = new Date(now - 60 * 60 * 1000).toISOString();

    footballService.setMockMatches([
      {
        id: '2',
        externalId: '2',
        homeTeam: 'Liverpool FC',
        awayTeam: 'Manchester United FC',
        utcDate: oneHourAgo,
        status: 'IN_PLAY'
      }
    ]);

    const clubs = marketService.listClubs();
    const liverpool = clubs.find(c => c.id === 'liv');
    const mun = clubs.find(c => c.id === 'mun');
    const arsenal = clubs.find(c => c.id === 'ars');

    expect(liverpool?.isFrozen).toBe(true);
    expect(mun?.isFrozen).toBe(true);
    expect(arsenal?.isFrozen).toBe(false);
  });

  it('prevents placing orders on frozen clubs', () => {
    marketService.setClubFrozen('ars', true, 'Match live');

    expect(() => {
      marketService.placeOrder({
        userId: 'user1',
        clubId: 'ars',
        side: 'BUY',
        price: 130,
        shares: 5
      });
    }).toThrow('CLUB_FROZEN');
  });
});
