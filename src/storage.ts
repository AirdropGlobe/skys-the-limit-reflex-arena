// Local leaderboard storage. Everything lives in localStorage on the booth
// machine — no network, no Wi-Fi, no accounts. Exactly what an event booth
// needs: scores survive page reloads and browser restarts on the same PC.

export interface ScoreEntry {
  name: string;
  score: number;
  /** ISO date string (yyyy-mm-dd) in local time, used for the "today" board. */
  day: string;
  /** Epoch ms when the score was set. */
  at: number;
}

const PREFIX = "reflex-arena-lb:";
const MAX_ENTRIES = 50;

function today(): string {
  const d = new Date();
  const mm = String(d.getMonth() + 1).padStart(2, "0");
  const dd = String(d.getDate()).padStart(2, "0");
  return `${d.getFullYear()}-${mm}-${dd}`;
}

export class Leaderboard {
  constructor(private board: string) {}

  private key(): string {
    return PREFIX + this.board;
  }

  all(): ScoreEntry[] {
    try {
      const raw = localStorage.getItem(this.key());
      if (!raw) return [];
      const parsed = JSON.parse(raw) as ScoreEntry[];
      return Array.isArray(parsed) ? parsed : [];
    } catch {
      return [];
    }
  }

  /** Top scores of all time. */
  top(n = 10): ScoreEntry[] {
    return [...this.all()].sort((a, b) => b.score - a.score).slice(0, n);
  }

  /** Top scores set today (the board a booth displays during an event). */
  topToday(n = 10): ScoreEntry[] {
    const t = today();
    return this.all()
      .filter((e) => e.day === t)
      .sort((a, b) => b.score - a.score)
      .slice(0, n);
  }

  /** Returns the 1-based rank the score achieved on the all-time board, or -1. */
  add(name: string, score: number): number {
    const entry: ScoreEntry = {
      name: name.trim().slice(0, 12) || "PLAYER",
      score: Math.round(score),
      day: today(),
      at: Date.now(),
    };
    const entries = [...this.all(), entry].sort((a, b) => b.score - a.score);
    try {
      localStorage.setItem(this.key(), JSON.stringify(entries.slice(0, MAX_ENTRIES)));
    } catch {
      /* storage full/blocked — the game continues without persistence */
    }
    return entries.indexOf(entry) + 1;
  }

  qualifies(score: number, n = 10): boolean {
    const board = this.top(n);
    return board.length < n || score > board[board.length - 1].score;
  }

  clear(): void {
    try {
      localStorage.removeItem(this.key());
    } catch {
      /* ignore */
    }
  }
}
