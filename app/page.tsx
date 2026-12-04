'use client';

import React, { useState, useEffect, useRef, Suspense } from 'react';
import { useSearchParams } from 'next/navigation';
import Image from 'next/image';
import { Trophy, Users, Calendar, Settings, ChevronRight, TrendingUp, TrendingDown, Minus, RefreshCw, Bot, Zap, Shield, Shuffle, Infinity, Wrench, PieChart, ArrowRightLeft, Navigation, Swords } from 'lucide-react';

import {
  GIRONE_A_TEAMS,
  GIRONE_B_TEAMS,
  GIRONE_A_CALENDAR,
  GIRONE_B_CALENDAR,
  CUP_TIMELINE,
  PLAYOFF_BRACKET,
  PlayoffMatchConfig,
  calculateCupMatchResult,
  calculateGroupStandings
} from '../lib/coppa';

import CoppaPage from './coppa/page';

import { getCustomTeamInfo } from '@/lib/teams';
// ---------------------------------------

// Helper per ottenere il codice nazione per le bandiere
const getCountryCode = (country: string): string => {
  const map: Record<string, string> = {
    'Bahrain': 'bh',
    'Saudi Arabia': 'sa',
    'Australia': 'au',
    'Japan': 'jp',
    'China': 'cn',
    'USA': 'us',
    'United States': 'us',
    'Miami': 'us',
    'Italy': 'it',
    'Monaco': 'mc',
    'Canada': 'ca',
    'Spain': 'es',
    'Austria': 'at',
    'UK': 'gb',
    'Great Britain': 'gb',
    'Hungary': 'hu',
    'Belgium': 'be',
    'Netherlands': 'nl',
    'Singapore': 'sg',
    'Azerbaijan': 'az',
    'Qatar': 'qa',
    'Mexico': 'mx',
    'Brazil': 'br',
    'UAE': 'ae',
    'Abu Dhabi': 'ae'
  };
  return map[country] || 'un';
};

const BOOSTER_TYPES = [
  { id: 'final_fix', name: 'Final Fix', icon: Zap, color: 'text-yellow-300', bg: 'bg-yellow-900/50', border: 'border-yellow-500/50' },
  { id: 'no_negative', name: 'No Negative', icon: Shield, color: 'text-blue-300', bg: 'bg-blue-900/50', border: 'border-blue-500/50' },
  { id: 'wildcard', name: 'Wildcard', icon: Infinity, color: 'text-purple-300', bg: 'bg-purple-900/50', border: 'border-purple-500/50' },
  { id: 'pit_stop', name: 'Pit Stop', icon: Wrench, color: 'text-slate-300', bg: 'bg-slate-700/50', border: 'border-slate-500/50' },
  { id: 'driver_swap', name: 'Driver Swap', icon: ArrowRightLeft, color: 'text-orange-300', bg: 'bg-orange-900/50', border: 'border-orange-500/50' },
  { id: 'extra_driver', name: 'Extra Driver', icon: PieChart, color: 'text-green-300', bg: 'bg-green-900/50', border: 'border-green-500/50' },
];

const DEFAULT_LEADERBOARD = [
  { username: 'domenico ghionda', name: 'Habibi motorsport F1 team', totalScore: 10224, rank: 1 },
  { username: 'gianluca tunzi', name: 'Tunzi Hyperflux Racing', totalScore: 9554, rank: 2 },
  { username: 'Piergiorgio Tunzi', name: 'Alette', totalScore: 9510, rank: 3 },
  { username: 'Francesco Tullo', name: 'MERDECESS AMG FORMULA 1 TEAM', totalScore: 9134, rank: 4 },
  { username: 'federico russo', name: 'AvvocatoSenior F1 team', totalScore: 8946, rank: 5 },
  { username: 'raul sisto', name: 'Legione del centauro', totalScore: 8806, rank: 6 },
  { username: 'Davide Milella', name: 'Cavallino Arrapante', totalScore: 8543, rank: 7 },
  { username: 'Vittorio Sisto', name: 'Beavers', totalScore: 8374, rank: 8 },
  { username: 'Valerio Maniscalco', name: 'Speed and Power', totalScore: 8288, rank: 9 },
  { username: 'Christian Busco', name: 'Dinoco F1 team', totalScore: 7965, rank: 10 },
  { username: 'elena russo', name: 'Nenacrochet', totalScore: 7780, rank: 11 },
  { username: 'Luca Siciliani', name: 'Scuderia Sbinnati', totalScore: 7332, rank: 12 },
  { username: 'Eryk Karwasinskí', name: 'G. Mazzoni Gufo Racing', totalScore: 6348, rank: 13 }
];

