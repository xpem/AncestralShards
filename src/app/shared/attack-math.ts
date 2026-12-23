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

/** Receita da oficina, só com o que o custo precisa. */
interface RecipeCost { stage: string; level: number; inputQuantity: number; cost: { oreType: string; quantity: number }[]; }

/**
 * Custo de uma gema de cada estágio, somando as etapas anteriores. O quartzo manda (é o que limita a lapidação);
 * as gemas brutas só desempatam e, por fim, a quantidade de gemas.
 */
export function stageCosts(recipes: RecipeCost[]): Map<string, number> {
  const costs = new Map<string, number>();
  let quartz = 0;
  let raw = 1;
  for (const r of [...recipes].sort((a, b) => a.level - b.level)) {
    quartz = quartz * r.inputQuantity + (r.cost.find((c) => c.oreType === 'Quartz')?.quantity ?? 0);
    raw *= r.inputQuantity;
    costs.set(r.stage, quartz + raw * 1e-4 + 1e-8);
  }
  return costs;
}

/** Uma pilha que pode entrar na combinação: quantas há, quanto cada unidade faz e quanto custa. */
export interface Candidate { available: number; perUnit: number; cost: number; }

/**
 * Quantas unidades de cada pilha usar para cumprir o objetivo pelo menor custo (na mesma ordem dos candidatos).
 * Se o estoque não basta, devolve a combinação que chega mais longe.
 */
export function bestCombination(candidates: Candidate[], isEnough: (total: number) => boolean): number[] {
  interface State { total: number; cost: number; units: number[]; }
  let states: State[] = [{ total: 0, cost: 0, units: [] }];

  for (const c of candidates) {
    const next: State[] = [];
    for (const s of states) {
      next.push({ ...s, units: [...s.units, 0] });
      if (c.perUnit <= 0) continue;
      for (let n = 1, total = s.total; n <= c.available && !isEnough(total); n++) {
        total = s.total + n * c.perUnit;
        next.push({ total, cost: s.cost + n * c.cost, units: [...s.units, n] });
      }
    }
    // Fica só quem rende mais que todos os mais baratos; depois do primeiro que basta, os mais caros não servem.
    next.sort((a, b) => a.cost - b.cost || b.total - a.total);
    states = [];
    let best = -1;
    for (const s of next) {
      if (s.total <= best + EPSILON) continue;
      states.push(s);
      best = s.total;
      if (isEnough(best)) break;
    }
  }
  return states[states.length - 1].units;
}

/** Reparte o dano total do servidor entre as pilhas, na ordem de uso; a última fica com o que falta (arredondamento e excesso). */
export function splitDamage(raw: number[], total: number): number[] {
  let left = total;
  return raw.map((damage, i) => {
    const part = i === raw.length - 1 ? left : Math.min(left, damage);
    left -= part;
    return part;
  });
}
