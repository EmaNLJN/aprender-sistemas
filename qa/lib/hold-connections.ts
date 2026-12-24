// Keeps requests in flight so that Nginx counts them against limit_conn (specs/008-c4-exposicion, R10):
// the headers are complete and the body never ends. It prints one line once every request is open and
// stays until it is killed. Used by backend/api/scripts/public-check.sh.
// usage: node qa/lib/hold-connections.ts <port> <server name> <count>
import { setTimeout as sleep } from 'node:timers/promises';
import { connect, type TLSSocket } from 'node:tls';

const [port, servername, count] = process.argv.slice(2);
const total = Number(count);
// The api zone takes a burst of 400 and 50 requests per second: stay under both.
const AT_ONCE = 300;
const PER_SECOND = 40;
const KEEP_ALIVE_MS = 5_000;

const sockets: TLSSocket[] = [];
let rejected = 0;

function open(): Promise<void> {
  return new Promise((resolve, reject) => {
    const socket = connect(
      { host: '127.0.0.1', port: Number(port), servername, rejectUnauthorized: false },
      () => {
        socket.write(
          `POST /api/progress/import HTTP/1.1\r\nHost: ${servername}\r\n` +
            'Content-Type: application/json\r\nContent-Length: 100000\r\n\r\n',
          () => resolve(),
        );
      },
    );
    // Any answer while the body is still incomplete is a rejection.
    socket.once('data', () => (rejected += 1));
    socket.on('error', reject);
    sockets.push(socket);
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
