import { describe, it, expect } from 'vitest';
import { createTrap, extractTrialFromEmail } from './trap.js';

describe('createTrap', () => {
  it('creates a valid trap', () => {
    const trap = createTrap({ service: 'Haunt Stream', trialEndDate: '2027-01-01', price: 999, currency: 'USD' });
    expect(trap.service).toBe('Haunt Stream');
    expect(trap.trialEndDate).toBe('2027-01-01');
    expect(trap.price).toBe(999);
    expect(trap.currency).toBe('USD');
    expect(trap.id).toBeTruthy();
  });

  it('throws for empty service', () => {
    expect(() => createTrap({ service: '', trialEndDate: '2027-01-01', price: 0, currency: 'USD' })).toThrow();
  });

  it('throws for bad date', () => {
    expect(() => createTrap({ service: 'X', trialEndDate: 'not-a-date', price: 0, currency: 'USD' })).toThrow();
  });

  it('throws for negative price', () => {
    expect(() => createTrap({ service: 'X', trialEndDate: '2027-01-01', price: -1, currency: 'USD' })).toThrow();
  });

  it('throws for bad currency', () => {
    expect(() => createTrap({ service: 'X', trialEndDate: '2027-01-01', price: 0, currency: 'US' })).toThrow();
  });

  it('same params → same id (deterministic)', () => {
    const a = createTrap({ service: 'Haunt Stream', trialEndDate: '2027-01-01', price: 999, currency: 'USD' });
    const b = createTrap({ service: 'Haunt Stream', trialEndDate: '2027-01-01', price: 999, currency: 'USD' });
    expect(a.id).toBe(b.id);
  });
});

describe('extractTrialFromEmail', () => {
  it('returns disclaimer', () => {
    const r = extractTrialFromEmail('Welcome to Haunt Stream. Your trial ends January 15, 2027. After that, $9.99/month.');
    expect(r.disclaimer).toBeTruthy();
    expect(r.disclaimer.length).toBeGreaterThan(10);
  });

  it('extracts price from $ symbol', () => {
    const r = extractTrialFromEmail('After your trial, you will be charged $9.99 per month.');
    expect(r.price).toBe(999);
    expect(r.currency).toBe('USD');
  });

  it('extracts ISO date', () => {
    const r = extractTrialFromEmail('Your trial expires 2027-03-15.');
    expect(r.trialEndDate).toBe('2027-03-15');
  });

  it('returns empty suggestion for empty input', () => {
    const r = extractTrialFromEmail('');
    expect(r.price).toBeUndefined();
    expect(r.trialEndDate).toBeUndefined();
    expect(r.disclaimer).toBeTruthy();
  });
});
