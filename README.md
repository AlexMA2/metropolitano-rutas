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
| `stations.constant.ts` | 44 estaciones con distrito, conexiones a corredores y cicloparqueaderos. Coordenadas **aproximadas**. |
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

## Algoritmo (`src/app/core/helpers/journey-planner.helper.ts`)

Búsqueda por rondas tipo RAPTOR (una ronda por bus) sobre una red basada en frecuencias:
espera = media frecuencia, tiempo de viaje = distancia por la vía / velocidad + tiempo por parada
(los expresos saltan estaciones y por eso resultan más rápidos). Las alternativas se generan
volviendo a planificar sin cada servicio ya usado. Orden "Recomendadas" = tiempo + 10 min por
transbordo + 0,25 min por parada.

Frecuencias y velocidades son **estimadas** (ATU no las publica); horarios y paradas son oficiales.
