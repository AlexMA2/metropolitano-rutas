import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { MapPanelFacade } from './map-panel.facade';
import { PlannerFacade } from './planner.facade';

const create = (desktop: boolean): { panel: MapPanelFacade; planner: PlannerFacade } => {
  vi.stubGlobal('matchMedia', () => ({ matches: desktop, addEventListener: vi.fn(), removeEventListener: vi.fn() }));
  TestBed.resetTestingModule();
  TestBed.configureTestingModule({ providers: [provideRouter([]), PlannerFacade, MapPanelFacade] });
  return { panel: TestBed.inject(MapPanelFacade), planner: TestBed.inject(PlannerFacade) };
};

describe('MapPanelFacade', () => {
  beforeEach(() => localStorage.clear());
  afterEach(() => vi.unstubAllGlobals());

  it('starts beside the list on desktop and closed on phones', () => {
    expect(create(true).panel.open()).toBe(true);
    const { panel } = create(false);
    expect(panel.open()).toBe(false);
    panel.show();
    expect(panel.overlay()).toBe(true);
  });

  it('remembers that a desktop user hid the map', () => {
    create(true).panel.hide();
    expect(create(true).panel.open()).toBe(false);
  });

  it('guides from origin to destination while tapping stations', () => {
    const { panel, planner } = create(false);
    expect(panel.hint()).toContain('de donde sales');
    panel.focus('naranjal');
    expect(panel.focusedStation()?.services).toContain('A');
    panel.useFocusedAs('origin');
    expect(planner.originId()).toBe('naranjal');
    expect(panel.hint()).toContain('a donde vas');
    panel.focus('benavides');
    panel.useFocusedAs('destination');
    expect(planner.ready()).toBe(true);
    expect(panel.hint()).toBe('');
  });

  it('never leaves the same station at both ends', () => {
    const { panel, planner } = create(false);
    planner.setOrigin('uni');
    panel.focus('uni');
    panel.useFocusedAs('destination');
    expect([planner.originId(), planner.destinationId()]).toEqual([null, 'uni']);
  });
});
