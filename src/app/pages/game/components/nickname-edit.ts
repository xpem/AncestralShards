import { Component, ElementRef, computed, effect, inject, signal, viewChild } from '@angular/core';
import { GameStore } from '../../../services/game.store';
import { messageForCode } from '../../../services/shards-errors';
import { NICKNAME_MAX, NICKNAME_MIN } from '../../../shared/golem-world';
import { ControlIcon } from '../../../shared/icon';
import { normalizeMineName } from '../../../shared/mine-name';

/** Como os outros jogadores veem este, com a troca do apelido. */
@Component({
  selector: 'app-nickname-edit',
  imports: [ControlIcon],
  template: `
    @if (store.player(); as p) {
      <div class="mine-heading" data-ui="nickname">
        <span class="who"><span class="sh-muted">Você aparece como</span>&ngsp;<strong data-ui="nickname-current">{{ p.name }}</strong></span>
        @if (!editing()) {
          <button type="button" class="mine-rename-btn" data-ui="nickname-edit-btn" aria-label="Trocar apelido" title="Trocar apelido" (click)="editing.set(true)">
            <app-control-icon name="edit" />
          </button>
        }
      </div>
      @if (editing()) {
        <form class="mine-rename" data-ui="nickname-form" (submit)="save($event)" (keydown.escape)="editing.set(false)">
          <input #field type="text" class="mine-rename-input" data-ui="nickname-input" aria-label="Apelido" autocomplete="off" enterkeyhint="done"
                 [maxLength]="max" [value]="current() ?? ''" placeholder="Seu apelido" />
          <button type="submit" class="sh-btn sh-btn-sm" data-ui="nickname-save-btn" [disabled]="store.busy()">Salvar</button>
          <button type="button" class="sh-icon-btn" data-ui="nickname-cancel-btn" aria-label="Cancelar" title="Cancelar" (click)="editing.set(false)">
            <app-control-icon name="close" />
          </button>
          <small class="sh-muted">Outros jogadores veem este nome. De {{ min }} a {{ max }} letras ou números; vazio volta ao nome automático.</small>
        </form>
      }
    }
  `,
  styles: `.who { min-width: 0; font-size: .85rem; overflow-wrap: anywhere; }`,
})
export class NicknameEdit {
  protected store = inject(GameStore);
  protected readonly min = NICKNAME_MIN;
  protected readonly max = NICKNAME_MAX;
  protected editing = signal(false);
  protected current = computed(() => this.store.player()?.nickname ?? null);
  private field = viewChild<ElementRef<HTMLInputElement>>('field');

  constructor() {
    // Ao abrir a edição, o campo já recebe o foco com o apelido atual selecionado.
    effect(() => {
      const el = this.field()?.nativeElement;
      el?.focus();
      el?.select();
    });
  }

  /** Em erro o campo continua aberto, com o texto digitado. */
  protected async save(ev: Event): Promise<void> {
    ev.preventDefault();
    const el = this.field()?.nativeElement;
    if (!el || this.store.busy()) return;
    const nickname = normalizeMineName(el.value);
    if (nickname !== null && nickname.length < this.min) {
      this.store.notify('error', messageForCode('InvalidNickname'));
      return;
    }
    if (nickname === this.current() || (await this.store.setNickname(nickname))) this.editing.set(false);
  }
}
