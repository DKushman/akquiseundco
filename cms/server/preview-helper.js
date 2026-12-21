/* Wird vom CMS nur in die eingebettete Vorschau eingefügt (nicht im neuen Tab):
   - Animationen aus, Seite verhält sich wie bei „Bewegung reduzieren“ → ruhige, schnelle Vorschau
   - Abschnitte markieren und per Klick auswählen
   - Modus „Text bearbeiten“: Texte direkt in der Vorschau ändern */
(function () {
  if (window.parent === window) return;
  var send = function (msg) { window.parent.postMessage(Object.assign({ cms: true }, msg), location.origin); };

  // Seiten-Skripte fragen „Bewegung reduzieren?“ – in der Vorschau immer ja (kein Smooth-Scroll, kein Zeilen-Split)
  var realMatch = window.matchMedia.bind(window);
  var fake = function (q, m) { return { matches: m, media: q, onchange: null, addEventListener: function () {}, removeEventListener: function () {}, addListener: function () {}, removeListener: function () {}, dispatchEvent: function () { return false; } }; };
  window.matchMedia = function (q) {
    if (/prefers-reduced-motion:\s*reduce/.test(q)) return fake(q, true);
    if (/prefers-reduced-motion:\s*no-preference/.test(q)) return fake(q, false);
    return realMatch(q);
  };
  var style = document.createElement('style');
  style.textContent = '*,*::before,*::after{animation:none!important;transition:none!important;scroll-behavior:auto!important;content-visibility:visible!important}'
    + '[data-cms-editable]{outline:1.5px dashed rgba(137,207,240,.95)!important;outline-offset:3px;cursor:text!important}'
    + 'img[data-cms-editable]{cursor:pointer!important}'
    // dekorative Bereiche (pointer-events:none) sollen in der Vorschau trotzdem Texte/Bilder anklickbar haben
    + 'img,picture,span,p,h1,h2,h3,h4,h5,h6,li,strong,em,dt,dd,blockquote,figcaption{pointer-events:auto!important}'
    + '[contenteditable]{outline:2px solid #89CFF0!important;outline-offset:3px;cursor:text!important;caret-color:#89CFF0}';
  document.head.appendChild(style);

  var ACCENT = '#89CFF0';
  var labels = {}, blocks = [], shared = [], selected = -1, hovered = -1, editMode = false;
  var IMG = /^src\/.+\.(jpe?g|png|webp|avif|gif|svg)$/i;

  // ---------- Markierung der Abschnitte ----------
  var box = document.createElement('div'), sel = document.createElement('div');
  [box, sel].forEach(function (el) { el.style.cssText = 'position:fixed;z-index:2147483646;pointer-events:none;border-radius:6px;display:none;'; document.documentElement.appendChild(el); });
  box.style.boxShadow = '0 0 0 1.5px rgba(137,207,240,.7) inset';
  sel.style.boxShadow = '0 0 0 2px ' + ACCENT + ' inset';
  var tag = document.createElement('span');
  tag.style.cssText = 'position:absolute;left:8px;top:8px;font:600 12px/1 system-ui,sans-serif;color:#0B2530;background:' + ACCENT + ';padding:5px 8px;border-radius:4px;';
  sel.appendChild(tag);
  var hoverTag = tag.cloneNode(); hoverTag.style.opacity = '.85'; box.appendChild(hoverTag);

  var chip = document.createElement('button');
  chip.type = 'button';
  chip.textContent = 'Bild ändern';
  chip.style.cssText = 'position:fixed;z-index:2147483647;display:none;font:600 12px/1 system-ui,sans-serif;color:#0B2530;background:' + ACCENT + ';border:0;padding:7px 10px;border-radius:4px;cursor:pointer;box-shadow:0 2px 8px rgba(0,0,0,.25)';
  document.documentElement.appendChild(chip);
  var chipHit = null;
  function showChip(hit) {
    chipHit = hit;
    if (!hit) { chip.style.display = 'none'; return; }
    var r = hit.img.getBoundingClientRect();
    chip.style.display = 'block';
    chip.style.top = Math.max(8, r.top + 12) + 'px';
    chip.style.left = Math.min(innerWidth - 110, r.right - 104) + 'px';
  }
  function pickImage(hit) {
    if (hit.idx >= 0) { selected = hit.idx; update(); send({ type: 'select', index: hit.idx }); }
    send({ type: 'image', src: hit.leaf.src, path: hit.leaf.path, value: hit.leaf.raw });
  }

  function wraps() { return Array.prototype.slice.call(document.querySelectorAll('[data-cms-block]')); }
  function rectOf(el) {
    var t = Infinity, b = -Infinity, l = Infinity, r = -Infinity;
    Array.prototype.forEach.call(el.children, function (k) {
      var x = k.getBoundingClientRect();
      if (!x.width && !x.height) return;
      t = Math.min(t, x.top); b = Math.max(b, x.bottom); l = Math.min(l, x.left); r = Math.max(r, x.right);
    });
    return t === Infinity ? null : { top: t, bottom: b, left: l, right: r };
  }
  function place(el, wrap, i, label) {
    var x = wrap && rectOf(wrap);
    if (!x) { el.style.display = 'none'; return; }
    el.style.display = 'block';
    el.style.top = Math.max(0, x.top) + 'px'; el.style.left = x.left + 'px';
    el.style.width = (x.right - x.left) + 'px';
    el.style.height = Math.max(0, Math.min(innerHeight, x.bottom) - Math.max(0, x.top)) + 'px';
    label.textContent = labels[i] || 'Abschnitt ' + (i + 1);
  }
  function update() {
    var list = wraps();
    place(sel, list[selected], selected, tag);
    if (hovered !== selected) place(box, list[hovered], hovered, hoverTag); else box.style.display = 'none';
  }

  // ---------- Texte finden, die zu einem Feld gehören ----------
  var norm = function (s) { return String(s).replace(/­/g, '').replace(/\s+/g, ' ').trim(); };
  function leaves(v, path, out) {
    if (typeof v === 'string') {
      var n = norm(v);
      if (n && !/^(src\/|\/|#|https?:|mailto:|tel:)/.test(n)) out.push({ path: path, v: n, raw: v });
    } else if (Array.isArray(v)) v.forEach(function (x, i) { leaves(x, path.concat(i), out); });
    else if (v && typeof v === 'object') Object.keys(v).forEach(function (k) { if (k.charAt(0) !== '_') leaves(v[k], path.concat(k), out); });
    return out;
  }
  // Quellen: zuerst der Abschnitt selbst, dann gemeinsame Inhalte (Team, Kundenstimmen …), die er anzeigt
  // Bereich unter dem Zeiger: ein Abschnitt (data-cms-block) oder Kopf/Fuß der Website (header/footer außerhalb der Abschnitte)
  function areaOf(el) {
    if (!el || !el.closest) return null;
    var b = el.closest('[data-cms-block]');
    if (b) return { el: b, idx: Number(b.getAttribute('data-cms-block')) };
    var r = el.closest('header, footer');
    return r ? { el: r, idx: -1 } : null;
  }
  function sources(idx) {
    var out = idx >= 0 ? [{ src: { index: idx }, data: blocks[idx] }] : [];
    shared.forEach(function (f) { out.push({ src: { file: f.name }, data: f.data }); });
    return out;
  }
  function allLeaves(idx) {
    var out = [];
    sources(idx).forEach(function (s) { leaves(s.data, [], []).forEach(function (l) { l.src = s.src; out.push(l); }); });
    return out;
  }
  function imageLeaves(idx) {
    var out = [];
    var walk = function (v, path, src) {
      if (typeof v === 'string') { if (IMG.test(v)) out.push({ path: path, raw: v, src: src }); }
      else if (Array.isArray(v)) v.forEach(function (x, i) { walk(x, path.concat(i), src); });
      else if (v && typeof v === 'object') Object.keys(v).forEach(function (k) { walk(v[k], path.concat(k), src); });
    };
    sources(idx).forEach(function (s) { walk(s.data, [], s.src); });
    return out;
  }
  // Bild unter dem Zeiger einem Bildfeld zuordnen (die Bild-URL enthält im Dev-Modus den Quellpfad)
  function imageHit(img, idx) {
    var url = '';
    try { url = decodeURIComponent((img.currentSrc || '') + ' ' + (img.getAttribute('src') || '') + ' ' + (img.getAttribute('srcset') || '')); } catch (x) { return null; }
    var list = imageLeaves(idx);
    for (var i = 0; i < list.length; i++) if (url.indexOf('/' + list[i].raw) >= 0) return { img: img, leaf: list[i], idx: idx };
    return null;
  }
  // Bild unter dem Zeiger (auch unter Overlays). bg = großes Hintergrundbild → eigener Knopf statt Klick auf die Fläche
  function findImage(e) {
    var area = areaOf(e.target);
    if (!area) return null;
    var wrap = area.el;
    var img = e.target.matches && e.target.matches('img') ? e.target : e.target.matches && e.target.matches('picture') ? e.target.querySelector('img') : null;
    if (!img) {
      // kleinstes sichtbares Bild des Abschnitts, das den Punkt enthält (auch unter Overlays)
      var best = Infinity, list = wrap.querySelectorAll('img');
      for (var i = 0; i < list.length; i++) {
        var q = list[i].getBoundingClientRect(), a = q.width * q.height;
        if (a && e.clientX >= q.left && e.clientX <= q.right && e.clientY >= q.top && e.clientY <= q.bottom && a < best && getComputedStyle(list[i]).visibility !== 'hidden') { best = a; img = list[i]; }
      }
    }
    var hit = img && imageHit(img, area.idx);
    if (!hit) return null;
    var r = img.getBoundingClientRect(), w = rectOf(wrap);
    hit.bg = !!w && r.width * r.height > 0.5 * (w.right - w.left) * (w.bottom - w.top);
    return hit;
  }
  // welche gemeinsame Datei die meisten Texte in diesem Bereich liefert (z. B. Kopf → navigation)
  function sharedFileOf(el) {
    var text = norm(el.textContent || ''), best = null, max = 0;
    shared.forEach(function (f) {
      var n = 0;
      leaves(f.data, [], []).forEach(function (l) { if (l.v.length > 2 && text.indexOf(l.v) >= 0) n++; });
      if (n > max) { max = n; best = f.name; }
    });
    return best;
  }
  function findEditable(e) {
    var area = areaOf(e.target);
    if (!area) return null;
    var wrap = area.el, idx = area.idx;
    var list = allLeaves(idx);
    if (!list.length) return null;
    var match = function (t) { t = norm(t); for (var i = 0; i < list.length; i++) if (list[i].v === t) return list[i]; return null; };
    // 1) genau der angeklickte Textknoten (z. B. Text neben einem fetten Teil)
    var r = document.caretRangeFromPoint ? document.caretRangeFromPoint(e.clientX, e.clientY) : null;
    var node = r && r.startContainer;
    // caretRangeFromPoint springt sonst zum nächstgelegenen Text – nur zählen, wenn der Punkt im Element des Textes liegt
    var inEl = function (n) { var q = n.parentElement && n.parentElement.getBoundingClientRect(); return q && e.clientX >= q.left && e.clientX <= q.right && e.clientY >= q.top && e.clientY <= q.bottom; };
    if (node && node.nodeType === 3 && wrap.contains(node) && inEl(node)) {
      var m = match(node.data);
      if (m) {
        var parent = node.parentElement;
        if (parent && norm(parent.textContent) === m.v) return { el: parent, leaf: m, idx: idx };
        return { node: node, leaf: m, idx: idx };
      }
    }
    // 2) das kleinste umgebende Element mit passendem Text
    for (var el = e.target; el && el !== wrap; el = el.parentElement) {
      if (el.nodeType !== 1 || el.matches('svg, svg *, img, picture')) continue;
      var mm = match(el.textContent);
      if (mm) return { el: el, leaf: mm, idx: idx };
    }
    return null;
  }

  var marked = null, editing = null;
  function mark(el) { if (marked === el) return; if (marked) marked.removeAttribute('data-cms-editable'); marked = el; if (el) el.setAttribute('data-cms-editable', ''); }
  function startEdit(hit) {
    var el = hit.el;
    if (!el) { el = document.createElement('span'); hit.node.parentNode.replaceChild(el, hit.node); }
    mark(null);
    el.textContent = hit.leaf.raw;
    el.setAttribute('contenteditable', 'plaintext-only');
    if (el.contentEditable !== 'plaintext-only') el.setAttribute('contenteditable', 'true');
    el.focus();
    editing = { el: el, idx: hit.idx, path: hit.leaf.path, src: hit.leaf.src };
    if (hit.idx >= 0) { selected = hit.idx; update(); send({ type: 'select', index: hit.idx }); }
    send({ type: 'edit-start' });
    var onInput = function () { send({ type: 'edit', src: editing.src, path: editing.path, value: (getComputedStyle(el).textTransform === 'none' ? el.innerText : el.textContent).replace(/\n+$/, '') }); };
    var finish = function () {
      if (!editing) return;
      el.removeEventListener('input', onInput);
      el.removeAttribute('contenteditable');
      editing = null;
      send({ type: 'edit-end' });
    };
    el.addEventListener('input', onInput);
    el.addEventListener('blur', finish, { once: true });
    el.addEventListener('keydown', function (k) {
      if (k.key === 'Escape' || (k.key === 'Enter' && !k.shiftKey)) { k.preventDefault(); el.blur(); }
    });
  }

  document.addEventListener('mousemove', function (e) {
    var w = e.target.closest && e.target.closest('[data-cms-block]');
    var i = w ? Number(w.getAttribute('data-cms-block')) : -1;
    if (i !== hovered) { hovered = i; update(); }
    if (editMode && !editing) {
      if (e.target === chip) return;
      var inLink = !(e.target.closest && e.target.closest('[data-cms-block]')) && e.target.closest && e.target.closest('a[href]');
      var hit = inLink ? null : findEditable(e);
      var im = findImage(e);
      mark(hit ? (hit.el || hit.node.parentElement) : im && !im.bg ? im.img : null);
      // Knopf „Bild ändern“, wenn ein Klick das Bild nicht direkt trifft (Hintergrund oder Text darüber)
      showChip(im && (im.bg || hit) ? im : null);
    }
  }, { passive: true });
  document.addEventListener('mouseleave', function () { hovered = -1; mark(null); showChip(null); update(); });
  addEventListener('scroll', function () { update(); showChip(null); }, { passive: true });
  addEventListener('resize', update, { passive: true });

  // Klick: im Textmodus direkt bearbeiten, sonst Abschnitt auswählen – Links werden nie geöffnet
  document.addEventListener('click', function (e) {
    if (e.target === chip) { e.preventDefault(); e.stopPropagation(); if (chipHit) pickImage(chipHit); return; }
    if (editing && editing.el.contains(e.target)) return;
    var w = e.target.closest && e.target.closest('[data-cms-block]');
    var area = areaOf(e.target);
    var link = e.target.closest && e.target.closest('a[href]');
    // Kopf/Fuß: Logo & Bilder tauschen, Texte (außer Links) direkt bearbeiten
    if (!w && area && editMode && !e.metaKey && !e.ctrlKey) {
      var imH = findImage(e);
      if (imH && !imH.bg) { e.preventDefault(); e.stopPropagation(); pickImage(imH); return; }
      var hitH = link ? null : findEditable(e);
      if (hitH) { e.preventDefault(); e.stopPropagation(); startEdit(hitH); return; }
    }
    // Links in Kopf/Fuß (Navigation) – und mit Strg/⌘ überall: die verlinkte Seite im CMS öffnen
    if (link && (!w || e.metaKey || e.ctrlKey)) {
      e.preventDefault(); e.stopPropagation();
      var u = new URL(link.href, location.href);
      if (u.origin === location.origin) send({ type: 'navigate', path: u.pathname.replace(/^\/__preview(?=\/)/, '') || '/', hash: u.hash });
      return;
    }
    // Knöpfe außerhalb der Abschnitte (z. B. Menü aufklappen) funktionieren normal
    if (!w && e.target.closest && e.target.closest('button, summary, label')) return;
    // freie Fläche in Kopf/Fuß: die gemeinsame Datei öffnen, aus der der Bereich seine Inhalte holt
    if (!w) {
      if (area) { e.preventDefault(); e.stopPropagation(); var f = sharedFileOf(area.el); if (f) send({ type: 'open', file: f }); }
      return;
    }
    e.preventDefault(); e.stopPropagation();
    if (editMode) {
      var hit = findEditable(e); if (hit) { startEdit(hit); return; }
      var im = findImage(e); if (im && !im.bg) { pickImage(im); return; }
    }
    selected = Number(w.getAttribute('data-cms-block')); update();
    send({ type: 'select', index: selected });
  }, true);
  document.addEventListener('submit', function (e) { e.preventDefault(); }, true);

  addEventListener('message', function (e) {
    if (e.origin !== location.origin || !e.data || !e.data.cms) return;
    var d = e.data;
    if (d.type === 'labels') { labels = d.labels || {}; update(); }
    if (d.type === 'blocks') blocks = d.blocks || [];
    if (d.type === 'shared') shared = d.shared || [];
    if (d.type === 'mode') { editMode = !!d.edit; if (!editMode) mark(null); }
    if (d.type === 'select') {
      selected = d.index;
      var w = wraps()[selected], x = w && rectOf(w);
      if (x && d.scroll) scrollTo(0, Math.max(0, scrollY + x.top - 72));
      update();
    }
  });

  // melden, sobald Layout und Schriften stehen – große Bilder nicht abwarten
  var sent = false;
  function ready() {
    if (sent) return; sent = true;
    (document.fonts ? document.fonts.ready : Promise.resolve()).then(function () { setTimeout(function () { update(); send({ type: 'ready', path: location.pathname, notFound: /^404\b/.test(document.title) }); }, 60); });
  }
  if (document.readyState !== 'loading') ready(); else document.addEventListener('DOMContentLoaded', ready);
  addEventListener('load', update);
})();
