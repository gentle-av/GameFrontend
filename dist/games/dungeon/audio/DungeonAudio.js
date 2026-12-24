const SFX_FILES = {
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
    constructor() {
        this.ctx = null;
        this.masterGain = null;
        this.musicGain = null;
        this.sfxGain = null;
        this.sfxBuffers = new Map();
        this.musicBuffers = new Map();
        this.musicTracks = [];
        this.tracksDiscoveryPromise = null;
        this.currentMusicSource = null;
        this.currentMusicGain = null;
        this.currentTrackUrl = '';
        this.usedMusicTracks = new Set();
        this.musicDir = './media/levels';
        this.muted = false;
        this.destroyed = false;
        this.musicLoadToken = 0;
        this.muted = localStorage.getItem('dungeon_muted') === '1';
    }
    async discoverMusicTracks() {
        if (this.musicTracks.length > 0) {
            return;
        }
        if (this.tracksDiscoveryPromise) {
            return this.tracksDiscoveryPromise;
        }
        this.tracksDiscoveryPromise = (async () => {
            try {
                const token = localStorage.getItem('arcade_session_id');
                const headers = {};
                if (token) {
                    headers['Authorization'] = `Bearer ${token}`;
                }
                const response = await fetch('/api/dungeon/tracks', {
                    headers,
                    cache: 'no-store'
                });
                if (response.ok) {
                    const payload = (await response.json());
                    const list = payload.data?.tracks ?? [];
                    if (list.length > 0) {
                        this.musicTracks = list.map(name => `${this.musicDir}/${encodeURIComponent(name)}`);
                        return;
                    }
                }
            }
            catch {
            }
            const fallback = [];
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
                }
                catch {
                    break;
                }
            }
            this.musicTracks = fallback;
        })();
        try {
            await this.tracksDiscoveryPromise;
        }
        finally {
            this.tracksDiscoveryPromise = null;
        }
    }
    resetMusicHistory() {
        this.usedMusicTracks.clear();
    }
    async pickNextTrack() {
        await this.discoverMusicTracks();
        if (this.musicTracks.length === 0) {
            return null;
        }
        let candidates = this.musicTracks.filter(url => !this.usedMusicTracks.has(url));
        if (candidates.length === 0) {
            this.usedMusicTracks.clear();
            candidates = this.musicTracks.filter(url => url !== this.currentTrackUrl || this.musicTracks.length === 1);
        }
        const chosen = candidates[Math.floor(Math.random() * candidates.length)];
        this.usedMusicTracks.add(chosen);
        return chosen;
    }
    init() {
        if (!this.ctx) {
            const AudioCtx = window.AudioContext || window.webkitAudioContext;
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
            const unlock = () => {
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
    isMuted() {
        return this.muted;
    }
    toggleMute() {
        this.muted = !this.muted;
        localStorage.setItem('dungeon_muted', this.muted ? '1' : '0');
        if (this.ctx && this.masterGain) {
            this.masterGain.gain.setTargetAtTime(this.muted ? 0 : 1, this.ctx.currentTime, 0.04);
        }
        return this.muted;
    }
    setPaused(paused) {
        if (!this.ctx) {
            return;
        }
        if (paused && this.ctx.state === 'running') {
            void this.ctx.suspend();
        }
        else if (!paused && this.ctx.state === 'suspended') {
            void this.ctx.resume();
        }
    }
    playEnemyHit(kind) {
        if (kind === 'SLIME') {
            this.playSfx('hit_slug');
        }
        else if (kind === 'SKELETON') {
            this.playSfx('hit_skeleton');
        }
        else if (kind === 'MAGE' || kind === 'GHOST') {
            this.playSfx('hit_wizard');
        }
        else if (kind === 'DEMON') {
            this.playSfx('break_crate');
        }
        else {
            this.playSfx('hit_boss');
        }
    }
    playSfx(key, volume = 1, lowpassHz) {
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
        }
        else {
            source.connect(gain);
        }
        gain.connect(this.sfxGain);
        source.start(0);
    }
    async playFloorMusic(floor, fadeInSec = 1.0) {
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
    destroy() {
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
    stopCurrentMusic(fadeSec) {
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
            }
            catch {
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
            }
            catch {
            }
        }, Math.ceil(fadeSec * 1000) + 50);
    }
    async preloadSfx() {
        if (!this.ctx) {
            return;
        }
        const entries = Object.entries(SFX_FILES);
        await Promise.all(entries.map(async ([key, url]) => {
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
            }
            catch {
            }
        }));
    }
    fadeOutMusic(durationSec = 0.7) {
        this.musicLoadToken += 1;
        this.stopCurrentMusic(durationSec);
    }
    async loadMusicBuffer(trackUrl) {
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
        }
        catch {
            return null;
        }
    }
}
//# sourceMappingURL=DungeonAudio.js.map