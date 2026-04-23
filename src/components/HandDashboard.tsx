import React, { useState, useEffect } from 'react';
import { collection, query, getDocs, where, orderBy, doc, getDoc, limit } from 'firebase/firestore';
import { db, auth } from '../lib/firebase';
import { Station, Route, UserProfile } from '../types';
import { Link, useNavigate } from 'react-router-dom';
import { QrCode, ChevronRight, Clock, CheckCircle, AlertCircle as AlertIcon, MapPin, Search, ListChecks } from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import { cn, formatDate } from '../lib/utils';
import { ScanStation } from './ScanStation';

export function HandDashboard() {
  const [route, setRoute] = useState<Route | null>(null);
  const [stations, setStations] = useState<Station[]>([]);
  const [loading, setLoading] = useState(true);
  const [showScanner, setShowScanner] = useState(false);
  const [recentInspections, setRecentInspections] = useState<any[]>([]);
  const navigate = useNavigate();

  useEffect(() => {
    const fetchDayRoute = async () => {
      if (!auth.currentUser) return;
      
      try {
        const today = new Date().toISOString().split('T')[0];
        const routesQ = query(
          collection(db, 'routes'), 
          where('ranchHandId', '==', auth.currentUser.uid),
          where('date', '==', today)
        );
        
        const routesSnap = await getDocs(routesQ);
        if (!routesSnap.empty) {
          const routeData = { id: routesSnap.docs[0].id, ...routesSnap.docs[0].data() } as Route;
          setRoute(routeData);

          // Fetch stations in the route
          const stationPromises = routeData.stationIds.map(id => getDoc(doc(db, 'stations', id)));
          const stationSnaps = await Promise.all(stationPromises);
          const stationsData = stationSnaps
            .filter(s => s.exists())
            .map(s => ({ id: s.id, ...s.data() } as Station));
          
          setStations(stationsData);
        } else {
          // Fallback: If no assigned route, show all available stations
          const stationsQ = query(collection(db, 'stations'), orderBy('name', 'asc'));
          const stationsSnap = await getDocs(stationsQ);
          setStations(stationsSnap.docs.map(s => ({ id: s.id, ...s.data() } as Station)));
        }

        // Fetch recent inspections for this hand
        const inspectionsQ = query(
          collection(db, 'inspections'),
          where('ranchHandId', '==', auth.currentUser.uid),
          orderBy('submittedAt', 'desc'),
          limit(3)
        );
        const inspectionsSnap = await getDocs(inspectionsQ);
        setRecentInspections(inspectionsSnap.docs.map(d => ({ id: d.id, ...d.data() })));

      } catch (error) {
        console.error("Error fetching route data:", error);
      } finally {
        setLoading(false);
      }
    };
    fetchDayRoute();
  }, []);

  return (
    <div className="space-y-8 pb-32">
      <AnimatePresence>
        {showScanner && <ScanStation onClose={() => setShowScanner(false)} />}
      </AnimatePresence>

      <header className="flex flex-col md:flex-row md:items-end justify-between gap-6">
        <div className="space-y-1">
          <div className="flex items-center gap-2 text-ranch-field">
            <ListChecks size={18} fill="currentColor" />
            <span className="text-[10px] font-black uppercase tracking-[0.3em]">Operational Assignment</span>
          </div>
          <h1 className="text-5xl font-serif text-ranch-beige tracking-tight font-light italic">
            {route ? "Today's Mission" : "Field Overview"}
          </h1>
          <p className="text-ranch-sage font-medium text-lg">
            Synchronized for {formatDate(new Date())}
          </p>
        </div>
        <button 
           onClick={() => setShowScanner(true)}
           className="btn-primary flex items-center gap-3 px-10 py-5 text-xl rounded-2xl shadow-[0_20px_40px_rgba(249,71,5,0.2)]"
        >
          <QrCode size={24} />
          Scan Station
        </button>
      </header>

      {/* Environmental Intel */}
      <div className="grid grid-cols-3 gap-4">
         {[
           { label: 'Ambient Temp', val: '94°F', trend: '+2°', icon: 'Sun' },
           { label: 'Rel. Humidity', val: '22%', trend: '-5%', icon: 'Droplets' },
           { label: 'Surface Wind', val: '12mph', trend: 'NW', icon: 'Wind' },
         ].map((intel, idx) => (
           <div key={idx} className="card p-4 bg-ranch-sidebar/20 border-ranch-line/30 flex flex-col items-center text-center">
              <p className="text-[8px] font-black uppercase tracking-widest text-ranch-sage mb-2">{intel.label}</p>
              <p className="text-xl font-display font-black text-ranch-beige mb-1">{intel.val}</p>
              <p className="text-[8px] font-bold text-ranch-field uppercase tracking-tighter">{intel.trend}</p>
           </div>
         ))}
      </div>

      {/* Progress Cards */}
      {route && (
        <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
          <div className="card p-5 bg-ranch-sidebar/30 border-ranch-line/50">
             <p className="text-[9px] font-black uppercase tracking-widest text-ranch-sage mb-1">Route Status</p>
             <p className="text-2xl font-display font-black text-ranch-beige capitalize">{route.status?.replace('_', ' ')}</p>
          </div>
          <div className="card p-5 bg-ranch-sidebar/30 border-ranch-line/50">
             <p className="text-[9px] font-black uppercase tracking-widest text-ranch-sage mb-1">Assigned Units</p>
             <p className="text-2xl font-display font-black text-ranch-beige">{stations.length}</p>
          </div>
        </div>
      )}

      <div className="space-y-4">
        <div className="flex items-center justify-between border-b border-ranch-line pb-4">
           <h2 className="text-[11px] font-black uppercase tracking-[0.2em] text-ranch-field">Assignment Queue</h2>
           <span className="text-[10px] font-bold text-ranch-sage opacity-50 uppercase">Order by Zone</span>
        </div>

        {loading ? (
          <div className="flex flex-col items-center justify-center p-20 gap-4">
            <div className="animate-spin rounded-full h-12 w-12 border-b-4 border-ranch-field"></div>
            <p className="text-[10px] font-black uppercase text-ranch-sage tracking-widest animate-pulse font-sans">Accessing Central Registry...</p>
          </div>
        ) : stations.length === 0 ? (
          <div className="flex flex-col items-center justify-center p-20 text-center card bg-ranch-dark/50 border-dashed border-2">
            <Clock size={48} className="text-ranch-field mb-4 opacity-30" />
            <h3 className="text-2xl font-serif text-ranch-beige mb-2">Queue Empty</h3>
            <p className="text-sm text-ranch-sage uppercase font-black tracking-widest leading-relaxed max-w-sm"> 
              Check back later for route synchronization.
            </p>
          </div>
        ) : (
          <div className="grid gap-4">
            {stations.map((station, idx) => (
              <motion.div
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: idx * 0.05 }}
                key={station.id}
              >
                <Link 
                  to={`/inspect/${station.id}`}
                  className="card flex items-center justify-between group hover:border-ranch-field/40 transition-all active:scale-[0.98] bg-ranch-sidebar/40 p-6"
                >
                  <div className="flex items-center gap-6">
                    <div className={cn(
                      "p-4 rounded-2xl transition-all shadow-lg ring-1 ring-white/5",
                      station.openIssueCount && station.openIssueCount > 0 
                        ? "bg-red-500/10 text-red-500 ring-red-500/20" 
                        : "bg-ranch-dark text-ranch-field"
                    )}>
                      {station.openIssueCount && station.openIssueCount > 0 ? <AlertIcon size={28} /> : <MapPin size={28} />}
                    </div>
                    <div>
                      <h3 className="font-serif text-2xl text-ranch-beige leading-tight group-hover:text-ranch-field transition-colors flex items-center gap-3">
                        {station.name}
                        {station.openIssueCount && station.openIssueCount > 0 && (
                          <span className="bg-red-600 text-white text-[8px] px-2 py-0.5 rounded-full font-black uppercase tracking-tighter shadow-lg">
                            {station.openIssueCount} Open
                          </span>
                        )}
                      </h3>
                      <p className="text-[10px] text-ranch-sage font-black uppercase tracking-widest mt-1">
                        {station.type} • <span className="text-ranch-field group-hover:text-ranch-beige">{station.zoneId || 'Unknown Zone'}</span>
                      </p>
                      {station.lastInspectedAt && (
                        <p className="text-[9px] text-ranch-sage/60 uppercase font-bold mt-1">
                          Last sync: {formatDate(station.lastInspectedAt)}
                        </p>
                      )}
                    </div>
                  </div>
                  <div className="bg-ranch-line p-3 rounded-xl text-ranch-sage group-hover:text-ranch-field transition-colors">
                    <ChevronRight size={24} />
                  </div>
                </Link>
              </motion.div>
            ))}
          </div>
        )}
      </div>

      {/* Recent Activity Feed */}
      <div className="space-y-4">
        <div className="flex items-center justify-between border-b border-ranch-line pb-4">
           <h2 className="text-[11px] font-black uppercase tracking-[0.2em] text-ranch-field">Status Feed</h2>
           <span className="text-[10px] font-bold text-ranch-sage opacity-50 uppercase">Real-time Sync</span>
        </div>
        
        <div className="space-y-3">
          {recentInspections.map((inspect, idx) => (
            <motion.div 
              key={inspect.id}
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              transition={{ delay: 0.5 + (idx * 0.1) }}
              className="flex items-center gap-4 p-4 rounded-xl bg-ranch-sidebar/20 border border-white/5"
            >
              <div className="h-2 w-2 rounded-full bg-green-500 shadow-[0_0_10px_rgba(34,197,94,0.5)]" />
              <div className="flex-1 min-w-0">
                <p className="text-xs text-ranch-beige font-bold truncate">
                  Inspection Logged: <span className="text-ranch-field">{inspect.stationId.slice(0,8)}</span>
                </p>
                <p className="text-[9px] text-ranch-sage uppercase font-black tracking-widest">
                  {formatDate(inspect.submittedAt)} • SUCCESS
                </p>
              </div>
              <Link 
                to={`/inspection/${inspect.id}`}
                className="text-[9px] font-black text-ranch-field border-b border-ranch-field/30 pb-0.5 hover:text-ranch-beige hover:border-ranch-beige"
              >
                VIEW INTEL
              </Link>
            </motion.div>
          ))}
          {recentInspections.length === 0 && (
             <p className="text-center py-6 text-[10px] font-black uppercase tracking-widest text-ranch-sage opacity-50">No recent activity logs found.</p>
          )}
        </div>
      </div>
    </div>
  );
}

