import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { RouterLink } from '@angular/router';
import { EmptyStateComponent } from '../../shared/components/empty-state.component';
import { IconComponent } from '../../shared/components/icon.component';
import { ServiceRowComponent } from './components/service-row.component';
import { DirectoryTab, NetworkDirectoryFacade } from './network-directory.facade';

@Component({
  selector: 'app-network-page',
  imports: [ServiceRowComponent, EmptyStateComponent, IconComponent, RouterLink],
  providers: [NetworkDirectoryFacade],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './network.page.html',
})
export class NetworkPage {
  protected readonly facade = inject(NetworkDirectoryFacade);

  protected readonly tabs: readonly { readonly id: DirectoryTab; readonly label: string }[] = [
    { id: 'troncales', label: 'Buses' },
    { id: 'alimentadores', label: 'Alimentadores' },
    { id: 'estaciones', label: 'Estaciones' },
  ];

  protected valueOf(event: Event): string {
    return (event.target as HTMLInputElement).value;
  }

  protected checkedOf(event: Event): boolean {
    return (event.target as HTMLInputElement).checked;
  }

  protected onTabKey(event: KeyboardEvent, index: number): void {
    const delta = event.key === 'ArrowRight' ? 1 : event.key === 'ArrowLeft' ? -1 : 0;
    if (!delta) return;
    const next = this.tabs[(index + delta + this.tabs.length) % this.tabs.length];
    this.facade.tab.set(next.id);
    document.getElementById(`tab-${next.id}`)?.focus();
  }
}
