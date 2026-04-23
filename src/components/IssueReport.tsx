import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { addDoc, collection, getDocs } from 'firebase/firestore';
import { db, auth } from '../lib/firebase';
import { enqueue as enqueuePhoto } from '../lib/offlineOutbox';
import { tryDrain } from '../lib/syncService';
import { MapPin, AlertTriangle, Camera, Loader2, QrCode, CheckCircle2 } from 'lucide-react';
import { cn } from '../lib/utils';
import { Issue, Station } from '../types';
import { ScanStation } from './ScanStation';

/**
 * Map a station's physical type to the most likely issue category.
 * Used when a ranch hand scans a station's barcode from the Incident Desk — we
 * pre-select the category that matches the equipment they're standing at so
 * the report is one tap faster to file.
 */
function stationTypeToCategory(type?: Station['type']): Issue['category'] {
  switch (type) {
    case 'Trough':
      return 'Water';
    case 'Feeder':
      return 'Feeder';
    case 'Gate':
    case 'Fence':
      return 'Fence';
    default:
      return 'Equipment';
  }
}

type MiniStation = { id: string; name: string; ranchId: string; type?: Station['type']; qrCode?: string };

export function IssueReport({ preselectedStationId }: { preselectedStationId?: string }) {
  const navigate = useNavigate();
  const [loading, setLoading] = useState(false);
  const [coords, setCoords] = useState<{ lat: number, lng: number } | null>(null);

  const [stations, setStations] = useState<MiniStation[]>([]);
  const [scanOpen, setScanOpen] = useState(false);
  const [scanError, setScanError] = useState<string | null>(null);
  const [justScanned, setJustScanned] = useState<string | null>(null);
  const [formData, setFormData] = useState({
    stationId: preselectedStationId || '',
    category: 'Water' as Issue['category'],
    severity: 'Medium' as Issue['severity'],
    description: '',
    photo: null as File | null,
    photoPreview: ''
  });

  useEffect(() => {
    if ("geolocation" in navigator) {
      navigator.geolocation.getCurrentPosition((pos) => {
        setCoords({ lat: pos.coords.latitude, lng: pos.coords.longitude });
      });
    }

    const fetchStations = async () => {
      const snap = await getDocs(collection(db, 'stations'));
      setStations(snap.docs.map(doc => ({
        id: doc.id,
        name: doc.data().name,
        ranchId: doc.data().ranchId,
        type: doc.data().type,
        qrCode: doc.data().qrCode,
      })));
    };
    fetchStations();
  }, []);

  /**
   * Resolve a scanned string against the station list. Accepts: Firestore doc
   * id, the `qrCode` field, or the station `name` (case-insensitive). This is
   * forgiving so the same sticker format used for inspections also works for
   * incident reporting without re-printing tags.
   */
  const resolveScannedStation = (decoded: string): MiniStation | null => {
    const needle = decoded.trim();
    if (!needle) return null;
    const byId = stations.find(s => s.id === needle);
    if (byId) return byId;
    const byQr = stations.find(s => s.qrCode && s.qrCode === needle);
    if (byQr) return byQr;
    const lowered = needle.toLowerCase();
    const byName = stations.find(s => s.name.toLowerCase() === lowered);
    return byName ?? null;
  };

  const handleScanResult = (decoded: string) => {
    const match = resolveScannedStation(decoded);
    if (!match) {
      setScanError(`No station matched "${decoded}". Check the barcode or pick from the list.`);
      setJustScanned(null);
      return;
    }
    setScanError(null);
    setJustScanned(match.name);
    setFormData(prev => ({
      ...prev,
      stationId: match.id,
      category: stationTypeToCategory(match.type),
    }));
    // Auto-clear the success toast so it doesn't linger on the form.
    setTimeout(() => setJustScanned(null), 4000);
  };

  const handlePhotoChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files && e.target.files[0]) {
      const file = e.target.files[0];
      setFormData(prev => ({ 
        ...prev, 
        photo: file,
        photoPreview: URL.createObjectURL(file)
      }));
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!auth.currentUser) return;

    if (formData.severity === 'Critical' && !formData.photo) {
      alert('A photo is required for Critical incidents.');
      return;
    }

    setLoading(true);

    try {
      const selectedStation = stations.find(s => s.id === formData.stationId);

      const issueData: any = {
        stationId: formData.stationId,
        ranchId: selectedStation?.ranchId || 'Meridian',
        ranchHandId: auth.currentUser.uid,
        category: formData.category,
        severity: formData.severity,
        description: formData.description,
        photoUrl: '',
        photoPending: !!formData.photo,
        gpsLat: coords?.lat || 0,
        gpsLng: coords?.lng || 0,
        status: 'open',
        reportedAt: new Date().toISOString(),
      };

      // addDoc works offline — Firestore queues the write locally and syncs later.
      const issueDocPromise = addDoc(collection(db, 'issues'), issueData);

      let criticalAlertPromise: Promise<any> | null = null;
      if (formData.severity === 'Critical') {
        criticalAlertPromise = addDoc(collection(db, 'alerts'), {
          type: 'critical-issue',
          stationId: formData.stationId,
          ranchId: selectedStation?.ranchId || 'Meridian',
          timestamp: new Date().toISOString(),
          message: `CRITICAL ALERT: ${formData.category} failure at ${selectedStation?.name || 'Unknown Unit'}`,
          severity: 'high',
          read: false,
        });
      }

      const issueDoc = await issueDocPromise;
      if (criticalAlertPromise) await criticalAlertPromise;

      // Enqueue the photo for background upload. This works offline — the blob
      // is stored in IndexedDB and syncService uploads it when connectivity returns.
      if (formData.photo) {
        await enqueuePhoto({
          blob: formData.photo,
          filename: formData.photo.name || 'issue.jpg',
          contentType: formData.photo.type || 'image/jpeg',
          targetCollection: 'issues',
          targetDocId: issueDoc.id,
          targetField: 'photoUrl',
        });
        // Fire-and-forget drain attempt in case we're online right now.
        tryDrain().catch(() => {});
      }

      navigate('/');
    } catch (err) {
      console.error(err);
      navigate('/');
    }
  };

  return (
    <div className="max-w-2xl mx-auto space-y-8">
      <div className="space-y-2">
        <h1 className="text-4xl font-serif text-ranch-beige font-black tracking-tighter">Report Issue</h1>
        <div className="flex items-center gap-3">
          <div className="bg-ranch-line px-3 py-1.5 rounded-lg border border-[#3E5646] flex items-center gap-2">
            <MapPin size={14} className="text-ranch-wood" />
            <span className="text-[10px] font-mono text-ranch-sage uppercase tracking-wider">
              {coords ? `${coords.lat.toFixed(4)}, ${coords.lng.toFixed(4)}` : 'SATELLITE LOCKING...'}
            </span>
          </div>
          <div className="bg-red-950/30 text-red-400 px-3 py-1.5 rounded-lg border border-red-900/40 text-[10px] font-black uppercase tracking-widest">
            Priority Incident
          </div>
        </div>
      </div>

      <button
        type="button"
        onClick={() => { setScanError(null); setScanOpen(true); }}
        className="w-full bg-ranch-field/10 hover:bg-ranch-field/15 border-2 border-dashed border-ranch-field/50 rounded-2xl p-5 flex items-center gap-4 transition-all group"
      >
        <div className="bg-ranch-field/20 p-3 rounded-xl border border-ranch-field/40">
          <QrCode className="text-ranch-field group-hover:scale-110 transition-transform" size={24} />
        </div>
        <div className="flex-1 text-left">
          <p className="text-[10px] font-black uppercase tracking-[0.2em] text-ranch-field">Fast Path</p>
          <p className="text-base font-bold text-ranch-beige">Scan Station Barcode</p>
          <p className="text-xs text-ranch-sage mt-0.5">
            Pre-fills the station and issue category from the asset tag.
          </p>
        </div>
      </button>

      {justScanned && (
        <div className="flex items-center gap-3 bg-green-950/30 border border-green-900/40 rounded-xl px-4 py-3">
          <CheckCircle2 className="text-green-400 shrink-0" size={18} />
          <p className="text-xs text-green-200">
            Locked onto <span className="font-black">{justScanned}</span> — category auto-selected.
          </p>
        </div>
      )}

      {scanError && (
        <div className="flex items-center gap-3 bg-red-950/30 border border-red-900/40 rounded-xl px-4 py-3">
          <AlertTriangle className="text-red-400 shrink-0" size={18} />
          <p className="text-xs text-red-200">{scanError}</p>
        </div>
      )}

      {scanOpen && (
        <ScanStation
          title="Scan for Incident Report"
          subtitle="Align the station's barcode inside the frame"
          onClose={() => setScanOpen(false)}
          onScanResult={handleScanResult}
        />
      )}

      <form onSubmit={handleSubmit} className="card space-y-8 shadow-2xl">
        <div className="space-y-4">
          <label className="text-[10px] font-black uppercase tracking-[0.2em] text-ranch-sage">Affected Asset / Station</label>
          <select 
            required
            className="input-field py-4 rounded-xl shadow-inner cursor-pointer"
            value={formData.stationId}
            onChange={(e) => setFormData(p => ({ ...p, stationId: e.target.value }))}
          >
            <option value="">Select Station...</option>
            {stations.map(s => (
              <option key={s.id} value={s.id}>{s.name} ({s.ranchId})</option>
            ))}
          </select>
        </div>

        <div className="grid grid-cols-2 gap-6">
          <div className="space-y-4">
            <label className="text-[10px] font-black uppercase tracking-[0.2em] text-ranch-sage">Issue Category</label>
            <select 
              className="input-field py-4 rounded-xl shadow-inner cursor-pointer"
              value={formData.category}
              onChange={(e) => setFormData(p => ({ ...p, category: e.target.value as any }))}
            >
              <option value="Water">Water Systems</option>
              <option value="Feeder">Feeder Units</option>
              <option value="Fence">Fence/Gate Integrity</option>
              <option value="Equipment">Heavy Equipment</option>
              <option value="Animal">Animal Health/Safety</option>
              <option value="Safety">Personnel Safety</option>
            </select>
          </div>

          <div className="space-y-4">
            <label className="text-[10px] font-black uppercase tracking-[0.2em] text-ranch-sage">Urgency Level</label>
            <select 
              className={cn(
                "input-field py-4 rounded-xl shadow-inner font-black uppercase transition-all",
                formData.severity === 'Critical' ? 'text-red-500 border-red-500/50' : 'text-ranch-beige'
              )}
              value={formData.severity}
              onChange={(e) => setFormData(p => ({ ...p, severity: e.target.value as any }))}
            >
              <option value="Low">Standard View</option>
              <option value="Medium">Medium Priority</option>
              <option value="High">High Urgency</option>
              <option value="Critical">Operational Critical</option>
            </select>
          </div>
        </div>

        <div className="space-y-4">
            <label className="text-[10px] font-black uppercase tracking-[0.2em] text-ranch-sage">Incident Narrative</label>
            <textarea 
              className="input-field min-h-[150px] rounded-2xl resize-none p-6 text-lg"
              placeholder="Provide a detailed narrative of the breach, failure, or observation..."
              required
              value={formData.description}
              onChange={(e) => setFormData(p => ({ ...p, description: e.target.value }))}
            />
        </div>

        <div className="space-y-4">
          <label className="text-[10px] font-black uppercase tracking-[0.2em] text-ranch-sage text-center block">Incident Evidence (Media)</label>
          <div className="relative aspect-video max-w-sm mx-auto rounded-[2.5rem] border-4 border-dashed border-ranch-line bg-ranch-dark overflow-hidden flex items-center justify-center hover:border-ranch-sage transition-colors cursor-pointer shadow-inner">
             <input 
              type="file" 
              accept="image/*" 
              className="absolute inset-0 opacity-0 z-10 cursor-pointer"
              onChange={handlePhotoChange}
            />
            {formData.photoPreview ? (
              <img src={formData.photoPreview} className="w-full h-full object-cover" alt="Preview" />
            ) : (
              <div className="text-center">
                 <div className="bg-ranch-sidebar p-5 rounded-full border border-ranch-line mb-3 mx-auto w-fit">
                    <Camera size={32} className="text-ranch-wood" />
                 </div>
                 <p className="text-[10px] font-black uppercase tracking-[0.2em] text-ranch-sage">Attach Visuals</p>
              </div>
            )}
          </div>
        </div>

        <button 
          type="submit" 
          disabled={loading}
          className="btn-primary w-full py-6 text-xl tracking-widest uppercase shadow-[0_10px_30px_rgba(0,0,0,0.3)] rounded-2xl"
        >
          {loading ? (
            <div className="flex items-center gap-2">
              <Loader2 className="animate-spin" />
              COMMITTING TO CLOUD...
            </div>
          ) : (
            <>
              <AlertTriangle size={24} className="text-red-500" />
              SYNCHRONIZE INCIDENT
            </>
          )}
        </button>
      </form>
    </div>
  );
}
