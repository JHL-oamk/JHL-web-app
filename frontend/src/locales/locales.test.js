import { describe, it, expect } from 'vitest';
import fi from './fi.json';
import en from './en.json';

// Flattens nested translation objects into dotted keys: { a: { b: 'x' } } -> { 'a.b': 'x' }
const flatten = (obj, prefix = '') =>
  Object.entries(obj).reduce((acc, [key, value]) => {
    const path = prefix ? `${prefix}.${key}` : key;
    if (value && typeof value === 'object' && !Array.isArray(value)) {
      Object.assign(acc, flatten(value, path));
    } else {
      acc[path] = value;
    }
    return acc;
  }, {});

const fiFlat = flatten(fi);
const enFlat = flatten(en);

describe('translations', () => {
  it('fi.json and en.json have the same keys', () => {
    const missingInEn = Object.keys(fiFlat).filter((k) => !(k in enFlat));
    const missingInFi = Object.keys(enFlat).filter((k) => !(k in fiFlat));
    expect({ missingInEn, missingInFi }).toEqual({ missingInEn: [], missingInFi: [] });
  });

  it.each([
    ['fi', fiFlat],
    ['en', enFlat],
  ])('%s has no empty translations', (_lang, flat) => {
    const empty = Object.entries(flat)
      .filter(([, v]) => v === '' || v === null || (Array.isArray(v) && v.length === 0))
      .map(([k]) => k);
    expect(empty).toEqual([]);
  });
});
