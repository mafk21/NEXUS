// A small recursive-descent calculator. It never uses eval, so typed text cannot run code.
export function evaluate(input) {
  const src = String(input).replace(/×/g, '*').replace(/÷/g, '/').replace(/,/g, '.').replace(/\s+/g, '')
  if (!src || src.length > 100 || /[^0-9+\-*/%().^]/.test(src)) return null
  let i = 0
  const peek = () => src[i]
  function number() {
    const m = /^\d*\.?\d+(?:e[+-]?\d+)?|^\d+\.?/.exec(src.slice(i))
    if (!m) throw new Error('number')
    i += m[0].length; return Number.parseFloat(m[0])
  }
  function atom() {
    if (peek() === '(') { i++; const v = expr(); if (peek() !== ')') throw new Error('paren'); i++; return v }
    if (peek() === '-') { i++; return -atom() }
    if (peek() === '+') { i++; return atom() }
    return number()
  }
  function power() { const base = atom(); if (peek() === '^') { i++; return base ** power() } return base }
  function percent() { let v = power(); while (peek() === '%') { i++; v /= 100 } return v }
  function term() { let v = percent(); while (peek() === '*' || peek() === '/') { const op = src[i++]; const r = percent(); v = op === '*' ? v * r : v / r } return v }
  function expr() { let v = term(); while (peek() === '+' || peek() === '-') { const op = src[i++]; const r = term(); v = op === '+' ? v + r : v - r } return v }
  try {
    const value = expr()
    if (i !== src.length || !Number.isFinite(value)) return null
    return Math.round(value * 1e10) / 1e10
  } catch { return null }
}
