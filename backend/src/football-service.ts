import { MarketService } from './market-service.js';

export interface MatchInfo {
  id: string;
  externalId: string;
  homeTeam: string;
  awayTeam: string;
  utcDate: string;
  status: string; // 'TIMED' | 'IN_PLAY' | 'PAUSED' | 'FINISHED' | 'POSTPONED'
  scoreHome?: number;
  scoreAway?: number;
}

export class FootballService {
  private apiKey: string;
  private apiUrl: string;
  private dailyRequestCount: Map<string, number> = new Map();
  private lastSyncTimestamp: number = 0;
  private readonly syncIntervalMs = 15 * 60 * 1000; // 15 minutes
  private matchesCache: MatchInfo[] = [];

  constructor(private marketService: MarketService, apiKey?: string, apiUrl?: string) {
    this.apiKey = apiKey || process.env.FOOTBALL_API_KEY || '';
    this.apiUrl = apiUrl || process.env.FOOTBALL_API_URL || 'https://api.football-data.org/v4';
  }

  getTodayKey(): string {
    return new Date().toISOString().split('T')[0];
  }

  getTodayRequestCount(): number {
    return this.dailyRequestCount.get(this.getTodayKey()) || 0;
  }

  canMakeApiCall(): boolean {
    const today = this.getTodayKey();
    const current = this.dailyRequestCount.get(today) || 0;
    return current < 95; // 100 max per day limit with safety buffer
  }

  incrementRequestCount(): void {
    const today = this.getTodayKey();
    const current = this.dailyRequestCount.get(today) || 0;
    this.dailyRequestCount.set(today, current + 1);
  }

  getMatches(): MatchInfo[] {
    return [...this.matchesCache];
  }

  async syncMatches(force: boolean = false): Promise<{ synced: boolean; count: number; message: string }> {
    const now = Date.now();
    if (!force && now - this.lastSyncTimestamp < this.syncIntervalMs && this.matchesCache.length > 0) {
      return { synced: false, count: this.matchesCache.length, message: 'Using cached matches (last sync was less than 15 minutes ago)' };
    }

    if (!this.canMakeApiCall()) {
      this.updateClubFreezeStates();
      return { synced: false, count: this.matchesCache.length, message: 'Daily API quota reached (using cached matches)' };
    }

    if (!this.apiKey) {
      this.updateClubFreezeStates();
      return { synced: false, count: this.matchesCache.length, message: 'Football API key is not configured (using cached matches)' };
    }

    try {
      this.incrementRequestCount();
      this.lastSyncTimestamp = now;

      const response = await fetch(`${this.apiUrl}/competitions/PL/matches?status=SCHEDULED,LIVE,IN_PLAY,PAUSED,FINISHED`, {
        headers: {
          'X-Auth-Token': this.apiKey
        }
      });

      if (!response.ok) {
        this.updateClubFreezeStates();
        return { synced: false, count: this.matchesCache.length, message: `Football API request failed: ${response.statusText}` };
      }

      const data = (await response.json()) as { matches?: Array<any> };
      if (data.matches && Array.isArray(data.matches)) {
        this.matchesCache = data.matches.map(m => ({
          id: String(m.id),
          externalId: String(m.id),
          homeTeam: m.homeTeam?.name || m.homeTeam?.shortName || '',
          awayTeam: m.awayTeam?.name || m.awayTeam?.shortName || '',
          utcDate: m.utcDate,
          status: m.status,
          scoreHome: m.score?.fullTime?.home ?? m.score?.halfTime?.home,
          scoreAway: m.score?.fullTime?.away ?? m.score?.halfTime?.away
        }));
      }

      this.updateClubFreezeStates();
      return { synced: true, count: this.matchesCache.length, message: 'Matches synced successfully' };
    } catch (error) {
      this.updateClubFreezeStates();
      return { synced: false, count: this.matchesCache.length, message: `Football API connection failed: ${error instanceof Error ? error.message : String(error)}` };
    }
  }

  /**
   * Check match schedules and freeze clubs if match starts within 5 minutes or is currently live
   */
  updateClubFreezeStates(): void {
    const now = Date.now();
    const fiveMinutesMs = 5 * 60 * 1000;
    const clubsToFreeze = new Set<string>();

    for (const match of this.matchesCache) {
      const matchTime = new Date(match.utcDate).getTime();
      const timeUntilStart = matchTime - now;

      const isAboutToStart = timeUntilStart <= fiveMinutesMs && timeUntilStart > -120 * 60 * 1000; // within 5 mins or ongoing
      const isLive = ['IN_PLAY', 'PAUSED', 'LIVE', 'HALFTIME'].includes(match.status);

      if (isAboutToStart || isLive) {
        // Freeze both teams
        this.matchTeamToClubIds(match.homeTeam, match.awayTeam, clubsToFreeze);
      }
    }

    const allClubs = this.marketService.listClubs();
    for (const club of allClubs) {
      const shouldFreeze = clubsToFreeze.has(club.id);
      this.marketService.setClubFrozen(club.id, shouldFreeze, shouldFreeze ? 'Match is live or starts within five minutes' : undefined);
    }
  }

  private matchTeamToClubIds(homeTeamName: string, awayTeamName: string, frozenSet: Set<string>): void {
    const clubs = this.marketService.listClubs();

    for (const club of clubs) {
      const name = club.name.toLowerCase();
      const code = club.code.toLowerCase();
      const home = homeTeamName.toLowerCase();
      const away = awayTeamName.toLowerCase();

      if (home.includes(name) || home.includes(code) || (code === 'ars' && home.includes('arsenal')) || (code === 'mci' && (home.includes('city') || home.includes('manchester city'))) || (code === 'liv' && home.includes('liverpool')) || (code === 'mun' && home.includes('united'))) {
        frozenSet.add(club.id);
      }

      if (away.includes(name) || away.includes(code) || (code === 'ars' && away.includes('arsenal')) || (code === 'mci' && (away.includes('city') || away.includes('manchester city'))) || (code === 'liv' && away.includes('liverpool')) || (code === 'mun' && away.includes('united'))) {
        frozenSet.add(club.id);
      }
    }
  }

  setMockMatches(matches: MatchInfo[]): void {
    this.matchesCache = matches;
    this.updateClubFreezeStates();
  }
}
