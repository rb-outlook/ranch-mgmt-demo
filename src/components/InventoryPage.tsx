import React, { useState, useEffect } from 'react';
import { collection, query, getDocs, orderBy, limit } from 'firebase/firestore';
import { db } from '../lib/firebase';
import { Station, Inspection } from '../types';
import { Link, useNavigate } from 'react-router-dom';
import { MapPin, QrCode, ChevronRight, Search, Info } from 'lucide-react';
import { motion } from 'motion/react';

export function InventoryPage() {
  const [stations, setStations] = useState<Station[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const navigate = useNavigate();

  useEffect(() => {
    const fetchStations = async () => {
      try {
        const q = query(collection(db, 'stations'), orderBy('name', 'asc'));
        const snapshot = await getDocs(q);
        setStations(snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() } as Station)));
      } catch (error) {
        console.error("Error fetching inventory:", error);
      } finally {
        setLoading(false);
      }
    };
    fetchStations();
  }, []);

  const handleSimulateScan = () => {
    if (stations.length > 0) {
      const randomStation = stations[Math.floor(Math.random() * stations.length)];
      navigate(`/inspect/${randomStation.id}`);
    }
  };

  const filteredStations = stations.filter(s => 
    s.name.toLowerCase().includes(search.toLowerCase()) || 
    s.zone.toLowerCase().includes(search.toLowerCase())
  );

  return (
    <div className="space-y-8 pb-12">
      <header className="flex flex-col md:flex-row md:items-end justify-between gap-4">
        <div>
          <h1 className="text-4xl font-serif text-ranch-beige tracking-tight mb-2">Asset Inventory</h1>
          <p className="text-ranch-sage font-bold uppercase text-[10px] tracking-[0.2em]">Registry of all Infinity Exotic Units</p>
        </div>
        <button 
           onClick={handleSimulateScan}
           className="btn-primary flex items-center gap-3 px-8"
        >
          <QrCode size={20} />
          Quick Scan
        </button>
      </header>

      <div className="relative group">
        <Search className="absolute left-6 top-1/2 -translate-y-1/2 text-ranch-sage group-focus-within:text-ranch-field transition-colors" size={24} />
        <input 
          type="text" 
          placeholder="Filter by zone, unit name, or equipment type..."
          className="input-field pl-16 py-6 text-xl rounded-2xl border-ranch-line focus:ring-4 focus:ring-ranch-field/10"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
        />
      </div>

      <div className="grid gap-4">
        {loading ? (
          <div className="flex flex-col items-center justify-center p-20 gap-4">
            <div className="animate-spin rounded-full h-12 w-12 border-b-4 border-ranch-field"></div>
            <p className="text-[10px] font-black uppercase text-ranch-sage tracking-widest animate-pulse font-sans">Accessing Central Registry...</p>
          </div>
        ) : filteredStations.length === 0 ? (
          <div className="flex flex-col items-center justify-center p-20 text-center card bg-ranch-dark/50 border-dashed border-2">
            <Info size={48} className="text-ranch-field mb-4 opacity-50" />
            <h3 className="text-2xl font-serif text-ranch-beige mb-2">No results found</h3>
            <p className="text-sm text-ranch-sage uppercase font-black tracking-widest leading-relaxed max-w-sm"> 
              Verify search parameters or unit registration.
            </p>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {filteredStations.map((station, idx) => (
              <motion.div
                initial={{ opacity: 0, y: 10 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true }}
                transition={{ delay: idx * 0.01 }}
                key={station.id}
              >
                <Link 
                  to={`/inspect/${station.id}`}
                  className="card flex items-center justify-between group hover:border-ranch-field/40 transition-all active:scale-[0.98] bg-ranch-sidebar/40 p-5 h-full"
                >
                  <div className="flex items-center gap-5">
                    <div className="bg-ranch-dark p-4 rounded-2xl text-ranch-field group-hover:bg-ranch-field group-hover:text-white transition-all shadow-lg ring-1 ring-white/5">
                      <MapPin size={28} />
                    </div>
                    <div>
                      <h3 className="font-serif text-2xl text-ranch-beige leading-tight group-hover:text-ranch-field transition-colors">{station.name}</h3>
                      <p className="text-[10px] text-ranch-sage font-black uppercase tracking-widest mt-1">
                        {station.zone} • <span className="text-ranch-field group-hover:text-ranch-beige">{station.equipmentType}</span>
                      </p>
                    </div>
                  </div>
                  <div className="bg-ranch-line p-2 rounded-xl text-ranch-sage group-hover:text-ranch-field transition-colors">
                    <ChevronRight size={24} />
                  </div>
                </Link>
              </motion.div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
