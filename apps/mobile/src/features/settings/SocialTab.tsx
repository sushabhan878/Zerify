import React, { useEffect, useState } from 'react';
import { Link2, ListChecks, RefreshCw, Unlink } from 'lucide-react-native';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import * as WebBrowser from 'expo-web-browser';
import { AppState } from 'react-native';
import { useApi } from '@/lib/query';
import { messageOf } from '@/services/api';
import { SocialService, type ConnectablePlatform, type SocialAccount } from '@/services/social.service';
import { space } from '@/theme';
import { Avatar, Badge, Button, Card, ErrorState, IconButton, Notice, PlatformIcon, Row, SkeletonCards, Stack, Text, platformName, useConfirm, useToast } from '@/ui';
import { formatShortDate } from '@/utils/dates';
import { compactNumber } from '@/utils/text';
import { FacebookPagesSheet } from './FacebookPagesSheet';
import { CONNECTABLE, accountsOf, handleOf } from './social';

const KEYS = [['social-accounts'], ['account-analytics'], ['onboarding'], ['profile-summary'], ['creator-profile'], ['eligibility']];

export function SocialTab() {
  const toast = useToast();
  const confirm = useConfirm();
  const queryClient = useQueryClient();
  const [waiting, setWaiting] = useState(false);
  const [pagesOpen, setPagesOpen] = useState(false);
  const accounts = useApi(['social-accounts'], SocialService.accounts);
  const refresh = () => Promise.all(KEYS.map((queryKey) => queryClient.invalidateQueries({ queryKey })));

  // Sign-in happens in the browser, so the result is read from the server when the person comes back.
  useEffect(() => {
    if (!waiting) return;
    const subscription = AppState.addEventListener('change', (state) => { if (state === 'active') void Promise.all(KEYS.map((queryKey) => queryClient.invalidateQueries({ queryKey }))); });
    return () => subscription.remove();
  }, [waiting, queryClient]);

  const connect = useMutation({
    mutationFn: async (platform: ConnectablePlatform) => {
      const url = await SocialService.loginUrl(platform);
      if (!url || !/^https:\/\//.test(url)) throw new Error(`${platformName(platform)} sign-in is not available right now.`);
      setWaiting(true);
      await WebBrowser.openBrowserAsync(url);
    },
    onError: (error) => toast.error(messageOf(error)),
    onSettled: refresh,
  });
  const sync = useMutation({ mutationFn: (account: SocialAccount) => SocialService.sync(account.id), onSuccess: () => toast.success('Numbers updated'), onError: (error) => toast.error(messageOf(error)), onSettled: refresh });
  const disconnect = useMutation({ mutationFn: (account: SocialAccount) => SocialService.disconnect(account.id), onSuccess: () => toast.success('Account disconnected'), onError: (error) => toast.error(messageOf(error)), onSettled: refresh });
  const askDisconnect = async (platform: ConnectablePlatform, account: SocialAccount) => { if (await confirm({ title: `Disconnect ${platformName(platform)}?`, message: `Brands will no longer see ${handleOf(account) || 'this account'} on your profile.`, confirmLabel: 'Disconnect', danger: true })) disconnect.mutate(account); };

  if (accounts.isPending) return <SkeletonCards count={4} height={104} />;
  if (accounts.isError && !accounts.data) return <ErrorState message={messageOf(accounts.error)} onRetry={() => void accounts.refetch()} />;
  return (
    <>
      {waiting ? <Notice tone="blue" icon={Link2} action={<Button size="sm" variant="outline" title="Check now" onPress={() => void refresh()} />}>Finish signing in on the page that opened, then come back here.</Notice> : null}
      {CONNECTABLE.map((platform) => {
        const list = accountsOf(platform, accounts.data);
        return (
          <Card key={platform}>
            <Row gap={space.md}>
              <PlatformIcon platform={platform} size={26} />
              <Text size={15.5} weight="extrabold" style={{ flex: 1 }}>{platformName(platform)}</Text>
              {list.length ? <Badge size="sm" tone="emerald">Connected</Badge> : <Button size="sm" variant="soft" title="Connect" loading={connect.isPending && connect.variables === platform} disabled={connect.isPending} onPress={() => connect.mutate(platform)} />}
            </Row>
            {list.map((account) => (
              <Row key={account.id} gap={space.md}>
                <Avatar uri={account.avatar} name={account.username || platform} size={42} />
                <Stack gap={2} style={{ flex: 1, minWidth: 0 }}><Text size={14} weight="bold" lines={1}>{handleOf(account) || platformName(platform)}</Text><Text size={12} color="muted" lines={1}>{`${compactNumber(account.followerCount)} followers · ${formatShortDate(account.updatedAt)}`}</Text></Stack>
                <IconButton icon={RefreshCw} size={38} label={`Update ${handleOf(account)}`} disabled={sync.isPending} onPress={() => sync.mutate(account)} />
                <IconButton icon={Unlink} size={38} tone="rose" label={`Disconnect ${handleOf(account)}`} disabled={disconnect.isPending} onPress={() => void askDisconnect(platform, account)} />
              </Row>
            ))}
            {platform === 'facebook' && list.length ? <Button size="sm" variant="outline" icon={ListChecks} title="Choose pages" onPress={() => setPagesOpen(true)} /> : null}
          </Card>
        );
      })}
      <FacebookPagesSheet open={pagesOpen} onClose={() => setPagesOpen(false)} onDone={refresh} />
    </>
  );
}
