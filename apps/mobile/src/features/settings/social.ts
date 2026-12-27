import type { ConnectablePlatform, SocialAccount } from '@/services/social.service';

export const CONNECTABLE: ConnectablePlatform[] = ['instagram', 'facebook', 'youtube', 'x', 'linkedin', 'threads'];
const ALIASES: Partial<Record<ConnectablePlatform, string[]>> = { x: ['X', 'TWITTER'], facebook: ['FACEBOOK', 'META'] };

/** Connected accounts for one platform. Facebook can have several: the person and each page. */
export const accountsOf = (platform: ConnectablePlatform, accounts: SocialAccount[]) =>
  accounts.filter((account) => (!account.status || account.status.toUpperCase() === 'CONNECTED') && (ALIASES[platform] ?? [platform.toUpperCase()]).includes((account.platform || '').toUpperCase()));

export const handleOf = (account: SocialAccount) => { const name = account.handle || account.username || ''; return name && !name.includes(' ') ? `@${name.replace(/^@/, '')}` : name; };
