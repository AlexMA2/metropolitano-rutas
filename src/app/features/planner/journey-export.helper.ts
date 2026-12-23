import {
  FARES,
  FEEDER_HEADWAY_MIN,
  FEEDER_MIN_PER_STOP,
  FareProfile,
  ROAD_FACTOR,
  SKIPPED_STATION_PENALTY_MIN,
  TRUNK_DWELL_MIN,
  TRUNK_SPEED_KMH,
} from '../../core/data/fares.constant';
import { BUS_LEVEL_LABELS, QUEUE_LEVEL_LABELS } from '../../core/data/crowding.constant';
import { DISCOMFORT_WEIGHT, journeyFare, recommendationScore } from '../../core/helpers/journey-planner.helper';
import { describeWindow, formatClock, formatDuration } from '../../core/helpers/schedule.helper';
import { JourneyCrowding, LegCrowding } from '../../core/models/crowding.model';
import { AbsMinute, Journey, JourneyLeg, JourneySort, Pattern, TransitNetwork } from '../../core/models/transit.model';
import { DepartureMode, DepartureSnapshot } from './planner.model';

export interface JourneySearchParams {
  readonly maxLegs: number;
  readonly limit: number;
  readonly slackMin: number;
  readonly transferMin: number;
  readonly maxWaitMin: number;
}

export interface DataSource {
  readonly url: string;
  readonly scheduleEstimated?: boolean;
}

/** Everything needed to explain a journey: what was asked, how it was searched and where it ranked. */
export interface JourneyExportContext {
  readonly network: TransitNetwork;
  readonly originId: string;
  readonly destinationId: string;
  readonly departure: DepartureSnapshot;
  readonly departureMode: DepartureMode;
  readonly holidaysAsSunday: boolean;
  readonly fareProfile: FareProfile;
  readonly sort: JourneySort;
  readonly extraLevel: number;
  readonly search: JourneySearchParams;
  /** Journeys currently listed, in display order. */
  readonly listed: readonly Journey[];
  readonly tags: readonly string[];
  /** Estimated crowding of this journey, when available. */
  readonly crowding?: JourneyCrowding | null;
  readonly sourceOf: (serviceId: string) => DataSource | undefined;
  /** Adds the "how we got here" section. Must be false in production builds. */
  readonly includeDebug: boolean;
  readonly generatedAt: Date;
  readonly url?: string;
}

const clock = (abs: AbsMinute): string => formatClock(abs);
const round1 = (n: number): string => (Math.round(n * 10) / 10).toString();
const plural = (n: number, one: string, many: string): string => `${n} ${n === 1 ? one : many}`;

/** Plain-text description of a journey, plus (outside production) a trace of how it was computed. */
export function formatJourneyText(journey: Journey, ctx: JourneyExportContext): string {
  const lines = [...summaryLines(journey, ctx)];
  // `ngDevMode` is statically false in production builds, so the minifier drops the whole trace.
  if (ngDevMode && ctx.includeDebug) lines.push('', ...debugLines(journey, ctx));
  return lines.join('\n') + '\n';
}

function nameOf(ctx: JourneyExportContext, stopId: string): string {
  return ctx.network.stops.get(stopId)?.name ?? stopId;
}

