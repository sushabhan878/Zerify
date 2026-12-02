"use client";

import { useEffect, useRef } from "react";
import type { ConnectionStatus } from "./useMessagingSocket";

/** Reconcile once after a real reconnect, using the latest conversation state. */
export function useReconnectEffect(
  status: ConnectionStatus,
  reconnect: () => void,
) {
  const callback = useRef(reconnect);
  callback.current = reconnect;
  const connectedBefore = useRef(false);
  const previous = useRef(status);
  useEffect(() => {
    const transitioned = previous.current !== status;
    previous.current = status;
    if (status !== "CONNECTED") return;
    if (connectedBefore.current && transitioned) callback.current();
    connectedBefore.current = true;
  }, [status]);
}
