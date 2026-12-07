// Browser-only Q&A. The curated facts below are sourced from the public CV.
// No API, visitor tracking, storage, or user-controlled HTML.
const cv = 'assets/revanth-amathya-reddy-cv.pdf';
const cvPage = (page) => ({ href: `${cv}#page=${page}`, label: `Résumé · p. ${page}` });
const project = (id) => ({ href: `#${id}`, label: 'Project notes' });

const topics = [
  {
    id: 'overview', title: 'Research and skills at a glance',
    cues: ['what do you know', 'what does he know', 'what does revanth know', 'what do you do', 'what can you do', 'who is revanth', 'about revanth', 'about me', 'tell me about yourself', 'what are his skills', 'his skills', 'technical skills', 'expertise', 'background', 'main skills', 'research interests', 'research areas', 'summary', 'resume', 'cv', 'projects', 'skills', 'research', 'vlsi', 'semiconductor', 'electronics'],
    text: 'Revanth studies Electronics and Communication Engineering at RGUKT Basar. His résumé centers on semiconductor device physics, memristive switching and nanoscale transport, CMOS process and device simulation, and computational materials. It also documents Verilog/FPGA work, MATLAB signal processing, and cleanroom and characterization training.',
    sources: [cvPage(1), cvPage(2), { href: '#research', label: 'Selected work' }],
    detail: 'His current research models HfO₂ resistive switching in Sentaurus. The portfolio also shows MXene current–voltage measurements, an Nb₂CO₂ electronic-structure study, a CMOS simulation, an ECG filtering project, and a Spartan-6 calendar.',
  },
  {
    id: 'hfo', title: 'HfO₂ memristor switching',
    cues: ['hfo2', 'hafnium oxide', 'hafnia', 'oxygen vacancy', 'oxygen vacancies', 'filament', 'filament evolution', 'trap assisted tunneling', 'energy band', 'energy bands', 'rram', 'memristor', 'memristors', 'resistive switching'],
    text: 'Revanth is developing a multiscale HfO₂ memristor model in Synopsys Sentaurus, coupling oxygen-vacancy filament evolution to device-level simulation. His résumé describes using trap-assisted tunneling to model defect-mediated transport and analyzing the electrostatic potential, energy bands, and resistive-switching behavior. This work is ongoing.',
    sources: [cvPage(1), project('memristor')],
    detail: 'The modeling connects how a conductive vacancy filament changes to what is observable electrically. The résumé lists the modeling methods, but does not report a measured performance result for this project.',
  },
  {
    id: 'mxene', title: 'MXene device measurements',
    cues: ['mxene', 'wo3', 'ito', 'schottky', 'space charge limited conduction', 'sclc', 'i v', 'iv analysis', 'high resistance state', 'low resistance state', 'hrs', 'lrs', 'current voltage', 'transport', 'six devices', 'memristive devices'],
    text: 'Revanth characterized six MXene-based WO₃/ITO device architectures electrically, comparing their high- and low-resistance states. He used logarithmic current–voltage analysis to investigate whether the measurements were consistent with Schottky emission, space-charge-limited conduction, or tunneling. The résumé describes the investigation without naming a single mechanism as proven.',
    sources: [cvPage(1), project('transport')],
    detail: 'This was electrical characterization, distinct from his separate first-principles study of Nb₂CO₂. The résumé does not provide the individual current–voltage curves or establish a winning mechanism.',
  },
  {
    id: 'dft', title: 'DFT and computational materials',
    cues: ['dft', 'density functional theory', 'quantum espresso', 'espresso', 'vesta', 'nb2co2', 'mxene structure', 'electronic structure', 'computational materials', 'first principles', 'crystal structure', 'total energy', 'structural stability', 'ab initio'],
    text: 'Revanth used density functional theory in Quantum ESPRESSO to optimize the crystal structure of Nb₂CO₂ MXene and investigate its electronic properties. He evaluated structural stability with total-energy calculations and used VESTA to visualize structures and results.',
    sources: [cvPage(1), project('lattice')],
  },
  {
    id: 'tcad', title: 'CMOS, MOSFETs, and TCAD',
    cues: ['tcad', 'sentaurus', 'synopsys', 'sentaurus device', 'sentaurus process', 'cmos', 'mosfet', 'mosfets', 'short channel', 'threshold voltage', 'transfer curves', 'device simulation', 'ion implantation', 'oxidation', 'silvaco', 'atlas', 'device physics'],
    text: 'Revanth used Sentaurus Process to simulate CMOS fabrication steps such as oxidation, implantation, diffusion, annealing, gate formation, and metallization. Device simulations yielded transfer and output characteristics, carrier profiles, electric fields, and threshold voltage. The résumé also lists MOSFET electrostatics, short-channel effects, and Silvaco ATLAS among his skills.',
    sources: [cvPage(1), cvPage(2), project('cmos')],
    detail: 'Process simulation describes how the device structure is formed; device simulation describes its behavior after the structure is built, including how the current changes with bias and how fields and carriers are distributed. That process-to-device workflow is documented in his CMOS project.',
  },
  {
    id: 'fpga', title: 'Verilog and FPGA design',
    cues: ['verilog', 'hdl', 'fpga', 'spartan 6', 'spartan', 'vivado', 'rtl', 'register transfer', 'calendar', 'gregorian', 'keypad', 'digital design', 'hardware verification', 'date input', 'ddmmyyyy', 'nptel'],
    text: 'Revanth designed a Gregorian calendar in Verilog HDL for a Spartan-6 FPGA. A keypad accepts a DDMMYYYY date and the verified RTL computes its day of the week. The résumé lists AMD Vivado and an NPTEL digital design with Verilog certificate (Elite, 82%).',
    sources: [cvPage(1), cvPage(2), project('fpga')],
    detail: 'The project verifies a hardware datapath from keypad input to date computation on a Spartan-6. His résumé documents this project and Verilog training, but does not list SystemVerilog or UVM.',
  },
  {
    id: 'ecg', title: 'MATLAB signal processing',
    cues: ['ecg', 'electrocardiogram', 'signal processing', 'matlab', 'mit bih', 'spectral', 'frequency domain', 'noise', 'filtering', 'waveform', 'biomedical', 'signal reconstruction'],
    text: 'Revanth worked with MIT-BIH ECG data in MATLAB. He identified distortions in the frequency domain and used spectral filtering to reconstruct the waveform while preserving signal features.',
    sources: [cvPage(1), project('ecg')],
  },
  {
    id: 'fabrication', title: 'Fabrication and characterization',
    cues: ['fabrication', 'cleanroom', 'clean room', 'afm', 'keithley', 'smu', 'scs 4200', 'photolithography', 'spin coating', 'deposition', 'pvd', 'cvd', 'etching', 'atomic force microscopy', 'characterization tools', 'measurement instruments', 'lab skills'],
    text: 'Revanth gained hands-on exposure to photolithography, spin coating, PVD, CVD, etching, and atomic force microscopy at BITS Pilani’s Hyderabad Campus. His résumé lists the Keithley 2450 SMU and Keithley SCS-4200 among his characterization tools. At IIT Hyderabad he characterized memristive devices electrically.',
    sources: [cvPage(1), cvPage(2), { href: '#experience', label: 'Lab experience' }],
  },
  {
    id: 'training', title: 'Internships and training',
    cues: ['internship', 'internships', 'iit hyderabad', 'iith', 'bits pilani', 'bits hyderabad', 'iswdp', 'workforce development', 'summer research', 'experience', 'training', 'research intern'],
    text: 'Revanth interned at IIT Hyderabad from May to July 2026, characterizing memristive devices and studying electrical transport. He took part in BITS Pilani Hyderabad’s summer research program in June 2026 and completed remote training in Sentaurus TCAD through the India Semiconductor Workforce Development Program from June to August 2026.',
    sources: [cvPage(1), { href: '#experience', label: 'Experience timeline' }],
  },
  {
    id: 'quantum', title: 'Quantum computing training',
    cues: ['quantum computing', 'quantum gates', 'quantum algorithms', 'ibm quantum', 'quantum technologies', 'qubit', 'qubits', 'c dac', 'cdac', 'iit roorkee', 'qiskit'],
    text: 'Revanth’s résumé documents quantum computing training through C-DAC Hyderabad and IIT Roorkee, covering fundamentals, gates, algorithms, and IBM Quantum platforms. It also lists a 2026 Engineering Foundations of Quantum Technologies program. This is listed as training, not a completed quantum research project.',
    sources: [cvPage(1), cvPage(2), { href: '#experience', label: 'Training timeline' }],
  },
  {
    id: 'tools', title: 'Programming languages and EDA tools',
    cues: ['programming', 'programming languages', 'languages', 'coding', 'java', 'c programming', 'know c', 'use c', 'ltspice', 'eda', 'tools', 'software', 'simulation tools', 'spice', 'learned c'],
    text: 'The résumé lists Verilog HDL, C, and Java as languages and includes MATLAB and AMD Vivado for signal processing and digital design. Device and materials tools include Sentaurus Process and Device, Silvaco ATLAS, LTspice, Quantum ESPRESSO, and VESTA. The documented projects give the most detail for Verilog/FPGA, MATLAB, Sentaurus, and Quantum ESPRESSO.',
    sources: [cvPage(2)],
  },
  {
    id: 'education', title: 'Education and honors',
    cues: ['education', 'college', 'degree', 'studies', 'study', 'studying', 'ece', 'rgukt', 'basar', 'cgpa', 'gpa', 'score', 'graduation', 'graduate', '2027', 'medal', 'gate', 'gate rank', 'all india rank', 'rank', 'honors', 'achievements', 'polycet'],
    text: 'Revanth’s résumé lists a B.Tech in Electronics and Communication Engineering at RGUKT Basar, expected in 2027, with a CGPA of 8.86. It records a department silver medal for the second-highest ECE CGPA and All India Rank 2,389 in GATE EC 2026.',
    sources: [cvPage(1), cvPage(2), { href: '#milestones', label: 'Education and honors' }],
  },
  {
    id: 'certificates', title: 'Certifications',
    cues: ['certificate', 'certificates', 'certification', 'certifications', 'courses', 'coursera', 'vlsi design for industrial applications', 'l and t', 'nptel certificate'],
    text: 'The résumé lists Engineering Foundations of Quantum Technologies (2026), Chip-Based VLSI Design for Industrial Applications through L&T EduTech and Coursera (2025), and NPTEL’s Digital Design Using Verilog (Elite, 82%; 2024).',
    sources: [cvPage(2)],
  },
];

