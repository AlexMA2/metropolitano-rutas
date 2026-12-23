import { DayOfWeek, ServiceWindow, TrunkService } from '../models/transit.model';

const SRC = 'https://portal.atu.gob.pe/QR/Metropolitano/Servicios/';

const MON_FRI: readonly DayOfWeek[] = [1, 2, 3, 4, 5];
const MON_SAT: readonly DayOfWeek[] = [1, 2, 3, 4, 5, 6];
const SAT: readonly DayOfWeek[] = [6];
const SUN: readonly DayOfWeek[] = [0];
const SAT_SUN: readonly DayOfWeek[] = [6, 0];
const FRI_SAT: readonly DayOfWeek[] = [5, 6];

const w = (days: readonly DayOfWeek[], start: string, end: string): ServiceWindow => ({ days, start, end });

const NORTH_ALL = [
  'naranjal', 'izaguirre', 'pacifico', 'independencia', 'los-jazmines', 'tomas-valle',
  'el-milagro', 'honorio-delgado', 'uni', 'parque-trabajo', 'caqueta',
] as const;
const EAST_BRANCH = ['ramon-castilla', 'tacna', 'jiron-union', 'colmena', 'central'] as const;
const WEST_BRANCH = ['dos-de-mayo', 'quilca', 'espana', 'central'] as const;
const NORTH_EXTENSION = ['chimpu-ocllo', 'los-incas', 'andres-belaunde', '22-agosto', 'las-vegas', 'universidad'] as const;
const SOUTH_ALL = [
  'estadio-nacional', 'mexico', 'canada', 'javier-prado', 'canaval-moreyra', 'aramburu',
  'domingo-orue', 'angamos', 'ricardo-palma', 'benavides', '28-julio', 'plaza-flores', 'balta',
  'bulevar', 'estadio-union', 'escuela-militar', 'teran', 'rosario-villa', 'matellini',
] as const;

const reverse = (stops: readonly string[]): readonly string[] => [...stops].reverse();

const REGULAR_A = [...NORTH_ALL, ...EAST_BRANCH];
const REGULAR_B = [...NORTH_EXTENSION, ...NORTH_ALL, ...WEST_BRANCH];
const REGULAR_C = [...EAST_BRANCH, ...SOUTH_ALL];
const REGULAR_D = [...NORTH_ALL, ...WEST_BRANCH];
const EXPRESO_5 = [
  'naranjal', 'izaguirre', 'tomas-valle', 'uni', 'caqueta', 'espana', 'central', 'canada',
  'javier-prado', 'canaval-moreyra', 'angamos', 'ricardo-palma', 'plaza-flores',
];
const EXPRESO_8 = [
  'izaguirre', 'independencia', 'tomas-valle', 'uni', 'central', 'javier-prado',
  'canaval-moreyra', 'angamos', 'benavides', 'plaza-flores',
];
const LECHUCERO = [
  'naranjal', 'izaguirre', 'tomas-valle', 'uni', 'ramon-castilla', 'jiron-union', 'canada',
  'angamos', 'ricardo-palma', 'balta', 'bulevar', 'matellini',
];

/**
 * Every Corredor Metropolitano trunk service published on the ATU QR portal, with stops read
 * from each official route map and schedules from each service page.
 * Expreso 4 is not included: its map is no longer published and no station lists it.
 */
