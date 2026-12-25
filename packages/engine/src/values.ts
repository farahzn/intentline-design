import type { Token } from "./contracts.js";

export function normalize(kind: Token["kind"], raw: string) {
  const value = raw.trim().toLowerCase();
  if (kind === "color") {
    if (!/^#(?:[\da-f]{3,4}|[\da-f]{6}|[\da-f]{8})$/.test(value)) return;
    const hex = value.slice(1);
    const expanded = hex.length <= 4 ? hex.replace(/./g, "$&$&") : hex;
    return { value: expanded.padEnd(8, "f"), unit: "" };
  }
  const length = /^([+-]?(?:\d*\.)?\d+)(px|rem|em)?$/.exec(value);
  if (!length) return;
  const number = Number(length[1]);
  if (!Number.isFinite(number) || (!length[2] && number !== 0)) return;
  return { value: number, unit: number === 0 ? "" : length[2] };
}
