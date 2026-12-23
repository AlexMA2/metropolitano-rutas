import { ChangeDetectionStrategy, Component, DestroyRef, inject, input, signal } from '@angular/core';
import { Journey } from '../../../core/models/transit.model';
import { copyText } from '../../../shared/helpers/clipboard.helper';
import { PlannerFacade } from '../planner.facade';

type CopyState = 'idle' | 'copied' | 'failed';

/**
 * Copies a journey as raw text. Invisible until the nearest `.group` ancestor (card or detail panel)
 * is hovered or contains focus, so it never competes with the content. On touch screens, which have
 * no hover, it stays faintly visible.
 */
@Component({
  selector: 'app-journey-copy-button',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <button type="button" (click)="copy($event)"
            class="rounded-lg border border-slate-200 bg-white/95 px-2 py-1 text-xs font-medium text-slate-700 shadow-sm transition-opacity hover:bg-slate-50 focus:outline-none focus-visible:opacity-100 focus-visible:ring-2 focus-visible:ring-blue-400"
            [class]="state() === 'idle' ? 'opacity-0 group-hover:opacity-100 group-focus-within:opacity-100 pointer-coarse:opacity-60' : 'opacity-100'"
            [attr.aria-label]="'Copiar ruta como texto'">
      @switch (state()) {
        @case ('copied') { <span aria-hidden="true">✓ Copiado</span> }
        @case ('failed') { <span aria-hidden="true">No se pudo copiar</span> }
        @default { <span aria-hidden="true">📋 Copiar</span> }
      }
    </button>
    <span class="sr-only" role="status">{{ announcement() }}</span>
  `,
})
export class JourneyCopyButtonComponent {
  readonly journey = input.required<Journey>();

  private readonly facade = inject(PlannerFacade);
  protected readonly state = signal<CopyState>('idle');
  protected readonly announcement = signal('');
  private resetTimer: ReturnType<typeof setTimeout> | undefined;

  constructor() {
    inject(DestroyRef).onDestroy(() => clearTimeout(this.resetTimer));
  }

  protected async copy(event: Event): Promise<void> {
    event.stopPropagation(); // the detail panel / card must not react to this click
    const ok = await copyText(this.facade.exportText(this.journey()));
    this.state.set(ok ? 'copied' : 'failed');
    this.announcement.set(ok ? 'Ruta copiada al portapapeles' : 'No se pudo copiar la ruta');
    clearTimeout(this.resetTimer);
    this.resetTimer = setTimeout(() => {
      this.state.set('idle');
      this.announcement.set('');
    }, 1800);
  }
}
