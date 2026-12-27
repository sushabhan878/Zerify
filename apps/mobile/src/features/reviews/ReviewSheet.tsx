import React, { useState } from 'react';
import { Star } from 'lucide-react-native';
import { useMutation, useQuery } from '@tanstack/react-query';
import { useOnOpen } from '@/hooks/useSheetState';
import { messageOf } from '@/services/api';
import { ReviewService } from '@/services/review.service';
import { Button, Counter, ErrorState, Input, Notice, Rating, Sheet, SkeletonCards, Stack, Text, useToast } from '@/ui';

const LABELS = ['', 'Below average', 'Average', 'Good', 'Excellent', 'Outstanding'];
export interface ReviewTarget { campaignId: string; type: 'BRAND_TO_INFLUENCER' | 'INFLUENCER_TO_BRAND'; name: string; influencerId?: string }

/** Rates the other side after a collaboration. Every question needs an answer; none is filled in beforehand. */
export function ReviewSheet({ target, onClose, onDone }: { target: ReviewTarget | null; onClose: () => void; onDone: () => unknown }) {
  const toast = useToast();
  const [ratings, setRatings] = useState<Record<string, number>>({});
  const [comment, setComment] = useState('');
  const [problem, setProblem] = useState('');
  useOnOpen(!!target, () => { setRatings({}); setComment(''); setProblem(''); });
  const questions = useQuery({ queryKey: ['review-questions', target?.type], queryFn: () => ReviewService.getReviewQuestions(target!.type), enabled: !!target, staleTime: 10 * 60_000 });
  const items = questions.data ?? [];

  const send = useMutation({
    mutationFn: (to: ReviewTarget) => ReviewService.submitReview({ campaignId: to.campaignId, reviewType: to.type, revieweeInfluencerId: to.influencerId, comment: comment.trim() || undefined, ratings: items.map(({ id }) => ({ questionId: id, rating: ratings[id] })) }),
    onSuccess: () => { toast.success('Thank you, your review was sent'); onClose(); void onDone(); },
    onError: (error) => setProblem(messageOf(error)),
  });
  const submit = () => {
    if (!target) return;
    if (items.some(({ id }) => !ratings[id])) return setProblem('Answer every question before sending.');
    setProblem('');
    send.mutate(target);
  };

  return (
    <Sheet open={!!target} onClose={onClose} locked={send.isPending} tall title="Leave a review" subtitle={target ? `How was working with ${target.name}?` : undefined} footer={<Button flex size="lg" icon={Star} title="Send review" loading={send.isPending} disabled={!items.length} onPress={submit} />}>
      {problem ? <Notice tone="rose">{problem}</Notice> : null}
      {questions.isError ? <ErrorState message={messageOf(questions.error)} onRetry={() => void questions.refetch()} />
        : !questions.data ? <SkeletonCards count={3} height={110} />
          : !items.length ? <Notice>There are no review questions right now. Please try again later.</Notice>
            : items.map((question) => (
              <Stack key={question.id} gap={6}>
                <Text size={14} weight="semibold">{question.text}</Text>
                <Rating value={ratings[question.id] ?? 0} onChange={(value) => { setProblem(''); setRatings((current) => ({ ...current, [question.id]: value })); }} />
                <Text size={12} color="muted">{LABELS[ratings[question.id] ?? 0] || 'Tap to rate'}</Text>
              </Stack>
            ))}
      <Input label="Comments (optional)" multiline maxLength={1000} right={<Counter value={comment} max={1000} />} value={comment} onChangeText={setComment} placeholder="Anything else worth sharing?" />
    </Sheet>
  );
}
