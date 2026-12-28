import { Component, ElementRef, afterNextRender, computed, input, output, viewChild } from '@angular/core';
import { CollectionEntry } from '../../../models/shards.model';
import { ControlIcon } from '../../../shared/icon';
import { oreLabel } from '../../../shared/ore-info';
import { OreCard } from './ore-card';

/** Carta aberta por cima da tela: a grade do álbum não se mexe. Fecha no X, tocando fora ou com Esc. */
@Component({
  selector: 'app-ore-modal',
  imports: [ControlIcon, OreCard],
  host: { '(document:keydown.escape)': 'closed.emit()' },
  template: `
    <div class="backdrop" data-ui="ore-modal-backdrop" (click)="closed.emit()">
      <section class="box" role="dialog" aria-modal="true" [attr.aria-label]="name()" data-ui="ore-modal" (click)="$event.stopPropagation()">
        <app-ore-card [entry]="entry()" [open]="true" />
        <button #closeBtn type="button" class="sh-icon-btn close" aria-label="Fechar carta" title="Fechar" data-ui="ore-modal-close-btn" (click)="closed.emit()">
          <app-control-icon name="close" />
        </button>
      </section>
    </div>
  `,
  styles: `
    .backdrop {
      position: fixed; inset: 0; z-index: 40; display: grid; padding: 1rem; overflow-y: auto; overscroll-behavior: contain;
      background: rgba(5, 3, 2, .8); animation: fade .2s ease-out;
    }
    /* margin auto, e não place-items: se a carta for mais alta que a tela, o topo continua alcançável. */
    .box { position: relative; width: 100%; max-width: 380px; margin: auto; animation: pop .2s ease-out; }
    .close { position: absolute; top: 12px; right: 12px; background: var(--surface-2); }
    @keyframes fade { from { opacity: 0; } }
    @keyframes pop { from { transform: scale(.92); } }
    @media (prefers-reduced-motion: reduce) { .backdrop, .box { animation: none; } }
  `,
})
export class OreModal {
  readonly entry = input.required<CollectionEntry>();
  readonly closed = output<void>();
  protected name = computed(() => oreLabel(this.entry().oreType));
  private closeBtn = viewChild.required<ElementRef<HTMLButtonElement>>('closeBtn');

  constructor() {
    // Ao fechar, o foco volta para a carta de onde o modal saiu.
    const from = document.activeElement as HTMLElement | null;
    afterNextRender(() => this.closeBtn().nativeElement.focus());
    this.closed.subscribe(() => from?.focus({ preventScroll: true }));
  }
}
