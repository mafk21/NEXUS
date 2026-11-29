// A damped spring turned into a CSS linear() easing, so the browser animates it on the compositor.
export function springSamples({ stiffness = 170, damping = 17, mass = 1, steps = 48 } = {}) {
  const dt = 1 / 240
  let x = 0, v = 0, t = 0
  const trace = [0]
  let settledFor = 0
  while (t < 4 && settledFor < 0.15) {
    const a = (-stiffness * (x - 1) - damping * v) / mass
    v += a * dt; x += v * dt; t += dt
    trace.push(x)
    settledFor = Math.abs(x - 1) < 0.0015 && Math.abs(v) < 0.01 ? settledFor + dt : 0
  }
  const out = []
  for (let i = 0; i <= steps; i++) out.push(trace[Math.min(trace.length - 1, Math.round((i / steps) * (trace.length - 1)))])
  out[steps] = 1
  return { samples: out, duration: Math.max(0.25, t - settledFor) }
}
export function springEasing(options) {
  const { samples, duration } = springSamples(options)
  return { easing: `linear(${samples.map(n => n.toFixed(4)).join(', ')})`, duration: Math.round(duration * 1000) }
}
