import { ChangeDetectionStrategy, Component } from '@angular/core';
import { IsActiveMatchOptions, RouterLink, RouterLinkActive, RouterOutlet } from '@angular/router';
import { IconComponent, IconName } from './shared/components/icon.component';

@Component({
  selector: 'app-root',
  imports: [RouterOutlet, RouterLink, RouterLinkActive, IconComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './app.html',
})
export class App {
  /** The planner keeps the trip in the query string, which must not turn off its active state. */
  protected readonly activeOptions: IsActiveMatchOptions = { paths: 'exact', queryParams: 'ignored', matrixParams: 'ignored', fragment: 'ignored' };

  protected readonly nav: readonly { readonly path: string; readonly label: string; readonly icon: IconName }[] = [
    { path: '/', label: 'Planificar viaje', icon: 'search' },
    { path: '/red', label: 'Rutas y estaciones', icon: 'list' },
  ];
}
