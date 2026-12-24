import { describe, expect, it } from 'vitest';
import { shuffleArray } from '../shuffle';

describe('shuffleArray', () => {
  it('mengembalikan elemen yang sama tanpa memutasi array asal', () => {
    const original = ['a', 'b', 'c', 'd'];
    const shuffled = shuffleArray(original);

    expect(original).toEqual(['a', 'b', 'c', 'd']);
    expect(shuffled).toHaveLength(original.length);
    expect([...shuffled].sort()).toEqual(['a', 'b', 'c', 'd']);
  });

  it('menghasilkan urutan berbeda menggunakan generator acak deterministik', () => {
    const seq = [0.1, 0.2, 0.3];
    let idx = 0;
    const shuffled = shuffleArray([1, 2, 3, 4], () => seq[idx++ % seq.length]);
    expect(shuffled).not.toEqual([1, 2, 3, 4]);
    expect([...shuffled].sort()).toEqual([1, 2, 3, 4]);
  });
});
