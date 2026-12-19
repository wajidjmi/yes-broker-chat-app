import { displayName, formatDay, formatListTime, initials, lastSeenLabel } from './format';

const now = new Date(2026, 11, 8, 18, 0);
const at = (d: number, h = 14, m = 5) => new Date(2026, 11, d, h, m).toISOString();

describe('format', () => {
  it('formatDay: Today / Yesterday / date', () => {
    expect(formatDay(at(8), now)).toBe('Today');
    expect(formatDay(at(7), now)).toBe('Yesterday');
    expect(formatDay(at(1), now)).toMatch(/1 Dec 2026/);
  });

  it('chat list: aaj ka time, warna din', () => {
    expect(formatListTime(at(8), now)).toBe('14:05');
    expect(formatListTime(at(7), now)).toBe('Yesterday');
  });

  it('naam na ho to number formatted', () => {
    expect(displayName({ name: null, phone: '+919876543210' })).toBe('+91 98765 43210');
    expect(displayName({ name: 'Ramesh', phone: '+919876543210' })).toBe('Ramesh');
    expect(displayName({ name: null, phone: null })).toBe('User');
    expect(displayName({ name: null, phone: null, deleted: true })).toBe('Deleted account');
  });

  it('initials', () => {
    expect(initials({ name: 'Ramesh Kumar Verma', phone: '' })).toBe('RV');
    expect(initials({ name: 'Ramesh', phone: '' })).toBe('R');
    expect(initials({ name: null, phone: '+919876543210' })).toBe('10');
  });

  it('last seen', () => {
    expect(lastSeenLabel(at(8), now)).toBe('last seen today at 14:05');
    expect(lastSeenLabel(null, now)).toBe('');
  });
});
