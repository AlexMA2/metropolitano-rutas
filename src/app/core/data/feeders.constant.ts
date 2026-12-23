import { DayOfWeek, FeederRoute, ServiceWindow } from '../models/transit.model';

const SRC = 'https://portal.atu.gob.pe/QR/Alimentadores/';

const MON_FRI: readonly DayOfWeek[] = [1, 2, 3, 4, 5];
const MON_SAT: readonly DayOfWeek[] = [1, 2, 3, 4, 5, 6];
const SAT: readonly DayOfWeek[] = [6];
const SUN: readonly DayOfWeek[] = [0];

const w = (days: readonly DayOfWeek[], start: string, end: string): ServiceWindow => ({ days, start, end });

/** Most feeders: terminal → last stop 5:30 a. m. – 12:00 a. m. (Sun until 11 p. m.). */
const OUT_STD = [w(MON_SAT, '05:30', '24:00'), w(SUN, '05:30', '23:00')];
const OUT_0545 = [w(MON_SAT, '05:45', '24:00'), w(SUN, '05:45', '23:00')];
const OUT_0500 = [w(MON_SAT, '05:00', '24:00'), w(SUN, '05:00', '23:00')];
/** Most feeders: last stop → terminal 5:00 a. m. – 11:30 p. m. (Sun until 10:30 p. m.). */
const IN_STD = [w(MON_SAT, '05:00', '23:30'), w(SUN, '05:00', '22:30')];
/** Feeders that only run off-peak on weekdays (an express variant runs in the peaks). */
const OUT_OFFPEAK = [w(MON_FRI, '09:00', '17:00'), w(MON_FRI, '21:00', '24:00'), w(SAT, '06:00', '24:00'), w(SUN, '06:00', '23:00')];
const IN_OFFPEAK = [w(MON_FRI, '09:00', '17:00'), w(MON_FRI, '21:00', '23:30'), w(SAT, '05:00', '23:30'), w(SUN, '05:00', '22:30')];

const rev = (stops: readonly string[]): readonly string[] => [...stops].reverse();

const BERTELLO = [
  'Unger', 'Hospital Los Olivos', 'Marcará', 'Las Palmeras', 'Universitaria', 'Huandoy',
  'Portales de Naranjal', 'Santo Domingo', 'Jardines de Naranjal', 'Los Alisos', 'Los Olivos',
  'Izaguirre', 'Dominicos', 'Pacasmayo', 'Bertello', 'Los Pinos',
];
const SAN_JUAN_DE_DIOS = [
  'Chimpu Ocllo', 'Mercado Frontera', 'Chany', 'Paradero 39', 'Paradero Q', 'Paradero U', 'Calle 5',
  'Salamanca', 'Edén', 'Rinconada', 'Esmeralda', 'Santa Rosa', 'San Pedro', 'Cooperativa', 'El Pino',
  'San Antonio', 'Lark', 'Haras', 'Condominio Real', 'Casuarinas', 'Maestro', 'Polos',
];
const NARANJAL = [
  'Marcará', 'Las Palmeras', 'Universitaria', 'Huandoy', 'Portales de Naranjal', 'Jircan',
  'Las Américas', 'Pacasmayo', 'Central', 'Paramonga',
];

/**
 * Corredor Metropolitano feeder routes (alimentadores) with the stops and schedules published
 * on each feeder page of the ATU QR portal. Only the regular variant of each feeder is modelled.
 */
