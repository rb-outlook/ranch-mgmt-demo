import React, { useEffect, useState } from 'react';
import { Smartphone, Share, PlusSquare, X } from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';

const STORAGE_KEY = 'infinity-install-prompt-dismissed';

function isStandalone(): boolean {
  if (typeof window === 'undefined') return false;
  // iOS-specific
  if ((navigator as any).standalone === true) return true;
  return window.matchMedia('(display-mode: standalone)').matches;
}

function detectPlatform(): 'ios' | 'android' | 'desktop' | null {
  if (typeof navigator === 'undefined') return null;
  const ua = navigator.userAgent.toLowerCase();
  if (/iphone|ipad|ipod/.test(ua)) return 'ios';
  if (/android/.test(ua)) return 'android';
  return 'desktop';
}

/**
 * One-time "install this to your home screen" coaching modal for mobile users.
 * Installing the PWA improves offline behavior (larger storage quota, more
 * reliable service worker, app-like launch). Dismissing sets a flag so it
 * never reappears on the same device.
 */
export function InstallPrompt() {
  const [open, setOpen] = useState(false);
  const [platform, setPlatform] = useState<'ios' | 'android' | 'desktop' | null>(null);

  useEffect(() => {
    if (typeof window === 'undefined') return;
    if (isStandalone()) return;
    if (localStorage.getItem(STORAGE_KEY)) return;
    const p = detectPlatform();
    setPlatform(p);
    // Only nudge on mobile where it actually matters for offline.
    if (p === 'ios' || p === 'android') {
      // Small delay so it doesn't slam the screen at first paint.
      const t = setTimeout(() => setOpen(true), 1500);
      return () => clearTimeout(t);
    }
  }, []);

  const dismiss = () => {
    localStorage.setItem(STORAGE_KEY, '1');
    setOpen(false);
  };

  return (
    <AnimatePresence>
      {open && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          className="fixed inset-0 z-[220] bg-black/80 backdrop-blur-sm flex items-end sm:items-center justify-center p-4"
          onClick={dismiss}
        >
          <motion.div
            initial={{ y: 100, opacity: 0 }}
            animate={{ y: 0, opacity: 1 }}
            exit={{ y: 100, opacity: 0 }}
            transition={{ type: 'spring', damping: 24, stiffness: 260 }}
            onClick={(e) => e.stopPropagation()}
            className="bg-ranch-sidebar border border-ranch-line rounded-3xl p-6 w-full max-w-md space-y-5 shadow-2xl"
          >
            <div className="flex items-start justify-between">
              <div className="flex items-center gap-3">
                <div className="bg-ranch-field/15 p-3 rounded-2xl border border-ranch-field/30">
                  <Smartphone className="text-ranch-field" size={22} />
                </div>
                <div>
                  <h3 className="text-lg font-bold text-ranch-beige">Install for Field Use</h3>
                  <p className="text-[10px] uppercase tracking-widest text-ranch-sage font-black">
                    Works offline when installed
                  </p>
                </div>
              </div>
              <button
                onClick={dismiss}
                className="p-2 text-ranch-sage hover:text-ranch-beige rounded-full"
                aria-label="Dismiss"
              >
                <X size={18} />
              </button>
            </div>

            <p className="text-sm text-ranch-sage leading-relaxed">
              Add Infinity Operations to your home screen so you can scan stations and
              file incident reports even without a signal. Photos and reports sync
              automatically when you're back in range.
            </p>

            {platform === 'ios' && (
              <div className="bg-ranch-dark/70 rounded-2xl p-4 space-y-3 border border-ranch-line">
                <p className="text-[10px] font-black uppercase tracking-widest text-ranch-field">
                  iPhone / iPad
                </p>
                <ol className="space-y-2 text-xs text-ranch-beige">
                  <li className="flex items-center gap-2">
                    <span className="bg-ranch-field/20 text-ranch-field font-black w-5 h-5 rounded-full flex items-center justify-center text-[10px]">1</span>
                    Tap the <Share size={14} className="inline text-ranch-field mx-1" /> Share button in Safari's toolbar
                  </li>
                  <li className="flex items-center gap-2">
                    <span className="bg-ranch-field/20 text-ranch-field font-black w-5 h-5 rounded-full flex items-center justify-center text-[10px]">2</span>
                    Tap <PlusSquare size={14} className="inline text-ranch-field mx-1" /> "Add to Home Screen"
                  </li>
                  <li className="flex items-center gap-2">
                    <span className="bg-ranch-field/20 text-ranch-field font-black w-5 h-5 rounded-full flex items-center justify-center text-[10px]">3</span>
                    Tap "Add" in the top right
                  </li>
                </ol>
              </div>
            )}

            {platform === 'android' && (
              <div className="bg-ranch-dark/70 rounded-2xl p-4 space-y-3 border border-ranch-line">
                <p className="text-[10px] font-black uppercase tracking-widest text-ranch-field">
                  Android
                </p>
                <ol className="space-y-2 text-xs text-ranch-beige">
                  <li className="flex items-center gap-2">
                    <span className="bg-ranch-field/20 text-ranch-field font-black w-5 h-5 rounded-full flex items-center justify-center text-[10px]">1</span>
                    Tap the menu (three dots) in Chrome
                  </li>
                  <li className="flex items-center gap-2">
                    <span className="bg-ranch-field/20 text-ranch-field font-black w-5 h-5 rounded-full flex items-center justify-center text-[10px]">2</span>
                    Tap "Install app" (or "Add to Home screen")
                  </li>
                  <li className="flex items-center gap-2">
                    <span className="bg-ranch-field/20 text-ranch-field font-black w-5 h-5 rounded-full flex items-center justify-center text-[10px]">3</span>
                    Confirm "Install"
                  </li>
                </ol>
              </div>
            )}

            <button
              onClick={dismiss}
              className="w-full btn-secondary bg-ranch-dark/50 border-ranch-line text-ranch-beige py-3 rounded-xl text-xs uppercase tracking-widest font-black hover:bg-ranch-line"
            >
              Got it
            </button>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
