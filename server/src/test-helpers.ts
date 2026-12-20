import { once } from 'node:events';
import { createServer, type RequestListener, type Server } from 'node:http';

// Starts a test server on a random free port above 20000. Asking the system for any port (0) can
// return one that fetch refuses to use, such as 5060, which fails with "bad port".
export async function startTestServer(app: RequestListener): Promise<Server> {
  for (let attempt = 0; attempt < 20; attempt++) {
    const server = createServer(app);
    try {
      server.listen(20_000 + Math.floor(Math.random() * 25_000));
      await once(server, 'listening');
      return server;
    } catch {
      // The port is taken, so try another.
    }
  }
  throw new Error('Could not find a free port for the test server');
}
