// Kasmap web: figür seçimi, otomatik oynatma (hareket azaltma tercihine saygılı), hareket arama. Bağımlılık yok.
(function () {
  var reduce = window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches;
  // Telefonda yalnızca kendi mağazasının düğmesi; bilgisayarda ikisi de görünür.
  var os = /iPhone|iPad|iPod/.test(navigator.userAgent) ? 'is-ios' : /Android/.test(navigator.userAgent) ? 'is-android' : '';
  if (os) document.documentElement.classList.add(os);
  var videos = Array.prototype.slice.call(document.querySelectorAll('.shot video'));
  var paused = reduce;

  function ensureSrc(v) { if (!v.getAttribute('src')) v.src = v.dataset.cur; }
  if (videos.length) {
    if (!reduce) videos.forEach(function (v) { v.controls = false; });
    var io = 'IntersectionObserver' in window ? new IntersectionObserver(function (es) {
      es.forEach(function (e) {
        var v = e.target;
        if (e.isIntersecting && !paused) { var p = v.play(); if (p && p.catch) p.catch(function () { v.controls = true; }); } else v.pause();
      });
    }, { threshold: 0.35 }) : null;
    videos.forEach(function (v) { if (io) io.observe(v); else if (!paused) v.play(); });

    var pp = document.querySelector('.pp');
    function syncPP() {
      if (!pp) return;
      pp.setAttribute('aria-pressed', String(paused));
      pp.querySelector('span').textContent = paused ? pp.dataset.play : pp.dataset.pause;
    }
    syncPP();
    if (pp) pp.addEventListener('click', function () {
      paused = !paused;
      videos.forEach(function (v) { v.controls = paused; if (paused) v.pause(); else { var r = v.getBoundingClientRect(); if (r.bottom > 0 && r.top < innerHeight) v.play().catch(function () {}); } });
      syncPP();
    });

    var seg = document.querySelectorAll('.seg [data-fig]');
    function setFig(f) {
      seg.forEach(function (b) { b.setAttribute('aria-pressed', String(b.dataset.fig === f)); });
      videos.forEach(function (v) {
        var base = v.dataset[f]; if (!base) return;
        var was = !v.paused;
        v.poster = base + '.jpg'; v.src = base + '.mp4'; v.load();
        if (was && !paused) v.play().catch(function () {});
      });
      try { localStorage.setItem('kasmap-fig', f); } catch (e) {}
    }
    seg.forEach(function (b) { b.addEventListener('click', function () { setFig(b.dataset.fig); }); });
    try { var saved = localStorage.getItem('kasmap-fig'); if (saved && document.querySelector('.seg [data-fig="' + saved + '"]') && saved !== document.querySelector('.seg [aria-pressed=true]').dataset.fig) setFig(saved); } catch (e) {}
  }

  // 3B figür ekrana gelince yüklenir; WebGL yoksa ya da veri tasarrufu açıksa durağan görsel kalır
  var figs = document.querySelectorAll('[data-figure]');
  if (figs.length && 'IntersectionObserver' in window && !(navigator.connection && navigator.connection.saveData)) {
    var fo = new IntersectionObserver(function (es) {
      es.forEach(function (e) {
        if (!e.isIntersecting) return;
        fo.unobserve(e.target);
        import(e.target.dataset.figure).then(function (m) { return m.mount(e.target); }).catch(function () {});
      });
    }, { rootMargin: '200px' });
    figs.forEach(function (f) { fo.observe(f); });
  }
  // Dil menüsü: dışarı tıklayınca / Esc ile kapanır
  var lang = document.querySelector('.lang');
  if (lang) {
    document.addEventListener('click', function (e) { if (!lang.contains(e.target)) lang.removeAttribute('open'); });
    document.addEventListener('keydown', function (e) { if (e.key === 'Escape') lang.removeAttribute('open'); });
  }

  // Arama
  var form = document.querySelector('.search');
  if (!form) return;
  var input = form.querySelector('input'), list = form.querySelector('#results'), data = null, loading = null;
  var norm = function (s) { return s.toLowerCase().replace(/ı/g, 'i').replace(/ß/g, 'ss').normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9\u0900-\u097f]+/g, ' ').trim(); };
  function load() {
    if (data) return Promise.resolve();
    if (!loading) loading = fetch(form.dataset.index).then(function (r) { return r.json(); }).then(function (j) {
      data = j.map(function (r) { return { n: r[0], u: r[1], m: r[3], k: norm([r[0]].concat(r[2]).join(' ')), nn: norm(r[0]) }; });
    });
    return loading;
  }
  function show() {
    var q = norm(input.value);
    list.innerHTML = '';
    if (!q || !data) { list.hidden = true; return; }
    var words = q.split(' ');
    var hits = data.filter(function (d) { return words.every(function (w) { return d.k.indexOf(w) > -1; }); })
      .map(function (d) { return { d: d, s: d.nn.indexOf(q) === 0 ? 0 : d.nn.indexOf(q) > -1 ? 1 : 2 }; })
      .sort(function (a, b) { return a.s - b.s; }).slice(0, 8);
    if (!hits.length) { var li = document.createElement('li'); li.className = 'none'; li.textContent = form.dataset.none; list.appendChild(li); }
    var base = form.dataset.index.replace(/search\.json$/, '');
    hits.forEach(function (h) {
      var li = document.createElement('li'), a = document.createElement('a'), s = document.createElement('small');
      a.href = base + h.d.u + '/'; a.textContent = h.d.n; s.textContent = h.d.m; a.appendChild(s); li.appendChild(a); list.appendChild(li);
    });
    list.hidden = false;
  }
  input.addEventListener('focus', load);
  input.addEventListener('input', function () { load().then(show); });
  input.addEventListener('keydown', function (e) {
    if (e.key === 'ArrowDown') { var a = list.querySelector('a'); if (a) { e.preventDefault(); a.focus(); } }
    if (e.key === 'Escape') { list.hidden = true; }
  });
  list.addEventListener('keydown', function (e) {
    var a = document.activeElement;
    if (e.key === 'ArrowDown' && a.parentNode.nextSibling) { e.preventDefault(); a.parentNode.nextSibling.firstChild.focus(); }
    if (e.key === 'ArrowUp') { e.preventDefault(); (a.parentNode.previousSibling ? a.parentNode.previousSibling.firstChild : input).focus(); }
    if (e.key === 'Escape') { input.focus(); list.hidden = true; }
  });
  form.addEventListener('submit', function (e) { e.preventDefault(); var a = list.querySelector('a'); if (a) location.href = a.href; });
  document.addEventListener('click', function (e) { if (!form.contains(e.target)) list.hidden = true; });

  // 1RM hesaplama (formül: calc.mjs ile aynı)
  var rm = document.querySelector('[data-rm]');
  if (rm) {
    var f = rm.querySelector('form'), res = rm.querySelector('.rm-out'), bad = rm.querySelector('.rm-bad'), lang = document.documentElement.lang;
    var show = function (n) { return (Math.round(n * 2) / 2).toLocaleString(lang, { maximumFractionDigits: 1, useGrouping: false, numberingSystem: 'latn' }); };
    var calc = function () {
      var w = Number(f.w.value.trim().replace(',', '.')), r = Number(f.r.value.trim());
      var ok = w > 0 && w <= 2000 && r >= 1 && r <= 12 && r === Math.floor(r);
      bad.hidden = ok; res.hidden = !ok;
      var m = r === 1 ? w : (w * (1 + r / 30) + w * 36 / (37 - r)) / 2;
      if (ok) rm.querySelector('output').textContent = show(m);
      rm.querySelectorAll('[data-p]').forEach(function (c) { c.textContent = ok ? show(m * c.dataset.p / 100) : '-'; });
    };
    f.addEventListener('input', calc);
    f.addEventListener('submit', function (e) { e.preventDefault(); });
    calc();
  }
})();
