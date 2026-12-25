// Read-only report: which migrations a database lacks and what differs from the code's schema.
// Needs DATABASE_URL in the environment and the repository root as the working directory.
import { spawnSync } from 'node:child_process';
import { createRequire } from 'node:module';
import path from 'node:path';

const require = createRequire(path.resolve('apps/backend/package.json'));
const schema = 'apps/backend/prisma/schema.prisma';
const prismaCli = require.resolve('prisma/build/index.js');

function prisma(title, args) {
  console.log(`\n== ${title}`);
  const run = spawnSync(process.execPath, [prismaCli, ...args], { encoding: 'utf8', env: process.env });
  console.log(`${run.stdout}${run.stderr}`.trim());
  console.log(`(exit ${run.status})`);
}

prisma('Migrations', ['migrate', 'status', '--schema', schema]);
prisma('SQL that would bring this database to the schema (not run)', [
  'migrate', 'diff', '--from-schema-datasource', schema, '--to-schema-datamodel', schema, '--script',
]);

const { PrismaClient } = require('@prisma/client');
const db = new PrismaClient({ log: [] });
const counts = ['users', 'social_accounts', 'campaigns', 'campaign_reviews', 'email_verifications',
  'revoked_sessions', 'social_scheduler_leases', 'zerify_payments', 'brand_wallets', '_prisma_migrations'];
console.log('\n== Row counts');
try {
  await db.$transaction(async (tx) => {
    await tx.$executeRawUnsafe('SET TRANSACTION READ ONLY');
    for (const table of counts) {
      const [{ found }] = await tx.$queryRawUnsafe(`SELECT to_regclass('public."${table}"') IS NOT NULL AS found`);
      if (!found) { console.log(`${table}: no such table`); continue; }
      const [{ n }] = await tx.$queryRawUnsafe(`SELECT count(*)::int AS n FROM "${table}"`);
      console.log(`${table}: ${n}`);
    }
  }, { timeout: 60000, maxWait: 20000 });
} catch (error) {
  console.log(`Could not count rows: ${String(error.message).split('\n').pop()}`);
  process.exitCode = 1;
} finally {
  await db.$disconnect();
}
