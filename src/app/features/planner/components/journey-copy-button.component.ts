import { ChangeDetectionStrategy, Component, DestroyRef, inject, input, signal } from '@angular/core';
import { Journey } from '../../../core/models/transit.model';
import { IconComponent } from '../../../shared/components/icon.component';
import { copyText } from '../../../shared/helpers/clipboard.helper';
import { PlannerFacade } from '../planner.facade';

type CopyState = 'idle' | 'copied' | 'failed';

/** Copies a journey as raw text, to send it to someone or keep it offline. */
@Component({
  selector: 'app-journey-copy-button',
  imports: [IconComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <button type="button" (click)="copy()" class="btn btn-secondary w-full">
      <app-icon [name]="state() === 'copied' ? 'check' : 'copy'" [size]="18" />
      {{ state() === 'copied' ? 'Copiada' : state() === 'failed' ? 'No se pudo copiar' : 'Copiar ruta' }}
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

  protected async copy(): Promise<void> {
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
