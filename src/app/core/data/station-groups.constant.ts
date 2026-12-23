/** Stations grouped by area, in the order the bus passes them (north → south), for browsing without a map. */
export interface StationGroup {
  readonly id: string;
  readonly name: string;
  readonly area: string;
  readonly stationIds: readonly string[];
}

export const STATION_GROUPS: readonly StationGroup[] = [
  {
    id: 'ampliacion-norte', name: 'Ampliación norte', area: 'Carabayllo y Comas',
    stationIds: ['chimpu-ocllo', 'los-incas', 'andres-belaunde', '22-agosto', 'las-vegas', 'universidad'],
  },
  {
    id: 'norte', name: 'Norte', area: 'Independencia, San Martín de Porres y Rímac',
    stationIds: [
      'naranjal', 'izaguirre', 'pacifico', 'independencia', 'los-jazmines', 'tomas-valle', 'el-milagro',
      'honorio-delgado', 'uni', 'parque-trabajo', 'caqueta',
    ],
  },
  {
    id: 'centro-este', name: 'Centro, por Tacna y Colmena', area: 'Cercado de Lima',
    stationIds: ['ramon-castilla', 'tacna', 'jiron-union', 'colmena'],
  },
  {
    id: 'centro-oeste', name: 'Centro, por Alfonso Ugarte', area: 'Cercado de Lima',
    stationIds: ['dos-de-mayo', 'quilca', 'espana'],
  },
  {
    id: 'via-expresa', name: 'Estación Central y Vía Expresa', area: 'Cercado de Lima, La Victoria, San Isidro y Surquillo',
    stationIds: ['central', 'estadio-nacional', 'mexico', 'canada', 'javier-prado', 'canaval-moreyra', 'aramburu', 'domingo-orue'],
  },
  {
    id: 'miraflores-barranco', name: 'Miraflores y Barranco', area: 'Miraflores y Barranco',
    stationIds: ['angamos', 'ricardo-palma', 'benavides', '28-julio', 'plaza-flores', 'balta', 'bulevar', 'estadio-union'],
  },
  {
    id: 'chorrillos', name: 'Chorrillos', area: 'Chorrillos',
    stationIds: ['escuela-militar', 'teran', 'rosario-villa', 'matellini'],
  },
];
