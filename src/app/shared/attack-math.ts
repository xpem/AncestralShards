/**
 * Estimativa de "quantas gemas faltam" na tela de ataque. Os números (ataque, defesa, multiplicadores,
 * contra-ataque) vêm da API; aqui só se repete a aritmética do servidor. A prévia continua sendo a fonte da verdade.
 */
const EPSILON = 1e-9;

/** Dano que ainda falta para derrubar a defesa (o servidor arredonda o dano total para cima). */
export function missingDamage(defense: number, selectedDamage: number): number {
  return Math.max(0, defense - Math.ceil(selectedDamage - EPSILON));
}

/** Contra-ataque (em pontos) que o dano da seleção provoca. */
export function counterPoints(defense: number, selectedDamage: number, counterRatio: number): number {
  return Math.max(0, Math.min(defense, Math.ceil(selectedDamage - EPSILON))) * counterRatio;
}

/** Quanto uma gema defensora absorve: com multiplicador zero (imune) uma unidade absorve tudo. */
export function absorbPerUnit(defense: number, multiplier: number): number {
  return multiplier > 0 ? defense / multiplier : Infinity;
}

/** Unidades de uma gema para cobrir o que falta. */
export function unitsNeeded(missing: number, perUnit: number): number {
  if (missing <= EPSILON || perUnit <= 0) return 0;
  return Math.max(1, Math.ceil(missing / perUnit - EPSILON));
}
