import { Component, computed, input, linkedSignal } from '@angular/core';
import { OreType } from '../models/shards.model';
import { oreColor, oreImage } from './ore-info';

/**
 * Desenho do minério em tamanho de ícone: use `size` em múltiplos de 16 para não borrar.
 * É só decorativo: o nome sempre aparece ao lado. Sem imagem (minério novo), mostra um losango na cor dele.
 */
@Component({
  selector: 'app-ore-icon',
  host: { 'aria-hidden': 'true', '[style.width.px]': 'size()' },
  template: `
    @if (failed()) {
      <span class="sh-gem" [style.background]="color()"></span>
    } @else {
      <img [src]="image()" [width]="size()" [height]="size()" alt="" draggable="false" (error)="failed.set(true)" />
    }
  `,
  // A margem negativa deixa o desenho maior que o texto sem aumentar a altura da linha.
  styles: `
    :host { display: inline-grid; place-items: center; flex: none; vertical-align: middle; line-height: 0; margin-block: -.5rem; }
    img { display: block; max-width: none; image-rendering: pixelated; }
  `,
})
export class OreIcon {
  ore = input.required<OreType>();
  size = input(16);
  protected image = computed(() => oreImage(this.ore()));
  protected color = computed(() => oreColor(this.ore()));
  protected failed = linkedSignal({ source: this.image, computation: () => false });
}
