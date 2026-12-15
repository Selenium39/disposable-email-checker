// Progressive enhancement for the checker form. Without JavaScript the form
// submits to /api/v1/check and the browser shows the raw JSON.
(function () {
  'use strict';
  var form = document.getElementById('check-form');
  var input = document.getElementById('check-input');
  var result = document.getElementById('check-result');
  if (!form || !input || !result) return;
  var T = window.__CHECKER_I18N__ || {};

  function esc(value) {
    return String(value).replace(/[&<>"']/g, function (ch) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[ch];
    });
  }

  function show(html, kind) {
    result.hidden = false;
    result.className = 'result' + (kind ? ' result-' + kind : '');
    result.innerHTML = html;
  }

  function showError(code) {
    var errors = T.errors || {};
    show('<p class="result-error">' + esc(errors[code] || errors.unknown || 'Request failed.') + '</p>', 'error');
  }

  function showVerdict(body) {
    var tier = (T.verdicts && T.verdicts[body.verdict]) || { label: body.verdict, meaning: '', action: '' };
    var html = '<div class="result-head"><span class="badge badge-' + esc(body.verdict) + '">' + esc(tier.label) + '</span>';
    html += '<code class="result-domain">' + esc(body.domain) + '</code></div>';
    html += '<p>' + esc(tier.meaning) + '</p>';
    html += '<p><strong>' + esc(T.shouldBlock) + '</strong> ' + esc(tier.action) + '</p>';
    if (body.matchedDomain) {
      html += '<p class="result-meta">' + esc(T.matched) + ' <code>' + esc(body.matchedDomain) + '</code></p>';
    }
    html += '<p class="result-meta"><a href="/api/v1/check?domain=' + encodeURIComponent(body.domain) + '">' + esc(T.rawJson) + '</a></p>';
    show(html, body.verdict);
  }

  form.addEventListener('submit', function (event) {
    event.preventDefault();
    var value = input.value.trim();
    if (!value) {
      showError('missing_domain');
      return;
    }
    show('<p class="result-loading">' + esc(T.loading) + '</p>', '');
    fetch('/api/v1/check?domain=' + encodeURIComponent(value), { headers: { accept: 'application/json' } })
      .then(function (res) {
        return res.json().then(function (body) {
          return { ok: res.ok, body: body };
        });
      })
      .then(function (answer) {
        if (answer.ok) showVerdict(answer.body);
        else showError(answer.body && answer.body.error ? answer.body.error.code : 'unknown');
      })
      .catch(function () {
        showError('network');
      });
  });
})();
