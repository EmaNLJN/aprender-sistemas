import assert from 'node:assert/strict';
import { execFileSync, spawn } from 'node:child_process';
import { once } from 'node:events';
import { mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { connect, createServer as createTcpServer, type AddressInfo, type Server } from 'node:net';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { createServer as createTlsServer, type TLSSocket } from 'node:tls';

// qa/lib/hold-connections.ts measures limit_conn in public-check.sh: a request that it breaks by itself
// looks like a rejection of Nginx.
const COUNT = 5;
const KEEP_ALIVE_MS = 100;
const SLOW_HANDSHAKE_MS = 350;

const work = mkdtempSync(path.join(tmpdir(), 'hold-connections-'));
const key = path.join(work, 'key.pem');
const certificate = path.join(work, 'certificate.pem');
execFileSync(
  'openssl',
  [
    'req',
    '-x509',
    '-newkey',
    'rsa:2048',
    '-nodes',
    '-days',
    '1',
    '-subj',
    '/CN=taller.test',
  ].concat(['-keyout', key, '-out', certificate]),
  { stdio: 'ignore' },
);

async function listen(server: Server): Promise<number> {
  server.listen(0, '127.0.0.1');
  await once(server, 'listening');
  return (server.address() as AddressInfo).port;
}

interface Run {
  report: string;
  received: string[];
}

// Holds COUNT requests against a server whose TLS handshake takes longer than one keep-alive period.
async function holdAgainst(onRequest: (request: string, socket: TLSSocket) => void): Promise<Run> {
  const received: string[] = [];
  const nginx = createTlsServer(
    { key: readFileSync(key), cert: readFileSync(certificate) },
    (socket) => {
      const index = received.push('') - 1;
      socket.on('error', () => {});
      socket.on('data', (chunk) => {
        const isFirst = received[index] === '';
        received[index] += chunk.toString('latin1');
        if (isFirst) onRequest(received[index], socket);
      });
    },
  );
  const nginxPort = await listen(nginx);
  const slowNetwork = createTcpServer((client) => {
    client.on('error', () => {});
    setTimeout(() => {
      const upstream = connect(nginxPort, '127.0.0.1');
      upstream.on('error', () => {});
      client.pipe(upstream).pipe(client);
    }, SLOW_HANDSHAKE_MS);
  });
  const port = await listen(slowNetwork);

  const script = path.join(import.meta.dirname, 'lib/hold-connections.ts');
  const holder = spawn(process.execPath, [script, String(port), 'taller.test', String(COUNT)], {
    env: { ...process.env, HOLD_KEEP_ALIVE_MS: String(KEEP_ALIVE_MS) },
    stdio: ['ignore', 'pipe', 'inherit'],
  });
  const [report] = await once(holder.stdout, 'data');
  holder.kill();
  nginx.close();
  slowNetwork.close();
  return { report: String(report).trim(), received };
}

// Nginx answers 400 at once when the request line does not start with a method.
function rejectMalformed(request: string, socket: TLSSocket): void {
  if (!/^[A-Z]/.test(request)) socket.write('HTTP/1.1 400 Bad Request\r\n\r\n');
}

try {
  const slow = await holdAgainst(rejectMalformed);
  assert.equal(slow.report, 'held=5 rejected=0', 'a slow handshake is not a rejection');
  assert.equal(slow.received.length, COUNT);
  for (const request of slow.received) {
    assert.match(
      request,
      /^POST \/api\/up HTTP\/1\.1\r\n/,
      'the request line is the first thing sent',
    );
    assert.match(request, /\r\n\r\n +$/, 'the open request keeps receiving bytes of its body');
  }

  const full = await holdAgainst((_request, socket) => {
    socket.write('HTTP/1.1 429 Too Many Requests\r\n\r\n');
  });
  assert.equal(full.report, 'held=5 rejected=5', 'an answer before the body ends is a rejection');
} finally {
  rmSync(work, { recursive: true, force: true });
}

console.log('PASS: held requests start with their request line, even when the handshake is slow');
