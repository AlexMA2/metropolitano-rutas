import { DestroyRef, Injectable, computed, effect, inject, isDevMode, signal, untracked } from '@angular/core';
import { ActivatedRoute, Router } from '@angular/router';
import { FareProfile, MAX_WAIT_FOR_SERVICE_MIN, TRANSFER_MIN } from '../../core/data/fares.constant';
import { createDayContext, holidayName, toIsoDate } from '../../core/helpers/calendar.helper';
import { LatLng } from '../../core/helpers/geo.helper';
import { journeyFare, journeyHighlights, journeyTags, planAlternatives, sortJourneys } from '../../core/helpers/journey-planner.helper';
import { DAY_NAMES } from '../../core/helpers/schedule.helper';
import { JourneyCrowding } from '../../core/models/crowding.model';
import { Journey, JourneySort } from '../../core/models/transit.model';
import { TransitNetworkFacade } from '../../core/transit-network.facade';
import { formatJourneyText } from './journey-export.helper';
import {
  DepartureMode,
  DepartureSnapshot,
  LocateStatus,
  MAX_EXTRA_LEVEL,
  RecentSearch,
  StopTarget,
  searchOptionsForLevel,
} from './planner.model';

const RECENT_KEY = 'metropath.recent';
const MAX_RECENT = 5;

const pad = (n: number): string => String(n).padStart(2, '0');
const toClock = (d: Date): string => `${pad(d.getHours())}:${pad(d.getMinutes())}`;

@Injectable()
export class PlannerFacade {
  private readonly transit = inject(TransitNetworkFacade);
  private readonly router = inject(Router);
  private readonly route = inject(ActivatedRoute);

  // ---------- State ----------
  readonly originId = signal<string | null>(null);
  readonly destinationId = signal<string | null>(null);
  readonly departureMode = signal<DepartureMode>('now');
  readonly customDate = signal(toIsoDate(new Date()));
  readonly customTime = signal(toClock(new Date()));
  readonly holidaysAsSunday = signal(true);
  readonly fareProfile = signal<FareProfile>('general');
  readonly sort = signal<JourneySort>('recommended');
  readonly extraLevel = signal(0);
  readonly selectedSignature = signal<string | null>(null);
  readonly locateStatus = signal<LocateStatus>({ state: 'idle' });
  /** Last position the user shared (only kept in memory, to show it on the map). */
  readonly userLocation = signal<LatLng | null>(null);
  readonly recent = signal<readonly RecentSearch[]>(this.readRecent());
  private readonly now = signal(new Date());

  // ---------- Derived ----------
  readonly origin = computed(() => this.transit.stop(this.originId()));
  readonly destination = computed(() => this.transit.stop(this.destinationId()));
  readonly ready = computed(() => !!this.origin() && !!this.destination() && this.originId() !== this.destinationId());

  readonly departure = computed<DepartureSnapshot>(() => {
    const base = this.departureMode() === 'now' ? this.now() : this.parseCustom();
    const date = new Date(base.getFullYear(), base.getMonth(), base.getDate());
    const holiday = holidayName(date);
    const scheduleDay = holiday && this.holidaysAsSunday() ? 0 : date.getDay();
    return {
      date,
      minute: base.getHours() * 60 + base.getMinutes(),
      dayName: DAY_NAMES[date.getDay()],
      holiday,
      scheduleDayName: DAY_NAMES[scheduleDay],
    };
  });

  private readonly dayContext = computed(() => createDayContext(this.departure().date, this.holidaysAsSunday()));

  readonly journeys = computed<readonly Journey[]>(() => {
    if (!this.ready()) return [];
    const dep = this.departure();
    const ctx = this.dayContext();
    return planAlternatives(this.transit.network, this.originId() as string, this.destinationId() as string, dep.minute, ctx, {
      ...searchOptionsForLevel(this.extraLevel()),
      transferMin: TRANSFER_MIN,
      maxWaitMin: MAX_WAIT_FOR_SERVICE_MIN,
    });
  });

