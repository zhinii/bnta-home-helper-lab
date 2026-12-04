// This classic script runs before the module graph, so a failed import cannot
// leave the initial loading message on screen forever.
(function () {
  var finished = false, failed = false, slow = false;
  var currentStage = 'Downloading the 3D application';
  var notice = document.getElementById('loading');
  var title = document.createElement('strong');
  var help = document.createElement('span');
  var detail = document.createElement('small');
  var retry = document.createElement('button');
  notice.textContent = '';
  notice.appendChild(title);notice.appendChild(help);notice.appendChild(detail);notice.appendChild(retry);
  retry.textContent = 'Reload home';retry.hidden = true;
  retry.onclick = function () { window.location.reload(); };
  function show() {
    title.textContent = currentStage + '…';
    help.textContent = slow ? 'This is taking longer than expected. You can keep waiting or reload. Check your connection if it stays here.' : 'The first visit downloads the house and simulation files.';
    retry.hidden = !slow;
  }
  var timer = window.setTimeout(function () { if (!finished && !failed) { slow = true;show(); } }, 20000);
  function fail(error) {
    if (finished || failed) return;
    failed = true;window.clearTimeout(timer);
    var message = String(error && error.message || error || 'Unknown startup error');
    title.textContent = 'The home could not start';
    help.textContent = /module specifier/i.test(message)
      ? 'A required 3D file could not be loaded. Reload to get the latest version.'
      : /fetch|network|load.*module|import.*module/i.test(message)
      ? 'A required application file did not load. Check your connection and reload.'
      : /WebAssembly|wasm|CompileError|structuredClone|Unexpected token|syntax/i.test(message)
      ? 'The browser could not start a required feature. Update your browser, then reload.'
      : 'Startup stopped before the house was ready. Reload to try again.';
    detail.textContent = currentStage + ': ' + message.slice(0,400);
    retry.hidden = false;
    document.getElementById('saveStatus').textContent = 'Home not loaded';
  }
  window.homeStartup = {
    stage: function (message) { if (!finished && !failed) { currentStage = message;show(); } },
    fail: fail,
    ready: function () { if (failed || finished) return;finished = true;window.clearTimeout(timer);notice.remove(); }
  };
  window.addEventListener('error', function (event) { if (event.error || event.message) fail(event.error || event.message); });
  window.addEventListener('unhandledrejection', function (event) { fail(event.reason); });
  show();
}());
