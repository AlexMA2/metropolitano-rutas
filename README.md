# Metropolitano · Rutas

Planificador de viajes para el Corredor Metropolitano de Lima (troncales + alimentadores).
Elige un origen y un destino y la app propone la ruta con menos buses o la más rápida,
más alternativas ("Calcular más rutas" permite más transbordos).

## Ejecutar

```bash
pnpm install
pnpm start        # http://localhost:4200
pnpm test         # Vitest (ng test)
pnpm build
```

## Datos (`src/app/core/data`)

Fuente: [portal QR de la ATU](https://portal.atu.gob.pe/QR/), revisado el 21/12/2026.

| Archivo | Contenido |
| --- | --- |
| `stations.constant.ts` | 44 estaciones con distrito, conexiones a corredores y cicloparqueaderos. Coordenadas de OpenStreetMap (ODbL). |
| `trunk-shapes.constant.ts` | Trazado de la vía entre estaciones vecinas (OpenStreetMap, simplificado) para el mapa. |
| `station-groups.constant.ts` | Estaciones agrupadas por zona, en el orden de la línea, para elegir sin mapa. |
| `trunk-services.constant.ts` | Regulares A–D, Expresos 1–3 y 5–13, SX, SXN, SXN desde 22 de Agosto (escalonado) y Lechucero: paradas por sentido (leídas de cada mapa oficial) y ventanas de horario por día. |
| `feeders.constant.ts` | 25 alimentadores con paraderos de ida/vuelta y horarios. |
| `fares.constant.ts` | Tarifas oficiales y supuestos del modelo de tiempos. |

Reglas modeladas:

- Cada sentido tiene sus propios días y horas (p. ej. EX2 norte→sur solo mañanas, sur→norte solo tardes).
- Servicios nocturnos que cruzan la medianoche (Lechucero: vie y sáb 11:30 p. m. – 4:00 a. m.).
- Extensiones más allá del terminal habitual (Regular B y EX11 hasta Chimpu Ocllo/Los Incas, SXN desde 22 de Agosto).
- Feriados de Perú (incluye Semana Santa) con horario de domingo (opcional).
- Si nada opera aún, la ruta espera el primer bus del día (hasta 10 h).

No modelados: Expreso 4 (su mapa ya no se publica y ninguna estación lo lista), Playero (temporada), Tungasuca (absorbido por Santo Domingo), Los Próceres (sin paraderos publicados).

## Interfaz

Todo se puede hacer **sin el mapa**: escribir el nombre, elegir en la lista por zonas o usar la ubicación.
El viaje se explica en pasos escritos. El mapa es un complemento y comparte el mismo estado (`PlannerFacade`):

- `map-panel.facade.ts`: mapa abierto/cerrado, estación tocada y qué extremo del viaje se elige.
- `network-map.component.ts`: Leaflet con calles de OpenStreetMap; se descarga solo al abrir el mapa.
- En escritorio va junto a la lista (se puede ocultar y se recuerda); en celular ocupa la pantalla.
- Los tramos en alimentador no se dibujan: sus paraderos no tienen coordenadas publicadas.

Los mosaicos vienen de `tile.openstreetmap.org`, pensado para tráfico moderado
([política de uso](https://operations.osmfoundation.org/policies/tiles/)); con mucho tráfico conviene otro proveedor.

## Algoritmo (`src/app/core/helpers/journey-planner.helper.ts`)

Búsqueda por rondas tipo RAPTOR (una ronda por bus) sobre una red basada en frecuencias:
espera = media frecuencia, tiempo de viaje = distancia por la vía / velocidad + tiempo por parada
(los expresos saltan estaciones y por eso resultan más rápidos). Las alternativas se generan
volviendo a planificar sin cada servicio ya usado. Orden "Recomendadas" = tiempo + 10 min por
transbordo + 0,25 min por parada.

Frecuencias y velocidades son **estimadas** (ATU no las publica); horarios y paradas son oficiales.
