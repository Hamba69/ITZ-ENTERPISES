'use client';
import { useEffect, useRef } from 'react';
import { createClient } from './supabase/client';

const eventName = 'itz-shared-data-changed';
// This channel carries only invalidations. Business data always comes from authorised APIs.
export function announceSharedChange() {
  window.dispatchEvent(new Event(eventName));
  try {
    const channel = new BroadcastChannel(eventName);
    channel.postMessage('refresh');
    channel.close();
  } catch {
    /* polling remains available */
  }
}

export function useSharedRefresh(
  enabled: boolean,
  refresh: (signal: AbortSignal) => Promise<void>,
) {
  const callback = useRef(refresh);
  callback.current = refresh;
  useEffect(() => {
    if (!enabled) return;
    const abort = new AbortController();
    let running = false,
      queued = false;
    let local: BroadcastChannel | undefined;
    let realtime: ReturnType<ReturnType<typeof createClient>['channel']> | undefined;
    let client: ReturnType<typeof createClient> | undefined;
    async function tick() {
      if (abort.signal.aborted || document.visibilityState === 'hidden' || !navigator.onLine)
        return;
      if (running) {
        queued = true;
        return;
      }
      running = true;
      try {
        await callback.current(abort.signal);
      } catch {
        /* callers display failures without discarding data */
      } finally {
        running = false;
        if (queued) {
          queued = false;
          if (!abort.signal.aborted) void tick();
        }
      }
    }
    const invalidate = () => {
      void tick();
    };
    const timer = window.setInterval(invalidate, 3000);
    window.addEventListener('focus', invalidate);
    window.addEventListener('online', invalidate);
    window.addEventListener(eventName, invalidate);
    document.addEventListener('visibilitychange', invalidate);
    try {
      local = new BroadcastChannel(eventName);
      local.onmessage = invalidate;
    } catch {
      /* optional */
    }
    try {
      client = createClient();
      void client.auth
        .getSession()
        .then(({ data }) => {
          const owner = data.session?.user.app_metadata?.itz_workspace_owner_id;
          if (
            abort.signal.aborted ||
            !data.session ||
            typeof owner !== 'string' ||
            !/^[0-9a-f-]{36}$/i.test(owner)
          )
            return;
          // Only a small owner-scoped revision row is published; never documents or bearer tokens.
          realtime = client!
            .channel(`itz-updates-${crypto.randomUUID()}`)
            .on(
              'postgres_changes',
              {
                event: 'INSERT',
                schema: 'public',
                table: 'itz_workspace_changes',
                filter: `owner_id=eq.${owner}`,
              },
              invalidate,
            )
            .on(
              'postgres_changes',
              {
                event: 'UPDATE',
                schema: 'public',
                table: 'itz_workspace_changes',
                filter: `owner_id=eq.${owner}`,
              },
              invalidate,
            )
            .subscribe((status) => {
              if (status === 'SUBSCRIBED') invalidate();
            });
        })
        .catch(() => {});
    } catch {
      /* polling works even before the optional Realtime migration is applied */
    }
    return () => {
      abort.abort();
      window.clearInterval(timer);
      local?.close();
      window.removeEventListener('focus', invalidate);
      window.removeEventListener('online', invalidate);
      window.removeEventListener(eventName, invalidate);
      document.removeEventListener('visibilitychange', invalidate);
      if (realtime && client) void client.removeChannel(realtime);
    };
  }, [enabled]);
}
