'use client';

import React, { useMemo, useState } from 'react';
import Link from 'next/link';
import {
  Music,
  ExternalLink,
  Volume2,
  BookmarkPlus,
  Check,
  Sparkles,
  Headphones,
  Disc3,
} from 'lucide-react';
import {
  MUSIC_MOODS,
  CURATED_SPOTIFY_PLAYLISTS,
  BALKAN_SONGS_CATALOG,
} from '@/lib/musicData';
import { callCachedAI } from '@/lib/aiClient';
import { addWordToVault, recordActivity } from '@/lib/db';
import { speakText } from '@/lib/speech';
import { playCorrectSound, playPopSound } from '@/lib/soundEffects';
import DubroMascot from '@/components/DubroMascot';

export default function BalkanMusicSpotifyPage() {
  const [selectedMood, setSelectedMood] = useState('all');
  const [selectedLevel, setSelectedLevel] = useState('ALL');
  const [aiQuery, setAiQuery] = useState('');
  const [aiSongs, setAiSongs] = useState([]);
  const [loadingAi, setLoadingAi] = useState(false);
  const [aiError, setAiError] = useState(null);
  const [savedHooks, setSavedHooks] = useState({});

  const allSongs = useMemo(() => {
    const combined = [...aiSongs, ...BALKAN_SONGS_CATALOG];
    return combined.filter((s) => {
      if (selectedMood !== 'all' && s.mood && s.mood !== selectedMood) return false;
      if (selectedLevel !== 'ALL' && s.level !== selectedLevel) return false;
      return true;
    });
  }, [aiSongs, selectedMood, selectedLevel]);

  const askAiDj = async (e) => {
    e.preventDefault();
    if (!aiQuery.trim()) return;
    playPopSound();
    setLoadingAi(true);
    const res = await callCachedAI(
      '/api/ai/music',
      { moodOrTopic: aiQuery.trim() },
      { useCache: true }
    );
    setLoadingAi(false);
    if (res?.offlineFallback && res?.errorInfo) {
      setAiError(res.errorInfo);
      return;
    }
    setAiError(null);
    if (Array.isArray(res?.songs)) {
      setAiSongs(
        res.songs.map((s, i) => ({
          ...s,
          id: `ai-${Date.now()}-${i}`,
          mood: selectedMood === 'all' ? undefined : selectedMood,
        }))
      );
      playCorrectSound();
    }
  };

  const openInSpotify = (query) => {
    playPopSound();
    recordActivity({ xp: 5, readingMins: 1 });
    const encoded = encodeURIComponent(query);
    window.open(`https://open.spotify.com/search/${encoded}`, '_blank', 'noopener,noreferrer');
  };

  const openInYoutubeMusic = (query) => {
    playPopSound();
    const encoded = encodeURIComponent(query);
    window.open(`https://music.youtube.com/search?q=${encoded}`, '_blank', 'noopener,noreferrer');
  };

  const saveLyricToVault = async (song) => {
    await addWordToVault({
      hr: song.lyricHr,
      it: song.lyricIt,
      grammarTag: `${song.artist} · ${song.grammarTopic || song.level}`,
      category: 'Musica BCS',
      example: `${song.artist} — ${song.title}`,
    });
    playCorrectSound();
    setSavedHooks((prev) => ({ ...prev, [song.id]: true }));
  };

  return (
    <div className="space-y-4 max-w-full overflow-x-hidden">
      {/* Top Switcher Back to Podcast Studio */}
      <div className="grid grid-cols-2 gap-2">
        <Link
          href="/audio-walk"
          onClick={() => playPopSound()}
          className="btn-neutral min-h-[42px] py-2 text-xs"
        >
          <Headphones className="w-4 h-4 text-[#00C4B4]" /> Podcast AI Bilingue
        </Link>
        <div className="btn-spicy min-h-[42px] py-2 text-xs">
          <Music className="w-4 h-4" /> Musica & Spotify BCS
        </div>
      </div>

      {/* Hero Header */}
      <div className="p-4 rounded-3xl bg-gradient-to-br from-[#1DB954] to-[#028090] text-white border-b-[5px] border-[#015C68] flex items-center gap-3 shadow-lg">
        <DubroMascot mood="sunglasses" size={78} />
        <div className="min-w-0 flex-1">
          <span className="text-[10px] font-black uppercase bg-black/25 px-2.5 py-0.5 rounded-full">
            Spotify & Full Immersion · HR · SRB · BIH · MNE
          </span>
          <h1 className="text-lg font-black leading-tight mt-1">
            Jukebox Adriatico & Grammatica in Musica
          </h1>
          <p className="text-xs font-bold opacity-95 mt-0.5">
            Impara casi, clitici e slang con le canzoni vere più amate nei Balcani e aprile con 1 tap su Spotify!
          </p>
        </div>
      </div>

      {aiError && (
        <div className="p-3 rounded-2xl bg-[#FF5A36]/15 border-2 border-[#FF5A36] text-xs font-bold">
          <span className="font-black text-[#FF5A36] block">⚠️ {aiError.titleIt}</span>
          <span>{aiError.detailIt}</span>
        </div>
      )}

      {/* AI Balkan DJ Recommender */}
      <form onSubmit={askAiDj} className="card-surface p-4 space-y-2.5 border-2 border-[#1DB954]">
        <div className="flex items-center gap-2">
          <Disc3 className="w-5 h-5 text-[#1DB954] animate-spin" style={{ animationDuration: '5s' }} />
          <h2 className="text-sm font-black">AI DJ Balcanico (Chiedi Mood o Regola Grammaticale)</h2>
        </div>
        <input
          type="text"
          value={aiQuery}
          onChange={(e) => setAiQuery(e.target.value)}
          placeholder="Es: Canzoni rock nostalgiche per allenare il passato, o rap di Spalato..."
          className="duo-input text-xs"
        />
        <button
          type="submit"
          disabled={!aiQuery.trim() || loadingAi}
          className="w-full btn-green text-xs disabled:opacity-40"
        >
          <Sparkles className="w-4 h-4" />
          {loadingAi ? 'Il DJ sta cercando i brani migliori...' : 'Consigliami 3 Brani BCS su Misura'}
        </button>
      </form>

      {/* Curated 1-Tap Spotify Playlists */}
      <section className="space-y-2">
        <h3 className="text-xs font-black uppercase text-slate-400">
          Playlist Immersione Rapida su Spotify
        </h3>
        <div className="grid grid-cols-2 gap-2">
          {CURATED_SPOTIFY_PLAYLISTS.map((pl) => (
            <button
              key={pl.id}
              onClick={() => openInSpotify(pl.spotifySearch)}
              className="card-surface p-3 text-left space-y-1.5 hover:border-[#1DB954] active:translate-y-[2px] transition-all flex flex-col justify-between"
            >
              <div>
                <span className="inline-block px-2 py-0.5 rounded-md bg-[#1DB954]/15 text-[#15803D] dark:text-[#4ADE80] text-[10px] font-black">
                  Spotify · {pl.region}
                </span>
                <h4 className="text-xs font-black leading-snug mt-1">{pl.title}</h4>
                <p className="text-[10px] font-bold text-slate-500 line-clamp-2 mt-0.5">
                  {pl.description}
                </p>
              </div>
              <span className="text-[10px] font-black text-[#1DB954] flex items-center gap-1 pt-1">
                Apri su Spotify <ExternalLink className="w-3 h-3" />
              </span>
            </button>
          ))}
        </div>
      </section>

      {/* Mood & Level Filters (Wrapped, Zero Overflow) */}
      <section className="space-y-2">
        <div className="flex flex-wrap gap-1.5">
          {MUSIC_MOODS.map((m) => (
            <button
              key={m.id}
              onClick={() => {
                playPopSound();
                setSelectedMood(m.id);
              }}
              className={`px-3 py-1.5 rounded-full text-[11px] font-black transition-all ${
                selectedMood === m.id
                  ? 'bg-[#0F172A] text-white dark:bg-white dark:text-[#0F172A]'
                  : 'bg-white dark:bg-[#16213E] border border-slate-200 dark:border-slate-700'
              }`}
            >
              {m.label}
            </button>
          ))}
        </div>

        <div className="grid grid-cols-5 gap-1.5">
          {['ALL', 'A1', 'A2', 'B1', 'B2'].map((lv) => (
            <button
              key={lv}
              onClick={() => {
                playPopSound();
                setSelectedLevel(lv);
              }}
              className={`py-1.5 rounded-xl text-[11px] font-black border-2 ${
                selectedLevel === lv
                  ? 'bg-[#1CB0F6] text-white border-[#1180B5]'
                  : 'bg-white dark:bg-[#16213E] border-slate-200 dark:border-slate-700'
              }`}
            >
              {lv === 'ALL' ? 'Tutti' : lv}
            </button>
          ))}
        </div>
      </section>

      {/* Song Cards with Lyric Grammar Breakdown & 1-Tap Spotify Launch */}
      <section className="space-y-3">
        {allSongs.map((song) => (
          <div key={song.id} className="card-surface p-4 space-y-3">
            <div className="flex items-start justify-between gap-2">
              <div className="min-w-0">
                <div className="flex flex-wrap items-center gap-1.5 mb-1">
                  <span className="px-2 py-0.5 rounded-full bg-[#00C4B4]/15 text-[#00A896] text-[10px] font-black">
                    {song.level} · {song.region}
                  </span>
                  <span className="text-[10px] font-extrabold text-slate-400">
                    {song.moodLabel}
                  </span>
                </div>
                <h3 className="text-base font-black leading-tight">
                  {song.title}{' '}
                  <span className="text-slate-500 font-extrabold">— {song.artist}</span>
                </h3>
              </div>

              <button
                onClick={() => saveLyricToVault(song)}
                className="p-2 rounded-xl bg-slate-100 dark:bg-slate-800 text-[#58CC02] shrink-0"
                title="Salva verso nel Vault"
              >
                {savedHooks[song.id] ? (
                  <Check className="w-4 h-4" />
                ) : (
                  <BookmarkPlus className="w-4 h-4" />
                )}
              </button>
            </div>

            {/* Highlighted Lyric Hook + Audio */}
            <div className="p-3 rounded-2xl bg-slate-50 dark:bg-slate-800/80 space-y-1">
              <div className="flex items-start justify-between gap-2">
                <p className="text-sm font-black italic text-[#0F172A] dark:text-white">
                  "🎵 {song.lyricHr}"
                </p>
                <button
                  onClick={() => speakText(song.lyricHr, { lang: 'hr-HR', rate: 0.88 })}
                  className="p-1.5 rounded-xl bg-[#00C4B4] text-white shrink-0"
                  title="Ascolta pronuncia del verso"
                >
                  <Volume2 className="w-4 h-4" />
                </button>
              </div>
              <p className="text-xs font-bold text-slate-500">🇮🇹 "{song.lyricIt}"</p>
            </div>

            {/* Grammar Breakdown of the Song */}
            <div className="p-2.5 rounded-2xl bg-[#FFC800]/15 text-xs font-bold leading-relaxed">
              <span className="font-black text-[#B45309] dark:text-[#FFC800] block">
                📐 Focus: {song.grammarTopic}
              </span>
              {song.grammarNoteIt}
            </div>

            {/* 1-Tap Open in Spotify & YouTube Music */}
            <div className="grid grid-cols-2 gap-2">
              <button
                onClick={() => openInSpotify(song.spotifyQuery || `${song.artist} ${song.title}`)}
                className="py-2.5 px-3 rounded-2xl bg-[#1DB954] text-white font-black text-xs border-b-4 border-[#15803D] active:translate-y-[2px] flex items-center justify-center gap-1.5"
              >
                <ExternalLink className="w-3.5 h-3.5" /> Ascolta su Spotify
              </button>
              <button
                onClick={() =>
                  openInYoutubeMusic(song.spotifyQuery || `${song.artist} ${song.title}`)
                }
                className="btn-neutral min-h-[40px] py-2 text-xs"
              >
                YouTube Music
              </button>
            </div>
          </div>
        ))}
      </section>
    </div>
  );
}
