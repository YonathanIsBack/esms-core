const fs = require('fs');
const path = require('path');
const mysql = require('mysql2/promise');

function readEnvironmentFile() {
  const environmentPath = path.join(process.cwd(), '.env');

  if (!fs.existsSync(environmentPath)) {
    return {};
  }

  return Object.fromEntries(
    fs
      .readFileSync(environmentPath, 'utf8')
      .split(/\r?\n/)
      .filter((line) => line.includes('=') && !line.startsWith('#'))
      .map((line) => {
        const separatorIndex = line.indexOf('=');
        return [
          line.slice(0, separatorIndex).trim(),
          line.slice(separatorIndex + 1).trim(),
        ];
      }),
  );
}

async function runMigrations() {
  const environment = readEnvironmentFile();
  const connection = await mysql.createConnection({
    host: environment.DATABASE_HOST,
    user: environment.DATABASE_USERNAME,
    password: environment.DATABASE_PASSWORD,
    database: environment.DATABASE_NAME,
    multipleStatements: true,
  });

  const migrationDirectory = path.join(process.cwd(), 'database', 'migration');
  const migrationFiles = fs
    .readdirSync(migrationDirectory)
    .filter((fileName) => fileName.endsWith('.sql'))
    .sort();

  for (const migrationFile of migrationFiles) {
    const migrationSql = fs.readFileSync(
      path.join(migrationDirectory, migrationFile),
      'utf8',
    );

    await connection.query(migrationSql);
    console.log(`applied ${migrationFile}`);
  }

  await connection.end();
}

runMigrations().catch((error) => {
  console.error('migration failed', error.message);
  process.exitCode = 1;
});
