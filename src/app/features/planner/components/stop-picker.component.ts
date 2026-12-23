import { ChangeDetectionStrategy, Component, computed, effect, input, output, signal, untracked } from '@angular/core';
import { NetworkStop } from '../../../core/models/transit.model';
import { IconComponent } from '../../../shared/components/icon.component';

/** Searchable stop selector following the ARIA combobox pattern. */
@Component({
  selector: 'app-stop-picker',
  imports: [IconComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <label [for]="inputId()" class="mb-1 block text-sm font-semibold text-slate-800">{{ label() }}</label>
    <div class="relative">
      <span class="pointer-events-none absolute left-3 top-1/2 grid size-6 -translate-y-1/2 place-items-center rounded-full text-xs font-bold text-white"
            [style.background-color]="dotColor()" aria-hidden="true">{{ letter() }}</span>
      <input
        #field
        [id]="inputId()"
        type="text"
        role="combobox"
        autocomplete="off"
        aria-autocomplete="list"
        [attr.aria-expanded]="open()"
        [attr.aria-controls]="listId()"
        [attr.aria-activedescendant]="open() && options().length ? optionId(activeIndex()) : null"
        [placeholder]="placeholder()"
        [value]="query()"
        (input)="onInput(field.value)"
        (focus)="onFocus(field)"
        (click)="open.set(true)"
        (blur)="onBlur()"
        (keydown)="onKeydown($event)"
        class="h-13 w-full rounded-xl border border-slate-400 bg-white pl-12 pr-12 text-base font-medium text-slate-900 placeholder:font-normal placeholder:text-slate-500"
      />
      @if (query()) {
        <button type="button" (mousedown)="$event.preventDefault()" (click)="clear(field)"
                class="absolute right-1 top-1/2 grid size-11 -translate-y-1/2 place-items-center rounded-full text-slate-600 hover:bg-slate-100"
                [attr.aria-label]="'Borrar ' + label()"><app-icon name="close" [size]="18" /></button>
      }
      @if (open()) {
        <ul [id]="listId()" role="listbox" [attr.aria-label]="label()" (mousedown)="$event.preventDefault()"
            class="absolute z-20 mt-1 max-h-80 w-full overflow-auto rounded-xl border border-slate-300 bg-white py-1 shadow-xl">
          @for (stop of options(); track stop.id; let i = $index) {
            <li [id]="optionId(i)" role="option" [attr.aria-selected]="i === activeIndex()"
                (click)="choose(stop, field)" (mouseenter)="activeIndex.set(i)"
                class="flex min-h-12 cursor-pointer items-center justify-between gap-3 px-4 py-2"
                [class.bg-brand-50]="i === activeIndex()">
              <span class="font-medium">{{ stop.name }}</span>
              <span class="text-right text-sm text-slate-600">{{ stop.kind === 'station' ? stop.district : feederName(stop) }}</span>
            </li>
          } @empty {
            <li class="px-4 py-3 text-slate-700" role="option" aria-disabled="true" aria-selected="false">
              No encontramos “{{ query() }}”. Revisa el nombre o búscalo en la lista.
            </li>
          }
        </ul>
      }
    </div>
  `,
})
export class StopPickerComponent {
  readonly label = input.required<string>();
  readonly inputId = input.required<string>();
  readonly selected = input<NetworkStop | undefined>();
  readonly placeholder = input('Estación o paradero');
  readonly dotColor = input('#0b3d91');
  /** Same letter as the pin on the map. */
  readonly letter = input('');
  readonly search = input.required<(query: string) => NetworkStop[]>();
  readonly selectedChange = output<string | null>();

  protected readonly query = signal('');
  protected readonly open = signal(false);
  protected readonly activeIndex = signal(0);
  protected readonly listId = computed(() => `${this.inputId()}-list`);

  protected readonly options = computed(() => {
    const q = this.query();
    const selected = this.selected();
    // Showing the current selection: list stations instead of a single match.
    return this.search()(selected && q === selected.label ? '' : q);
  });

  private readonly syncQuery = effect(() => {
    const selected = this.selected();
    untracked(() => this.query.set(selected?.label ?? ''));
  });

  /** "Izaguirre · Alim. Los Olivos" → "Alim. Los Olivos". */
  protected feederName(stop: NetworkStop): string {
    return stop.label.slice(stop.name.length).replace(/^ · /, '');
  }

  protected optionId(index: number): string {
    return `${this.inputId()}-opt-${index}`;
  }

  protected onInput(value: string): void {
    this.query.set(value);
    this.activeIndex.set(0);
    this.open.set(true);
  }

  protected onFocus(field: HTMLInputElement): void {
    field.select();
    this.activeIndex.set(0);
    this.open.set(true);
  }

  protected onBlur(): void {
    this.open.set(false);
    this.query.set(this.selected()?.label ?? '');
  }

  protected onKeydown(event: KeyboardEvent): void {
    const count = this.options().length;
    switch (event.key) {
      case 'ArrowDown':
        event.preventDefault();
        this.open.set(true);
        this.activeIndex.update((i) => (count ? (i + 1) % count : 0));
        break;
      case 'ArrowUp':
        event.preventDefault();
        this.activeIndex.update((i) => (count ? (i - 1 + count) % count : 0));
        break;
      case 'Enter': {
        const stop = this.options()[this.activeIndex()];
        if (this.open() && stop) {
          event.preventDefault();
          this.choose(stop, event.target as HTMLInputElement);
        }
        break;
      }
      case 'Escape':
        this.open.set(false);
        break;
    }
  }

  private readonly revealActive = effect(() => {
    if (this.open()) document.getElementById(this.optionId(this.activeIndex()))?.scrollIntoView?.({ block: 'nearest' });
  });

  protected choose(stop: NetworkStop, field: HTMLInputElement): void {
    this.query.set(stop.label);
    this.open.set(false);
    this.selectedChange.emit(stop.id);
    field.blur();
  }

  protected clear(field: HTMLInputElement): void {
    this.query.set('');
    this.selectedChange.emit(null);
    field.focus();
  }
}
