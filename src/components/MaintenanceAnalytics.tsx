import React, { useState, useEffect } from 'react';
import { collection, query, getDocs, onSnapshot, orderBy, where } from 'firebase/firestore';
import { db } from '../lib/firebase';
import { Issue, Station } from '../types';
import { 
  BarChart, 
  Bar, 
  XAxis, 
  YAxis, 
  CartesianGrid, 
  Tooltip, 
  ResponsiveContainer, 
  Cell,
  PieChart,
  Pie
} from 'recharts';
import { 
  TrendingUp, 
  AlertTriangle, 
  MapPin, 
  History, 
  ShieldAlert, 
  Zap, 
  ChevronRight,
  Filter,
  Flame,
  LayoutGrid,
  CheckCircle
} from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import { cn } from '../lib/utils';
import { subMonths, parseISO, format } from 'date-fns';

export function MaintenanceAnalytics() {
  const [issues, setIssues] = useState<Issue[]>([]);
  const [stations, setStations] = useState<Station[]>([]);
  const [loading, setLoading] = useState(true);
  const [timeRange, setTimeRange] = useState<'90d' | '12m'>('90d');

  useEffect(() => {
    const months = timeRange === '90d' ? 3 : 12;
    const startDate = subMonths(new Date(), months).toISOString();

    const unsubIssues = onSnapshot(
      query(collection(db, 'issues'), where('reportedAt', '>=', startDate)),
      (snap) => setIssues(snap.docs.map(doc => ({ id: doc.id, ...doc.data() } as Issue)))
    );

    const unsubStations = onSnapshot(collection(db, 'stations'), (snap) => {
      setStations(snap.docs.map(doc => ({ id: doc.id, ...doc.data() } as Station)));
      setLoading(false);
    });

    return () => {
      unsubIssues();
      unsubStations();
    };
  }, [timeRange]);

  if (loading) return <div className="p-8 text-center bg-ranch-dark min-h-screen flex items-center justify-center text-ranch-field">Analyzing Failure Patterns...</div>;

  // 1. Hotspot Data (Issues by Station)
  const stationIssueCounts = stations.map(s => ({
    name: s.name,
    count: issues.filter(i => i.stationId === s.id).length
  })).sort((a, b) => b.count - a.count).slice(0, 10);

  // 2. Category Failure Patterns
  const categoryData = Array.from(new Set(issues.map(i => i.category))).map(cat => ({
    name: cat,
    value: issues.filter(i => i.category === cat).length
  })).sort((a, b) => b.value - a.value);

  // 3. Repeat Failures (3+ same category in 90 days)
  const last90Days = subMonths(new Date(), 3).toISOString();
  const recentIssues = issues.filter(i => i.reportedAt >= last90Days);
  
  const repeatFailures = stations.map(s => {
    const stationIssues = recentIssues.filter(i => i.stationId === s.id);
    const categoryCounts: Record<string, number> = {};
    stationIssues.forEach(i => categoryCounts[i.category] = (categoryCounts[i.category] || 0) + 1);
    
    const flaggedCategories = Object.entries(categoryCounts)
      .filter(([_, count]) => count >= 3)
      .map(([cat]) => cat);

    return flaggedCategories.length > 0 ? { station: s, categories: flaggedCategories } : null;
  }).filter(Boolean);

  const COLORS = ['#F94705', '#C73704', '#FF9800', '#FFB74D', '#FFE0B2'];

  return (
    <div className="space-y-8 pb-12">
      {/* Header View */}
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-6">
        <div className="space-y-2">
          <div className="flex items-center gap-2 text-ranch-field">
            <TrendingUp size={18} />
            <span className="text-[10px] font-black uppercase tracking-[0.3em]">Failure Pattern Intelligence</span>
          </div>
          <h2 className="text-5xl font-serif text-ranch-beige font-light tracking-tight italic">Maintenance Analytics</h2>
        </div>
        
        <div className="flex bg-ranch-sidebar/50 p-1 rounded-xl self-start">
          {(['90d', '12m'] as const).map(range => (
            <button 
              key={range}
              onClick={() => setTimeRange(range)}
              className={cn(
                "px-6 py-2 rounded-lg text-[10px] font-black uppercase tracking-widest transition-all",
                timeRange === range ? "bg-ranch-field text-white shadow-lg" : "text-ranch-sage hover:text-ranch-beige"
              )}
            >
              {range === '90d' ? 'Last 90 Days' : 'Last 12 Months'}
            </button>
          ))}
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
        {/* Top Hotspots */}
        <div className="lg:col-span-2 card">
          <div className="flex items-center justify-between mb-8">
            <h3 className="text-xl font-bold text-ranch-beige flex items-center gap-3">
              <Flame size={20} className="text-red-500" />
              Infrastructure Hotspots
            </h3>
            <p className="text-[10px] text-ranch-sage font-black uppercase tracking-widest">Top 10 Problematic Assets</p>
          </div>
          <div className="h-[400px] w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={stationIssueCounts} layout="vertical" margin={{ left: 40 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#1f1f1f" horizontal={false} />
                <XAxis type="number" stroke="#999" fontSize={10} axisLine={false} tickLine={false} />
                <YAxis dataKey="name" type="category" stroke="#999" fontSize={10} width={100} axisLine={false} tickLine={false} />
                <Tooltip 
                  cursor={{ fill: 'rgba(255,255,255,0.05)' }}
                  contentStyle={{ backgroundColor: '#121212', border: 'none', borderRadius: '12px' }}
                />
                <Bar dataKey="count" radius={[0, 4, 4, 0]}>
                  {stationIssueCounts.map((_, index) => (
                    <Cell key={`cell-${index}`} fill={index < 3 ? '#ef4444' : '#F94705'} />
                  ))}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        {/* Issue Distribution */}
        <div className="card">
          <div className="flex items-center justify-between mb-8">
            <h3 className="text-xl font-bold text-ranch-beige flex items-center gap-3">
              <LayoutGrid size={20} className="text-ranch-field" />
              Systemic Failures
            </h3>
          </div>
          <div className="h-[300px] w-full">
            <ResponsiveContainer width="100%" height="100%">
              <PieChart>
                <Pie
                  data={categoryData}
                  cx="50%"
                  cy="50%"
                  innerRadius={60}
                  outerRadius={100}
                  paddingAngle={5}
                  dataKey="value"
                >
                  {categoryData.map((_, index) => (
                    <Cell key={`cell-${index}`} fill={COLORS[index % COLORS.length]} />
                  ))}
                </Pie>
                <Tooltip />
              </PieChart>
            </ResponsiveContainer>
          </div>
          <div className="space-y-3 mt-4">
            {categoryData.map((cat, i) => (
              <div key={cat.name} className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <div className="w-2 h-2 rounded-full" style={{ backgroundColor: COLORS[i % COLORS.length] }} />
                  <span className="text-sm font-bold text-ranch-beige">{cat.name}</span>
                </div>
                <span className="text-[10px] font-black text-ranch-sage">{cat.value} Reports</span>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Repeat Failures Section */}
      <div className="card border-red-500/20">
        <div className="flex items-center justify-between mb-8">
          <div className="space-y-1">
             <h3 className="text-xl font-bold text-ranch-beige flex items-center gap-3">
               <ShieldAlert size={20} className="text-red-500" />
               Chronic Failure Patterns
             </h3>
             <p className="text-xs text-ranch-sage">Stations with 3+ identical failures in 90 days</p>
          </div>
          <div className="bg-red-500/10 px-4 py-2 rounded-xl border border-red-500/20 text-red-500 text-[10px] font-black uppercase tracking-widest">
            {repeatFailures.length} High Risk Detections
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          <AnimatePresence>
            {repeatFailures.length > 0 ? repeatFailures.map((item, idx) => item && (
              <motion.div 
                key={item.station.id}
                initial={{ opacity: 0, scale: 0.95 }}
                animate={{ opacity: 1, scale: 1 }}
                className="bg-ranch-dark/50 p-6 rounded-2xl border border-white/5 space-y-4"
              >
                <div className="flex items-center justify-between">
                   <h4 className="text-lg font-bold text-ranch-beige">{item.station.name}</h4>
                   <div className="bg-red-500 p-1.5 rounded-lg">
                      <Zap size={14} className="text-white" />
                   </div>
                </div>
                <div className="space-y-1">
                  <p className="text-[10px] font-black text-red-500 uppercase tracking-widest">Flagged Categories</p>
                  <div className="flex flex-wrap gap-2">
                    {item.categories.map(cat => (
                      <span key={cat} className="bg-red-500/20 text-red-500 px-2 py-1 rounded-md text-[10px] font-black">{cat}</span>
                    ))}
                  </div>
                </div>
                <button className="w-full bg-white/5 hover:bg-white/10 text-ranch-beige py-3 rounded-xl text-xs font-black uppercase tracking-widest flex items-center justify-center gap-2 transition-all">
                  Deep Audit
                  <ChevronRight size={14} />
                </button>
              </motion.div>
            )) : (
              <div className="col-span-full py-12 text-center text-ranch-sage flex flex-col items-center gap-4">
                <CheckCircle size={48} className="text-green-500/30" />
                <p className="font-bold">No repeat failure patterns detected currently.</p>
              </div>
            )}
          </AnimatePresence>
        </div>
      </div>
    </div>
  );
}
