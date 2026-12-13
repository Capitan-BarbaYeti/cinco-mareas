# Reglas de Cinco Mareas

Este documento separa **las reglas que definiste tú** (fijas) de **las decisiones provisionales** que he tomado para que el juego funcione. Todas las provisionales están centralizadas en `shared/config.js` (valores) y `shared/combat.js` (lógica), y se pueden cambiar sin rehacer el juego.

## 1. Reglas fijas (definidas en tu documento)

- Dos jugadores; cada uno tiene un héroe con **20 puntos de vida** (configurable: `heroStartHp`).
- Tablero de **exactamente 5 carriles**, numerados del 1 al 5 de izquierda a derecha.
- **Preparación simultánea**: los dos colocan cartas a la vez y ninguno ve las cartas nuevas del otro. Al confirmar, la formación queda bloqueada.
- El servidor no envía al rival ninguna información de la formación oculta hasta que ambos han confirmado. Entonces revela las dos a la vez.
- **Regla BFF**: un carril admite un personaje; si al menos uno de los dos tiene BFF, admite dos. Nunca más de dos. Dos personajes sin BFF no pueden compartir carril. BFF no da ninguna otra ventaja.
- Con dos personajes en un carril, el jugador elige cuál va **delante** y cuál **detrás**.
- El combate se resuelve carril a carril, **del 1 al 5**, de forma automática y en el servidor.
- Gana quien deja a 0 la vida del héroe rival.
- Recompensas: victoria 100 %, empate 50 %, derrota 0 % de la recompensa base por victoria (100 doblones). Los multiplicadores de eventos se aplican encima.

## 2. Decisiones provisionales (pendientes de tu revisión)

| # | Tema | Decisión provisional | Dónde se cambia |
|---|------|----------------------|-----------------|
| P1 | Golpes dentro de un carril | Primero golpean a la vez los dos personajes de **delante**; luego, a la vez, los de **detrás** que sigan vivos. | `combat.js` |
| P2 | ¿El de detrás ataca? | Sí. Golpea al primer enemigo vivo del carril. Mientras el de delante viva, el de detrás **no puede ser golpeado** (salvo con Arpón). | `config.combat.backRowAttacks` |
| P3 | Daño simultáneo | Los golpes de un mismo paso se calculan antes de aplicar ninguno, así que dos personajes pueden matarse mutuamente. | `config.combat.simultaneousStrikes` |
| P4 | Ataque al héroe | Si en tu carril no queda ningún enemigo vivo cuando le toca a tu personaje, golpea al héroe rival. | `config.combat.unblockedHitsHero` |
| P5 | Avance | Si cae el de delante, el de detrás pasa delante al final del carril. | `combat.js` |
| P6 | Daño sobrante | Se pierde (excepto con la habilidad Arpón). | `combat.js` |
| P7 | Supervivientes | Los personajes que sobreviven **se quedan en su carril** para la ronda siguiente, con la vida que les quede. **No se pueden mover**; solo puedes añadir cartas nuevas donde quepan. | `match.js` / `formation.js` |
| P8 | Energía | 2 en la ronda 1, +1 por ronda, máximo 6. La que no gastas se pierde. | `config.energy` |
| P9 | Mano y robo | Empiezas con 4 cartas; robas 2 por ronda desde la ronda 2. Mano máxima 8 (lo que no cabe se descarta). Si el mazo se acaba, no robas más (sin penalización). | `config.hand` |
| P10 | Mazo | Exactamente 15 cartas; máximo 2 copias por carta y 1 si es legendaria. | `config.deck` |
| P11 | Tiempo | 75 segundos por ronda. Si no confirmas a tiempo, se confirma tu formación **sin cartas nuevas**. | `config.timers.prepSeconds` |
| P12 | Empate | Si los dos héroes llegan a 0 en la misma ronda → empate. | `combat.js → checkOutcome` |
| P13 | Límite de rondas | 20 rondas; después gana quien tenga más vida (igual → empate). | `config.maxRounds` |
| P14 | Desconexión | Si un jugador se desconecta tiene 45 s para volver; si no, pierde por abandono. Rendirse = derrota inmediata. | `config.timers.disconnectGraceSeconds` |
| P15 | Clasificación | Victoria 3 puntos, empate 1, derrota 0. | `config.rewards.rankPoints` |
| P16 | Momento de las habilidades | Arenga y Curandero actúan al empezar su carril; Pólvora al morir; Crecimiento y Ron al final de la ronda. | `combat.js` |

### Preguntas que cambian la estrategia (me gustaría que las decidieras tú)

