// One binary operation, with mandatory whitespace and matching length units.
// Integer thousandths avoid rounding an unsupported expression into a match.
export function calculate(
  raw: string,
  lookup: (id: string) => string | undefined,
) {
  const match =
    /^calc\(\s*(var\(\s*--[\w-]+\s*\)|[^\s()]+)\s+([+-])\s+(var\(\s*--[\w-]+\s*\)|[^\s()]+)\s*\)$/i.exec(
      raw.trim(),
    );
  if (!match) return;
  function operand(term: string) {
    const ref = /^var\(\s*(--[\w-]+)\s*\)$/i.exec(term)?.[1];
    const value = ref ? lookup(ref) : term;
    const length =
      value && /^(-?\d{1,8}(?:\.\d{1,3})?)(px|rem|em)$/i.exec(value.trim());
    if (!length) return;
    return {
      amount: Math.round(Number(length[1]) * 1000),
      unit: length[2]!.toLowerCase(),
    };
  }
  const left = operand(match[1]!),
    right = operand(match[3]!);
  if (!left || !right || left.unit !== right.unit) return;
  const sum = left.amount + (match[2] === "+" ? right.amount : -right.amount);
  if (sum < 0) return;
  return String(sum / 1000) + left.unit;
}
