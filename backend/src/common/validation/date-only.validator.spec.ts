import { fechaSolo } from './date-only.validator';

describe('fechaSolo', () => {
  it('conserva la fecha local de pg DATE sin desfase de UTC', () => {
    const fechaLocal = new Date(2026, 11, 1, 0, 0, 0);
    expect(fechaSolo(fechaLocal)).toBe('2026-12-01');
  });

  it('acepta cadenas YYYY-MM-DD y valores nulos', () => {
    expect(fechaSolo('2026-12-01')).toBe('2026-12-01');
    expect(fechaSolo(null)).toBeNull();
    expect(fechaSolo(undefined)).toBeNull();
  });
});
