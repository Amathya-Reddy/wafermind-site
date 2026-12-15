/* Keep links from the earlier atlas and portfolio working after the Home redesign. */
(() => {
  const founderAnchors = new Set([
    '#about','#research','#memristor','#transport','#lattice','#cmos',
    '#ecg','#fpga','#experience','#milestones','#contact','#resume-bot',
    '#avatar-scene','#avatar-controls','#avatar-instructions',
  ]);
  function redirectLegacy() {
    const {hash,pathname,search} = window.location;
    const home = pathname.endsWith('/') || pathname.endsWith('/index.html');
    const tour = /^#(tour-|visit-|expedition$|award-title$)/.test(hash);
    const target = hash.startsWith('#atlas-') && !home ? './'
      : tour && !pathname.endsWith('/tour.html') ? 'tour.html'
      : founderAnchors.has(hash) ? 'founder.html' : null;
    if (!target) return;
    const next = new URL(target, window.location.href);
    next.search = search;
    next.hash = hash;
    window.location.replace(next.href);
  }
  addEventListener('hashchange',redirectLegacy);
  redirectLegacy();
})();
