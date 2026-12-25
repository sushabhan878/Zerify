import { PrismaClient } from '@prisma/client';
import { decryptToken, encryptToken, requireSocialEncryptionSecret } from '../src/modules/social/utils/crypto.util';

function reencrypt(value: string): string {
  // Seed data and disconnected accounts use marker strings instead of ciphertext.
  if (!value.includes(':')) return value;
  return encryptToken(decryptToken(value));
}

async function main() {
  requireSocialEncryptionSecret();
  if (!process.env.DATABASE_URL) throw new Error('DATABASE_URL must be configured');
  const apply = process.argv.includes('--apply');
  const prisma = new PrismaClient();
  let cursor: string | undefined;
  let eligible = 0;
  let updated = 0;
  let conflicts = 0;
  let failed = 0;

  try {
    for (;;) {
      const accounts = await prisma.socialAccount.findMany({
        where: cursor ? { id: { gt: cursor } } : undefined,
        orderBy: { id: 'asc' },
        take: 100,
        select: { id: true, accessToken: true, refreshToken: true },
      });
      if (!accounts.length) break;

      for (const account of accounts) {
        try {
          const accessToken = reencrypt(account.accessToken);
          const refreshToken = account.refreshToken && reencrypt(account.refreshToken);
          if (accessToken === account.accessToken && refreshToken === account.refreshToken) continue;

          eligible++;
          if (apply) {
            const result = await prisma.socialAccount.updateMany({
              where: account,
              data: { accessToken, refreshToken },
            });
            updated += result.count;
            if (!result.count) conflicts++;
          }
        } catch {
          failed++;
          console.error('Could not rotate social account', account.id);
        }
      }
      cursor = accounts[accounts.length - 1].id;
    }
  } finally {
    await prisma.$disconnect();
  }
  console.log({ mode: apply ? 'apply' : 'dry run', eligible, updated, conflicts, failed });
  if (failed || conflicts) process.exitCode = 1;
}

main().catch(() => {
  console.error('Social credential rotation failed. Check configuration and database connectivity.');
  process.exitCode = 1;
});
