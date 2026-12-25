export class PortalMusicPlayer {
    constructor(options = {}) {
        this.ctx = null;
        this.masterGain = null;
        this.musicGain = null;
        this.musicBuffers = new Map();
        this.musicTracks = [];
        this.tracksDiscoveryPromise = null;
        this.currentMusicSource = null;
        this.currentMusicGain = null;
        this.currentTrackUrl = '';
        this.usedMusicTracks = new Set();
        this.muted = false;
        this.destroyed = false;
        this.loadToken = 0;
        const config = typeof options === 'string' ? { storageKey: options } : options;
        this.storageKey = config.storageKey ?? 'dungeon_muted';
        this.musicDir = config.musicDir ?? './media/levels';
        this.tracksEndpoint = config.tracksEndpoint ?? '/api/dungeon/tracks';
        this.fallbackPrefix = config.fallbackPrefix ?? 'level';
        if (config.customTracks && config.customTracks.length > 0) {
            this.musicTracks = [...config.customTracks];
        }
        this.muted = localStorage.getItem(this.storageKey) === '1';
    }
    isPlayingTrack() {
        return this.currentMusicSource !== null || this.loadToken > 0;
    }
    init() {
        if (!this.ctx) {
            const AudioCtx = window.AudioContext ||
                window.webkitAudioContext;
            this.ctx = new AudioCtx();
            this.masterGain = this.ctx.createGain();
            this.masterGain.gain.value = this.muted ? 0 : 1;
            this.masterGain.connect(this.ctx.destination);
            this.musicGain = this.ctx.createGain();
            this.musicGain.gain.value = 0.42;
            this.musicGain.connect(this.masterGain);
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
    }
    isMuted() {
        return this.muted;
    }
    toggleMute() {
        this.muted = !this.muted;
        localStorage.setItem(this.storageKey, this.muted ? '1' : '0');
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
    resetHistory() {
        this.usedMusicTracks.clear();
    }
    async playNextTrack(fadeInSec = 1.0) {
        this.init();
        const token = ++this.loadToken;
        const trackUrl = await this.pickNextTrack();
        if (!trackUrl || this.destroyed || token !== this.loadToken) {
            return;
        }
        this.currentTrackUrl = trackUrl;
        const buffer = await this.loadBuffer(trackUrl);
        if (!buffer || this.destroyed || token !== this.loadToken || !this.ctx || !this.musicGain) {
            return;
        }
        this.stopCurrent(0.5);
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
    fadeOut(durationSec = 0.7) {
        this.loadToken += 1;
        this.stopCurrent(durationSec);
    }
    destroy() {
        this.destroyed = true;
        this.loadToken += 1;
        this.stopCurrent(0);
        if (this.ctx) {
            void this.ctx.close();
            this.ctx = null;
        }
        this.musicBuffers.clear();
    }
    async discoverTracks() {
        if (this.musicTracks.length > 0) {
            return;
        }
        if (this.tracksDiscoveryPromise) {
            return this.tracksDiscoveryPromise;
        }
        this.tracksDiscoveryPromise = (async () => {
            if (this.tracksEndpoint) {
                try {
                    const token = localStorage.getItem('arcade_session_id');
                    const headers = {};
                    if (token) {
                        headers['Authorization'] = `Bearer ${token}`;
                    }
                    const response = await fetch(this.tracksEndpoint, {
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
            }
            const fallback = [];
            for (let i = 1; i <= 10; i++) {
                const url = `${this.musicDir}/${this.fallbackPrefix}${i}.flac`;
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
    async pickNextTrack() {
        await this.discoverTracks();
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
    stopCurrent(fadeSec) {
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
    async loadBuffer(trackUrl) {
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
//# sourceMappingURL=PortalMusicPlayer.js.map