import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { beforeEach, describe, expect, it } from 'vitest';
import { PlannerPage } from './planner.page';

/** jsdom has no matchMedia, so the page starts as on a phone: map closed. */
describe('PlannerPage without the map', () => {
  let fixture: ComponentFixture<PlannerPage>;
  let el: HTMLElement;
  const button = (text: string, root: HTMLElement = el): HTMLButtonElement =>
    [...root.querySelectorAll('button')].find((b) => b.textContent?.trim().startsWith(text))!;
  const click = async (b: HTMLElement): Promise<void> => {
    b.click();
    await fixture.whenStable();
  };

  beforeEach(async () => {
    localStorage.clear();
    // jsdom does not implement modal dialogs.
    HTMLDialogElement.prototype.showModal = function () { this.open = true; };
    HTMLDialogElement.prototype.close = function () { this.open = false; this.dispatchEvent(new Event('close')); };
    await TestBed.configureTestingModule({ imports: [PlannerPage], providers: [provideRouter([])] }).compileComponents();
    fixture = TestBed.createComponent(PlannerPage);
    el = fixture.nativeElement as HTMLElement;
    await fixture.whenStable();
  });

  it('plans a whole trip from the station list and explains it in words', async () => {
    await click(button('Ver lista'));
    expect(el.querySelectorAll('dialog section li button').length).toBe(44);
    await click(button('Izaguirre', el.querySelector('dialog')!));
    expect(el.querySelector('dialog')).toBeNull();

    await click(button('Ver lista'));
    expect(button('Izaguirre', el.querySelector('dialog')!).disabled).toBe(true);
    await click(button('Benavides', el.querySelector('dialog')!));

    const steps = el.querySelector('app-journey-detail')?.textContent ?? '';
    expect(steps).toContain('Ve a Izaguirre');
    expect(steps).toContain('Baja en Benavides');
    expect(el.querySelector('app-map-panel')).toBeNull();
  });

  it('offers feeder stops in the list too', async () => {
    await click(button('Ver lista'));
    await click(button('Alimentadores', el.querySelector('dialog')!));
    expect(el.querySelectorAll('dialog details').length).toBeGreaterThan(20);
  });
});
