import { loadMusicVolume, normalizeVolume, saveMusicVolume } from './settings';

const DATABASE = 'tidal-triad-user-music-v1';
const STORE = 'tracks';
const TRACK_KEY = 'custom-track';
const MAX_TRACK_BYTES = 25 * 1024 * 1024;

type StoredTrack = { blob: Blob; name: string };

function openDatabase(): Promise<IDBDatabase> {
  if (typeof indexedDB === 'undefined') return Promise.reject(new Error('Local music storage is unavailable in this browser.'));
  return new Promise((resolve, reject) => {
    const request = indexedDB.open(DATABASE, 1);
    request.onupgradeneeded = () => request.result.createObjectStore(STORE);
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(new Error('Could not open local music storage.'));
  });
}

async function readTrack(): Promise<StoredTrack | undefined> {
  const db = await openDatabase();
  return new Promise((resolve, reject) => {
    const request = db.transaction(STORE, 'readonly').objectStore(STORE).get(TRACK_KEY);
    request.onsuccess = () => resolve(request.result as StoredTrack | undefined);
    request.onerror = () => reject(new Error('Could not read the saved music track.'));
  });
}

async function writeTrack(track?: StoredTrack): Promise<void> {
  const db = await openDatabase();
  await new Promise<void>((resolve, reject) => {
    const transaction = db.transaction(STORE, 'readwrite');
    const store = transaction.objectStore(STORE);
    if (track) store.put(track, TRACK_KEY);
    else store.delete(TRACK_KEY);
    transaction.oncomplete = () => resolve();
    transaction.onerror = () => reject(new Error('Could not save your music. The browser may be out of storage space.'));
    transaction.onabort = () => reject(new Error('Could not save your music. The browser may be out of storage space.'));
  });
}

class UserMusic {
  private player: HTMLAudioElement | null = null;
  private objectUrl: string | null = null;
  private loaded = false;
  private muted = false;
  public volume = loadMusicVolume();
  public trackName: string | null = null;

  public get isPlaying(): boolean {
    return Boolean(this.player && !this.player.paused);
  }

  private getPlayer(): HTMLAudioElement {
    if (!this.player) {
      this.player = new Audio();
      this.player.loop = true;
      this.player.volume = this.volume;
      this.player.muted = this.muted;
    }
    return this.player;
  }

  private useTrack(track: StoredTrack | undefined): void {
    const player = this.getPlayer();
    player.pause();
    if (this.objectUrl) URL.revokeObjectURL(this.objectUrl);
    this.objectUrl = null;
    this.trackName = track?.name ?? null;
    if (track) {
      this.objectUrl = URL.createObjectURL(track.blob);
      player.src = this.objectUrl;
      player.load();
    } else {
      player.removeAttribute('src');
      player.load();
    }
    this.loaded = true;
  }

  public async loadTrack(): Promise<string | null> {
    if (!this.loaded) this.useTrack(await readTrack());
    return this.trackName;
  }

  public async setTrack(file: File): Promise<void> {
    if (!file.size || file.size > MAX_TRACK_BYTES) {
      throw new Error('Choose a music file smaller than 25 MB.');
    }
    if (!file.type.startsWith('audio/') && !/\.(mp3|ogg|wav|m4a|aac|flac|opus|webm)$/i.test(file.name)) {
      throw new Error('Choose a supported audio file (such as MP3, OGG, WAV, or M4A).');
    }
    const track = { blob: file, name: file.name };
    await writeTrack(track);
    this.useTrack(track);
  }

  public async clearTrack(): Promise<void> {
    await writeTrack();
    this.useTrack(undefined);
  }

  public setVolume(value: number): void {
    this.volume = normalizeVolume(value);
    if (this.player) this.player.volume = this.volume;
    saveMusicVolume(this.volume);
  }

  public setMuted(muted: boolean): void {
    this.muted = muted;
    if (this.player) this.player.muted = muted;
  }

  public async play(): Promise<void> {
    if (!this.loaded) await this.loadTrack();
    if (!this.trackName) return;
    await this.getPlayer().play();
  }

  public pause(): void {
    this.player?.pause();
  }
}

export const userMusic = new UserMusic();
export const MAX_USER_MUSIC_BYTES = MAX_TRACK_BYTES;
