import React, { useState, useEffect } from 'react';
import { collection, query, getDocs, orderBy, limit, where, onSnapshot, addDoc } from 'firebase/firestore';
import { db } from '../lib/firebase';
import { Inspection, Issue, Station, Route, UserProfile, Alert, FreezeEvent, FreezeCheck } from '../types';
import { BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip as ReTooltip, ResponsiveContainer, Cell, PieChart, Pie } from 'recharts';
import { AlertCircle, CheckCircle, Clock, Map as MapIcon, Filter, ExternalLink, ShieldAlert, Zap, Users, ListFilter, ArrowRight, Eye, MoreHorizontal, Bell, AlertTriangle, Snowflake } from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import { format, isSameDay, subHours, parseISO } from 'date-fns';
import { cn, formatDate } from '../lib/utils';
import { IncidentMap } from './IncidentMap';
import { Link, useNavigate } from 'react-router-dom';
import { useAuth } from '../lib/AuthContext';

export function ManagerDashboard() {
  const { profile } = useAuth();
  const [inspections, setInspections] = useState<Inspection[]>([]);
  const [issues, setIssues] = useState<Issue[]>([]);
  const [stations, setStations] = useState<Station[]>([]);
  const [routes, setRoutes] = useState<Route[]>([]);
  const [users, setUsers] = useState<UserProfile[]>([]);
  const [alerts, setAlerts] = useState<Alert[]>([]);
  const [activeFreezeEvent, setActiveFreezeEvent] = useState<FreezeEvent | null>(null);
  const [freezeChecks, setFreezeChecks] = useState<FreezeCheck[]>([]);
  const [loading, setLoading] = useState(true);
  const navigate = useNavigate();

  // REAL-TIME LISTENERS
  useEffect(() => {
    const today = new Date().toISOString().split('T')[0];
    
    const unsubFreeze = onSnapshot(
      query(collection(db, 'freezeEvents'), where('status', '==', 'active')),
      (snap) => {
        if (!snap.empty) {
          const event = { id: snap.docs[0].id, ...snap.docs[0].data() } as FreezeEvent;
          setActiveFreezeEvent(event);
        } else {
          setActiveFreezeEvent(null);
        }
      }
    );
    const unsubInspections = onSnapshot(
      query(collection(db, 'inspections'), where('submittedAt', '>=', today)),
      (snap) => setInspections(snap.docs.map(doc => ({ id: doc.id, ...doc.data() } as Inspection)))
    );

    const unsubIssues = onSnapshot(
      query(collection(db, 'issues'), where('status', 'in', ['open', 'assigned'])),
      (snap) => setIssues(snap.docs.map(doc => ({ id: doc.id, ...doc.data() } as Issue)))
    );

    const unsubStations = onSnapshot(
      collection(db, 'stations'),
      (snap) => setStations(snap.docs.map(doc => ({ id: doc.id, ...doc.data() } as Station)))
    );

    const unsubRoutes = onSnapshot(
      query(collection(db, 'routes'), where('date', '==', today)),
      (snap) => setRoutes(snap.docs.map(doc => ({ id: doc.id, ...doc.data() } as Route)))
    );

    const unsubUsers = onSnapshot(
      query(collection(db, 'users'), where('role', '==', 'hand')),
      (snap) => setUsers(snap.docs.map(doc => ({ id: doc.id, ...doc.data() } as UserProfile)))
    );

    const unsubAlerts = onSnapshot(
      query(collection(db, 'alerts'), orderBy('timestamp', 'desc'), limit(10)),
      (snap) => {
        setAlerts(snap.docs.map(doc => ({ id: doc.id, ...doc.data() } as Alert)));
        setLoading(false);
      },
      (error) => {
        console.error("Alerts listener failed:", error);
        setLoading(false); // Resolve loading even on error
      }
    );

    // Timeout fallback to prevent indefinite loading
    const timeout = setTimeout(() => setLoading(false), 5000);

    return () => {
      clearTimeout(timeout);
      unsubFreeze();
      unsubInspections();
      unsubIssues();
      unsubStations();
      unsubRoutes();
      unsubUsers();
      unsubAlerts();
    };
  }, []);

  useEffect(() => {
    if (activeFreezeEvent) {
      const unsubChecks = onSnapshot(
        query(collection(db, 'freezeChecks'), where('eventId', '==', activeFreezeEvent.id)),
        (snap) => {
          setFreezeChecks(snap.docs.map(doc => ({ id: doc.id, ...doc.data() } as FreezeCheck)));
        }
      );
      return () => unsubChecks();
    } else {
      setFreezeChecks([]);
    }
  }, [activeFreezeEvent]);

  // ALERT GENERATION ENGINE
  useEffect(() => {
    const generateAlerts = async () => {
      if (loading || !stations.length) return;
      
      const today = new Date().toISOString().split('T')[0];
      const twentyFourHoursAgo = subHours(new Date(), 24);

      // 1. Low Feed Alerts (Checks inspections from last 24h)
      const feederInspections = inspections.filter(i => 
        parseISO(i.submittedAt) > twentyFourHoursAgo
      );

      for (const ins of feederInspections) {
        const station = stations.find(s => s.id === ins.stationId);
        if (station?.type === 'Feeder') {
          const feedItem = ins.items.find(item => item.templateItemId === 'f1');
          if (feedItem && (feedItem.value === 1 || feedItem.value === 'Empty' || feedItem.value === '1/4')) {
             const alertQ = query(collection(db, 'alerts'), 
               where('type', '==', 'low-feed'), 
               where('relatedId', '==', ins.id)
             );
             const alertSnap = await getDocs(alertQ);
             if (alertSnap.empty) {
               await addDoc(collection(db, 'alerts'), {
                 type: 'low-feed',
                 stationId: ins.stationId || '',
                 ranchId: ins.ranchId || 'Meridian',
                 message: `LOW FEED ALERT: ${station.name} reported at critical level`,
                 timestamp: new Date().toISOString(),
                 severity: 'medium',
                 read: false,
                 relatedId: ins.id
               });
             }
          }
        }
      }

      // 2. Missed Check Alerts
      for (const s of stations) {
        if (!s.lastInspectedAt || parseISO(s.lastInspectedAt) < twentyFourHoursAgo) {
           const alertQ = query(collection(db, 'alerts'), 
              where('type', '==', 'missed-check'), 
              where('stationId', '==', s.id),
              where('timestamp', '>=', today)
           );
           const alertSnap = await getDocs(alertQ);
           if (alertSnap.empty) {
              await addDoc(collection(db, 'alerts'), {
                type: 'missed-check',
                stationId: s.id,
                ranchId: s.ranchId || 'Meridian',
                message: `MISSED CHECK: ${s.name} has not been scanned in 24h`,
                timestamp: new Date().toISOString(),
                severity: 'medium',
                read: false
              });
           }
        }
      }
    };

    if (!loading && stations.length > 0) {
      generateAlerts();
    }
  }, [loading, stations, inspections]);

  // CALCULATIONS
  const totalScheduled = routes.reduce((acc, r) => acc + r.stationIds.length, 0);
  const totalCompleted = inspections.length;
  const completionRate = totalScheduled > 0 ? (totalCompleted / totalScheduled) * 100 : 0;

  const activeHandsIds = new Set(routes.filter(r => r.status === 'in_progress').map(r => r.id));
  const activeHands = users.filter(u => routes.some(r => r.ranchHandId === u.id && r.status === 'in_progress')).length;
  const idleHands = users.length - activeHands;

  const scheduledStationIds = new Set(routes.flatMap(r => r.stationIds));
  const inspectedTodayIds = new Set(inspections.map(i => i.stationId));
  
  const notInspectedToday = stations.filter(s => 
    scheduledStationIds.has(s.id) && !inspectedTodayIds.has(s.id)
  );

  const twentyFourHoursAgo = subHours(new Date(), 24);
  const overdueStations = stations.filter(s => {
    if (!s.lastInspectedAt) return true;
    return parseISO(s.lastInspectedAt) < twentyFourHoursAgo;
  });

  const severityCounts = {
    Critical: issues.filter(i => i.severity === 'Critical').length,
    High: issues.filter(i => i.severity === 'High').length,
    Medium: issues.filter(i => i.severity === 'Medium').length,
    Low: issues.filter(i => i.severity === 'Low').length,
  };

  const declareFreezeEvent = async () => {
    if (!profile) return;
    const title = prompt("Enter Freeze Event Name (e.g. Winter Storm Uri):", "Emergency Freeze Protocol");
    if (!title) return;

    try {
      await addDoc(collection(db, 'freezeEvents'), {
        title,
        description: "Freeze Event Active. All water stations must be checked for flow and ice immediately.",
        status: 'active',
        declaredAt: new Date().toISOString(),
        declaredBy: profile.displayName,
        ranchId: 'Global' // Explicitly add a ranchId to avoid potential issues in queries/rules
      });
      // Also add a critical alert
      await addDoc(collection(db, 'alerts'), {
        type: 'freeze-event',
        ranchId: 'Global',
        message: `EMERGENCY ALERT: ${title} has been declared. Check all water assets.`,
        timestamp: new Date().toISOString(),
        severity: 'critical',
        read: false
      });
    } catch (err) {
      console.error("Failed to declare freeze event:", err);
    }
  };

  if (loading) return <div className="p-8 text-center bg-ranch-dark min-h-screen flex items-center justify-center text-ranch-field">Synchronizing Mission Control...</div>;

  return (
    <div className="space-y-8 pb-12">
      {/* Active Freeze Event HUD */}
      {activeFreezeEvent && (
        <motion.div 
          initial={{ opacity: 0, scale: 0.95 }}
          animate={{ opacity: 1, scale: 1 }}
          className="bg-red-600/10 border border-red-500/30 rounded-[32px] p-8 flex flex-col md:flex-row items-center justify-between gap-8"
        >
          <div className="flex items-center gap-6">
            <div className="bg-red-600 p-4 rounded-2xl shadow-[0_0_30px_rgba(220,38,38,0.4)]">
              <Snowflake size={32} className="text-white animate-spin-slow" />
            </div>
            <div>
              <p className="text-[10px] font-black text-red-500 uppercase tracking-[0.3em] mb-1">Emergency Protocol Active</p>
              <h2 className="text-3xl font-display font-black text-ranch-beige uppercase tracking-tight">{activeFreezeEvent.title}</h2>
              <p className="text-ranch-sage text-sm max-w-md mt-1">{activeFreezeEvent.description}</p>
            </div>
          </div>

          <div className="flex items-center gap-12">
             <div className="text-center">
               <p className="text-4xl font-black text-ranch-beige leading-none">{freezeChecks.length}</p>
               <p className="text-[10px] font-bold text-ranch-sage uppercase tracking-widest mt-2">{stations.filter(s => s.type === 'Trough').length} Total Assets</p>
             </div>
             <Link 
               to="/freeze-event"
               className="bg-white text-red-600 px-8 py-4 rounded-xl font-black uppercase tracking-widest text-xs hover:bg-red-50 transition-all active:scale-95 shadow-xl"
             >
               View Details
             </Link>
          </div>
        </motion.div>
      )}

      {/* Header View */}
      <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-6">
        <div className="space-y-2">
          <div className="flex items-center gap-2 text-ranch-field">
            <ShieldAlert size={18} fill="currentColor" />
            <span className="text-[10px] font-black uppercase tracking-[0.3em]">Director Oversight Console</span>
          </div>
          <h2 className="text-5xl font-serif text-ranch-beige font-light tracking-tight italic">Operations Intelligence</h2>
          <p className="text-ranch-sage font-medium flex items-center gap-2">
             <span className="w-2 h-2 rounded-full bg-ranch-field animate-pulse" />
             {format(new Date(), 'EEEE, MMMM do')} • Global Asset Monitoring Active
          </p>
        </div>
        <div className="flex items-center gap-3">
          {!activeFreezeEvent && (
            <button 
              onClick={declareFreezeEvent}
              className="bg-red-600/10 border border-red-500/30 text-red-500 px-6 py-3 rounded-xl hover:bg-red-600 hover:text-white transition-all flex items-center gap-3 group font-black uppercase tracking-widest text-[10px]"
            >
              <Snowflake size={16} />
              Declare Freeze
            </button>
          )}
          <Link to="/compliance" className="bg-ranch-sidebar/50 px-6 py-3 rounded-xl border border-white/5 hover:bg-ranch-sidebar transition-all flex items-center gap-3 group">
             <span className="text-[10px] font-black text-ranch-field tracking-widest uppercase">Compliance Report</span>
             <ArrowRight size={14} className="text-ranch-field group-hover:translate-x-1 transition-transform" />
          </Link>
          <button className="btn-primary py-3 px-8 rounded-xl text-[10px] uppercase tracking-[0.2em] font-black shadow-lg">
            Deploy Personnel
          </button>
        </div>
      </div>

      {/* Real-time Summary Bar */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        {[
          { label: 'Completion', val: `${Math.round(completionRate)}%`, sub: `${totalCompleted}/${totalScheduled} Units`, icon: CheckCircle, color: 'text-ranch-field' },
          { label: 'Active Personnel', val: activeHands, sub: `${idleHands} Standby`, icon: Users, color: 'text-blue-400' },
          { label: 'Open Issues', val: issues.length, sub: `${severityCounts.Critical} Critical`, icon: AlertTriangle, color: 'text-orange-500' },
          { label: 'Asset Health', val: `${stations.length - overdueStations.length}/${stations.length}`, sub: 'Unit Scan Ratio', icon: MapIcon, color: 'text-green-500' },
        ].map((stat, i) => (
           <motion.div 
             key={i}
             initial={{ opacity: 0, y: 10 }}
             animate={{ opacity: 1, y: 0 }}
             transition={{ delay: i * 0.1 }}
             className="bg-ranch-sidebar/30 border border-white/5 p-5 rounded-2xl flex items-center gap-4"
           >
             <div className={cn("p-3 rounded-xl bg-black/20", stat.color)}>
               <stat.icon size={20} />
             </div>
             <div>
                <p className="text-[10px] font-black text-ranch-sage uppercase tracking-widest leading-none mb-1">{stat.label}</p>
                <p className="text-2xl font-serif text-ranch-beige leading-none">{stat.val}</p>
                <p className="text-[9px] text-ranch-sage font-bold uppercase mt-1 opacity-50">{stat.sub}</p>
             </div>
           </motion.div>
        ))}
      </div>

      <div className="grid grid-cols-12 gap-6">
        <div className="col-span-12 lg:col-span-4 flex flex-col gap-6">
          <div className="card h-[400px] flex flex-col">
            <div className="flex justify-between items-center mb-6">
              <div className="flex items-center gap-2">
                 <Bell size={16} className="text-ranch-field" />
                 <h3 className="text-[11px] font-black uppercase tracking-[0.2em] text-ranch-field">Priority Command Feed</h3>
              </div>
              <span className="text-[9px] font-bold text-ranch-sage uppercase opacity-50">Live</span>
            </div>
            <div className="flex-1 overflow-y-auto space-y-3 pr-2 scrollbar-hide">
              {alerts.map((alert) => (
                <div 
                  key={alert.id} 
                  className={cn(
                    "p-4 rounded-xl border border-white/5 transition-all group cursor-pointer",
                    alert.read ? "bg-ranch-sidebar/10 opacity-70" : "bg-ranch-sidebar/40 border-ranch-field/20"
                  )}
                >
                  <div className="flex gap-3">
                    <div className={cn(
                      "mt-1 w-2 h-2 rounded-full shrink-0",
                      alert.severity === 'high' ? "bg-red-500 animate-pulse" : "bg-orange-500"
                    )} />
                    <div className="flex-1 min-w-0">
                      <p className="text-xs font-bold text-ranch-beige line-clamp-2 leading-snug">{alert.message}</p>
                      <p className="text-[9px] text-ranch-sage font-black uppercase tracking-widest mt-2">
                        {formatDate(alert.timestamp)} • {alert.ranchId}
                      </p>
                    </div>
                  </div>
                </div>
              ))}
              {alerts.length === 0 && (
                <div className="flex flex-col items-center justify-center h-full text-ranch-sage opacity-30 italic text-sm">
                  <Clock size={32} className="mb-2 opacity-20" />
                  No active threats detected
                </div>
              )}
            </div>
            <Link to="/alerts" className="mt-4 pt-4 border-t border-white/5 text-center text-[10px] font-black text-ranch-field uppercase tracking-widest hover:text-ranch-beige transition-colors">
              View All Intelligence
            </Link>
          </div>

          <Link to="/issues" className="card-light flex items-center justify-between group overflow-hidden relative">
            <div className="relative z-10">
              <h3 className="text-[11px] font-black uppercase tracking-[0.2em] text-ranch-field mb-1">Issue Registry</h3>
              <p className="text-3xl font-serif text-ranch-dark italic">{issues.length} Open Disruptions</p>
            </div>
            <div className="relative z-10 p-3 bg-ranch-dark text-ranch-field rounded-full group-hover:translate-x-2 transition-transform">
               <ArrowRight size={20} />
            </div>
            <div className="absolute top-0 right-0 h-full w-32 bg-gradient-to-l from-ranch-field/5 to-transparent pointer-events-none" />
          </Link>
        </div>

        <div className="col-span-12 lg:col-span-8 flex flex-col gap-6">
           <div className="card h-[500px] flex flex-col p-0 overflow-hidden relative">
              <div className="absolute top-6 left-6 z-10 space-y-1 bg-white/10 backdrop-blur-md p-3 rounded-xl border border-white/10">
                 <h3 className="text-[11px] font-black uppercase tracking-[0.2em] text-ranch-field">Asset Convergence</h3>
                 <p className="text-sm font-serif text-ranch-beige">Active Station Monitoring</p>
              </div>
              <IncidentMap 
                stations={stations} 
                issues={issues} 
                onSelectStation={(s) => navigate(`/station/${s.id}`)}
              />
           </div>
        </div>
      </div>

      {/* Status Breakdown Panels */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
         {/* Overdue Stations */}
         <div className="bg-ranch-sidebar/20 border border-white/5 rounded-[2rem] p-8">
            <div className="flex items-center justify-between mb-8">
               <div>
                  <h3 className="text-[11px] font-black uppercase tracking-[0.2em] text-red-400 mb-1">Critical Drifts</h3>
                  <p className="text-2xl font-serif text-ranch-beige italic">Overdue Inspections (24h+)</p>
               </div>
               <span className="text-4xl font-display font-black text-red-500">{overdueStations.length}</span>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 max-h-[300px] overflow-y-auto pr-2 scrollbar-hide">
               {overdueStations.map(s => (
                 <Link key={s.id} to={`/station/${s.id}`} className="p-4 rounded-xl bg-black/20 border border-white/5 hover:border-red-500/30 transition-all flex justify-between items-center group">
                    <div>
                       <p className="text-xs font-bold text-ranch-beige leading-none mb-1">{s.name}</p>
                       <p className="text-[9px] text-ranch-sage font-black uppercase tracking-widest">{s.ranchId} • {s.zoneId}</p>
                    </div>
                    <span className="text-[8px] font-black text-red-400 opacity-0 group-hover:opacity-100 transition-opacity">RESCUE</span>
                 </Link>
               ))}
               {overdueStations.length === 0 && <p className="col-span-full py-8 text-center text-ranch-sage/30 uppercase text-[10px] font-black tracking-widest italic">All units synchronized</p>}
            </div>
         </div>

         {/* Pending Today */}
         <div className="bg-ranch-sidebar/20 border border-white/5 rounded-[2rem] p-8">
            <div className="flex items-center justify-between mb-8">
               <div>
                  <h3 className="text-[11px] font-black uppercase tracking-[0.2em] text-ranch-field mb-1">Active Queue</h3>
                  <p className="text-2xl font-serif text-ranch-beige italic">Pending Status (Today)</p>
               </div>
               <span className="text-4xl font-display font-black text-ranch-field">{notInspectedToday.length}</span>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 max-h-[300px] overflow-y-auto pr-2 scrollbar-hide">
               {notInspectedToday.map(s => (
                 <div key={s.id} className="p-4 rounded-xl bg-black/20 border border-white/5 flex flex-col justify-center">
                    <p className="text-xs font-bold text-ranch-beige leading-none mb-1">{s.name}</p>
                    <p className="text-[9px] text-ranch-sage font-black uppercase tracking-widest">{s.ranchId} • {s.zoneId}</p>
                 </div>
               ))}
               {notInspectedToday.length === 0 && (
                 <div className="col-span-full flex flex-col items-center justify-center py-12 text-ranch-field">
                    <CheckCircle size={32} className="mb-2 opacity-50" />
                    <p className="text-[10px] font-black uppercase tracking-widest italic">All scheduled units logged</p>
                 </div>
               )}
            </div>
         </div>
      </div>
    </div>
  );
}