const starters = [
  ['What are his skills?', 'What are his main skills?'],
  ['CMOS & TCAD', 'What did he do with CMOS and TCAD?'],
  ['Memristor research', 'How does he model HfO₂ memristors?'],
  ['Verilog & FPGA', 'What has he built with Verilog and FPGA?'],
  ['Lab experience', 'What internships and lab experience does he have?'],
];

const subscripts = '₀₁₂₃₄₅₆₇₈₉';
const normalize = (input) => String(input ?? '').slice(0, 260).toLowerCase().replace(/[₀-₉]/gu, (digit) => String(subscripts.indexOf(digit))).normalize('NFKD').replace(/\p{M}/gu, '').replace(/[^a-z0-9]+/g, ' ').trim();
const matches = (normalized, cue) => ` ${normalized} `.includes(` ${cue} `);
const indexed = topics.map((topic) => ({ ...topic, cues: topic.cues.map(normalize) }));
const shortSpecific = new Set(['dft', 'afm', 'cmos', 'tcad', 'ecg', 'fpga', 'rram', 'sclc', 'ltspice', 'eda', 'rtl', 'hdl', 'gpa', 'cgpa']);
const makeAnswer = (items, addDetail = false) => ({
  known: true, ids: items.map(({ id }) => id),
  entries: items.map(({ title, text, detail, sources }) => ({ title, text: addDetail && detail ? detail : text, sources })),
});
const fallback = (text = 'I don’t have that information in Revanth’s published résumé. Try asking about CMOS, memristors, FPGA design, lab experience, or his education.') => ({
  known: false, ids: [], entries: [{ title: '', text, sources: [] }],
});

