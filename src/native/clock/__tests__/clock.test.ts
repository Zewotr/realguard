import {
  fetchClockSnapshot,
  evaluateClockIntegrity,
  MAX_CLOCK_DRIFT_TOLERANCE_MS,
} from '../index';
import { ClockSnapshot } from '../types';

describe('ReelGuard Native Clock Bridge & Integrity Tests', () => {
  it('returns a well-formed clock snapshot with UTC, elapsed realtime, boot count and timezone', () => {
    const snapshot = fetchClockSnapshot();
    expect(typeof snapshot.wallUtcMs).toBe('number');
    expect(snapshot.wallUtcMs).toBeGreaterThan(0);
    expect(typeof snapshot.elapsedRealtimeMs).toBe('number');
    expect(snapshot.elapsedRealtimeMs).toBeGreaterThan(0);
    expect(typeof snapshot.bootCount).toBe('number');
    expect(typeof snapshot.timeZoneId).toBe('string');
    expect(snapshot.timeZoneId.length).toBeGreaterThan(0);
  });

  it('evaluates normal continuous playback within the same boot as VALID', () => {
    const previous: ClockSnapshot = {
      wallUtcMs: 1731800000000,
      elapsedRealtimeMs: 500000,
      bootCount: 12,
      timeZoneId: 'UTC',
    };
    const current: ClockSnapshot = {
      wallUtcMs: 1731800060000, // 60 seconds later
      elapsedRealtimeMs: 560000, // 60 seconds later
      bootCount: 12,
      timeZoneId: 'UTC',
    };

    const result = evaluateClockIntegrity(previous, current);
    expect(result.status).toBe('VALID');
    expect(result.isAnomalous).toBe(false);
    expect(result.driftMs).toBe(0);
    expect(result.wallDeltaMs).toBe(60000);
    expect(result.elapsedDeltaMs).toBe(60000);
  });

  it('detects device reboot when elapsed monotonic time resets or decreases', () => {
    const previous: ClockSnapshot = {
      wallUtcMs: 1731800000000,
      elapsedRealtimeMs: 1200000, // Device was up for 20 minutes
      bootCount: 12,
      timeZoneId: 'UTC',
    };
    const current: ClockSnapshot = {
      wallUtcMs: 1731800300000,
      elapsedRealtimeMs: 5000, // Fresh boot (5 seconds)
      bootCount: 12,
      timeZoneId: 'UTC',
    };

    const result = evaluateClockIntegrity(previous, current);
    expect(result.status).toBe('REBOOTED');
    expect(result.isAnomalous).toBe(true);
    expect(result.reason).toContain('Monotonic elapsed realtime decreased');
  });

  it('detects device reboot when bootCount increases', () => {
    const previous: ClockSnapshot = {
      wallUtcMs: 1731800000000,
      elapsedRealtimeMs: 500000,
      bootCount: 12,
      timeZoneId: 'UTC',
    };
    const current: ClockSnapshot = {
      wallUtcMs: 1731800300000,
      elapsedRealtimeMs: 600000,
      bootCount: 13, // Boot count incremented
      timeZoneId: 'UTC',
    };

    const result = evaluateClockIntegrity(previous, current);
    expect(result.status).toBe('REBOOTED');
    expect(result.isAnomalous).toBe(true);
    expect(result.reason).toContain('Boot count increased');
  });

  it('detects wall-clock forward tampering exceeding the 120s tolerance (SRS AT-020)', () => {
    const previous: ClockSnapshot = {
      wallUtcMs: 1731800000000,
      elapsedRealtimeMs: 500000,
      bootCount: 12,
      timeZoneId: 'UTC',
    };
    // User moves clock forward by 1 hour (3,600,000 ms) while only 5 seconds elapsed physically
    const current: ClockSnapshot = {
      wallUtcMs: 1731800000000 + 3600000,
      elapsedRealtimeMs: 505000,
      bootCount: 12,
      timeZoneId: 'UTC',
    };

    const result = evaluateClockIntegrity(previous, current);
    expect(result.status).toBe('TAMPERED');
    expect(result.isAnomalous).toBe(true);
    expect(result.driftMs).toBe(3600000 - 5000);
    expect(result.driftMs).toBeGreaterThan(MAX_CLOCK_DRIFT_TOLERANCE_MS);
  });

  it('detects wall-clock backward tampering exceeding the 120s tolerance', () => {
    const previous: ClockSnapshot = {
      wallUtcMs: 1731800000000,
      elapsedRealtimeMs: 500000,
      bootCount: 12,
      timeZoneId: 'UTC',
    };
    // User moves clock backward by 30 minutes (-1,800,000 ms) while 10 seconds elapsed physically
    const current: ClockSnapshot = {
      wallUtcMs: 1731800000000 - 1800000,
      elapsedRealtimeMs: 510000,
      bootCount: 12,
      timeZoneId: 'UTC',
    };

    const result = evaluateClockIntegrity(previous, current);
    expect(result.status).toBe('TAMPERED');
    expect(result.isAnomalous).toBe(true);
    expect(result.driftMs).toBeGreaterThan(MAX_CLOCK_DRIFT_TOLERANCE_MS);
  });
});