  /** Estimated crowding (bus load and boarding queue) of each journey, by signature. */
  readonly crowding = computed<ReadonlyMap<string, JourneyCrowding>>(() => {
    const ctx = this.dayContext();
    return new Map(this.journeys().map((j) => [j.signature, this.transit.crowding.journeyCrowding(j, ctx)]));
  });
  private readonly discomfortOf = computed(() => {
    const crowding = this.crowding();
    return (j: Journey): number => crowding.get(j.signature)?.discomfort ?? 0;
  });

  readonly sortedJourneys = computed(() => sortJourneys(this.journeys(), this.sort(), this.departure().minute, this.discomfortOf()));
  readonly highlights = computed(() => journeyHighlights(this.journeys(), this.discomfortOf()));
  readonly locateMessage = computed(() => {
    const status = this.locateStatus();
    return status.state === 'done' || status.state === 'error' ? status.message : '';
  });
  readonly canCalculateMore = computed(() => this.ready() && this.extraLevel() < MAX_EXTRA_LEVEL);
  readonly selectedJourney = computed(
    () => this.sortedJourneys().find((j) => j.signature === this.selectedSignature()) ?? this.sortedJourneys()[0] ?? null,
  );

  // ---------- Side effects (field initializers: no constructor) ----------
  private readonly initFromUrl = this.readQueryParams();

  private readonly clock = (() => {
    const timer = setInterval(() => this.now.set(new Date()), 30_000);
    inject(DestroyRef).onDestroy(() => clearInterval(timer));
    return timer;
  })();

  /** Keeps the URL shareable: ?from=…&to=…[&date=…&time=…] */
  private readonly syncUrl = effect(() => {
    const custom = this.departureMode() === 'custom';
    const queryParams = {
      from: this.originId() ?? null,
      to: this.destinationId() ?? null,
      date: custom ? this.customDate() : null,
      time: custom ? this.customTime() : null,
    };
    untracked(() => void this.router.navigate([], { relativeTo: this.route, queryParams, replaceUrl: true }));
  });

  private readonly rememberSearch = effect(() => {
    if (this.ready()) {
      const entry = { from: this.originId() as string, to: this.destinationId() as string };
      untracked(() => this.remember(entry));
    }
  });

  fare(journey: Journey): number {
    return journeyFare(journey, this.fareProfile());
  }

  crowdingOf(journey: Journey): JourneyCrowding | null {
    return this.crowding().get(journey.signature) ?? null;
  }

  /** Raw-text version of a journey. The "how we got here" trace is only added outside production. */
  exportText(journey: Journey): string {
    return formatJourneyText(journey, {
      network: this.transit.network,
      originId: this.originId() as string,
      destinationId: this.destinationId() as string,
      departure: this.departure(),
      departureMode: this.departureMode(),
      holidaysAsSunday: this.holidaysAsSunday(),
      fareProfile: this.fareProfile(),
      sort: this.sort(),
      extraLevel: this.extraLevel(),
      search: { ...searchOptionsForLevel(this.extraLevel()), transferMin: TRANSFER_MIN, maxWaitMin: MAX_WAIT_FOR_SERVICE_MIN },
      listed: this.sortedJourneys(),
      tags: journeyTags(journey.signature, this.highlights()),
      crowding: this.crowdingOf(journey),
      sourceOf: (serviceId) => this.transit.sourceOf(serviceId),
      includeDebug: isDevMode(),
      generatedAt: new Date(),
      url: typeof location === 'undefined' ? undefined : location.href,
    });
  }

  // ---------- Commands ----------
  setStop(target: StopTarget, id: string | null): void {
    if (target === 'origin') this.setOrigin(id);
    else this.setDestination(id);
  }

  setOrigin(id: string | null): void {
    this.originId.set(id);
    this.resetResults();
  }

