import React, { useState, useEffect } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { collection, query, where, orderBy, getDocs, doc, getDoc, onSnapshot } from 'firebase/firestore';
import { db } from '../lib/firebase';
import { Station, Inspection, Issue } from '../types';
import { 
  BarChart, 
  Bar, 
  XAxis, 
  YAxis, 
  CartesianGrid, 
  Tooltip, 
  ResponsiveContainer, 
  LineChart, 
  Line, 
  AreaChart, 
  Area 
} from 'recharts';
import { 
  ChevronLeft, 
  Calendar, 
  AlertCircle, 
  CheckCircle, 
  MapPin, 
  Clock, 
  Eye, 
  ExternalLink, 
  Scan,
  TrendingUp,
  Activity,
  Box
} from 'lucide-react';
import { motion } from 'motion/react';
import { formatDate, cn } from '../lib/utils';
import { format, subDays, isWithinInterval, startOfDay } from 'date-fns';

export function StationHistory() {
  const { id } = useParams();
  const navigate = useNavigate();
  const [station, setStation] = useState<Station | null>(null);
  const [inspections, setInspections] = useState<Inspection[]>([]);
  const [issues, setIssues] = useState<Issue[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!id) return;

    const fetchStation = async () => {
      const docRef = doc(db, 'stations', id);
      const docSnap = await getDoc(docRef);
      if (docSnap.exists()) {
        setStation({ id: docSnap.id, ...docSnap.data() } as Station);
      }
    };

    const unsubInspections = onSnapshot(
      query(collection(db, 'inspections'), where('stationId', '==', id), orderBy('submittedAt', 'desc')),
      (snap) => setInspections(snap.docs.map(doc => ({ id: doc.id, ...doc.data() } as Inspection)))
    );

    const unsubIssues = onSnapshot(
      query(collection(db, 'issues'), where('stationId', '==', id), orderBy('reportedAt', 'desc')),
      (snap) => {
        setIssues(snap.docs.map(doc => ({ id: doc.id, ...doc.data() } as Issue)));
        setLoading(false);
      }
    );

    fetchStation();
    return () => {
      unsubInspections();
      unsubIssues();
    };
  }, [id]);

  // TREND DATA (Issue frequency last 30 days)
  const trendData = Array.from({ length: 30 }).map((_, i) => {
    const d = subDays(new Date(), 29 - i);
    const dayStr = format(d, 'MMM dd');
    const issuesOnDay = issues.filter(issue => 
      format(new Date(issue.reportedAt), 'yyyy-MM-dd') === format(d, 'yyyy-MM-dd')
    ).length;
    return { day: dayStr, count: issuesOnDay };
  });

  const timelineItems = [
    ...inspections.map(i => ({ type: 'inspection' as const, date: i.submittedAt, data: i })),
    ...issues.map(iss => ({ type: 'issue' as const, date: iss.reportedAt, data: iss }))
  ].sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime());

  if (loading) return <div className="p-8 text-center text-ranch-field">Acquiring Historical Records...</div>;
  if (!station) return <div className="p-8 text-center text-red-500">Resource Not Found</div>;

  return (
    <div className="space-y-8 pb-20">
      {/* Station Profile Header */}
      <div className="flex flex-col lg:flex-row justify-between gap-8 border-b border-ranch-line pb-12">
        <div className="space-y-6 max-w-2xl">
          <button 
            onClick={() => navigate(-1)}
            className="flex items-center gap-2 text-[10px] font-black text-ranch-field uppercase tracking-widest hover:text-ranch-beige transition-colors group"
          >
            <ChevronLeft size={14} className="group-hover:-translate-x-1 transition-transform" />
            Back to Registry
          </button>
          
          <div className="space-y-2">
            <h2 className="text-6xl font-serif text-ranch-beige tracking-tight italic">{station.name}</h2>
            <div className="flex flex-wrap gap-3">
               <span className="bg-ranch-field/10 text-ranch-field text-[10px] px-3 py-1 rounded-full font-black uppercase tracking-widest">
                 {station.type}
               </span>
               <span className="text-[10px] text-ranch-sage font-black uppercase tracking-widest flex items-center gap-2">
                 <MapPin size={12} />
                 {station.ranchId} • {station.zoneId}
               </span>
               <span className="text-[10px] text-ranch-sage font-black uppercase tracking-widest flex items-center gap-2">
                 <Clock size={12} />
                 ID: {station.id.slice(0, 8)}
               </span>
            </div>
          </div>
        </div>

        <div className="flex flex-col sm:flex-row gap-4">
           <div className="card-light flex flex-col justify-between min-w-[200px]">
              <p className="text-[9px] font-black uppercase tracking-widest text-ranch-field">Lifetime Scans</p>
              <div className="flex items-baseline gap-2 mt-4">
                 <span className="text-5xl font-display font-black text-ranch-dark">{inspections.length}</span>
                 <span className="text-sm font-bold opacity-30">Total</span>
              </div>
           </div>
           <div className="card-light flex flex-col justify-between min-w-[200px] border-orange-500/20">
              <p className="text-[9px] font-black uppercase tracking-widest text-orange-600">Incident Rate</p>
              <div className="flex items-baseline gap-2 mt-4">
                 <span className="text-5xl font-display font-black text-orange-600">{issues.length}</span>
                 <span className="text-sm font-bold opacity-30 text-orange-600">Flagged</span>
              </div>
           </div>
        </div>
      </div>

      {/* Analytics Row */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
         <div className="lg:col-span-2 card h-[350px] flex flex-col">
            <div className="flex items-center justify-between mb-6">
               <div className="flex items-center gap-2">
                  <TrendingUp size={16} className="text-ranch-field" />
                  <h3 className="text-[11px] font-black uppercase tracking-[0.2em] text-ranch-field">Incident Frequency (30D)</h3>
               </div>
               <span className="text-[10px] font-bold text-ranch-sage opacity-50 uppercase">Anomaly Delta</span>
            </div>
            <div className="flex-1 w-full">
               <ResponsiveContainer width="100%" height="100%">
                  <AreaChart data={trendData}>
                    <defs>
                      <linearGradient id="colorCount" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="5%" stopColor="#8DA290" stopOpacity={0.3}/>
                        <stop offset="95%" stopColor="#8DA290" stopOpacity={0}/>
                      </linearGradient>
                    </defs>
                    <CartesianGrid strokeDasharray="3 3" stroke="#2D3A31" vertical={false} />
                    <XAxis 
                      dataKey="day" 
                      axisLine={false}
                      tickLine={false}
                      tick={{fill: '#8DA290', fontSize: 10, fontWeight: 900}}
                      interval={4}
                    />
                    <YAxis 
                      hide
                    />
                    <Tooltip 
                      contentStyle={{ backgroundColor: '#1E2B21', border: '1px solid #2D3A31', borderRadius: '12px' }}
                      itemStyle={{ color: '#E4E3E0', fontWeight: 'bold' }}
                    />
                    <Area 
                      type="monotone" 
                      dataKey="count" 
                      stroke="#8DA290" 
                      fillOpacity={1} 
                      fill="url(#colorCount)" 
                      strokeWidth={3}
                    />
                  </AreaChart>
               </ResponsiveContainer>
            </div>
         </div>

         <div className="card space-y-6 flex flex-col">
            <h3 className="text-[11px] font-black uppercase tracking-[0.2em] text-ranch-field">Asset Capabilities</h3>
            <div className="space-y-3">
               {[
                 { label: 'QR PROTOCOL', val: 'Active', icon: Scan },
                 { label: 'GPS LOCK', val: `${station.gpsLat?.toFixed(4)}, ${station.gpsLng?.toFixed(4)}`, icon: MapPin },
                 { label: 'SYNC VERSION', val: 'v2.4 field', icon: Activity },
                 { label: 'SYSTEM STATE', val: issues.some(iss => iss.status === 'open') ? 'Attention' : 'Operational', icon: Box },
               ].map((item, idx) => (
                 <div key={idx} className="bg-ranch-sidebar/30 p-4 rounded-xl border border-white/5 flex items-center justify-between">
                    <div className="flex items-center gap-3 font-black text-ranch-sage">
                       <item.icon size={14} className="opacity-50" />
                       <span className="text-[9px] uppercase tracking-widest">{item.label}</span>
                    </div>
                    <span className="text-[10px] font-bold text-ranch-beige">{item.val}</span>
                 </div>
               ))}
            </div>
            <div className="mt-auto pt-6 border-t border-white/5 text-center">
               <p className="text-[9px] text-ranch-sage font-black uppercase tracking-widest opacity-50">Physical Hardware Log</p>
            </div>
         </div>
      </div>

      {/* Unified Timeline View */}
      <div className="space-y-6">
         <div className="flex items-center justify-between border-b border-ranch-line pb-4">
            <h3 className="text-[11px] font-black uppercase tracking-[0.2em] text-ranch-field">Chronological Field Record</h3>
            <div className="flex gap-4">
               <span className="flex items-center gap-1.5 text-[9px] font-black text-ranch-field uppercase tracking-widest">
                  <div className="w-2 h-2 rounded-full bg-ranch-field" /> Inspection
               </span>
               <span className="flex items-center gap-1.5 text-[9px] font-black text-orange-500 uppercase tracking-widest">
                  <div className="w-2 h-2 rounded-full bg-orange-500" /> Incident
               </span>
            </div>
         </div>

         <div className="space-y-12 relative before:absolute before:left-3 before:top-2 before:bottom-0 before:w-px before:bg-ranch-line">
            {timelineItems.map((item, idx) => (
               <div key={idx} className="relative pl-12">
                  <div className={cn(
                    "absolute left-0 top-1 w-6 h-6 rounded-full border-4 border-ranch-dark z-10 flex items-center justify-center",
                    item.type === 'inspection' ? "bg-ranch-field" : "bg-orange-600"
                  )}>
                     {item.type === 'inspection' ? <CheckCircle size={10} className="text-ranch-dark" /> : <AlertCircle size={10} className="text-white" />}
                  </div>

                  <div className="card shadow-xl group hover:border-white/10 transition-colors">
                     <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-6">
                        <div>
                           <p className={cn(
                             "text-[9px] font-black uppercase tracking-[0.3em] mb-1",
                             item.type === 'inspection' ? "text-ranch-field" : "text-orange-500"
                           )}>
                             {item.type === 'inspection' ? 'Field Inspection Logged' : `${(item.data as Issue).severity} Incident Reported`}
                           </p>
                           <h4 className="text-xl font-serif text-ranch-beige capitalize italic">
                             {item.type === 'inspection' ? 'Routine Status Sync' : `${(item.data as Issue).category} Anomaly`}
                           </h4>
                        </div>
                        <div className="text-right">
                           <p className="text-sm font-bold text-ranch-beige">{format(new Date(item.date), 'MMM dd, yyyy')}</p>
                           <p className="text-[9px] text-ranch-sage uppercase font-black tracking-widest">{format(new Date(item.date), 'HH:mm')} PROTOCOL</p>
                        </div>
                     </div>

                     {item.type === 'issue' && (
                       <div className="space-y-6">
                          <p className="text-base text-ranch-sage italic leading-relaxed">"{(item.data as Issue).description}"</p>
                          {(item.data as Issue).photoUrl && (
                             <div className="w-full max-w-sm rounded-[2rem] overflow-hidden border border-white/5 shadow-2xl">
                                <img src={(item.data as Issue).photoUrl} className="w-full h-auto" />
                             </div>
                          )}
                          <div className="flex flex-wrap gap-4 pt-4 border-t border-white/5">
                             <div className="flex flex-col">
                                <span className="text-[9px] font-black text-ranch-sage uppercase tracking-widest mb-1">Status</span>
                                <span className={cn(
                                   "text-[10px] font-bold uppercase",
                                   (item.data as Issue).status === 'resolved' ? "text-green-500" : "text-orange-500 underline"
                                )}>
                                   {(item.data as Issue).status}
                                </span>
                             </div>
                             {(item.data as Issue).resolutionNote && (
                                <div className="flex flex-col">
                                   <span className="text-[9px] font-black text-ranch-sage uppercase tracking-widest mb-1">Resolution</span>
                                   <span className="text-xs font-medium text-ranch-beige italic">"{(item.data as Issue).resolutionNote}"</span>
                                </div>
                             )}
                          </div>
                       </div>
                     )}

                     {item.type === 'inspection' && (
                        <div className="space-y-6">
                           <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
                              {(item.data as Inspection).items.slice(0, 4).map((check, cidx) => (
                                 <div key={cidx} className="bg-black/10 p-3 rounded-xl border border-white/5">
                                    <p className="text-[8px] font-black text-ranch-sage uppercase tracking-tighter truncate mb-1">{check.templateItemId}</p>
                                    <p className="text-xs font-bold text-ranch-beige">
                                       {typeof check.value === 'boolean' ? (check.value ? 'YES' : 'NO') : check.value}
                                    </p>
                                 </div>
                              ))}
                           </div>
                           <button 
                             onClick={() => navigate(`/inspection/${item.data.id}`)}
                             className="text-[9px] font-black text-ranch-field border-b border-ranch-field/30 pb-0.5 hover:text-ranch-beige hover:border-ranch-beige transition-colors flex items-center gap-2"
                           >
                              <Eye size={12} />
                              EXAMINE FULL CHECKLIST
                           </button>
                        </div>
                     )}
                  </div>
               </div>
            ))}
            {timelineItems.length === 0 && (
               <div className="py-24 text-center text-ranch-sage/20 uppercase text-[10px] font-black tracking-widest italic border-t border-ranch-line">
                  No historical entries recorded for this unit
               </div>
            )}
         </div>
      </div>
    </div>
  );
}
