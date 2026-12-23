import { ServiceKind } from '../models/transit.model';
import { BusCrowdLevel, DayType, DemandPeriod, StationDemand, StationQueueLevel, StationZone } from '../models/crowding.model';

/**
 * Demand model for crowding estimates.
 *
 * ATU does not publish boardings per station and hour (checked 2026-12-21: no open dataset). The
 * figures below combine the few published numbers with estimates; they are tuned so the model
 * reproduces what ATU and the press have reported:
 * - Central: ~23,000 passengers a day, ~3,300 in the peak hour; waits of up to an hour (La República, Aug 2026).
 * - Lima Norte expresos: queue waits of 23–31 min in 2026 (SXN, EX2, EX11 at Naranjal / Los Incas; ATU via RPP, Jun 2026).
 * - Ampliación norte (Dec 2023–Jan 2024): Los Incas 325,187 validations a month, Andrés Belaunde 129,531,
 *   22 de Agosto 56,160, Universidad 27,028 (ATU via Andina / El Peruano).
 * - Canaval y Moreyra: over 16,000 passengers a day (Peru21, 2019).
 * - Whole system: over 500,000 passengers a day (ATU).
 */
export const CROWDING_SOURCES: readonly { readonly label: string; readonly url: string }[] = [
  { label: 'ATU vía RPP: esperas de hasta 31 min en expresos de Lima Norte (2026)', url: 'https://rpp.pe/peru/actualidad/atu-registro-esperas-de-hasta-31-minutos-para-abordar-expresos-del-metropolitano-en-lima-norte-noticia-1694204' },
  { label: 'La República: Estación Central, 23 mil pasajeros al día (2026)', url: 'https://larepublica.pe/sociedad/2026/08/28/estacion-central-del-metropolitano-al-limite-pasajeros-esperan-hasta-una-hora-por-buses-y-pronto-llegara-la-linea-2-467883' },
  { label: 'ATU vía El Peruano: validaciones de la ampliación norte (2024)', url: 'https://www.elperuano.pe/noticia/234759' },
  { label: 'Andina: bus articulado de 164 pasajeros, 47 sentados (2024)', url: 'https://andina.pe/agencia/noticia-estas-caracteristicas-tiene-nueva-flota-buses-del-metropolitano-997966.aspx' },
];

/** Articulated trunk bus (ATU, 2024): 164 passengers, 47 of them seated. */
export const BUS_CAPACITY = 164;
export const BUS_SEATS = 47;

/** When a full bus arrives, a few people still squeeze in ("only 3 people board per bus"). */
export const MIN_BOARDING_ON_FULL_BUS = 3;
/** Cap for "buses you let pass": past this the queue is simply very slow. */
export const MAX_BUSES_TO_BOARD = 6;

/** Upper bound (passengers on board) of each bus level; anything above the last one is `crowded`. */
export const BUS_LEVEL_LIMITS: readonly { readonly level: BusCrowdLevel; readonly maxOnBoard: number }[] = [
  { level: 'almost-empty', maxOnBoard: Math.round(BUS_SEATS * 0.6) },
  { level: 'seated', maxOnBoard: BUS_SEATS + 15 },
  { level: 'standing', maxOnBoard: Math.round(BUS_CAPACITY * 0.8) },
];

/** Fewer people than this waiting for one bus counts as an almost-empty platform. */
export const QUIET_QUEUE_MAX = 12;

export const BUS_LEVEL_ORDER: readonly BusCrowdLevel[] = ['almost-empty', 'seated', 'standing', 'crowded'];
export const QUEUE_LEVEL_ORDER: readonly StationQueueLevel[] = ['almost-empty', 'quick', 'slow'];

/** Discomfort per riding minute at each bus level (used to rank journeys). */
export const BUS_LEVEL_DISCOMFORT: Readonly<Record<BusCrowdLevel, number>> = {
  'almost-empty': 0,
  seated: 0.05,
  standing: 0.3,
  crowded: 0.7,
};

export const BUS_LEVEL_LABELS: Readonly<Record<BusCrowdLevel, string>> = {
  'almost-empty': 'Casi vacío',
  seated: 'Asientos ocupados',
  standing: 'Gente de pie',
  crowded: 'Muy lleno',
};

