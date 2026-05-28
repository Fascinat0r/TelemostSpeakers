import http from 'http';
import fs from 'fs/promises';
import path from 'path';
import { fileURLToPath } from 'url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const FIXTURES_DIR = path.resolve(__dirname, '../../../tests/fixtures/telemost');

export interface FixtureServer {
  port: number;
  baseUrl: string; // http://localhost:PORT
  close(): Promise<void>;
}

function findFreePort(startPort: number, maxAttempts = 20): Promise<number> {
  return new Promise((resolve, reject) => {
    if (maxAttempts <= 0) {
      reject(new Error('Could not find a free port'));
      return;
    }
    const server = http.createServer();
    server.listen(startPort, () => {
      const addr = server.address();
      const port = typeof addr === 'object' && addr !== null ? addr.port : startPort;
      server.close(() => resolve(port));
    });
    server.on('error', () => findFreePort(startPort + 1, maxAttempts - 1).then(resolve, reject));
  });
}

export async function startFixtureServer(): Promise<FixtureServer> {
  const port = await findFreePort(3999);

  const server = http.createServer(async (req, res) => {
    const url = req.url ?? '/';

    // Match /j/<name> or /j/<name>.html
    const match = url.match(/^\/j\/([^/?#]+?)(?:\.html)?(?:\?.*)?$/);
    if (!match) {
      res.writeHead(404, { 'Content-Type': 'text/plain' });
      res.end('Not found');
      return;
    }

    const name = match[1];
    const filePath = path.join(FIXTURES_DIR, `${name}.html`);

    try {
      const content = await fs.readFile(filePath, 'utf-8');
      res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' });
      res.end(content);
    } catch {
      res.writeHead(404, { 'Content-Type': 'text/plain' });
      res.end(`Fixture not found: ${name}.html`);
    }
  });

  await new Promise<void>((resolve, reject) => {
    server.listen(port, resolve);
    server.on('error', reject);
  });

  return {
    port,
    baseUrl: `http://localhost:${port}`,
    close(): Promise<void> {
      return new Promise((resolve, reject) =>
        server.close((err) => (err ? reject(err) : resolve())),
      );
    },
  };
}
