import React, { useEffect, useState } from 'react';
import { CloudUpload, CloudOff, RefreshCw, Loader2 } from 'lucide-react';
import { subscribe, tryDrain, refreshPendingCount, SyncStatus } from '../lib/syncService';
import { cn } from '../lib/utils';

interface Props {
  compact?: boolean;
  className?: string;
}

/**
 * Small header pill showing outbox state:
 *  - hidden when nothing is pending
 *  - "2 photos syncing" while draining
 *  - "2 photos queued" when offline
 *  - "Retry" action when a drain failed
 */
export function SyncStatusBadge({ compact = false, className }: Props) {
  const [status, setStatus] = useState<SyncStatus>({ pending: 0, draining: false });
  const [online, setOnline] = useState(
    typeof navigator !== 'undefined' ? navigator.onLine : true
  );

  useEffect(() => {
    const unsub = subscribe(setStatus);
    const onOnline = () => setOnline(true);
    const onOffline = () => setOnline(false);
    window.addEventListener('online', onOnline);
    window.addEventListener('offline', onOffline);
    refreshPendingCount().catch(() => {});
    return () => {
      unsub();
      window.removeEventListener('online', onOnline);
      window.removeEventListener('offline', onOffline);
    };
  }, []);

  if (status.pending === 0 && !status.draining) return null;

  const label = (() => {
    if (status.draining) return `Syncing ${status.pending} photo${status.pending === 1 ? '' : 's'}`;
    if (!online) return `${status.pending} queued offline`;
    if (status.lastError) return `${status.pending} pending — retry`;
    return `${status.pending} pending sync`;
  })();

  const Icon = status.draining
    ? Loader2
    : !online
    ? CloudOff
    : status.lastError
    ? RefreshCw
    : CloudUpload;

  const tone = status.draining
    ? 'bg-ranch-field/15 border-ranch-field/40 text-ranch-field'
    : !online
    ? 'bg-red-950/40 border-red-900/50 text-red-300'
    : status.lastError
    ? 'bg-amber-950/40 border-amber-900/50 text-amber-300'
    : 'bg-ranch-sidebar/60 border-ranch-line text-ranch-sage';

  return (
    <button
      type="button"
      onClick={() => tryDrain().catch(() => {})}
      disabled={status.draining || !online}
      title="Tap to retry photo uploads"
      className={cn(
        'flex items-center gap-2 px-3 py-1.5 rounded-full border text-[10px] font-black uppercase tracking-widest transition-all',
        tone,
        !status.draining && online && 'hover:scale-[1.02] cursor-pointer',
        className
      )}
    >
      <Icon size={compact ? 12 : 14} className={cn(status.draining && 'animate-spin')} />
      {!compact && <span>{label}</span>}
      {compact && <span>{status.pending}</span>}
    </button>
  );
}
