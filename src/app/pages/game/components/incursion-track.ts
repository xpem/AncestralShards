import { Component, input } from '@angular/core';
import { Icon } from '../../../shared/icon';

export interface TrackStop { number: number; cleared: boolean; /** Posição no caminho (0 a 100). */ at: number; }

/** O caminho da rota: o golem andando e a parada no fim de cada câmara. */
@Component({
  selector: 'app-incursion-track',
  imports: [Icon],
  template: `
    <div class="track" role="progressbar" [attr.aria-label]="label()" [attr.aria-valuenow]="progress()" aria-valuemin="0" aria-valuemax="100" [attr.data-ui]="ui()">
      <div class="line"><div class="line-fill" [style.width.%]="progress()"></div></div>
      @for (s of stops(); track s.number) {
        <span class="stop" [class.on]="s.cleared" [style.left.%]="s.at">{{ s.cleared ? '✓' : s.number }}</span>
      }
      <span class="walker" [style.left.%]="progress()"><app-icon name="golem" /></span>
    </div>
  `,
  styles: `
    /* As pontas recuam metade do golem, para ele caber no começo e no fim do caminho. */
    .track { position: relative; height: 58px; margin: .4rem 18px .5rem; }
    .line { position: absolute; left: 0; right: 0; bottom: 11px; height: 6px; border-radius: 999px; background: var(--line-2); overflow: hidden; }
    .line-fill { height: 100%; background: linear-gradient(90deg, #1fa39a, #7fe3c4); transition: width 1s linear; }
    .stop {
      position: absolute; bottom: 3px; display: grid; place-items: center; width: 22px; height: 22px; transform: translateX(-50%); border-radius: 50%;
      background: var(--inset); border: 2px solid var(--line-2); color: var(--muted); font-size: .7rem; font-weight: 700;
    }
    .stop.on { background: #1f4d3a; border-color: #7fe3c4; color: #8ff0bd; }
    .walker { position: absolute; bottom: 24px; line-height: 0; transform: translateX(-50%); transition: left 1s linear; }
    .walker app-icon { margin-block: 0; animation: golem-walk .8s steps(2, jump-none) infinite; }
    @keyframes golem-walk { from { transform: translateY(0) rotate(-3deg); } to { transform: translateY(-2px) rotate(3deg); } }
    @media (prefers-reduced-motion: reduce) { .walker app-icon { animation: none; } .walker, .line-fill { transition: none; } }
  `,
})
export class IncursionTrack {
  readonly progress = input.required<number>();
  readonly stops = input.required<TrackStop[]>();
  readonly ui = input.required<string>();
  readonly label = input('Andamento');
}
