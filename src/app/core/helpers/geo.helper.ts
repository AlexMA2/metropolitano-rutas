const EARTH_RADIUS_KM = 6371;

const toRad = (deg: number): number => (deg * Math.PI) / 180;

export interface LatLng {
  readonly lat: number;
  readonly lng: number;
}

export function haversineKm(a: LatLng, b: LatLng): number {
  const dLat = toRad(b.lat - a.lat);
  const dLng = toRad(b.lng - a.lng);
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(toRad(a.lat)) * Math.cos(toRad(b.lat)) * Math.sin(dLng / 2) ** 2;
  return 2 * EARTH_RADIUS_KM * Math.asin(Math.sqrt(h));
}

export function nearest<T extends LatLng>(point: LatLng, candidates: readonly T[]): { readonly item: T; readonly km: number } | null {
  let best: { item: T; km: number } | null = null;
  for (const item of candidates) {
    const km = haversineKm(point, item);
    if (!best || km < best.km) best = { item, km };
  }
  return best;
}

/** Lower-case, accent-free text for searching. */
export function normalizeText(text: string): string {
  return text
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .trim();
}

export function slugify(text: string): string {
  return normalizeText(text)
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '');
}