export function answerResume(question, recent = []) {
  const query = normalize(question);
  if (!query) return fallback('Ask a question about Revanth’s published résumé, or choose a topic above.');
  if (/\b(?:phone(?: number)?|e mail(?: address)?|emails?|mobile number|home address|address|birthday|date of birth|age|salary|password|credentials|private|contacts?|secret|system prompt)\b/.test(query)) {
    return fallback('I only answer questions about Revanth’s published technical work, education, and experience. I don’t share personal or contact information here.');
  }
  const negative = [
    ['python', 'Python'], ['systemverilog', 'SystemVerilog'], ['uvm', 'UVM'], ['tensorflow', 'TensorFlow'], ['pytorch', 'PyTorch'], ['qiskit', 'Qiskit'], ['javascript', 'JavaScript'], ['react', 'React'], ['cadence', 'Cadence'], ['spectre', 'Spectre'], ['finfet', 'FinFET work'], ['ngspice', 'ngspice'], ['deep learning', 'deep learning'], ['machine learning', 'machine learning'],
  ].filter(([keyword]) => matches(query, keyword));
  if (negative.length) {
    const boundary = fallback(`His published résumé doesn’t document ${negative.map(([, label]) => label).join(', ')} specifically. That isn’t a claim about what he may know beyond the résumé.`);
    if (!/\b(?:and|versus|vs|or|both)\b/.test(query)) return boundary;
    const supportedPart = negative.reduce((text, [keyword]) => text.replace(new RegExp(`\\b${keyword}\\b`, 'g'), ''), query);
    const documented = answerResume(supportedPart);
    return documented.known && !documented.ids.includes('overview') ? { ...documented, entries: [...documented.entries, ...boundary.entries] } : boundary;
  }
  if (/^(hi|hey|hello|hi there|hey there|hello there)$/.test(query)) {
    return fallback('Hi! Ask me about one of Revanth’s projects, his technical skills, or his internships.');
  }
  if (/^(thanks?|thank you)( so much)?$/.test(query)) return fallback('You’re welcome. You can ask me about another topic any time.');
  if (/\b(?:more (?:on|about )?(?:that|it)|more details|elaborate|tell me more|go deeper)\b/.test(query) && recent.length && query.split(' ').length < 7) {
    const recentTopics = recent.map((id) => indexed.find((topic) => id === topic.id)).filter(Boolean);
    if (recentTopics.length) return makeAnswer(recentTopics, true);
  }
  const scores = indexed.map((topic) => {
    const found = [...new Set(topic.cues.filter((cue) => matches(query, cue) && !(cue === 'what do you know' && query.includes('what do you know about '))))];
    const score = found.reduce((n, cue) => n + (cue.includes(' ') ? 4 + cue.split(' ').length : cue.length >= 5 || shortSpecific.has(cue) ? 3 : 2), 0);
    return { topic, found, score };
  }).filter(({ score }) => score).sort((a, b) => b.score - a.score);
  // Exact standalone "C" is a supported language, not a substring of CMOS.
  if (query === 'c') return makeAnswer([indexed.find(({ id }) => id === 'tools')]);
  if (!scores.length) return fallback();

  const explicitOverview = /\b(?:main skills|overview|skills overview|research interests|research areas)\b/.test(query);
  const leader = scores[0].topic.id === 'overview' && !explicitOverview ? (scores.find(({ topic }) => topic.id !== 'overview') ?? scores[0]) : scores[0];
  const second = scores.find(({ topic, score, found }) => topic.id !== leader.topic.id && topic.id !== 'overview' && score >= 3 && found.some((cue) => !leader.found.includes(cue)));
  const multi = /\b(?:and|versus|vs|compare|both)\b/.test(query);
  if (multi && second && leader.topic.id !== 'overview' && (second.score >= leader.score * .28 || second.found.some((cue) => cue.includes(' ')))) {
    return makeAnswer([leader.topic, second.topic].sort((a, b) => {
      const keyIndex = (id) => Math.min(...scores.find(({ topic }) => topic.id === id).found.map((cue) => query.indexOf(cue)));
      return keyIndex(a.id) - keyIndex(b.id);
    }));
  }
  return makeAnswer([leader.topic]);
}

