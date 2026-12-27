import { CollectionEntry, GemStack, Incursion, IncursionChamber, IncursionEndReason, OreAmount, OreType } from '../models/shards.model';
import { tierLabel } from './deposit-info';
import { oreLabel, stageLabel } from './ore-info';

/** Só apresentação: as regras e os números vêm de `state.incursions` e da prévia. */
export const routeLabel = (i: Pick<Incursion, 'route' | 'name'>): string =>
  i.name ? `Rota ${i.route} · ${tierLabel({ tier: i.name, rarity: i.route })}` : `Rota ${i.route}`;

const END_REASON: Record<IncursionEndReason, string> = {
  Cleared: 'Venceu todas as câmaras.',
  OutOfFuel: 'Faltou quartzo para seguir.',
  OutOfAttack: 'Faltaram gemas de ataque para seguir.',
  Recalled: 'Chamado de volta.',
};
export const endReasonLabel = (r: IncursionEndReason): string => END_REASON[r] ?? r;

/** Câmara já vencida no instante `nowMs`: o relógio passa entre um `state` e outro. */
export const isChamberCleared = (c: IncursionChamber, nowMs: number): boolean => c.cleared || (!!c.endsAtUtc && nowMs >= Date.parse(c.endsAtUtc));

/** Prêmios das câmaras vencidas, somados por minério. */
export function clearedRewards(i: Incursion, nowMs: number): OreAmount[] {
  const total = new Map<OreType, number>();
  for (const c of i.chambers) if (isChamberCleared(c, nowMs)) total.set(c.oreType, (total.get(c.oreType) ?? 0) + c.reward);
  return [...total].map(([oreType, quantity]) => ({ oreType, quantity }));
}

export interface LoadStatus { quartz: number; quartzSpent: number; gemsSpent: number; gems: (GemStack & { spent: number })[]; }

/** A carga levada e o gasto no instante `nowMs`: o custo fixo sai ao entrar na câmara; o contra-ataque e as gemas, ao vencê-la. */
export function loadStatus(i: Incursion, nowMs: number): LoadStatus | null {
  if (!i.load) return null;
  const running = i.status === 'Running';
  const current = running ? i.chambers.find((c) => !isChamberCleared(c, nowMs)) : undefined;
  const cleared = i.chambers.filter((c) => isChamberCleared(c, nowMs));
  // Fora do andamento, o servidor só deixa custo nas câmaras em que o golem entrou (inclusive a perdida ao chamá-lo de volta).
  const entered = running ? [...cleared, ...(current ? [current] : [])] : i.chambers;
  const used = cleared.flatMap((c) => c.gemsUsed ?? []);
  const gems = i.load.gems.map((g) => ({ ...g, spent: sum(used.filter((u) => u.oreType === g.oreType && u.stage === g.stage).map((u) => u.quantity)) }));
  return {
    quartz: i.load.quartz, gems, gemsSpent: sum(gems.map((g) => g.spent)),
    quartzSpent: sum(entered.map((c) => c.fuel ?? 0)) + sum(cleared.map((c) => c.counterFuel ?? 0)),
  };
}
const sum = (list: number[]): number => list.reduce((a, b) => a + b, 0);

/** O jogador ainda não tem a carta deste minério. */
export const isMissingCard = (collection: CollectionEntry[] | null, ore: OreType): boolean =>
  collection?.find((c) => c.oreType === ore)?.stages.every((s) => !s.obtained) ?? false;

export const stacksText = (list: GemStack[]): string => list.map((s) => `${s.quantity}× ${oreLabel(s.oreType)} ${stageLabel(s.stage).toLowerCase()}`).join(', ');