function summaryLines(journey: Journey, ctx: JourneyExportContext): string[] {
  const name = (id: string): string => nameOf(ctx, id);
  const fare = journeyFare(journey, ctx.fareProfile);
  const transfers = journey.transfers === 0 ? 'Directo' : plural(journey.transfers, 'transbordo', 'transbordos');
  const lines = [
    'RUTA METROPOLITANO',
    `Origen: ${name(ctx.originId)}`,
    `Destino: ${name(ctx.destinationId)}`,
    `Salida: ${clock(journey.departAt)} · Llegada: ${clock(journey.arriveAt)}`,
    `Duración: ${formatDuration(journey.durationMin)} · ${transfers} · ${journey.stopsRidden} paradas`,
    `Tarifa: S/ ${fare.toFixed(2)} (${ctx.fareProfile === 'student' ? 'Estudiante' : 'General'})`,
    `Buses: ${journey.legs.map((l) => l.code).join(' > ')}`,
  ];
  if (ctx.tags.length) lines.push(`Etiquetas: ${ctx.tags.join(', ')}`);
  lines.push('');

  journey.legs.forEach((leg, i) => {
    if (i > 0) lines.push(`   Transbordo en ${name(leg.fromStopId)} · sin pagar de nuevo · ~${ctx.search.transferMin} min`);
    const wait = leg.waitsForServiceStart
      ? `Espera el primer bus del día (${clock(leg.boardAt)})`
      : `Espera estimada ~${formatDuration(leg.boardAt - leg.readyAt)}`;
    lines.push(
      `${i + 1}. ${clock(leg.boardAt)}  Subir en ${name(leg.fromStopId)}`,
      `   ${leg.code} · ${leg.name} · dirección ${name(leg.headsignStopId)}`,
      `   ${wait} · Viaje ${formatDuration(leg.alightAt - leg.boardAt)} · ${leg.intermediateStopIds.length + 1} paradas`,
    );
    const crowding = ctx.crowding?.legs[i];
    if (crowding) lines.push(`   Estimado a esta hora: ${describeLegCrowding(crowding)}`);
    if (leg.intermediateStopIds.length) {
      lines.push(`   Paradas intermedias: ${leg.intermediateStopIds.map(name).join(', ')}`);
    }
    lines.push(`   ${clock(leg.alightAt)}  Bajar en ${name(leg.toStopId)}`);
  });
  lines.push('', 'Tiempos estimados: las frecuencias y velocidades no son publicadas por ATU.');
  if (ctx.crowding) lines.push('Aforo estimado con un modelo de demanda: ATU no publica pasajeros por estación y hora.');
  return lines;
}

/** "Cola lenta (dejas pasar ~2 buses, +14 min) · Bus: Muy lleno · Asiento: 10 %" */
export function describeLegCrowding(crowding: LegCrowding): string {
  const queue =
    crowding.queueLevel === 'slow'
      ? `${QUEUE_LEVEL_LABELS.slow} (dejas pasar ~${crowding.boarding.busesToBoard - 1} ${crowding.boarding.busesToBoard === 2 ? 'bus' : 'buses'}, +${Math.round(crowding.extraWaitMin)} min)`
      : QUEUE_LEVEL_LABELS[crowding.queueLevel];
  return `${queue} · Bus: ${BUS_LEVEL_LABELS[crowding.busLevel]} · Asiento: ${Math.round(crowding.boarding.seatChance * 100)} %`;
}