1. **P2**: ¿el personaje de detrás debe atacar, o solo proteger y dar apoyo? Si no ataca, compartir carril pasa a ser defensivo y BFF pierde fuerza ofensiva.
2. **P7**: ¿los supervivientes se quedan en el tablero o se retira todo al final de cada ronda? ¿Se pueden recolocar?
3. **P4**: ¿un personaje sin rival debe golpear siempre al héroe, o solo si **todo** el lado enemigo está vacío?
4. **P8/P9**: ¿te parece bien el ritmo de energía y cartas, o prefieres partidas más largas o más cortas?

## 3. Habilidades de la colección inicial

| Habilidad | Efecto |
|---|---|
| Coraza N | Recibe N de daño menos por golpe. |
| Arpón | Si mata al de delante, el daño sobrante pasa al de detrás. |
| Curandero N | Antes del choque, cura N a su compañero de carril. |
| Arenga N | Su compañero de carril gana +N de ataque en ese combate. |
| Pólvora N | Al morir, N de daño al héroe enemigo. |
| Crecimiento N | Al final de cada ronda que sobrevive, +N de ataque. |
| Saqueo N | Al golpear al héroe enemigo, N de daño extra. |
| Ron N | Al final de cada ronda recupera N de vida (sin superar su máximo). |

## 4. Habilidades de la expansión «Sangre y Sal» (20 cartas)

Orden dentro de cada carril: Escolta (ya activa desde el principio) → Arenga, Curandero y Compinches → Andanada y Mortero → Emboscada → golpes de delante → muertes (Pólvora, Botín, Venganza, Inmortal) → golpes de detrás → muertes. Al final de la ronda: Veneno, después Crecimiento y Ron.

| Habilidad | Efecto |
|---|---|
| Emboscada | Golpea antes que nadie en su carril. Después ya no vuelve a golpear en ese combate. |
| Barrido N | Al golpear, también hace N de daño al personaje de delante de los carriles de los lados (nunca al héroe). |
| Andanada N | Al empezar el combate de su carril, dispara N al personaje de delante de los carriles de los lados. |
| Mortero N | Al empezar el combate de su carril, lanza N al carril central (3): al personaje de delante o, si está vacío, al héroe. |
| Compinches N | Si comparte carril con otro personaje, gana +N de ataque en ese combate. |
| Escolta N | Su compañero de carril recibe N de daño menos por golpe (se suma a Coraza). |
| Venganza N | Si su compañero de carril muere, gana +N de ataque para siempre. |
| Pinchos N | Quien le golpea recibe N de daño. |
| Sed de sangre | Se cura tanto como daño hace a personajes enemigos (sin pasar de su máximo). |
| Verdugo N | +N de daño contra enemigos que ya estén heridos. |
| Inmortal | La primera vez que muere se levanta con 1 de vida (y se le quita el veneno). |
| Veneno N | Los personajes que golpea pierden N de vida al final de cada ronda, hasta morir. |
| Botín N | Cada vez que mata a un enemigo, tu héroe recupera N de vida (sin pasar del máximo). |

## 5. Habilidades de la expansión «Mareas Malditas» (20 cartas)

Orden: Desembarco (antes de todo) → por carril: Escolta, apoyos, Cambiazo e Intimidar, Andanada y Mortero, Emboscada, golpes de delante, de detrás y Doble golpe → final de ronda: Veneno, Crecimiento, Ron, Taberna y Sorpresa.

| Habilidad | Efecto |
|---|---|
| Sorpresa | Si sobrevive a la ronda en la que está en el tablero, al final se rompe y se convierte en una carta al azar de coste 2 a 5 (si su compañero no tiene BFF, sale una con BFF para que el carril siga siendo válido). |
| Cambiazo | Al empezar el combate de su carril, cambia de sitio a los dos enemigos de ese carril. |
| Frenesí N | Cada vez que mata a un enemigo, +N de ataque para siempre. |
| Esquiva | El primer golpe que recibe en cada ronda no le hace daño. |
| Intimidar N | El enemigo de delante de su carril pega N menos en ese combate. |
| Testamento | Al morir, su compañero de carril gana su ataque para siempre. |
| Taberna N | Al final de la ronda cura N a su compañero y a tus personajes de los carriles de los lados. |
| Metralla N | Cuando golpea al de delante, también hace N al de detrás. |
| Desembarco N | La ronda en que entra en el tablero, inflige N al héroe enemigo (antes del combate). |
| Ultratumba N | Al morir, en su lugar se levanta un Esqueleto N/N con BFF (ficha: no se colecciona). |
| Vampiro | Cuando golpea al héroe enemigo, tu héroe se cura lo mismo. |
| Doble golpe | Después de los golpes normales de su carril, vuelve a golpear. |
| Red | Los personajes a los que hace daño pierden su próximo ataque. |
