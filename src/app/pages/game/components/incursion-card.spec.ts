import { provideZonelessChangeDetection } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { provideHttpClientTesting } from '@angular/common/http/testing';
import { Incursion, IncursionChamber } from '../../../models/shards.model';
import { GameStore } from '../../../services/game.store';
import { IncursionCard } from './incursion-card';

const at = (minutes: number) => new Date(Date.now() + minutes * 60_000).toISOString();
const chamber = (number: number, over: Partial<IncursionChamber> = {}): IncursionChamber =>
  ({ number, oreType: 'Ruby', element: 'Root', defense: 15, reward: 40, cleared: false, endsAtUtc: null, ...over });
const incursion = (over: Partial<Incursion> = {}): Incursion => ({
  id: 9, route: 1, name: 'Light', status: 'Available', skillAllows: true, canSend: true, chamberMinutes: 80, fuelPerChamber: 70,
  counterRatio: 0.05, xpPerChamber: 5, sentAtUtc: null, endsAtUtc: null, endReason: null, chambers: [chamber(1), chamber(2), chamber(3)], ...over,
});
const running = (): Incursion => incursion({
  status: 'Running', canSend: false, sentAtUtc: at(-100), endsAtUtc: at(60),
  chambers: [chamber(1, { cleared: true, endsAtUtc: at(-20) }), chamber(2, { endsAtUtc: at(60) }), chamber(3)],
});

describe('IncursionCard', () => {
  let fixture: ComponentFixture<IncursionCard>;
  const el = (name: string): HTMLElement | null => fixture.nativeElement.querySelector(`[data-ui="incursion-card-1-${name}"]`);

  /** Renderiza o cartão e devolve os botões, com `!` nos desabilitados. */
  function render(i: Incursion): string[] {
    fixture = TestBed.createComponent(IncursionCard);
    fixture.componentRef.setInput('incursion', i);
    fixture.detectChanges();
    const buttons: HTMLButtonElement[] = [...fixture.nativeElement.querySelectorAll('button')];
    return buttons.map((b) => (b.disabled ? '!' : '') + (b.dataset['ui'] ?? '?').replace('incursion-card-1-', ''));
  }

  beforeEach(() => {
    TestBed.configureTestingModule({ providers: [provideZonelessChangeDetection(), provideHttpClient(), provideHttpClientTesting()] });
  });

  it('disponível: abastece; com o golem em outra rota, explica por que não', () => {
    expect(render(incursion())).toEqual(['send-btn']);
    expect(render(incursion({ canSend: false }))).toEqual(['!send-btn']);
    expect(el('send-note')).not.toBeNull();
  });

  it('bloqueada: diz o que falta para liberar', () => {
    TestBed.inject(GameStore).skills.set([
      { type: 'Incursions', level: 0, maxLevel: 3, nextRequirement: { minPlayerLevel: 22, requiresSkill: 'Deposits', requiresSkillLevel: 1, met: false } },
    ]);
    expect(render(incursion({ skillAllows: false, canSend: false }))).toEqual(['skills-btn']);
    expect(el('locked')?.textContent).toContain('Exige Incursões nível 1 (jogador nível 22 e Depósitos nível 1).');
  });

  it('em andamento: mostra a câmara vencida, a atual e a que o golem não alcança', () => {
    expect(render(running())).toEqual(['recall-btn']);
    expect(el('chamber-1')?.classList).toContain('cleared');
    expect(el('chamber-2')?.classList).toContain('current');
    expect(el('chamber-3')?.textContent).toContain('não chega');
  });

  it('chamar de volta só depois de confirmar', async () => {
    const recall = spyOn(TestBed.inject(GameStore), 'recallIncursion').and.resolveTo(null);
    render(running());
    el('recall-btn')!.click();
    await fixture.whenStable();
    expect(recall).not.toHaveBeenCalled();
    expect(el('recall-confirm')?.textContent).toContain('Ele traz 40 Rubi');
    el('recall-confirm-btn')!.click();
    expect(recall).toHaveBeenCalledOnceWith(9);
  });

  it('terminada: coleta só os prêmios das câmaras vencidas', () => {
    const chambers = [chamber(1, { cleared: true }), chamber(2), chamber(3)];
    expect(render(incursion({ status: 'Finished', canSend: false, sentAtUtc: at(-90), endsAtUtc: at(-10), endReason: 'OutOfFuel', chambers }))).toEqual(['collect-btn']);
    expect(el('rewards')?.textContent).toContain('40 Rubi');
    expect(el('end')?.textContent).toContain('Câmaras vencidas: 1 de 3');
  });

  it('feita: sem ações', () => {
    expect(render(incursion({ status: 'Collected', canSend: false, sentAtUtc: at(-90), endReason: 'Cleared' }))).toEqual([]);
  });
});
