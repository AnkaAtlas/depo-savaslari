// Girdi doğrulama. İstemciden gelen hiçbir nesne doğrudan duruma karıştırılmaz; yalnız burada süzülen değerler geçer.
import { LOOK, DEFAULT_LOOK } from '../shared/constants.js';

export class GameError extends Error {}
export const fail = (msg) => { throw new GameError(msg); };

export const MAX_MONEY = 1e9;
export const MAX_PRICE = 9_999_999;

export const int = (v, min, max, what = 'Değer') =>
  Number.isSafeInteger(v) && v >= min && v <= max ? v : fail(`${what} geçersiz`);
export const num = (v, min, max, what = 'Değer') =>
  typeof v === 'number' && Number.isFinite(v) && v >= min && v <= max ? v : fail(`${what} geçersiz`);
export const id = (v, what = 'Kimlik') =>
  typeof v === 'string' && v.length > 0 && v.length <= 64 ? v : fail(`${what} geçersiz`);
export const key = (obj, v, what = 'Seçim') =>
  typeof v === 'string' && Object.hasOwn(obj, v) ? v : fail(`${what} geçersiz`);

// Denetim karakterleri ve yön değiştiren görünmez karakterler temizlenir
export const cleanText = (s) => s.replace(/[\p{Cc}\u2028\u2029\u200b\u200e\u200f\u202a-\u202e\u2066-\u2069\ufeff]/gu, ' ').replace(/\s+/g, ' ').trim();
export function text(v, min, max, what = 'Metin') {
  if (typeof v !== 'string' || v.length > max * 4) fail(`${what} geçersiz`);
  const s = cleanText(v);
  if (s.length < min || s.length > max) fail(`${what} ${min}-${max} karakter olmalı`);
  return s;
}

const LOOK_MAX = { skin: LOOK.skin.length, hair: LOOK.hair.length, shirt: LOOK.shirt.length, pants: LOOK.pants.length, hairStyle: LOOK.hairStyle, hat: LOOK.hat, build: LOOK.build, extra: 4 };
export function look(v, strict = false) {
  const src = v && typeof v === 'object' && !Array.isArray(v) ? v : strict ? fail('Görünüm geçersiz') : {};
  const out = {};
  for (const k in LOOK_MAX) {
    const x = Object.hasOwn(src, k) ? src[k] : undefined;
    out[k] = Number.isInteger(x) && x >= 0 && x < LOOK_MAX[k] ? x : DEFAULT_LOOK[k];
  }
  return out;
}
