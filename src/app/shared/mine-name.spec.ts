import { mineLabel, normalizeMineName } from './mine-name';

describe('mine-name', () => {
  it('usa o nome do jogador e cai em "Mina N" sem nome (ou com servidor antigo)', () => {
    expect(mineLabel({ mineNumber: 2, name: 'Toca do Rubi' })).toBe('Toca do Rubi');
    expect(mineLabel({ mineNumber: 2, name: null })).toBe('Mina 2');
    expect(mineLabel({ mineNumber: 2 })).toBe('Mina 2');
  });

  it('normaliza espaços e trata vazio como voltar ao padrão', () => {
    expect(normalizeMineName('  Toca   do Rubi ')).toBe('Toca do Rubi');
    expect(normalizeMineName('   ')).toBeNull();
  });
});
