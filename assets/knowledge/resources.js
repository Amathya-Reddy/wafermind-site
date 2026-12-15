// Named publications and organizations are kept separate from search links.
export const references = {
  oxide: [
    'Review',
    'Resistive switching memories based on metal oxides: mechanisms, reliability and scaling',
    'https://iopscience.iop.org/article/10.1088/0268-1242/31/6/063002/meta',
  ],
  compute: [
    'Review',
    'In-memory computing with resistive switching devices',
    'https://www.nature.com/articles/s41928-018-0092-2',
  ],
  tpu: [
    'Paper',
    'In-Datacenter Performance Analysis of a Tensor Processing Unit',
    'https://research.google/pubs/in-datacenter-performance-analysis-of-a-tensor-processing-unit/',
  ],
  verification: [
    'Paper',
    'Accelerating System Coherency Verification: An Approach for Early Integration and Test Automation',
    'https://research.google/pubs/accelerating-system-coherency-verification-an-approach-for-early-integration-and-test-automation/',
  ],
  hybrid: [
    'Review',
    'State-of-the-Art and Outlooks of Chiplets Heterogeneous Integration and Hybrid Bonding',
    'https://imapsjmep.org/article/40307-state-of-the-art-and-outlooks-of-chiplets-heterogeneous-integration-and-hybrid-bonding.pdf',
  ],
  metrology: [
    'Report',
    'IRDS 2024 · Metrology',
    'https://www.nist.gov/publications/international-roadmap-devices-and-systems-tm-2024-metrology',
  ],
  yield: [
    'Report',
    'IRDS 2024 · Yield enhancement',
    'https://irds.ieee.org/images/files/pdf/2024/2024IRDS_YE.pdf',
  ],
  reliability: [
    'Report',
    'Heterogeneous Integration Roadmap · Reliability',
    'https://eps.ieee.org/wp-content/uploads/2025/11/ch24_rel.pdf',
  ],
  oecd: [
    'Report',
    'OECD · Mapping the semiconductor value chain',
    'https://www.oecd.org/content/dam/oecd/en/publications/reports/2025/06/mapping-the-semiconductor-value-chain_5ba52971/4154cdbf-en.pdf',
  ],
  scaling: [
    'Report',
    'IRDS 2024 · More Moore',
    'https://irds.ieee.org/images/files/pdf/2024/2024IRDS_MM.pdf',
  ],
  openroad: ['Papers', 'OpenROAD publications', 'https://openroad.org/resources/publications'],
  imec: ['Research group', 'imec', 'https://www.imec-int.com/en'],
  nanofab: ['Research facility', 'NIST NanoFab', 'https://www.nist.gov/cnst/equipment'],
  nistTest: [
    'Research project',
    'NIST · Massively Parallel Reliability Test Platform',
    'https://www.nist.gov/programs-projects/massively-parallel-reliability-test-platform',
  ],
  eda: ['Research group', 'OpenROAD team', 'https://openroad.org/about/people'],
  google: [
    'Research group',
    'Google Research · System Performance',
    'https://research.google/teams/system-performance/',
  ],
  prc: [
    'Research group',
    'Georgia Tech · 3D Systems Packaging Research Center',
    'https://www.prc.gatech.edu/',
  ],
}

export const courses = {
  devices: [
    'MIT · Microelectronic Devices and Circuits',
    'https://ocw.mit.edu/courses/6-012-microelectronic-devices-and-circuits-fall-2005/',
  ],
  systems: [
    'MIT · Computation Structures',
    'https://ocw.mit.edu/courses/6-004-computation-structures-spring-2017/',
  ],
  fab: [
    'MIT · Micro/Nano Processing Technology',
    'https://ocw.mit.edu/courses/6-152j-micro-nano-processing-technology-fall-2005/',
  ],
  vlsi: [
    'MIT · Analysis and Design of Digital Integrated Circuits',
    'https://ocw.mit.edu/courses/6-374-analysis-and-design-of-digital-integrated-circuits-fall-2003/',
  ],
  test: ['NPTEL · Digital VLSI Testing', 'https://onlinecourses.nptel.ac.in/e-learning/preview/noc24_ee134'],
  packaging: ['NPTEL · Electronic Systems Packaging', 'https://nptel.ac.in/courses/108108031'],
}

export function researchLinks(domain) {
  const q = encodeURIComponent(domain.query)
  const entries = domain.research.map((id) => references[id])
  if (!entries.some(([kind]) => kind === 'Report')) entries.push(references.scaling)
  return [
    ...entries,
    ['Journal', 'Nature Electronics', 'https://www.nature.com/natelectron/'],
    ['Papers', 'Search Google Scholar', 'https://scholar.google.com/scholar?q=' + q],
    ['Reviews', 'Find review articles', 'https://scholar.google.com/scholar?q=' + q + '+review'],
    ['Patents', 'Search Google Patents', 'https://patents.google.com/?q=' + q],
  ]
}
