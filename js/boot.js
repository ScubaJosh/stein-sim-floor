/* Stein Sim Floor — starts a layer: live connection to the sim, or the demo round with ?demo=1. */
(function (SF) {
  'use strict';
  SF.boot = function (opts) {
    var demo = SF.params.get('demo');
    if (SF.params.get('bg') === 'black') document.body.classList.add('preview-bg');
    if (SF.params.get('status') === '0') { var s = document.getElementById('status'); if (s) s.style.display = 'none'; }
    if (SF.params.get('debug') === '1') {
      var log = document.createElement('pre');
      log.style.cssText = 'position:fixed;right:1vmin;top:1vmin;width:46vmin;max-height:60vh;overflow:hidden;font:1.6vmin/1.35 monospace;color:#8c8;margin:0;opacity:.85';
      document.body.appendChild(log);
      SF.debug = function (name, data) { log.textContent = name + ' ' + JSON.stringify(data).slice(0, 140) + '\n' + log.textContent.slice(0, 4000); };
    }
    if (demo) {
      SF.status('Demo round', 'ok');
      SF.demo.play(function (name, data) { if (SF.debug) SF.debug(name, data); opts.onEvent(name, data); }, demo === 'fast' ? 0.4 : 1);
    } else {
      SF.connect({ key: opts.key, name: opts.name, onEvent: opts.onEvent, onRestart: opts.onRestart });
    }
  };
})(window.SF = window.SF || {});
