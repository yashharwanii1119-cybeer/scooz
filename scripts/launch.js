const fs = require('fs');
const net = require('net');
const path = require('path');
const { spawn, execSync } = require('child_process');
const { pg, DATA_DIR, DB_PORT, DB_NAME, stopStandaloneCluster } = require('../backend/scripts/manage-db');

const ROOT_DIR = path.resolve(__dirname, '..');
const isWindows = process.platform === 'win32';
const npmCmd = isWindows ? 'npm.cmd' : 'npm';

let startedPgHere = false;
let shuttingDown = false;
const children = [];

function checkPortOpen(port, host = '127.0.0.1') {
  return new Promise((resolve) => {
    const socket = new net.Socket();
    socket.setTimeout(1000);
    socket.once('connect', () => {
      socket.destroy();
      resolve(true);
    });
    socket.once('timeout', () => {
      socket.destroy();
      resolve(false);
    });
    socket.once('error', () => {
      socket.destroy();
      resolve(false);
    });
    socket.connect(port, host);
  });
}

async function waitForPort(port, timeoutMs = 30000) {
  const start = Date.now();
  while (Date.now() - start < timeoutMs) {
    if (await checkPortOpen(port)) {
      return;
    }
    await new Promise((r) => setTimeout(r, 500));
  }
  throw new Error(`Timed out waiting for PostgreSQL on port ${port}`);
}

function prefixStream(stream, label, writer) {
  let buffer = '';
  stream.on('data', (chunk) => {
    buffer += chunk.toString();
    const lines = buffer.split(/\r?\n/);
    buffer = lines.pop() || '';
    for (const line of lines) {
      writer.write(`[${label}] ${line}\n`);
    }
  });
  stream.on('end', () => {
    if (buffer.length > 0) {
      writer.write(`[${label}] ${buffer}\n`);
    }
  });
}

function spawnService(label, args) {
  const child = spawn(npmCmd, args, {
    cwd: ROOT_DIR,
    shell: isWindows,
    stdio: ['ignore', 'pipe', 'pipe'],
  });
  prefixStream(child.stdout, label, process.stdout);
  prefixStream(child.stderr, label, process.stderr);
  children.push(child);

  child.on('exit', (code) => {
    if (!shuttingDown) {
      console.error(`[${label}] Exited unexpectedly with code ${code}. Shutting down...`);
      shutdown(code || 1);
    }
  });
  return child;
}

function killChildTree(child) {
  if (!child || child.killed || child.exitCode !== null) return;
  try {
    if (isWindows) {
      execSync(`taskkill /PID ${child.pid} /T /F`, { stdio: 'ignore' });
    } else {
      child.kill('SIGTERM');
    }
  } catch {
    // ignore already exited
  }
}

async function shutdown(exitCode = 0) {
  if (shuttingDown) return;
  shuttingDown = true;
  console.log('\n[Launch] Stopping FootFlow services...');

  for (const child of children) {
    killChildTree(child);
  }

  if (startedPgHere) {
    console.log('[Launch] Stopping embedded PostgreSQL...');
    try {
      await pg.stop();
      stopStandaloneCluster();
      console.log('[Launch] PostgreSQL stopped cleanly.');
    } catch (err) {
      console.error('[Launch] PostgreSQL stop warning:', err.message);
    }
  }

  process.exit(exitCode);
}

async function main() {
  console.log('=========================================');
  console.log('  FootFlow — Unified Production Launcher');
  console.log('=========================================');

  const alreadyRunning = await checkPortOpen(DB_PORT);
  if (alreadyRunning) {
    console.log(`[DB] PostgreSQL already listening on port ${DB_PORT}.`);
  } else {
    if (!fs.existsSync(DATA_DIR)) {
      console.log(`[DB] Initializing PostgreSQL cluster at ${DATA_DIR}...`);
      await pg.initialise();
    }
    console.log(`[DB] Starting PostgreSQL on port ${DB_PORT} (DB: ${DB_NAME})...`);
    await pg.start();
    startedPgHere = true;
    await waitForPort(DB_PORT, 30000);
    console.log(`[DB] PostgreSQL is ready on port ${DB_PORT}.`);
  }

  console.log('[Launch] Starting Backend (5001) and Frontend (3000)...');
  spawnService('BACKEND', ['run', 'dev', '--prefix', 'backend']);
  spawnService('FRONTEND', ['run', 'dev', '--prefix', 'frontend']);

  process.on('SIGINT', () => shutdown(0));
  process.on('SIGTERM', () => shutdown(0));
}

main().catch(async (err) => {
  console.error('[Launch Error]', err);
  await shutdown(1);
});
