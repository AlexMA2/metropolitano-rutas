import { describe, expect, it } from 'vitest';
import { TRUNK_SERVICES } from '../../core/data/trunk-services.constant';
import { contrastRatio, readableTextOn } from './color.helper';

describe('readableTextOn', () => {
  it('meets WCAG AA (4.5:1) on every line color', () => {
    for (const color of [...TRUNK_SERVICES.map((s) => s.color), '#f5a800']) {
      expect(contrastRatio(color, readableTextOn(color)), color).toBeGreaterThanOrEqual(4.5);
    }
  });
});
