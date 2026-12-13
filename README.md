# Cinco Mareas — juego web multijugador de cartas piratas

Juego de cartas para el navegador (ordenador y móvil), con partidas online entre personas reales, cinco carriles, preparación simultánea con formaciones ocultas, regla BFF, combate automático resuelto en el servidor, colección, mazos, tienda, temporadas, clasificación, amigos e invitaciones.

## Arquitectura

```
Navegador (HTML + JS sin compilar)  ⇄  Servidor Node.js (Express + Socket.IO)  ⇄  PostgreSQL (Supabase)
        public/                               server/                                 server/schema.sql
                     shared/  ← reglas comunes (las usan los dos lados)
```

- **Un solo servicio** sirve la web, la API (`/api/...`) y el tiempo real (WebSocket). Se despliega en cualquier alojamiento de Node.
- **El servidor manda**: valida formaciones, cartas, costes y compras; calcula el combate y las recompensas. El navegador solo muestra.
- **Formaciones ocultas de verdad**: el servidor nunca envía a un jugador la mano ni las colocaciones pendientes del rival (comprobado en las pruebas).
- **Datos persistentes** en PostgreSQL: cuentas, colección, mazos, doblones, temporadas, clasificación, historial, amigos e invitaciones. El navegador solo guarda el token de sesión.

| Carpeta | Contenido |
|---|---|
| `shared/config.js` | **Todas las cifras ajustables** (vida, mazo, energía, tiempos, recompensas, precios, temporadas). |
| `shared/cards.js` | Héroes, cartas, habilidades y cosméticos. Añadir cartas o expansiones = añadir entradas. |
| `shared/formation.js` | Validación de carriles y regla BFF. |
| `shared/combat.js` | Motor de combate determinista (reglas provisionales documentadas). |
| `shared/rewards.js` | Fórmula única de recompensas. |
| `server/game/` | Partida autoritativa, emparejamiento, salas, invitaciones y presencia. |
| `server/services/` | Cuentas, colección y mazos, tienda, temporadas y amigos. |
| `public/` | Interfaz: menús, tablero y estilos. |
| `docs/REGLAS.md` | Reglas fijas y **decisiones provisionales** pendientes de revisión. |
| `test/` | Pruebas automáticas. |

## Estado de las funciones

| Función | Estado |
|---|---|
| Tablero de 5 carriles, BFF, delante/detrás, energía | ✅ Hecho y probado (navegador y servidor) |
| Preparación simultánea, formaciones ocultas, revelación simultánea | ✅ Hecho y probado con dos clientes reales |
| Combate automático carril 1→5, victoria/derrota/empate | ✅ Hecho y probado |
| Cuentas (usuario + contraseña), persistencia en PostgreSQL | ✅ Hecho y probado (también tras reiniciar el servidor) |
| Salas privadas con código, emparejamiento público, cancelar búsqueda | ✅ Hecho y probado |
| Desconexión (45 s para volver), abandono, rendición, tiempo agotado | ✅ Hecho y probado |
| Colección, filtros, constructor de mazos, mazo activo | ✅ Hecho y probado |
| Tienda (cartas, cofres, héroes, dorsos) con comprobación de saldo | ✅ Hecho y probado (incluidas compras simultáneas) |
| Temporadas, clasificación, recompensas de progreso, eventos y multiplicadores | ✅ Hecho y probado |
| Amigos, solicitudes, estado de conexión, invitaciones con caducidad | ✅ Hecho y probado |
| Interfaz adaptada a móvil | ✅ Probado en un iPhone 13 simulado |
| **Publicación en internet** | ⏳ **Pendiente**: requiere los pasos de abajo (cuenta de alojamiento) |
| Recuperar contraseña por correo | ❌ No implementado (las cuentas no piden correo) |
| Panel de administración web | ❌ Solo por consola (`scripts/admin.js`) |
| Varias instancias del servidor a la vez | ❌ Las partidas en curso viven en la memoria de un único servidor |

## Probar en tu ordenador (opcional)

Necesitas Node.js 20 o superior y una base de datos PostgreSQL.

```bash
npm install
DATABASE_URL="postgresql://..." npm start       # abre http://localhost:3000
DATABASE_URL="postgresql://..." npm test        # pruebas (usa TEST_DATABASE_URL si la defines; ¡borra sus datos!)
```

Para jugar contra ti mismo abre dos navegadores distintos (o uno normal y otro en modo incógnito) con dos cuentas.

## Publicarlo en internet (paso a paso)

Usaremos **Supabase** para la base de datos (ya tienes un proyecto) y **Render** para el servidor. Los dos tienen plan gratuito.