const svg = '<svg width="19" height="19" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false"><path d="M20 11.5a7.5 7.5 0 0 1-7.5 7.5H5l1.6-3.2A7.5 7.5 0 1 1 20 11.5Z"/><path d="M9 11.5h.02m3.48 0h.02m3.48 0h.02"/></svg>';

export function mountResumeBot(container = document.getElementById('resume-bot')) {
  if (!container || container.querySelector('.wm-resume-launch')) return;
  container.innerHTML = `
    <button class="wm-resume-launch" type="button" aria-expanded="false" aria-controls="wm-resume-panel">${svg}<span>Ask about my work</span></button>
    <section class="wm-resume-panel" id="wm-resume-panel" aria-labelledby="wm-resume-title" hidden>
      <header class="wm-resume-header">
        <div><p class="wm-resume-kicker">Wafermind · résumé guide</p><h2 id="wm-resume-title">Ask about Revanth’s work</h2></div>
        <button class="wm-resume-close" type="button" aria-label="Close résumé chat"><svg width="19" height="19" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" aria-hidden="true" focusable="false"><path d="m6 6 12 12M18 6 6 18"/></svg></button>
      </header>
      <div class="wm-resume-scroller">
        <p class="wm-resume-intro">Ask about Revanth’s skills, projects, or training. Answers come from <a href="${cv}">his public résumé</a>. Your questions stay in this browser.</p>
        <div class="wm-resume-starters" role="group" aria-label="Suggested questions"></div>
        <div class="wm-resume-log" role="log" aria-label="Conversation" aria-live="polite" aria-relevant="additions"></div>
      </div>
      <form class="wm-resume-form">
        <label for="wm-resume-input" class="wm-resume-visually-hidden">Question about Revanth’s résumé</label>
        <input id="wm-resume-input" maxlength="240" placeholder="e.g. What FPGA work has he done?" autocomplete="off" required>
        <button class="wm-resume-send" type="submit">Send</button>
      </form>
    </section>`;

  const launcher = container.querySelector('.wm-resume-launch');
  const panel = container.querySelector('.wm-resume-panel');
  const close = container.querySelector('.wm-resume-close');
  const form = container.querySelector('form');
  const input = container.querySelector('input');
  const log = container.querySelector('.wm-resume-log');
  const scrollArea = container.querySelector('.wm-resume-scroller');
  const chips = container.querySelector('.wm-resume-starters');
  const zoomViewport = globalThis.visualViewport;
  let previousFocus = null;
  let recentTopics = [];

  const setAnchors = (expanded) => {
    launcher.setAttribute('aria-expanded', String(expanded));
    document.querySelectorAll('[data-resume-open]').forEach((trigger) => {
      trigger.setAttribute('aria-expanded', String(expanded));
      trigger.setAttribute('aria-controls', panel.id);
    });
  };
  setAnchors(false);

  function resize() {
    if (!zoomViewport || panel.hidden) return;
    container.style.setProperty('--wm-resume-visible', `${zoomViewport.height}px`);
    const keyboardInset = Math.max(0, document.documentElement.clientHeight - zoomViewport.height - zoomViewport.offsetTop);
    container.style.setProperty('--wm-resume-keyboard', `${keyboardInset}px`);
  }

  function show(opener = launcher) {
    if (!panel.hidden) return;
    previousFocus = opener;
    panel.hidden = false;
    setAnchors(true);
    launcher.hidden = true;
    resize();
    // The close button keeps keyboard focus in the dialog without bringing up the
    // phone keyboard automatically or obscuring the suggested questions.
    close.focus({ preventScroll: true });
  }

  function hide() {
    if (panel.hidden) return;
    panel.hidden = true;
    launcher.hidden = false;
    setAnchors(false);
    container.style.removeProperty('--wm-resume-keyboard');
    (previousFocus?.isConnected ? previousFocus : launcher).focus({ preventScroll: true });
  }

  function ask(question) {
    const value = question.trim().slice(0, 240);
    if (!value) return;
    const answer = answerResume(value, recentTopics);
    if (answer.known) recentTopics = answer.ids;
    const turn = document.createElement('div');
    turn.className = 'wm-resume-turn';
    const visitor = document.createElement('p');
    visitor.className = 'wm-resume-question';
    visitor.textContent = value;
    const responses = document.createElement('div');
    responses.className = 'wm-resume-answer';
    for (const entry of answer.entries) {
      if (entry.title) {
        const header = document.createElement('h3');
        header.textContent = entry.title;
        responses.append(header);
      }
      const copy = document.createElement('p');
      copy.textContent = entry.text;
      responses.append(copy);
      if (entry.sources.length) {
        const sources = document.createElement('div');
        sources.className = 'wm-resume-sources';
        for (const source of entry.sources) {
          const anchor = document.createElement('a');
          anchor.href = source.href;
          anchor.textContent = source.label;
          if (source.href.startsWith('#')) anchor.addEventListener('click', hide);
          sources.append(anchor);
        }
        responses.append(sources);
      }
    }
    turn.append(visitor, responses);
    if (log.children.length >= 20) log.firstElementChild?.remove();
    log.append(turn);
    requestAnimationFrame(() => { scrollArea.scrollTop = scrollArea.scrollHeight; });
    input.value = '';
  }

  for (const [label, question] of starters) {
    const chip = document.createElement('button');
    chip.type = 'button';
    chip.textContent = label;
    chip.addEventListener('click', () => ask(question));
    chips.append(chip);
  }
  launcher.addEventListener('click', () => show(launcher));
  close.addEventListener('click', hide);
  panel.addEventListener('keydown', (event) => {
    if (event.key === 'Escape' && !event.defaultPrevented) {
      event.preventDefault();
      hide();
    }
  });
  form.addEventListener('submit', (event) => {
    event.preventDefault();
    ask(input.value);
    input.focus({ preventScroll: true });
  });
  document.addEventListener('click', (event) => {
    const trigger = event.target instanceof Element && event.target.closest('[data-resume-open]');
    if (!trigger) return;
    event.preventDefault();
    if (panel.hidden) show(trigger);
    else close.focus({ preventScroll: true });
  });
  zoomViewport?.addEventListener('resize', resize);
  zoomViewport?.addEventListener('scroll', resize);
}

if (typeof document !== 'undefined') {
  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', () => mountResumeBot(), { once: true });
  } else {
    mountResumeBot();
  }
}
