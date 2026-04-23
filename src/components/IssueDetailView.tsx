import React, { useState, useEffect } from 'react';
import { useParams, useSearchParams, useNavigate } from 'react-router-dom';
import { doc, getDoc, updateDoc } from 'firebase/firestore';
import { db } from '../lib/firebase';
import { Issue } from '../types';
import { motion } from 'motion/react';
import { AlertCircle, Calendar, MapPin, User, CheckCircle, ArrowLeft, Loader2, Info } from 'lucide-react';
import { cn, formatDate } from '../lib/utils';

export function IssueDetailView() {
  const [searchParams] = useSearchParams();
  const issueId = searchParams.get('id');
  const navigate = useNavigate();
  const [issue, setIssue] = useState<Issue | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!issueId) {
      navigate('/');
      return;
    }

    const fetchIssue = async () => {
      try {
        const docRef = doc(db, 'issues', issueId);
        const docSnap = await getDoc(docRef);
        if (docSnap.exists()) {
          setIssue({ id: docSnap.id, ...docSnap.data() } as Issue);
        } else {
          console.error("No such issue!");
          navigate('/');
        }
      } catch (err) {
        console.error("Error fetching issue:", err);
      } finally {
        setLoading(false);
      }
    };

    fetchIssue();
  }, [issueId, navigate]);

  const handleResolve = async () => {
    if (!issue) return;
    try {
      setLoading(true);
      const docRef = doc(db, 'issues', issue.id);
      await updateDoc(docRef, { status: 'resolved' });
      navigate('/');
    } catch (err) {
      console.error(err);
      setLoading(false);
    }
  };

  if (loading) {
    return (
      <div className="flex flex-col items-center justify-center min-h-[60vh] gap-4">
        <Loader2 className="w-12 h-12 text-ranch-field animate-spin" />
        <p className="text-[10px] font-black uppercase text-ranch-sage tracking-widest animate-pulse">Decrypting Intel Feed...</p>
      </div>
    );
  }

  if (!issue) return null;

  return (
    <div className="max-w-3xl mx-auto space-y-8 pb-12">
      <button 
        onClick={() => navigate(-1)}
        className="flex items-center gap-2 text-ranch-sage hover:text-ranch-field transition-colors text-[10px] font-black uppercase tracking-widest"
      >
        <ArrowLeft size={16} />
        Return to Monitoring
      </button>

      <header className="space-y-4">
        <div className="flex items-center gap-3">
          <span className={cn(
            "px-3 py-1 rounded-full text-[10px] font-black uppercase tracking-widest",
            issue.severity === 'critical' ? 'bg-red-600 text-white' : 'bg-orange-600 text-white'
          )}>
            {issue.severity} Severity
          </span>
          <span className="bg-ranch-sidebar border border-ranch-line px-3 py-1 rounded-full text-[10px] font-black text-ranch-sage uppercase tracking-widest">
            ID: {issue.id.slice(0, 8)}
          </span>
        </div>
        <h1 className="text-5xl font-serif text-ranch-beige tracking-tight capitalize">{issue.category} Operations Incident</h1>
      </header>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
        <div className="md:col-span-2 space-y-6">
          <div className="card bg-ranch-sidebar shadow-2xl p-8 space-y-6">
            <div className="space-y-2">
              <h3 className="text-[10px] font-black text-ranch-field uppercase tracking-[0.2em]">Field Observer Notes</h3>
              <p className="text-xl text-ranch-beige leading-relaxed font-medium">"{issue.notes}"</p>
            </div>

            {issue.photoUrl && (
              <div className="space-y-4 pt-4 border-t border-ranch-line">
                <h3 className="text-[10px] font-black text-ranch-field uppercase tracking-[0.2em]">Visual Evidence</h3>
                <img 
                  src={issue.photoUrl} 
                  alt="Incident evidence" 
                  className="w-full aspect-video object-cover rounded-3xl border-2 border-ranch-line shadow-2xl"
                />
              </div>
            )}
          </div>
        </div>

        <div className="space-y-4">
          <div className="card bg-ranch-sidebar/50 border-ranch-line p-6 space-y-6">
            <h3 className="text-[10px] font-black text-ranch-sage uppercase tracking-[0.2em]">Metadata</h3>
            
            <div className="space-y-4">
              <div className="flex items-center gap-4 text-ranch-beige">
                <Calendar size={18} className="text-ranch-sage" />
                <div>
                  <p className="text-[9px] font-black uppercase opacity-50">Reported At</p>
                  <p className="text-xs font-bold">{formatDate(issue.timestamp)}</p>
                </div>
              </div>

              <div className="flex items-center gap-4 text-ranch-beige">
                <MapPin size={18} className="text-ranch-sage" />
                <div>
                  <p className="text-[9px] font-black uppercase opacity-50">GPS Lock</p>
                  <p className="text-xs font-bold">{issue.coordinates.lat.toFixed(4)}, {issue.coordinates.lng.toFixed(4)}</p>
                </div>
              </div>

              <div className="flex items-center gap-4 text-ranch-beige">
                <User size={18} className="text-ranch-sage" />
                <div>
                  <p className="text-[9px] font-black uppercase opacity-50">Reporter</p>
                  <p className="text-xs font-bold text-ranch-field">Field Hand #1</p>
                </div>
              </div>
            </div>

            <div className="pt-6 border-t border-ranch-line">
              <button 
                onClick={handleResolve}
                className="w-full btn-primary py-5 rounded-2xl flex items-center justify-center gap-3 shadow-[0_10px_20px_rgba(249,71,5,0.2)]"
              >
                <CheckCircle size={20} />
                <span className="font-black uppercase tracking-widest text-xs">Authorize Resolution</span>
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
