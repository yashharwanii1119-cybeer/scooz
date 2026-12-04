const fs = require('fs');
const path = require('path');
const { execFileSync } = require('child_process');
const EmbeddedPostgres = require('embedded-postgres').default;

const DB_PORT = parseInt(process.env.POSTGRES_PORT || '5434', 10);
const DB_USER = process.env.POSTGRES_USER || 'postgres';
const DB_PASSWORD = process.env.POSTGRES_PASSWORD || 'postgres';
const DB_NAME = process.env.POSTGRES_DB || 'footflow';
const DATA_DIR = path.resolve(__dirname, '../../.pgdata');

const pg = new EmbeddedPostgres({
  port: DB_PORT,
  databaseDir: DATA_DIR,
  user: DB_USER,
  password: DB_PASSWORD,
  initialDatabase: DB_NAME,
  persistent: true,
  initdbFlags: ['--encoding=UTF8', '--locale=C'],
});

function stopStandaloneCluster() {
  const pgCtlPath = path.resolve(
    __dirname,
    '../node_modules/@embedded-postgres/windows-x64/native/bin/pg_ctl.exe'
  );
  if (fs.existsSync(pgCtlPath) && fs.existsSync(path.join(DATA_DIR, 'postmaster.pid'))) {
    execFileSync(pgCtlPath, ['-D', DATA_DIR, 'stop', '-m', 'fast'], { stdio: 'inherit' });
    return true;
  }
  return false;
}

async function main() {
  const action = process.argv[2] || 'start';

  if (action === 'init') {
    console.log(`[DB] Initializing PostgreSQL cluster at ${DATA_DIR}...`);
    if (!fs.existsSync(DATA_DIR)) {
      await pg.initialise();
      console.log('[DB] PostgreSQL cluster initialized successfully.');
    } else {
      console.log('[DB] Data directory already exists.');
    }
  } else if (action === 'start') {
    if (!fs.existsSync(DATA_DIR)) {
      console.log('[DB] Data directory not found. Initializing first...');
      await pg.initialise();
    }
    console.log(`[DB] Starting PostgreSQL on port ${DB_PORT}...`);
    await pg.start();
    console.log(`[DB] PostgreSQL is running on port ${DB_PORT} (DB: ${DB_NAME}).`);
    console.log('[DB] Press Ctrl+C to stop.');

    const cleanup = async () => {
      console.log('\n[DB] Stopping PostgreSQL...');
      try {
        await pg.stop();
        console.log('[DB] PostgreSQL stopped cleanly.');
      } catch (err) {
        console.error('[DB] Error during stop:', err);
      }
      process.exit(0);
    };

    process.on('SIGINT', cleanup);
    process.on('SIGTERM', cleanup);

    setInterval(() => {}, 1000 * 60 * 60);
  } else if (action === 'stop') {
    console.log('[DB] Stopping PostgreSQL...');
    try {
      await pg.stop();
      stopStandaloneCluster();
      console.log('[DB] PostgreSQL stopped.');
    } catch (err) {
      console.error('[DB] Stop error:', err.message);
    }
  } else {
    console.error(`Unknown action: ${action}. Use init, start, or stop.`);
    process.exit(1);
  }
}

if (require.main === module) {
  main().catch((err) => {
    console.error('[DB Error]', err);
    process.exit(1);
  });
}

module.exports = { pg, DATA_DIR, DB_PORT, DB_NAME, stopStandaloneCluster };
