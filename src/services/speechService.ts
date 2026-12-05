export type SpeechPriority = 'COUNTDOWN' | 'RESULT';

class SpeechService {
  private countdownEnabled = true;
  private commentaryEnabled = true;
  private lastSpokenPriority: SpeechPriority | null = null;
  private lastResultSpokenAt = 0;

  public configure(options: {
    spokenCountdown: boolean;
    voiceCommentary: boolean;
  }): void {
    this.countdownEnabled = options.spokenCountdown;
    this.commentaryEnabled = options.voiceCommentary;
  }

  public isSupported(): boolean {
    return (
      typeof window !== 'undefined' &&
      'speechSynthesis' in window &&
      typeof window.SpeechSynthesisUtterance === 'function'
    );
  }

  public cancel(): void {
    if (!this.isSupported()) return;
    try {
      window.speechSynthesis.cancel();
    } catch {
      // Ignore browser speech errors gracefully
    }
  }

  private speak(text: string, priority: SpeechPriority, rate = 1.08, pitch = 1.02): void {
    if (!this.isSupported()) return;

    const now = Date.now();
    // Do not interrupt important result announcements during their short speech window
    if (
      priority === 'COUNTDOWN' &&
      this.lastSpokenPriority === 'RESULT' &&
      now - this.lastResultSpokenAt < 1200 &&
      window.speechSynthesis.speaking
    ) {
      return;
    }

    try {
      // Cancel older speech to prevent overlapping queues
      window.speechSynthesis.cancel();
      const utterance = new window.SpeechSynthesisUtterance(text);
      utterance.lang = 'en-US';
      utterance.rate = rate;
      utterance.pitch = pitch;
      utterance.volume = 0.95;

      this.lastSpokenPriority = priority;
      if (priority === 'RESULT') {
        this.lastResultSpokenAt = now;
      }

      window.speechSynthesis.speak(utterance);
    } catch {
      // Fail silently on restricted autoplay environments
    }
  }

  public speakCountdown(step: 3 | 2 | 1 | 'SHOW'): void {
    if (!this.countdownEnabled) return;
    const text =
      step === 3 ? 'Three' : step === 2 ? 'Two' : step === 1 ? 'One' : 'Show!';
    this.speak(text, 'COUNTDOWN', step === 'SHOW' ? 1.18 : 1.12, step === 'SHOW' ? 1.1 : 1.0);
  }

  public speakBallOutcome(params: {
    isWicket: boolean;
    runsScored: number;
    outcome: string;
    seed?: number;
  }): void {
    if (!this.commentaryEnabled) return;
    const seed = Math.abs(params.seed ?? Date.now());

    let pool: string[];
    if (params.isWicket) {
      pool = ["You're out!", 'What a wicket!', 'Straight into the hands!', 'Clean bowled!'];
    } else if (params.runsScored === 6) {
      pool = ["That's a six!", 'Maximum strike!', 'Cleared the ropes!'];
    } else if (params.runsScored === 4) {
      pool = ["That's a boundary!", 'Cracking four!', 'Races to the fence!'];
    } else if (params.outcome === 'RUNS') {
      pool = ['Good shot!', 'Nice running!', 'Well played!', 'Clean strike!'];
    } else if (params.outcome === 'BATTER_MISSED_DOT') {
      pool = ['Missed the lock! Dot ball.'];
    } else if (params.outcome === 'BOWLER_FORFEIT_REPLAY' || params.outcome === 'VOID_BOTH_MISSED') {
      pool = ['Replay ball!'];
    } else {
      pool = ['Dot ball!', 'Tight defense!'];
    }

    const phrase = pool[seed % pool.length];
    this.speak(phrase, 'RESULT', 1.05, params.isWicket ? 0.95 : 1.06);
  }

  public speakMatchResult(winner: 'PLAYER' | 'AI' | 'DRAW', seed = Date.now()): void {
    if (!this.commentaryEnabled) return;
    const pool =
      winner === 'PLAYER'
        ? ['You win!', 'Victory! Brilliant match!']
        : winner === 'AI'
          ? ['Better luck next time!', 'Computer takes the win.']
          : ['Match drawn! What a finish!'];
    this.speak(pool[Math.abs(seed) % pool.length], 'RESULT', 1.0, 1.04);
  }
}

export const speechService = new SpeechService();
