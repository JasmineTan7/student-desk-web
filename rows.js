/* Row standard (Version 186, with rows.css): text cut off with "…" in a one-line row shows its full text
   as a tooltip on hover or keyboard focus. Nothing is changed when the text fits. */
(function () {
  'use strict';
  var SEL = 'td, .rw-1, .trow .nm, .prow .tt, .prow .sub, .sp-row > span, .rsname, .sbn b, .sbn .sub';
  function tip(e) {
    var el = e.target && e.target.closest && e.target.closest(SEL); if (!el) return;
    if (el.scrollWidth > el.clientWidth + 1) { if (!el.title) { el.title = el.textContent.replace(/\s+/g, ' ').trim(); el.dataset.rwTip = '1'; } }
    else if (el.dataset.rwTip) { el.removeAttribute('title'); delete el.dataset.rwTip; }
  }
  document.addEventListener('mouseover', tip, true);
  document.addEventListener('focusin', tip, true);
})();
