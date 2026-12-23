import { ChangeDetectionStrategy, Component, computed, effect, input, output, signal, untracked } from '@angular/core';
import { NetworkStop } from '../../../core/models/transit.model';

/** Searchable stop selector following the ARIA combobox pattern. */
@Component({
  selector: 'app-stop-picker',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <label [for]="inputId()" class="mb-1 block text-xs font-semibold uppercase tracking-wide text-slate-600">{{ label() }}</label>
    <div class="relative">
      <span class="pointer-events-none absolute left-3 top-1/2 h-3 w-3 -translate-y-1/2 rounded-full border-[3px]"
            [style.border-color]="dotColor()" aria-hidden="true"></span>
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
        (blur)="onBlur()"
        (keydown)="onKeydown($event)"
        class="w-full rounded-xl border border-slate-300 bg-white py-3 pl-9 pr-9 text-base text-slate-900 shadow-sm outline-none transition focus:border-blue-700 focus:ring-2 focus:ring-blue-200"
      />
      @if (query()) {
        <button type="button" (mousedown)="$event.preventDefault()" (click)="clear(field)"
                class="absolute right-2 top-1/2 -translate-y-1/2 rounded-full p-1 text-slate-500 hover:bg-slate-100 hover:text-slate-800"
                [attr.aria-label]="'Borrar ' + label()">✕</button>
      }
      @if (open()) {
        <ul [id]="listId()" role="listbox" [attr.aria-label]="label()"
            class="absolute z-20 mt-1 max-h-72 w-full overflow-auto rounded-xl border border-slate-200 bg-white py-1 shadow-lg">
          @for (stop of options(); track stop.id; let i = $index) {
            <li [id]="optionId(i)" role="option" [attr.aria-selected]="i === activeIndex()"
                (mousedown)="$event.preventDefault()" (click)="choose(stop, field)" (mouseenter)="activeIndex.set(i)"
                class="flex cursor-pointer items-center justify-between gap-2 px-3 py-2 text-sm"
                [class.bg-blue-50]="i === activeIndex()">
              <span class="text-slate-900">{{ stop.kind === 'station' ? stop.name : stop.label }}</span>
              <span class="shrink-0 rounded-full px-2 py-0.5 text-[11px] font-medium"
                    [class.bg-blue-100]="stop.kind === 'station'" [class.text-blue-800]="stop.kind === 'station'"
                    [class.bg-amber-100]="stop.kind !== 'station'" [class.text-amber-800]="stop.kind !== 'station'">
                {{ stop.kind === 'station' ? (stop.district ?? 'Estación') : 'Alimentador' }}
              </span>
            </li>
          } @empty {
            <li class="px-3 py-3 text-sm text-slate-500" role="option" aria-disabled="true" aria-selected="false">
              Sin resultados para “{{ query() }}”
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
