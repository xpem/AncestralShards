import { WorldIncursion, WorldGolem } from '../models/shards.model';

/** Limites do apelido, iguais aos do servidor (validação de texto, não balanceamento). */
export const NICKNAME_MIN = 3;
export const NICKNAME_MAX = 20;

/** Item com atividade que esta versão sabe mostrar (o servidor pode ganhar outras antes do front). */
export type IncursionGolem = WorldGolem & { incursion: WorldIncursion };
export const isIncursionGolem = (g: WorldGolem): g is IncursionGolem => g.activity === 'Incursion' && !!g.incursion;

/** Câmara em que o golem está; nunca passa da última. */
export const currentChamber = (i: WorldIncursion): number => Math.min(i.chambersCleared.length + 1, i.chamberCount);

/**
 * Percentual do caminho no instante `nowMs`, com uma casa. O golem para no fim da câmara atual até a próxima consulta:
 * só o servidor sabe se ele venceu, e a tela não pode anunciar uma vitória que não houve.
 */
export function worldProgress(i: WorldIncursion, nowMs: number): number {
  const total = i.chamberCount * i.chamberMinutes * 60_000;
  if (!(total > 0)) return 0;
  const walked = (nowMs - Date.parse(i.sentAtUtc)) / total;
  const from = i.chambersCleared.length / i.chamberCount;
  const to = currentChamber(i) / i.chamberCount;
  return Math.round(Math.min(to, Math.max(from, walked)) * 1000) / 10;
}

/** "há 3 h", "há 12 min" ou "agora há pouco". */
export function timeAgo(ms: number): string {
  const minutes = Math.floor(ms / 60_000);
  if (minutes < 1) return 'agora há pouco';
  return minutes < 60 ? `há ${minutes} min` : `há ${Math.floor(minutes / 60)} h`;
}
