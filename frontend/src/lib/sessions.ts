// Per-session measures, shared by live, past and stats screens.
export interface SessionLike {
  start_time: string;
  end_time: string | null;
}

export interface DrinkLike {
  units: number;
  buzz_level: number;
}

// Same rule as units/hour: hours are rounded up, with a minimum of one.
export function sessionHours(session: SessionLike, now = new Date()): number {
  const end = session.end_time ? new Date(session.end_time) : now;
  const seconds = (end.getTime() - new Date(session.start_time).getTime()) / 1000;
  return Math.max(1, Math.ceil(seconds / 3600));
}

export function sessionStats(session: SessionLike, drinks: DrinkLike[], now = new Date()) {
  return {
    drinks: drinks.length,
    units: drinks.reduce((sum, d) => sum + d.units, 0),
    drinksPerHour: drinks.length / sessionHours(session, now),
    peakBuzz: Math.max(0, ...drinks.map(d => d.buzz_level)),
  };
}
