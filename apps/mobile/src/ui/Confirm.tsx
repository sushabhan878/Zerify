import React, { createContext, useCallback, useContext, useEffect, useId, useMemo, useState } from 'react';
import { BaseSheet } from './BaseSheet';
import { Button } from './Button';
import { Text } from './Text';

interface ConfirmOptions {
  title: string;
  message: string;
  confirmLabel?: string;
  cancelLabel?: string;
  danger?: boolean;
}
type Request = ConfirmOptions & { resolve: (value: boolean) => void };
interface ConfirmState {
  confirm: (options: ConfirmOptions) => Promise<boolean>;
  request: Request | null;
  open: boolean;
  answer: (value: boolean) => void;
  hosts: string[];
  register: (id: string) => () => void;
}

const ConfirmContext = createContext<ConfirmState | null>(null);

export function ConfirmProvider({ children }: { children: React.ReactNode }) {
  const [request, setRequest] = useState<Request | null>(null);
  const [open, setOpen] = useState(false);
  const [hosts, setHosts] = useState<string[]>([]);

  const confirm = useCallback(
    (options: ConfirmOptions) => new Promise<boolean>((resolve) => {
      setRequest({ ...options, resolve });
      setOpen(true);
    }),
    [],
  );
  const register = useCallback((id: string) => {
    setHosts((current) => [...current, id]);
    return () => setHosts((current) => current.filter((item) => item !== id));
  }, []);
  const value = useMemo(() => ({
    confirm,
    request,
    open,
    // The content stays while the sheet slides away, so it does not flash empty.
    answer: (result: boolean) => { setOpen(false); request?.resolve(result); },
    hosts,
    register,
  }), [confirm, request, open, hosts, register]);

  return (
    <ConfirmContext.Provider value={value}>
      {children}
      <ConfirmHost />
    </ConfirmContext.Provider>
  );
}

function useConfirmState() {
  const state = useContext(ConfirmContext);
  if (!state) throw new Error('useConfirm must be used inside ConfirmProvider');
  return state;
}

/** Draws the question. An open sheet has its own host, because a phone cannot place a second window above it from outside. */
export function ConfirmHost() {
  const id = useId();
  const { request, open, answer, hosts, register } = useConfirmState();
  useEffect(() => register(id), [id, register]);
  if (hosts[hosts.length - 1] !== id) return null;
  return (
    <BaseSheet
      open={open}
      onClose={() => answer(false)}
      title={request?.title || ''}
      footer={
        <>
          <Button flex variant="outline" title={request?.cancelLabel || 'Cancel'} onPress={() => answer(false)} />
          <Button flex variant={request?.danger ? 'danger' : 'primary'} title={request?.confirmLabel || 'Confirm'} onPress={() => answer(true)} />
        </>
      }
    >
      <Text size={14} color="secondary" style={{ lineHeight: 22 }}>{request?.message}</Text>
    </BaseSheet>
  );
}

export const useConfirm = () => useConfirmState().confirm;
