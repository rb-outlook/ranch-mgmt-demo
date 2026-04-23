import React, { useState, useEffect } from 'react';
import { collection, query, onSnapshot, orderBy, where, doc, updateDoc, Timestamp } from 'firebase/firestore';
import { db } from '../lib/firebase';
import { Issue, Station, UserProfile } from '../types';
import { motion, AnimatePresence } from 'motion/react';
import { 
  AlertCircle, 
  Filter, 
  UserPlus, 
  CheckCircle, 
  MapPin, 
  Calendar, 
  ChevronDown, 
  Search, 
  X,
  Camera,
  MessageSquare,
  Users,
  ShieldAlert
} from 'lucide-react';
import { cn, formatDate } from '../lib/utils';
import { useAuth } from '../lib/AuthContext';

export function IssueBoard() {
  const [issues, setIssues] = useState<Issue[]>([]);
  const [hands, setHands] = useState<UserProfile[]>([]);
  const [stations, setStations] = useState<Record<string, Station>>({});
  const [loading, setLoading] = useState(true);
  const { profile } = useAuth();
  
  // Filters
  const [filterRanch, setFilterRanch] = useState<string>('all');
  const [filterSeverity, setFilterSeverity] = useState<string>('all');
  const [filterCategory, setFilterCategory] = useState<string>('all');
  const [filterStatus, setFilterStatus] = useState<string>('all');
  
  // Modals
  const [assigningIssue, setAssigningIssue] = useState<Issue | null>(null);
  const [resolvingIssue, setResolvingIssue] = useState<Issue | null>(null);

  useEffect(() => {
    const unsubIssues = onSnapshot(
      query(collection(db, 'issues'), orderBy('reportedAt', 'desc')),
      (snap) => {
        setIssues(snap.docs.map(doc => ({ id: doc.id, ...doc.data() } as Issue)));
        setLoading(false);
      },
      (error) => {
        console.error("Issues listener failed:", error);
        setLoading(false);
      }
    );

    const unsubStations = onSnapshot(collection(db, 'stations'), (snap) => {
      const sMap: Record<string, Station> = {};
      snap.docs.forEach(doc => sMap[doc.id] = { id: doc.id, ...doc.data() } as Station);
      setStations(sMap);
    });

    const unsubUsers = onSnapshot(
      query(collection(db, 'users'), where('role', '==', 'hand')),
      (snap) => setHands(snap.docs.map(doc => ({ id: doc.id, ...doc.data() } as UserProfile)))
    );

    return () => {
      unsubIssues();
      unsubStations();
      unsubUsers();
    };
  }, []);

  const handleAssign = async (issueId: string, handId: string) => {
    const docRef = doc(db, 'issues', issueId);
    await updateDoc(docRef, {
      status: 'assigned',
      assignedTo: handId,
      assignedAt: new Date().toISOString(),
      expectedResolutionDate: new Date(Date.now() + 2 * 24 * 60 * 60 * 1000).toISOString() // Default 48h
    });
    setAssigningIssue(null);
  };

  const handleResolve = async (issueId: string, note: string) => {
    const docRef = doc(db, 'issues', issueId);
    await updateDoc(docRef, {
      status: 'resolved',
      resolvedAt: new Date().toISOString(),
      resolvedBy: profile?.id,
      resolutionNote: note
    });
    setResolvingIssue(null);
  };

  const severityOrder = { 'Critical': 0, 'High': 1, 'Medium': 2, 'Low': 3 };

  const filteredIssues = issues
    .filter(i => {
      const station = stations[i.stationId];
      if (filterRanch !== 'all' && i.ranchId !== filterRanch) return false;
      if (filterSeverity !== 'all' && i.severity !== filterSeverity) return false;
      if (filterCategory !== 'all' && i.category !== filterCategory) return false;
      if (filterStatus === 'unassigned' && i.status !== 'open') return false;
      if (filterStatus === 'assigned' && i.status !== 'assigned') return false;
      if (filterStatus === 'resolved' && i.status !== 'resolved') return false;
      if (filterStatus === 'open' && i.status === 'resolved') return false;
      return true;
    })
    .sort((a, b) => {
      const sevA = severityOrder[a.severity as keyof typeof severityOrder] || 0;
      const sevB = severityOrder[b.severity as keyof typeof severityOrder] || 0;
      if (sevA !== sevB) return sevA - sevB;
      return new Date(a.reportedAt).getTime() - new Date(b.reportedAt).getTime();
    });

  return (
    <div className="space-y-8 pb-12">
      <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-6">
        <div className="space-y-2">
          <div className="flex items-center gap-2 text-ranch-field">
            <AlertCircle size={18} />
            <span className="text-[10px] font-black uppercase tracking-[0.3em]">Operational Anomalies</span>
          </div>
          <h2 className="text-5xl font-serif text-ranch-beige font-light tracking-tight italic">Issue Intelligence</h2>
        </div>
        
        {/* Filters Panel */}
        <div className="flex flex-wrap items-center gap-3 bg-ranch-sidebar/30 p-2 rounded-2xl border border-white/5">
          <select 
            value={filterRanch}
            onChange={(e) => setFilterRanch(e.target.value)}
            className="bg-transparent text-[10px] font-black uppercase tracking-widest text-ranch-field px-3 py-2 outline-none border-r border-white/10"
          >
            <option value="all">Global Ranch</option>
            <option value="Meridian">Meridian</option>
            <option value="Burleson">Burleson</option>
          </select>
          <select 
            value={filterSeverity}
            onChange={(e) => setFilterSeverity(e.target.value)}
            className="bg-transparent text-[10px] font-black uppercase tracking-widest text-ranch-field px-3 py-2 outline-none border-r border-white/10"
          >
            <option value="all">All Severity</option>
            <option value="Critical">Critical</option>
            <option value="High">High</option>
            <option value="Medium">Medium</option>
            <option value="Low">Low</option>
          </select>
          <select 
             value={filterStatus}
             onChange={(e) => setFilterStatus(e.target.value)}
             className="bg-transparent text-[10px] font-black uppercase tracking-widest text-ranch-field px-3 py-2 outline-none"
          >
            <option value="all">Active Status</option>
            <option value="open">Open</option>
            <option value="unassigned">Unassigned</option>
            <option value="assigned">Assigned</option>
            <option value="resolved">Resolved</option>
          </select>
        </div>
      </div>

      {loading ? (
        <div className="text-center py-24 text-ranch-sage/50 italic uppercase text-[10px] font-black tracking-widest">
           Analyzing Disruptions...
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-6">
          <AnimatePresence mode="popLayout">
            {filteredIssues.map((issue) => (
              <motion.div 
                key={issue.id}
                layout
                initial={{ opacity: 0, scale: 0.9 }}
                animate={{ opacity: 1, scale: 1 }}
                exit={{ opacity: 0, scale: 0.9 }}
                className={cn(
                  "card flex flex-col group relative overflow-hidden",
                  issue.status === 'resolved' && "opacity-60 grayscale-[0.5]"
                )}
              >
                {/* Status indicator bar */}
                <div className={cn(
                  "absolute left-0 top-0 bottom-0 w-1",
                  issue.severity === 'Critical' ? "bg-red-600" : 
                  issue.severity === 'High' ? "bg-orange-600" : "bg-ranch-field"
                )} />

                <div className="flex justify-between items-start mb-6">
                  <div>
                    <div className="flex items-center gap-2 mb-2">
                       <span className={cn(
                         "text-[9px] font-black px-2 py-0.5 rounded uppercase tracking-tighter shadow-sm",
                         issue.severity === 'Critical' ? "bg-red-900/40 text-red-400" : "bg-ranch-field/20 text-ranch-field"
                       )}>
                         {issue.severity}
                       </span>
                       <span className="text-[9px] font-black text-ranch-sage uppercase tracking-widest opacity-60">
                         {issue.category}
                       </span>
                    </div>
                    <h3 className="text-xl font-serif text-ranch-beige group-hover:text-ranch-field transition-colors">
                      {stations[issue.stationId]?.name || 'Unknown Station'}
                    </h3>
                    <p className="text-[10px] text-ranch-sage font-black uppercase tracking-widest mt-1">
                      {issue.ranchId} • {issue.zoneId}
                    </p>
                  </div>
                  {issue.photoUrl && (
                    <div className="w-16 h-16 rounded-xl overflow-hidden bg-black/40 border border-white/5 relative group/img">
                      <img src={issue.photoUrl} className="w-full h-full object-cover transition-transform group-hover/img:scale-110" referrerPolicy="no-referrer" />
                    </div>
                  )}
                </div>

                <p className="text-sm text-ranch-sage italic leading-relaxed mb-8 flex-1">
                  "{issue.description}"
                </p>

                <div className="space-y-4 pt-6 border-t border-white/5">
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-2">
                      <div className="w-6 h-6 rounded-full bg-ranch-sidebar/50 border border-white/10 flex items-center justify-center">
                        <Users size={12} className="text-ranch-sage" />
                      </div>
                      <span className="text-[10px] font-bold text-ranch-beige uppercase tracking-tight">
                        {issue.status === 'assigned' ? hands.find(h => h.id === issue.assignedTo)?.displayName : 'Unassigned'}
                      </span>
                    </div>
                    <span className="text-[9px] font-black text-ranch-sage uppercase tracking-widest opacity-50">
                      {formatDate(issue.reportedAt)}
                    </span>
                  </div>

                  <div className="flex gap-2">
                    {issue.status !== 'resolved' && (
                      <>
                        <button 
                          onClick={() => setAssigningIssue(issue)}
                          className="flex-1 bg-ranch-sidebar/50 hover:bg-ranch-sidebar text-ranch-field text-[9px] font-black uppercase py-3 rounded-xl border border-white/5 transition-all flex items-center justify-center gap-2"
                        >
                          <UserPlus size={14} />
                          Assign
                        </button>
                        <button 
                          onClick={() => setResolvingIssue(issue)}
                          className="flex-1 bg-ranch-field/10 hover:bg-ranch-field text-ranch-field hover:text-ranch-dark text-[10px] font-black uppercase py-3 rounded-xl border border-ranch-field/20 transition-all flex items-center justify-center gap-2"
                        >
                          <CheckCircle size={14} />
                          Resolve
                        </button>
                      </>
                    )}
                    {issue.status === 'resolved' && (
                      <div className="w-full bg-green-900/10 border border-green-500/20 p-3 rounded-xl flex items-center gap-3">
                         <CheckCircle size={14} className="text-green-500" />
                         <span className="text-[9px] font-black text-green-500 uppercase tracking-widest">Marked Resolved</span>
                      </div>
                    )}
                  </div>
                </div>
              </motion.div>
            ))}
          </AnimatePresence>

          {filteredIssues.length === 0 && (
            <div className="col-span-full py-32 flex flex-col items-center text-ranch-sage/30 uppercase text-[10px] font-black tracking-widest italic">
               <ShieldAlert size={48} className="mb-4 opacity-20" />
               No disruptions found in current sector
            </div>
          )}
        </div>
      )}

      {/* Assignment Modal */}
      <AnimatePresence>
        {assigningIssue && (
          <div className="fixed inset-0 z-[60] flex items-center justify-center p-6">
            <motion.div 
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setAssigningIssue(null)}
              className="absolute inset-0 bg-black/80 backdrop-blur-sm"
            />
            <motion.div 
              initial={{ scale: 0.9, opacity: 0, y: 20 }}
              animate={{ scale: 1, opacity: 1, y: 0 }}
              exit={{ scale: 0.9, opacity: 0, y: 20 }}
              className="relative w-full max-w-md bg-ranch-sidebar border border-white/10 rounded-[2rem] p-8 shadow-2xl"
            >
              <h3 className="text-2xl font-serif text-ranch-beige mb-1">Assign Command</h3>
              <p className="text-[10px] text-ranch-sage font-black uppercase tracking-widest mb-8">Deploy personnel to address anomaly</p>
              
              <div className="space-y-2 mb-8 max-h-[300px] overflow-y-auto pr-2 scrollbar-hide">
                {hands.map(hand => (
                  <button 
                    key={hand.id}
                    onClick={() => handleAssign(assigningIssue.id, hand.id)}
                    className="w-full p-4 rounded-2xl bg-black/20 hover:bg-ranch-field hover:text-ranch-dark border border-white/5 text-left transition-all group flex items-center justify-between"
                  >
                    <div>
                      <p className="font-bold text-sm tracking-tight">{hand.displayName}</p>
                      <p className="text-[9px] font-black uppercase tracking-widest opacity-60 group-hover:opacity-100">{hand.ranchId || 'Global'}</p>
                    </div>
                    <ChevronDown size={14} className="-rotate-90" />
                  </button>
                ))}
              </div>
              
              <button 
                onClick={() => setAssigningIssue(null)}
                className="w-full py-4 text-[10px] font-black uppercase tracking-widest text-ranch-sage hover:text-ranch-beige"
              >
                Abort Deployment
              </button>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* Resolution Modal */}
      <AnimatePresence>
        {resolvingIssue && (
          <div className="fixed inset-0 z-[60] flex items-center justify-center p-6">
            <motion.div 
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setResolvingIssue(null)}
              className="absolute inset-0 bg-black/80 backdrop-blur-sm"
            />
            <motion.div 
              initial={{ scale: 0.9, opacity: 0, y: 20 }}
              animate={{ scale: 1, opacity: 1, y: 0 }}
              exit={{ scale: 0.9, opacity: 0, y: 20 }}
              className="relative w-full max-w-md bg-ranch-sidebar border border-white/10 rounded-[2rem] p-8 shadow-2xl"
            >
              <h3 className="text-2xl font-serif text-ranch-beige mb-1">Log Resolution</h3>
              <p className="text-[10px] text-ranch-sage font-black uppercase tracking-widest mb-8">Formal record of anomaly correction</p>
              
              <div className="space-y-6">
                <div className="space-y-4">
                  <label className="text-[10px] font-black text-ranch-field uppercase tracking-widest">Field Notes</label>
                  <textarea 
                    autoFocus
                    placeholder="Describe correction measures..."
                    className="w-full bg-black/20 border border-white/5 rounded-2xl p-4 text-sm text-ranch-beige outline-none focus:border-ranch-field/30 h-32 transition-colors"
                  />
                </div>
                
                <div className="flex gap-4">
                  <button className="flex-1 p-5 rounded-2xl bg-black/20 border border-white/5 text-ranch-sage flex items-center justify-center gap-3">
                    <Camera size={20} />
                    <span className="text-[10px] font-black uppercase">Attach Photo</span>
                  </button>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-4 mt-12">
                <button 
                  onClick={() => setResolvingIssue(null)}
                  className="py-4 text-[10px] font-black uppercase tracking-widest text-ranch-sage hover:text-ranch-beige"
                >
                  Cancel
                </button>
                <button 
                  onClick={() => handleResolve(resolvingIssue.id, 'Demo resolution note')}
                  className="bg-ranch-field text-ranch-dark py-4 rounded-xl text-[10px] font-black uppercase tracking-widest shadow-lg shadow-ranch-field/20"
                >
                  Confirm Close
                </button>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>
    </div>
  );
}
