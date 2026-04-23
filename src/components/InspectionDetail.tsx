import React, { useState, useEffect } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { doc, getDoc } from 'firebase/firestore';
import { db } from '../lib/firebase';
import { Inspection, Station } from '../types';
import { ChevronLeft, Calendar, User, MapPin, ClipboardList, CheckCircle, AlertCircle, Image as ImageIcon } from 'lucide-react';
import { formatDate, cn } from '../lib/utils';

export function InspectionDetail() {
  const { id } = useParams();
  const navigate = useNavigate();
  const [inspection, setInspection] = useState<Inspection | null>(null);
  const [station, setStation] = useState<Station | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const fetchDetails = async () => {
      if (!id) return;
      try {
        const inspectDoc = await getDoc(doc(db, 'inspections', id));
        if (inspectDoc.exists()) {
          const inspectData = { id: inspectDoc.id, ...inspectDoc.data() } as Inspection;
          setInspection(inspectData);
          
          const stationDoc = await getDoc(doc(db, 'stations', inspectData.stationId));
          if (stationDoc.exists()) {
            setStation({ id: stationDoc.id, ...stationDoc.data() } as Station);
          }
        }
      } catch (error) {
        console.error("Error fetching inspection details:", error);
      } finally {
        setLoading(false);
      }
    };
    fetchDetails();
  }, [id]);

  if (loading) {
    return (
      <div className="flex flex-col items-center justify-center min-h-[60vh] gap-4">
        <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-ranch-field"></div>
        <p className="text-ranch-sage uppercase text-[10px] font-black tracking-widest">Retrieving Record...</p>
      </div>
    );
  }

  if (!inspection) {
    return (
      <div className="text-center p-12">
        <AlertCircle size={48} className="mx-auto text-red-500 mb-4 opacity-50" />
        <h2 className="text-2xl font-serif text-ranch-beige mb-4">Inspection record not found</h2>
        <button onClick={() => navigate(-1)} className="btn-secondary px-6">Back to Dashboard</button>
      </div>
    );
  }

  return (
    <div className="max-w-2xl mx-auto space-y-8 pb-12">
      <header className="flex items-center justify-between">
        <button 
          onClick={() => navigate(-1)}
          className="flex items-center gap-2 text-ranch-sage hover:text-ranch-field transition-colors uppercase text-[10px] font-black tracking-widest"
        >
          <ChevronLeft size={16} />
          Back
        </button>
        <span className="text-ranch-sage uppercase text-[10px] font-black tracking-widest opacity-50">
          ID: {inspection.id.slice(0, 8)}
        </span>
      </header>

      <div className="card space-y-6 bg-ranch-sidebar/60 border-ranch-line">
        <div className="flex items-start justify-between border-b border-ranch-line pb-6">
          <div className="space-y-1">
            <h1 className="text-3xl font-serif text-ranch-beige">{station?.name || 'Unknown Station'}</h1>
            <p className="text-ranch-sage font-bold flex items-center gap-2">
              <MapPin size={14} className="text-ranch-field" />
              {station?.zone} Zone • {station?.equipmentType}
            </p>
          </div>
          <div className={`px-4 py-2 rounded-xl flex items-center gap-2 font-black uppercase text-xs ${
            inspection.status === 'ok' ? 'bg-green-500/10 text-green-500' : 'bg-red-500/10 text-red-500'
          }`}>
            {inspection.status === 'ok' ? <CheckCircle size={14} /> : <AlertCircle size={14} />}
            {inspection.status === 'ok' ? 'System Clear' : 'Attention Required'}
          </div>
        </div>

        <div className="grid grid-cols-2 gap-6 py-2">
          <div className="space-y-1">
            <p className="text-[10px] font-black uppercase tracking-widest text-ranch-sage">Inspection Date</p>
            <div className="flex items-center gap-2 text-ranch-beige font-bold">
              <Calendar size={16} className="text-ranch-field" />
              {inspection.submittedAt ? formatDate(inspection.submittedAt) : 'Pending Sync'}
            </div>
          </div>
          <div className="space-y-1 text-right">
            <p className="text-[10px] font-black uppercase tracking-widest text-ranch-sage">Technician</p>
            <div className="flex items-center justify-end gap-2 text-ranch-beige font-bold">
              <User size={16} className="text-ranch-field" />
              {inspection.ranchHandId?.slice(0, 8) || 'System'}
            </div>
          </div>
        </div>

        <div className="space-y-4 pt-6 border-t border-ranch-line">
          <p className="text-[10px] font-black uppercase tracking-widest text-ranch-field mb-4">Checklist Results</p>
          <div className="space-y-4">
            {inspection.items.map((item: any, i: number) => (
              <div key={i} className="p-4 bg-ranch-dark/30 rounded-xl border border-ranch-line space-y-3">
                <div className="flex justify-between items-start">
                   <p className="text-sm font-bold text-ranch-beige">{item.templateItemId}</p>
                   {typeof item.value === 'boolean' && (
                     <span className={cn(
                       "text-[10px] font-black uppercase tracking-widest px-2 py-0.5 rounded",
                       item.value ? "bg-green-600/20 text-green-500" : "bg-red-600/20 text-red-500"
                     )}>
                       {item.value ? 'YES' : 'NO'}
                     </span>
                   )}
                   {typeof item.value === 'string' && item.value !== '' && (
                     <span className="text-[10px] font-black uppercase tracking-widest px-2 py-0.5 rounded bg-ranch-field/20 text-ranch-field">
                       {item.value}
                     </span>
                   )}
                </div>
                {item.photoUrl && (
                  <div className="aspect-video rounded-lg overflow-hidden border border-ranch-line">
                    <img src={item.photoUrl} className="w-full h-full object-cover" alt="Diagnostic View" />
                  </div>
                )}
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
