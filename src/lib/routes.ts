export const routes = {
  index: { label: 'Home', path: '/', title: 'Semiconductor Pie', description: 'Explore eight connected fields of semiconductor engineering, from the physics of silicon to the systems that use it.' },
  lab: { label: 'Lab', path: '/lab/', title: 'Fab Atlas · Lab', description: 'Follow a CMOS half-adder from Verilog to a working system through 27 interactive lessons in chip design, wafer preparation, fabrication, test and packaging.' },
  build: { label: 'Build', path: '/build/', title: 'Build', description: 'Write, simulate and synthesize Verilog. Inspect each design stage and download compiler reports, waveforms and layouts.' },
  founder: { label: 'Founder', path: '/founder/', title: 'Founder', description: 'Revanth Amathya Reddy · Hyderabad, India' },
  account: { label: 'Account', path: '/account/', title: 'Account', description: '' },
} as const
export type Page = keyof typeof routes
export const navigation = Object.keys(routes) as Page[]