export const QUEUE_LEVEL_LABELS: Readonly<Record<StationQueueLevel, string>> = {
  'almost-empty': 'Casi vacía',
  quick: 'Cola rápida',
  slow: 'Cola lenta',
};

/**
 * Estimated weekday boardings per station. Stations with `source` use published figures; the rest
 * are estimates by role (terminals with feeders and transfer stations are the busiest).
 */
export const STATION_DEMAND: Readonly<Record<string, StationDemand>> = {
  // Ampliación norte
  'chimpu-ocllo': { dailyBoardings: 9000, zone: 'north' },
  'los-incas': { dailyBoardings: 11000, zone: 'north', source: 'ATU: 325,187 validaciones en un mes (2024)' },
  'andres-belaunde': { dailyBoardings: 4300, zone: 'north', source: 'ATU: 129,531 validaciones en un mes (2024)' },
  '22-agosto': { dailyBoardings: 1900, zone: 'north', source: 'ATU: 56,160 validaciones en un mes (2024)' },
  'las-vegas': { dailyBoardings: 2000, zone: 'north' },
  universidad: { dailyBoardings: 900, zone: 'north', source: 'ATU: 27,028 validaciones en un mes (2024)' },
  // Tramo norte
  naranjal: { dailyBoardings: 60000, zone: 'north' },
  izaguirre: { dailyBoardings: 16000, zone: 'north' },
  pacifico: { dailyBoardings: 9000, zone: 'north' },
  independencia: { dailyBoardings: 10000, zone: 'north' },
  'los-jazmines': { dailyBoardings: 8000, zone: 'north' },
  'tomas-valle': { dailyBoardings: 15000, zone: 'north' },
  'el-milagro': { dailyBoardings: 7000, zone: 'north' },
  'honorio-delgado': { dailyBoardings: 6000, zone: 'north' },
  uni: { dailyBoardings: 14000, zone: 'north' },
  'parque-trabajo': { dailyBoardings: 7000, zone: 'north' },
  caqueta: { dailyBoardings: 13000, zone: 'north' },
  // Centro de Lima
  'ramon-castilla': { dailyBoardings: 9000, zone: 'center' },
  tacna: { dailyBoardings: 12000, zone: 'center' },
  'jiron-union': { dailyBoardings: 9000, zone: 'center' },
  colmena: { dailyBoardings: 10000, zone: 'center' },
  'dos-de-mayo': { dailyBoardings: 9000, zone: 'center' },
  quilca: { dailyBoardings: 8000, zone: 'center' },
  espana: { dailyBoardings: 9000, zone: 'center' },
  central: { dailyBoardings: 23000, zone: 'center', source: 'ATU: ~23,000 al día, ~3,300 en hora punta (2026)' },
  // San Isidro – Miraflores
  'estadio-nacional': { dailyBoardings: 8000, zone: 'core' },
  mexico: { dailyBoardings: 7000, zone: 'core' },
  canada: { dailyBoardings: 9000, zone: 'core' },
  'javier-prado': { dailyBoardings: 15000, zone: 'core' },
  'canaval-moreyra': { dailyBoardings: 16000, zone: 'core', source: 'Más de 16,000 al día (2019)' },
  aramburu: { dailyBoardings: 9000, zone: 'core' },
  'domingo-orue': { dailyBoardings: 6000, zone: 'core' },
  angamos: { dailyBoardings: 15000, zone: 'core' },
  'ricardo-palma': { dailyBoardings: 11000, zone: 'core' },
  benavides: { dailyBoardings: 12000, zone: 'core' },
  '28-julio': { dailyBoardings: 8000, zone: 'core' },
  // Barranco – Chorrillos
  'plaza-flores': { dailyBoardings: 9000, zone: 'south' },
  balta: { dailyBoardings: 8000, zone: 'south' },
  bulevar: { dailyBoardings: 7000, zone: 'south' },
  'estadio-union': { dailyBoardings: 8000, zone: 'south' },
  'escuela-militar': { dailyBoardings: 7000, zone: 'south' },
  teran: { dailyBoardings: 9000, zone: 'south' },
  'rosario-villa': { dailyBoardings: 7000, zone: 'south' },
  matellini: { dailyBoardings: 32000, zone: 'south' },
};

