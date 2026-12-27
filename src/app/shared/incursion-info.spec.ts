import { Incursion, IncursionChamber } from '../models/shards.model';
import { clearedRewards, isChamberCleared, isMissingCard, loadStatus, routeLabel } from './incursion-info';

const NOW = Date.parse('2026-12-27T12:00:00Z');
const chamber = (over: Partial<IncursionChamber>): IncursionChamber =>
  ({ number: 1, oreType: 'Ruby', element: 'Root', defense: 15, reward: 40, cleared: false, endsAtUtc: null, ...over });

describe('incursion-info', () => {
  it('a câmara vence quando o relógio passa do fim dela, sem esperar o state', () => {
    expect(isChamberCleared(chamber({ endsAtUtc: '2026-12-27T11:59:59Z' }), NOW)).toBeTrue();
    expect(isChamberCleared(chamber({ endsAtUtc: '2026-12-27T12:00:01Z' }), NOW)).toBeFalse();
    expect(isChamberCleared(chamber({}), NOW)).withContext('o golem não vence esta').toBeFalse();
  });

  it('soma por minério só os prêmios das câmaras vencidas', () => {
    const chambers = [
      chamber({ cleared: true }), chamber({ number: 2, cleared: true, reward: 10 }),
      chamber({ number: 3, oreType: 'Jasper', cleared: true }), chamber({ number: 4, oreType: 'Amethyst' }),
    ];
    expect(clearedRewards({ chambers } as Incursion, NOW)).toEqual([{ oreType: 'Ruby', quantity: 50 }, { oreType: 'Jasper', quantity: 40 }]);
  });

  describe('carga', () => {
    const rubies = (quantity: number) => [{ oreType: 'Ruby' as const, stage: 'Polished' as const, quantity }];
    const spent = { fuel: 70, counterFuel: 20 };
    const route = (over: Partial<Incursion>): Incursion => ({
      status: 'Running', load: { quartz: 500, gems: rubies(18) },
      chambers: [
        chamber({ ...spent, gemsUsed: rubies(5), endsAtUtc: '2026-12-27T11:00:00Z' }),
        chamber({ ...spent, number: 2, gemsUsed: rubies(6), endsAtUtc: '2026-12-27T13:00:00Z' }),
        chamber({ ...spent, number: 3, gemsUsed: rubies(7), endsAtUtc: '2026-12-27T15:00:00Z' }),
      ],
      ...over,
    } as Incursion);

    it('em andamento: conta as câmaras vencidas e o custo fixo da atual', () => {
      const l = loadStatus(route({}), NOW)!;
      expect([l.quartz, l.quartzSpent, l.gemsSpent, l.gems[0].spent]).toEqual([500, 160, 5, 5]);
      expect(loadStatus(route({}), Date.parse('2026-12-27T13:00:01Z'))!.quartzSpent).withContext('anda com o relógio').toBe(250);
    });

    it('chamado de volta: a câmara perdida custa só o fixo', () => {
      const chambers = [chamber({ ...spent, cleared: true, gemsUsed: rubies(5) }), chamber({ number: 2, fuel: 70, counterFuel: 0, gemsUsed: [] }), chamber({ number: 3, fuel: 0 })];
      const l = loadStatus(route({ status: 'Finished', chambers }), NOW)!;
      expect([l.quartzSpent, l.gemsSpent]).toEqual([160, 5]);
    });

    it('servidor antigo, sem a carga: nada a mostrar', () => {
      expect(loadStatus(route({ load: undefined }), NOW)).toBeNull();
    });
  });

  it('nome da rota: traduz a dificuldade e aguenta uma sem nome', () => {
    expect(routeLabel({ route: 1, name: 'Light' })).toBe('Rota 1 · Leve');
    expect(routeLabel({ route: 4, name: '' })).toBe('Rota 4');
  });

  it('servidor sem coleção não marca carta que falta', () => {
    expect(isMissingCard(null, 'Ruby')).toBeFalse();
  });
});
