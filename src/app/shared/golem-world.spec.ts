import { WorldIncursion } from '../models/shards.model';
import { currentChamber, isIncursionGolem, timeAgo, worldProgress } from './golem-world';

const START = Date.parse('2026-12-28T12:00:00Z');
const min = (n: number) => START + n * 60_000;
const inc = (cleared: number): WorldIncursion => ({
  route: 2, name: 'Medium', chamberCount: 4, chamberMinutes: 60, sentAtUtc: '2026-12-28T12:00:00Z', returnedAtUtc: null, routeCleared: null,
  chambersCleared: Array.from({ length: cleared }, (_, i) => ({ number: i + 1, oreType: 'Ruby' as const, quantity: 10 })),
});

describe('golem-world', () => {
  it('o golem anda pelo relógio e para no fim da câmara que o servidor ainda não confirmou', () => {
    expect(worldProgress(inc(0), min(30))).toBe(12.5);
    expect(worldProgress(inc(0), min(90))).toBe(25);
    expect(worldProgress(inc(1), min(90))).toBe(37.5);
  });

  it('não fica atrás das câmaras vencidas nem passa do fim', () => {
    expect(worldProgress(inc(2), min(10))).toBe(50);
    expect(worldProgress(inc(4), min(999))).toBe(100);
    expect(currentChamber(inc(4))).toBe(4);
  });

  it('ignora atividade desconhecida', () => {
    const player = { publicId: 'a', name: 'A', level: 1, isBot: false };
    expect(isIncursionGolem({ player, activity: 'Incursion', incursion: inc(0) })).toBeTrue();
    expect(isIncursionGolem({ player, activity: 'Duel' })).toBeFalse();
  });

  it('timeAgo', () => {
    expect([timeAgo(5_000), timeAgo(12 * 60_000), timeAgo(47.5 * 3_600_000)]).toEqual(['agora há pouco', 'há 12 min', 'há 47 h']);
  });
});