function debugLines(journey: Journey, ctx: JourneyExportContext): string[] {
  const { departure: dep, search } = ctx;
  const rank = ctx.listed.findIndex((j) => j.signature === journey.signature);
  const requested = dep.minute;
  const discomfort = ctx.crowding?.discomfort ?? 0;
  const score = recommendationScore(journey, requested, discomfort);
  const fares = FARES[ctx.fareProfile];
  const usesTrunk = journey.legs.some((l) => l.kind !== 'alimentador');
  const fareRule =
    journey.usesFeeder && usesTrunk ? `integrated (${fares.integrated})` : journey.usesFeeder ? `feederOnly (${fares.feederOnly})` : `trunkOnly (${fares.trunkOnly})`;

  const lines = [
    '=== DEBUG (solo desarrollo, no se incluye en producción) ===',
    `Generado: ${ctx.generatedAt.toISOString()}`,
  ];
  if (ctx.url) lines.push(`URL: ${ctx.url}`);

  lines.push(
    '',
    '-- 1. Consulta --',
    `origin=${ctx.originId} (${nameOf(ctx, ctx.originId)})`,
    `destination=${ctx.destinationId} (${nameOf(ctx, ctx.destinationId)})`,
    `departureMode=${ctx.departureMode} · fecha=${toLocalIso(dep.date)} · ${dep.dayName} · minuto=${requested} (${clock(requested)})`,
    `feriado=${dep.holiday ?? 'no'} · holidaysAsSunday=${ctx.holidaysAsSunday} · horario aplicado=${dep.scheduleDayName}`,
    '',
    '-- 2. Búsqueda (RAPTOR por rondas: una ronda por bus; alternativas vetando servicios ya usados) --',
    `extraLevel=${ctx.extraLevel} → maxLegs=${search.maxLegs}, limit=${search.limit}, slackMin=${search.slackMin}`,
    `transferMin=${search.transferMin}, maxWaitMin=${search.maxWaitMin} (espera máxima por el primer bus de un servicio que aún no opera)`,
    `orden=${ctx.sort} · posición en la lista=${rank >= 0 ? `${rank + 1}/${ctx.listed.length}` : `fuera de la lista (${ctx.listed.length} rutas)`}`,
    `signature=${journey.signature}`,
    '',
    '-- 3. Puntaje "recomendada" (menor es mejor) --',
    `llegada − salida pedida = ${round1(journey.arriveAt - requested)} min`,
    `+ transbordos×10 = ${journey.transfers * 10}`,
    `+ paradas×0.25 = ${round1(journey.stopsRidden * 0.25)}`,
    `+ incomodidad×${DISCOMFORT_WEIGHT} = ${round1(discomfort * DISCOMFORT_WEIGHT)} (aforo estimado; incluye ${round1(ctx.crowding?.extraWaitMin ?? 0)} min de cola)`,
    `= ${round1(score)}`,
    '',
    '-- 4. Tramos --',
  );

  journey.legs.forEach((leg, i) => lines.push(...legDebug(leg, i, journey, ctx)));

  lines.push(
    '',
    '-- 5. Tarifa --',
    `perfil=${ctx.fareProfile} · usesFeeder=${journey.usesFeeder} · usaTroncal=${usesTrunk} → regla ${fareRule} = S/ ${journeyFare(journey, ctx.fareProfile).toFixed(2)}`,
    '',
    '-- 6. Modelo de tiempos (valores estimados, no publicados por ATU) --',
    `Troncal: ${TRUNK_SPEED_KMH} km/h sobre distancia en línea recta × ${ROAD_FACTOR}, +${TRUNK_DWELL_MIN} min por parada, +${SKIPPED_STATION_PENALTY_MIN} min por estación saltada`,
    `Alimentador: ${FEEDER_MIN_PER_STOP} min por parada, frecuencia ${FEEDER_HEADWAY_MIN} min`,
    'Espera con servicio activo = frecuencia / 2. Coordenadas de estaciones aproximadas.',
  );
  return lines;
}

function legDebug(leg: JourneyLeg, index: number, journey: Journey, ctx: JourneyExportContext): string[] {
  const pattern = ctx.network.patterns.find((p) => p.id === leg.patternId);
  const out = [`[${index + 1}] ${leg.code} · patrón=${leg.patternId} · tipo=${leg.kind}`];
  if (!pattern) return [...out, '    (patrón no encontrado en la red)'];

  const from = pattern.stops.indexOf(leg.fromStopId);
  const to = from + leg.intermediateStopIds.length + 1;
  const prev = journey.legs[index - 1];
  const readyRule = prev
    ? `llegada del tramo anterior ${clock(prev.alightAt)} + ${ctx.search.transferMin} min de transbordo`
    : `hora de salida pedida ${clock(ctx.departure.minute)}`;
  const boardRule = leg.waitsForServiceStart
    ? `fuera de ventana de servicio → primer bus sale del inicio del patrón y llega aquí a ${clock(leg.boardAt)}`
    : `en servicio → listo + frecuencia/2 (${pattern.headwayMin}/2 = ${round1(pattern.headwayMin / 2)} min)`;

  out.push(
    `    parada ${from + 1}→${to + 1} de ${pattern.stops.length} en el patrón · ids: ${leg.fromStopId} → ${leg.toStopId}`,
    `    listo=${clock(leg.readyAt)} (${readyRule})`,
    `    aborda=${clock(leg.boardAt)} (${boardRule})`,
    `    viaje: acumulado ${round1(pattern.cumulativeMin[from])} → ${round1(pattern.cumulativeMin[to])} min = ${round1(leg.alightAt - leg.boardAt)} min · baja=${clock(leg.alightAt)}`,
    `    frecuencia estimada=${pattern.headwayMin} min`,
    `    ventanas de servicio: ${windowsOf(pattern)}`,
  );
  const source = ctx.sourceOf(pattern.serviceId);
  if (source) out.push(`    fuente: ${source.url}${source.scheduleEstimated ? ' (horario estimado, no oficial)' : ''}`);
  return out;
}

const windowsOf = (pattern: Pattern): string => pattern.windows.map(describeWindow).join(' | ') || '—';

function toLocalIso(date: Date): string {
  const pad = (n: number): string => String(n).padStart(2, '0');
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
}
