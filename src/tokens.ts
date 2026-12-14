// One fixed blueprint palette: deep cyanotype paper, pale ink, a single warm accent.
export const C = {
  paper: '#0d2f6b',
  poche: '#24549f', // the solid fill on cut walls
  ink: '#e4eeff',
  faint: '#3d67aa',
  accent: '#ffd166',
}

export const reduced = typeof window !== 'undefined' && window.matchMedia('(prefers-reduced-motion: reduce)').matches
export const narrow = () => window.innerWidth / window.innerHeight < 0.8 || window.innerWidth < 760
