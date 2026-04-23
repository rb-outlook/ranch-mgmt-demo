import React, { useState } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { MapPin, AlertCircle, Info, Scan, Plus, Minus, X, ArrowUpRight } from 'lucide-react';
import { Station, Issue } from '../types';
import { cn } from '../lib/utils';
import { useNavigate } from 'react-router-dom';

interface RanchMapProps {
  stations: Station[];
  issues: Issue[];
  onSelectStation?: (station: Station) => void;
}

export function IncidentMap({ stations, issues, onSelectStation }: RanchMapProps) {
  const [zoom, setZoom] = useState(1);
  const [selectedIssue, setSelectedIssue] = useState<Issue | null>(null);
  const navigate = useNavigate();

  const handleZoomIn = () => setZoom(prev => Math.min(prev + 0.25, 3));
  const handleZoomOut = () => setZoom(prev => Math.max(prev - 0.25, 0.75));

  const projectCoordinate = (lat: number, lng: number) => {
    const latMin = 34.0000;
    const latMax = 34.1100;
    const lngMin = -118.3100;
    const lngMax = -118.1900;
    
    const x = ((lng - lngMin) / (lngMax - lngMin)) * 100;
    const y = 100 - ((lat - latMin) / (latMax - latMin)) * 100;
    
    return { x, y };
  };

  return (
    <div className="relative w-full h-[500px] bg-[#EAE8E0] rounded-3xl overflow-hidden border border-black/10 group shadow-inner">
      {/* Zoomable Stage */}
      <motion.div 
        animate={{ scale: zoom }}
        transition={{ type: 'spring', stiffness: 300, damping: 30 }}
        className="absolute inset-0 origin-center"
      >
        {/* Background Texture / Grid */}
        <div className="absolute inset-0 bg-[radial-gradient(circle_at_center,#C8C5BA_1px,transparent_1px)] [background-size:32px_32px] opacity-40" />
        <div className="absolute inset-0 bg-gradient-to-tr from-black/5 via-transparent to-ranch-field/5" />

        {/* Ranch Boundaries (Mock) */}
        <svg className="absolute inset-0 w-full h-full pointer-events-none opacity-40" viewBox="0 0 100 100" preserveAspectRatio="none">
          <path 
            d="M 10 10 L 90 15 L 85 85 L 15 90 Z" 
            className="fill-none stroke-[#0A0A0A] stroke-[0.3]" 
            strokeDasharray="1 1"
          />
          <path 
             d="M 40 40 L 60 40 L 60 60 L 40 60 Z"
             className="fill-none stroke-ranch-field stroke-[0.1]"
          />
        </svg>

        {/* Assets Layer */}
        {stations.map(station => {
          const { x, y } = projectCoordinate(station.gpsLat || 34.05, station.gpsLng || -118.25);
          return (
            <div 
              key={station.id}
              style={{ left: `${x}%`, top: `${y}%` }}
              className="absolute -translate-x-1/2 -translate-y-1/2 group/pin"
            >
              <button 
                onClick={() => onSelectStation?.(station)}
                className="relative p-1 rounded-full border border-black/20 bg-white hover:bg-ranch-field transition-all active:scale-95 shadow-md"
              >
                <div className="w-2.5 h-2.5 rounded-full bg-[#0A0A0A] group-hover/pin:bg-white transition-colors" />
              </button>
            </div>
          );
        })}

        {/* Incidents Layer */}
        {issues.filter(i => i.status === 'open').map(issue => {
          const { x, y } = projectCoordinate(issue.gpsLat || 34.05, issue.gpsLng || -118.25);
          return (
            <div 
              key={issue.id}
              style={{ left: `${x}%`, top: `${y}%` }}
              className="absolute -translate-x-1/2 -translate-y-1/2 z-10"
            >
              <motion.div 
                initial={{ scale: 0 }}
                animate={{ scale: 1 }}
                className="relative cursor-pointer"
                onClick={() => setSelectedIssue(issue)}
              >
                <div className={cn(
                  "absolute inset-0 rounded-full animate-ping opacity-75",
                  issue.severity === 'Critical' ? 'bg-red-500' : 'bg-orange-500'
                )} />
                <div className={cn(
                  "relative z-10 p-2.5 rounded-full shadow-xl border-2 border-white transition-transform active:scale-90",
                  issue.severity === 'Critical' ? 'bg-red-600' : 'bg-orange-600',
                  selectedIssue?.id === issue.id ? "scale-125 ring-4 ring-black/10" : "hover:scale-110"
                )}>
                  <AlertCircle size={18} className="text-white" />
                </div>
              </motion.div>
            </div>
          );
        })}
      </motion.div>

      {/* Interface Overlay */}
      <AnimatePresence>
        {selectedIssue && (
          <motion.div 
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.9 }}
            className="absolute top-6 left-1/2 -translate-x-1/2 w-[340px] bg-white/95 backdrop-blur-xl border border-black/10 p-7 rounded-[2rem] shadow-[0_30px_60px_-12px_rgba(0,0,0,0.2)] z-50 ring-1 ring-black/5"
          >
            <div className="flex justify-between items-start mb-4">
              <div>
                <span className={cn(
                  "px-2.5 py-1 rounded text-[9px] font-black uppercase tracking-widest leading-none block mb-2",
                  selectedIssue.severity === 'Critical' ? 'bg-red-600 text-white' : 'bg-orange-600 text-white'
                )}>
                  {selectedIssue.severity} ALERT
                </span>
                <h3 className="text-2xl font-serif text-[#0A0A0A] capitalize leading-tight">{selectedIssue.category} ANOMALY</h3>
              </div>
              <button 
                onClick={() => setSelectedIssue(null)}
                className="p-2 text-[#6B6B6B] hover:text-ranch-field transition-colors"
              >
                <X size={24} />
              </button>
            </div>

            <p className="text-base text-[#0A0A0A]/70 mb-8 italic leading-relaxed">
              "{selectedIssue.notes}"
            </p>

            <button 
              onClick={() => navigate(`/issue-detail?id=${selectedIssue.id}`)}
              className="w-full btn-primary py-5 text-[10px] font-black uppercase tracking-[0.2em] flex items-center justify-center gap-2 rounded-2xl shadow-lg ring-1 ring-white/20"
            >
              Examine Full Report
              <ArrowUpRight size={16} />
            </button>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Control Cluster */}
      <div className="absolute left-6 bottom-6 flex flex-col gap-2 z-40">
        <button 
          onClick={handleZoomIn}
          className="p-3.5 bg-white border border-black/10 rounded-2xl text-[#0A0A0A] hover:text-ranch-field transition-all active:scale-90 shadow-xl"
        >
          <Plus size={20} />
        </button>
        <button 
          onClick={handleZoomOut}
          className="p-3.5 bg-white border border-black/10 rounded-2xl text-[#0A0A0A] hover:text-ranch-field transition-all active:scale-90 shadow-xl"
        >
          <Minus size={20} />
        </button>
      </div>

      <div className="absolute bottom-6 right-6 flex flex-col gap-2 p-4 bg-white/90 backdrop-blur border border-black/10 rounded-2xl shadow-xl pointer-events-none">
        <div className="flex items-center gap-3">
          <div className="w-2.5 h-2.5 rounded-full bg-[#0A0A0A]" />
          <span className="text-[10px] font-black text-[#0A0A0A] uppercase tracking-widest">Active Units</span>
        </div>
        <div className="flex items-center gap-3">
          <div className="w-2.5 h-2.5 rounded-full bg-red-600 animate-pulse shadow-[0_0_8px_red]" />
          <span className="text-[10px] font-black text-[#0A0A0A] uppercase tracking-widest">Open Alerts</span>
        </div>
      </div>

      <div className="absolute top-6 left-6 flex flex-col gap-1 pointer-events-none bg-white/70 backdrop-blur-sm p-3 rounded-xl border border-white/80 shadow-sm">
        <h3 className="text-base font-serif font-black text-[#0A0A0A] uppercase tracking-tight">Infinity Reserve</h3>
        <p className="text-[10px] font-black text-ranch-field uppercase tracking-widest flex items-center gap-2">
            <Scan size={12} />
            Topographic View: {zoom.toFixed(1)}x
        </p>
      </div>
    </div>
  );
}

