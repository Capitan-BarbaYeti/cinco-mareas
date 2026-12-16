// Punto de entrada: servidor web (HTML/JS), API y tiempo real en un solo proceso.
import express from 'express';
import { createServer } from 'node:http';
import { Server } from 'socket.io';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
import { createDb } from './db.js';
import { createApi } from './api.js';
import { Tournaments } from './game/tournaments.js';
import { Lobby } from './game/lobby.js';
import { GAME_CONFIG } from '../shared/config.js';
import { currentSeason, settleEndedSeasons } from './services/seasons.js';
import { loadSettings } from './settings.js';
import { runDataMigrations } from './services/migrations.js';
import { installDevLog } from './devlog.js';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');

export async function startServer({ port = Number(process.env.PORT || 3000), databaseUrl, cfg = GAME_CONFIG, quiet = false } = {}) {
  installDevLog();
  const db = createDb(databaseUrl);
  await db.migrate();
  await loadSettings(db);
  await runDataMigrations(db);
  await currentSeason(db);
  await settleEndedSeasons(db).catch(e => console.error('[temporada]', e));
  // Las partidas en curso viven en memoria: si el servidor se reinició, se cierran sin recompensa.
  await db.query(`UPDATE matches SET ended_at = now(), reason = 'server_restart' WHERE ended_at IS NULL`);

  const app = express();
  app.set('trust proxy', 1);
  app.disable('x-powered-by');
  const http = createServer(app);
  const io = new Server(http, { maxHttpBufferSize: 64 * 1024, pingInterval: 10000, pingTimeout: 8000 });
  const lobby = new Lobby(io, db, cfg);
  const tournaments = new Tournaments(db, lobby);
  lobby.tournaments = tournaments;

  app.use((req, res, next) => {
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Referrer-Policy', 'same-origin');
    next();
  });
  app.use('/api', createApi(db, lobby));
  app.use('/shared', express.static(join(root, 'shared'), { maxAge: 0 }));
  // Los dibujos llevan versión (?v=), así que el navegador puede guardarlos una semana.
  app.use('/img', express.static(join(root, 'public', 'img'), { maxAge: '7d' }));
  app.use(express.static(join(root, 'public'), { maxAge: 0, extensions: ['html'] }));
  app.get('*', (req, res) => res.sendFile(join(root, 'public', 'index.html')));

  await new Promise(r => http.listen(port, r));
  const actualPort = http.address().port;
  if (!quiet) console.log(`Cinco Mareas escuchando en http://localhost:${actualPort}`);
  return {
    port: actualPort, db, io, lobby, tournaments,
    async close() { tournaments.shutdown(); lobby.shutdown(); io.close(); await new Promise(r => http.close(r)); await db.close(); },
  };
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  startServer().catch(e => { console.error('No se pudo arrancar el servidor:', e.message); process.exit(1); });
}
