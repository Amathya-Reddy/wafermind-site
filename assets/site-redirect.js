/* Keep portfolio section links from before the homepage became the atlas. */
(() => {
  const founderAnchors = new Set([
    '#about', '#research', '#memristor', '#transport', '#lattice', '#cmos',
    '#ecg', '#fpga', '#experience', '#milestones', '#contact', '#resume-bot',
    '#avatar-scene', '#avatar-controls', '#avatar-instructions',
  ]);
  if (!founderAnchors.has(window.location.hash)) return;
  const founder = new URL('founder.html', window.location.href);
  founder.search = window.location.search;
  founder.hash = window.location.hash;
  window.location.replace(founder.href);
})();
