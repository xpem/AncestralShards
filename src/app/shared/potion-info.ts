import { Potion } from '../models/shards.model';

/** Só apresentação; receitas, efeitos e limites vêm do servidor. */
const POTION_LABEL: Record<string, string | undefined> = {
  Mining: 'Poção de Mineração', Explore: 'Poção de Exploração', Ancestral: 'Elixir Ancestral',
};
export const potionLabel = (type: string): string => POTION_LABEL[type] ?? type;

/** O que a poção recupera (ex.: "+75 de energia e +36 de exploração"). */
export function potionEffect(p: Pick<Potion, 'energy' | 'exploreEnergy'>): string {
  const parts: string[] = [];
  if (p.energy > 0) parts.push(`+${p.energy} de energia`);
  if (p.exploreEnergy > 0) parts.push(`+${p.exploreEnergy} de exploração`);
  return parts.join(' e ');
}
