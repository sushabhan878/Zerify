import { useMutation, useQueryClient } from '@tanstack/react-query';
import { router } from 'expo-router';
import { messageOf } from '@/services/api';
import { MessagingService } from '@/services/messaging.service';
import { useToast } from '@/ui';

/** Opens the chat with someone, creating it first when needed. */
export function useOpenChat() {
  const toast = useToast();
  const queryClient = useQueryClient();
  const chat = useMutation({
    mutationFn: ({ userId, campaignId }: { userId?: string | null; campaignId?: string; key?: string }) => {
      if (!userId) throw new Error('The contact details for this chat are missing.');
      return MessagingService.createConversation({ participantId: userId, campaignId });
    },
    onSuccess: ({ conversationId }) => {
      void queryClient.invalidateQueries({ queryKey: ['conversations'] });
      router.push(`/chat/${conversationId}`);
    },
    onError: (error) => toast.error(messageOf(error, 'Could not open the chat')),
  });
  return {
    open: (userId?: string | null, campaignId?: string, key?: string) => { if (!chat.isPending) chat.mutate({ userId, campaignId, key }); },
    /** The `key` of the button that is waiting, so only that one shows a spinner. */
    pendingKey: chat.isPending ? chat.variables?.key : undefined,
  };
}
