/* sdnav.js (Version 183): one back stack for the on-screen Back button, Android Back (button and gesture) and browser Back.
   The layers array is the truth; browser history mirrors its depth. Load after stform.js and sp.js. */
var SDNav = (function () {
  var layers = [];                                   // {close: fn, guard: fn returning true if dirty, ask: fn(discard)}
  var depth = (history.state && history.state.sd) || 0;   // not 0 only after a reload
  var wait = '';                                     // '' | 'self' (our own go) | 'guard' (stepping forward again)
  var guarded = null, queued = false;

  function later() { if (!queued) { queued = true; setTimeout(sync, 0); } }

  /* once per tick, so "close then reopen" in the same click causes no history traffic */
  function sync() {
    queued = false;
    if (wait) return;
    if (layers.length > depth) { while (depth < layers.length) history.pushState({ sd: ++depth }, ''); }
    else if (layers.length < depth) { wait = 'self'; history.go(layers.length - depth); }
  }

  window.addEventListener('popstate', function (e) {
    var why = wait; wait = '';
    depth = (e.state && e.state.sd) || 0;
    if (why === 'self') return later();
    if (why === 'guard') { var g = guarded; guarded = null; if (g) g.ask(function () { g.guard = null; api.close(g); }); return later(); }
    if (depth > layers.length) return later();       // browser Forward: nothing to re-open
    while (layers.length > depth) {                  // the person pressed Back
      var top = layers[layers.length - 1];
      if (top.guard && top.guard()) {                // unsaved edits: step forward again, then ask
        guarded = top; wait = 'guard'; history.go(layers.length - depth); return;
      }
      layers.pop(); top.close();
    }
    later();
  });

  var api = {
    open: function (layer) { layers.push(layer); later(); return layer; },
    /* close from code (after Save, a drawer's own Cancel): no guard */
    close: function (layer) {
      var i = layers.indexOf(layer); if (i < 0) return;
      while (layers.length > i) layers.pop().close();
      later();
    },
    back: function () { history.back(); },           // on-screen Back and Cancel: same path as the phone
    top: function () { return layers[layers.length - 1]; },
    depth: function () { return layers.length; },
    has: function (layer) { return layers.indexOf(layer) >= 0; }
  };
  later();                                           // drop entries left over from before a reload
  return api;
})();

/* The app's existing drawer, confirm box and phone menu get a history entry, so Back closes them first. */
(function () {
  var drawerLayer = null, open0 = window.openDrawer, close0 = window.closeDrawer;
  window.openDrawer = function (title, html, foot) {
    open0(title, html, foot);
    if (!drawerLayer) drawerLayer = SDNav.open({ close: function () { drawerLayer = null; close0(); } });
  };
  window.closeDrawer = function () { if (drawerLayer) SDNav.close(drawerLayer); else close0(); };

  var confirm0 = window.confirmBox;
  window.confirmBox = function (title, html, yes) {
    var p = confirm0(title, html, yes);
    var layer = SDNav.open({ close: function () { var n = document.getElementById('mno'); if (n && n.onclick) n.click(); } });   // Back = "No"
    return p.then(function (v) { SDNav.close(layer); return v; });
  };

  var menuLayer = null, dock0 = window.dock;
  window.dock = function (o) {
    dock0(o);
    var sd = document.getElementById('side'), on = !!(sd && sd.classList.contains('open'));
    if (on && !menuLayer) menuLayer = SDNav.open({ close: function () { menuLayer = null; dock0(false); } });
    else if (!on && menuLayer) { var m = menuLayer; menuLayer = null; SDNav.close(m); }
  };
})();