function DashboardContent() {
  const searchParams = useSearchParams();
  const [activeTab, setActiveTab] = useState<'generale' | 'coppa' | 'calendario'>('coppa');

  // API States
  const [syncStatus, setSyncStatus] = useState<'idle' | 'loading' | 'success' | 'error'>('idle');
  const [syncResult, setSyncResult] = useState<any>({ leagueName: 'PISTON LEAGUE' });
  const [realStandings, setRealStandings] = useState<any[]>(DEFAULT_LEADERBOARD);

  // Calendar States
  const [calendarData, setCalendarData] = useState<any[]>([]);
  const [calendarStatus, setCalendarStatus] = useState<'idle' | 'loading' | 'success' | 'error'>('idle');

  // Coppa States
  const [coppaGroup, setCoppaGroup] = useState<'A' | 'B'>('A');
  const [coppaPhase, setCoppaPhase] = useState<'gironi' | 'finale'>('finale');
  const [coppaMatchdayA, setCoppaMatchdayA] = useState<number>(1);
  const [coppaMatchdayB, setCoppaMatchdayB] = useState<number>(1);
  const bracketScrollRef = useRef<HTMLDivElement | null>(null);
  const [bracketHasOverflow, setBracketHasOverflow] = useState<boolean>(false);

  const syncBracketScrollThumb = (el: HTMLDivElement) => {
    const thumb = document.getElementById('finale-scroll-thumb');
    const hasOverflow = el.scrollWidth > el.clientWidth + 2;
    setBracketHasOverflow(hasOverflow);
    if (thumb && hasOverflow) {
      const maxScroll = el.scrollWidth - el.clientWidth;
      const scrollRatio = maxScroll > 0 ? el.scrollLeft / maxScroll : 0;
      const thumbWidthPercent = (el.clientWidth / el.scrollWidth) * 100;
      const maxMargin = 100 - thumbWidthPercent;
      thumb.style.width = `${thumbWidthPercent}%`;
      thumb.style.marginLeft = `${scrollRatio * maxMargin}%`;
    }
  };

  const scrollBracketTo = (target: 'left' | 'center' | 'right') => {
    const el = bracketScrollRef.current;
    if (!el) return;
    const maxScroll = Math.max(0, el.scrollWidth - el.clientWidth);
    const left = target === 'left' ? 0 : target === 'right' ? maxScroll : maxScroll / 2;
    el.scrollTo({ left, behavior: 'smooth' });
  };

  useEffect(() => {
    if (activeTab !== 'coppa' || coppaPhase !== 'finale') return;
    const el = bracketScrollRef.current;
    if (!el) return;

    const updateAndCenter = (center: boolean) => {
      const maxScroll = el.scrollWidth - el.clientWidth;
      if (center && maxScroll > 2) {
        el.scrollLeft = maxScroll / 2;
      }
      syncBracketScrollThumb(el);
    };

    const rafId = requestAnimationFrame(() => updateAndCenter(true));
    const onResize = () => updateAndCenter(false);
    window.addEventListener('resize', onResize);
    return () => {
      cancelAnimationFrame(rafId);
      window.removeEventListener('resize', onResize);
    };
  }, [activeTab, coppaPhase]);

  // Settings State
  // const [isSettingsOpen, setIsSettingsOpen] = useState(false); // Disattivato

  useEffect(() => {
    const tabParam = searchParams.get('tab');
    if (tabParam === 'generale' || tabParam === 'coppa' || tabParam === 'calendario') {
      setActiveTab(tabParam);
    }
  }, [searchParams]);

  const handleSync = async (forceRefresh: boolean = false) => {
    setSyncStatus('loading');
    setSyncResult(null);

    // Se forziamo il refresh, puliamo la cache e resettiamo la vista
    if (forceRefresh) {
      localStorage.removeItem('f1_fantasy_standings');
      setRealStandings([]);
    }

    // Carica i dati dalla cache se disponibili all'inizio per evitare flash di vuoto
    if (!forceRefresh) {
      try {
        const cached = localStorage.getItem('f1_fantasy_standings');
        if (cached) {
          const parsed = JSON.parse(cached);
          if (parsed.aggregated) {
            setRealStandings(parsed.aggregated);
            // Se abbiamo dati in cache, li mostriamo subito come "success" temporaneo
            // ma continuiamo il caricamento in background
            setSyncResult({
              leagueName: parsed.leagueName,
              isCached: true,
              lastUpdated: parsed.lastUpdated
            });
          }
        }
      } catch (e) {
        console.error("Errore lettura cache classifica", e);
      }
    }

    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), 15000);

    try {
      const res = await fetch('/api/f1-fantasy', {
        method: 'GET',
        headers: { 'Content-Type': 'application/json' },
        signal: controller.signal
      });

      clearTimeout(timeoutId);
      const data = await res.json();

      if (!res.ok) {
        throw new Error(data.error || 'Errore durante la sincronizzazione');
      }

      setSyncStatus('success');
      setSyncResult(data);
      if (data.aggregated && data.aggregated.length > 0) {
        setRealStandings([...data.aggregated]);
        // Salva in cache con timestamp
        localStorage.setItem('f1_fantasy_standings', JSON.stringify({
          aggregated: data.aggregated,
          leagueName: data.leagueName,
          lastUpdated: new Date().toISOString()
        }));
      }
    } catch (err: any) {
      clearTimeout(timeoutId);

      const cached = localStorage.getItem('f1_fantasy_standings');
      if (cached) {
        try {
          const parsed = JSON.parse(cached);
          setRealStandings(parsed.aggregated);
          setSyncStatus('success');
          setSyncResult({
            note: "Impossibile aggiornare i dati. Mostro gli ultimi dati salvati.",
            error: err.message,
            aggregated: parsed.aggregated,
            leagueName: parsed.leagueName,
            lastUpdated: parsed.lastUpdated,
            isOffline: true
          });
          return;
        } catch (e) { }
      }

      setSyncStatus('error');
      setSyncResult({ error: err.message });
    }
  };

  // Carica i dati all'avvio
  useEffect(() => {
    handleSync();
  }, []);

  const fetchCalendar = async () => {
    setCalendarStatus('loading');

    let hasCachedData = false;
    // Carica i dati dalla cache se disponibili
    try {
      const cachedCalendar = localStorage.getItem('f1_calendar_cache');
      if (cachedCalendar) {
        setCalendarData(JSON.parse(cachedCalendar));
        hasCachedData = true;
      }
    } catch (e) {
      console.error("Errore lettura cache calendario", e);
    }

    try {
      const res = await fetch('https://api.jolpi.ca/ergast/f1/current.json');
      if (!res.ok) throw new Error('Errore nel recupero del calendario');
      const data = await res.json();
      setCalendarData(data.MRData.RaceTable.Races);
      localStorage.setItem('f1_calendar_cache', JSON.stringify(data.MRData.RaceTable.Races));
      setCalendarStatus('success');
    } catch (err) {
      console.error(err);
      if (hasCachedData) {
        setCalendarStatus('success'); // Se abbiamo i dati in cache, mostriamoli comunque
      } else {
        setCalendarStatus('error');
      }
    }
  };

  useEffect(() => {
    if (activeTab === 'calendario' && calendarData.length === 0) {
      fetchCalendar();
    }
  }, [activeTab, calendarData.length]);

  return (
    <div className="min-h-screen bg-[#0B132B] bg-[radial-gradient(ellipse_at_top,_var(--tw-gradient-stops))] from-[#1C2541] via-[#0B132B] to-[#050A1F] text-slate-100 font-sans selection:bg-[#F5A623] selection:text-[#0B132B] relative">
      {/* Background ambient lights */}
      <div className="fixed top-0 left-1/4 w-96 h-96 bg-[#F5A623]/10 rounded-full blur-[100px] pointer-events-none"></div>
      <div className="fixed bottom-0 right-1/4 w-[30rem] h-[30rem] bg-[#F5A623]/5 rounded-full blur-[120px] pointer-events-none"></div>

      {/* Header (Desktop) */}
      <header className="bg-[#050A1F]/80 backdrop-blur-md border-b-2 border-[#F5A623] shadow-[0_4px_20px_rgba(245,166,35,0.15)] relative z-10 hidden md:block">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex justify-between items-center h-20">
            <nav className="flex space-x-8">
              <button
                onClick={() => setActiveTab('generale')}
                className={`font-bold tracking-wide flex items-center space-x-2 pb-2 transition-all ${activeTab === 'generale' ? 'text-[#F5A623] border-b-2 border-[#F5A623]' : 'text-slate-400 hover:text-slate-200'}`}
              >
                <Users className="h-5 w-5" />
                <span>CLASSIFICA GENERALE</span>
              </button>
              <button
                onClick={() => setActiveTab('coppa')}
                className={`font-bold tracking-wide flex items-center space-x-2 pb-2 transition-all ${activeTab === 'coppa' ? 'text-[#F5A623] border-b-2 border-[#F5A623]' : 'text-slate-400 hover:text-slate-200'}`}
              >
                <Trophy className="h-5 w-5" />
                <span>COPPA</span>
              </button>
              <button
                onClick={() => setActiveTab('calendario')}
                className={`font-bold tracking-wide flex items-center space-x-2 pb-2 transition-all ${activeTab === 'calendario' ? 'text-[#F5A623] border-b-2 border-[#F5A623]' : 'text-slate-400 hover:text-slate-200'}`}
              >
                <Calendar className="h-5 w-5" />
                <span>CALENDARIO</span>
              </button>
            </nav>
          </div>
        </div>
      </header>

      {/* Header (Mobile) */}
      <header className="md:hidden bg-[#050A1F]/80 backdrop-blur-md border-b border-[#F5A623]/50 relative z-10">
        <div className="px-4 py-3 flex justify-between items-center">
          <h1 className="text-xl font-black text-[#F5A623] tracking-widest uppercase truncate max-w-[80%]">
            {syncResult?.leagueName || 'PISTON LEAGUE'}
          </h1>
        </div>
      </header>

      <main className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6 md:py-12 pb-24 md:pb-12 relative z-10">
        <div className={activeTab === 'coppa' ? 'block' : 'hidden'}>
          {/* Header Banner Coppa */}
          <div className="mb-6 flex flex-col md:flex-row items-center justify-between gap-6 bg-[#0B132B] border border-slate-700/60 rounded-xl p-6 shadow-2xl">
            <div className="flex items-center space-x-5">
              <div className="w-16 h-16 rounded-full border-2 border-[#F5A623] bg-[#101935] flex items-center justify-center p-1 shadow-[0_0_20px_rgba(245,166,35,0.4)]">
                <img
                  src="/api/drive-images?type=league&name=cricchetto_cup&v=1"
                  alt="Cricchetto Cup Emblem"
                  className="w-full h-full object-contain rounded-full"
                  onError={(e: any) => { e.target.style.display = 'none'; }}
                />
              </div>
              <div>
                <h2 className="text-2xl sm:text-3xl font-black text-[#F5A623] tracking-widest uppercase drop-shadow-md">
                  CRICCHETTO CUP
                </h2>
                <p className="text-xs sm:text-sm text-slate-400 font-medium mt-1">
                  Torneo Ufficiale Fanta F1 • Edizione 2026
                </p>
              </div>
            </div>
            <div className="flex flex-wrap items-center justify-center gap-2.5">
              <span className="inline-flex items-center gap-2 text-xs font-mono font-bold text-[#F5A623] bg-[#F5A623]/10 border border-[#F5A623]/35 px-3.5 py-1.5 rounded-full uppercase shadow-[0_0_15px_rgba(245,166,35,0.15)]">
                <img
                  src="https://flagcdn.com/w40/ae.png"
                  alt="Abu Dhabi"
                  className="w-4 h-3 object-cover rounded-[2px]"
                />
                <span>GRAN FINALE • {PLAYOFF_BRACKET.final.andataGp} (R{PLAYOFF_BRACKET.final.calendarRound ?? 23} • {PLAYOFF_BRACKET.final.andataDate})</span>
              </span>
            </div>
          </div>

          {/* Timeline Gare */}
          <div className="mb-8 bg-[#0C142B] border border-slate-700/60 rounded-xl p-4 sm:p-6 max-w-6xl mx-auto relative overflow-hidden shadow-2xl">
            <div className="flex items-center justify-between mb-6">
              <span className="text-xs font-black text-[#F5A623] uppercase tracking-widest flex items-center gap-2">
                <span className="w-2 h-2 rounded-full bg-[#F5A623] animate-pulse"></span>
                TIMELINE GARE CRICCHETTO CUP
              </span>
              <span className="text-[10px] sm:text-xs font-mono font-bold text-emerald-400 bg-emerald-950/80 border border-emerald-500/50 px-3 py-1 rounded-full">
                GARE DISPUTATE: {CUP_TIMELINE.filter(t => t.isPlayed).length} / {CUP_TIMELINE.length} GP
              </span>
            </div>

            <div
              id="timeline-scroll-box"
              onMouseDown={(e) => {
                const el = e.currentTarget;
                const startX = e.clientX;
                const scrollLeft = el.scrollLeft;

                const onMouseMove = (moveEvt: MouseEvent) => {
                  const dx = moveEvt.clientX - startX;
                  el.scrollLeft = scrollLeft - dx;
                };

                const onMouseUp = () => {
                  window.removeEventListener('mousemove', onMouseMove);
                  window.removeEventListener('mouseup', onMouseUp);
                };

                window.addEventListener('mousemove', onMouseMove);
                window.addEventListener('mouseup', onMouseUp);
              }}
              onScroll={(e) => {
                const el = e.currentTarget;
                const thumb = document.getElementById('timeline-scroll-thumb');
                if (thumb && el.scrollWidth > el.clientWidth) {
                  const maxScroll = el.scrollWidth - el.clientWidth;
                  const scrollRatio = el.scrollLeft / maxScroll;
                  const thumbWidthPercent = (el.clientWidth / el.scrollWidth) * 100;
                  const maxMargin = 100 - thumbWidthPercent;
                  thumb.style.width = `${thumbWidthPercent}%`;
                  thumb.style.marginLeft = `${scrollRatio * maxMargin}%`;
                }
              }}
              className="overflow-x-auto pb-2 pt-2 scrollbar-none [scrollbar-width:none] [-ms-overflow-style:none] [&::-webkit-scrollbar]:hidden cursor-grab active:cursor-grabbing select-none"
            >
              <div className="flex items-center min-w-max space-x-6 px-4 relative">
                {/* Connecting Line: Base Gray Line */}
                <div className="absolute top-4 left-8 right-8 h-0.5 bg-slate-700/80 z-0"></div>

                {/* Connecting Line: Green Progress Line advancing day by day based on today's real date */}
                {(() => {
                  const now = new Date();
                  const currentYear = now.getFullYear();

                  const parseDate = (dStr: string) => {
                    const [day, month] = dStr.split('/').map(Number);
                    return new Date(currentYear, month - 1, day);
                  };

                  const dates = CUP_TIMELINE.map(item => parseDate(item.date));
                  let totalPercent = 0;

                  if (now <= dates[0]) {
                    totalPercent = 0;
                  } else if (now >= dates[dates.length - 1]) {
                    totalPercent = 100;
                  } else {
                    for (let i = 0; i < dates.length - 1; i++) {
                      const d1 = dates[i];
                      const d2 = dates[i + 1];
                      if (now >= d1 && now <= d2) {
                        const totalTime = d2.getTime() - d1.getTime();
                        const elapsedTime = now.getTime() - d1.getTime();
                        const fraction = totalTime > 0 ? elapsedTime / totalTime : 0;
                        const stepPercent = 100 / (CUP_TIMELINE.length - 1);
                        totalPercent = (i + fraction) * stepPercent;
                        break;
                      }
                    }
                  }

                  return (
                    <div
                      className="absolute top-4 left-8 h-0.5 bg-emerald-400 shadow-[0_0_10px_rgba(52,211,153,0.8)] z-0 transition-all duration-500"
                      style={{ width: `calc(${totalPercent}% - 16px)` }}
                    ></div>
                  );
                })()}

                {CUP_TIMELINE.map((item, idx) => {
                  const countryMap: Record<string, string> = {
                    'SPAGNA 1': 'es',
                    'AUSTRIA': 'at',
                    'G. BRETAGNA': 'gb',
                    'BELGIO': 'be',
                    'UNGHERIA': 'hu',
                    'OLANDA': 'nl',
                    'ITALIA': 'it',
                    'SPAGNA 2': 'es',
                    'AZERBAIGIAN': 'az',
                    'SINGAPORE': 'sg',
                    'STATI UNITI': 'us',
                    'MESSICO': 'mx',
                    'BRASILE': 'br',
                    'LAS VEGAS': 'us',
                    'QATAR': 'qa',
                    'ABU DHABI': 'ae'
                  };
                  const code = countryMap[item.gp] || 'un';
                  const isPausa = item.stage === 'PAUSA';
                  const firstUnplayedGP = CUP_TIMELINE.find(t => !t.isPlayed && t.stage !== 'PAUSA')?.gp;
                  const isNextGironeGP = !item.isPlayed && item.gp === firstUnplayedGP;
                  const isPlayedGirone = item.isPlayed && !isPausa;

                  return (
                    <div key={idx} className="flex flex-col items-center relative z-10 min-w-[90px]">
                      <div className={`w-9 h-9 rounded-full border-2 overflow-hidden flex items-center justify-center shadow-md transition-all ${isPausa
                        ? 'border-slate-700 bg-slate-900 opacity-50 grayscale'
                        : isNextGironeGP
                          ? 'border-[#F5A623] bg-amber-950 shadow-[0_0_16px_rgba(245,166,35,0.8)] ring-2 ring-[#F5A623]/60'
                          : isPlayedGirone
                            ? 'border-emerald-400 bg-emerald-950 shadow-[0_0_12px_rgba(52,211,153,0.6)] ring-2 ring-emerald-500/40'
                            : 'border-slate-700 bg-slate-900 opacity-50 grayscale'
                        }`}>
                        <img
                          src={`https://flagcdn.com/w40/${code}.png`}
                          alt={item.gp}
                          className={`w-full h-full object-cover ${isPausa ? 'grayscale opacity-60' : ''}`}
                        />
                      </div>

                      <span className={`text-xs font-black mt-2 tracking-wider uppercase text-center ${isPausa ? 'text-slate-400' : isNextGironeGP ? 'text-[#F5A623]' : isPlayedGirone ? 'text-emerald-400' : 'text-slate-400'
                        }`}>
                        {item.gp}
                      </span>
                      <span className={`text-[9px] font-bold uppercase mt-1 px-2 py-0.5 rounded border ${isPausa ? 'bg-slate-800/80 text-slate-400 border-slate-700' :
                        isNextGironeGP ? 'bg-amber-950/90 text-[#F5A623] border-[#F5A623]/60' :
                          isPlayedGirone ? 'bg-teal-950/80 text-teal-400 border-teal-500/40' :
                            'bg-purple-950/80 text-purple-300 border-purple-500/40'
                        }`}>
                        {item.stage}
                      </span>
                      <span className={`text-[10px] font-mono mt-1 ${isNextGironeGP ? 'text-amber-300 font-bold' : 'text-slate-500'}`}>
                        {'calendarRound' in item && item.calendarRound ? `R${item.calendarRound} • ${item.date}` : item.date}
                      </span>
                    </div>
                  );
                })}
              </div>
            </div>

            {/* Custom Gold Scrollbar Bar matching Screenshot 1:1 (With Mouse Drag & Drop Control) */}
            <div className="mt-3 flex items-center space-x-2 px-1">
              <span className="text-[#F5A623] text-xs select-none p-1 flex-shrink-0 font-bold">
                ◀
              </span>
              <div
                onMouseDown={(e) => {
                  const scrollBox = document.getElementById('timeline-scroll-box');
                  if (!scrollBox) return;

                  const track = e.currentTarget;
                  const rect = track.getBoundingClientRect();
                  const startX = e.clientX;

                  const clickRatio = Math.max(0, Math.min(1, (startX - rect.left) / rect.width));
                  const maxScroll = scrollBox.scrollWidth - scrollBox.clientWidth;
                  scrollBox.scrollLeft = clickRatio * maxScroll;
                  const initialScrollLeft = scrollBox.scrollLeft;

                  const onMouseMove = (moveEvent: MouseEvent) => {
                    const deltaX = moveEvent.clientX - startX;
                    const scrollDelta = (deltaX / rect.width) * maxScroll;
                    scrollBox.scrollLeft = initialScrollLeft + scrollDelta;
                  };

                  const onMouseUp = () => {
                    window.removeEventListener('mousemove', onMouseMove);
                    window.removeEventListener('mouseup', onMouseUp);
                  };

                  window.addEventListener('mousemove', onMouseMove);
                  window.addEventListener('mouseup', onMouseUp);
                }}
                className="flex-1 h-2 bg-[#F5A623]/20 rounded-full cursor-grab active:cursor-grabbing relative overflow-hidden select-none py-0.5"
                title="Trascina la barra per scorrere la timeline"
              >
                <div
                  className="h-full bg-[#F5A623] rounded-full shadow-[0_0_10px_#F5A623] transition-all duration-75"
                  style={{
                    width: '60%',
                    marginLeft: '0%'
                  }}
                  id="timeline-scroll-thumb"
                ></div>
              </div>
              <span className="text-[#F5A623] text-xs select-none p-1 flex-shrink-0 font-bold">
                ▶
              </span>
            </div>
          </div>

          {/* Sub-Navigation Switch: Fase a Gironi / Fase Finale */}
          <div className="flex justify-center mb-8">
            <div className="bg-[#101935] p-1.5 rounded-full border border-slate-700/70 inline-flex items-center space-x-2 shadow-xl">
              <button
                onClick={() => setCoppaPhase('gironi')}
                className={`px-6 py-2 rounded-full text-xs sm:text-sm font-bold flex items-center space-x-2 transition-all ${coppaPhase === 'gironi'
                  ? 'bg-gradient-to-r from-[#F5A623] to-[#D35400] text-[#0B132B] shadow-[0_0_15px_rgba(245,166,35,0.4)]'
                  : 'text-slate-400 hover:text-white'
                  }`}
              >
                <Swords className="h-4 w-4" />
                <span>FASE A GIRONI</span>
              </button>
              <button
                onClick={() => setCoppaPhase('finale')}
                className={`px-6 py-2 rounded-full text-xs sm:text-sm font-bold flex items-center space-x-2 transition-all ${coppaPhase === 'finale'
                  ? 'bg-gradient-to-r from-[#F5A623] to-[#D35400] text-[#0B132B] shadow-[0_0_15px_rgba(245,166,35,0.4)]'
                  : 'text-slate-400 hover:text-white'
                  }`}
              >
                <Trophy className="h-4 w-4" />
                <span>FASE FINALE</span>
              </button>
            </div>
          </div>

          {coppaPhase === 'gironi' ? (
            <div>
              {/* Group selection tabs */}
              <div className="flex justify-center mb-6">
                <div className="bg-[#101935] p-1 rounded-lg border border-slate-700/60 inline-flex items-center space-x-1">
                  <button
                    onClick={() => setCoppaGroup('A')}
                    className={`px-5 py-1.5 rounded-md text-xs font-bold transition-all ${coppaGroup === 'A'
                      ? 'bg-[#F5A623] text-[#0B132B] shadow-md'
                      : 'text-slate-400 hover:text-white'
                      }`}
                  >
                    GIRONE A
                  </button>
                  <button
                    onClick={() => setCoppaGroup('B')}
                    className={`px-5 py-1.5 rounded-md text-xs font-bold transition-all ${coppaGroup === 'B'
                      ? 'bg-[#F5A623] text-[#0B132B] shadow-md'
                      : 'text-slate-400 hover:text-white'
                      }`}
                  >
                    GIRONE B
                  </button>
                </div>
              </div>

              <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
                {/* Left Column: Standings Table */}
                <div className="lg:col-span-5">
                  <h2 className="text-xl font-black text-white tracking-wide mb-4 flex items-center gap-2">
                    <Trophy className="h-5 w-5 text-[#F5A623]" />
                    <span>Classifica Girone {coppaGroup}</span>
                  </h2>

                  <div className="bg-[#101935]/90 backdrop-blur-md border border-[#F5A623]/30 rounded-xl overflow-hidden shadow-2xl">
                    <div className="px-4 py-3 bg-[#0B1226]/90 border-b border-slate-700/60 flex items-center justify-between">
                      <span className="text-xs font-black text-[#F5A623] uppercase tracking-widest flex items-center gap-2">
                        <span className="w-2 h-2 rounded-full bg-[#F5A623]"></span>
                        GIRONE {coppaGroup}
                      </span>
                      <span className="text-[10px] font-mono text-slate-400">
                        {coppaGroup === 'A' ? '7 SQUADRE' : '6 SQUADRE'}
                      </span>
                    </div>

                    <div className="overflow-x-auto">
                      <table className="w-full text-xs text-left text-slate-300">
                        <thead className="text-[10px] text-slate-400 uppercase bg-[#0B1226]/80 border-b border-slate-700/60">
                          <tr>
                            <th className="px-3 py-2.5">SQUADRA</th>
                            <th className="px-2 py-2.5 text-center font-black text-[#F5A623]">PTS</th>
                            <th className="px-1.5 py-2.5 text-center font-mono">DIFF</th>
                            <th className="px-1.5 py-2.5 text-center">G</th>
                            <th className="px-1.5 py-2.5 text-center">V</th>
                            <th className="px-1.5 py-2.5 text-center">N</th>
                            <th className="px-1.5 py-2.5 text-center">P</th>
                          </tr>
                        </thead>
                        <tbody>
                          {(() => {
                            const teams = coppaGroup === 'A' ? GIRONE_A_TEAMS : GIRONE_B_TEAMS;
                            const calendar = coppaGroup === 'A' ? GIRONE_A_CALENDAR : GIRONE_B_CALENDAR;
                            const standings = calculateGroupStandings(teams, calendar);

                            return standings.map((row, idx) => {
                              const isQualifyingZone = idx < 4;

                              return (
                                <tr
                                  key={row.teamName}
                                  className={`border-b border-slate-800/60 transition-all hover:bg-[#18244B] ${isQualifyingZone ? 'border-l-2 border-l-emerald-400/80 bg-emerald-950/10' : ''
                                    }`}
                                >
                                  <td className="px-3 py-3 font-bold text-white flex items-center space-x-2.5">
                                    <div className="w-7 h-7 rounded-full border border-[#F5A623]/60 bg-[#0B1226] overflow-hidden flex-shrink-0 flex items-center justify-center p-0.5 shadow-md">
                                      <img
                                        src={`/api/drive-images?type=team&name=${encodeURIComponent(row.teamName)}&v=1`}
                                        alt={row.teamName}
                                        loading="lazy"
                                        decoding="async"
                                        className="w-full h-full object-cover rounded-full"
                                        onError={(e: any) => { e.target.style.display = 'none'; }}
                                      />
                                    </div>
                                    <div className="flex flex-col truncate">
                                      <span className="truncate max-w-[130px] text-xs sm:text-sm font-bold text-white flex items-center gap-1.5">
                                        {row.teamName}
                                      </span>
                                    </div>
                                  </td>
                                  <td className="px-2 py-3 text-center">
                                    <span className="bg-[#F5A623]/10 border border-[#F5A623]/30 text-[#F5A623] px-2.5 py-0.5 rounded font-mono font-black text-xs sm:text-sm shadow-sm inline-block">
                                      {row.cupPoints}
                                    </span>
                                  </td>
                                  <td className="px-1.5 py-3 text-center font-mono text-[11px] font-bold text-slate-300">
                                    {row.diffPoints > 0 ? `+${row.diffPoints}` : row.diffPoints}
                                  </td>
                                  <td className="px-1.5 py-3 text-center font-mono text-slate-300 font-medium">{row.played}</td>
                                  <td className="px-1.5 py-3 text-center font-mono text-emerald-400 font-bold">{row.won}</td>
                                  <td className="px-1.5 py-3 text-center font-mono text-emerald-400 font-bold">{row.drawn}</td>
                                  <td className="px-1.5 py-3 text-center font-mono text-red-400 font-bold">{row.lost}</td>
                                </tr>
                              );
                            });
                          })()}
                        </tbody>
                      </table>
                    </div>

                    <div className="px-4 py-2 bg-[#0B1226]/80 border-t border-slate-800 flex items-center gap-2 text-[10px] text-slate-400 font-medium">
                      <span className="w-2 h-2 rounded-full bg-emerald-400 shadow-[0_0_6px_#34D399]"></span>
                      <span>Prime 4 squadre qualificate alla Fase Finale</span>
                    </div>
                  </div>
                </div>

                {/* Right Column: Calendario & Risultati */}
                <div className="lg:col-span-7">
                  <h2 className="text-xl font-black text-white tracking-wide mb-4 flex items-center gap-2">
                    <Calendar className="h-5 w-5 text-[#F5A623]" />
                    <span>Calendario & Risultati</span>
                  </h2>

                  <div className="space-y-6">
                    {(() => {
                      const calendar = coppaGroup === 'A' ? GIRONE_A_CALENDAR : GIRONE_B_CALENDAR;

                      return calendar.map((giornataData) => (
                        <div key={giornataData.matchday} className="bg-[#101935]/90 backdrop-blur-sm border border-slate-700/70 hover:border-[#F5A623]/30 transition-all rounded-xl overflow-hidden shadow-xl">
                          <div className="px-4 py-2.5 bg-[#0B1226]/90 border-b border-slate-700/60 flex justify-between items-center">
                            <span className="text-xs font-black text-[#F5A623] uppercase tracking-widest flex items-center gap-2">
                              <span className="w-1.5 h-1.5 rounded-full bg-[#F5A623]"></span>
                              GIORNATA {giornataData.matchday}
                            </span>
                            <span className="text-xs font-mono font-bold text-slate-300 bg-slate-800/80 px-2.5 py-0.5 rounded border border-slate-700 uppercase">
                              {giornataData.gpName}
                            </span>
                          </div>

                          {giornataData.restingTeam && (
                            <div className="px-4 py-2 bg-amber-950/40 border-b border-amber-500/30 text-amber-300 text-xs font-bold flex items-center justify-between">
                              <span className="tracking-wider uppercase text-[10px] text-amber-400">RIPOSO GIORNATA:</span>
                              <div className="flex items-center space-x-2">
                                <div className="w-6 h-6 rounded-full border border-[#F5A623]/80 bg-[#0B1226] overflow-hidden flex-shrink-0 flex items-center justify-center p-0.5 shadow-sm">
                                  <img
                                    src={`/api/drive-images?type=team&name=${encodeURIComponent(giornataData.restingTeam)}&v=1`}
                                    alt={giornataData.restingTeam}
                                    loading="lazy"
                                    decoding="async"
                                    className="w-full h-full object-cover rounded-full"
                                    onError={(e: any) => { e.target.style.display = 'none'; }}
                                  />
                                </div>
                                <span className="font-black text-[#F5A623] text-xs">{giornataData.restingTeam}</span>
                              </div>
                            </div>
                          )}

                          <div className="p-3.5 space-y-3">
                            {giornataData.matches.map((m, idx) => {
                              const res = (m.scoreA !== null && m.scoreB !== null)
                                ? calculateCupMatchResult(m.scoreA, m.scoreB)
                                : null;
                              const isWinnerA = res?.winner === 'A';
                              const isWinnerB = res?.winner === 'B';

                              return (
                                <div key={idx} className="bg-[#141E3B] border border-slate-700/60 rounded-lg overflow-hidden shadow-md transition-all hover:border-slate-600">
                                  <div className="p-3 space-y-2.5">
                                    {/* Team A Row */}
                                    <div className={`flex items-center justify-between p-1.5 rounded-md transition-colors ${isWinnerA ? 'bg-gradient-to-r from-[#F5A623]/15 to-transparent border-l-2 border-l-[#F5A623]' : ''
                                      }`}>
                                      <div className="flex items-center space-x-3 min-w-0">
                                        <div className="w-7 h-7 rounded-full border border-slate-600 bg-[#0B1226] overflow-hidden flex-shrink-0 flex items-center justify-center shadow-sm">
                                          <img
                                            src={`/api/drive-images?type=team&name=${encodeURIComponent(m.teamA)}&v=1`}
                                            alt={m.teamA}
                                            loading="lazy"
                                            decoding="async"
                                            className="w-full h-full object-cover"
                                            onError={(e: any) => { e.target.style.display = 'none'; }}
                                          />
                                        </div>
                                        <span className={`text-xs sm:text-sm font-bold truncate ${isWinnerA ? 'text-[#F5A623]' : 'text-slate-200'}`}>
                                          {m.teamA} {isWinnerA && '🏆'}
                                        </span>
                                      </div>
                                      <div className="flex items-center space-x-3">
                                        <span className={`font-mono text-sm sm:text-base font-black ${isWinnerA ? 'text-[#F5A623]' : 'text-slate-300'}`}>
                                          {m.scoreA !== null && m.scoreA !== undefined ? m.scoreA : '-'}
                                        </span>
                                        {res && (
                                          <span className={`text-[11px] font-mono font-bold px-2.5 py-0.5 rounded-full ${res.ptsA === 3
                                            ? 'bg-emerald-950 text-emerald-300 border border-emerald-400/50 shadow-[0_0_8px_rgba(52,211,153,0.3)]'
                                            : res.ptsA === 2
                                              ? 'bg-emerald-950/80 text-emerald-400 border border-emerald-500/40'
                                              : 'bg-slate-800 text-slate-400 border border-slate-700'
                                            }`}>
                                            +{res.ptsA} PT
                                          </span>
                                        )}
                                      </div>
                                    </div>

                                    {/* Team B Row */}
                                    <div className={`flex items-center justify-between p-1.5 rounded-md transition-colors ${isWinnerB ? 'bg-gradient-to-r from-[#F5A623]/15 to-transparent border-l-2 border-l-[#F5A623]' : ''
                                      }`}>
                                      <div className="flex items-center space-x-3 min-w-0">
                                        <div className="w-7 h-7 rounded-full border border-slate-600 bg-[#0B1226] overflow-hidden flex-shrink-0 flex items-center justify-center shadow-sm">
                                          <img
                                            src={`/api/drive-images?type=team&name=${encodeURIComponent(m.teamB)}&v=1`}
                                            alt={m.teamB}
                                            loading="lazy"
                                            decoding="async"
                                            className="w-full h-full object-cover"
                                            onError={(e: any) => { e.target.style.display = 'none'; }}
                                          />
                                        </div>
                                        <span className={`text-xs sm:text-sm font-bold truncate ${isWinnerB ? 'text-[#F5A623]' : 'text-slate-200'}`}>
                                          {m.teamB} {isWinnerB && '🏆'}
                                        </span>
                                      </div>
                                      <div className="flex items-center space-x-3">
                                        <span className={`font-mono text-sm sm:text-base font-black ${isWinnerB ? 'text-[#F5A623]' : 'text-slate-300'}`}>
                                          {m.scoreB !== null && m.scoreB !== undefined ? m.scoreB : '-'}
                                        </span>
                                        {res && (
                                          <span className={`text-[11px] font-mono font-bold px-2.5 py-0.5 rounded-full ${res.ptsB === 3
                                            ? 'bg-emerald-950 text-emerald-300 border border-emerald-400/50 shadow-[0_0_8px_rgba(52,211,153,0.3)]'
                                            : res.ptsB === 2
                                              ? 'bg-emerald-950/80 text-emerald-400 border border-emerald-500/40'
                                              : 'bg-slate-800 text-slate-400 border border-slate-700'
                                            }`}>
                                            +{res.ptsB} PT
                                          </span>
                                        )}
                                      </div>
                                    </div>
                                  </div>

                                  {res && (
                                    <div className="bg-[#0B1226] px-3 py-1.5 border-t border-slate-800 flex justify-between items-center text-[11px] text-slate-400 font-medium">
                                      <span>
                                        {isWinnerA ? m.teamA : isWinnerB ? m.teamB : 'Pareggio'} {res.summary}
                                      </span>
                                      <span className="font-mono uppercase">
                                        DIFF: {res.diff} PTS
                                      </span>
                                    </div>
                                  )}
                                </div>
                              );
                            })}
                          </div>
                        </div>
                      ));
                    })()}
                  </div>
                </div>
              </div>
            </div>
          ) : (
            <div className="bg-gradient-to-b from-[#0E1730] via-[#0A1126] to-[#070D1D] border border-slate-700/60 rounded-2xl p-3 sm:p-6 shadow-[0_24px_60px_rgba(0,0,0,0.65)] relative overflow-x-clip">
              {/* Ambient motorsport grid & central gold spotlight */}
              <div
                aria-hidden="true"
                className="pointer-events-none absolute inset-0 opacity-[0.07]"
                style={{
                  backgroundImage: 'radial-gradient(circle at 1px 1px, #F5A623 1px, transparent 0)',
                  backgroundSize: '24px 24px'
                }}
              ></div>
              <div
                aria-hidden="true"
                className="pointer-events-none absolute inset-y-0 left-1/2 -translate-x-1/2 w-[26rem] bg-[radial-gradient(ellipse_at_center,rgba(245,166,35,0.14)_0%,transparent_68%)]"
              ></div>

              {/* Top Arena Bar: Path overview & smart scroll jump pills */}
              <div className="relative z-10 flex flex-col sm:flex-row items-center justify-between gap-3 mb-4 pb-3 border-b border-slate-800/80">
                <div className="flex items-center gap-2.5">
                  <span className="inline-flex h-2 w-2 rounded-full bg-[#F5A623] shadow-[0_0_8px_#F5A623]"></span>
                  <span className="text-[11px] font-black tracking-[0.18em] text-slate-200 uppercase">
                    TABELLONE FASE FINALE
                  </span>
                  <span className="hidden md:inline-flex items-center gap-1.5 text-[10px] font-mono text-slate-400 bg-slate-900/70 border border-slate-800 px-2.5 py-0.5 rounded-full">
                    <span>QUARTI A/R</span>
                    <span className="text-[#F5A623]">→</span>
                    <span>SEMIFINALI</span>
                    <span className="text-[#F5A623]">→</span>
                    <span className="text-amber-300 font-bold">FINALE R{PLAYOFF_BRACKET.final.calendarRound ?? 23}</span>
                  </span>
                </div>

                {bracketHasOverflow && (
                  <div className="flex items-center gap-1.5 bg-[#080F22]/90 p-1 rounded-full border border-slate-800">
                    <button
                      type="button"
                      onClick={() => scrollBracketTo('left')}
                      className="px-2.5 py-1 rounded-full text-[10px] font-mono font-bold uppercase tracking-wider text-slate-300 hover:bg-slate-800/80 hover:text-[#F5A623] transition-colors"
                    >
                      ◀ Quarti SX
                    </button>
                    <button
                      type="button"
                      onClick={() => scrollBracketTo('center')}
                      className="px-3 py-1 rounded-full text-[10px] font-mono font-black uppercase tracking-wider bg-gradient-to-r from-[#F5A623] to-[#D97706] text-[#0B132B] shadow-[0_0_12px_rgba(245,166,35,0.35)] hover:brightness-110 transition-all"
                    >
                      🏆 Finale
                    </button>
                    <button
                      type="button"
                      onClick={() => scrollBracketTo('right')}
                      className="px-2.5 py-1 rounded-full text-[10px] font-mono font-bold uppercase tracking-wider text-slate-300 hover:bg-slate-800/80 hover:text-[#F5A623] transition-colors"
                    >
                      Quarti DX ▶
                    </button>
                  </div>
                )}
              </div>

              <div
                ref={bracketScrollRef}
                id="finale-scroll-box"
                onMouseDown={(e) => {
                  const el = e.currentTarget;
                  if (el.scrollWidth <= el.clientWidth) return;
                  const startX = e.clientX;
                  const scrollLeft = el.scrollLeft;

                  const onMouseMove = (moveEvt: MouseEvent) => {
                    const dx = moveEvt.clientX - startX;
                    el.scrollLeft = scrollLeft - dx;
                  };

                  const onMouseUp = () => {
                    window.removeEventListener('mousemove', onMouseMove);
                    window.removeEventListener('mouseup', onMouseUp);
                  };

                  window.addEventListener('mousemove', onMouseMove);
                  window.addEventListener('mouseup', onMouseUp);
                }}
                onScroll={(e) => syncBracketScrollThumb(e.currentTarget)}
                className={`bracket-scroller overflow-x-auto pb-3 pt-2 scrollbar-none [scrollbar-width:none] [-ms-overflow-style:none] [&::-webkit-scrollbar]:hidden select-none relative z-10 ${
                  bracketHasOverflow ? 'cursor-grab active:cursor-grabbing' : ''
                }`}
              >
                {(() => {
                  const leftQFs = PLAYOFF_BRACKET.quarterFinals.slice(0, 2);
                  const rightQFs = PLAYOFF_BRACKET.quarterFinals.slice(2, 4);
                  const sfLeft = PLAYOFF_BRACKET.semiFinals[0];
                  const sfRight = PLAYOFF_BRACKET.semiFinals[1];
                  const fin = PLAYOFF_BRACKET.final;

                  const formatDiff = (diff?: number | null) => {
                    if (diff === null || diff === undefined) return '';
                    return diff > 0 ? `+${diff}` : `${diff}`;
                  };

                  const renderQuarterFinalCard = (qf: PlayoffMatchConfig) => {
                    const isWinnerA = qf.winner === qf.teamA;
                    const isWinnerB = qf.winner === qf.teamB;
                    const hasPlayed = qf.scoreAndataA !== null && qf.scoreRitornoA !== null;

                    return (
                      <article className="relative flex-1 min-w-0 bg-[#101A35]/90 backdrop-blur-md border border-slate-700/60 hover:border-[#F5A623]/55 rounded-2xl overflow-clip shadow-[0_12px_30px_rgba(0,0,0,0.4)] transition-all duration-200 group">
                        {/* Subtle top shimmer line */}
                        <div className="h-[2px] w-full bg-gradient-to-r from-transparent via-slate-500/40 to-transparent group-hover:via-[#F5A623]/70 transition-colors"></div>

                        <div className="p-3 text-xs">
                          {/* Card Header */}
                          <div className="flex items-center justify-between gap-2 mb-2.5 pb-2 border-b border-slate-800/90">
                            <span className="text-[10px] font-mono font-black tracking-[0.14em] text-[#F5A623] uppercase">
                              {qf.name}
                            </span>
                            {hasPlayed ? (
                              <span className="inline-flex items-center gap-1 bg-emerald-500/10 text-emerald-300 border border-emerald-500/30 px-2 py-0.5 rounded-full text-[9px] font-mono font-bold tabular-nums">
                                AGG. {qf.aggPtsA}-{qf.aggPtsB}
                              </span>
                            ) : (
                              <span className="text-[9px] font-mono text-slate-400">
                                {qf.andataDate} · {qf.ritornoDate}
                              </span>
                            )}
                          </div>

                          {/* Teams Stack */}
                          <div className="space-y-1.5">
                            {/* Team A */}
                            <div
                              className={`flex items-center justify-between gap-2 px-2 py-1.5 rounded-xl transition-colors ${
                                isWinnerA
                                  ? 'bg-gradient-to-r from-[#F5A623]/15 via-[#F5A623]/5 to-transparent ring-1 ring-inset ring-[#F5A623]/30'
                                  : isWinnerB
                                    ? 'opacity-50'
                                    : 'bg-slate-900/40'
                              }`}
                            >
                              <div className="flex items-center gap-2.5 min-w-0">
                                <div className={`w-7 h-7 rounded-full border ${isWinnerA ? 'border-[#F5A623] shadow-[0_0_10px_rgba(245,166,35,0.25)]' : 'border-slate-700'} bg-[#0B1226] overflow-hidden flex-shrink-0 flex items-center justify-center`}>
                                  <img
                                    src={`/api/drive-images?type=team&name=${encodeURIComponent(qf.teamA)}&v=1`}
                                    alt={qf.teamA}
                                    loading="lazy"
                                    className="w-full h-full object-cover"
                                    onError={(e: any) => { e.target.style.display = 'none'; }}
                                  />
                                </div>
                                <div className="flex flex-col min-w-0">
                                  <span title={qf.teamA} className={`font-bold truncate text-[11.5px] leading-snug ${isWinnerA ? 'text-[#F5A623]' : 'text-slate-100'}`}>
                                    {qf.teamA} {isWinnerA && '🏆'}
                                  </span>
                                  <span className="text-[9.5px] text-slate-400 font-medium leading-tight">{qf.teamALabel}</span>
                                </div>
                              </div>
                              <div className="flex items-center flex-shrink-0">
                                {hasPlayed ? (
                                  <span className={`font-mono tabular-nums text-[11px] font-black px-2 py-0.5 rounded-lg ${
                                    isWinnerA ? 'bg-[#F5A623] text-[#0B132B] shadow-sm' : 'bg-slate-800/90 text-slate-400'
                                  }`}>
                                    {qf.aggPtsA} PT
                                  </span>
                                ) : (
                                  <span className="font-mono font-bold text-slate-500 px-1.5">-</span>
                                )}
                              </div>
                            </div>

                            {/* Team B */}
                            <div
                              className={`flex items-center justify-between gap-2 px-2 py-1.5 rounded-xl transition-colors ${
                                isWinnerB
                                  ? 'bg-gradient-to-r from-[#F5A623]/15 via-[#F5A623]/5 to-transparent ring-1 ring-inset ring-[#F5A623]/30'
                                  : isWinnerA
                                    ? 'opacity-50'
                                    : 'bg-slate-900/40'
                              }`}
                            >
                              <div className="flex items-center gap-2.5 min-w-0">
                                <div className={`w-7 h-7 rounded-full border ${isWinnerB ? 'border-[#F5A623] shadow-[0_0_10px_rgba(245,166,35,0.25)]' : 'border-slate-700'} bg-[#0B1226] overflow-hidden flex-shrink-0 flex items-center justify-center`}>
                                  <img
                                    src={`/api/drive-images?type=team&name=${encodeURIComponent(qf.teamB)}&v=1`}
                                    alt={qf.teamB}
                                    loading="lazy"
                                    className="w-full h-full object-cover"
                                    onError={(e: any) => { e.target.style.display = 'none'; }}
                                  />
                                </div>
                                <div className="flex flex-col min-w-0">
                                  <span title={qf.teamB} className={`font-bold truncate text-[11.5px] leading-snug ${isWinnerB ? 'text-[#F5A623]' : 'text-slate-100'}`}>
                                    {qf.teamB} {isWinnerB && '🏆'}
                                  </span>
                                  <span className="text-[9.5px] text-slate-400 font-medium leading-tight">{qf.teamBLabel}</span>
                                </div>
                              </div>
                              <div className="flex items-center flex-shrink-0">
                                {hasPlayed ? (
                                  <span className={`font-mono tabular-nums text-[11px] font-black px-2 py-0.5 rounded-lg ${
                                    isWinnerB ? 'bg-[#F5A623] text-[#0B132B] shadow-sm' : 'bg-slate-800/90 text-slate-400'
                                  }`}>
                                    {qf.aggPtsB} PT
                                  </span>
                                ) : (
                                  <span className="font-mono font-bold text-slate-500 px-1.5">-</span>
                                )}
                              </div>
                            </div>
                          </div>

                          {/* Leg Details (100% info preserved: GP, date, fantasy score, cup pts, diff, qualifier) */}
                          {hasPlayed ? (
                            <div className="mt-2.5 pt-2 border-t border-slate-800/80 space-y-1.5 font-mono text-[9.5px] tabular-nums">
                              <div className="flex items-center justify-between gap-1.5 bg-[#091024]/90 px-2 py-1 rounded-lg border border-slate-800/90">
                                <div className="flex items-center gap-1.5 min-w-0">
                                  <span className="w-1.5 h-1.5 rounded-full bg-amber-400 flex-shrink-0"></span>
                                  <span className="text-amber-400 font-bold">AND</span>
                                  <span className="text-slate-400 truncate text-[9px]">{qf.andataGp} {qf.andataDate}</span>
                                </div>
                                <div className="flex items-center gap-1 flex-shrink-0">
                                  <span className="text-slate-100 font-bold">{qf.scoreAndataA}-{qf.scoreAndataB}</span>
                                  <span className="text-amber-400 font-black">({qf.ptsAndataA}-{qf.ptsAndataB})</span>
                                  {qf.diffAndata !== null && qf.diffAndata !== undefined && (
                                    <span className="text-slate-400 text-[8.5px]">[{formatDiff(qf.diffAndata)}]</span>
                                  )}
                                </div>
                              </div>

                              <div className="flex items-center justify-between gap-1.5 bg-[#091024]/90 px-2 py-1 rounded-lg border border-slate-800/90">
                                <div className="flex items-center gap-1.5 min-w-0">
                                  <span className="w-1.5 h-1.5 rounded-full bg-sky-400 flex-shrink-0"></span>
                                  <span className="text-sky-400 font-bold">RIT</span>
                                  <span className="text-slate-400 truncate text-[9px]">{qf.ritornoGp} {qf.ritornoDate}</span>
                                </div>
                                <div className="flex items-center gap-1 flex-shrink-0">
                                  <span className="text-slate-100 font-bold">{qf.scoreRitornoA}-{qf.scoreRitornoB}</span>
                                  <span className="text-sky-400 font-black">({qf.ptsRitornoA}-{qf.ptsRitornoB})</span>
                                  {qf.diffRitorno !== null && qf.diffRitorno !== undefined && (
                                    <span className="text-slate-400 text-[8.5px]">[{formatDiff(qf.diffRitorno)}]</span>
                                  )}
                                </div>
                              </div>

                              <div className="flex items-center justify-between gap-2 pt-1 text-[9px]">
                                <span className="text-slate-400 uppercase font-semibold tracking-wide">QUALIFICATA</span>
                                <span title={`${qf.winner} (agg. ${qf.aggregate})`} className="font-black text-emerald-300 truncate text-right">
                                  {qf.winner} ({qf.aggregate})
                                </span>
                              </div>
                            </div>
                          ) : (
                            <div className="mt-2.5 pt-2 border-t border-slate-800/80 text-[9.5px] text-slate-400 flex justify-between items-center font-mono">
                              <span>AND: {qf.andataGp}</span>
                              <span>RIT: {qf.ritornoGp}</span>
                            </div>
                          )}
                        </div>
                      </article>
                    );
                  };

                  const renderSemiFinalCard = (sf: PlayoffMatchConfig) => {
                    const isTBD_A = sf.teamA.startsWith('Vincitore');
                    const isTBD_B = sf.teamB.startsWith('Vincitore');
                    const isWinnerA = sf.winner === sf.teamA;
                    const isWinnerB = sf.winner === sf.teamB;
                    const hasPlayed =
                      sf.scoreAndataA !== null &&
                      sf.scoreAndataA !== undefined &&
                      sf.scoreAndataB !== null &&
                      sf.scoreAndataB !== undefined;

                    return (
                      <article className="relative flex-1 min-w-0 bg-gradient-to-b from-[#162348]/95 to-[#101935]/95 backdrop-blur-md border border-[#F5A623]/35 hover:border-[#F5A623]/75 rounded-2xl overflow-clip shadow-[0_14px_34px_rgba(0,0,0,0.48)] transition-all duration-200 group">
                        {/* Amber accent header beam */}
                        <div className="h-[2px] w-full bg-gradient-to-r from-transparent via-[#F5A623]/70 to-transparent"></div>

                        <div className="p-3.5 text-xs">
                          <div className="flex items-center justify-between gap-2 mb-2.5 pb-2 border-b border-slate-700/60">
                            <span className="text-[10px] font-mono font-black tracking-[0.14em] text-[#F5A623] uppercase">
                              {sf.name}
                            </span>
                            {hasPlayed ? (
                              <span className="inline-flex items-center gap-1 bg-emerald-500/15 text-emerald-300 border border-emerald-500/35 px-2 py-0.5 rounded-full text-[9px] font-mono font-black tabular-nums">
                                RISULTATO {sf.ptsAndataA}-{sf.ptsAndataB}
                              </span>
                            ) : (
                              <span className="bg-amber-500/10 text-[#F5A623] border border-amber-500/30 px-2 py-0.5 rounded-full text-[9px] font-mono font-bold">
                                {sf.andataDate}
                              </span>
                            )}
                          </div>

                          <div className="space-y-2">
                            {/* Team A */}
                            <div
                              className={`flex items-center justify-between gap-2 px-2 py-2 rounded-xl transition-colors ${
                                isWinnerA
                                  ? 'bg-gradient-to-r from-[#F5A623]/18 via-[#F5A623]/6 to-transparent ring-1 ring-inset ring-[#F5A623]/35'
                                  : isWinnerB
                                    ? 'opacity-50'
                                    : 'bg-slate-900/40'
                              }`}
                            >
                              <div className="flex items-center gap-2.5 min-w-0">
                                {isTBD_A ? (
                                  <div className="w-7 h-7 rounded-full bg-slate-800 border border-slate-700 text-slate-400 font-bold flex items-center justify-center text-[10px] flex-shrink-0">?</div>
                                ) : (
                                  <div className={`w-7 h-7 rounded-full border ${isWinnerA ? 'border-[#F5A623] shadow-[0_0_10px_rgba(245,166,35,0.3)]' : 'border-slate-700'} bg-[#0B1226] overflow-hidden flex-shrink-0 flex items-center justify-center`}>
                                    <img
                                      src={`/api/drive-images?type=team&name=${encodeURIComponent(sf.teamA)}&v=1`}
                                      alt={sf.teamA}
                                      loading="lazy"
                                      className="w-full h-full object-cover"
                                      onError={(e: any) => { e.target.style.display = 'none'; }}
                                    />
                                  </div>
                                )}
                                <div className="flex flex-col min-w-0">
                                  <span title={sf.teamA} className={`font-bold truncate text-[11.5px] leading-snug ${isTBD_A ? 'italic text-slate-300' : isWinnerA ? 'text-[#F5A623]' : 'text-slate-100'}`}>
                                    {sf.teamA} {isWinnerA && '🏆'}
                                  </span>
                                  <span className="text-[9.5px] text-slate-400 font-medium leading-tight">{sf.teamALabel}</span>
                                </div>
                              </div>
                              <div className="flex items-center flex-shrink-0">
                                {hasPlayed ? (
                                  <span className={`font-mono tabular-nums text-[11px] font-black px-2 py-0.5 rounded-lg ${
                                    isWinnerA ? 'bg-[#F5A623] text-[#0B132B] shadow-sm' : 'bg-slate-800/90 text-slate-400'
                                  }`}>
                                    {sf.ptsAndataA} PT
                                  </span>
                                ) : (
                                  <span className="font-mono font-bold text-slate-500 px-1.5">-</span>
                                )}
                              </div>
                            </div>

                            {/* Team B */}
                            <div
                              className={`flex items-center justify-between gap-2 px-2 py-2 rounded-xl transition-colors ${
                                isWinnerB
                                  ? 'bg-gradient-to-r from-[#F5A623]/18 via-[#F5A623]/6 to-transparent ring-1 ring-inset ring-[#F5A623]/35'
                                  : isWinnerA
                                    ? 'opacity-50'
                                    : 'bg-slate-900/40'
                              }`}
                            >
                              <div className="flex items-center gap-2.5 min-w-0">
                                {isTBD_B ? (
                                  <div className="w-7 h-7 rounded-full bg-slate-800 border border-slate-700 text-slate-400 font-bold flex items-center justify-center text-[10px] flex-shrink-0">?</div>
                                ) : (
                                  <div className={`w-7 h-7 rounded-full border ${isWinnerB ? 'border-[#F5A623] shadow-[0_0_10px_rgba(245,166,35,0.3)]' : 'border-slate-700'} bg-[#0B1226] overflow-hidden flex-shrink-0 flex items-center justify-center`}>
                                    <img
                                      src={`/api/drive-images?type=team&name=${encodeURIComponent(sf.teamB)}&v=1`}
                                      alt={sf.teamB}
                                      loading="lazy"
                                      className="w-full h-full object-cover"
                                      onError={(e: any) => { e.target.style.display = 'none'; }}
                                    />
                                  </div>
                                )}
                                <div className="flex flex-col min-w-0">
                                  <span title={sf.teamB} className={`font-bold truncate text-[11.5px] leading-snug ${isTBD_B ? 'italic text-slate-300' : isWinnerB ? 'text-[#F5A623]' : 'text-slate-100'}`}>
                                    {sf.teamB} {isWinnerB && '🏆'}
                                  </span>
                                  <span className="text-[9.5px] text-slate-400 font-medium leading-tight">{sf.teamBLabel}</span>
                                </div>
                              </div>
                              <div className="flex items-center flex-shrink-0">
                                {hasPlayed ? (
                                  <span className={`font-mono tabular-nums text-[11px] font-black px-2 py-0.5 rounded-lg ${
                                    isWinnerB ? 'bg-[#F5A623] text-[#0B132B] shadow-sm' : 'bg-slate-800/90 text-slate-400'
                                  }`}>
                                    {sf.ptsAndataB} PT
                                  </span>
                                ) : (
                                  <span className="font-mono font-bold text-slate-500 px-1.5">-</span>
                                )}
                              </div>
                            </div>
                          </div>

                          {hasPlayed ? (
                            <div className="mt-3 pt-2.5 border-t border-slate-700/60 space-y-1.5 font-mono text-[9.5px] tabular-nums">
                              <div className="flex items-center justify-between gap-1.5 bg-[#091024]/90 px-2 py-1.5 rounded-lg border border-slate-800">
                                <div className="flex items-center gap-1.5 min-w-0">
                                  <span className="w-1.5 h-1.5 rounded-full bg-amber-400 flex-shrink-0"></span>
                                  <span className="text-amber-400 font-bold">{sf.andataGp}</span>
                                  <span className="text-slate-400 text-[9px]">{sf.andataDate}</span>
                                </div>
                                <div className="flex items-center gap-1 flex-shrink-0">
                                  <span className="text-slate-100 font-bold">{sf.scoreAndataA}-{sf.scoreAndataB}</span>
                                  <span className="text-emerald-400 font-bold">({formatDiff(sf.diffAndata)})</span>
                                </div>
                              </div>
                              <div className="flex items-center justify-between gap-2 pt-0.5 text-[9px]">
                                <span className="text-slate-400 uppercase font-semibold tracking-wide">IN FINALE</span>
                                <span title={sf.winner ?? undefined} className="font-black text-emerald-300 truncate text-right">
                                  {sf.winner}
                                </span>
                              </div>
                            </div>
                          ) : (
                            <div className="mt-3 pt-2 border-t border-slate-800/80 text-[9.5px] text-slate-400 flex justify-between items-center font-mono">
                              <span>{sf.andataGp} ({sf.andataDate})</span>
                              <span className="font-bold uppercase text-amber-400">GARA SECCA</span>
                            </div>
                          )}
                        </div>
                      </article>
                    );
                  };

                  const isFinalTBD_A = fin.teamA.startsWith('Vincitore');
                  const isFinalTBD_B = fin.teamB.startsWith('Vincitore');
                  const isFinalWinnerA = fin.winner === fin.teamA;
                  const isFinalWinnerB = fin.winner === fin.teamB;
                  const hasFinalPlayed =
                    fin.scoreAndataA !== null &&
                    fin.scoreAndataA !== undefined &&
                    fin.scoreAndataB !== null &&
                    fin.scoreAndataB !== undefined;

                  return (
                    <div className="min-w-[1360px] py-2 px-1">
                      {/* Symmetrical 5-Column Stage Headers */}
                      <div className="grid grid-cols-[minmax(275px,1fr)_minmax(245px,0.92fr)_minmax(295px,1.08fr)_minmax(245px,0.92fr)_minmax(275px,1fr)] items-end mb-5">
                        <div className="text-center pr-6">
                          <span className="inline-flex items-center gap-1.5 text-[11px] font-black text-slate-200 tracking-[0.16em] uppercase">
                            <span className="w-1.5 h-1.5 rounded-full bg-[#F5A623]"></span>
                            QUARTI • LATO SX
                          </span>
                          <p className="text-[9.5px] font-mono text-slate-400 mt-0.5">Andata (USA) · Ritorno (MEX)</p>
                        </div>

                        <div className="text-center px-5">
                          <span className="inline-flex items-center gap-1.5 text-[11px] font-black text-[#F5A623] tracking-[0.16em] uppercase">
                            <span className="w-1.5 h-1.5 rounded-full bg-[#F5A623]"></span>
                            SEMIFINALE 1
                          </span>
                          <p className="text-[9.5px] font-mono text-slate-400 mt-0.5">Brasile · 08/11 · Gara Secca</p>
                        </div>

                        <div className="text-center px-2">
                          <div className="inline-flex items-center gap-2 px-3.5 py-1 rounded-full bg-[#F5A623]/15 border border-[#F5A623]/50 shadow-[0_0_20px_rgba(245,166,35,0.22)]">
                            <Trophy className="w-3.5 h-3.5 text-[#F5A623]" />
                            <span className="text-[11px] font-black text-[#F5A623] tracking-[0.18em] uppercase">GRAN FINALE</span>
                          </div>
                          <p className="text-[9.5px] font-mono text-amber-300/90 font-bold mt-1 uppercase">
                            {fin.andataGp} • Round {fin.calendarRound ?? 23} • {fin.andataDate}
                          </p>
                        </div>

                        <div className="text-center px-5">
                          <span className="inline-flex items-center gap-1.5 text-[11px] font-black text-[#F5A623] tracking-[0.16em] uppercase">
                            <span className="w-1.5 h-1.5 rounded-full bg-[#F5A623]"></span>
                            SEMIFINALE 2
                          </span>
                          <p className="text-[9.5px] font-mono text-slate-400 mt-0.5">Brasile · 08/11 · Gara Secca</p>
                        </div>

                        <div className="text-center pl-6">
                          <span className="inline-flex items-center gap-1.5 text-[11px] font-black text-slate-200 tracking-[0.16em] uppercase">
                            <span className="w-1.5 h-1.5 rounded-full bg-[#F5A623]"></span>
                            QUARTI • LATO DX
                          </span>
                          <p className="text-[9.5px] font-mono text-slate-400 mt-0.5">Andata (USA) · Ritorno (MEX)</p>
                        </div>
                      </div>

                      {/* Symmetrical 5-Column Bracket Body: QF-SX -> SF1 -> GRAN FINALE <- SF2 <- QF-DX */}
                      <div className="grid grid-cols-[minmax(275px,1fr)_minmax(245px,0.92fr)_minmax(295px,1.08fr)_minmax(245px,0.92fr)_minmax(275px,1fr)] items-stretch">
                        {/* Column 1: QUARTI SINISTRA (QF1 & QF2) */}
                        <div className="grid grid-rows-2 gap-5">
                          {leftQFs.map((qf, idx) => (
                            <div key={qf.id} className="relative flex items-center">
                              {renderQuarterFinalCard(qf)}
                              {/* Rounded golden bracket elbow merging QF1 & QF2 into SF1 */}
                              <div className="w-6 self-stretch relative flex-shrink-0" aria-hidden="true">
                                {idx === 0 ? (
                                  <div className="absolute left-0 right-0 top-1/2 -bottom-2.5 border-t-2 border-r-2 border-[#F5A623]/45 rounded-tr-xl"></div>
                                ) : (
                                  <div className="absolute left-0 right-0 -top-2.5 bottom-1/2 border-b-2 border-r-2 border-[#F5A623]/45 rounded-br-xl"></div>
                                )}
                              </div>
                            </div>
                          ))}
                        </div>

                        {/* Column 2: SEMIFINALE 1 -> verso il centro */}
                        <div className="relative flex items-center">
                          <div className="w-5 h-0.5 bg-[#F5A623]/55 flex-shrink-0 relative" aria-hidden="true">
                            <span className="absolute -left-1 top-1/2 -translate-y-1/2 w-2 h-2 rounded-full bg-[#F5A623]/80 shadow-[0_0_8px_rgba(245,166,35,0.7)]"></span>
                          </div>
                          {renderSemiFinalCard(sfLeft)}
                          <div className="w-6 h-0.5 bg-gradient-to-r from-[#F5A623]/55 via-[#F5A623] to-[#F5A623] flex-shrink-0" aria-hidden="true"></div>
                        </div>

                        {/* Column 3: GRAN FINALE (HERO CENTERPIECE — ABU DHABI ROUND 23) */}
                        <div className="relative flex items-center justify-center">
                          <div className="relative w-full pt-6">
                            {/* Floating Championship Trophy Crest */}
                            <div className="absolute top-0 left-1/2 -translate-x-1/2 z-20 w-12 h-12 rounded-full bg-gradient-to-br from-[#FCD34D] via-[#F5A623] to-[#B45309] border-2 border-amber-100 flex items-center justify-center shadow-[0_0_28px_rgba(245,166,35,0.65)]">
                              <Trophy className="w-6 h-6 text-[#0B132B]" />
                            </div>

                            <article className="relative bg-gradient-to-b from-[#1D2E60] via-[#131F44] to-[#0B132B] border-2 border-[#F5A623] shadow-[0_0_45px_rgba(245,166,35,0.24),0_20px_50px_rgba(0,0,0,0.6)] rounded-2xl px-4 pb-4 pt-8 text-xs">
                              {/* Glowing terminal nodes where both semifinals converge */}
                              <span className="absolute top-1/2 -left-1.5 -translate-y-1/2 w-2.5 h-2.5 rounded-full bg-[#F5A623] ring-2 ring-amber-200/70 shadow-[0_0_12px_#F5A623]" aria-hidden="true"></span>
                              <span className="absolute top-1/2 -right-1.5 -translate-y-1/2 w-2.5 h-2.5 rounded-full bg-[#F5A623] ring-2 ring-amber-200/70 shadow-[0_0_12px_#F5A623]" aria-hidden="true"></span>

                              {/* Venue & Round Header */}
                              <div className="flex flex-col items-center text-center mb-4 pb-3 border-b border-[#F5A623]/25">
                                <span className="text-[10px] font-mono font-black tracking-[0.22em] text-[#F5A623] uppercase">
                                  CRICCHETTO CUP 2026
                                </span>
                                <div className="mt-1.5 inline-flex items-center gap-2 px-2.5 py-1 rounded-full bg-[#091024]/90 border border-[#F5A623]/35">
                                  <img
                                    src="https://flagcdn.com/w40/ae.png"
                                    alt={fin.andataGp}
                                    className="w-4 h-3 object-cover rounded-[2px]"
                                  />
                                  <span className="text-[10px] font-mono font-bold text-amber-200 uppercase">
                                    {fin.andataGp} • R{fin.calendarRound ?? 23} • {fin.andataDate}
                                  </span>
                                </div>
                              </div>

                              {/* Finalist Showdown */}
                              <div className="space-y-2.5">
                                {/* Finalist A (from Left / SF1) */}
                                <div
                                  className={`flex items-center justify-between gap-2.5 p-2.5 rounded-xl border transition-all ${
                                    isFinalWinnerA
                                      ? 'bg-[#F5A623]/20 border-[#F5A623] shadow-[0_0_16px_rgba(245,166,35,0.2)]'
                                      : isFinalWinnerB
                                        ? 'bg-[#091024]/50 border-slate-800 opacity-55'
                                        : 'bg-[#091024]/75 border-slate-700/70 hover:border-[#F5A623]/50'
                                  }`}
                                >
                                  <div className="flex items-center gap-3 min-w-0">
                                    {isFinalTBD_A ? (
                                      <div className="w-9 h-9 rounded-full bg-slate-800 border border-[#F5A623]/60 text-slate-400 font-bold flex items-center justify-center text-xs flex-shrink-0">?</div>
                                    ) : (
                                      <div className="w-9 h-9 rounded-full border-2 border-[#F5A623] bg-[#0B1226] overflow-hidden flex-shrink-0 flex items-center justify-center shadow-[0_0_12px_rgba(245,166,35,0.3)]">
                                        <img
                                          src={`/api/drive-images?type=team&name=${encodeURIComponent(fin.teamA)}&v=1`}
                                          alt={fin.teamA}
                                          loading="lazy"
                                          className="w-full h-full object-cover"
                                          onError={(e: any) => { e.target.style.display = 'none'; }}
                                        />
                                      </div>
                                    )}
                                    <div className="flex flex-col min-w-0">
                                      <span className={`font-black text-xs leading-tight line-clamp-2 ${isFinalTBD_A ? 'italic text-slate-200 font-medium' : isFinalWinnerA ? 'text-[#F5A623]' : 'text-white'}`}>
                                        {fin.teamA} {isFinalWinnerA && '🏆'}
                                      </span>
                                      <span className="text-[9.5px] text-[#F5A623]/80 font-mono leading-tight mt-0.5">{fin.teamALabel}</span>
                                    </div>
                                  </div>
                                  <span className={`font-mono tabular-nums font-black text-xs flex-shrink-0 px-2 py-1 rounded-lg ${
                                    hasFinalPlayed ? (isFinalWinnerA ? 'bg-[#F5A623] text-[#0B132B]' : 'bg-slate-800 text-slate-300') : 'bg-slate-900/90 text-slate-400 border border-slate-800'
                                  }`}>
                                    {hasFinalPlayed ? fin.scoreAndataA : '—'}
                                  </span>
                                </div>

                                {/* Metallic VS Badge */}
                                <div className="relative flex items-center justify-center py-1" aria-hidden="true">
                                  <div className="w-full h-px bg-gradient-to-r from-transparent via-[#F5A623]/60 to-transparent"></div>
                                  <span className="absolute px-2.5 py-0.5 rounded-full bg-gradient-to-b from-[#1E2E5E] to-[#0D1633] border border-[#F5A623]/70 text-[10px] font-mono font-black tracking-[0.2em] text-[#F5A623] shadow-[0_0_12px_rgba(245,166,35,0.25)]">
                                    VS
                                  </span>
                                </div>

                                {/* Finalist B (from Right / SF2) */}
                                <div
                                  className={`flex items-center justify-between gap-2.5 p-2.5 rounded-xl border transition-all ${
                                    isFinalWinnerB
                                      ? 'bg-[#F5A623]/20 border-[#F5A623] shadow-[0_0_16px_rgba(245,166,35,0.2)]'
                                      : isFinalWinnerA
                                        ? 'bg-[#091024]/50 border-slate-800 opacity-55'
                                        : 'bg-[#091024]/75 border-slate-700/70 hover:border-[#F5A623]/50'
                                  }`}
                                >
                                  <div className="flex items-center gap-3 min-w-0">
                                    {isFinalTBD_B ? (
                                      <div className="w-9 h-9 rounded-full bg-slate-800 border border-[#F5A623]/60 text-slate-400 font-bold flex items-center justify-center text-xs flex-shrink-0">?</div>
                                    ) : (
                                      <div className="w-9 h-9 rounded-full border-2 border-[#F5A623] bg-[#0B1226] overflow-hidden flex-shrink-0 flex items-center justify-center shadow-[0_0_12px_rgba(245,166,35,0.3)]">
                                        <img
                                          src={`/api/drive-images?type=team&name=${encodeURIComponent(fin.teamB)}&v=1`}
                                          alt={fin.teamB}
                                          loading="lazy"
                                          className="w-full h-full object-cover"
                                          onError={(e: any) => { e.target.style.display = 'none'; }}
                                        />
                                      </div>
                                    )}
                                    <div className="flex flex-col min-w-0">
                                      <span className={`font-black text-xs leading-tight line-clamp-2 ${isFinalTBD_B ? 'italic text-slate-200 font-medium' : isFinalWinnerB ? 'text-[#F5A623]' : 'text-white'}`}>
                                        {fin.teamB} {isFinalWinnerB && '🏆'}
                                      </span>
                                      <span className="text-[9.5px] text-[#F5A623]/80 font-mono leading-tight mt-0.5">{fin.teamBLabel}</span>
                                    </div>
                                  </div>
                                  <span className={`font-mono tabular-nums font-black text-xs flex-shrink-0 px-2 py-1 rounded-lg ${
                                    hasFinalPlayed ? (isFinalWinnerB ? 'bg-[#F5A623] text-[#0B132B]' : 'bg-slate-800 text-slate-300') : 'bg-slate-900/90 text-slate-400 border border-slate-800'
                                  }`}>
                                    {hasFinalPlayed ? fin.scoreAndataB : '—'}
                                  </span>
                                </div>
                              </div>

                              {/* Championship Footer Strip */}
                              <div className="mt-4 pt-2.5 border-t border-[#F5A623]/25 flex items-center justify-between gap-2 text-[9.5px] font-mono">
                                <span className="inline-flex items-center gap-1.5 text-amber-200/90 font-bold">
                                  <span className="w-1.5 h-1.5 rounded-full bg-[#F5A623] animate-pulse"></span>
                                  YAS MARINA • R{fin.calendarRound ?? 23}
                                </span>
                                <span className="px-2 py-0.5 rounded-full bg-emerald-500/15 border border-emerald-500/40 font-black uppercase tracking-wider text-emerald-300 text-[9px]">
                                  GARA SECCA
                                </span>
                              </div>
                            </article>
                          </div>
                        </div>

                        {/* Column 4: SEMIFINALE 2 <- verso il centro */}
                        <div className="relative flex items-center">
                          <div className="w-6 h-0.5 bg-gradient-to-l from-[#F5A623]/55 via-[#F5A623] to-[#F5A623] flex-shrink-0" aria-hidden="true"></div>
                          {renderSemiFinalCard(sfRight)}
                          <div className="w-5 h-0.5 bg-[#F5A623]/55 flex-shrink-0 relative" aria-hidden="true">
                            <span className="absolute -right-1 top-1/2 -translate-y-1/2 w-2 h-2 rounded-full bg-[#F5A623]/80 shadow-[0_0_8px_rgba(245,166,35,0.7)]"></span>
                          </div>
                        </div>

                        {/* Column 5: QUARTI DESTRA (QF3 & QF4) */}
                        <div className="grid grid-rows-2 gap-5">
                          {rightQFs.map((qf, idx) => (
                            <div key={qf.id} className="relative flex items-center">
                              {/* Mirrored rounded golden bracket elbow merging QF3 & QF4 into SF2 */}
                              <div className="w-6 self-stretch relative flex-shrink-0" aria-hidden="true">
                                {idx === 0 ? (
                                  <div className="absolute left-0 right-0 top-1/2 -bottom-2.5 border-t-2 border-l-2 border-[#F5A623]/45 rounded-tl-xl"></div>
                                ) : (
                                  <div className="absolute left-0 right-0 -top-2.5 bottom-1/2 border-b-2 border-l-2 border-[#F5A623]/45 rounded-bl-xl"></div>
                                )}
                              </div>
                              {renderQuarterFinalCard(qf)}
                            </div>
                          ))}
                        </div>
                      </div>
                    </div>
                  );
                })()}
              </div>

              {/* Custom Gold Scrollbar Bar (visibile solo quando il tabellone è più largo del viewport) */}
              <div className={`mt-3 items-center space-x-2 px-1 relative z-10 ${bracketHasOverflow ? 'flex' : 'hidden'}`}>
                <button
                  type="button"
                  onClick={() => scrollBracketTo('left')}
                  aria-label="Scorri a sinistra"
                  className="text-[#F5A623] text-xs select-none p-1 flex-shrink-0 font-bold hover:text-amber-300 transition-colors"
                >
                  ◀
                </button>
                <div
                  onMouseDown={(e) => {
                    const scrollBoxEl = bracketScrollRef.current;
                    if (!scrollBoxEl) return;

                    const track = e.currentTarget;
                    const rect = track.getBoundingClientRect();
                    const startX = e.clientX;

                    const clickRatio = Math.max(0, Math.min(1, (startX - rect.left) / rect.width));
                    const maxScroll = scrollBoxEl.scrollWidth - scrollBoxEl.clientWidth;
                    scrollBoxEl.scrollLeft = clickRatio * maxScroll;
                    const initialScrollLeft = scrollBoxEl.scrollLeft;

                    const onMouseMove = (moveEvent: MouseEvent) => {
                      const deltaX = moveEvent.clientX - startX;
                      const scrollDelta = (deltaX / rect.width) * maxScroll;
                      scrollBoxEl.scrollLeft = initialScrollLeft + scrollDelta;
                    };

                    const onMouseUp = () => {
                      window.removeEventListener('mousemove', onMouseMove);
                      window.removeEventListener('mouseup', onMouseUp);
                    };

                    window.addEventListener('mousemove', onMouseMove);
                    window.addEventListener('mouseup', onMouseUp);
                  }}
                  className="flex-1 h-2 bg-[#F5A623]/20 rounded-full cursor-grab active:cursor-grabbing relative overflow-hidden select-none py-0.5"
                  title="Trascina la barra per scorrere il tabellone"
                >
                  <div
                    className="h-full bg-[#F5A623] rounded-full shadow-[0_0_10px_#F5A623] transition-all duration-75"
                    style={{
                      width: '40%',
                      marginLeft: '30%'
                    }}
                    id="finale-scroll-thumb"
                  ></div>
                </div>
                <button
                  type="button"
                  onClick={() => scrollBracketTo('right')}
                  aria-label="Scorri a destra"
                  className="text-[#F5A623] text-xs select-none p-1 flex-shrink-0 font-bold hover:text-amber-300 transition-colors"
                >
                  ▶
                </button>
              </div>
            </div>
          )}
        </div>

        <div className={activeTab === 'calendario' ? 'block' : 'hidden'}>
          <div className="mb-8 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div className="flex items-center gap-4">
              <div>
                <h2 className="text-3xl font-black text-[#F5A623] tracking-wider drop-shadow-sm">CALENDARIO UFFICIALE F1</h2>
                <p className="text-sm text-slate-400 mt-1 uppercase tracking-wide">Tutte le gare della stagione in corso</p>
              </div>
              <button
                onClick={fetchCalendar}
                disabled={calendarStatus === 'loading'}
                title="Sincronizza Calendario"
                className="p-2 rounded-full text-slate-400 hover:text-[#F5A623] hover:bg-[#1C2541] transition-all disabled:opacity-50 group focus:outline-none focus:ring-2 focus:ring-[#F5A623]/50 self-start mt-1"
              >
                <RefreshCw className={`h-5 w-5 sm:h-6 sm:w-6 ${calendarStatus === 'loading' ? 'animate-spin text-[#F5A623]' : 'group-hover:rotate-180 transition-transform duration-500'}`} />
              </button>
            </div>
          </div>

          {calendarStatus === 'error' && (
            <div className="mb-6 p-4 bg-red-900/50 border border-red-500 rounded-none text-red-200 text-sm">
              <p className="font-bold mb-1 tracking-wide">ERRORE DI SINCRONIZZAZIONE</p>
              <p>Impossibile caricare il calendario ufficiale F1 in questo momento.</p>
            </div>
          )}

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {calendarStatus === 'loading' && calendarData.length === 0 ? (
              <div className="col-span-full py-16 text-center text-[#F5A623]">
                <RefreshCw className="h-10 w-10 animate-spin mx-auto mb-4 opacity-80" />
                <p className="font-bold tracking-widest animate-pulse">CARICAMENTO CALENDARIO...</p>
              </div>
            ) : calendarData.length === 0 ? (
              <div className="col-span-full py-16 text-center text-slate-400 font-medium tracking-wide">
                NESSUN DATO DISPONIBILE. CLICCA SU &quot;AGGIORNA&quot;.
              </div>
            ) : (
              calendarData.map((race, idx) => {
                const raceDate = new Date(`${race.date}T${race.time || '00:00:00Z'}`);
                const isPast = raceDate < new Date();
                const isCupFinal = Number(race.round) === (PLAYOFF_BRACKET.final.calendarRound ?? 23);

                return (
                  <div key={idx} className={`bg-[#1C2541] rounded-none shadow-[0_8px_30px_rgba(0,0,0,0.5)] border ${isCupFinal ? 'border-[#F5A623] ring-1 ring-[#F5A623]/40 shadow-[0_0_25px_rgba(245,166,35,0.2)]' : isPast ? 'border-slate-700/50 opacity-70' : 'border-[#F5A623]/30'} overflow-hidden relative group hover:border-[#F5A623]/60 transition-colors`}>
                    {/* Decorative corners */}
                    <div className={`absolute top-0 left-0 w-3 h-3 border-t-2 border-l-2 ${isPast ? 'border-slate-600' : 'border-[#F5A623]'}`}></div>
                    <div className={`absolute top-0 right-0 w-3 h-3 border-t-2 border-r-2 ${isPast ? 'border-slate-600' : 'border-[#F5A623]'}`}></div>
                    <div className={`absolute bottom-0 left-0 w-3 h-3 border-b-2 border-l-2 ${isPast ? 'border-slate-600' : 'border-[#F5A623]'}`}></div>
                    <div className={`absolute bottom-0 right-0 w-3 h-3 border-b-2 border-r-2 ${isPast ? 'border-slate-600' : 'border-[#F5A623]'}`}></div>

                    <div className={`px-5 py-3 border-b ${isPast ? 'border-slate-700/50 bg-[#0B132B]/50' : 'border-[#F5A623]/30 bg-[#0B132B]'} flex justify-between items-center gap-2`}>
                      <div className="flex items-center gap-3">
                        <Image
                          src={`https://flagcdn.com/w40/${getCountryCode(race.Circuit.Location.country)}.png`}
                          alt={race.Circuit.Location.country}
                          width={24}
                          height={16}
                          className={`object-cover rounded-[2px] shadow-sm ${isPast ? 'opacity-50 grayscale' : ''}`}
                        />
                        <span className={`text-sm font-black tracking-widest ${isPast ? 'text-slate-500' : 'text-[#F5A623]'}`}>ROUND {race.round}</span>
                      </div>
                      <div className="flex items-center gap-1.5">
                        {isCupFinal && (
                          <span className="inline-flex items-center gap-1 text-[10px] font-mono font-black tracking-wider text-[#0B132B] bg-gradient-to-r from-[#F5A623] to-amber-300 px-2 py-0.5 rounded-full shadow-[0_0_12px_rgba(245,166,35,0.45)]">
                            <Trophy className="w-3 h-3" />
                            FINALE COPPA
                          </span>
                        )}
                        {isPast && <span className="text-xs font-bold text-slate-500 bg-slate-800 px-2 py-0.5 border border-slate-700">COMPLETATO</span>}
                      </div>
                    </div>

                    <div className="p-5">
                      <h3 className="text-xl font-black text-white tracking-wide mb-1 group-hover:text-[#F5A623] transition-colors">{race.raceName}</h3>
                      <p className="text-sm text-slate-400 font-medium mb-4">{race.Circuit.circuitName}</p>

                      <div className="flex items-center space-x-3 text-slate-300">
                        <div className={`p-2 rounded-full ${isPast ? 'bg-slate-800 text-slate-500' : 'bg-[#0B132B] text-[#F5A623]'}`}>
                          <Calendar className="h-5 w-5" />
                        </div>
                        <div>
                          <p className="text-xs font-bold text-slate-500 uppercase tracking-wider">Data Gara</p>
                          <p className="font-mono font-bold text-lg">
                            {raceDate.toLocaleDateString('it-IT', { day: '2-digit', month: 'short', year: 'numeric' })}
                          </p>
                        </div>
                      </div>

                      <div className="mt-4 pt-4 border-t border-slate-700/50 flex justify-between items-center">
                        <span className="text-xs font-bold text-slate-400 uppercase tracking-wider">{race.Circuit.Location.locality}, {race.Circuit.Location.country}</span>
                        <a href={race.url} target="_blank" rel="noopener noreferrer" className={`text-xs font-black tracking-wider flex items-center ${isPast ? 'text-slate-500 hover:text-slate-300' : 'text-[#F5A623] hover:text-white'} transition-colors`}>
                          INFO <ChevronRight className="h-3 w-3 ml-1" />
                        </a>
                      </div>
                    </div>
                  </div>
                );
              })
            )}
          </div>
        </div>

        <div className={activeTab === 'generale' ? 'block' : 'hidden'}>
          {syncResult?.isOffline && (
            <div className="mb-8 p-4 bg-blue-900/30 border border-blue-500/50 rounded-none text-blue-200 text-sm flex items-center gap-3">
              <div className="p-2 bg-blue-500 rounded-full text-blue-950">
                <RefreshCw className="h-4 w-4" />
              </div>
              <div>
                <p className="font-bold uppercase tracking-wider">Modalità Offline / Cache</p>
                <p className="opacity-80">Impossibile connettersi all&apos;API. Sto mostrando i dati salvati il {syncResult.lastUpdated ? new Date(syncResult.lastUpdated).toLocaleString('it-IT') : 'data sconosciuta'}.</p>
              </div>
            </div>
          )}

          {!syncResult?.aggregated && syncStatus === 'error' && (
            <div className="mb-8 p-6 bg-red-900/40 border-2 border-red-500 rounded-none shadow-[0_0_20px_rgba(239,68,68,0.2)]">
              <div className="flex items-start gap-4">
                <div className="p-3 bg-red-500 rounded-full text-red-950">
                  <Shield className="h-6 w-6" />
                </div>
                <div>
                  <h3 className="text-xl font-black text-red-500 tracking-wider uppercase mb-1">Configurazione Richiesta</h3>
                  <p className="text-red-200/80 text-sm leading-relaxed">
                    L&apos;applicazione non ha dati salvati e non riesce a connettersi all&apos;API di F1.
                    Assicurati che la variabile d&apos;ambiente <code className="bg-red-950/50 px-1.5 py-0.5 rounded border border-red-500/30">F1_API_COOKIE</code> sia configurata correttamente.
                  </p>
                </div>
              </div>
            </div>
          )}

          <div className="mb-8 md:mb-10 flex flex-col md:flex-row items-center justify-between gap-6">
            <div className="flex flex-col sm:flex-row items-center space-y-4 sm:space-y-0 sm:space-x-6 text-center sm:text-left">
              <div className="relative h-20 w-20 sm:h-24 sm:w-24 flex-shrink-0 flex items-center justify-center bg-[#1C2541] rounded-full border-2 border-[#F5A623]/50 overflow-hidden shadow-[0_0_25px_rgba(245,166,35,0.3)]">
                <Trophy className="h-8 w-8 sm:h-10 sm:w-10 text-[#F5A623] absolute z-0" />

                <Image
                  src={`/api/drive-images?type=league&name=${encodeURIComponent(syncResult?.leagueName || 'PISTON LEAGUE')}`}
                  alt="League Logo"
                  fill
                  sizes="(max-width: 640px) 80px, 96px"
                  className="object-cover relative z-10"
                  onError={(e) => {
                    // Se l'immagine della lega non viene trovata su Drive,
                    // nascondi l'elemento <img> per mostrare l'icona del trofeo sottostante.
                    const target = e.target as HTMLImageElement;
                    target.style.display = 'none';
                  }}
                />
              </div>
              <h2 className="text-2xl sm:text-3xl md:text-4xl lg:text-5xl font-black text-[#F5A623] tracking-wider drop-shadow-md uppercase max-w-full break-words">
                {syncResult?.leagueName || 'PISTON LEAGUE'}
              </h2>
            </div>
          </div>

          {syncStatus === 'error' && (
            <div className="mb-6 p-4 bg-red-900/50 border border-red-500 rounded-none text-red-200 text-sm">
              <p className="font-bold mb-1 tracking-wide">ERRORE DI SINCRONIZZAZIONE</p>
              <p>{syncResult?.error}</p>
            </div>
          )}

          {syncResult?.note && (
            <div className="mb-6 p-4 bg-yellow-900/30 border border-yellow-500/50 rounded-none text-yellow-200/80 text-sm">
              <p className="font-bold mb-1 tracking-wide text-yellow-500">INFORMAZIONE</p>
              <p>{syncResult.note}</p>
            </div>
          )}

          <div className="bg-[#1C2541] rounded-none shadow-[0_8px_30px_rgba(0,0,0,0.5)] border border-[#F5A623]/30 overflow-hidden max-w-4xl mx-auto relative">
            {/* Decorative corners */}
            <div className="absolute top-0 left-0 w-4 h-4 border-t-2 border-l-2 border-[#F5A623] z-30 pointer-events-none"></div>
            <div className="absolute top-0 right-0 w-4 h-4 border-t-2 border-r-2 border-[#F5A623] z-30 pointer-events-none"></div>
            <div className="absolute bottom-0 left-0 w-4 h-4 border-b-2 border-l-2 border-[#F5A623] z-30 pointer-events-none"></div>
            <div className="absolute bottom-0 right-0 w-4 h-4 border-b-2 border-r-2 border-[#F5A623] z-30 pointer-events-none"></div>

            {/* Table Header with Refresh Button */}
            <div className="flex justify-between items-center px-4 py-3 sm:px-6 sm:py-4 bg-[#0B132B] border-b border-[#F5A623]/30 relative z-20">
              <div className="flex items-center gap-2">
                <Trophy className="h-4 w-4 sm:h-5 sm:w-5 text-[#F5A623]" />
                <h3 className="text-[#F5A623] font-black tracking-widest text-xs sm:text-sm uppercase">Classifica Generale</h3>
              </div>
              <button
                onClick={() => handleSync(true)}
                disabled={syncStatus === 'loading'}
                title="Sincronizza Classifica"
                className="p-2 -mr-2 rounded-full text-slate-400 hover:text-[#F5A623] hover:bg-[#1C2541] transition-all disabled:opacity-50 group focus:outline-none focus:ring-2 focus:ring-[#F5A623]/50"
              >
                <RefreshCw className={`h-4 w-4 sm:h-5 sm:w-5 ${syncStatus === 'loading' ? 'animate-spin text-[#F5A623]' : 'group-hover:rotate-180 transition-transform duration-500'}`} />
              </button>
            </div>

            <div className="overflow-x-hidden sm:overflow-x-auto relative">
              <table className="w-full text-sm text-left text-slate-300 table-fixed sm:table-auto">
                <thead className="text-[10px] sm:text-xs text-slate-400 uppercase bg-[#1C2541] border-b border-slate-700/50 tracking-wider sticky top-0 z-20">
                  <tr>
                    <th scope="col" className="px-1 py-3 sm:px-6 sm:py-5 w-12 sm:w-20 text-center font-black">Pos</th>
                    <th scope="col" className="px-2 py-3 sm:px-6 sm:py-5 font-black">Utente</th>
                    <th scope="col" className="px-1 py-3 sm:px-4 sm:py-5 hidden md:table-cell text-center font-black">Boosters</th>
                    <th scope="col" className="px-1 py-3 sm:px-6 sm:py-5 w-20 sm:w-32 text-center font-black">Punteggio</th>
                  </tr>
                </thead>
                <tbody>
                  {syncStatus === 'loading' && realStandings.length === 0 ? (
                    <tr>
                      <td colSpan={4} className="px-6 py-16 text-center text-[#F5A623]">
                        <RefreshCw className="h-10 w-10 animate-spin mx-auto mb-4 opacity-80" />
                        <p className="font-bold tracking-widest animate-pulse text-sm">CARICAMENTO CLASSIFICA...</p>
                      </td>
                    </tr>
                  ) : realStandings.length === 0 ? (
                    <tr>
                      <td colSpan={4} className="px-6 py-16 text-center text-slate-400 font-medium tracking-wide text-sm">
                        NESSUN DATO DISPONIBILE. CLICCA SU &quot;AGGIORNA DATI&quot;.
                      </td>
                    </tr>
                  ) : (
                    realStandings.map((row, idx) => (
                      <tr key={idx} className="bg-[#1C2541] border-b border-[#F5A623]/10 hover:bg-[#2A365C] transition-colors group">
                        <td className="px-1 py-4 sm:px-6 sm:py-6 text-center font-medium">
                          <div className="flex items-center justify-center">
                            <span className={`inline-flex items-center justify-center w-8 h-8 sm:w-10 sm:h-10 rounded-full font-bold text-sm sm:text-base transition-all duration-300 ${(row.rank || row.pos) === 1 ? 'bg-gradient-to-br from-[#F5A623] to-[#D35400] text-white shadow-[0_0_15px_rgba(245,166,35,0.4)] ring-2 ring-[#F5A623]/50' : (row.rank || row.pos) === 2 ? 'bg-gradient-to-br from-slate-300 to-slate-500 text-white shadow-[0_0_15px_rgba(203,213,225,0.3)] ring-2 ring-slate-300/50' : (row.rank || row.pos) === 3 ? 'bg-gradient-to-br from-[#CD7F32] to-[#8B4513] text-white shadow-[0_0_15px_rgba(205,127,50,0.3)] ring-2 ring-[#CD7F32]/50' : 'bg-[#0B132B]/50 text-slate-400 border border-slate-700/50 group-hover:border-slate-500/50 group-hover:text-slate-300'}`}>
                              {row.rank || row.pos}
                            </span>
                          </div>
                        </td>
                        <td className="px-2 py-4 sm:px-6 sm:py-6 overflow-hidden">
                          <div className="flex items-center space-x-3">
                            {(() => {
                              const customInfo = getCustomTeamInfo(row.username, row.name);
                              const teamName = customInfo ? customInfo.name : (row.teams ? row.teams.map((t: any) => t.name).join(' & ') : row.name);
                              const logoUrl = `/api/drive-images?type=team&name=${encodeURIComponent(teamName)}`;

                              return (
                                <>
                                  <div className="relative flex-shrink-0 h-10 w-10 sm:h-12 sm:w-12 rounded-full overflow-hidden border-2 border-[#F5A623]/50 bg-[#0B132B] shadow-[0_0_10px_rgba(245,166,35,0.2)]">
                                    <Image
                                      src={logoUrl}
                                      alt={teamName}
                                      fill
                                      sizes="(max-width: 640px) 40px, 48px"
                                      className="object-cover"
                                      onError={(e) => {
                                        const target = e.target as HTMLImageElement;
                                        target.style.display = 'none';
                                      }}
                                    />
                                  </div>
                                  <div className="flex flex-col min-w-0 w-full justify-center">
                                    <span className="text-sm sm:text-base font-bold text-white tracking-wide group-hover:text-[#F5A623] transition-colors line-clamp-2 break-words">
                                      {teamName}
                                    </span>
                                  </div>
                                </>
                              );
                            })()}
                          </div>

                          {/* Boosters Mobile View (Sotto il nome su schermi piccoli) */}
                          <div className="md:hidden mt-3 flex flex-wrap gap-1.5 items-center">
                            {(() => {
                              const customInfo = getCustomTeamInfo(row.username, row.name);
                              const staticBoosters = customInfo?.boosters || {};

                              return BOOSTER_TYPES.map((booster) => {
                                const Icon = booster.icon;
                                const count = staticBoosters[booster.id] || 0;
                                const totalCount = count + (row.applied_booster === booster.id ? 1 : 0);
                                const isUsed = totalCount > 0;

                                return (
                                  <div
                                    key={booster.id}
                                    className={`relative flex items-center justify-center w-6 h-6 rounded-full border ${isUsed ? `${booster.border} ${booster.bg}` : 'border-slate-700 bg-slate-800/50 grayscale opacity-40'}`}
                                    title={`${booster.name}: ${totalCount}/2`}
                                  >
                                    <Icon className={`w-3.5 h-3.5 ${isUsed ? booster.color : 'text-slate-400'}`} />
                                    {totalCount > 1 && (
                                      <span className="absolute -top-1.5 -right-1.5 bg-[#F5A623] text-[#0B132B] text-[8px] font-black w-3.5 h-3.5 rounded-full flex items-center justify-center">
                                        {totalCount}
                                      </span>
                                    )}
                                  </div>
                                );
                              });
                            })()}
                          </div>
                        </td>

                        {/* Boosters Desktop View (Colonna separata su schermi grandi) */}
                        <td className="px-1 py-4 sm:px-4 sm:py-6 hidden md:table-cell align-middle">
                          <div className="flex gap-2 items-center justify-center">
                            {(() => {
                              const customInfo = getCustomTeamInfo(row.username, row.name);
                              const staticBoosters = customInfo?.boosters || {};

                              return BOOSTER_TYPES.map((booster) => {
                                const Icon = booster.icon;
                                const count = staticBoosters[booster.id] || 0;
                                const totalCount = count + (row.applied_booster === booster.id ? 1 : 0);
                                const isUsed = totalCount > 0;

                                return (
                                  <div
                                    key={booster.id}
                                    className={`relative flex items-center justify-center w-8 h-8 rounded-full border transition-all duration-300 ${isUsed ? `${booster.border} ${booster.bg} shadow-[0_0_8px_rgba(0,0,0,0.3)]` : 'border-slate-700 bg-slate-800/50 grayscale opacity-40 hover:opacity-60'}`}
                                    title={`${booster.name}: ${totalCount}/2`}
                                  >
                                    <Icon className={`w-4 h-4 ${isUsed ? booster.color : 'text-slate-400'}`} />
                                    {totalCount > 1 && (
                                      <span className="absolute -top-1.5 -right-1.5 bg-[#F5A623] text-[#0B132B] text-[10px] font-black w-4 h-4 rounded-full flex items-center justify-center shadow-sm">
                                        {totalCount}
                                      </span>
                                    )}
                                  </div>
                                );
                              });
                            })()}
                          </div>
                        </td>

                        <td className="px-1 py-4 sm:px-6 sm:py-6 text-center font-mono text-base sm:text-2xl font-black text-[#F5A623] drop-shadow-sm whitespace-nowrap align-middle">
                          <div className="flex flex-col items-center justify-center">
                            <span>{Math.round(row.totalScore)}</span>
                            {idx === 0 ? (
                              <span className="text-[10px] sm:text-xs font-mono font-bold text-amber-400 tracking-wider">LEADER</span>
                            ) : (
                              <span className="text-[10px] sm:text-xs font-mono font-bold text-rose-400">
                                ({Math.round(row.totalScore - (realStandings[0]?.totalScore || row.totalScore))})
                              </span>
                            )}
                          </div>
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      </main>

      {/* Bottom Navigation (Mobile) */}
      <nav className="md:hidden fixed bottom-0 left-0 right-0 bg-[#050A1F]/95 backdrop-blur-md border-t border-[#F5A623]/50 z-40 pb-[env(safe-area-inset-bottom)]">
        <div className="flex justify-around items-center h-16">
          <button
            onClick={() => setActiveTab('generale')}
            className={`flex flex-col items-center justify-center w-full h-full space-y-1 transition-colors ${activeTab === 'generale' ? 'text-[#F5A623]' : 'text-slate-400 hover:text-slate-200'}`}
          >
            <Users className="h-5 w-5" />
            <span className="text-[10px] font-bold tracking-wider">CLASSIFICA</span>
          </button>
          <button
            onClick={() => setActiveTab('coppa')}
            className={`flex flex-col items-center justify-center w-full h-full space-y-1 transition-colors ${activeTab === 'coppa' ? 'text-[#F5A623]' : 'text-slate-400 hover:text-slate-200'}`}
          >
            <Trophy className="h-5 w-5" />
            <span className="text-[10px] font-bold tracking-wider">COPPA</span>
          </button>
          <button
            onClick={() => setActiveTab('calendario')}
            className={`flex flex-col items-center justify-center w-full h-full space-y-1 transition-colors ${activeTab === 'calendario' ? 'text-[#F5A623]' : 'text-slate-400 hover:text-slate-200'}`}
          >
            <Calendar className="h-5 w-5" />
            <span className="text-[10px] font-bold tracking-wider">CALENDARIO</span>
          </button>
        </div>
      </nav>

    </div>
  );
}

export default function FantaF1Dashboard() {
  return (
    <Suspense fallback={
      <div className="min-h-screen bg-[#0B132B] flex flex-col items-center justify-center text-[#F5A623]">
        <RefreshCw className="h-10 w-10 animate-spin mb-4 opacity-80" />
        <p className="font-bold tracking-widest animate-pulse text-sm">CARICAMENTO...</p>
      </div>
    }>
      <DashboardContent />
    </Suspense>
  );
}
