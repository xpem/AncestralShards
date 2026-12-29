import { provideZonelessChangeDetection } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { Player, WorldGolem, WorldIncursion } from '../../../models/shards.model';
import { GameStore } from '../../../services/game.store';
import { GolemsWorld } from './golems-world';

const URL = '/api/Shards/golems/world';
const ago = (minutes: number) => new Date(Date.now() - minutes * 60_000).toISOString();
const golem = (publicId: string, over: Partial<WorldIncursion> = {}): WorldGolem => ({
  player: { publicId, name: 'Mineiro ' + publicId, level: 27, isBot: false }, activity: 'Incursion',
  incursion: {
    route: 2, name: 'Medium', chamberCount: 4, chamberMinutes: 60, sentAtUtc: ago(90), returnedAtUtc: null, routeCleared: null,
    chambersCleared: [{ number: 1, oreType: 'Ruby', quantity: 40 }], ...over,
  },
});
const me = (over: Partial<Player> = {}): Player => ({
  level: 22, experience: 0, experienceToNextLevel: 10, skillPoints: 0, energy: 1, maxEnergy: 1, secondsPerEnergy: 1, nextEnergyAtUtc: null,
  exploreEnergy: 1, exploreMaxEnergy: 1, exploreSecondsPerEnergy: 1, nextExploreEnergyAtUtc: null,
  publicId: 'eu', name: 'Mineiro 4F2A', nickname: null, ...over,
});

describe('GolemsWorld', () => {
  let fixture: ComponentFixture<GolemsWorld>;
  let http: HttpTestingController;
  const el = <T extends HTMLElement>(name: string): T | null => fixture.nativeElement.querySelector(`[data-ui="${name}"]`);
  const settle = async () => {
    await new Promise((r) => setTimeout(r));
    fixture.detectChanges();
  };

  beforeEach(() => {
    TestBed.configureTestingModule({ providers: [provideZonelessChangeDetection(), provideHttpClient(), provideHttpClientTesting()] });
    http = TestBed.inject(HttpTestingController);
    TestBed.inject(GameStore).player.set(me());
    fixture = TestBed.createComponent(GolemsWorld);
    fixture.detectChanges();
  });

  it('separa quem está em rota de quem voltou e ignora atividade desconhecida', async () => {
    http.expectOne(URL).flush({
      serverTimeUtc: ago(0),
      active: [golem('A'), { player: { publicId: 'X', name: 'X', level: 1, isBot: false }, activity: 'Duel' }],
      returned: [golem('B', { returnedAtUtc: ago(190), routeCleared: false }), golem('C', { returnedAtUtc: ago(5), routeCleared: true })],
    });
    await settle();
    expect(el('golems-world-active-A')?.textContent).toContain('câmara 2 de 4');
    expect(el('golems-world-active-A')?.textContent).toContain('40 Rubi');
    expect(el('golems-world-active-X')).toBeNull();
    expect(el('golems-world-returned-B')?.textContent).toMatch(/há 3 h[\s\S]*venceu 1 de 4 câmaras/);
    expect(el('golems-world-returned-C')?.textContent).toContain('rota limpa');
  });

  it('sem ninguém em rota, convida a enviar o golem', async () => {
    http.expectOne(URL).flush({ serverTimeUtc: ago(0), active: [], returned: [] });
    await settle();
    expect(el('golems-world-empty')).not.toBeNull();
  });

  it('uma falha não avisa nem mostra lista vazia', async () => {
    http.expectOne(URL).flush(null, { status: 500, statusText: 'erro' });
    await settle();
    expect(TestBed.inject(GameStore).notice()).toBeNull();
    expect(el('golems-world-empty')).toBeNull();
    expect(el('nickname-current')?.textContent).toBe('Mineiro 4F2A');
  });

  it('apelido: curto nem sai da tela; válido é normalizado, salvo e fecha a edição', async () => {
    const save = async (text: string) => {
      el<HTMLInputElement>('nickname-input')!.value = text;
      el('nickname-save-btn')!.click();
      await settle();
    };
    el('nickname-edit-btn')!.click();
    await settle();
    await save('ab');
    http.expectNone('/api/Shards/player/nickname');
    expect(el('nickname-input')).not.toBeNull();

    await save('  Toca   do Rubi ');
    const req = http.expectOne('/api/Shards/player/nickname');
    expect(req.request.body).toEqual({ nickname: 'Toca do Rubi' });
    req.flush({ player: me({ name: 'Toca do Rubi', nickname: 'Toca do Rubi' }) });
    await settle();
    expect(el('nickname-input')).toBeNull();
    expect(el('nickname-current')?.textContent).toBe('Toca do Rubi');
  });
});
