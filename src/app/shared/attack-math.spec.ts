import { absorbPerUnit, bestCombination, counterPoints, missingDamage, splitDamage, stageCosts, unitsNeeded } from './attack-math';

describe('attack-math', () => {
  it('calcula o dano que falta, arredondando o dano para cima como o servidor', () => {
    expect(missingDamage(100, 0)).toBe(100);
    expect(missingDamage(100, 99.5)).toBe(0);
    expect(missingDamage(100, 130)).toBe(0);
  });

  it('não pede uma gema a mais por erro de ponto flutuante', () => {
    expect(unitsNeeded(45, 10 * 1.5)).toBe(3);
    expect(unitsNeeded(46, 15)).toBe(4);
    expect(unitsNeeded(0, 15)).toBe(0);
  });

  it('limita o contra-ataque à defesa do depósito', () => {
    expect(counterPoints(100, 500, 0.1)).toBe(10);
    expect(counterPoints(100, 40, 0.1)).toBe(4);
  });

  it('trata multiplicador zero como imunidade', () => {
    expect(absorbPerUnit(4, 2)).toBe(2);
    expect(unitsNeeded(10, absorbPerUnit(4, 0))).toBe(1);
  });
});

describe('melhor combinação', () => {
  const costs = stageCosts([
    { stage: 'Faceted', level: 2, inputQuantity: 3, cost: [{ oreType: 'Quartz', quantity: 625 }] },
    { stage: 'Polished', level: 1, inputQuantity: 5, cost: [{ oreType: 'Quartz', quantity: 25 }] },
  ]);
  const polished = costs.get('Polished')!;
  const faceted = costs.get('Faceted')!;
  const atLeast = (goal: number) => (total: number) => total >= goal - 1e-9;

  it('soma o custo das etapas anteriores', () => {
    expect(Math.floor(polished)).toBe(25);
    expect(Math.floor(faceted)).toBe(700);
  });

  it('usa a gema mais efetiva quando o custo é o mesmo', () => {
    expect(bestCombination([
      { available: 50, perUnit: 3, cost: polished },
      { available: 50, perUnit: 4, cost: polished },
    ], atLeast(40))).toEqual([0, 10]);
  });

  it('completa com a facetada só o que as polidas não alcançam', () => {
    expect(bestCombination([
      { available: 3, perUnit: 32, cost: faceted },
      { available: 5, perUnit: 4, cost: polished },
    ], atLeast(50))).toEqual([1, 5]);
  });

  it('não gasta polidas à toa quando a facetada já basta', () => {
    expect(bestCombination([
      { available: 1, perUnit: 32, cost: faceted },
      { available: 5, perUnit: 4, cost: polished },
    ], atLeast(30))).toEqual([1, 0]);
  });

  it('sem estoque suficiente, chega o mais longe possível', () => {
    expect(bestCombination([
      { available: 2, perUnit: 4, cost: polished },
      { available: 1, perUnit: 3, cost: polished },
    ], atLeast(100))).toEqual([2, 1]);
  });

  it('gema imune absorve tudo com uma unidade, e sem candidatas não escolhe nada', () => {
    expect(bestCombination([{ available: 9, perUnit: Infinity, cost: polished }], atLeast(40))).toEqual([1]);
    expect(bestCombination([], atLeast(40))).toEqual([]);
  });
});

describe('splitDamage', () => {
  it('soma sempre o total do servidor, com o excesso cortado na última pilha', () => {
    expect(splitDamage([96, 90, 15], 200)).toEqual([96, 90, 14]);
    expect(splitDamage([4.5], 5)).toEqual([5]);
    expect(splitDamage([], 0)).toEqual([]);
  });
});
