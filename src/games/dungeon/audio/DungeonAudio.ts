import { PortalMusicOptions, PortalMusicPlayer } from '../../../core/audio/PortalMusicPlayer.js';
import { EnemyKind } from '../core/Types.js';

export type DungeonSfxKey =
  | 'hit_slug'
  | 'hit_skeleton'
  | 'hit_wizard'
  | 'hit_ghost'
  | 'hit_demon'
  | 'hit_boss'
  | 'hit_crate'
  | 'break_crate'
  | 'next_floor'
  | 'key_floor'
  | 'key_inner_door'
  | 'key_theft'
  | 'open_inner_door'
  | 'open_secret_room'
  | 'kick_grate'
  | 'trying_door'
  | 'mage_shot'
  | 'rockfall'
  | 'heal'
  | 'poison'
  | 'sword'
  | 'cursed_sword'
  | 'shield'
  | 'rusty_shield'
  | 'stairs'
  | 'damage'
  | 'hero_death';

const SFX_FILES: Record<DungeonSfxKey, string> = {
  hit_slug: './media/hit_the_slug.flac',
  hit_skeleton: './media/hit_the_skeleton.flac',
  hit_wizard: './media/hit_the_wizard.flac',
  hit_ghost: './media/hit_the_ghost.flac',
  hit_demon: './media/hit_the_demon.flac',
  hit_boss: './media/hit_boss.flac',
  hit_crate: './media/hit_the_chest.flac',
  break_crate: './media/blame_the_chest.flac',
  next_floor: './media/open_the_door_to_next_floor.flac',
  key_floor: './media/key_from_floor.flac',
  key_inner_door: './media/key_from_inner_door.flac',
  key_theft: './media/key_theft.flac',
  open_inner_door: './media/open_inner_door.flac',
  open_secret_room: './media/open_the_secret_room.flac',
  kick_grate: './media/kick_the_grate.flac',
  trying_door: './media/trying_to_open_door.flac',
  mage_shot: './media/mage_shot.flac',
  rockfall: './media/rockfall.flac',
  heal: './media/magical_chime.flac',
  poison: './media/drink_a_poison.flac',
  sword: './media/sword.flac',
  cursed_sword: './media/cursed_sword.flac',
  shield: './media/shield.flac',
  rusty_shield: './media/rusty_shield.flac',
  stairs: './media/stairs.flac',
  damage: './media/damage.flac',
  hero_death: './media/hero_death.flac'
};

export class DungeonAudio extends PortalMusicPlayer {
  private sfxCtx: AudioContext | null = null;
  private sfxMasterGain: GainNode | null = null;
  private sfxGain: GainNode | null = null;
  private sfxBuffers: Map<DungeonSfxKey, AudioBuffer> = new Map();
  private sfxDestroyed: boolean = false;

  constructor(options: string | PortalMusicOptions = 'dungeon_muted') {
    super(options);
  }

  public playTimedFloorAlarm(): void {
    this.init();
    if (!this.sfxCtx || !this.sfxGain || this.isMuted()) {
      return;
    }
    const now = this.sfxCtx.currentTime;
    const notes = [220, 185, 146.83];
    notes.forEach((freq, idx) => {
      if (!this.sfxCtx || !this.sfxGain) {
        return;
      }
      const start = now + idx * 0.16;
      const osc = this.sfxCtx.createOscillator();
      const gain = this.sfxCtx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(freq, start);
      gain.gain.setValueAtTime(0.001, start);
      gain.gain.linearRampToValueAtTime(0.28, start + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.0001, start + 0.48);
      osc.connect(gain);
      gain.connect(this.sfxGain);
      osc.start(start);
      osc.stop(start + 0.5);
    });
  }

