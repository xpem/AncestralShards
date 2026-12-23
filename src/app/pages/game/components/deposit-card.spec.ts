import { provideZonelessChangeDetection } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { provideHttpClientTesting } from '@angular/common/http/testing';
import { Deposit, DepositsState } from '../../../models/shards.model';
import { GameStore } from '../../../services/game.store';
import { DepositCard } from './deposit-card';

const deposit = (over: Partial<Deposit> = {}): Deposit => ({
  id: 4, slot: 1, oreType: 'Ruby', rarity: 1, tier: 'Light', element: 'Fire', defenseCurrent: 100, defenseMax: 100,
  stockRemaining: 50, stockMax: 50, status: 'Sealed', canRotate: true, canAttack: true, canMine: false, counterRatio: 0.05,
  expiresAtUtc: null, unitsPerEnergy: 4, xpPerEnergy: 1, ...over,
});
const block = (items: Deposit[]): DepositsState => ({
  weekStart: '2026-11-21', resetsAtUtc: '2026-11-28T03:00:00Z', openCount: 0, maxOpen: 3, unlockedTier: 1, maxTier: 3,
  rerolls: { used: 0, freeLeft: 1, nextCost: null, canAfford: true }, items,
});

describe('DepositCard', () => {
  let fixture: ComponentFixture<DepositCard>;

  /** Renderiza o cartão e devolve os `data-ui` (sem o prefixo do cartão) dos botões, com `!` nos desabilitados. */
  function render(d: Deposit): string[] {
    const store = TestBed.inject(GameStore);
    store.deposits.set(block([d]));
    fixture = TestBed.createComponent(DepositCard);
    fixture.componentRef.setInput('deposit', d);
    fixture.detectChanges();
    const root: HTMLElement = fixture.nativeElement;
    return [...root.querySelectorAll('button')].map((b) => (b.disabled ? '!' : '') + (b.dataset['ui'] ?? '?').replace(`deposit-card-${d.id}-`, ''));
  }

  beforeEach(() => {
    TestBed.configureTestingModule({ providers: [provideZonelessChangeDetection(), provideHttpClient(), provideHttpClientTesting()] });
  });

  it('oferta intocada atacável: Atacar e Trocar habilitados', () => {
    expect(render(deposit())).toEqual(['attack-btn', 'rotate-btn']);
  });

  it('oferta intocada sem poder atacar: botão desabilitado e o motivo na tela', () => {
    expect(render(deposit({ canAttack: false }))).toEqual(['!attack-btn', 'rotate-btn']);
    expect(fixture.nativeElement.querySelector('[data-ui="deposit-card-4-attack-note"]')).not.toBeNull();
  });

  it('depósito aberto com defesa: Continuar o ataque', () => {
    expect(render(deposit({ status: 'Open', defenseCurrent: 60, canRotate: false, canAttack: true }))).toEqual(['attack-btn']);
  });

  it('depósito aberto com defesa e o servidor dizendo que não pode atacar: aparece o botão desabilitado e o motivo', () => {
    expect(render(deposit({ status: 'Open', defenseCurrent: 60, canRotate: false, canAttack: false }))).toEqual(['!attack-btn']);
  });

  it('depósito aberto e pronto: só a extração', () => {
    TestBed.inject(GameStore).player.set({
      level: 20, experience: 0, experienceToNextLevel: 10, skillPoints: 0, energy: 100, maxEnergy: 100, secondsPerEnergy: 216, nextEnergyAtUtc: null,
      exploreEnergy: 72, exploreMaxEnergy: 72, exploreSecondsPerEnergy: 1200, nextExploreEnergyAtUtc: null,
    });
    const buttons = render(deposit({ status: 'Open', defenseCurrent: 0, canRotate: false, canAttack: false, canMine: true }));
    expect(buttons).toContain('extract-btn');
    expect(buttons).not.toContain('attack-btn');
  });

  it('defesa derrubada que regenera: avisa quando e quanto volta', () => {
    const at = new Date(Date.now() + 5 * 3600_000).toISOString();
    render(deposit({ status: 'Open', defenseCurrent: 0, canAttack: false, canMine: true, nextDefenseRegenAtUtc: at, nextDefenseRegen: 5 }));
    const text = () => fixture.nativeElement.querySelector('[data-ui="deposit-card-4-regen"]')?.textContent;
    expect(text()).toContain('A defesa volta +5 em');
    render(deposit({ status: 'Open', defenseCurrent: 20, nextDefenseRegenAtUtc: null, nextDefenseRegen: 0 }));
    expect(text()).toBeUndefined();
  });

  it('clicar no cartão (fora dos botões) abre o ataque; clicar em Trocar não', () => {
    render(deposit());
    const asked: number[] = [];
    fixture.componentInstance.attack.subscribe((id) => asked.push(id));
    const root: HTMLElement = fixture.nativeElement;

    root.querySelector<HTMLElement>('[data-ui="deposit-card-4-title"]')!.click();
    expect(asked).toEqual([4]);

    root.querySelector<HTMLElement>('[data-ui="deposit-card-4-rotate-btn"]')!.click();
    expect(asked).toEqual([4]);
  });

  it('cartão que não pode atacar não é clicável', () => {
    render(deposit({ canAttack: false }));
    const asked: number[] = [];
    fixture.componentInstance.attack.subscribe((id) => asked.push(id));
    fixture.nativeElement.querySelector('[data-ui="deposit-card-4-title"]').click();
    expect(asked).toEqual([]);
  });
});