export const FEEDERS: readonly FeederRoute[] = [
  // ---------- Sur (Terminal Matellini) ----------
  {
    id: 'america', code: 'AS-07', name: 'América', zone: 'Sur (Matellini)', terminalId: 'matellini',
    sourceUrl: `${SRC}AlimentadoresSur/America/`,
    outbound: ['Óvalo La Curva', 'Guardia Peruana', 'El Sol', 'Paradero C', 'Los Naranjos', 'Calle 3', 'Velasco Alvarado', 'Santa Rosa', 'Mártir Olaya', 'Mártires', 'Unión', 'Panamericana'],
    inbound: ['Paradero E', 'Unión', 'Mártires', 'Micaela Bastidas', 'Unanue', 'Velasco Alvarado', 'Vista Alegre', 'Los Naranjos', 'Paradero B', 'Los Meteoros', 'Guardia Peruana', 'Óvalo La Curva'],
    outboundWindows: OUT_STD, inboundWindows: IN_STD,
  },
  {
    id: 'cedros-de-villa', code: 'AS-02', name: 'Cedros de Villa', zone: 'Sur (Matellini)', terminalId: 'matellini',
    sourceUrl: `${SRC}AlimentadoresSur/CedrosDeVilla/`,
    outbound: ['Huaylas', 'Alameda Sur', 'Los Pinos', 'Plaza Vea', 'Las Camelias', 'Cedros de Villa', 'Ballestas', 'Isla Española'],
    inbound: ['Isla Española', 'Aruba', 'Las Tortugas', 'Cedros de Villa', 'San Lorenzo', 'Plaza Vea', 'Machupicchu', '10 de Noviembre', 'Santa Anita'],
    outboundWindows: OUT_STD, inboundWindows: IN_STD,
  },
  {
    id: 'villa-el-salvador', code: 'AS-04', name: 'Villa El Salvador', zone: 'Sur (Matellini)', terminalId: 'matellini',
    sourceUrl: `${SRC}AlimentadoresSur/VillaElSalvador/`,
    scheduleEstimated: true,
    notes: ['La página oficial no publica horario: se usa el horario típico de alimentadores.'],
    outbound: ['Confraternidad', 'Pantanos de Villa', 'Santa Rosa', 'Panamericana Sur', 'Almacenes', 'Villa Panamericana', 'Pastor Sevilla', 'Micaela Bastidas', 'Álamos', 'Velasco Alvarado', 'César Vallejo', 'José Carlos Mariátegui', '200 Millas', 'Parque Zonal Huáscar'],
    inbound: ['Parque Zonal Huáscar', 'José Carlos Mariátegui', 'César Vallejo', 'Velasco Alvarado', 'Álamos', 'Micaela Bastidas', 'Pastor Sevilla', 'Villa Panamericana', 'Almacenes', 'Panamericana Sur', 'Santa Rosa', 'Pantanos de Villa', 'Lavalle'],
    outboundWindows: OUT_STD, inboundWindows: IN_STD,
  },
  // ---------- Norte (Terminal Naranjal) ----------
  {
    id: 'naranjal', code: 'AN', name: 'Naranjal', zone: 'Norte (Naranjal)', terminalId: 'naranjal',
    sourceUrl: `${SRC}AlimentadoresNorte/Naranjal/`,
    outbound: NARANJAL, inbound: rev(NARANJAL),
    outboundWindows: OUT_0500, inboundWindows: OUT_0500,
  },
  {
    id: 'antunez-de-mayolo', code: 'AN-17', name: 'Antúnez de Mayolo', zone: 'Norte (Naranjal)', terminalId: 'naranjal',
    sourceUrl: `${SRC}AlimentadoresNorte/AntunezDeMayolo/`,
    outbound: ['Galeano', 'Las Palmeras', 'Amarantos', 'Telefónica', 'Plaza Vea', 'Mercado Covida', 'Universitaria', 'San Francisco', '12 de Octubre', 'Puente Camote', 'Alcides Vigo', 'Coopip', 'Nísperos'],
    inbound: ['Nísperos', 'Coopip', 'Santa Rosa', 'Puente Camote', '12 de Octubre', 'San Francisco', 'Río Santa', 'Telefónica', 'Mercado Covida', 'Plaza Vea', 'Acacias', 'Amarantos', 'Las Palmeras', 'Galeano'],
    outboundWindows: OUT_STD, inboundWindows: IN_STD,
  },
  {
    id: 'belaunde', code: 'AN-07', name: 'Belaunde', zone: 'Norte (Naranjal)', terminalId: 'naranjal',
    sourceUrl: `${SRC}AlimentadoresNorte/Belaunde/`,
    notes: ['También tiene variantes Expreso mañana y Expreso noche (no modeladas).'],
    outbound: ['La Merced', 'Politécnico', 'Correo', 'Colegio Israel', 'Banco de la Nación', 'Cipreses', 'San Martín', '1 de Mayo', 'Larco Herrera', 'San Pablo', 'Huáscar', '3 de Octubre'],
    inbound: ['3 de Octubre', 'Talara', 'Carabayllo', 'San Pablo', 'Larco Herrera', '1 de Mayo', 'San Martín', 'Cipreses', 'Belaunde', 'Banco de la Nación', 'Puno', 'Correo', 'Politécnico', 'La Merced'],
    outboundWindows: OUT_STD, inboundWindows: IN_STD,
  },
  {
    id: 'bertello', code: 'AN-14', name: 'Bertello', zone: 'Norte (Naranjal)', terminalId: 'naranjal',
    sourceUrl: `${SRC}AlimentadoresNorte/Bertello/`,
    outbound: BERTELLO, inbound: rev(BERTELLO),
    outboundWindows: OUT_STD, inboundWindows: IN_STD,
  },
  {
    id: 'carabayllo-naranjal', code: 'AN-09', name: 'Carabayllo (desde Naranjal)', zone: 'Norte (Naranjal)', terminalId: 'naranjal',
    sourceUrl: `${SRC}AlimentadoresNorte/Carabayllo/`,
    notes: ['De lunes a viernes solo opera fuera de hora punta.'],
    outbound: ['Cueto Fernandini', 'España', 'Santa Rosa', 'Belaunde', 'La Pascana', 'Miguel Grau (Velasco)', 'Fe y Alegría', 'Hospital', 'San Felipe', 'Santa Isabel', 'Chimpu Ocllo', 'La Flor', 'Caudivilla', 'Manco Cápac (Merino)', 'José Pardo', 'Villa Esperanza', 'Ciro Alegría', 'La Cumbre', 'Augusto B. Leguía', 'Plaza El Progreso', 'Lenin'],
    inbound: ['Lenin', 'Plaza El Progreso', 'Túpac Amaru', 'Augusto B. Leguía', 'La Cumbre', 'Ciro Alegría', 'Cedros', 'Villa Esperanza', 'José Pardo', 'Manco Cápac (Merino)', 'Caudivilla', 'La Flor', 'Chimpu Ocllo', 'Santa Isabel', 'San Felipe', 'San Carlos', 'Hospital', 'Fe y Alegría', 'Miguel Grau (Velasco)', 'La Pascana', 'Belaunde', 'Reniec', 'España', 'Mega 80'],
    outboundWindows: OUT_OFFPEAK, inboundWindows: IN_OFFPEAK,
  },
  {
    id: 'collique-naranjal', code: 'AN-04', name: 'Collique (desde Naranjal)', zone: 'Norte (Naranjal)', terminalId: 'naranjal',
    sourceUrl: `${SRC}AlimentadoresNorte/Collique/`,
    notes: ['De lunes a viernes solo opera fuera de hora punta.'],
    outbound: ['La Merced', 'Correo', 'España', 'Colegio Israel', 'Santa Rosa', 'Banco de la Nación', 'Belaunde', 'Mercado Chacra Cerro', 'La Pascana', 'Cáceres (Jamaica)', 'Miguel Grau (Velasco)', 'Francisco Bolognesi', 'Fe y Alegría', 'Sánchez Cerro', 'Julio C. Tello', 'Cerro de Pasco', 'Ramón Castilla', 'Andahuaylas', 'Piura', 'Francisco de Zela'],
    inbound: ['Francisco de Zela', 'Piura', 'Alcides Carrión', 'Ramón Castilla', 'Arica', 'Julio C. Tello', 'Sánchez Cerro', 'Fe y Alegría', 'Grifo Año Nuevo', 'Miguel Grau (Velasco)', 'Cáceres (Jamaica)', 'La Pascana', 'Mercado Chacra Cerro', 'Belaunde', 'Banco de la Nación', 'Reniec', 'Puno', 'España', 'Correo', 'La Merced'],
    outboundWindows: OUT_OFFPEAK, inboundWindows: IN_OFFPEAK,
  },
  {
    id: 'izaguirre', code: 'AN-18', name: 'Izaguirre', zone: 'Norte (Naranjal)', terminalId: 'naranjal',
    sourceUrl: `${SRC}AlimentadoresNorte/Izaguirre/`,
    outbound: ['Daniel Fernández', 'Santos Chocano', 'Las Palmeras', 'El Amargón', 'Estibina', 'San Francisco', '12 de Octubre', 'Santa Rosa'],
    inbound: ['Santa Rosa', '12 de Octubre', 'San Francisco', 'Universitaria', 'Estibina', 'Conococha', 'Mayolo', 'Santos Chocano', 'Ignacio Merino', 'Plaza Vea', 'Túpac Amaru'],
    outboundWindows: OUT_STD, inboundWindows: IN_STD,
  },
  {
    id: 'la-ensenada', code: 'AN-13', name: 'La Ensenada', zone: 'Norte (Naranjal)', terminalId: 'naranjal',
    sourceUrl: `${SRC}AlimentadoresNorte/LaEnsenada/`,
    notes: ['Solo opera en horas punta de lunes a sábado.'],
    outbound: ['Hospital Los Olivos', 'Tres Postes', 'Universitaria', 'Santa Elvira', 'Huandoy', 'San Martín', 'Los Rosales', '2 de Octubre', 'Los Portales', 'Cordialidad', 'Honradez', 'Calle 27', 'Parque Los Portales', 'Alborada', 'Rosedal', 'Comisaría', 'Palmeras', 'Conquistadores', 'Calle 5'],
    inbound: ['Calle 5', '23 de Agosto', 'Botica', 'El Rosedal', 'Las Granadas', 'Alborada', 'Parque Los Portales', 'Calle 2', 'Honradez', 'Los Próceres', 'Los Portales', '2 de Octubre', 'Los Rosales', 'San Martín', 'Central', 'Santa Elvira', 'Universitaria', 'Tres Postes', 'Marañón', 'Hospital Los Olivos'],
    outboundWindows: [w(MON_SAT, '05:45', '08:15'), w(MON_SAT, '17:00', '21:00')],
    inboundWindows: [w(MON_SAT, '05:00', '09:00'), w(MON_SAT, '18:00', '21:30')],
  },
  {
    id: 'los-alisos', code: 'AN-15', name: 'Los Alisos', zone: 'Norte (Naranjal)', terminalId: 'naranjal',
    sourceUrl: `${SRC}AlimentadoresNorte/LosAlisos/`,
    outbound: ['Maracuyá', 'Galeano', 'Las Palmeras', 'El Naranjal', 'Universitaria', 'Girasoles', 'Huandoy', 'Las Malvas', 'Avenida C'],
    inbound: ['Avenida C', 'El Rosario', 'Huandoy', 'Avenida A', 'Universitaria', 'El Naranjal', 'Las Palmeras', 'Galeano', 'Maracuyá'],
    outboundWindows: OUT_STD, inboundWindows: IN_STD,
  },
  {
    id: 'los-olivos', code: 'AN-16', name: 'Los Olivos', zone: 'Norte (Naranjal)', terminalId: 'naranjal',
    sourceUrl: `${SRC}AlimentadoresNorte/LosOlivos/`,
    outbound: ['Jade', 'Calle 9', 'Calle 3', 'Avenida B', 'Santa Rosa', 'Calle 2'],
    inbound: ['Canta', 'Santa Rosa', 'Avenida B', 'Kodak', 'Calle 9', 'Jade'],
    outboundWindows: OUT_STD, inboundWindows: IN_STD,
  },
  {
    id: 'milagro-de-jesus', code: 'AN-08', name: 'Milagro de Jesús', zone: 'Norte (Naranjal)', terminalId: 'naranjal',
    sourceUrl: `${SRC}AlimentadoresNorte/MilagroDeJesus/`,
    notes: ['También tiene variantes Expreso mañana y Expreso noche (no modeladas).'],
    outbound: ['Politécnico', 'Cueto Fernandini', 'Santa Rosa', 'Banco de la Nación', 'Belaunde', 'Mercado Chacra Cerro', 'La Pascana', 'Cáceres (Jamaica)', 'Miguel Grau (Velasco)', 'Francisco Bolognesi', 'Fe y Alegría', 'José Olaya', 'Sánchez Cerro', 'Huascarán', 'Julio C. Tello', 'Cañete', 'Santa Rosa (Cañete)', 'San Pedro'],
    inbound: ['San Pedro', 'San Miguel', 'Santa Clara', 'Arnaldo Márquez', 'Revolución', 'La Mar', 'Sánchez Cerro', 'Jorge Chávez', 'Fe y Alegría', 'Grifo Año Nuevo', 'Miguel Grau (Velasco)', 'Cáceres (Jamaica)', 'La Pascana', 'Mercado Chacra Cerro', 'Banco de la Nación', 'Reniec', 'Mega 80', 'Politécnico'],
    outboundWindows: OUT_0545, inboundWindows: IN_STD,
  },
  {
    id: 'payet', code: 'AN-05', name: 'Payet', zone: 'Norte (Naranjal)', terminalId: 'naranjal',
    sourceUrl: `${SRC}AlimentadoresNorte/Payet/`,
    outbound: ['Huáscar', 'Calle 3', 'Río Sapi', 'Antisuyo', 'J. G. Condorcanqui', 'Posta', 'Progreso', 'Alca', 'Real Felipe', '4 de Noviembre'],
    inbound: ['4 de Noviembre', 'José Olaya', 'Huaytapampa', 'Progreso', 'Posta', 'Calle Marco', 'Calle 17', 'Huamachuco', 'Calle 1', 'Túpac Amaru'],
    outboundWindows: OUT_STD, inboundWindows: IN_STD,
  },
  {
    id: 'puente-piedra', code: 'AN-12', name: 'Puente Piedra', zone: 'Norte (Naranjal)', terminalId: 'naranjal',
    sourceUrl: `${SRC}AlimentadoresNorte/PuentePiedra/`,
    notes: ['Paraderos Tres Ruedas y Cementerio (solo domingos) deshabilitados temporalmente.'],
    outbound: ['Yanbal', 'Prolima', 'Acobamba', 'Shangri-la', 'Establo', 'Famesa', 'Rosa Luz', 'Tottus'],
    inbound: ['Tottus', 'Rosa Luz', 'Famesa', 'Establo', 'Shangri-la', 'Acobamba', 'Prolima', 'Primera de Pro', 'Yanbal'],
    outboundWindows: [w(MON_SAT, '06:00', '24:00'), w(SUN, '05:45', '23:00')], inboundWindows: IN_STD,
  },
  {
    id: 'puno', code: 'AN-06', name: 'Puno', zone: 'Norte (Naranjal)', terminalId: 'naranjal',
    sourceUrl: `${SRC}AlimentadoresNorte/Puno/`,
    outbound: ['La Cincuenta', 'La Merced', 'Politécnico', 'Cueto Fernandini', 'Correo', 'España', 'Edelnor', 'Lima', 'Piura', 'La Habana', 'Progreso', 'Vallejo'],
    inbound: ['Vallejo', '24 de Agosto', 'La Habana', 'Piura', 'Lima', 'Túpac Amaru', 'España', 'Correo', 'Mega 80', 'Politécnico', 'La Merced', 'La Cincuenta'],
    outboundWindows: OUT_STD, inboundWindows: IN_STD,
  },
  {
    id: 'santo-domingo', code: 'AN-10', name: 'Santo Domingo', zone: 'Norte (Naranjal)', terminalId: 'naranjal',
    sourceUrl: `${SRC}AlimentadoresNorte/SantoDomingo/`,
    notes: ['Asumió las paradas del alimentador Tungasuca (AN-02), que dejó de operar.'],
    outbound: ['Calle 20', 'Calle 21', 'Maestro Peruano', 'Arcoíris', 'México', 'Busano', '22 de Agosto', 'Seguro', 'Bulevar', 'Belaunde', 'Micaela Bastidas', 'Cáceres (Jamaica)', 'Parque Sinchi Roca', 'Sangarará', 'Los Incas', 'La Alborada', 'El Paraíso', 'San Carlos', 'San Felipe', 'Condorcanqui', 'Módulo Siglo XXI', 'Chimpu Ocllo', 'Mercado Frontera', 'Chany', 'Paradero 39', 'Paradero Q', 'Paradero U'],
    inbound: ['Paradero U', 'Paradero Q', 'Paradero 39', 'Chany', 'Mercado Frontera', 'Chimpu Ocllo', 'Módulo Siglo XXI', 'Condorcanqui', 'San Felipe', 'San Carlos', 'El Paraíso', 'La Alborada', 'Los Incas', 'Sangarará', 'Parque Sinchi Roca', 'Cáceres (Jamaica)', 'Micaela Bastidas', 'Belaunde', 'Bulevar', 'Seguro', '22 de Agosto', 'Busano', 'México', 'Metropolitana', 'Maestro Peruano', 'Calle 22', 'Calle 30'],
    outboundWindows: OUT_0545, inboundWindows: IN_STD,
  },
  {
    id: 'tahuantinsuyo', code: 'AN-01', name: 'Tahuantinsuyo', zone: 'Norte (Naranjal)', terminalId: 'naranjal',
    sourceUrl: `${SRC}AlimentadoresNorte/Tahuantinsuyo/`,
    outbound: ['Huáscar', 'Paracas', 'Cahuide', 'Pisac', 'Quipaypampa', 'Yauri', 'Vilcanota', 'Mascaypacha'],
    inbound: ['Mascaypacha', 'Cusihuallar', 'Yanaoca', 'Huatanay', 'Muquiyauyos', 'Indoamérica', 'Tiahuanaco', 'Túpac Amaru'],
    outboundWindows: OUT_STD, inboundWindows: IN_STD,
  },
  // ---------- Chimpu Ocllo ----------
  {
    id: 'san-juan-de-dios', code: 'AC', name: 'San Juan de Dios', zone: 'Chimpu Ocllo', terminalId: 'chimpu-ocllo',
    sourceUrl: `${SRC}AlimentadoresChimpuOcllo/SanJuanDeDios/`,
    outbound: SAN_JUAN_DE_DIOS, inbound: rev(SAN_JUAN_DE_DIOS),
    outboundWindows: OUT_0500, inboundWindows: OUT_0500,
  },
  {
    id: 'universitaria', code: 'AN-11', name: 'Universitaria', zone: 'Chimpu Ocllo', terminalId: 'chimpu-ocllo',
    sourceUrl: `${SRC}AlimentadoresChimpuOcllo/Universitaria/`,
    outbound: ['Chimpu Ocllo', 'Paucartambo', 'Valle Chillón', 'Club Deportivo', 'Camino Real', 'Las Lomas', 'Manuel Prado', 'Billinghurst', 'Pacayal', 'Calle 2', 'Calle 1', 'Periurbana'],
    inbound: ['Periurbana', 'Calle 5', 'Pacayal', 'Calle 2', 'Manuel Prado', 'Santa Cruz', 'Camino Real', 'Manco Cápac', 'Paucartambo', 'Chimpu Ocllo'],
    outboundWindows: OUT_STD, inboundWindows: IN_STD,
  },
  {
    id: 'carabayllo-chimpu-ocllo', code: 'AN-09', name: 'Carabayllo (desde Chimpu Ocllo)', zone: 'Chimpu Ocllo', terminalId: 'chimpu-ocllo',
    sourceUrl: `${SRC}AlimentadoresLosIncas/Carabayllo/`,
    outbound: ['Chimpu Ocllo', 'La Flor', 'Caudivilla', 'Manco Cápac', 'José Pardo', 'Villa Esperanza', 'Ciro Alegría', 'La Cumbre', 'Augusto B. Leguía', 'Plaza El Progreso', 'Lenin', 'Santos Chocano', 'Tokio'],
    inbound: ['Tokio', 'Jorge Chávez', 'Lenin', 'Plaza El Progreso', 'Túpac Amaru', 'Augusto B. Leguía', 'La Cumbre', 'Ciro Alegría', 'Cedros', 'Villa Esperanza', 'José Pardo', 'Manco Cápac', 'Caudivilla', 'La Flor', 'Chimpu Ocllo'],
    outboundWindows: OUT_STD, inboundWindows: IN_STD,
  },
  {
    id: 'torre-blanca', code: 'AC', name: 'Torre Blanca', zone: 'Chimpu Ocllo', terminalId: 'chimpu-ocllo',
    sourceUrl: `${SRC}AlimentadoresLosIncas/TorreBlanca/`,
    outbound: ['Machuca', '21', 'Huascarán', 'Vega', 'San Antonio', 'Pisa', 'Mercado', 'El Carmen', 'Avenida 3', 'Torre Blanca'],
    inbound: ['Torre Blanca', 'Avenida 3', 'El Carmen', 'Mercado', 'Pisa', 'San Antonio', 'Vega', 'Progreso', '21', 'Machuca'],
    outboundWindows: OUT_0545, inboundWindows: IN_STD,
  },
  // ---------- Los Incas ----------
  {
    id: 'collique-los-incas', code: 'AN-04', name: 'Collique (desde Los Incas)', zone: 'Los Incas', terminalId: 'los-incas',
    sourceUrl: `${SRC}AlimentadoresLosIncas/Collique/`,
    outbound: ['Universitaria', 'Fe y Alegría', 'Sánchez Cerro', 'Julio C. Tello', 'Cerro de Pasco', 'Ramón Castilla', 'Andahuaylas', 'Piura', 'Francisco de Zela', 'Río Seco'],
    inbound: ['Río Seco', 'Francisco de Zela', 'Piura', 'Alcides Carrión', 'Ramón Castilla', 'Arica', 'Julio C. Tello', 'Sánchez Cerro', 'Fe y Alegría', 'Universitaria'],
    outboundWindows: OUT_STD, inboundWindows: IN_STD,
  },
  // ---------- Universidad ----------
  {
    id: 'trapiche', code: 'AN-10', name: 'Trapiche', zone: 'Universidad', terminalId: 'universidad',
    sourceUrl: `${SRC}AlimentadoresUniversidad/Trapiche/`,
    scheduleEstimated: true,
    notes: ['La página oficial no publica horario: se usa el horario típico de alimentadores.'],
    outbound: ['Unger', 'Hospital Los Olivos', 'Tres Postes', 'Villasol', 'Yanbal', 'César Vallejo', 'San Martín', 'Plaza Vea', 'Segunda de Pro', 'El Álamo', 'Botica', 'El Pinar', 'Kiosko', 'Los Incas', 'Alameda El Pinar', 'Oficina', 'San Felipe', 'Remanso', 'Peycar'],
    inbound: ['Peycar', 'Remanso', 'San Felipe', 'Oficina', 'Alameda El Pinar', 'Los Incas', 'Kiosko', 'El Pinar', 'Botica', 'El Álamo', 'Trapiche', 'Segunda de Pro', 'La Amistad', 'Plaza Vea', 'San Martín', 'César Vallejo', 'Yanbal', 'Villasol', 'Tres Postes', 'Marañón', 'Hospital Los Olivos', 'Unger'],
    outboundWindows: OUT_STD, inboundWindows: IN_STD,
  },
];

/** Feeders listed on the portal that are not modelled, and why. */
export const UNAVAILABLE_FEEDERS: readonly { readonly name: string; readonly reason: string }[] = [
  { name: 'Tungasuca (AN-02)', reason: 'Dejó de operar; sus paradas las cubre Santo Domingo.' },
  { name: 'Los Próceres (AS-08)', reason: 'Su página oficial no publica paraderos ni horario.' },
];
