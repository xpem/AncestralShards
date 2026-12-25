import { DestroyRef, Directive, ElementRef, inject, input } from '@angular/core';

/** Posição do ponteiro dentro da área, de -1 a 1 em cada eixo (0 = centro). */
export function tiltAt(area: { left: number; top: number; width: number; height: number }, x: number, y: number): { x: number; y: number } {
  const axis = (pos: number, start: number, size: number) => (size > 0 ? Math.max(-1, Math.min(1, ((pos - start) / size) * 2 - 1)) : 0);
  return { x: axis(x, area.left, area.width), y: axis(y, area.top, area.height) };
}

/**
 * Segue o dedo ou o mouse: publica `--tilt-x` e `--tilt-y` (-1 a 1) e a classe `tilting` no elemento; o CSS de quem usa
 * decide o que mexer. Fica na área em volta, que não se move, para a medida não tremer com a própria inclinação.
 * Escuta direto no elemento, sem passar pela detecção de mudanças a cada movimento.
 */
@Directive({ selector: '[appTilt]' })
export class Tilt {
  readonly appTilt = input(true);
  private el = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement;

  constructor() {
    const move = (e: PointerEvent) => this.follow(e);
    const reset = () => this.reset();
    const events: [string, (e: PointerEvent) => void][] = [
      ['pointerdown', move], ['pointermove', move], ['pointerleave', reset], ['pointercancel', reset],
      // No toque a carta volta ao soltar; o mouse continua por cima dela.
      ['pointerup', (e) => { if (e.pointerType !== 'mouse') this.reset(); }],
    ];
    for (const [name, fn] of events) this.el.addEventListener(name, fn as EventListener);
    inject(DestroyRef).onDestroy(() => events.forEach(([name, fn]) => this.el.removeEventListener(name, fn as EventListener)));
  }

  private follow(e: PointerEvent): void {
    if (!this.appTilt() || matchMedia('(prefers-reduced-motion: reduce)').matches) return this.reset();
    const at = tiltAt(this.el.getBoundingClientRect(), e.clientX, e.clientY);
    this.el.style.setProperty('--tilt-x', at.x.toFixed(3));
    this.el.style.setProperty('--tilt-y', at.y.toFixed(3));
    this.el.classList.add('tilting');
  }

  private reset(): void {
    this.el.style.removeProperty('--tilt-x');
    this.el.style.removeProperty('--tilt-y');
    this.el.classList.remove('tilting');
  }
}
