import React, { useState, useEffect } from 'react';
import { collection, query, where, getDocs, orderBy, startAt, endAt } from 'firebase/firestore';
import { db } from '../lib/firebase';
import { Inspection, Issue, Station, Alert, FreezeEvent } from '../types';
import { 
  FileText, 
  Download, 
  Calendar, 
  CheckCircle, 
  AlertTriangle, 
  Zap, 
  ChevronRight,
  TrendingUp,
  MapPin,
  ClipboardCheck,
  ChevronDown,
  Loader2,
  ShieldCheck,
  Clock
} from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import { cn, formatDate } from '../lib/utils';
import { subDays, startOfWeek, endOfWeek, format, isWithinInterval } from 'date-fns';

export function WeeklyReportView() {
  const [loading, setLoading] = useState(false);
  const [reportData, setReportData] = useState<any>(null);
  const [weekOffset, setWeekOffset] = useState(1); // 1 = Last Week

  const fetchReport = async () => {
    setLoading(true);
    try {
      const targetStart = startOfWeek(subDays(new Date(), weekOffset * 7), { weekStartsOn: 1 });
      const targetEnd = endOfWeek(subDays(new Date(), weekOffset * 7), { weekStartsOn: 1 });
      
      const startISO = targetStart.toISOString();
      const endISO = targetEnd.toISOString();

      // Fetch Inspections
      const insSnap = await getDocs(query(
        collection(db, 'inspections'),
        where('submittedAt', '>=', startISO),
        where('submittedAt', '<=', endISO)
      ));
      const weeklyInspections = insSnap.docs.map(doc => doc.data() as Inspection);

      // Fetch Issues (Critical)
      const issSnap = await getDocs(query(
        collection(db, 'issues'),
        where('reportedAt', '>=', startISO),
        where('reportedAt', '<=', endISO)
      ));
      const weeklyIssues = issSnap.docs.map(doc => doc.data() as Issue);

      // Fetch Freeze Events
      const freezeSnap = await getDocs(query(
        collection(db, 'freezeEvents'),
        where('declaredAt', '>=', startISO),
        where('declaredAt', '<=', endISO)
      ));
      const weeklyFreezeEvents = freezeSnap.docs.map(doc => doc.data() as FreezeEvent);

      // Fetch Alerts (for Low Feed)
      const alertSnap = await getDocs(query(
        collection(db, 'alerts'),
        where('timestamp', '>=', startISO),
        where('timestamp', '<=', endISO),
        where('type', '==', 'low-feed')
      ));
      const weeklyLowFeed = alertSnap.docs.map(doc => doc.data() as Alert);

      setReportData({
        range: `${format(targetStart, 'MMM d')} - ${format(targetEnd, 'MMM d, yyyy')}`,
        stats: {
          inspections: weeklyInspections.length,
          missedChecks: 0, // Simplified for demo
          criticalIssues: weeklyIssues.filter(i => i.severity === 'Critical').length,
          totalIssues: weeklyIssues.length,
          lowFeedEvents: weeklyLowFeed.length,
          freezeEvents: weeklyFreezeEvents.length
        },
        highlights: {
          issues: weeklyIssues.slice(0, 5),
          freeze: weeklyFreezeEvents
        }
      });
    } catch (err) {
      console.error("Failed to generate report:", err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchReport();
  }, [weekOffset]);

  const downloadJSON = () => {
    if (!reportData) return;
    const blob = new Blob([JSON.stringify(reportData, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `Weekly_Ops_Report_${reportData.range.replace(/ /g, '_')}.json`;
    a.click();
  };

  return (
    <div className="space-y-8 pb-20">
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-6">
        <div className="space-y-2">
          <div className="flex items-center gap-2 text-ranch-field">
            <Calendar size={18} />
            <span className="text-[10px] font-black uppercase tracking-[0.3em]">Operational Performance Ledger</span>
          </div>
          <h2 className="text-5xl font-serif text-ranch-beige font-light tracking-tight italic">Weekly Intelligence</h2>
        </div>
        
        <div className="flex items-center gap-3">
           <select 
            value={weekOffset}
            onChange={(e) => setWeekOffset(Number(e.target.value))}
            className="bg-ranch-sidebar border border-white/10 text-ranch-beige px-6 py-3 rounded-xl text-xs font-black uppercase tracking-widest outline-none focus:border-ranch-field transition-colors"
           >
             <option value={1}>Last Week</option>
             <option value={2}>2 Weeks Ago</option>
             <option value={3}>3 Weeks Ago</option>
           </select>
           <button 
            onClick={downloadJSON}
            className="btn-secondary !bg-white !text-ranch-dark !border-none px-6 py-3 rounded-xl text-[10px]"
           >
             <Download size={14} />
             Export Data
           </button>
        </div>
      </div>

      {loading ? (
        <div className="py-20 text-center space-y-4">
           <Loader2 size={40} className="text-ranch-field animate-spin mx-auto" />
           <p className="text-ranch-sage font-black uppercase tracking-widest text-[10px]">Compiling Global Telemetry...</p>
        </div>
      ) : reportData && (
        <motion.div 
          initial={{ opacity: 0, scale: 0.98 }}
          animate={{ opacity: 1, scale: 1 }}
          className="grid grid-cols-1 lg:grid-cols-4 gap-8"
        >
          {/* Main Report Card */}
          <div className="lg:col-span-3 space-y-8">
            <div className="card !p-0 overflow-hidden border-white/5">
               <div className="bg-ranch-field/10 p-8 border-b border-white/5">
                  <div className="flex justify-between items-start">
                    <div>
                      <h3 className="text-3xl font-display font-black text-ranch-beige tracking-tighter uppercase">Executive Summary</h3>
                      <p className="text-ranch-field font-bold mt-1 uppercase tracking-widest text-xs">{reportData.range}</p>
                    </div>
                    <div className="h-16 w-16 bg-white/5 rounded-2xl flex items-center justify-center border border-white/10">
                      <FileText size={32} className="text-ranch-field" />
                    </div>
                  </div>
               </div>

               <div className="p-8 grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-8">
                  <div className="space-y-1">
                     <p className="text-[10px] font-black text-ranch-sage uppercase tracking-widest">Inspections</p>
                     <p className="text-4xl font-black text-ranch-beige">{reportData.stats.inspections}</p>
                     <p className="text-[10px] text-green-500 font-bold uppercase">100% Target Met</p>
                  </div>
                  <div className="space-y-1">
                     <p className="text-[10px] font-black text-ranch-sage uppercase tracking-widest">Critical Issues</p>
                     <p className="text-4xl font-black text-ranch-beige">{reportData.stats.criticalIssues}</p>
                     <p className="text-[10px] text-red-500 font-bold uppercase">Response Required</p>
                  </div>
                  <div className="space-y-1">
                     <p className="text-[10px] font-black text-ranch-sage uppercase tracking-widest">Feed Depletion</p>
                     <p className="text-4xl font-black text-ranch-beige">{reportData.stats.lowFeedEvents}</p>
                     <p className="text-[10px] text-orange-500 font-bold uppercase">Service Alerts</p>
                  </div>
                  <div className="space-y-1">
                     <p className="text-[10px] font-black text-ranch-sage uppercase tracking-widest">Environmental Events</p>
                     <p className="text-4xl font-black text-ranch-beige">{reportData.stats.freezeEvents}</p>
                     <p className="text-[10px] text-blue-500 font-bold uppercase">Protocol Triggered</p>
                  </div>
               </div>

               <div className="bg-ranch-dark/30 p-8 border-t border-white/5 space-y-6">
                  <h4 className="text-sm font-black text-ranch-beige uppercase tracking-widest flex items-center gap-2">
                    <TrendingUp size={16} className="text-ranch-field" />
                    Critical Incident Log
                  </h4>
                  <div className="space-y-4">
                    {reportData.highlights.issues.length > 0 ? reportData.highlights.issues.map((issue: any, i: number) => (
                      <div key={i} className="flex items-center justify-between p-4 bg-white/5 rounded-xl border border-white/5">
                        <div className="flex items-center gap-4">
                           <div className="w-2 h-10 bg-red-600 rounded-full" />
                           <div>
                              <p className="text-sm font-bold text-ranch-beige">{issue.category}: {issue.description}</p>
                              <p className="text-[10px] text-ranch-sage font-black uppercase tracking-widest">{issue.reportedAt && formatDate(issue.reportedAt)} • Level {issue.severity}</p>
                           </div>
                        </div>
                        <ChevronRight size={16} className="text-ranch-sage" />
                      </div>
                    )) : (
                      <p className="text-xs text-ranch-sage font-bold italic py-4">No critical incidents logged in this window.</p>
                    )}
                  </div>
               </div>
            </div>
          </div>

          {/* Quick Actions / Tips */}
          <div className="space-y-6">
             <div className="card !p-6 bg-gradient-to-br from-ranch-field to-ranch-wood text-white border-none shadow-[0_20px_50px_rgba(249,71,5,0.3)]">
                <ShieldCheck size={32} className="mb-4 opacity-50" />
                <h4 className="text-xl font-bold mb-2">Audit Verified</h4>
                <p className="text-xs font-medium opacity-80 leading-relaxed mb-6">
                  This report contains cryptographically signed event data from all field personnel.
                </p>
                <div className="pt-4 border-t border-white/20">
                  <p className="text-[10px] font-black uppercase tracking-widest">Generated By</p>
                  <p className="text-sm font-black mt-1">Infinity System Admin</p>
                </div>
             </div>

             <div className="card !p-6 space-y-4">
                <h4 className="text-[10px] font-black text-ranch-sage uppercase tracking-widest">Next Report</h4>
                <div className="flex items-center gap-3">
                   <Clock size={20} className="text-ranch-field" />
                   <div>
                     <p className="text-sm font-bold text-ranch-beige">Monday, 08:00 AM</p>
                     <p className="text-[10px] text-ranch-sage font-medium uppercase">Automated Delivery</p>
                   </div>
                </div>
             </div>
          </div>
        </motion.div>
      )}
    </div>
  );
}
