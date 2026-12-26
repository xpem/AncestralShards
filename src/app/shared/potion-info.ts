import { Potion } from '../models/shards.model';
import { IconName } from './icon';

/** Só apresentação; receitas, efeitos e limites vêm do servidor. */
const POTION_LABEL: Record<string, string | undefined> = {
  Mining: 'Poção de Mineração', Explore: 'Poção de Exploração', Ancestral: 'Elixir Ancestral',
};
export const potionLabel = (type: string): string => POTION_LABEL[type] ?? type;

const POTION_ICON: Record<string, IconName | undefined> = { Mining: 'potion', Explore: 'potion-explore', Ancestral: 'potion-ancestral' };
export const potionIcon = (type: string): IconName => POTION_ICON[type] ?? 'potion';

/** O que a poção recupera (ex.: "+75 de energia e +36 de exploração"). */
export function potionEffect(p: Pick<Potion, 'energy' | 'exploreEnergy'>): string {
  const parts: string[] = [];
  if (p.energy > 0) parts.push(`+${p.energy} de energia`);
  if (p.exploreEnergy > 0) parts.push(`+${p.exploreEnergy} de exploração`);
  return parts.join(' e ');
}
