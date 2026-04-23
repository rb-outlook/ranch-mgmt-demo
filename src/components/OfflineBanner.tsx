import React, { useState, useEffect } from 'react';
import { WifiOff, RefreshCcw } from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import { subscribe, SyncStatus } from '../lib/syncService';

export function OfflineBanner() {
  const [isOnline, setIsOnline] = useState(
    typeof navigator !== 'undefined' ? navigator.onLine : true
  );
  const [showSyncSuccess, setShowSyncSuccess] = useState(false);
  const [status, setStatus] = useState<SyncStatus>({ pending: 0, draining: false });

  useEffect(() => {
    const handleOnline = () => {
      setIsOnline(true);
      setShowSyncSuccess(true);
      setTimeout(() => setShowSyncSuccess(false), 3000);
    };
    const handleOffline = () => setIsOnline(false);

    window.addEventListener('online', handleOnline);
    window.addEventListener('offline', handleOffline);
    const unsub = subscribe(setStatus);

    return () => {
      window.removeEventListener('online', handleOnline);
      window.removeEventListener('offline', handleOffline);
      unsub();
    };
  }, []);

  const offlineMsg =
    status.pending > 0
      ? `Field Mode: Offline — ${status.pending} photo${status.pending === 1 ? '' : 's'} queued`
      : 'Field Mode: Offline (Data caching enabled)';

  return (
    <div className="fixed top-0 left-0 right-0 z-[200] pointer-events-none">
      <AnimatePresence>
        {!isOnline && (
          <motion.div
            initial={{ y: -100 }}
            animate={{ y: 0 }}
            exit={{ y: -100 }}
            className="bg-red-600 text-white p-2 flex items-center justify-center gap-3 shadow-lg pointer-events-auto"
          >
            <WifiOff size={16} />
            <span className="text-[10px] font-black uppercase tracking-widest">{offlineMsg}</span>
          </motion.div>
        )}
        {showSyncSuccess && (
          <motion.div
            initial={{ y: -100 }}
            animate={{ y: 0 }}
            exit={{ y: -100 }}
            className="bg-green-600 text-white p-2 flex items-center justify-center gap-3 shadow-lg pointer-events-auto"
          >
            <RefreshCcw size={16} />
            <span className="text-[10px] font-black uppercase tracking-widest">
              {status.pending > 0
                ? `Back Online — Syncing ${status.pending} photo${status.pending === 1 ? '' : 's'}`
                : 'Protocol Sync Complete: Cloud Updated'}
            </span>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
