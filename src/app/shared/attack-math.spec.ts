import { absorbPerUnit, counterPoints, missingDamage, unitsNeeded } from './attack-math';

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
