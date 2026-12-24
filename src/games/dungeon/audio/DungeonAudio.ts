import { EnemyKind } from '../core/Types.js';

export type DungeonSfxKey =
  | 'hit_slug'
  | 'hit_skeleton'
  | 'hit_wizard'
  | 'hit_boss'
  | 'hit_crate'
  | 'break_crate'
  | 'next_floor'
  | 'heal'
  | 'sword'
  | 'shield'
  | 'stairs'
  | 'damage';

const SFX_FILES: Record<DungeonSfxKey, string> = {
  hit_slug: './media/hit_the_slug.flac',
  hit_skeleton: './media/hit_the_skeleton.flac',
  hit_wizard: './media/hit_the_wizard.flac',
  hit_boss: './media/hit_boss.flac',
  hit_crate: './media/hit_the_chest.flac',
  break_crate: './media/blame_the_chest.flac',
  next_floor: './media/open_the_door_to_next_floor.flac',
  heal: './media/magical_chime.flac',
  sword: './media/sword.flac',
  shield: './media/shield.flac',
  stairs: './media/stairs.flac',
  damage: './media/damage.flac'
};

export class DungeonAudio {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private musicGain: GainNode | null = null;
  private sfxGain: GainNode | null = null;
  private sfxBuffers: Map<DungeonSfxKey, AudioBuffer> = new Map();
  private musicBuffers: Map<string, AudioBuffer> = new Map();
  private musicTracks: string[] = [];
  private tracksDiscoveryPromise: Promise<void> | null = null;
  private currentMusicSource: AudioBufferSourceNode | null = null;
  private currentMusicGain: GainNode | null = null;
  private currentTrackUrl: string = '';
  private usedMusicTracks: Set<string> = new Set();
  private readonly musicDir: string = './media/levels';
  private muted: boolean = false;
  private destroyed: boolean = false;
  private musicLoadToken: number = 0;

  constructor() {
    this.muted = localStorage.getItem('dungeon_muted') === '1';
  }

  private async discoverMusicTracks(): Promise<void> {
    if (this.musicTracks.length > 0) {
      return;
    }
    if (this.tracksDiscoveryPromise) {
      return this.tracksDiscoveryPromise;
    }
    this.tracksDiscoveryPromise = (async () => {
      try {
        const token = localStorage.getItem('arcade_session_id');
        const headers: Record<string, string> = {};
        if (token) {
          headers['Authorization'] = `Bearer ${token}`;
        }
        const response = await fetch('/api/dungeon/tracks', {
          headers,
          cache: 'no-store'
        });
        if (response.ok) {
          const payload = (await response.json()) as {
            success?: boolean;
            data?: { tracks?: string[] };
          };
          const list = payload.data?.tracks ?? [];
          if (list.length > 0) {
            this.musicTracks = list.map(name => `${this.musicDir}/${encodeURIComponent(name)}`);
            return;
          }
        }
      } catch {
      }
      const fallback: string[] = [];
      for (let i = 1; i <= 10; i++) {
        const url = `${this.musicDir}/level${i}.flac`;
        const controller = new AbortController();
        try {
          const res = await fetch(url, { cache: 'no-store', signal: controller.signal });
          controller.abort();
          if (!res.ok) {
            break;
          }
          fallback.push(url);
        } catch {
          break;
        }
      }
      this.musicTracks = fallback;
    })();
    try {
      await this.tracksDiscoveryPromise;
    } finally {
      this.tracksDiscoveryPromise = null;
    }
  }

  public resetMusicHistory(): void {
    this.usedMusicTracks.clear();
  }

  private async pickNextTrack(): Promise<string | null> {
    await this.discoverMusicTracks();
    if (this.musicTracks.length === 0) {
      return null;
    }
    let candidates = this.musicTracks.filter(url => !this.usedMusicTracks.has(url));
    if (candidates.length === 0) {
      this.usedMusicTracks.clear();
      candidates = this.musicTracks.filter(
        url => url !== this.currentTrackUrl || this.musicTracks.length === 1
      );
    }
    const chosen = candidates[Math.floor(Math.random() * candidates.length)];
    this.usedMusicTracks.add(chosen);
    return chosen;
  }

  public init(): void {
    if (!this.ctx) {
      const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      this.ctx = new AudioCtx();
      this.masterGain = this.ctx.createGain();
      this.masterGain.gain.value = this.muted ? 0 : 1;
      this.masterGain.connect(this.ctx.destination);
      this.musicGain = this.ctx.createGain();
      this.musicGain.gain.value = 0.42;
      this.musicGain.connect(this.masterGain);
      this.sfxGain = this.ctx.createGain();
      this.sfxGain.gain.value = 0.85;
      this.sfxGain.connect(this.masterGain);
      const unlock = (): void => {
        if (this.ctx && this.ctx.state === 'suspended' && !this.destroyed) {
          void this.ctx.resume();
        }
        window.removeEventListener('pointerdown', unlock, true);
        window.removeEventListener('keydown', unlock, true);
      };
      window.addEventListener('pointerdown', unlock, true);
      window.addEventListener('keydown', unlock, true);
    }
    if (this.ctx.state === 'suspended') {
      void this.ctx.resume();
    }
    void this.preloadSfx();
  }

  public isMuted(): boolean {
    return this.muted;
  }