### Paso 1 · Copiar la dirección de la base de datos (Supabase)
1. Entra en [supabase.com](https://supabase.com) y abre tu proyecto (o crea uno nuevo: **New project** = *Nuevo proyecto*).
2. Pulsa el botón **Connect** (*Conectar*) de la parte de arriba.
3. Busca **Session pooler** (*agrupador de sesiones*) y copia la dirección que empieza por `postgresql://postgres.`…
4. En esa dirección, cambia `[YOUR-PASSWORD]` por la contraseña de la base de datos de tu proyecto. Guárdala: es secreta.

> Usa la de *Session pooler*, no la *Direct connection* (*conexión directa*): Render no puede usar esta última.
> No hace falta crear tablas: el juego las crea solo la primera vez que arranca.

### Paso 2 · Subir el código a GitHub
1. Crea una cuenta en [github.com](https://github.com) si no tienes.
2. Arriba a la derecha: **+** → **New repository** (*Nuevo repositorio*). Ponle de nombre `cinco-mareas` y pulsa **Create repository** (*Crear repositorio*).
3. Pulsa **uploading an existing file** (*subir un archivo existente*), arrastra **todo el contenido** de la carpeta descomprimida `cinco-mareas` (no la carpeta `node_modules` si existiera) y pulsa **Commit changes** (*Confirmar cambios*).

### Paso 3 · Crear el servidor (Render)
1. Entra en [render.com](https://render.com) y regístrate con tu cuenta de GitHub.
2. Pulsa **New** (*Nuevo*) → **Blueprint** (*Plano*) y elige el repositorio `cinco-mareas`.
3. Render leerá el archivo `render.yaml` y te pedirá el valor de **DATABASE_URL**: pega la dirección del paso 1.
4. Pulsa **Apply** / **Deploy Blueprint** (*Aplicar / Desplegar*). Espera a que el registro (*Logs*) muestre `Cinco Mareas escuchando…`.
5. Render te da una dirección como `https://cinco-mareas.onrender.com`. **Esa es la URL del juego**: ábrela en el móvil y en el ordenador y crea dos cuentas para comprobarlo.

> En el plan gratuito de Render, el servidor se duerme tras 15 minutos sin visitas y tarda unos 50 segundos en despertar. Con el plan de pago no pasa.
> Si el servidor se reinicia, las partidas que estuvieran en curso se cancelan (sin recompensa); todo lo demás se conserva.

### Administración (eventos, temporadas, doblones)
Desde la consola de Render (**Shell** = *Terminal*) o tu ordenador con `DATABASE_URL`:

```bash
node scripts/admin.js crear-evento "Fin de semana pirata" 2 3 "Doble de doblones"   # x2 durante 3 días
node scripts/admin.js eventos
node scripts/admin.js cerrar-temporada      # empieza la siguiente; no se borran cartas ni doblones
node scripts/admin.js dar-doblones NombrePirata 500
```

## Seguridad
- Contraseñas con `scrypt`; en la base de datos solo se guarda el hash del token de sesión.
- Secretos solo por variables de entorno (`DATABASE_URL`). No hay claves en el código.
- Todo lo que viene de otros jugadores se pinta como texto (sin HTML).
- El servidor rechaza: cartas que no posees, cartas inventadas, estadísticas alteradas, carriles ilegales, cambios tras confirmar, falta de energía, compras sin saldo, recompensas repetidas e invitaciones caducadas.

## Música

Tres pistas en `public/audio/`, aportadas por el dueño del juego (de Pixabay, uso libre):

- `menu.mp3` — *Pirate Adventure (Acoustic)*, ebunny: portada, inicio y jugar.
- `puerto.mp3` — *Pirate Guitar*, ebunny: colección, tienda, temporada y amigos.
- `batalla.mp3` — *Pirates*, nastelbom: durante las partidas.

Se cambian por situación con un fundido (`public/js/music.js`). Hay un botón para silenciar en la barra superior y un control de volumen en el perfil.

## Mensajes y panel de desarrollador

- **Mensajes privados** (pestaña Mensajes): texto hasta 300 caracteres, avisos en directo, leído/no leído, bloquear y denunciar. En partida hay un chat corto (140 caracteres) en el panel del registro.
- **Panel de desarrollador** (solo `ADMIN_EMAILS` / `ADMIN_USERNAMES`): resumen y estado del servidor, anuncio para todos, modo mantenimiento, regalo de doblones a todos, eventos, temporadas, gestión completa de jugadores (cartas, objetos, renombrar, contraseña temporal, silenciar, echar, suspender, avisos), partidas en directo, denuncias, estadísticas de cartas y economía, laboratorio de combate, partidas de prueba con trucos contra bots, registro de errores, registro de acciones del administrador y copia de seguridad descargable.
- Los mensajes privados solo los ve el administrador si alguien los denuncia.

## Bots con premio, cofres, rangos e invitaciones

- **Bots**: se juegan en el servidor. Victoria: 50 / 80 / 110 / 150 / 200 doblones según la tripulación (empate, la mitad). Máximo 15 victorias con premio al día (`shared/config.js` → `bots`). No cuentan para el rango.
- **Cofres**: normal (150, 3 cartas), del Náufrago (350, 4 cartas, al menos una rara) y del Capitán (800, 5 cartas, al menos una épica). Al abrir, lo especial sale al final y el cofre brilla del color de la mejor carta.
- **Cartas sueltas**: siempre las mismas cuatro (`economy.shopCards`).
- **Rango competitivo** (`shared/ranks.js`): 10 rangos, solo partidas públicas, perder resta a partir de Contramaestre, se reinicia cada temporada y al terminar se cobran doblones según el rango.
- **Invitaciones**: cada jugador tiene su enlace (`/?ref=CODIGO`). Cuando el invitado juega 1 partida competitiva o 3 contra bots (de al menos 2 rondas), quien invitó recibe 100 doblones (máximo 50 invitados con premio).
