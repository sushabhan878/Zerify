import { useMemo } from 'react';
import { useApi } from '@/lib/query';
import { ApplicationService } from '@/services/application.service';

export const useMyApplications = () => useApi(['my-applications'], ApplicationService.getMyApplications);

/** A withdrawn application can be sent again, so it does not count as applied. */
export function useAppliedIds() {
  const { data } = useMyApplications();
  return useMemo(() => new Set((data ?? []).filter((item) => item.status !== 'WITHDRAWN').map((item) => item.campaignId)), [data]);
}
