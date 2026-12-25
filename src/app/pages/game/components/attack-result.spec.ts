import { provideZonelessChangeDetection } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { provideHttpClientTesting } from '@angular/common/http/testing';
import { AttackResult } from '../../../models/shards.model';
import { AttackResultView } from './attack-result';

const result = (over: Partial<AttackResult> = {}): AttackResult => ({
  preview: false, canConfirm: true, blocker: null, defenseBefore: 56, damageDealt: 56, defenseAfter: 0, broken: true,
  attackersUsed: [{ oreType: 'Ruby', stage: 'Polished', quantity: 14 }], defendersUsed: [],
  counterAttack: 2.8, absorbed: 0, unabsorbed: 2.8, energyCost: 9, exploreEnergyAfter: 63,
  deposit: { oreType: 'Ruby', element: 'Root', defenseMax: 56, stockRemaining: 747 } as AttackResult['deposit'],
  inventory: { items: [] }, player: {} as AttackResult['player'], deposits: {} as AttackResult['deposits'], missions: [], ...over,
});

describe('AttackResultView', () => {
  function render(r: AttackResult) {
    TestBed.configureTestingModule({ providers: [provideZonelessChangeDetection(), provideHttpClient(), provideHttpClientTesting()] });
    const fixture = TestBed.createComponent(AttackResultView);
    fixture.componentRef.setInput('result', r);
    const closed = jasmine.createSpy('closed');
    fixture.componentInstance.closed.subscribe(closed);
    fixture.detectChanges();
    const get = (ui: string) => (fixture.nativeElement as HTMLElement).querySelector<HTMLElement>(`[data-ui="attack-result-${ui}"]`)!;
    const next = () => { get('next-btn').click(); fixture.detectChanges(); };
    return { get, next, closed };
  }

  it('o primeiro toque pula para os números finais e o segundo fecha', () => {
    const { get, next, closed } = render(result());
    expect(get('defense').textContent).toBe('56 / 56');
    next();
    expect(get('title').textContent).toBe('Defesa derrubada!');
    expect(get('defense').textContent).toBe('0 / 56');
    expect(get('energy').textContent).toContain('−9');
    expect(closed).not.toHaveBeenCalled();
    next();
    expect(closed).toHaveBeenCalledTimes(1);
  });

  it('ataque parcial mostra a defesa que resta', () => {
    const { get, next } = render(result({ damageDealt: 20, defenseAfter: 36, broken: false }));
    next();
    expect(get('defense').textContent).toBe('36 / 56');
    expect(get('outcome').textContent).toBe('Restam 36 de defesa.');
  });
});
