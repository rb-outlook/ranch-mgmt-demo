import React, { useState, useEffect } from 'react';
import { collection, query, getDocs, where, orderBy, onSnapshot } from 'firebase/firestore';
import { db } from '../lib/firebase';
import { Inspection, Station, Route, UserProfile } from '../types';
import { 
  LineChart, 
  Line, 
  XAxis, 
  YAxis, 
  CartesianGrid, 
  Tooltip, 
  ResponsiveContainer, 
  BarChart, 
  Bar, 
  Cell 
} from 'recharts';
import { 
  ChevronLeft, 
  Calendar, 
  TrendingUp, 
  ShieldCheck, 
  Map as MapIcon, 
  Users, 
  Clock, 
  Filter,
  CheckCircle,
  AlertTriangle,
  Download
} from 'lucide-react';
import { motion } from 'motion/react';
import { formatDate, cn } from '../lib/utils';
import { format, subDays, startOfDay, differenceInDays, parseISO } from 'date-fns';
import { useNavigate } from 'react-router-dom';

export function ComplianceReport() {
  const [days, setDays] = useState(30);
  const [inspections, setInspections] = useState<Inspection[]>([]);
  const [routes, setRoutes] = useState<Route[]>([]);
  const [stations, setStations] = useState<Station[]>([]);
  const [hands, setHands] = useState<UserProfile[]>([]);
  const [loading, setLoading] = useState(true);
  const navigate = useNavigate();

  useEffect(() => {
    const startDate = subDays(new Date(), days).toISOString();

    const fetchAll = async () => {
      setLoading(true);
      try {
        // For stats we need a larger range than just today
        const inspectQ = query(collection(db, 'inspections'), where('submittedAt', '>=', startDate));
        const routeQ = query(collection(db, 'routes'), where('date', '>=', startDate.split('T')[0]));
        const stationQ = query(collection(db, 'stations'));
        const handQ = query(collection(db, 'users'), where('role', '==', 'hand'));

        const [iSnap, rSnap, sSnap, hSnap] = await Promise.all([
          getDocs(inspectQ),
          getDocs(routeQ),
          getDocs(stationQ),
          getDocs(handQ)
        ]);

        setInspections(iSnap.docs.map(doc => ({ id: doc.id, ...doc.data() } as Inspection)));
        setRoutes(rSnap.docs.map(doc => ({ id: doc.id, ...doc.data() } as Route)));
        setStations(sSnap.docs.map(doc => ({ id: doc.id, ...doc.data() } as Station)));
        setHands(hSnap.docs.map(doc => ({ id: doc.id, ...doc.data() } as UserProfile)));
      } catch (err) {
        console.error("Compliance data sync failed:", err);
      } finally {
        setLoading(false);
      }
    };

    fetchAll();
  }, [days]);

  // ANALYTICS
  // 1. Completion Rate over time (Trend)
  const trendData = Array.from({ length: days }).map((_, i) => {
    const d = subDays(new Date(), (days - 1) - i);
    const dateStr = format(d, 'yyyy-MM-dd');
    const dayRoutes = routes.filter(r => r.date === dateStr);
    const scheduledCount = dayRoutes.reduce((acc, r) => acc + r.stationIds.length, 0);
    const dayInspections = inspections.filter(ins => ins.submittedAt.startsWith(dateStr));
    
    return {
      date: format(d, 'MM/dd'),
      rate: scheduledCount > 0 ? (dayInspections.length / scheduledCount) * 100 : 0,
      completed: dayInspections.length,
      scheduled: scheduledCount
    };
  });

  // 2. Performance by Ranch
  const ranchData = ['Meridian', 'Burleson'].map(ranch => {
    const ranchRoutes = routes.filter(r => r.ranchId === ranch);
    const scheduled = ranchRoutes.reduce((acc, r) => acc + r.stationIds.length, 0);
    const completed = inspections.filter(i => i.ranchId === ranch).length;
    return { name: ranch, rate: scheduled > 0 ? (completed / scheduled) * 100 : 0 };
  });

  // 3. Asset Drift (Days since last inspection)
  const driftStats = stations.map(s => {
    const daysSince = s.lastInspectedAt ? differenceInDays(new Date(), parseISO(s.lastInspectedAt)) : 999;
    return { name: s.name, days: daysSince, ranch: s.ranchId };
  }).sort((a, b) => b.days - a.days).slice(0, 10);

  if (loading) return <div className="p-8 text-center text-ranch-field">Generating Intelligence Audit...</div>;

  return (
    <div className="space-y-8 pb-20">
      {/* Header View */}
      <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-6">
        <div className="space-y-2">
          <div className="flex items-center gap-2 text-ranch-field font-black uppercase tracking-[0.3em] text-[10px]">
            <ShieldCheck size={18} />
            Sector Integrity Protocol
          </div>
          <h2 className="text-5xl font-serif text-ranch-beige tracking-tight italic">Compliance Intelligence</h2>
        </div>
        
        <div className="flex items-center gap-3">
          <div className="bg-ranch-sidebar/30 p-1 rounded-xl border border-white/5 flex">
             {[7, 30, 60, 90].map(d => (
               <button 
                 key={d}
                 onClick={() => setDays(d)}
                 className={cn(
                   "px-6 py-2.5 rounded-lg text-[10px] font-black uppercase tracking-widest transition-all",
                   days === d ? "bg-ranch-field text-ranch-dark shadow-lg shadow-ranch-field/20" : "text-ranch-sage hover:text-ranch-beige"
                 )}
               >
                 {d}D
               </button>
             ))}
          </div>
          <button className="bg-white/5 hover:bg-white/10 p-2.5 rounded-xl border border-white/10 transition-colors text-ranch-beige">
             <Download size={20} />
          </button>
        </div>
      </div>

      {/* Hero Metrics */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
         <div className="card-light flex flex-col justify-between min-h-[160px]">
            <p className="text-[10px] font-black text-ranch-field uppercase tracking-widest">Global Completion Rate</p>
            <div className="flex items-baseline gap-2 mt-4">
               <span className="text-6xl font-display font-black text-ranch-dark">
                  {Math.round(trendData.reduce((acc, d) => acc + d.rate, 0) / trendData.length)}%
               </span>
               <span className="text-xs font-bold text-ranch-dark/40 italic">Avg over {days}D</span>
            </div>
         </div>
         <div className="card bg-ranch-sidebar/20 border border-white/5 flex flex-col justify-between min-h-[160px]">
            <p className="text-[10px] font-black text-ranch-field uppercase tracking-widest opacity-60">Field Activity Log</p>
            <div className="flex items-baseline gap-2 mt-4">
               <span className="text-6xl font-display font-black text-ranch-beige">{inspections.length}</span>
               <span className="text-xs font-bold text-ranch-sage uppercase tracking-widest opacity-40">Inspections</span>
            </div>
         </div>
         <div className="card bg-ranch-sidebar/20 border border-white/5 flex flex-col justify-between min-h-[160px]">
            <p className="text-[10px] font-black text-red-500 uppercase tracking-widest opacity-60">Compliance Drifts</p>
            <div className="flex items-baseline gap-2 mt-4">
               <span className="text-6xl font-display font-black text-red-500">
                  {stations.filter(s => s.lastInspectedAt && differenceInDays(new Date(), parseISO(s.lastInspectedAt)) > 1).length}
               </span>
               <span className="text-xs font-bold text-red-900/60 uppercase tracking-widest">Assets Behind</span>
            </div>
         </div>
      </div>

      <div className="grid grid-cols-12 gap-6">
         {/* Main Trend Chart */}
         <div className="col-span-12 lg:col-span-8 card h-[450px] flex flex-col">
            <div className="flex justify-between items-center mb-8">
               <div className="flex items-center gap-2">
                  <TrendingUp size={16} className="text-ranch-field" />
                  <h3 className="text-[11px] font-black uppercase tracking-[0.2em] text-ranch-field">Operational Yield Velocity</h3>
               </div>
               <div className="flex gap-4">
                  <div className="flex items-center gap-2">
                     <div className="w-2.5 h-2.5 rounded-full bg-ranch-field" />
                     <span className="text-[10px] font-black text-ranch-sage tracking-widest">SUCCESS RATE</span>
                  </div>
               </div>
            </div>
            <div className="flex-1 w-full translate-x-[-20px]">
               <ResponsiveContainer width="100%" height="100%">
                  <LineChart data={trendData}>
                     <CartesianGrid strokeDasharray="3 3" stroke="#2D3A31" vertical={false} />
                     <XAxis 
                       dataKey="date" 
                       axisLine={false}
                       tickLine={false}
                       tick={{fill: '#8DA290', fontSize: 10, fontWeight: 900}}
                       padding={{ left: 20, right: 20 }}
                     />
                     <YAxis 
                       axisLine={false}
                       tickLine={false}
                       tick={{fill: '#8DA290', fontSize: 10, fontWeight: 900}}
                       domain={[0, 100]}
                       ticks={[0, 25, 50, 75, 100]}
                     />
                     <Tooltip 
                        contentStyle={{ backgroundColor: '#1E2B21', border: '1px solid #2D3A31', borderRadius: '12px' }}
                        itemStyle={{ color: '#E4E3E0', fontWeight: 'bold' }}
                     />
                     <Line 
                        type="monotone" 
                        dataKey="rate" 
                        stroke="#8DA290" 
                        strokeWidth={4} 
                        dot={{ r: 4, fill: '#8DA290', strokeWidth: 2, stroke: '#151619' }}
                        activeDot={{ r: 6, fill: '#8DA290' }}
                        name="Yield %"
                     />
                  </LineChart>
               </ResponsiveContainer>
            </div>
         </div>

         {/* Sector Breakdown */}
         <div className="col-span-12 lg:col-span-4 flex flex-col gap-6">
            <div className="card flex-1">
               <h3 className="text-[11px] font-black uppercase tracking-[0.2em] text-ranch-field mb-8">Performance by Ranch</h3>
               <div className="space-y-8">
                  {ranchData.map(r => (
                     <div key={r.name} className="space-y-3">
                        <div className="flex justify-between items-baseline">
                           <p className="text-xl font-serif text-ranch-beige italic">{r.name} Ranch</p>
                           <p className="text-sm font-black text-ranch-field">{Math.round(r.rate)}%</p>
                        </div>
                        <div className="w-full bg-black/30 h-2.5 rounded-full overflow-hidden">
                           <motion.div 
                              initial={{ width: 0 }}
                              animate={{ width: `${r.rate}%` }}
                              className="bg-ranch-field h-full rounded-full shadow-[0_0_10px_rgba(32,46,32,0.5)]"
                           />
                        </div>
                     </div>
                  ))}
               </div>
            </div>

            <div className="card-light flex items-center justify-between group cursor-pointer" onClick={() => navigate('/issues')}>
               <div>
                  <h3 className="text-[11px] font-black uppercase tracking-[0.2em] text-ranch-field mb-2">Issue Density</h3>
                  <p className="text-2xl font-serif text-ranch-dark italic">Check Open Integrity Board</p>
               </div>
               <div className="p-3 bg-ranch-dark text-ranch-field rounded-full group-hover:translate-x-2 transition-transform">
                  <AlertTriangle size={20} />
               </div>
            </div>
         </div>
      </div>

      {/* Asset Audit List */}
      <div className="bg-ranch-sidebar/20 border border-white/5 rounded-[2rem] p-10">
         <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-6 mb-10">
            <div>
               <h3 className="text-[11px] font-black uppercase tracking-[0.2em] text-red-500 mb-2">Attention Protocol</h3>
               <p className="text-3xl font-serif text-ranch-beige italic tracking-tight">Vulnerable Assets (Days Since Scan)</p>
            </div>
            <div className="flex items-center gap-3 bg-black/20 p-2 rounded-xl border border-white/5">
                <span className="text-[10px] font-black text-ranch-sage uppercase tracking-widest px-4">Threshold: 24h</span>
            </div>
         </div>

         <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {driftStats.map((asset, idx) => (
               <motion.div 
                  key={idx}
                  initial={{ opacity: 0 }}
                  animate={{ opacity: 1 }}
                  transition={{ delay: idx * 0.05 }}
                  className={cn(
                    "p-6 rounded-2xl border transition-all flex flex-col justify-between group hover:shadow-2xl",
                    asset.days > 2 ? "bg-red-950/20 border-red-900/30" : "bg-ranch-sidebar/40 border-white/5"
                  )}
               >
                  <div className="flex justify-between items-start mb-4">
                     <span className="text-[9px] font-black text-ranch-sage uppercase tracking-widest">{asset.ranch}</span>
                     {asset.days > 2 && <AlertTriangle size={14} className="text-red-500 animate-pulse" />}
                  </div>
                  <h4 className="text-xl font-serif text-ranch-beige leading-tight group-hover:text-ranch-field transition-colors mb-6">{asset.name}</h4>
                  <div className="flex items-baseline gap-2">
                     <span className={cn(
                        "text-4xl font-display font-black",
                        asset.days > 2 ? "text-red-500" : "text-ranch-beige"
                     )}>{asset.days}</span>
                     <span className="text-[9px] font-black text-ranch-sage uppercase tracking-widest opacity-60">DAYS OVERDUE</span>
                  </div>
               </motion.div>
            ))}
         </div>
      </div>
    </div>
  );
}
