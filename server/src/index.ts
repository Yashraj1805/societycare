/** Long-running Node server (local development / VPS). Vercel uses api/index.ts instead. */
import http from 'http';
import { config } from './config';
import { app, initDb } from './app';
import { initRealtime } from './lib/realtime';

initDb()
  .then(() => {
    const server = http.createServer(app);
    initRealtime(server);
    server.listen(config.port, () => {
      console.log(`SocietyCare API listening on http://localhost:${config.port} (storage: ${config.dbDriver}, media: ${config.mediaDriver}, demo mode: ${config.demoMode})`);
    });
  })
  .catch((err) => {
    console.error('[startup] failed to initialise database', err);
    process.exit(1);
  });
