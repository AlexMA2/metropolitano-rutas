import { TestBed } from '@angular/core/testing';
import { beforeEach, describe, expect, it } from 'vitest';
import { FEEDERS } from '../../core/data/feeders.constant';
import { STATIONS } from '../../core/data/stations.constant';
import { TRUNK_SERVICES } from '../../core/data/trunk-services.constant';
import { NetworkDirectoryFacade } from './network-directory.facade';

describe('NetworkDirectoryFacade', () => {
  let facade: NetworkDirectoryFacade;

  beforeEach(() => {
    TestBed.configureTestingModule({ providers: [NetworkDirectoryFacade] });
    facade = TestBed.inject(NetworkDirectoryFacade);
  });

  it('lists every service, feeder and station', () => {
    expect(facade.counts()).toEqual({ troncales: TRUNK_SERVICES.length, alimentadores: FEEDERS.length, estaciones: STATIONS.length });
  });

  it('filters by stop name, ignoring accents', () => {
    facade.query.set('bulevar');
    expect(facade.filteredServices().map((s) => s.code).sort()).toEqual(['C', 'L']);
    facade.query.set('tomas valle');
    expect(facade.filteredServices().map((s) => s.code)).toContain('EX7');
  });

  it('describes directions with readable labels and schedules', () => {
    const a = facade.serviceRows().find((s) => s.code === 'A');
    expect(a?.directions[0].label).toBe('Terminal Naranjal → Estación Central');
    expect(a?.directions[0].schedule[0]).toBe('Lun–Sáb · 5:00 a. m. – 11:00 p. m.');
  });

  it('marks extension services', () => {
    expect(facade.serviceRows().find((s) => s.code === 'SXN-22')?.extendsName).toBe('Súper Expreso Norte');
  });

  it('lists the services stopping at a station', () => {
    facade.query.set('Javier Prado');
    const station = facade.stationRows().find((s) => s.id === 'javier-prado');
    expect(station?.services).toEqual(expect.arrayContaining(['C', 'EX1', 'EX12']));
    expect(station?.connections).toEqual(['Corredor Rojo']);
  });

  it('groups every station once, in line order, and drops empty groups when filtering', () => {
    const ids = facade.stationGroups().flatMap((g) => g.rows.map((r) => r.id));
    expect([...ids].sort()).toEqual(STATIONS.map((s) => s.id).sort());
    facade.query.set('Barranco');
    expect(facade.stationGroups().map((g) => g.id)).toEqual(['miraflores-barranco']);
  });
});
