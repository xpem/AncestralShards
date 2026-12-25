import { CollectionEntry, CollectionStage, ItemStage, OreType } from '../models/shards.model';

/** Um acabamento de uma carta: a unidade da coleção ("Ruby-Raw"). */
export const cardKey = (ore: OreType, stage: ItemStage): string => `${ore}-${stage}`;

/** Chaves dos acabamentos já obtidos. */
export const obtainedKeys = (collection: CollectionEntry[]): string[] =>
  collection.flatMap((c) => c.stages.filter((s) => s.obtained).map((s) => cardKey(c.oreType, s.stage)));

/** Há recompensa à espera neste acabamento. */
export const canClaimStage = (s: CollectionStage): boolean => s.obtained && !s.claimed;

/** O melhor acabamento obtido (os estágios vêm do servidor em ordem crescente); `null` = carta bloqueada. */
export const bestStage = (entry: CollectionEntry): ItemStage | null => entry.stages.filter((s) => s.obtained).at(-1)?.stage ?? null;
