import { Component, provideZonelessChangeDetection, signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { Tilt, tiltAt } from './tilt';

@Component({ imports: [Tilt], template: `<div [appTilt]="on()" style="width: 100px; height: 100px"></div>` })
class Host { on = signal(true); }

describe('tilt', () => {
  it('tiltAt vai de -1 a 1, com 0 no centro, e não passa disso', () => {
    const area = { left: 10, top: 20, width: 100, height: 200 };
    expect(tiltAt(area, 60, 120)).toEqual({ x: 0, y: 0 });
    expect(tiltAt(area, 10, 220)).toEqual({ x: -1, y: 1 });
    expect(tiltAt(area, 999, -999)).toEqual({ x: 1, y: -1 });
  });

  function setup() {
    // O resultado não pode depender da preferência de quem roda os testes.
    spyOn(window, 'matchMedia').and.returnValue({ matches: false } as MediaQueryList);
    TestBed.configureTestingModule({ providers: [provideZonelessChangeDetection()] });
    const fixture = TestBed.createComponent(Host);
    fixture.detectChanges();
    const el: HTMLElement = fixture.nativeElement.querySelector('div');
    const send = (type: string, pointerType: string) => {
      const r = el.getBoundingClientRect();
      el.dispatchEvent(new PointerEvent(type, { clientX: r.right, clientY: r.top, pointerType }));
    };
    return { fixture, el, send };
  }

  it('segue o ponteiro; soltar o dedo volta ao centro, soltar o mouse não', () => {
    const { el, send } = setup();
    send('pointermove', 'mouse');
    expect(el.style.getPropertyValue('--tilt-x')).toBe('1.000');
    send('pointerup', 'mouse');
    expect(el.classList).toContain('tilting');
    send('pointerup', 'touch');
    expect(el.classList).not.toContain('tilting');
    expect(el.style.getPropertyValue('--tilt-x')).toBe('');
  });

  it('desligado ou com "reduzir movimento", fica parado', () => {
    const { fixture, el, send } = setup();
    (window.matchMedia as jasmine.Spy).and.returnValue({ matches: true } as MediaQueryList);
    send('pointermove', 'mouse');
    expect(el.classList).not.toContain('tilting');
    (window.matchMedia as jasmine.Spy).and.returnValue({ matches: false } as MediaQueryList);
    fixture.componentInstance.on.set(false);
    fixture.detectChanges();
    send('pointermove', 'mouse');
    expect(el.classList).not.toContain('tilting');
  });
});
