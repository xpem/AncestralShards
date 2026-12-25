import { Component, input } from '@angular/core';
import { ElementLook } from './ore-info';

/**
 * Símbolo do elemento (chacra), na cor dele. É pixel art de 16×16: use `size` em múltiplos de 16 para não borrar.
 * É só decorativo: o nome do elemento sempre aparece ao lado, no título ou no texto da tela.
 */
@Component({
  selector: 'app-element-icon',
  host: { 'aria-hidden': 'true', '[style.color]': 'look().color', '[style.--size.px]': 'size()' },
  template: `
    @if (look().image; as image) {
      <span class="symbol" [style.mask-image]="'url(' + image + ')'"></span>
    } @else {
      <i class="bi bi-question-circle"></i>
    }
  `,
  styles: `
    :host { display: inline-block; vertical-align: -.2em; line-height: 1; font-size: var(--size); }
    .symbol { display: block; width: var(--size); height: var(--size); background: currentColor; mask-size: 100% 100%; mask-repeat: no-repeat; }
    .bi { display: block; }
  `,
})
export class ElementIcon {
  look = input.required<ElementLook>();
  size = input(16);
}
