class HapticsService {
  private enabled = true;
  private reducedMotion = false;

  public configure(options: { hapticsEnabled: boolean; reducedMotion: boolean }): void {
    this.enabled = options.hapticsEnabled;
    this.reducedMotion = options.reducedMotion;
  }

  public isSupported(): boolean {
    return typeof navigator !== 'undefined' && typeof navigator.vibrate === 'function';
  }

  private vibrate(pattern: number | number[]): boolean {
    if (!this.enabled || this.reducedMotion || !this.isSupported()) {
      return false;
    }
    try {
      return navigator.vibrate(pattern);
    } catch {
      return false;
    }
  }

  public ballReveal(): boolean {
    return this.vibrate(25);
  }

  public boundary(): boolean {
    return this.vibrate([35, 45, 45]);
  }

  public wicket(): boolean {
    return this.vibrate([70, 40, 110]);
  }

  public victory(): boolean {
    return this.vibrate([45, 40, 45, 40, 110]);
  }
}

export const hapticsService = new HapticsService();
