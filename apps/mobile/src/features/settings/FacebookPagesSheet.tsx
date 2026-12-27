import React, { useState } from 'react';
import { useMutation } from '@tanstack/react-query';
import { useApi } from '@/lib/query';
import { messageOf } from '@/services/api';
import { SocialService } from '@/services/social.service';
import { Button, Checkbox, ErrorState, Notice, Sheet, SkeletonCards, Text, useToast } from '@/ui';

export function FacebookPagesSheet({ open, onClose, onDone }: { open: boolean; onClose: () => void; onDone: () => unknown }) {
  const toast = useToast();
  // Null until the person changes something; until then the pages already linked are the selection.
  const [chosen, setChosen] = useState<string[] | null>(null);
  const query = useApi(['facebook-pages'], SocialService.facebookPages, { enabled: open });
  const pages = query.data ?? [];
  const linked = pages.filter((page) => page.isConnected);
  const selected = chosen ?? (linked.length ? linked : pages).map((page) => page.id);
  const close = () => { setChosen(null); onClose(); };
  const save = useMutation({
    mutationFn: () => SocialService.selectFacebookPages(selected),
    onSuccess: () => { toast.success('Facebook pages updated'); close(); },
    onSettled: onDone,
  });
  return (
    <Sheet open={open} onClose={close} locked={save.isPending} title="Facebook pages" subtitle="Choose the pages to show on your profile" footer={<Button flex size="lg" title="Save pages" loading={save.isPending} disabled={!selected.length || !pages.length} onPress={() => save.mutate()} />}>
      {save.isError ? <Notice tone="rose">{messageOf(save.error)}</Notice> : null}
      {query.isError ? <ErrorState message={messageOf(query.error)} onRetry={() => void query.refetch()} />
        : !query.data ? <SkeletonCards count={2} height={56} />
          : pages.length ? pages.map((page) => <Checkbox key={page.id} label={page.name} checked={selected.includes(page.id)} onChange={(on) => setChosen(on ? [...selected, page.id] : selected.filter((id) => id !== page.id))} />)
            : <Text size={13.5} color="muted" align="center">No pages were found for this Facebook account.</Text>}
    </Sheet>
  );
}
