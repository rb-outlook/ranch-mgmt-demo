import React from 'react';
import { useAuth } from '../lib/AuthContext';
import { useTheme } from '../lib/ThemeContext';
import { LogIn } from 'lucide-react';
import { motion } from 'motion/react';
import logoLight from '../assets/infinity-exotics-logo.png';
import logoDark from '../assets/infinity-exotics-logo-dark-text.png';
import { ThemeToggle } from './ThemeToggle';

export function LoginPage() {
  const { login, loginError } = useAuth();
  const { theme } = useTheme();
  const logoUrl = theme === 'light' ? logoDark : logoLight;

  return (
    <div className="min-h-screen flex flex-col items-center justify-center p-4 bg-ranch-dark relative overflow-hidden text-ranch-beige">
      {/* Background Decoration */}
      <div className="absolute top-0 left-0 w-full h-full opacity-10 pointer-events-none">
        <div className="absolute top-10 left-10 w-64 h-64 border-2 border-ranch-field rounded-full blur-3xl animate-pulse" />
        <div className="absolute bottom-10 right-10 w-96 h-96 border-4 border-ranch-field rounded-full blur-2xl opacity-20" />
      </div>

      <div className="absolute top-4 right-4 z-20">
        <ThemeToggle />
      </div>

      <motion.div 
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        className="max-w-md w-full text-center space-y-8 z-10"
      >
        <div className="space-y-4">
          <img
            src={logoUrl}
            alt="Infinity Exotics — Wildlife Preserve"
            className="mx-auto w-[220px] max-w-full h-auto drop-shadow-[0_0_40px_rgba(249,71,5,0.25)]"
          />
          <p className="text-ranch-sage font-medium text-sm tracking-widest uppercase">
            Operations
          </p>
        </div>

        <div className="bg-ranch-sidebar p-8 rounded-[40px] shadow-2xl border border-ranch-line space-y-8">
          <div className="space-y-2">
            <h2 className="text-2xl font-bold text-ranch-beige">Command Center</h2>
            <p className="text-xs text-ranch-sage uppercase tracking-widest font-black">Authorized Personnel Only</p>
          </div>
          
          <button 
            onClick={login}
            className="w-full btn-primary py-6 text-xl group bg-ranch-field hover:bg-ranch-field/90 shadow-[0_15px_30px_rgba(249,71,5,0.2)] rounded-2xl"
          >
            <LogIn className="group-hover:translate-x-1 transition-transform" />
            Enter Operations
          </button>

          {loginError && (
            <div className="bg-red-950/40 border border-red-900/50 rounded-2xl p-4 text-left">
              <p className="text-[10px] font-black uppercase tracking-widest text-red-400 mb-1">
                Sign-in unavailable
              </p>
              <p className="text-xs text-red-200/90 leading-relaxed">{loginError}</p>
            </div>
          )}

          <div className="bg-ranch-dark/50 p-5 rounded-2xl border border-ranch-line">
            <p className="text-[10px] font-black text-ranch-field uppercase tracking-widest mb-2">Access Level: MANAGER</p>
            <p className="text-xs text-ranch-sage leading-relaxed font-medium">
              Demo session — anonymous authentication
            </p>
          </div>
        </div>

        <p className="text-[10px] text-ranch-sage/40 font-mono tracking-widest uppercase">
          SECURE PROTOCOL v1.0.5 • ENCRYPTED SYNC
        </p>
      </motion.div>
    </div>
  );
}
