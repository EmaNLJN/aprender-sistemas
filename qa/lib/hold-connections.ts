// Keeps requests in flight so that Nginx counts them against limit_conn (specs/008-c4-exposicion, R10):
// the headers are complete and the body never ends. It prints one line once every request is open and
// stays until it is killed. Used by backend/api/scripts/public-check.sh.
// usage: node qa/lib/hold-connections.ts <port> <server name> <count> [<path> <KiB of body to send>]
import { setTimeout as sleep } from 'node:timers/promises';
import { connect, type TLSSocket } from 'node:tls';

const [port, servername, count, path = '/api/up', bodyKib = '0'] = process.argv.slice(2);
const total = Number(count);
const body = Buffer.alloc(Number(bodyKib) * 1024, ' ');
const MISSING_BYTES = 1_000;
// The api zone takes a burst of 800 and 50 requests per second: stay under both.
const AT_ONCE = 300;
const PER_SECOND = 40;
const KEEP_ALIVE_MS = Number(process.env.HOLD_KEEP_ALIVE_MS ?? 5_000);

const sockets: TLSSocket[] = [];
let rejected = 0;

function open(): Promise<void> {
  return new Promise((resolve, reject) => {
    const socket = connect(
      { host: '127.0.0.1', port: Number(port), servername, rejectUnauthorized: false },
      () => {
        socket.write(
          `POST ${path} HTTP/1.1\r\nHost: ${servername}\r\n` +
            `Content-Type: application/json\r\nContent-Length: ${body.length + MISSING_BYTES}\r\n\r\n`,
        );
        socket.write(body, () => resolve());
        // Not before: a keep-alive byte ahead of the request line makes Nginx answer 400.
        sockets.push(socket);
      },
    );
    // Any answer while the body is still incomplete is a rejection.
    socket.once('data', () => (rejected += 1));
    socket.on('error', reject);
  });
}

setInterval(() => sockets.forEach((socket) => socket.write(' ')), KEEP_ALIVE_MS);
await Promise.all(Array.from({ length: Math.min(total, AT_ONCE) }, open));
for (let opened = AT_ONCE; opened < total; opened += PER_SECOND) {
  await sleep(1_000);
  await Promise.all(Array.from({ length: Math.min(PER_SECOND, total - opened) }, open));
}
await sleep(1_000);
console.log(`held=${sockets.length} rejected=${rejected}`);
