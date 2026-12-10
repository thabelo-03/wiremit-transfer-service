const { calculateFee, calculateFeeCents, quoteTransfer } = require('../../src/fee');
const { toCents, formatCents } = require('../../src/money');

describe('calculateFee', () => {
  // The cases given in the brief.
  test.each([
    [10.0, '2.00'],
    [50.0, '2.00'],
    [66.67, '2.00'],
    [100.0, '3.00'],
    [1000.0, '30.00'],
  ])('amount %p -> fee %p', (amount, expectedFee) => {
    expect(calculateFee(amount)).toBe(expectedFee);
  });

  test('accepts amounts as strings', () => {
    expect(calculateFee('100.00')).toBe('3.00');
  });

  test('3% just above the minimum is charged as 3%', () => {
    expect(calculateFee(66.68)).toBe('2.00'); // 2.0004 -> 2.00
    expect(calculateFee(67)).toBe('2.01'); // 2.01
  });

  test('rounds half a cent up', () => {
    expect(calculateFee(75.5)).toBe('2.27'); // 2.265 -> 2.27
  });

  test('has no floating point drift', () => {
    expect(calculateFee(333.33)).toBe('10.00'); // 9.9999 -> 10.00
    expect(calculateFee(115)).toBe('3.45');
  });

  test('rejects amounts that are already floating point garbage', () => {
    expect(() => calculateFee(1.15 * 100)).toThrow(); // 114.99999999999999
  });

  test.each([[-10], [0], ['abc'], [''], [null], [undefined], [10.001], [NaN], [true]])(
    'rejects invalid amount %p',
    (amount) => {
      expect(() => calculateFee(amount)).toThrow();
    },
  );
});

describe('calculateFeeCents', () => {
  test('works in integer cents', () => {
    expect(calculateFeeCents(10000)).toBe(300);
    expect(calculateFeeCents(1000)).toBe(200);
  });

  test('rejects non-integer cents', () => {
    expect(() => calculateFeeCents(100.5)).toThrow(RangeError);
  });
});

describe('quoteTransfer', () => {
  test('total is amount plus fee', () => {
    expect(quoteTransfer('66.67')).toEqual({ amountCents: 6667, feeCents: 200, totalCents: 6867 });
    expect(quoteTransfer(1000)).toEqual({ amountCents: 100000, feeCents: 3000, totalCents: 103000 });
  });
});

describe('money helpers', () => {
  test('toCents parses without multiplying floats', () => {
    expect(toCents('1.15')).toBe(115);
    expect(toCents(66.67)).toBe(6667);
    expect(toCents('10.5')).toBe(1050);
    expect(toCents(10)).toBe(1000);
  });

  test('formatCents always shows two decimals', () => {
    expect(formatCents(6867)).toBe('68.67');
    expect(formatCents(200)).toBe('2.00');
    expect(formatCents(5)).toBe('0.05');
  });
});
