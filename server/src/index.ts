import { app } from './app.js';
import { env } from './env.js';
import { startRealtime } from './lib/realtime.js';

const server = app.listen(env.PORT, (err) => {
  if (err) throw err;
  console.log(`Server running on http://localhost:${env.PORT}`);
});

startRealtime(server);
