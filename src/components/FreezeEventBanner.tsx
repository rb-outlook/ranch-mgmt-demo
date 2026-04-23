import React, { useState, useEffect } from 'react';
import { collection, query, where, onSnapshot } from 'firebase/firestore';
import { db } from '../lib/firebase';
import { FreezeEvent } from '../types';
import { AlertTriangle, ChevronRight } from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import { Link } from 'react-router-dom';

export function FreezeEventBanner() {
  const [activeEvent, setActiveEvent] = useState<FreezeEvent | null>(null);

  useEffect(() => {
    const q = query(
      collection(db, 'freezeEvents'),
      where('status', '==', 'active')
    );

    const unsubscribe = onSnapshot(q, (snapshot) => {
      if (!snapshot.empty) {
        setActiveEvent({ id: snapshot.docs[0].id, ...snapshot.docs[0].data() } as FreezeEvent);
      } else {
        setActiveEvent(null);
      }
    });

    return () => unsubscribe();
  }, []);

  if (!activeEvent) return null;

  return (
    <AnimatePresence>
      <motion.div
        initial={{ height: 0, opacity: 0 }}
        animate={{ height: 'auto', opacity: 1 }}
        exit={{ height: 0, opacity: 0 }}
        className="bg-red-600 text-white overflow-hidden z-[60]"
      >
        <div className="max-w-7xl mx-auto px-4 py-3 sm:px-6 lg:px-8">
          <div className="flex items-center justify-between flex-wrap">
            <div className="w-0 flex-1 flex items-center">
              <span className="flex p-2 rounded-lg bg-red-800">
                <AlertTriangle className="h-6 w-6 text-white animate-pulse" aria-hidden="true" />
              </span>
              <p className="ml-3 font-black uppercase tracking-widest truncate text-sm sm:text-base">
                <span className="md:hidden text-xs">CRITICAL: FREEZE EVENT ACTIVE</span>
                <span className="hidden md:inline">CRITICAL EMERGENCY: {activeEvent.title} IS ACTIVE</span>
              </p>
            </div>
            <div className="order-3 mt-2 flex-shrink-0 w-full sm:order-2 sm:mt-0 sm:w-auto">
              <Link
                to="/freeze-event"
                className="flex items-center justify-center px-6 py-2 border border-transparent rounded-xl shadow-sm text-xs font-black uppercase tracking-widest text-red-600 bg-white hover:bg-red-50 transition-colors"
              >
                Action Required
                <ChevronRight className="ml-2 h-4 w-4" />
              </Link>
            </div>
          </div>
        </div>
      </motion.div>
    </AnimatePresence>
  );
}
