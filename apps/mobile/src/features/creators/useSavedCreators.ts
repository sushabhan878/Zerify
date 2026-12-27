import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useApi } from '@/lib/query';
import { messageOf } from '@/services/api';
import { DirectoryService } from '@/services/directory.service';
import { useToast } from '@/ui';

const KEY = ['brand', 'saved-ids'];

/** Bookmarks are stored on the server, so they match the website. The heart changes at once and is undone if saving fails. */
export function useSavedCreators() {
  const toast = useToast();
  const queryClient = useQueryClient();
  const query = useApi<string[]>(KEY, DirectoryService.savedCreatorIds);
  const ids = query.data ?? [];
  const flip = (id: string) => queryClient.setQueryData<string[]>(KEY, (current = []) => (current.includes(id) ? current.filter((item) => item !== id) : [...current, id]));
  const change = useMutation({
    mutationFn: DirectoryService.toggleSavedCreator,
    onMutate: async (id: string) => { await queryClient.cancelQueries({ queryKey: KEY }); flip(id); },
    onError: (error, id) => { flip(id); toast.error(messageOf(error)); },
    onSettled: () => Promise.all([queryClient.invalidateQueries({ queryKey: KEY }), queryClient.invalidateQueries({ queryKey: ['brand', 'saved-creators'] })]),
  });
  return { has: (id: string) => ids.includes(id), toggle: (id: string) => { if (query.data && !(change.isPending && change.variables === id)) change.mutate(id); } };
}
