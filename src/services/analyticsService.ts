import type { AnalyticsEvent } from '../types';

const MAX_LOCAL_EVENTS = 200;

class AnalyticsService {
  private events: AnalyticsEvent[] = [];

  public track(name: string, payload?: Record<string, unknown>): void {
    const entry: AnalyticsEvent = {
      name,
      timestamp: Date.now(),
      payload,
    };
    this.events.push(entry);
    if (this.events.length > MAX_LOCAL_EVENTS) {
      this.events.shift();
    }
  }

  public getRecentEvents(): AnalyticsEvent[] {
    return [...this.events];
  }

  public clear(): void {
    this.events = [];
  }
}

export const analyticsService = new AnalyticsService();