  setDestination(id: string | null): void {
    this.destinationId.set(id);
    this.resetResults();
  }

  swap(): void {
    const origin = this.originId();
    this.originId.set(this.destinationId());
    this.destinationId.set(origin);
    this.resetResults();
  }

  useRecent(search: RecentSearch): void {
    this.originId.set(search.from);
    this.destinationId.set(search.to);
    this.resetResults();
  }

  setDepartureMode(mode: DepartureMode): void {
    if (mode === 'custom' && this.departureMode() === 'now') {
      const now = new Date();
      this.customDate.set(toIsoDate(now));
      this.customTime.set(toClock(now));
    }
    this.departureMode.set(mode);
    this.extraLevel.set(0);
  }

  calculateMore(): void {
    this.extraLevel.update((level) => Math.min(level + 1, MAX_EXTRA_LEVEL));
  }

  select(signature: string): void {
    this.selectedSignature.set(signature);
  }

  locate(target: StopTarget): void {
    if (!('geolocation' in navigator)) {
      this.locateStatus.set({ state: 'error', message: 'Tu navegador no permite obtener tu ubicación.' });
      return;
    }
    this.locateStatus.set({ state: 'locating' });
    navigator.geolocation.getCurrentPosition(
      (position) => {
        const found = this.transit.nearestStation(position.coords.latitude, position.coords.longitude);
        if (!found) return;
        this.userLocation.set({ lat: position.coords.latitude, lng: position.coords.longitude });
        this.setStop(target, found.station.id);
        this.locateStatus.set({ state: 'done', message: `Estación más cercana: ${found.station.name} (~${found.km.toFixed(1)} km).` });
      },
      () => this.locateStatus.set({ state: 'error', message: 'No pudimos obtener tu ubicación. Revisa los permisos.' }),
      { enableHighAccuracy: false, timeout: 10_000 },
    );
  }

  // ---------- Internals ----------
  private resetResults(): void {
    this.extraLevel.set(0);
    this.selectedSignature.set(null);
  }

  private parseCustom(): Date {
    const [y, m, d] = this.customDate().split('-').map(Number);
    const [hh, mm] = this.customTime().split(':').map(Number);
    const parsed = new Date(y, (m || 1) - 1, d || 1, hh || 0, mm || 0);
    return Number.isNaN(parsed.getTime()) ? this.now() : parsed;
  }

  private readQueryParams(): true {
    const params = this.route.snapshot.queryParamMap;
    const from = params.get('from');
    const to = params.get('to');
    if (from && this.transit.stop(from)) this.originId.set(from);
    if (to && this.transit.stop(to)) this.destinationId.set(to);
    const date = params.get('date');
    const time = params.get('time');
    if (date && time && /^\d{4}-\d{2}-\d{2}$/.test(date) && /^\d{2}:\d{2}$/.test(time)) {
      this.customDate.set(date);
      this.customTime.set(time);
      this.departureMode.set('custom');
    }
    return true;
  }

  private readRecent(): readonly RecentSearch[] {
    try {
      const raw = JSON.parse(localStorage.getItem(RECENT_KEY) ?? '[]') as unknown;
      if (!Array.isArray(raw)) return [];
      return raw.filter(
        (r): r is RecentSearch =>
          typeof r === 'object' && r !== null && typeof (r as RecentSearch).from === 'string' && typeof (r as RecentSearch).to === 'string' &&
          !!this.transit.stop((r as RecentSearch).from) && !!this.transit.stop((r as RecentSearch).to),
      );
    } catch {
      return [];
    }
  }

  private remember(entry: RecentSearch): void {
    const next = [entry, ...this.recent().filter((r) => r.from !== entry.from || r.to !== entry.to)].slice(0, MAX_RECENT);
    this.recent.set(next);
    try {
      localStorage.setItem(RECENT_KEY, JSON.stringify(next));
    } catch {
      /* storage unavailable (private mode) */
    }
  }
}
