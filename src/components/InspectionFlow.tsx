import React, { useState, useEffect } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { doc, getDoc, collection, addDoc, updateDoc, query, where, getDocs } from 'firebase/firestore';
import { db, auth } from '../lib/firebase';
import { enqueue as enqueuePhoto } from '../lib/offlineOutbox';
import { tryDrain } from '../lib/syncService';
import { Station, Inspection, ChecklistTemplate } from '../types';
import { motion, AnimatePresence } from 'motion/react';
import { Camera, Check, AlertTriangle, ArrowLeft, Loader2, Info } from 'lucide-react';
import { cn } from '../lib/utils';
import { IssueReport } from './IssueReport';

export function InspectionFlow() {
  const { stationId } = useParams();
  const navigate = useNavigate();
  const [station, setStation] = useState<Station | null>(null);
  const [template, setTemplate] = useState<ChecklistTemplate | null>(null);
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [startedAt] = useState(new Date().toISOString());
  
  const [answers, setAnswers] = useState<Record<string, any>>({});
  const [photos, setPhotos] = useState<Record<string, File>>({});
  const [previews, setPreviews] = useState<Record<string, string>>({});
  const [showIssueReport, setShowIssueReport] = useState(false);
  const [coords, setCoords] = useState<{ lat: number, lng: number } | null>(null);

  useEffect(() => {
    if ("geolocation" in navigator) {
      navigator.geolocation.getCurrentPosition((pos) => {
        setCoords({ lat: pos.coords.latitude, lng: pos.coords.longitude });
      });
    }
  }, []);

  useEffect(() => {
    const fetchInspectionData = async () => {
      if (!stationId) return;
      try {
        const stationSnap = await getDoc(doc(db, 'stations', stationId));
        if (stationSnap.exists()) {
          const sData = { id: stationSnap.id, ...stationSnap.data() } as Station;
          setStation(sData);

          // Find template for this station type
          const templatesQ = query(collection(db, 'checklistTemplates'), where('stationType', '==', sData.type));
          const templatesSnap = await getDocs(templatesQ);
          if (!templatesSnap.empty) {
            setTemplate({ id: templatesSnap.docs[0].id, ...templatesSnap.docs[0].data() } as ChecklistTemplate);
          }
        }
      } catch (err) {
        console.error(err);
      } finally {
        setLoading(false);
      }
    };
    fetchInspectionData();
  }, [stationId]);

  const handleValueChange = (itemId: string, value: any) => {
    setAnswers(prev => ({ ...prev, [itemId]: value }));
  };

  const handlePhotoCapture = (itemId: string, file: File) => {
    setPhotos(prev => ({ ...prev, [itemId]: file }));
    setPreviews(prev => ({ ...prev, [itemId]: URL.createObjectURL(file) }));
    setAnswers(prev => ({ ...prev, [itemId]: true })); // Mark as answered
  };

  const validate = () => {
    if (!template) return false;
    return template.items.every(item => {
      if (!item.required) return true;
      if (item.inputType === 'boolean') return typeof answers[item.id] === 'boolean';
      if (item.inputType === 'scale5') return !!answers[item.id];
      if (item.inputType === 'photo') return !!photos[item.id];
      if (item.inputType === 'text') return !!answers[item.id]?.trim();
      return true;
    });
  };

  const handleSubmit = async () => {
    if (!auth.currentUser || !station || !template) return;
    setSubmitting(true);

    try {
      const submittedAt = new Date().toISOString();
      const itemResults: any[] = [];
      const photoEnqueues: { itemIndex: number; file: File }[] = [];

      template.items.forEach((item, idx) => {
        const hasPhoto = item.inputType === 'photo' && photos[item.id];
        if (hasPhoto) {
          photoEnqueues.push({ itemIndex: idx, file: photos[item.id] });
        }
        itemResults.push({
          templateItemId: item.id,
          value: answers[item.id] ?? null,
          photoUrl: '',
          photoPending: !!hasPhoto,
        });
      });

      const inspectionData: Partial<Inspection> = {
        stationId: station.id,
        ranchHandId: auth.currentUser.uid,
        ranchId: station.ranchId,
        zoneId: station.zoneId,
        startedAt,
        submittedAt,
        gpsLat: coords?.lat,
        gpsLng: coords?.lng,
        items: itemResults,
        status: 'complete',
      };

      // Firestore writes queue locally if offline — no await-on-network blocking.
      const inspectionDoc = await addDoc(collection(db, 'inspections'), inspectionData);

      // Best-effort station update; will queue offline too.
      updateDoc(doc(db, 'stations', station.id), {
        lastInspectedAt: submittedAt,
        lastInspectedBy: auth.currentUser.uid,
      }).catch((err) => console.warn('Station last-inspected update failed:', err));

      // Enqueue each checklist photo for background upload; targetField uses the
      // item index so syncService can patch the right array element on completion.
      for (const p of photoEnqueues) {
        await enqueuePhoto({
          blob: p.file,
          filename: p.file.name || `item_${p.itemIndex}.jpg`,
          contentType: p.file.type || 'image/jpeg',
          targetCollection: 'inspections',
          targetDocId: inspectionDoc.id,
          targetField: `items.${p.itemIndex}.photoUrl`,
        });
      }
      if (photoEnqueues.length > 0) {
        tryDrain().catch(() => {});
      }

      navigate('/');
    } catch (err) {
      console.error(err);
      setSubmitting(false);
    }
  };

  if (loading) {
    return (
      <div className="flex flex-col items-center justify-center min-h-[60vh]">
        <Loader2 className="w-12 h-12 text-ranch-field animate-spin mb-4" />
        <p className="text-[10px] font-black uppercase tracking-widest text-ranch-sage animate-pulse">Initializing Flow Protocol...</p>
      </div>
    );
  }

  if (!station || !template) return <div className="text-center p-20 text-ranch-sage uppercase font-black tracking-widest">Protocol Deviation: Station Metadata Missing.</div>;

  return (
    <div className="max-w-2xl mx-auto space-y-8 pb-32 relative">
      <AnimatePresence>
        {showIssueReport && (
          <div className="fixed inset-0 z-[110] bg-black/95 backdrop-blur-xl p-6 overflow-y-auto pt-20">
             <button 
               onClick={() => setShowIssueReport(false)}
               className="absolute top-6 right-6 p-4 bg-white/10 rounded-full hover:bg-white/20 transition-all text-white"
             >
               <ArrowLeft size={24} />
             </button>
             <IssueReport preselectedStationId={station.id} />
          </div>
        )}
      </AnimatePresence>

      <header className="space-y-4">
        <button 
          onClick={() => navigate(-1)}
          className="flex items-center gap-2 text-ranch-sage hover:text-ranch-field transition-colors text-[10px] font-black uppercase tracking-[0.2em]"
        >
          <ArrowLeft size={16} />
          Abort Inspection
        </button>
        
        <div className="flex flex-col md:flex-row md:items-end md:justify-between gap-6">
          <div className="space-y-1">
            <h1 className="text-5xl font-serif text-ranch-beige tracking-tight italic font-light leading-none">
              Inspection
            </h1>
            <p className="text-ranch-field text-xl font-bold">{station.name}</p>
            <div className="flex items-center gap-2 text-[9px] font-black uppercase text-ranch-sage tracking-widest bg-ranch-sidebar/50 w-fit px-3 py-1 rounded-full border border-ranch-line">
              <Info size={10} />
              {station.type} • {station.zoneId}
            </div>
          </div>
          
          <button 
            onClick={() => setShowIssueReport(true)}
            className="flex items-center gap-2 px-6 py-4 bg-red-600/10 border border-red-600/30 text-red-500 rounded-2xl hover:bg-red-600/20 transition-all text-xs font-black uppercase tracking-widest"
          >
            <AlertTriangle size={18} />
            Report Anomaly
          </button>
        </div>
      </header>

      <div className="space-y-6">
        {template.items.map((item, idx) => (
          <motion.div
            initial={{ opacity: 0, x: -20 }}
            animate={{ opacity: 1, x: 0 }}
            transition={{ delay: idx * 0.1 }}
            key={item.id}
            className="card p-8 space-y-6 bg-ranch-sidebar/40 shadow-2xl ring-1 ring-white/5"
          >
            <div className="flex justify-between items-start gap-4">
              <div className="space-y-1">
                 <h3 className="text-xl font-bold text-ranch-beige">{item.label}</h3>
                 {item.required && <span className="text-[9px] font-black uppercase tracking-widest text-ranch-field opacity-60">Required Field</span>}
              </div>
              {answers[item.id] !== undefined || photos[item.id] ? (
                 <div className="bg-green-600/20 p-1.5 rounded-full ring-2 ring-green-600/30">
                    <Check size={16} className="text-green-500" />
                 </div>
              ) : null}
            </div>

            {/* Input Rendering */}
            {item.inputType === 'boolean' && (
              <div className="grid grid-cols-2 gap-4">
                <button 
                  onClick={() => handleValueChange(item.id, true)}
                  className={cn(
                    "py-5 rounded-2xl border-2 font-black uppercase tracking-[0.2em] text-xs transition-all",
                    answers[item.id] === true 
                      ? "bg-green-600/20 border-green-600 text-green-500 shadow-[0_0_20px_rgba(22,163,74,0.2)]" 
                      : "bg-ranch-dark/50 border-ranch-line text-ranch-sage hover:border-ranch-field"
                  )}
                >
                  Confirm / Yes
                </button>
                <button 
                  onClick={() => handleValueChange(item.id, false)}
                  className={cn(
                    "py-5 rounded-2xl border-2 font-black uppercase tracking-[0.2em] text-xs transition-all",
                    answers[item.id] === false 
                      ? "bg-red-600/20 border-red-600 text-red-500 shadow-[0_0_20px_rgba(220,38,38,0.2)]" 
                      : "bg-ranch-dark/50 border-ranch-line text-ranch-sage hover:border-ranch-field"
                  )}
                >
                  Negate / No
                </button>
              </div>
            )}

            {item.inputType === 'scale5' && (
              <div className="flex justify-between gap-2 overflow-x-auto pb-4 scrollbar-none">
                {['Full', '¾', '½', '¼', 'Empty'].map((val) => (
                  <button 
                    key={val}
                    onClick={() => handleValueChange(item.id, val)}
                    className={cn(
                      "flex-1 min-w-[70px] py-6 rounded-2xl border-2 flex flex-col items-center justify-center gap-1 transition-all",
                      answers[item.id] === val 
                        ? "bg-ranch-field/20 border-ranch-field text-ranch-field shadow-[0_0_20px_rgba(249,71,5,0.2)]" 
                        : "bg-ranch-dark border-ranch-line text-ranch-sage hover:border-ranch-field/50"
                    )}
                  >
                    <span className="text-xl font-display font-black">{val}</span>
                  </button>
                ))}
              </div>
            )}

            {item.inputType === 'photo' && (
              <div className="relative aspect-video rounded-3xl border-4 border-dashed border-ranch-line bg-ranch-dark overflow-hidden group hover:border-ranch-field/50 transition-all flex items-center justify-center cursor-pointer shadow-inner">
                 <input 
                   type="file" 
                   accept="image/*" 
                   capture="environment"
                   className="absolute inset-0 opacity-0 z-20 cursor-pointer"
                   onChange={(e) => e.target.files?.[0] && handlePhotoCapture(item.id, e.target.files[0])}
                 />
                 {previews[item.id] ? (
                   <img src={previews[item.id]} className="w-full h-full object-cover z-10" alt="Captured diagnostic" />
                 ) : (
                    <div className="text-center space-y-3 z-0">
                       <div className="bg-ranch-sidebar p-5 rounded-full border border-ranch-line mx-auto w-fit group-hover:scale-110 transition-transform">
                          <Camera size={32} className="text-ranch-sage group-hover:text-ranch-field" />
                       </div>
                       <p className="text-[10px] font-black uppercase tracking-[0.2em] text-ranch-sage">Engage Lens System</p>
                    </div>
                 )}
              </div>
            )}

            {item.inputType === 'text' && (
              <textarea 
                className="input-field min-h-[120px] rounded-2xl resize-none p-5 text-sm"
                placeholder="Synchronize additional field observations..."
                value={answers[item.id] || ''}
                onChange={(e) => handleValueChange(item.id, e.target.value)}
              />
            )}
          </motion.div>
        ))}
      </div>

      <div className="fixed bottom-0 left-0 right-0 p-6 bg-gradient-to-t from-ranch-dark via-ranch-dark/95 to-transparent z-[100] md:relative md:bg-none md:p-0">
        <button 
          onClick={handleSubmit}
          disabled={!validate() || submitting}
          className={cn(
            "w-full btn-primary py-6 text-xl tracking-[0.4em] uppercase shadow-[0_20px_50px_rgba(249,71,5,0.2)] rounded-2xl flex items-center justify-center gap-3",
            (!validate() || submitting) && "opacity-50 grayscale"
          )}
        >
          {submitting ? (
             <>
               <Loader2 className="animate-spin" />
               Encrypting Intelligence
             </>
          ) : (
            <>
              <Check size={28} />
              Finalize Feed
            </>
          )}
        </button>
      </div>
    </div>
  );
}
