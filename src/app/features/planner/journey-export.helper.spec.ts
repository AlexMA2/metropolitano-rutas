import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { beforeEach, describe, expect, it } from 'vitest';
import { TransitNetworkFacade } from '../../core/transit-network.facade';
import { PlannerFacade } from './planner.facade';
import { formatJourneyText } from './journey-export.helper';

describe('journey export', () => {
  let facade: PlannerFacade;

  beforeEach(() => {
    localStorage.clear();
    TestBed.configureTestingModule({ providers: [provideRouter([]), PlannerFacade] });
    facade = TestBed.inject(PlannerFacade);
    facade.setDepartureMode('custom');
    facade.customDate.set('2026-12-22'); // Tuesday
    facade.customTime.set('07:30');
    facade.setOrigin('izaguirre');
    facade.setDestination('benavides');
  });

  it('describes the route in plain text', () => {
    const journey = facade.sortedJourneys()[0];
    const text = facade.exportText(journey);
    expect(text).toContain('RUTA METROPOLITANO');
    expect(text).toContain('Origen: ');
    expect(text).toContain('Destino: ');
    expect(text).toContain('Subir en');
    expect(text).toContain('Bajar en');
    expect(text).toContain('Tarifa: S/ 3.20 (General)');
  });

  it('adds the debug trace in development', () => {
    const journey = facade.sortedJourneys()[0];
    const text = facade.exportText(journey);
    expect(text).toContain('=== DEBUG');
    expect(text).toContain(`signature=${journey.signature}`);
    expect(text).toContain('extraLevel=0');
    expect(text).toContain('patrón=');
    expect(text).toContain('fuente: https://portal.atu.gob.pe/');
  });

  it('leaves the debug trace out when disabled (production)', () => {
    const journey = facade.sortedJourneys()[0];
    const transit = TestBed.inject(TransitNetworkFacade);
    const text = formatJourneyText(journey, {
      network: transit.network,
      originId: 'izaguirre',
      destinationId: 'benavides',
      departure: facade.departure(),
      departureMode: 'custom',
      holidaysAsSunday: true,
      fareProfile: 'general',
      sort: 'recommended',
      extraLevel: 0,
      search: { maxLegs: 4, limit: 4, slackMin: 40, transferMin: 2, maxWaitMin: 600 },
      listed: facade.sortedJourneys(),
      tags: [],
      sourceOf: (id) => transit.sourceOf(id),
      includeDebug: false,
      generatedAt: new Date(),
    });
    expect(text).toContain('RUTA METROPOLITANO');
    expect(text).not.toContain('DEBUG');
    expect(text).not.toContain('patrón=');
    expect(text).not.toContain('signature=');
  });
});