export const TRUNK_SERVICES: readonly TrunkService[] = [
  {
    id: 'regular-a', code: 'A', name: 'Regular A', kind: 'regular', color: '#0096d6', headwayMin: 6,
    sourceUrl: `${SRC}RegularA.php`,
    directions: [
      { id: 'ns', stops: REGULAR_A, windows: [w(MON_SAT, '05:00', '23:00'), w(SUN, '05:00', '22:00')] },
      { id: 'sn', stops: reverse(REGULAR_A), windows: [w(MON_SAT, '05:35', '23:00'), w(SUN, '05:35', '22:00')] },
    ],
  },
  {
    id: 'regular-b', code: 'B', name: 'Regular B', kind: 'regular', color: '#0b3d91', headwayMin: 7,
    sourceUrl: `${SRC}RegularB.php`,
    notes: ['Recorrido ampliado hasta Chimpu Ocllo (tramo norte) con la nueva estación Las Vegas.'],
    directions: [
      { id: 'ns', stops: REGULAR_B, windows: [w(MON_FRI, '10:00', '23:00'), w(SAT, '05:00', '23:00'), w(SUN, '05:00', '22:00')] },
      { id: 'sn', stops: reverse(REGULAR_B), windows: [w(MON_FRI, '10:00', '23:00'), w(SAT, '05:00', '23:00'), w(SUN, '05:00', '22:00')] },
    ],
  },
  {
    id: 'regular-c', code: 'C', name: 'Regular C', kind: 'regular', color: '#1a9e47', headwayMin: 6,
    sourceUrl: `${SRC}RegularC.php`,
    directions: [
      { id: 'ns', stops: REGULAR_C, windows: [w(MON_SAT, '05:00', '23:00'), w(SUN, '05:00', '22:00')] },
      { id: 'sn', stops: reverse(REGULAR_C), windows: [w(MON_SAT, '05:00', '23:00'), w(SUN, '05:00', '22:00')] },
    ],
  },
  {
    id: 'regular-d', code: 'D', name: 'Regular D', kind: 'regular', color: '#5b1a5f', headwayMin: 6,
    sourceUrl: `${SRC}RegularD.php`,
    notes: ['Cubre el tramo Naranjal – Central en la mañana de lunes a viernes (cuando no opera la Regular B).'],
    directions: [
      { id: 'ns', stops: REGULAR_D, windows: [w(MON_FRI, '05:00', '10:30')] },
      { id: 'sn', stops: reverse(REGULAR_D), windows: [w(MON_FRI, '05:35', '11:00')] },
    ],
  },
  {
    id: 'expreso-1', code: 'EX1', name: 'Expreso 1', kind: 'expreso', color: '#0b4ea2', headwayMin: 7,
    sourceUrl: `${SRC}X1-M.php`,
    directions: [
      {
        id: 'ns',
        stops: ['central', 'estadio-nacional', 'javier-prado', 'canaval-moreyra', 'angamos', '28-julio', 'balta', 'estadio-union', 'teran', 'matellini'],
        windows: [w(MON_FRI, '05:30', '21:00'), w(SAT_SUN, '06:30', '21:00')],
      },
      {
        id: 'sn',
        stops: ['matellini', 'teran', 'estadio-union', 'balta', 'angamos', 'canaval-moreyra', 'javier-prado', 'estadio-nacional', 'central'],
        windows: [w(MON_FRI, '05:00', '21:00'), w(SAT_SUN, '06:00', '21:00')],
      },
    ],
  },
  {
    id: 'expreso-2', code: 'EX2', name: 'Expreso 2', kind: 'expreso', color: '#1d4f91', headwayMin: 7,
    sourceUrl: `${SRC}X2-NS-M.php?p=2`,
    notes: ['De sur a norte no opera en hora punta mañana.'],
    directions: [
      { id: 'ns', stops: ['naranjal', 'canada', 'javier-prado', 'ricardo-palma', '28-julio'], windows: [w(MON_FRI, '05:00', '09:00'), w(SAT, '06:00', '09:00')] },
      { id: 'sn', stops: ['ricardo-palma', 'javier-prado', 'canada', 'naranjal'], windows: [w(MON_FRI, '17:00', '21:00'), w(SAT, '12:30', '15:30')] },
    ],
  },
  {
    id: 'expreso-3', code: 'EX3', name: 'Expreso 3', kind: 'expreso', color: '#8c7a1c', headwayMin: 8,
    sourceUrl: `${SRC}X3-M.php`,
    directions: [
      { id: 'ns', stops: ['naranjal', 'angamos', 'benavides', '28-julio'], windows: [w(MON_FRI, '05:30', '09:00'), w(SAT, '06:00', '09:00')] },
      { id: 'sn', stops: ['benavides', 'angamos', 'naranjal'], windows: [w(MON_FRI, '17:00', '21:00'), w(SAT, '12:30', '15:30')] },
    ],
  },
  {
    id: 'expreso-5', code: 'EX5', name: 'Expreso 5', kind: 'expreso', color: '#2563eb', headwayMin: 8,
    sourceUrl: `${SRC}X5.php`,
    directions: [
      { id: 'ns', stops: EXPRESO_5, windows: [w(MON_FRI, '09:00', '17:00'), w(SAT, '05:15', '20:20')] },
      { id: 'sn', stops: reverse(EXPRESO_5), windows: [w(MON_FRI, '09:00', '17:00'), w(SAT, '05:15', '20:20')] },
    ],
  },
  {
    id: 'expreso-6', code: 'EX6', name: 'Expreso 6', kind: 'expreso', color: '#4b4b4b', headwayMin: 8,
    sourceUrl: `${SRC}X6.php`,
    directions: [
      {
        id: 'ns',
        stops: ['izaguirre', 'independencia', 'central', 'javier-prado', 'canaval-moreyra', 'angamos', 'benavides'],
        windows: [w(MON_FRI, '05:30', '10:00')],
      },
    ],
  },
  {
    id: 'expreso-7', code: 'EX7', name: 'Expreso 7', kind: 'expreso', color: '#7a1f1f', headwayMin: 8,
    sourceUrl: `${SRC}X7.php`,
    directions: [
      { id: 'ns', stops: ['tomas-valle', 'central', 'javier-prado', 'canaval-moreyra', 'angamos'], windows: [w(MON_FRI, '05:30', '09:00')] },
    ],
  },
  {
    id: 'expreso-8', code: 'EX8', name: 'Expreso 8', kind: 'expreso', color: '#1e40af', headwayMin: 8,
    sourceUrl: `${SRC}X8.php`,
    directions: [
      { id: 'ns', stops: EXPRESO_8, windows: [w(MON_FRI, '17:00', '20:20')] },
      { id: 'sn', stops: reverse(EXPRESO_8), windows: [w(MON_FRI, '17:00', '21:00')] },
    ],
  },
  {
    id: 'expreso-9', code: 'EX9', name: 'Expreso 9', kind: 'expreso', color: '#1e3a8a', headwayMin: 8,
    sourceUrl: `${SRC}EX9-NS.php`,
    directions: [
      { id: 'ns', stops: ['uni', 'caqueta', 'canada', 'canaval-moreyra', 'angamos', 'benavides'], windows: [w(MON_FRI, '05:30', '09:00')] },
      {
        id: 'sn',
        stops: ['plaza-flores', 'benavides', 'angamos', 'canaval-moreyra', 'javier-prado', 'central', 'espana', 'caqueta', 'uni'],
        windows: [w(MON_FRI, '05:30', '09:00')],
      },
    ],
  },
  {
    id: 'expreso-10', code: 'EX10', name: 'Expreso 10', kind: 'expreso', color: '#2f9e77', headwayMin: 8,
    sourceUrl: `${SRC}X10.php`,
    directions: [
      { id: 'ns', stops: ['naranjal', 'caqueta', ...EAST_BRANCH], windows: [w(MON_FRI, '06:00', '09:00')] },
    ],
  },
  {
    id: 'expreso-11', code: 'EX11', name: 'Expreso 11', kind: 'expreso', color: '#0b4ea2', headwayMin: 8,
    sourceUrl: `${SRC}EX11-NS.php`,
    directions: [
      {
        id: 'ns',
        stops: ['los-incas', 'andres-belaunde', '22-agosto', 'las-vegas', 'universidad', 'pacifico', 'central'],
        windows: [w(MON_FRI, '05:00', '10:00')],
      },
      {
        id: 'sn',
        stops: ['central', 'naranjal', 'universidad', 'las-vegas', '22-agosto', 'andres-belaunde', 'los-incas'],
        windows: [w(MON_FRI, '05:45', '10:00')],
      },
    ],
  },
  {
    id: 'expreso-12', code: 'EX12', name: 'Expreso 12', kind: 'expreso', color: '#6b7280', headwayMin: 8,
    sourceUrl: `${SRC}X12.php`,
    directions: [
      {
        id: 'ns',
        stops: ['central', 'estadio-nacional', 'javier-prado', 'canaval-moreyra', 'angamos', 'benavides'],
        windows: [w(MON_FRI, '05:45', '10:00')],
      },
    ],
  },
  {
    id: 'expreso-13', code: 'EX13', name: 'Expreso 13', kind: 'expreso', color: '#0b4ea2', headwayMin: 8,
    sourceUrl: `${SRC}EX13-NS.php`,
    directions: [
      { id: 'ns', stops: ['chimpu-ocllo', 'andres-belaunde', 'uni', 'central'], windows: [w(MON_FRI, '05:00', '10:00')] },
      { id: 'sn', stops: ['central', 'los-incas', 'chimpu-ocllo'], windows: [w(MON_FRI, '05:50', '10:00')] },
    ],
  },
  {
    id: 'super-expreso', code: 'SX', name: 'Súper Expreso', kind: 'superexpreso', color: '#8fae1b', headwayMin: 8,
    sourceUrl: `${SRC}SX-M.php`,
    directions: [
      {
        id: 'ns',
        stops: ['naranjal', 'canaval-moreyra', 'aramburu', 'angamos', 'benavides', '28-julio'],
        windows: [w(MON_FRI, '05:30', '09:00'), w(SAT, '06:00', '09:00')],
      },
      { id: 'sn', stops: ['aramburu', 'canaval-moreyra', 'naranjal'], windows: [w(MON_FRI, '17:00', '21:00')] },
    ],
  },
  {
    id: 'super-expreso-norte', code: 'SXN', name: 'Súper Expreso Norte', kind: 'superexpreso', color: '#143d8c', headwayMin: 7,
    sourceUrl: `${SRC}SXN-NS-M.php`,
    directions: [
      {
        id: 'ns',
        stops: ['naranjal', 'dos-de-mayo', 'quilca', 'espana', 'central'],
        windows: [w(MON_FRI, '05:00', '10:00'), w(MON_FRI, '16:30', '20:30')],
      },
      {
        id: 'sn',
        stops: ['central', 'espana', 'quilca', 'dos-de-mayo', 'naranjal'],
        windows: [w(MON_FRI, '05:30', '10:00'), w(MON_FRI, '17:00', '21:00')],
      },
    ],
  },
  {
    id: 'super-expreso-norte-22', code: 'SXN-22', name: 'Súper Expreso Norte (desde 22 de Agosto)', kind: 'superexpreso',
    color: '#143d8c', headwayMin: 10, extendsServiceId: 'super-expreso-norte',
    sourceUrl: `${SRC}SXN22.php`,
    notes: ['Variante escalonada: algunos SXN inician más al norte, en 22 de Agosto, solo de norte a sur.'],
    directions: [
      {
        id: 'ns',
        stops: ['22-agosto', 'las-vegas', 'universidad', 'naranjal', 'dos-de-mayo', 'quilca', 'espana', 'central'],
        windows: [w(MON_FRI, '06:00', '08:30')],
      },
    ],
  },
  {
    id: 'lechucero', code: 'L', name: 'Lechucero', kind: 'nocturno', color: '#374151', headwayMin: 20,
    sourceUrl: `${SRC}Lechucero.php`,
    notes: ['Servicio nocturno: viernes y sábado desde las 11:30 p. m. hasta las 4:00 a. m. del día siguiente.'],
    directions: [
      { id: 'ns', stops: LECHUCERO, windows: [w(FRI_SAT, '23:30', '04:00')] },
      { id: 'sn', stops: reverse(LECHUCERO), windows: [w(FRI_SAT, '23:30', '04:00')] },
    ],
  },
];

/** Services that the ATU portal still links but whose data is no longer published. */
export const UNAVAILABLE_SERVICES: readonly { readonly code: string; readonly reason: string }[] = [
  { code: 'EX4', reason: 'Expreso 4 (Naranjal – Plaza de Flores, sábados): su mapa ya no está publicado y ninguna estación lo lista.' },
  { code: 'Playero', reason: 'Servicio de temporada de verano; sus paradas no están publicadas como texto.' },
];
