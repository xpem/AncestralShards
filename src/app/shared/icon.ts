import { Component, input } from '@angular/core';

/** Ícones de `public/icons`, gerados por `docs/arte/icones/gerar.mjs` (docs/GUIA-ARTE-ICONES.md). */
export type IconName =
  | 'minecart' | 'chest' | 'daily-chest' | 'hammer' | 'bulb' | 'trophy' | 'bolt' | 'compass' | 'backpack'
  | 'calendar' | 'cards' | 'sword' | 'gem' | 'lock' | 'potion' | 'potion-explore' | 'potion-ancestral'
  | 'pickaxe' | 'gift' | 'star' | 'shield' | 'hourglass' | 'wand' | 'golem';

/** Controles de `public/icons/controls`: uma cor só, a do texto. */
export type ControlName =
  | 'close' | 'left' | 'up' | 'down' | 'upgrade' | 'plus' | 'edit' | 'eye' | 'eye-off' | 'logout' | 'swap' | 'reply'
  | 'warning' | 'question';

/**
 * Ícone colorido em pixel art de 16×16: use `size` em múltiplos de 16 para não borrar.
 * É só decorativo: o nome sempre aparece ao lado, em texto ou no `aria-label` do botão.
 */
@Component({
  selector: 'app-icon',
  host: { 'aria-hidden': 'true' },
  template: `<img [src]="'icons/' + name() + '.png'" [width]="size()" [height]="size()" alt="" draggable="false" />`,
  // A margem negativa deixa o ícone maior que o texto sem aumentar a altura da linha.
  styles: `
    :host { display: inline-block; vertical-align: middle; line-height: 0; margin-block: -.5rem; }
    img { display: block; max-width: none; image-rendering: pixelated; }
  `,
})
export class Icon {
  name = input.required<IconName>();
  size = input(32);
}

/** Ícone de controle (fechar, editar, setas...), na cor do texto. Também é só decorativo e em múltiplos de 16. */
@Component({
  selector: 'app-control-icon',
  host: { 'aria-hidden': 'true', '[style.--size.px]': 'size()', '[style.mask-image]': "'url(icons/controls/' + name() + '.svg)'" },
  template: '',
  styles: `
    :host {
      display: inline-block; flex: none; vertical-align: -.2em; width: var(--size); height: var(--size);
      background: currentColor; mask-size: 100% 100%; mask-repeat: no-repeat;
    }
  `,
})
export class ControlIcon {
  name = input.required<ControlName>();
  size = input(16);
}