  public playTimerTick(urgent: boolean): void {
    this.init();
    if (!this.sfxCtx || !this.sfxGain || this.isMuted()) {
      return;
    }
    const now = this.sfxCtx.currentTime;
    const osc = this.sfxCtx.createOscillator();
    const gain = this.sfxCtx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(urgent ? 880 : 620, now);
    gain.gain.setValueAtTime(0.001, now);
    gain.gain.linearRampToValueAtTime(urgent ? 0.22 : 0.14, now + 0.008);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.09);
    osc.connect(gain);
    gain.connect(this.sfxGain);
    osc.start(now);
    osc.stop(now + 0.1);
  }

  public override init(): void {
    super.init();
    if (!this.sfxCtx) {
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      this.sfxCtx = new AudioCtx();
      this.sfxMasterGain = this.sfxCtx.createGain();
      this.sfxMasterGain.gain.value = this.isMuted() ? 0 : 1;
      this.sfxMasterGain.connect(this.sfxCtx.destination);
      this.sfxGain = this.sfxCtx.createGain();
      this.sfxGain.gain.value = 0.85;
      this.sfxGain.connect(this.sfxMasterGain);
      const unlock = (): void => {
        if (this.sfxCtx && this.sfxCtx.state === 'suspended' && !this.sfxDestroyed) {
          void this.sfxCtx.resume();
        }
        window.removeEventListener('pointerdown', unlock, true);
        window.removeEventListener('keydown', unlock, true);
      };
      window.addEventListener('pointerdown', unlock, true);
      window.addEventListener('keydown', unlock, true);
    }
    if (this.sfxCtx.state === 'suspended') {
      void this.sfxCtx.resume();
    }
    void this.preloadSfx();
  }

  public override toggleMute(): boolean {
    const muted = super.toggleMute();
    if (this.sfxCtx && this.sfxMasterGain) {
      this.sfxMasterGain.gain.setTargetAtTime(muted ? 0 : 1, this.sfxCtx.currentTime, 0.04);
    }
    return muted;
  }

  public override setPaused(paused: boolean): void {
    super.setPaused(paused);
    if (!this.sfxCtx) {
      return;
    }
    if (paused && this.sfxCtx.state === 'running') {
      void this.sfxCtx.suspend();
    } else if (!paused && this.sfxCtx.state === 'suspended') {
      void this.sfxCtx.resume();
    }
  }

  public playEnemyHit(kind: EnemyKind): void {
    if (kind === 'SLIME') {
      this.playSfx('hit_slug');
    } else if (kind === 'SKELETON') {
      this.playSfx('hit_skeleton');
    } else if (kind === 'MAGE') {
      this.playSfx('hit_wizard');
    } else if (kind === 'GHOST') {
      this.playSfx('hit_ghost');
    } else if (kind === 'DEMON') {
      this.playSfx('hit_demon');
    } else {
      this.playSfx('hit_boss');
    }
  }

  public playSfx(key: DungeonSfxKey, volume: number = 1, lowpassHz?: number): void {
    this.init();
    if (!this.sfxCtx || !this.sfxGain || this.isMuted()) {
      return;
    }
    const buffer = this.sfxBuffers.get(key);
    if (!buffer) {
      return;
    }
    const source = this.sfxCtx.createBufferSource();
    source.buffer = buffer;
    source.playbackRate.value = 0.96 + Math.random() * 0.08;
    const gain = this.sfxCtx.createGain();
    gain.gain.value = Math.max(0, volume);
    if (lowpassHz && lowpassHz > 0) {
      const filter = this.sfxCtx.createBiquadFilter();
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

  public async playFloorMusic(floor: number, fadeInSec: number = 1.0, forceRestart: boolean = false): Promise<void> {
    void floor;
    if (!forceRestart && this.isPlayingTrack()) {
      return;
    }
    await this.playNextTrack(fadeInSec);
  }

  public fadeOutMusic(durationSec: number = 0.7): void {
    this.fadeOut(durationSec);
  }

  public override destroy(): void {
    this.sfxDestroyed = true;
    super.destroy();
    if (this.sfxCtx) {
      void this.sfxCtx.close();
      this.sfxCtx = null;
    }
    this.sfxBuffers.clear();
  }

  public resetMusicHistory(): void {
    this.resetHistory();
  }

  private async preloadSfx(): Promise<void> {
    if (!this.sfxCtx) {
      return;
    }
    const entries = Object.entries(SFX_FILES) as [DungeonSfxKey, string][];
    await Promise.all(
      entries.map(async ([key, url]) => {
        if (this.sfxBuffers.has(key) || !this.sfxCtx) {
          return;
        }
        try {
          const response = await fetch(url);
          const data = await response.arrayBuffer();
          if (this.sfxCtx && !this.sfxDestroyed) {
            const decoded = await this.sfxCtx.decodeAudioData(data);
            this.sfxBuffers.set(key, decoded);
          }
        } catch {
        }
      })
    );
  }
}
