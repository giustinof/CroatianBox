'use client';

import React from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import { BarChart3, Flame, Zap, Award, AlertCircle, Gauge } from 'lucide-react';
import { db } from '@/lib/db';
import DubroMascot from '@/components/DubroMascot';

export default function StatsPage() {
  const profile = useLiveQuery(() => (db ? db.profile.get('main') : null), []);
  const skills = useLiveQuery(() => (db ? db.skill_metrics.toArray() : []), []) || [];
  const units = useLiveQuery(() => (db ? db.units.toArray() : []), []) || [];
  const vaultCount = useLiveQuery(() => (db ? db.vault.count() : 0), []) || 0;
  const mistakes =
    useLiveQuery(() => (db ? db.mistake_log.orderBy('timestamp').reverse().limit(8).toArray() : []), []) ||
    [];

  const completedUnits = units.filter((u) => u.completed).length;

  return (
    <div className="space-y-4">
      {/* Overview Hero */}
      <div className="card-surface p-4 flex items-center gap-3.5">
        <DubroMascot mood="excited" size={76} />
        <div>
          <span className="text-[10px] font-black uppercase text-[#00A896]">
            Motore Adattivo BCS
          </span>
          <h1 className="text-xl font-black">Statistiche & Competenze</h1>
          <p className="text-xs font-bold text-slate-500">
            Velocità audio automatica attuale:{' '}
            <strong className="text-[#00A896]">{profile?.speechRate || 1.0}x</strong> (Accuratezza
            mobile: {profile?.rollingAccuracy ?? 78}%)
          </p>
        </div>
      </div>

      {/* KPI Grid */}
      <div className="grid grid-cols-2 gap-2.5">
        <div className="card-surface p-3.5">
          <span className="text-xs font-bold text-slate-400 flex items-center gap-1">
            <Flame className="w-3.5 h-3.5 text-[#FF5A36]" /> Serie Attiva
          </span>
          <p className="text-2xl font-black mt-0.5">{profile?.streak || 1} giorni</p>
        </div>

        <div className="card-surface p-3.5">
          <span className="text-xs font-bold text-slate-400 flex items-center gap-1">
            <Zap className="w-3.5 h-3.5 text-[#FFB703]" /> Esperienza Totale
          </span>
          <p className="text-2xl font-black mt-0.5">
            {profile?.xp || 0} XP ({profile?.cefr || 'A1'})
          </p>
        </div>

        <div className="card-surface p-3.5">
          <span className="text-xs font-bold text-slate-400 flex items-center gap-1">
            <Award className="w-3.5 h-3.5 text-[#00A896]" /> Unità Completate
          </span>
          <p className="text-2xl font-black mt-0.5">
            {completedUnits} / {units.length || 18}
          </p>
        </div>

        <div className="card-surface p-3.5">
          <span className="text-xs font-bold text-slate-400 flex items-center gap-1">
            <Gauge className="w-3.5 h-3.5 text-[#8338EC]" /> Parole nel Vault
          </span>
          <p className="text-2xl font-black mt-0.5">{vaultCount}</p>
        </div>
      </div>

      {/* 5 Core Competencies Radar Bars */}
      <div className="card-surface p-4 space-y-3.5">
        <div className="flex items-center gap-2">
          <BarChart3 className="w-5 h-5 text-[#00A896]" />
          <h2 className="font-black text-sm">5 Competenze Core (0–100)</h2>
        </div>

        {skills.map((sk) => {
          const barColor =
            sk.score >= 75
              ? 'bg-[#58CC02]'
              : sk.score >= 55
              ? 'bg-[#00A896]'
              : 'bg-[#FF5A36]';

          return (
            <div key={sk.id} className="space-y-1">
              <div className="flex items-center justify-between text-xs">
                <span className="font-extrabold">{sk.label}</span>
                <span className="font-black">{sk.score}/100</span>
              </div>
              <div className="h-3 rounded-full bg-slate-200 dark:bg-slate-800 overflow-hidden">
                <div
                  className={`h-full ${barColor} rounded-full transition-all`}
                  style={{ width: `${sk.score}%` }}
                />
              </div>
              <div className="flex justify-between text-[10px] font-bold text-slate-400">
                <span>{sk.description}</span>
                <span className="shrink-0 ml-2">Errori: {sk.errorCount || 0}</span>
              </div>
            </div>
          );
        })}
      </div>

      {/* Recent Mistake Log Recycled by AI */}
      <div className="card-surface p-4 space-y-2.5">
        <div className="flex items-center gap-2">
          <AlertCircle className="w-4 h-4 text-[#FF5A36]" />
          <h3 className="font-black text-sm">Frasi da Rinforzare (Iniettate nei Drill AI)</h3>
        </div>
        {mistakes.length === 0 ? (
          <p className="text-xs font-bold text-slate-500">
            Nessun errore critico recente registrato. Continua a parlare nelle lezioni e nei roleplay!
          </p>
        ) : (
          <div className="space-y-1.5">
            {mistakes.map((m) => (
              <div
                key={m.id}
                className="p-2.5 rounded-xl bg-slate-100 dark:bg-slate-800 flex items-center justify-between text-xs"
              >
                <span className="font-extrabold">"{m.phrase}"</span>
                <span className="text-[10px] font-black text-[#FF5A36]">{m.tag}</span>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
