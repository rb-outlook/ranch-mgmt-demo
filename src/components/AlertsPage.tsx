import React, { useState, useEffect } from 'react';
import { collection, query, onSnapshot, orderBy, limit, doc, updateDoc, writeBatch, getDocs, where } from 'firebase/firestore';
import { db } from '../lib/firebase';
import { Alert, Station } from '../types';
import { motion, AnimatePresence } from 'motion/react';
import { 
  Bell, 
  CheckCircle, 
  Trash2, 
  AlertTriangle, 
  Info, 
  ChevronRight, 
  Filter, 
  Clock,
  ArrowLeft
} from 'lucide-react';
import { cn, formatDate } from '../lib/utils';
import { useNavigate } from 'react-router-dom';

export function AlertsPage() {
  const [alerts, setAlerts] = useState<Alert[]>([]);
  const [stations, setStations] = useState<Record<string, Station>>({});
  const [loading, setLoading] = useState(true);
  const navigate = useNavigate();

  useEffect(() => {
    const unsubAlerts = onSnapshot(
      query(collection(db, 'alerts'), orderBy('timestamp', 'desc')),
      (snap) => {
        setAlerts(snap.docs.map(doc => ({ id: doc.id, ...doc.data() } as Alert)));
        setLoading(false);
      },
      (error) => {
        console.error("Alerts listener failed:", error);
        setLoading(false);
      }
    );

    const unsubStations = onSnapshot(collection(db, 'stations'), (snap) => {
      const sMap: Record<string, Station> = {};
      snap.docs.forEach(doc => sMap[doc.id] = { id: doc.id, ...doc.data() } as Station);
      setStations(sMap);
    });

    return () => {
      unsubAlerts();
      unsubStations();
    };
  }, []);

  const markAllRead = async () => {
    const unread = alerts.filter(a => !a.read);
    const batch = writeBatch(db);
    unread.forEach(a => {
      batch.update(doc(db, 'alerts', a.id), { read: true });
    });
    await batch.commit();
  };

  const toggleRead = async (id: string, current: boolean) => {
    await updateDoc(doc(db, 'alerts', id), { read: !current });
  };

  const getAlertIcon = (type: Alert['type']) => {
    switch (type) {
      case 'critical-issue': return <AlertTriangle className="text-red-500" />;
      case 'low-feed': return <Info className="text-orange-400" />;
      case 'missed-check': return <Clock className="text-yellow-400" />;
      default: return <Bell className="text-ranch-field" />;
    }
  };

  return (
    <div className="space-y-8 pb-12">
      <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-6">
        <div className="space-y-4">
           <button 
             onClick={() => navigate('/')}
             className="flex items-center gap-2 text-[10px] font-black text-ranch-field uppercase tracking-widest hover:text-ranch-beige transition-colors"
           >
             <ArrowLeft size={14} /> Back to Command
           </button>
           <div className="space-y-2">
             <div className="flex items-center gap-2 text-ranch-field">
               <Bell size={18} />
               <span className="text-[10px] font-black uppercase tracking-[0.3em]">Operational Signals</span>
             </div>
             <h2 className="text-5xl font-serif text-ranch-beige font-light tracking-tight italic">Intelligence Feed</h2>
           </div>
        </div>
        
        <button 
          onClick={markAllRead}
          className="bg-ranch-sidebar/50 hover:bg-ranch-sidebar text-ranch-field text-[10px] font-black uppercase py-4 px-8 rounded-2xl border border-white/5 transition-all flex items-center gap-3"
        >
          <CheckCircle size={16} />
          Clear Unread Signals
        </button>
      </div>

      {loading ? (
        <div className="text-center py-24 text-ranch-sage/50 italic uppercase text-[10px] font-black tracking-widest">
           Streaming telemetry data...
        </div>
      ) : (
        <div className="space-y-4 max-w-4xl">
          {alerts.map((alert) => (
            <motion.div 
              key={alert.id}
              initial={{ opacity: 0, x: -20 }}
              animate={{ opacity: 1, x: 0 }}
              className={cn(
                "group card p-6 flex items-start gap-6 border border-white/5 transition-all hover:border-white/10",
                alert.read ? "bg-ranch-sidebar/10 opacity-60" : "bg-ranch-sidebar/40 shadow-xl"
              )}
            >
              <div className="p-3 rounded-2xl bg-black/20 shrink-0">
                {getAlertIcon(alert.type)}
              </div>

              <div className="flex-1 min-w-0">
                <div className="flex flex-wrap items-center gap-3 mb-2">
                   <span className={cn(
                     "text-[8px] font-black uppercase px-2 py-0.5 rounded tracking-tighter",
                     alert.severity === 'high' ? "bg-red-900/40 text-red-400" : "bg-orange-900/30 text-orange-400"
                   )}>
                     {alert.severity} PRIORITY
                   </span>
                   <span className="text-[9px] font-black text-ranch-sage uppercase tracking-widest opacity-60">
                     {formatDate(alert.timestamp)}
                   </span>
                </div>
                <h3 className="text-lg font-serif text-ranch-beige group-hover:text-ranch-field transition-colors mb-2 leading-tight">
                  {alert.message}
                </h3>
                <p className="text-[10px] font-black text-ranch-sage uppercase tracking-widest">
                   Proprietary Asset: {stations[alert.stationId]?.name || 'Unknown Unit'} • {alert.ranchId}
                </p>
              </div>

              <div className="flex items-center gap-4">
                 <button 
                   onClick={() => toggleRead(alert.id, alert.read)}
                   className="p-2 text-ranch-sage hover:text-ranch-field transition-colors"
                   title={alert.read ? "Mark as unread" : "Mark as read"}
                 >
                   {alert.read ? <Clock size={16} /> : <CheckCircle size={16} />}
                 </button>
                 {alert.relatedId && (
                   <button 
                     onClick={() => navigate(alert.type === 'critical-issue' ? `/issues` : `/station/${alert.stationId}`)}
                     className="p-2 border border-white/5 rounded-lg bg-black/20 text-ranch-field hover:text-ranch-beige transition-colors"
                   >
                     <ChevronRight size={20} />
                   </button>
                 )}
              </div>
            </motion.div>
          ))}

          {alerts.length === 0 && (
            <div className="py-32 flex flex-col items-center text-ranch-sage/30 uppercase text-[10px] font-black tracking-widest italic text-center">
               <Bell size={48} className="mb-4 opacity-10" />
               No operational alerts in archive
            </div>
          )}
        </div>
      )}
    </div>
  );
}