/** Share of a day's boardings that happen in each hour (index 0 = 00:00–00:59). */
export const HOURLY_SHARE: Readonly<Record<DayType, readonly number[]>> = {
  weekday: [
    0.001, 0.0005, 0, 0, 0.001, 0.035, 0.085, 0.1, 0.085, 0.06, 0.045, 0.04,
    0.042, 0.045, 0.043, 0.045, 0.055, 0.075, 0.085, 0.068, 0.045, 0.025, 0.012, 0.004,
  ],
  saturday: [
    0.002, 0.001, 0, 0, 0.001, 0.02, 0.045, 0.065, 0.075, 0.075, 0.072, 0.07,
    0.07, 0.068, 0.062, 0.058, 0.056, 0.056, 0.055, 0.048, 0.035, 0.022, 0.012, 0.004,
  ],
  sunday: [
    0.002, 0.001, 0, 0, 0, 0.012, 0.025, 0.04, 0.055, 0.065, 0.072, 0.075,
    0.075, 0.072, 0.07, 0.068, 0.068, 0.067, 0.062, 0.055, 0.042, 0.028, 0.014, 0.004,
  ],
};

/** A day's total demand compared with a weekday. */
export const DAY_TYPE_FACTOR: Readonly<Record<DayType, number>> = { weekday: 1, saturday: 0.6, sunday: 0.38 };

/** Weekday hours (start hour) of each peak; everything else, and weekends, is off-peak. */
export const PEAK_HOURS: Readonly<Record<Exclude<DemandPeriod, 'off-peak'>, readonly number[]>> = {
  'am-peak': [5, 6, 7, 8, 9],
  'pm-peak': [16, 17, 18, 19, 20],
};

/**
 * Multiplies a station's boardings by period: homes empty out in the morning, work areas in the
 * evening. Keeps each station's daily total roughly unchanged.
 */
export const ZONE_PERIOD_FACTOR: Readonly<Record<StationZone, Readonly<Record<DemandPeriod, number>>>> = {
  north: { 'am-peak': 1.35, 'pm-peak': 0.65, 'off-peak': 1 },
  south: { 'am-peak': 1.35, 'pm-peak': 0.65, 'off-peak': 1 },
  center: { 'am-peak': 0.6, 'pm-peak': 1.5, 'off-peak': 1 },
  core: { 'am-peak': 0.55, 'pm-peak': 1.5, 'off-peak': 1 },
};

/** Share of a station's boardings heading north → south (the rest go south → north). */
export const NORTHBOUND_SOUTH_SHARE: Readonly<Record<StationZone, Readonly<Record<DemandPeriod, number>>>> = {
  north: { 'am-peak': 0.9, 'pm-peak': 0.5, 'off-peak': 0.65 },
  center: { 'am-peak': 0.65, 'pm-peak': 0.4, 'off-peak': 0.5 },
  core: { 'am-peak': 0.5, 'pm-peak': 0.4, 'off-peak': 0.5 },
  south: { 'am-peak': 0.12, 'pm-peak': 0.5, 'off-peak': 0.4 },
};

/** How strongly each zone attracts trips (where people get off), by period. */
export const ZONE_ATTRACTION: Readonly<Record<StationZone, Readonly<Record<DemandPeriod, number>>>> = {
  north: { 'am-peak': 0.4, 'pm-peak': 2.5, 'off-peak': 1 },
  center: { 'am-peak': 2.5, 'pm-peak': 0.9, 'off-peak': 1.5 },
  core: { 'am-peak': 3, 'pm-peak': 0.7, 'off-peak': 1.3 },
  south: { 'am-peak': 0.4, 'pm-peak': 2.2, 'off-peak': 1 },
};

/**
 * How much more riders prefer a service over a regular bus when several stop at the same station
 * (expresses skip stations, so people queue for them). Explains the long expreso queues ATU measured.
 */
export const SERVICE_APPEAL: Readonly<Record<ServiceKind, number>> = {
  regular: 1,
  expreso: 1.6,
  superexpreso: 2.6,
  nocturno: 1,
  alimentador: 1,
};
