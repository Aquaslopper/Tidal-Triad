import { useEffect, useRef, useState } from 'react';
import { sound } from '../game/sound';
import { userMusic } from '../game/music';
import { crtEnabled, effectsEnabled, setCrtEnabled, setEffectsEnabled } from '../game/effects';
import { parseBackup, serializeBackup, type Save } from '../game/store';
import GameBackground from './GameBackground';

interface Props {
  save: Save;
  onLoad: (save: Save) => boolean;
  onBack: () => void;
}

const AUDIO_MIME_TYPES: Record<string, string> = {
  mp3: 'audio/mpeg', ogg: 'audio/ogg', wav: 'audio/wav', m4a: 'audio/mp4',
  aac: 'audio/aac', flac: 'audio/flac', opus: 'audio/opus', webm: 'audio/webm',
};

export default function OptionsScreen({ save, onLoad, onBack }: Props) {
  const [volume, setVolume] = useState(sound.volume);
  const [musicVolume, setMusicVolume] = useState(userMusic.volume);
  const [muted, setMuted] = useState(sound.muted);
  const [trackName, setTrackName] = useState(userMusic.trackName);
  const [musicPlaying, setMusicPlaying] = useState(userMusic.isPlaying);
  const [fullscreen, setFullscreen] = useState(Boolean(document.fullscreenElement));
  const [effects, setEffects] = useState(effectsEnabled);
  const [crt, setCrt] = useState(crtEnabled);
  const [status, setStatus] = useState('');
  const musicInput = useRef<HTMLInputElement>(null);
  const backupInput = useRef<HTMLInputElement>(null);

  useEffect(() => {
    const syncFullscreen = () => setFullscreen(Boolean(document.fullscreenElement));
    document.addEventListener('fullscreenchange', syncFullscreen);
    void userMusic.loadTrack().then(setTrackName).catch((error: unknown) => {
      setStatus(error instanceof Error ? error.message : 'Could not load your saved music.');
    });
    return () => document.removeEventListener('fullscreenchange', syncFullscreen);
  }, []);

  const toggleFullscreen = async () => {
    try {
      if (document.fullscreenElement) await document.exitFullscreen();
      else if (document.documentElement.requestFullscreen) await document.documentElement.requestFullscreen();
      else throw new Error('Fullscreen is not available in this window.');
      setStatus('');
    } catch {
      setStatus('Could not change fullscreen. Your browser or window may not support it.');
    }
  };

  const selectMusicFile = async (file: Blob, name: string) => {
    await userMusic.setTrack(file, name);
    setTrackName(name);
    setStatus('Music saved on this device. Press Play to start it.');
  };

  const chooseMusic = async () => {
    if (!window.electronAPI) {
      musicInput.current?.click();
      return;
    }
    try {
      const selected = await window.electronAPI.selectMusic();
      if (!selected) return;
      const extension = selected.name.split('.').pop()?.toLowerCase() ?? '';
      const bytes = Uint8Array.from(atob(selected.data), (character) => character.charCodeAt(0));
      await selectMusicFile(new Blob([bytes], { type: AUDIO_MIME_TYPES[extension] ?? 'application/octet-stream' }), selected.name);
    } catch (error) {
      setStatus(error instanceof Error ? error.message : 'Could not save this music file.');
    }
  };

  const selectBrowserMusic = async (file: File | undefined) => {
    if (!file) return;
    try {
      await selectMusicFile(file, file.name);
    } catch (error) {
      setStatus(error instanceof Error ? error.message : 'Could not save this music file.');
    } finally {
      if (musicInput.current) musicInput.current.value = '';
    }
  };

  const toggleMusic = async () => {
    if (userMusic.isPlaying) {
      userMusic.pause();
      setMusicPlaying(false);
      return;
    }
    try {
      await userMusic.play();
      setMusicPlaying(userMusic.isPlaying);
      setStatus(userMusic.trackName ? '' : 'Choose a music file first.');
    } catch {
      setStatus('Playback was blocked or the file could not be played. Press Play again or choose another audio file.');
      setMusicPlaying(false);
    }
  };

  const removeMusic = async () => {
    try {
      await userMusic.clearTrack();
      setTrackName(null);
      setMusicPlaying(false);
      setStatus('Custom music removed from this device.');
    } catch (error) {
      setStatus(error instanceof Error ? error.message : 'Could not remove the saved music.');
    }
  };

  const exportSave = () => {
    try {
      const url = URL.createObjectURL(new Blob([serializeBackup(save)], { type: 'application/json' }));
      const link = document.createElement('a');
      link.href = url;
      link.download = 'tidal-triad-save.json';
      document.body.appendChild(link);
      link.click();
      link.remove();
      window.setTimeout(() => URL.revokeObjectURL(url), 1000);
      setStatus('Save backup download started. Keep it somewhere safe.');
    } catch {
      setStatus('Could not export the save in this window.');
    }
  };

  const importSave = async (file: File | undefined) => {
    if (!file) return;
    try {
      if (file.size > 1024 * 1024) throw new Error('Save files must be smaller than 1 MB.');
      const restored = parseBackup(await file.text());
      if (!window.confirm('Load this backup? It will replace your current cards and progress.')) {
        setStatus('Load cancelled. Your current progress is unchanged.');
        return;
      }
      if (!onLoad(restored)) throw new Error('Could not write the save. Your current progress is unchanged.');
      setStatus('Backup loaded. Your cards and progress have been restored.');
    } catch (error) {
      setStatus(error instanceof Error ? error.message : 'Could not read the save file.');
    } finally {
      if (backupInput.current) backupInput.current.value = '';
    }
  };

  return (
    <div className="ps2-screen fade-in">
      <GameBackground theme="beach" />
      <div className="relative z-20 h-full overflow-y-auto p-4 sm:p-6 flex items-start sm:items-center justify-center">
        <section className="win w-full max-w-2xl p-5 sm:p-7 my-auto border-4 border-amber-300 shadow-xl" aria-labelledby="options-title">
          <div className="flex items-center justify-between gap-4 border-b border-sky-200/30 pb-4">
            <div>
              <p className="text-xs uppercase tracking-[0.2em] text-cyan-200">Memory card &amp; settings</p>
              <h1 id="options-title" className="ps2-title text-3xl sm:text-4xl text-amber-200">Options</h1>
            </div>
            <button className="btn btn-blue text-xs sm:text-sm" onClick={() => { sound.cancel(); onBack(); }}>Back</button>
          </div>

          <div className="mt-5 space-y-5">
            <div className="rounded border border-sky-200/30 bg-black/20 p-4">
              <div className="flex items-baseline justify-between gap-3">
                <label htmlFor="master-volume" className="font-serif font-bold text-lg text-white">Master Volume</label>
                <output htmlFor="master-volume" className="text-amber-200 font-bold tabular-nums">{Math.round(volume * 100)}%</output>
              </div>
              <div className="flex items-center justify-between gap-3 mt-1">
                <p className="text-xs text-cyan-100">Controls sound effects and ocean surf together.</p>
                <button type="button" className="text-xs underline text-amber-200 whitespace-nowrap" aria-pressed={!muted}
                  onClick={() => {
                    const nextMuted = sound.toggleMute();
                    userMusic.setMuted(nextMuted);
                    setMuted(nextMuted);
                  }}>{muted ? 'Sound Off' : 'Sound On'}</button>
              </div>
              <input id="master-volume" type="range" min="0" max="100" step="1" value={Math.round(volume * 100)}
                className="w-full mt-4 accent-amber-300 cursor-pointer"
                onChange={(event) => {
                  const next = Number(event.target.value) / 100;
                  sound.setVolume(next);
                  setVolume(next);
                }} />
            </div>

            <div className="rounded border border-sky-200/30 bg-black/20 p-4">
              <div className="flex items-baseline justify-between gap-3">
                <label htmlFor="music-volume" className="font-serif font-bold text-lg text-white">Music Volume</label>
                <output htmlFor="music-volume" className="text-amber-200 font-bold tabular-nums">{Math.round(musicVolume * 100)}%</output>
              </div>
              <p className="text-xs text-cyan-100 mt-1">Choose your own audio file (up to 25 MB). It is stored locally on this device and loops during play.</p>
              <input id="music-volume" type="range" min="0" max="100" step="1" value={Math.round(musicVolume * 100)}
                className="w-full mt-3 accent-amber-300 cursor-pointer"
                onChange={(event) => {
                  const next = Number(event.target.value) / 100;
                  userMusic.setVolume(next);
                  setMusicVolume(next);
                }} />
              <div className="mt-3 flex flex-wrap items-center gap-3">
                <button type="button" className="btn btn-blue text-xs" onClick={() => { void chooseMusic(); }}>
                  {trackName ? 'Choose Music' : 'Add Music'}
                </button>
                <input ref={musicInput} type="file" accept="audio/*,.mp3,.ogg,.wav,.m4a,.aac,.flac,.opus,.webm" className="hidden" tabIndex={-1}
                  onChange={(event) => { void selectBrowserMusic(event.target.files?.[0]); }} />
                <button type="button" className="btn text-xs" onClick={() => { void toggleMusic(); }} disabled={!trackName}>
                  {musicPlaying ? 'Pause' : 'Play'}
                </button>
                {trackName && <span className="min-w-0 flex-1 truncate text-xs text-cyan-100" title={trackName}>{trackName}</span>}
                {trackName && <button type="button" className="text-xs underline text-amber-200" onClick={() => { void removeMusic(); }}>Remove</button>}
              </div>
            </div>

            <div className="rounded border border-sky-200/30 bg-black/20 p-4 flex flex-wrap items-center justify-between gap-3">
              <div>
                <h2 className="font-serif font-bold text-lg text-white">Burst &amp; Text Effects</h2>
                <p className="text-xs text-cyan-100 mt-1">
                  {effects
                    ? 'Pyrefly bursts on captures and typewriter dialogue are on.'
                    : 'Effects are off: captures use a static glow and dialogue appears at once.'}
                </p>
              </div>
              <button
                className="btn btn-blue text-xs"
                aria-pressed={effects}
                onClick={() => {
                  const next = !effects;
                  setEffectsEnabled(next);
                  setEffects(next);
                  sound.select();
                }}
              >
                {effects ? 'Effects On' : 'Effects Off'}
              </button>
            </div>

            <div className="rounded border border-sky-200/30 bg-black/20 p-4 flex flex-wrap items-center justify-between gap-3">
              <div>
                <h2 className="font-serif font-bold text-lg text-white">Display</h2>
                <p className="text-xs text-cyan-100 mt-1">{fullscreen ? 'Fullscreen is on. Press Escape to exit.' : 'Play in a window or fill the screen.'}</p>
              </div>
              <button className="btn btn-blue text-xs" onClick={toggleFullscreen} aria-pressed={fullscreen}>
                {fullscreen ? 'Exit Fullscreen' : 'Fullscreen'}
              </button>
            </div>

            <div className="rounded border border-sky-200/30 bg-black/20 p-4 flex flex-wrap items-center justify-between gap-3">
              <div>
                <h2 className="font-serif font-bold text-lg text-white">CRT Overlay</h2>
                <p className="text-xs text-cyan-100 mt-1">
                  {crt
                    ? 'Retro scanlines and screen vignette are on.'
                    : 'Scanlines and screen vignette are hidden.'}
                </p>
              </div>
              <button
                className="btn btn-blue text-xs"
                aria-pressed={crt}
                onClick={() => {
                  const next = !crt;
                  setCrtEnabled(next);
                  setCrt(next);
                  sound.select();
                }}
              >
                {crt ? 'CRT On' : 'CRT Off'}
              </button>
            </div>

            <div className="rounded border border-sky-200/30 bg-black/20 p-4">
              <h2 className="font-serif font-bold text-lg text-white">Memory Card</h2>
              <p className="text-xs text-cyan-100 mt-1 leading-relaxed">Progress saves automatically. Export a backup or load one to replace the current save.</p>
              <div className="flex flex-wrap gap-4 mt-4">
                <button className="btn text-xs" onClick={exportSave}>Export Save</button>
                <button className="btn btn-blue text-xs" onClick={() => backupInput.current?.click()}>Load Backup</button>
                <input ref={backupInput} type="file" accept=".json,application/json" className="hidden" tabIndex={-1}
                  onChange={(event) => { void importSave(event.target.files?.[0]); }} />
              </div>
            </div>
          </div>
          <p className="min-h-5 mt-4 text-sm text-amber-200" role="status" aria-live="polite">{status}</p>
        </section>
      </div>
    </div>
  );
}
