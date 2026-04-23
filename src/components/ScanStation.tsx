import React, { useEffect, useState } from 'react';
import { Html5QrcodeScanner } from 'html5-qrcode';
import { useNavigate } from 'react-router-dom';
import { X, Camera } from 'lucide-react';

interface ScanStationProps {
  onClose: () => void;
  /**
   * Optional handler for a successful scan. Receives the raw decoded string
   * (typically a station ID). When provided, the scanner does NOT navigate;
   * the caller is responsible for resolving / routing.
   */
  onScanResult?: (decodedText: string) => void;
  /** Override the header text and subtitle for alternate flows like incident reporting. */
  title?: string;
  subtitle?: string;
}

export function ScanStation({ onClose, onScanResult, title, subtitle }: ScanStationProps) {
  const navigate = useNavigate();
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const scanner = new Html5QrcodeScanner(
      "qr-reader",
      { fps: 10, qrbox: { width: 250, height: 250 } },
      /* verbose= */ false
    );

    const onScanSuccess = (decodedText: string) => {
      scanner.clear().catch(() => {});
      onClose();
      if (onScanResult) {
        onScanResult(decodedText);
      } else {
        navigate(`/inspect/${decodedText}`);
      }
    };

    const onScanFailure = (err: any) => {
      // We usually don't want to show errors for every failed frame
      // so we just log it or ignore
    };

    scanner.render(onScanSuccess, onScanFailure);

    return () => {
      scanner.clear().catch(err => console.warn("Scanner clear failed", err));
    };
  }, [navigate, onClose]);

  return (
    <div className="fixed inset-0 z-[100] bg-black/90 flex flex-col items-center justify-center p-6 backdrop-blur-sm">
      <button 
        onClick={onClose}
        className="absolute top-6 right-6 p-3 bg-white/10 hover:bg-white/20 rounded-full text-white transition-colors"
      >
        <X size={24} />
      </button>

      <div className="w-full max-w-md space-y-8">
        <div className="text-center space-y-2">
          <div className="bg-ranch-field/20 w-16 h-16 rounded-3xl flex items-center justify-center mx-auto mb-4">
             <Camera className="text-ranch-field" size={32} />
          </div>
          <h2 className="text-2xl font-serif text-white tracking-tight">{title ?? 'Synchronize Station'}</h2>
          <p className="text-ranch-sage text-xs uppercase font-black tracking-widest">{subtitle ?? 'Position QR code within the frame'}</p>
        </div>

        <div className="overflow-hidden rounded-[2.5rem] border-4 border-ranch-field shadow-[0_0_50px_rgba(249,71,5,0.3)] bg-ranch-sidebar">
          <div id="qr-reader" className="w-full" />
        </div>

        {error && (
          <div className="bg-red-500/10 border border-red-500/20 p-4 rounded-xl text-red-500 text-center text-xs font-bold uppercase tracking-wider">
            {error}
          </div>
        )}
      </div>
    </div>
  );
}
