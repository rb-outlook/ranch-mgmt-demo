import React, { useState, useEffect } from 'react';
import { collection, query, where, onSnapshot, doc, addDoc, updateDoc, orderBy, getDocs, Timestamp } from 'firebase/firestore';
import { db, auth } from '../lib/firebase';
import { FreezeEvent, FreezeCheck, Station, UserProfile } from '../types';
import { motion, AnimatePresence } from 'motion/react';
import { 
  AlertTriangle, 
  Droplets, 
  Camera, 
  CheckCircle, 
  Clock, 
  MapPin, 
  ThermometerSnowflake, 
  Check, 
  Loader2,
  ChevronRight,
  ArrowLeft,
  X
} from 'lucide-react';
import { useAuth } from '../lib/AuthContext';
import { cn, formatDate } from '../lib/utils';
import { useNavigate } from 'react-router-dom';
import { ref, uploadBytes, getDownloadURL } from 'firebase/storage';
import { storage } from '../lib/firebase';

export function FreezeEventPage() {
  const { profile } = useAuth();
  const [activeEvent, setActiveEvent] = useState<FreezeEvent | null>(null);
  const [stations, setStations] = useState<Station[]>([]);
  const [checks, setChecks] = useState<FreezeCheck[]>([]);
  const [loading, setLoading] = useState(true);
  const [selectedStation, setSelectedStation] = useState<Station | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const navigate = useNavigate();

  // Form State
  const [waterFlowing, setWaterFlowing] = useState<boolean | null>(null);
  const [icePresent, setIcePresent] = useState<boolean | null>(null);
  const [actionTaken, setActionTaken] = useState('');
  const [photo, setPhoto] = useState<File | null>(null);
  const [photoPreview, setPhotoPreview] = useState<string | null>(null);

  useEffect(() => {
    const q = query(collection(db, 'freezeEvents'), where('status', '==', 'active'));
    const unsubEvent = onSnapshot(q, (snap) => {
      if (!snap.empty) {
        setActiveEvent({ id: snap.docs[0].id, ...snap.docs[0].data() } as FreezeEvent);
      } else {
        setActiveEvent(null);
      }
      setLoading(false);
    });

    const unsubStations = onSnapshot(
      query(collection(db, 'stations'), where('type', '==', 'Trough')),
      (snap) => {
        setStations(snap.docs.map(doc => ({ id: doc.id, ...doc.data() } as Station)));
      }
    );

    return () => {
      unsubEvent();
      unsubStations();
    };
  }, []);

  useEffect(() => {
    if (activeEvent) {
      const unsubChecks = onSnapshot(
        query(collection(db, 'freezeChecks'), where('eventId', '==', activeEvent.id)),
        (snap) => {
          setChecks(snap.docs.map(doc => ({ id: doc.id, ...doc.data() } as FreezeCheck)));
        }
      );
      return () => unsubChecks();
    }
  }, [activeEvent]);

  const handlePhotoChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      setPhoto(file);
      const reader = new FileReader();
      reader.onloadend = () => setPhotoPreview(reader.result as string);
      reader.readAsDataURL(file);
    }
  };

  const submitCheck = async () => {
    if (!activeEvent || !selectedStation || !profile || waterFlowing === null || icePresent === null || !photo) return;
    
    setSubmitting(true);
    try {
      let photoUrl = '';
      if (photo) {
        const photoRef = ref(storage, `freeze-checks/${activeEvent.id}/${selectedStation.id}_${Date.now()}`);
        await uploadBytes(photoRef, photo);
        photoUrl = await getDownloadURL(photoRef);
      }

      await addDoc(collection(db, 'freezeChecks'), {
        eventId: activeEvent.id,
        stationId: selectedStation.id,
        ranchId: selectedStation.ranchId,
        staffId: profile.id,
        staffName: profile.displayName,
        timestamp: new Date().toISOString(),
        waterFlowing,
        icePresent,
        actionTaken,
        photoUrl
      });

      setSelectedStation(null);
      setWaterFlowing(null);
      setIcePresent(null);
      setActionTaken('');
      setPhoto(null);
      setPhotoPreview(null);
    } catch (err) {
      console.error("Failed to submit freeze check:", err);
      alert("Submission failed. Please check connection.");
    } finally {
      setSubmitting(false);
    }
  };

  const resolveEvent = async () => {
    if (!activeEvent || !profile) return;
    if (!confirm("Are you sure you want to resolve this freeze event? All water assets must be verified.")) return;

    try {
      await updateDoc(doc(db, 'freezeEvents', activeEvent.id), {
        status: 'resolved',
        resolvedAt: new Date().toISOString(),
        resolvedBy: profile.displayName
      });
      navigate('/');
    } catch (err) {
      console.error("Failed to resolve event:", err);
    }
  };

  if (loading) return <div className="p-8 text-center bg-ranch-dark min-h-screen flex flex-col items-center justify-center space-y-4">
    <Loader2 size={32} className="text-ranch-field animate-spin" />
    <span className="text-ranch-field font-black uppercase tracking-[0.2em] text-xs">Accessing Environmental Data...</span>
  </div>;

  if (!activeEvent) {
    return (
      <div className="max-w-2xl mx-auto py-12 px-4 text-center space-y-8">
        <div className="mx-auto w-24 h-24 bg-ranch-sidebar flex items-center justify-center rounded-3xl border border-ranch-line">
           <CheckCircle size={48} className="text-ranch-sage" />
        </div>
        <div className="space-y-4">
          <h1 className="text-4xl font-display font-black text-ranch-beige tracking-tight uppercase">Operational Continuity</h1>
          <p className="text-ranch-sage max-w-md mx-auto leading-relaxed">No active freeze events detected. The system is operating in standard mode. Continue daily inspections as scheduled.</p>
        </div>
        <button onClick={() => navigate('/')} className="btn-secondary px-10 py-4 mx-auto">
          Return to Dashboard
        </button>
      </div>
    );
  }

  const checkedStationIds = new Set(checks.map(c => c.stationId));
  const pendingStations = stations.filter(s => !checkedStationIds.has(s.id));
  const completedStations = stations.filter(s => checkedStationIds.has(s.id));
  const progressPercent = stations.length > 0 ? (completedStations.length / stations.length) * 100 : 0;

  return (
    <div className="space-y-8 pb-32">
      {/* Event Header */}
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-6">
        <div className="space-y-2">
          <div className="flex items-center gap-2 text-red-500 font-black uppercase tracking-widest text-[10px]">
            <AlertTriangle size={14} className="animate-pulse" />
            Active Emergency Protocol
          </div>
          <h1 className="text-4xl md:text-6xl font-display font-black text-ranch-beige tracking-tighter uppercase leading-none">
            {activeEvent.title}
          </h1>
          <p className="text-ranch-sage font-medium">{activeEvent.description}</p>
        </div>
        
        {profile?.role !== 'hand' && (
          <button 
            onClick={resolveEvent}
            className="bg-green-600 hover:bg-green-700 text-white px-8 py-4 rounded-xl font-black uppercase tracking-widest text-xs flex items-center gap-2 shadow-lg shadow-green-900/20 active:scale-95 transition-all"
          >
            <Check size={18} />
            Resolve Event
          </button>
        )}
      </div>

      {/* Progress Bar */}
      <div className="card-light !bg-ranch-sidebar border-none relative overflow-hidden">
        <div className="flex items-center justify-between mb-4">
          <div className="flex items-center gap-3">
             <div className="bg-blue-500/20 p-2 rounded-xl">
               <Droplets size={20} className="text-blue-400" />
             </div>
             <div>
               <p className="text-xs font-black text-ranch-sage uppercase tracking-widest">Hydration Infrastructure Audit</p>
               <h3 className="text-xl font-bold text-ranch-beige">{completedStations.length} of {stations.length} Checked</h3>
             </div>
          </div>
          <div className="text-right">
             <span className="text-2xl font-black text-ranch-field leading-none">{Math.round(progressPercent)}%</span>
             <p className="text-[10px] text-ranch-sage font-bold uppercase tracking-widest">Complete</p>
          </div>
        </div>
        <div className="h-3 bg-white/5 rounded-full overflow-hidden">
           <motion.div 
             initial={{ width: 0 }}
             animate={{ width: `${progressPercent}%` }}
             className="h-full bg-ranch-field shadow-[0_0_20px_rgba(249,71,5,0.5)]"
           />
        </div>
      </div>

      {selectedStation ? (
        <motion.div 
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          className="card-light !bg-[#FDFDFD] max-w-xl mx-auto relative"
        >
          <button 
            onClick={() => setSelectedStation(null)}
            className="absolute top-4 right-4 p-2 text-ranch-dark/20 hover:text-red-500 transition-colors"
          >
            <X size={24} />
          </button>

          <div className="flex items-center gap-4 mb-8">
            <div className="bg-ranch-dark p-3 rounded-2xl text-ranch-field">
              <ThermometerSnowflake size={24} />
            </div>
            <div>
              <p className="text-[10px] font-black text-ranch-field uppercase tracking-widest">Specialized Freeze Check</p>
              <h2 className="text-2xl font-bold text-ranch-dark">{selectedStation.name}</h2>
            </div>
          </div>

          <div className="space-y-8">
            {/* Binary Checks */}
            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-3">
                <label className="text-[10px] font-black uppercase tracking-widest text-ranch-dark/50">Water Flowing?</label>
                <div className="flex gap-2">
                   <button 
                    onClick={() => setWaterFlowing(true)}
                    className={cn(
                      "flex-1 py-3 rounded-xl font-bold text-sm transition-all",
                      waterFlowing === true ? "bg-green-600 text-white shadow-lg" : "bg-gray-100 text-gray-400 hover:bg-gray-200"
                    )}
                   >Yes</button>
                   <button 
                    onClick={() => setWaterFlowing(false)}
                    className={cn(
                      "flex-1 py-3 rounded-xl font-bold text-sm transition-all",
                      waterFlowing === false ? "bg-red-600 text-white shadow-lg" : "bg-gray-100 text-gray-400 hover:bg-gray-200"
                    )}
                   >No</button>
                </div>
              </div>

              <div className="space-y-3">
                <label className="text-[10px] font-black uppercase tracking-widest text-ranch-dark/50">Ice Present?</label>
                <div className="flex gap-2">
                   <button 
                    onClick={() => setIcePresent(true)}
                    className={cn(
                      "flex-1 py-3 rounded-xl font-bold text-sm transition-all",
                      icePresent === true ? "bg-red-600 text-white shadow-lg" : "bg-gray-100 text-gray-400 hover:bg-gray-200"
                    )}
                   >Yes</button>
                   <button 
                    onClick={() => setIcePresent(false)}
                    className={cn(
                      "flex-1 py-3 rounded-xl font-bold text-sm transition-all",
                      icePresent === false ? "bg-green-600 text-white shadow-lg" : "bg-gray-100 text-gray-400 hover:bg-gray-200"
                    )}
                   >No</button>
                </div>
              </div>
            </div>

            {/* Action Taken */}
            <div className="space-y-3">
              <label className="text-[10px] font-black uppercase tracking-widest text-ranch-dark/50">Correction Taken / Notes</label>
              <textarea 
                value={actionTaken}
                onChange={(e) => setActionTaken(e.target.value)}
                placeholder="e.g. Scraped surface ice, ensured valve is unblocked..."
                className="w-full bg-gray-50 border-2 border-gray-100 rounded-2xl p-4 text-ranch-dark focus:border-ranch-field outline-none transition-colors min-h-[100px] font-medium"
              />
            </div>

            {/* Photo Upload */}
            <div className="space-y-3">
              <label className="text-[10px] font-black uppercase tracking-widest text-ranch-dark/50">Verification Photo (Required)</label>
              {photoPreview ? (
                <div className="relative rounded-2xl overflow-hidden aspect-video border-4 border-gray-100">
                  <img src={photoPreview} alt="Preview" className="w-full h-full object-cover" />
                  <button 
                    onClick={() => { setPhoto(null); setPhotoPreview(null); }}
                    className="absolute top-2 right-2 bg-red-600 text-white p-2 rounded-full shadow-lg"
                  >
                    <X size={16} />
                  </button>
                </div>
              ) : (
                <label className="flex flex-col items-center justify-center p-8 border-2 border-dashed border-gray-200 bg-gray-50 rounded-2xl cursor-pointer hover:border-ranch-field transition-colors group">
                  <Camera size={32} className="text-gray-300 group-hover:text-ranch-field mb-2" />
                  <span className="text-[10px] font-black text-gray-400 uppercase tracking-widest group-hover:text-ranch-field">Capture Evidence</span>
                  <input type="file" accept="image/*" capture="environment" onChange={handlePhotoChange} className="hidden" />
                </label>
              )}
            </div>

            <button 
              onClick={submitCheck}
              disabled={submitting || waterFlowing === null || icePresent === null || !photo}
              className="w-full btn-primary disabled:opacity-50 disabled:grayscale py-5 text-lg rounded-2xl shadow-xl shadow-ranch-field/20"
            >
              {submitting ? (
                <>
                  <Loader2 className="animate-spin" />
                  Uploading Logs...
                </>
              ) : (
                <>
                  <CheckCircle />
                  Finalize Verification
                </>
              )}
            </button>
          </div>
        </motion.div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          <AnimatePresence mode="popLayout">
            {pendingStations.map((station) => (
              <motion.button
                layout
                key={station.id}
                initial={{ opacity: 0, scale: 0.9 }}
                animate={{ opacity: 1, scale: 1 }}
                exit={{ opacity: 0, scale: 0.9 }}
                onClick={() => setSelectedStation(station)}
                className="card flex flex-col items-start p-6 hover:border-ranch-field transition-all group active:scale-[0.98]"
              >
                <div className="w-full flex justify-between items-start mb-4">
                   <div className="bg-white/5 p-2.5 rounded-xl text-ranch-sage group-hover:text-ranch-field transition-colors">
                     <ThermometerSnowflake size={20} />
                   </div>
                   <div className="bg-red-500/10 px-2.5 py-1 rounded-full">
                     <span className="text-[10px] font-black text-red-500 uppercase tracking-widest">Pending</span>
                   </div>
                </div>
                <h3 className="text-xl font-bold text-ranch-beige mb-1">{station.name}</h3>
                <div className="flex items-center gap-2 text-ranch-sage text-xs mb-6">
                   <MapPin size={14} />
                   <span>Meridian Side • Sector A</span>
                </div>
                <div className="mt-auto w-full pt-4 border-t border-white/5 flex items-center justify-between text-ranch-field">
                  <span className="text-[10px] font-black uppercase tracking-widest tracking-widest">Execute Check</span>
                  <ChevronRight size={18} />
                </div>
              </motion.button>
            ))}
          </AnimatePresence>

          {completedStations.map((station) => {
            const check = checks.find(c => c.stationId === station.id);
            return (
              <div key={station.id} className="card p-6 opacity-60 border-green-500/30">
                <div className="w-full flex justify-between items-start mb-4">
                   <div className="bg-green-500/20 p-2.5 rounded-xl text-green-500">
                     <CheckCircle size={20} />
                   </div>
                   <div className="bg-green-500/20 px-2.5 py-1 rounded-full">
                     <span className="text-[10px] font-black text-green-500 uppercase tracking-widest">Verified</span>
                   </div>
                </div>
                <h3 className="text-xl font-bold text-ranch-beige mb-1">{station.name}</h3>
                <div className="text-[10px] font-mono text-ranch-sage mb-4">
                  LOGGED BY {check?.staffName.toUpperCase()} @ {check && formatDate(check.timestamp)}
                </div>
                <div className="grid grid-cols-2 gap-2 mt-auto">
                   <div className={cn("px-3 py-2 rounded-lg text-[10px] font-black uppercase text-center", check?.waterFlowing ? "bg-green-500/20 text-green-500" : "bg-red-500/20 text-red-500")}>
                      Flow: {check?.waterFlowing ? 'ON' : 'OFF'}
                   </div>
                   <div className={cn("px-3 py-2 rounded-lg text-[10px] font-black uppercase text-center", check?.icePresent ? "bg-red-500/20 text-red-500" : "bg-green-500/20 text-green-500")}>
                      Ice: {check?.icePresent ? 'YES' : 'NO'}
                   </div>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
