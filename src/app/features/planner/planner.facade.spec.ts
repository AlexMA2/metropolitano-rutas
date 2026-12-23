import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { beforeEach, describe, expect, it } from 'vitest';
import { PlannerFacade } from './planner.facade';

describe('PlannerFacade', () => {
  let facade: PlannerFacade;

  beforeEach(() => {
    localStorage.clear();
    TestBed.configureTestingModule({ providers: [provideRouter([]), PlannerFacade] });
    facade = TestBed.inject(PlannerFacade);
    facade.setDepartureMode('custom');
    facade.customDate.set('2026-12-22'); // Tuesday
    facade.customTime.set('07:30');
  });

  it('is not ready until origin and destination differ', () => {
    expect(facade.ready()).toBe(false);
    facade.setOrigin('naranjal');
    facade.setDestination('naranjal');
    expect(facade.ready()).toBe(false);
    facade.setDestination('benavides');
    expect(facade.ready()).toBe(true);
  });

  it('plans journeys and selects the first one by default', () => {
    facade.setOrigin('izaguirre');
    facade.setDestination('benavides');
    const journeys = facade.sortedJourneys();
    expect(journeys.length).toBeGreaterThan(0);
    expect(facade.selectedJourney()?.signature).toBe(journeys[0].signature);
    expect(facade.departure().dayName).toBe('Martes');
  });

  it('estimates crowding for every listed journey at rush hour', () => {
    facade.setOrigin('tomas-valle');
    facade.setDestination('central');
    const journeys = facade.sortedJourneys();
    expect(journeys.length).toBeGreaterThan(0);
    for (const j of journeys) expect(facade.crowdingOf(j)).not.toBeNull();
    facade.sort.set('least-crowded');
    const sorted = facade.sortedJourneys().map((j) => facade.crowdingOf(j)?.discomfort ?? 0);
    expect(sorted).toEqual([...sorted].sort((x, y) => x - y));
  });

  it('applies the Sunday schedule on holidays only when enabled', () => {
    facade.customDate.set('2026-12-25'); // Christmas, a Friday
    expect(facade.departure().holiday).toBe('Navidad');
    expect(facade.departure().scheduleDayName).toBe('Domingo');
    facade.holidaysAsSunday.set(false);
    expect(facade.departure().scheduleDayName).toBe('Viernes');
  });

  it('swaps origin and destination', () => {
    facade.setOrigin('naranjal');
    facade.setDestination('matellini');
    facade.swap();
    expect(facade.originId()).toBe('matellini');
    expect(facade.destinationId()).toBe('naranjal');
  });

  it('"calcular más" widens the search and stops at the maximum level', () => {
    facade.setOrigin('naranjal');
    facade.setDestination('matellini');
    const before = facade.journeys().length;
    facade.calculateMore();
    expect(facade.journeys().length).toBeGreaterThanOrEqual(before);
    facade.calculateMore();
    facade.calculateMore();
    expect(facade.canCalculateMore()).toBe(false);
    facade.setDestination('angamos');
    expect(facade.extraLevel()).toBe(0);
  });

  it('computes the fare for the selected profile', () => {
    facade.setOrigin('uni');
    facade.setDestination('angamos');
    const journey = facade.sortedJourneys()[0];
    expect(facade.fare(journey)).toBe(3.2);
    facade.fareProfile.set('student');
    expect(facade.fare(journey)).toBe(1.6);
  });

  it('remembers recent searches', () => {
    facade.setOrigin('uni');
    facade.setDestination('angamos');
    TestBed.tick();
    expect(facade.recent()[0]).toEqual({ from: 'uni', to: 'angamos' });
    expect(JSON.parse(localStorage.getItem('metropath.recent') ?? '[]')).toHaveLength(1);
  });
});
