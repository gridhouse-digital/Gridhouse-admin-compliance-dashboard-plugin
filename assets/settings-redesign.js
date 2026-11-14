/* Redesigned settings shell (redesign switch on). Presentation only: moves the page's own content into the shell,
 * shows one section of the main Settings page at a time, adds a filter and select-all to the packet course pickers,
 * and offers the unsaved-changes bar. Forms, field names, values, nonces and save handlers are untouched: nothing
 * this script adds has a name, so nothing it adds is posted. Without JavaScript the shell is hidden and the page
 * shows as WordPress printed it. */
(function () {
  'use strict';
  var shell = document.getElementById('ghca-set-shell');
  var body = shell && shell.querySelector('[data-ghca-set-body]');
  var content = document.getElementById('wpbody-content');
  if (!shell || !body || !content) { return; }
  var each = function (list, fn) { Array.prototype.forEach.call(list, fn); };
  var parse = function (attr) { try { return JSON.parse(shell.getAttribute(attr) || '{}') || {}; } catch (err) { return {}; } };
  var i18n = parse('data-ghca-set-i18n');
  var t = function (key, fallback) { return typeof i18n[key] === 'string' ? i18n[key] : fallback; };

  // Page notices (WordPress and plugin) go above the section, the page itself into the section body. They are marked
  // .inline so WordPress's common.js does not move them back under the (hidden) page heading.
  var main = shell.querySelector('[data-ghca-set-main]');
  var title = shell.querySelector('.ghca-set-title');
  each(content.querySelectorAll(':scope > .notice, :scope > .updated, :scope > .error'), function (n) {
    n.classList.add('inline');
    main.insertBefore(n, title);
  });
  each(content.querySelectorAll(':scope > .wrap'), function (w) { body.appendChild(w); });

  // ---- Main Settings page: show only the blocks that make up the current section. ----
  // A block is shown when it is an anchor, sits inside one, or contains one; every other top-level block of the page,
  // of its settings form and every field-group card is hidden. The Dashboard URL line only shows under System.
  var candidates = function () {
    var list = [];
    each(body.querySelectorAll('.wrap'), function (w) { each(w.children, function (c) { list.push(c); }); });
    each(body.querySelectorAll('form'), function (f) {
      if (f.querySelector('.ghca-settings-section')) { each(f.children, function (c) { list.push(c); }); }
    });
    each(body.querySelectorAll('.ghca-set-group'), function (g) { list.push(g); });
    return list.filter(function (el) {
      return !el.matches('input[type="hidden"], script, template, style, .submit, h1, .notice, .updated, .error');
    });
  };
  var applyAnchors = function (ids) {
    var targets = ids.map(function (id) { return document.getElementById(id); }).filter(function (el) { return el && body.contains(el); });
    if (!targets.length) { return; }
    var keep = function (el) { return targets.some(function (a) { return a === el || a.contains(el) || el.contains(a); }); };
    each(candidates(), function (el) {
      el.hidden = !keep(el);
      if (!el.hidden && el.tagName === 'DETAILS') { el.open = true; }
    });
    // A settings form's own Save button shows only when one of its blocks is shown.
    each(body.querySelectorAll('form'), function (f) {
      var submit = f.querySelector(':scope > .submit');
      if (submit && f.querySelector('.ghca-settings-section')) {
        submit.hidden = !targets.some(function (a) { return f.contains(a); });
      }
    });
  };
  var anchors = (shell.getAttribute('data-ghca-set-anchors') || '').split(' ').filter(Boolean);
  if (anchors.length) { applyAnchors(anchors); }
  shell.classList.add('is-ready');

  // A field in a hidden section must never block a save silently: on "invalid", show that section, say what is
  // wrong, and focus the field (the browser's own message cannot show on a hidden field).
  var groups = parse('data-ghca-set-groups');
  var invalidBox = shell.querySelector('[data-ghca-set-invalid]');
  var reported = false;
  var ownerOf = function (field) {
    return Object.keys(groups).find(function (k) {
      return (groups[k].anchors || []).some(function (id) { var a = document.getElementById(id); return a && a.contains(field); });
    }) || '';
  };
  var showGroup = function (key) {
    applyAnchors(groups[key].anchors);
    if (title) { title.textContent = groups[key].label; }
    each(shell.querySelectorAll('.ghca-set-nav-i'), function (a) {
      if (a.getAttribute('href') === groups[key].url) { a.setAttribute('aria-current', 'page'); } else { a.removeAttribute('aria-current'); }
    });
    var pick = shell.querySelector('[data-ghca-set-pick]');
    if (pick) { pick.value = groups[key].url; }
    if (window.history && window.history.replaceState) { window.history.replaceState(null, '', groups[key].url); }
  };
  body.addEventListener('invalid', function (e) {
    var field = e.target;
    if (reported || !field || !field.closest) { return; }
    reported = true;
    window.setTimeout(function () { reported = false; }, 0);
    var key = ownerOf(field);
    if (key && field.closest('[hidden]')) { showGroup(key); }
    var block = field.closest('details');
    if (block) { block.open = true; }
    var row = field.closest('tr');
    var name = row && row.querySelector('th') ? row.querySelector('th').textContent.trim() : (field.getAttribute('aria-label') || field.name || '');
    if (invalidBox) {
      invalidBox.querySelector('[data-ghca-set-invalid-msg]').textContent = (key ? groups[key].label + ' — ' : '') + name + ': ' + field.validationMessage;
      invalidBox.hidden = false;
    }
    window.setTimeout(function () {
      field.focus();
      if (field.reportValidity) { field.reportValidity(); }
    }, 0);
  }, true);

  // Narrow screens: the section picker navigates.
  var pick = shell.querySelector('[data-ghca-set-pick]');
  if (pick) { pick.addEventListener('change', function () { window.location.href = pick.value; }); }

  // ---- Packet course pickers: two-column scroll box, filter, select shown, clear. ----
  // The save handler keeps the previous selection when more than 30 courses are posted for one packet type
  // (GHCA_Packet_Course_Selection::sanitize()), so "Select shown" stops at 30. The posted names, the hidden empty
  // value, the [complete] flag and every checkbox value are exactly as the page printed them.
  var LIMIT = 30;
  var el = function (tag, cls, text) { var n = document.createElement(tag); if (cls) { n.className = cls; } if (text) { n.textContent = text; } return n; };
  each(body.querySelectorAll('.ghca-course-picker'), function (fs) {
    var labels = Array.prototype.slice.call(fs.querySelectorAll(':scope > label'));
    if (!labels.length) { return; }
    var legend = fs.querySelector(':scope > legend');
    var name = legend ? legend.textContent.trim() : '';
    var list = el('div', 'ghca-picker-list');
    labels.forEach(function (l) { list.appendChild(l); });
    var empty = el('p', 'ghca-picker-empty', t('noMatch', 'No courses match the filter.'));
    empty.hidden = true;
    list.appendChild(empty);

    var tools = el('div', 'ghca-picker-tools');
    var search = el('input');
    search.type = 'search';
    search.placeholder = t('filter', 'Filter courses');
    search.setAttribute('aria-label', t('filterLabel', 'Filter %s').replace('%s', name));
    search.setAttribute('data-ghca-set-nodirty', '');
    search.setAttribute('autocomplete', 'off');
    var all = el('button', 'button', t('selectShown', 'Select shown'));
    all.type = 'button';
    var none = el('button', 'button', t('clear', 'Clear all'));
    none.type = 'button';
    var count = el('span', 'ghca-picker-count');
    count.setAttribute('aria-live', 'polite');
    tools.appendChild(search);
    tools.appendChild(all);
    tools.appendChild(none);
    tools.appendChild(count);
    // Visible notice when the cap applies, so a selection never stops at 30 silently.
    var notice = el('p', 'ghca-picker-limit');
    notice.setAttribute('role', 'status');
    notice.hidden = true;
    tools.appendChild(notice);
    var mode = '';
    var say = function (text, kind) { notice.textContent = text || ''; notice.hidden = !text; mode = text ? (kind || '') : ''; };
    if (legend && legend.nextSibling) { fs.insertBefore(tools, legend.nextSibling); } else { fs.insertBefore(tools, fs.firstChild); }
    fs.appendChild(list);

    var boxes = labels.map(function (l) { return l.querySelector('input[type="checkbox"]'); }).filter(Boolean);
    var checked = function () { return boxes.filter(function (b) { return b.checked; }).length; };
    var update = function () {
      var n = checked();
      count.textContent = t('count', '%1$d of %2$d selected').replace('%1$d', String(n)).replace('%2$d', String(LIMIT));
      count.classList.toggle('is-over', n > LIMIT);
      // Over the cap: warn. Back at or under it: drop the warning (the "stopped at 30" note stays until a box is unticked).
      if (n > LIMIT) { say(t('limitOver', 'More than %d courses are selected. Saving will keep the previous selection for this packet type; untick some first.').replace('%d', String(LIMIT)), 'over'); }
      else if (mode === 'over' || n < LIMIT) { say(''); }
    };
    var changed = function (box) { box.dispatchEvent(new Event('change', { bubbles: true })); update(); };
    search.addEventListener('input', function () {
      var q = search.value.trim().toLowerCase();
      var shown = 0;
      labels.forEach(function (l) { var on = !q || l.textContent.toLowerCase().indexOf(q) !== -1; l.hidden = !on; shown += on ? 1 : 0; });
      empty.hidden = shown > 0;
    });
    // Enter in the filter must not submit the packet form.
    search.addEventListener('keydown', function (e) { if (e.key === 'Enter') { e.preventDefault(); } });
    all.addEventListener('click', function () {
      var last = null;
      var skipped = 0;
      labels.forEach(function (l) {
        var b = l.querySelector('input[type="checkbox"]');
        if (!b || l.hidden || b.checked) { return; }
        if (checked() < LIMIT) { b.checked = true; last = b; } else { skipped++; }
      });
      if (last) { changed(last); }
      if (skipped) { say(t('limitHit', 'Stopped at %d courses, the most one packet type can hold. The rest of the shown courses were not selected.').replace('%d', String(LIMIT)), 'hit'); }
    });
    none.addEventListener('click', function () {
      var last = null;
      boxes.forEach(function (b) { if (b.checked) { b.checked = false; last = b; } });
      if (last) { changed(last); }
    });
    fs.addEventListener('change', update);
    update();
  });

  // ---- Unsaved-changes bar. ----
  var bar = shell.querySelector('[data-ghca-set-dirty]');
  var lastForm = null;
  var mark = function (e) {
    var target = e.target;
    var f = target && target.form;
    if (!f || f.getAttribute('method') === 'get' || f.closest('[hidden]') || target.hasAttribute('data-ghca-set-nodirty')) { return; }
    lastForm = f;
    if (bar) { bar.hidden = false; }
  };
  body.addEventListener('input', mark);
  body.addEventListener('change', mark);
  body.addEventListener('submit', function () { if (bar) { bar.hidden = true; } });
  if (bar) {
    bar.querySelector('[data-ghca-set-discard]').addEventListener('click', function () { window.location.reload(); });
    bar.querySelector('[data-ghca-set-save]').addEventListener('click', function () {
      if (!lastForm) { return; }
      if (typeof lastForm.requestSubmit === 'function') { lastForm.requestSubmit(); } else { lastForm.submit(); }
    });
  }
})();
