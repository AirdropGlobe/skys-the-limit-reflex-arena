// Tiny synthesized sound effects — zero audio assets, everything is generated
// with the Web Audio API so the game runs fully offline at an event booth.
export class SoundFX {
    constructor() {
        this.ctx = null;
        this.master = null;
        this.muted = false;
    }
    /** Must be called from a user gesture at least once. */
    unlock() {
        if (!this.ctx) {
            const AC = window.AudioContext ??
                window.webkitAudioContext;
            if (!AC)
                return;
            this.ctx = new AC();
            this.master = this.ctx.createGain();
            this.master.gain.value = 0.5;
            this.master.connect(this.ctx.destination);
        }
        if (this.ctx.state === "suspended")
            void this.ctx.resume();
    }
    setMuted(m) {
        this.muted = m;
        if (this.master && this.ctx) {
            this.master.gain.setValueAtTime(m ? 0 : 0.5, this.ctx.currentTime);
        }
    }
    tone(freqFrom, freqTo, duration, type, volume, delay = 0) {
        if (!this.ctx || !this.master || this.muted)
            return;
        const t0 = this.ctx.currentTime + delay;
        const osc = this.ctx.createOscillator();
        const gain = this.ctx.createGain();
        osc.type = type;
        osc.frequency.setValueAtTime(freqFrom, t0);
        osc.frequency.exponentialRampToValueAtTime(Math.max(1, freqTo), t0 + duration);
        gain.gain.setValueAtTime(volume, t0);
        gain.gain.exponentialRampToValueAtTime(0.0001, t0 + duration);
        osc.connect(gain).connect(this.master);
        osc.start(t0);
        osc.stop(t0 + duration + 0.02);
    }
    /** Target popped. Pitch rises slightly with the combo level. */
    pop(combo) {
        const base = 520 + Math.min(combo, 12) * 40;
        this.tone(base, base * 1.6, 0.09, "triangle", 0.5);
    }
    golden() {
        this.tone(880, 880, 0.08, "sine", 0.5);
        this.tone(1174, 1174, 0.08, "sine", 0.5, 0.07);
        this.tone(1568, 1568, 0.14, "sine", 0.5, 0.14);
    }
    miss() {
        this.tone(160, 90, 0.16, "sawtooth", 0.25);
    }
    fault() {
        this.tone(220, 110, 0.25, "square", 0.3);
        this.tone(220, 110, 0.25, "square", 0.3, 0.3);
    }
    catchStar() {
        this.tone(740, 990, 0.07, "triangle", 0.4);
    }
    stormHit() {
        this.tone(300, 60, 0.3, "sawtooth", 0.35);
    }
    beep(final) {
        this.tone(final ? 880 : 440, final ? 880 : 440, final ? 0.3 : 0.12, "sine", 0.45);
    }
    fanfare() {
        const notes = [523, 659, 784, 1046];
        notes.forEach((n, i) => this.tone(n, n, 0.18, "triangle", 0.45, i * 0.11));
        this.tone(1318, 1318, 0.35, "triangle", 0.45, notes.length * 0.11);
    }
    click() {
        this.tone(660, 660, 0.05, "sine", 0.3);
    }
}
