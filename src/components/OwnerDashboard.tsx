import React, { useState, useEffect } from 'react';
import { collection, query, where, onSnapshot, orderBy, getDocs } from 'firebase/firestore';
import { db } from '../lib/firebase';
import { Inspection, Issue, Station, Route, UserProfile } from '../types';
import { 
  LineChart, 
  Line, 
  ResponsiveContainer, 
  YAxis, 
  XAxis, 
  Tooltip as ReTooltip 
} from 'recharts';
import { 
  ShieldCheck, 
  AlertCircle, 
  Clock, 
  Activity, 
  TrendingUp, 
  ArrowUpRight, 
  ArrowDownRight,
  Map,
  Zap
} from 'lucide-react';
import { format, subDays, startOfDay, differenceInDays, parseISO } from 'date-fns';
import { motion } from 'motion/react';
import { cn } from '../lib/utils';

export function OwnerDashboard() {
  const [inspections, setInspections] = useState<Inspection[]>([]);
  const [issues, setIssues] = useState<Issue[]>([]);
  const [stations, setStations] = useState<Station[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const last7Days = subDays(new Date(), 7).toISOString();
    
    const unsubInspections = onSnapshot(
      query(collection(db, 'inspections'), where('submittedAt', '>=', last7Days)),
      (snap) => setInspections(snap.docs.map(doc => ({ id: doc.id, ...doc.data() } as Inspection)))
    );

    const unsubIssues = onSnapshot(
      query(collection(db, 'issues'), where('status', '!=', 'resolved')),
      (snap) => setIssues(snap.docs.map(doc => ({ id: doc.id, ...doc.data() } as Issue)))
    );

    const unsubStations = onSnapshot(
      collection(db, 'stations'),
      (snap) => {
        setStations(snap.docs.map(doc => ({ id: doc.id, ...doc.data() } as Station)));
        setLoading(false);
      }
    );

    return () => {
      unsubInspections();
      unsubIssues();
      unsubStations();
    };
  }, []);

  if (loading) return <div className="p-8 text-center bg-ranch-dark min-h-screen flex items-center justify-center text-ranch-field">Generating Executive Overview...</div>;

  const ranches = [
    { id: 'Meridian', name: 'Meridian Side' },
    { id: 'Burleson', name: 'Burleson Side' }
  ];

  return (
    <div className="space-y-8 pb-12">
      <div className="space-y-2">
        <div className="flex items-center gap-2 text-ranch-field">
          <ShieldCheck size={18} />
          <span className="text-[10px] font-black uppercase tracking-[0.3em]">Executive Summary Dashboard</span>
        </div>
        <h1 className="text-5xl font-display font-black text-ranch-beige tracking-tighter uppercase leading-none">
          Infinity Exotics <span className="text-ranch-field">Holdings</span>
        </h1>
        <p className="text-ranch-sage font-medium">Consolidated Operational Health Across All Properties</p>
      </div>

      <div className="grid grid-cols-1 xl:grid-cols-2 gap-8">
        {ranches.map((ranch) => {
          const ranchStations = stations.filter(s => s.ranchId === ranch.id);
          const ranchIssues = issues.filter(i => i.ranchId === ranch.id);
          const ranchInspections = inspections.filter(i => i.ranchId === ranch.id);
          
          // Calculate backlog age
          const backlogDays = ranchIssues.length > 0 
            ? ranchIssues.reduce((acc, i) => acc + differenceInDays(new Date(), parseISO(i.reportedAt)), 0) / ranchIssues.length
            : 0;

          // Prepare Chart Data
          const chartData = Array.from({ length: 7 }).map((_, i) => {
            const date = format(subDays(new Date(), 6 - i), 'yyyy-MM-dd');
            const count = ranchInspections.filter(ins => ins.submittedAt.startsWith(date)).length;
            return { date: format(subDays(new Date(), 6 - i), 'MMM d'), count };
          });

          return (
            <motion.div 
              key={ranch.id}
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              className="card !bg-ranch-sidebar/50 border-white/5 relative overflow-hidden"
            >
              <div className="absolute top-0 right-0 p-8 opacity-5">
                 <Map size={120} className="text-white" />
              </div>

              <div className="flex items-center justify-between mb-8">
                 <h2 className="text-2xl font-display font-black text-ranch-beige uppercase tracking-tight">{ranch.name}</h2>
                 <div className="bg-ranch-field/10 px-4 py-2 rounded-xl text-ranch-field text-[10px] font-black uppercase tracking-widest border border-ranch-field/20">
                    Live Status
                 </div>
              </div>

              {/* Big Metrics */}
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-6 mb-10">
                <div className="space-y-1">
                   <p className="text-[10px] font-black text-ranch-sage uppercase tracking-widest">Compliance Rate</p>
                   <div className="flex items-end gap-2">
                      <p className="text-4xl font-black text-ranch-beige leading-none">94%</p>
                      <ArrowUpRight size={18} className="text-green-500 mb-1" />
                   </div>
                </div>
                <div className="space-y-1">
                   <p className="text-[10px] font-black text-ranch-sage uppercase tracking-widest">Open Issues</p>
                   <div className="flex items-end gap-2">
                      <p className="text-4xl font-black text-ranch-beige leading-none">{ranchIssues.length}</p>
                      <span className="text-[10px] text-red-500 font-bold mb-1">+{ranchIssues.filter(i => i.severity === 'Critical').length} Critical</span>
                   </div>
                </div>
                <div className="space-y-1">
                   <p className="text-[10px] font-black text-ranch-sage uppercase tracking-widest">Avg. Backlog</p>
                   <div className="flex items-end gap-2">
                      <p className="text-4xl font-black text-ranch-beige leading-none overflow-hidden text-ellipsis">{Math.round(backlogDays)}d</p>
                      <p className="text-[10px] text-ranch-sage font-bold mb-1 whitespace-nowrap">Resolution Time</p>
                   </div>
                </div>
              </div>

              {/* Activity Sparkline */}
              <div className="space-y-4">
                 <div className="flex items-center justify-between">
                    <p className="text-[10px] font-black text-ranch-beige uppercase tracking-widest">7-Day Inspection Velocity</p>
                    <Activity size={14} className="text-ranch-field" />
                 </div>
                 <div className="h-32 w-full">
                    <ResponsiveContainer width="100%" height="100%">
                      <LineChart data={chartData}>
                        <Line 
                          type="monotone" 
                          dataKey="count" 
                          stroke="#F94705" 
                          strokeWidth={4} 
                          dot={false}
                          animationDuration={2000}
                        />
                        <XAxis dataKey="date" hide />
                        <YAxis hide />
                        <ReTooltip 
                          contentStyle={{ backgroundColor: '#121212', border: 'none', borderRadius: '12px', fontSize: '10px' }}
                          itemStyle={{ color: '#F94705', fontWeight: 'bold' }}
                        />
                      </LineChart>
                    </ResponsiveContainer>
                 </div>
                 <div className="flex justify-between text-[8px] font-black uppercase text-ranch-sage tracking-widest px-2">
                    <span>{chartData[0].date}</span>
                    <span>Activity Trend</span>
                    <span>{chartData[6].date}</span>
                 </div>
              </div>

              {/* Bottom Quick Look */}
              <div className="mt-10 py-6 border-t border-white/5 grid grid-cols-2 gap-4">
                 <div className="flex items-center gap-3">
                    <div className="bg-white/5 p-2 rounded-lg">
                       <Zap size={14} className="text-ranch-sage" />
                    </div>
                    <div>
                       <p className="text-[8px] font-black text-ranch-sage uppercase tracking-widest">Personnel Active</p>
                       <p className="text-xs font-bold text-ranch-beige">Manager + 3 Hands</p>
                    </div>
                 </div>
                 <div className="flex items-center gap-3">
                    <div className="bg-white/5 p-2 rounded-lg">
                       <TrendingUp size={14} className="text-ranch-sage" />
                    </div>
                    <div>
                       <p className="text-[8px] font-black text-ranch-sage uppercase tracking-widest">Critical Assets</p>
                       <p className="text-xs font-bold text-ranch-beige">{ranchStations.length} Monitored</p>
                    </div>
                 </div>
              </div>
            </motion.div>
          );
        })}
      </div>
    </div>
  );
}