  public toggleMute(): boolean {
    this.muted = !this.muted;
    localStorage.setItem('dungeon_muted', this.muted ? '1' : '0');
    if (this.ctx && this.masterGain) {
      this.masterGain.gain.setTargetAtTime(this.muted ? 0 : 1, this.ctx.currentTime, 0.04);
    }
    return this.muted;
  }

  public setPaused(paused: boolean): void {
    if (!this.ctx) {
      return;
    }
    if (paused && this.ctx.state === 'running') {
      void this.ctx.suspend();
    } else if (!paused && this.ctx.state === 'suspended') {
      void this.ctx.resume();
    }
  }

  public playEnemyHit(kind: EnemyKind): void {
    if (kind === 'SLIME') {
      this.playSfx('hit_slug');
    } else if (kind === 'SKELETON') {
      this.playSfx('hit_skeleton');
    } else if (kind === 'MAGE' || kind === 'GHOST') {
      this.playSfx('hit_wizard');
    } else if (kind === 'DEMON') {
      this.playSfx('break_crate');
    } else {
      this.playSfx('hit_boss');
    }
  }

  public playSfx(key: DungeonSfxKey, volume: number = 1, lowpassHz?: number): void {
    this.init();
    if (!this.ctx || !this.sfxGain || this.muted) {
      return;
    }
    const buffer = this.sfxBuffers.get(key);
    if (!buffer) {
      return;
    }
    const source = this.ctx.createBufferSource();
    source.buffer = buffer;
    source.playbackRate.value = 0.96 + Math.random() * 0.08;
    const gain = this.ctx.createGain();
    gain.gain.value = Math.max(0, volume);
    if (lowpassHz && lowpassHz > 0) {
      const filter = this.ctx.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.value = lowpassHz;
      source.connect(filter);
      filter.connect(gain);
    } else {
      source.connect(gain);
    }
    gain.connect(this.sfxGain);
    source.start(0);
  }

  public async playFloorMusic(floor: number, fadeInSec: number = 1.0): Promise<void> {
    void floor;
    this.init();
    const token = ++this.musicLoadToken;
    const trackUrl = await this.pickNextTrack();
    if (!trackUrl || this.destroyed || token !== this.musicLoadToken) {
      return;
    }
    this.currentTrackUrl = trackUrl;
    const buffer = await this.loadMusicBuffer(trackUrl);
    if (!buffer || this.destroyed || token !== this.musicLoadToken || !this.ctx || !this.musicGain) {
      return;
    }
    this.stopCurrentMusic(0.5);
    if (this.ctx.state === 'suspended') {
      void this.ctx.resume();
    }
    const now = this.ctx.currentTime;
    const fadeGain = this.ctx.createGain();
    fadeGain.gain.setValueAtTime(0.001, now);
    fadeGain.gain.linearRampToValueAtTime(1, now + Math.max(0.05, fadeInSec));
    fadeGain.connect(this.musicGain);
    const source = this.ctx.createBufferSource();
    source.buffer = buffer;
    source.loop = true;
    source.connect(fadeGain);
    source.start(0);
    this.currentMusicSource = source;
    this.currentMusicGain = fadeGain;
  }

  public destroy(): void {
    this.destroyed = true;
    this.musicLoadToken += 1;
    this.stopCurrentMusic(0);
    if (this.ctx) {
      void this.ctx.close();
      this.ctx = null;
    }
    this.sfxBuffers.clear();
    this.musicBuffers.clear();
  }

  private stopCurrentMusic(fadeSec: number): void {
    if (!this.currentMusicSource || !this.currentMusicGain || !this.ctx) {
      return;
    }
    const source = this.currentMusicSource;
    const gain = this.currentMusicGain;
    this.currentMusicSource = null;
    this.currentMusicGain = null;
    if (fadeSec <= 0) {
      try {
        source.stop();
      } catch {
      }
      return;
    }
    const now = this.ctx.currentTime;
    gain.gain.cancelScheduledValues(now);
    gain.gain.setValueAtTime(Math.max(0.0001, gain.gain.value), now);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + fadeSec);
    window.setTimeout(() => {
      try {
        source.stop();
      } catch {
      }
    }, Math.ceil(fadeSec * 1000) + 50);
  }

  private async preloadSfx(): Promise<void> {
    if (!this.ctx) {
      return;
    }
    const entries = Object.entries(SFX_FILES) as [DungeonSfxKey, string][];
    await Promise.all(
      entries.map(async ([key, url]) => {
        if (this.sfxBuffers.has(key) || !this.ctx) {
          return;
        }
        try {
          const response = await fetch(url);
          const data = await response.arrayBuffer();
          if (this.ctx && !this.destroyed) {
            const decoded = await this.ctx.decodeAudioData(data);
            this.sfxBuffers.set(key, decoded);
          }
        } catch {
        }
      })
    );
  }

  public fadeOutMusic(durationSec: number = 0.7): void {
    this.musicLoadToken += 1;
    this.stopCurrentMusic(durationSec);
  }

  private async loadMusicBuffer(trackUrl: string): Promise<AudioBuffer | null> {
    const cached = this.musicBuffers.get(trackUrl);
    if (cached) {
      return cached;
    }
    if (!this.ctx) {
      return null;
    }
    try {
      const response = await fetch(trackUrl);
      const data = await response.arrayBuffer();
      if (!this.ctx || this.destroyed) {
        return null;
      }
      const decoded = await this.ctx.decodeAudioData(data);
      this.musicBuffers.set(trackUrl, decoded);
      return decoded;
    } catch {
      return null;
    }
  }
}
