/* Driving School Centurion — site scripts */
(function () {
  'use strict';

  /* ---------- Settings (edit here) ---------- */
  var CONFIG = {
    whatsapp: '27826519915',
    email: 'schalksda@icloud.com',
    siteTag: '(Sent from the Driving School Centurion website)',
    // Add full links later, for example: 'https://www.facebook.com/yourpage'
    social: { facebook: '', tiktok: '' },
    timeZone: 'Africa/Johannesburg',
    // 0 = Sunday ... 6 = Saturday. Times in 24-hour format, null = closed.
    hours: {
      0: null,
      1: [8, 17], 2: [8, 17], 3: [8, 17], 4: [8, 17], 5: [8, 17],
      6: [9, 16]
    }
  };

  var reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  var $ = function (s, c) { return (c || document).querySelector(s); };
  var $$ = function (s, c) { return Array.prototype.slice.call((c || document).querySelectorAll(s)); };
  var DAY = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];

  /* ---------- Time in South Africa ---------- */
  function saNow() {
    try {
      var p = new Intl.DateTimeFormat('en-GB', {
        timeZone: CONFIG.timeZone, weekday: 'long', hour: '2-digit', minute: '2-digit', hour12: false
      }).formatToParts(new Date());
      var o = {};
      p.forEach(function (x) { o[x.type] = x.value; });
      return { day: DAY.indexOf(o.weekday), hour: parseInt(o.hour, 10) % 24, min: parseInt(o.minute, 10) };
    } catch (e) {
      var d = new Date();
      return { day: d.getDay(), hour: d.getHours(), min: d.getMinutes() };
    }
  }
  function pad(n) { return (n < 10 ? '0' : '') + n; }

  /* ---------- WhatsApp messages ---------- */
  function greeting() {
    var h = saNow().hour;
    return h < 12 ? 'Good morning' : (h < 18 ? 'Good afternoon' : 'Good evening');
  }
  function waLink(text) {
    var msg = text.replace(/^Hello Schalk,/, greeting() + ' Schalk,') + '\n\n' + CONFIG.siteTag;
    return 'https://wa.me/' + CONFIG.whatsapp + '?text=' + encodeURIComponent(msg);
  }
  function wireWhatsApp() {
    $$('[data-wa]').forEach(function (a) {
      a.setAttribute('href', waLink(a.getAttribute('data-wa')));
      a.setAttribute('target', '_blank');
      a.setAttribute('rel', 'noopener');
    });
  }

  /* ---------- Header: menu + scroll road ---------- */
  function initHeader() {
    var btn = $('.menu-btn'), nav = $('#nav');
    if (btn && nav) {
      btn.addEventListener('click', function () {
        var open = nav.classList.toggle('is-open');
        btn.setAttribute('aria-expanded', open);
        btn.setAttribute('aria-label', open ? 'Close menu' : 'Open menu');
      });
      $$('a', nav).forEach(function (a) {
        a.addEventListener('click', function () {
          nav.classList.remove('is-open');
          btn.setAttribute('aria-expanded', 'false');
        });
      });
      document.addEventListener('keydown', function (e) {
        if (e.key === 'Escape' && nav.classList.contains('is-open')) { btn.click(); btn.focus(); }
      });
    }
    var bar = $('.roadbar');
    function upd() {
      var max = document.documentElement.scrollHeight - window.innerHeight;
      var p = max > 0 ? Math.min(1, Math.max(0, window.scrollY / max)) : 0;
      if (bar) bar.style.setProperty('--sp', p.toFixed(4));
    }
    upd();
    window.addEventListener('scroll', upd, { passive: true });
    window.addEventListener('resize', upd);
  }

  /* ---------- Opening hours ---------- */
  function initHours() {
    var now = saNow();
    var today = CONFIG.hours[now.day];
    var minutes = now.hour * 60 + now.min;
    var open = !!today && minutes >= today[0] * 60 && minutes < today[1] * 60;

    var msg;
    if (open) {
      msg = 'Open now, closes at ' + pad(today[1]) + ':00';
    } else {
      var next = null, add = 0;
      if (today && minutes < today[0] * 60) { next = now.day; }
      else {
        for (var i = 1; i <= 7; i++) {
          var d = (now.day + i) % 7;
          if (CONFIG.hours[d]) { next = d; add = i; break; }
        }
      }
      var h = CONFIG.hours[next];
      var label = add === 0 ? 'today' : (add === 1 ? 'tomorrow' : DAY[next]);
      msg = 'Closed now, opens ' + label + ' at ' + pad(h[0]) + ':00';
    }
    $$('[data-status]').forEach(function (el) {
      el.classList.toggle('is-open', open);
      var t = $('.status__text', el);
      if (t) t.textContent = msg;
    });
    $$('[data-day]').forEach(function (li) {
      if (parseInt(li.getAttribute('data-day'), 10) === now.day) li.classList.add('is-today');
    });
  }

  /* ---------- 3D vehicle viewer ---------- */
  function initViewer() {
    var v = $('.viewer'), stage = $('.viewer__stage');
    if (!v || !stage) return;
    var tx = 0, ty = 0, cx = 0, cy = 0;       // target / current rotation (deg)
    var dragging = false, startX = 0, baseY = 0, last = 0, idle = true;
    var MAXY = 38, MAXX = 10;

    function setTarget(ry, rx) {
      ty = Math.max(-MAXY, Math.min(MAXY, ry));
      tx = Math.max(-MAXX, Math.min(MAXX, rx));
    }
    function pos(e) {
      var r = v.getBoundingClientRect();
      return { x: (e.clientX - r.left) / r.width - 0.5, y: (e.clientY - r.top) / r.height - 0.5 };
    }
    v.addEventListener('pointerdown', function (e) {
      dragging = true; idle = false; startX = e.clientX; baseY = ty;
      v.classList.add('is-drag');
      try { v.setPointerCapture(e.pointerId); } catch (x) {}
      $$('.viewer__ctrl button', v).forEach(function (b) { b.setAttribute('aria-pressed', 'false'); });
    });
    v.addEventListener('pointermove', function (e) {
      last = performance.now(); idle = false;
      if (dragging) {
        var dx = (e.clientX - startX) / v.clientWidth;
        setTarget(baseY + dx * 90, tx);
      } else if (e.pointerType === 'mouse') {
        var p = pos(e);
        setTarget(p.x * 20, -p.y * 12);
      }
    });
    function end() { dragging = false; v.classList.remove('is-drag'); last = performance.now(); }
    v.addEventListener('pointerup', end);
    v.addEventListener('pointercancel', end);
    v.addEventListener('pointerleave', function (e) { if (e.pointerType === 'mouse' && !dragging) { setTarget(0, 0); last = performance.now(); } });

    $$('.viewer__ctrl button', v).forEach(function (b) {
      b.addEventListener('click', function () {
        $$('.viewer__ctrl button', v).forEach(function (x) { x.setAttribute('aria-pressed', 'false'); });
        b.setAttribute('aria-pressed', 'true');
        idle = false; last = performance.now() + 4000;
        setTarget(parseFloat(b.getAttribute('data-ry')), parseFloat(b.getAttribute('data-rx') || 0));
      });
    });
    v.setAttribute('tabindex', '0');
    v.setAttribute('role', 'group');
    v.addEventListener('keydown', function (e) {
      if (e.key === 'ArrowLeft') { setTarget(ty - 10, tx); e.preventDefault(); }
      if (e.key === 'ArrowRight') { setTarget(ty + 10, tx); e.preventDefault(); }
      if (e.key === 'Escape' || e.key === '0') { setTarget(0, 0); }
      last = performance.now() + 3000; idle = false;
    });

    var visible = true;
    if ('IntersectionObserver' in window) {
      new IntersectionObserver(function (en) { visible = en[0].isIntersecting; if (visible) loop(); }, { threshold: 0 }).observe(v);
    }
    var t0 = performance.now();
    function loop(t) {
      if (!visible) return;
      t = t || performance.now();
      if (!reduce && !dragging && t - last > 2600) idle = true;
      if (idle && !reduce) {
        var s = (t - t0) / 1000;
        ty = Math.sin(s * 0.7) * 14;
        tx = Math.sin(s * 0.45) * 3;
      }
      cx += (tx - cx) * 0.09;
      cy += (ty - cy) * 0.09;
      stage.style.setProperty('--rx', cx.toFixed(2) + 'deg');
      stage.style.setProperty('--ry', cy.toFixed(2) + 'deg');
      requestAnimationFrame(loop);
    }
    if (reduce) { idle = false; }
    loop();
  }

  /* ---------- Journey road (scroll driven) ---------- */
  function initJourney() {
    var j = $('.journey');
    if (!j) return;
    function upd() {
      var r = j.getBoundingClientRect();
      var vh = window.innerHeight;
      var p = (vh * 0.55 - r.top) / r.height;
      p = Math.max(0, Math.min(1, p));
      j.style.setProperty('--p', p.toFixed(4));
    }
    upd();
    window.addEventListener('scroll', upd, { passive: true });
    window.addEventListener('resize', upd);
  }

  /* ---------- Testimonials ---------- */
  function initTestimonials() {
    var track = $('.t-track');
    if (!track) return;
    var prev = $('.t-prev'), next = $('.t-next');
    function step() { var c = $('.t-card', track); return c ? c.getBoundingClientRect().width + 19 : 360; }
    if (prev) prev.addEventListener('click', function () { track.scrollBy({ left: -step(), behavior: reduce ? 'auto' : 'smooth' }); });
    if (next) next.addEventListener('click', function () { track.scrollBy({ left: step(), behavior: reduce ? 'auto' : 'smooth' }); });
    $$('.t-card', track).forEach(function (card) {
      var q = $('.clamp', card);
      if (!q) return;
      if (q.scrollHeight - q.clientHeight > 4) {
        var b = document.createElement('button');
        b.type = 'button'; b.className = 't-more'; b.textContent = 'Read full testimonial';
        b.setAttribute('aria-expanded', 'false');
        b.addEventListener('click', function () {
          var open = q.classList.toggle('clamp');
          b.textContent = open ? 'Read full testimonial' : 'Show less';
          b.setAttribute('aria-expanded', open ? 'false' : 'true');
        });
        q.parentNode.insertAdjacentElement('afterend', b);
      }
    });
  }

  /* ---------- Gallery lightbox ---------- */
  function initGallery() {
    var dlg = $('dialog.lightbox');
    if (!dlg) return;
    var img = $('img', dlg);
    $$('.gallery button').forEach(function (b) {
      b.addEventListener('click', function () {
        var i = $('img', b);
        img.src = i.getAttribute('data-full') || i.src;
        img.alt = i.alt;
        if (dlg.showModal) dlg.showModal(); else dlg.setAttribute('open', '');
      });
    });
    dlg.addEventListener('click', function (e) { if (e.target === dlg) dlg.close(); });
  }

  /* ---------- Social links (shown once a link is added) ---------- */
  function initSocial() {
    ['facebook', 'tiktok'].forEach(function (k) {
      var url = CONFIG.social[k];
      $$('[data-social="' + k + '"]').forEach(function (li) {
        var a = $('a', li);
        if (url) { a.href = url; a.target = '_blank'; a.rel = 'noopener'; li.hidden = false; }
        else { li.hidden = true; }
      });
    });
  }

  /* ---------- Contact form → WhatsApp / email ---------- */
  function initForm() {
    var f = $('#enquiry');
    if (!f) return;
    function compose() {
      var d = {};
      ['name', 'area', 'service', 'when', 'note'].forEach(function (k) { d[k] = (f.elements[k].value || '').trim(); });
      var lines = ['Hello Schalk, my name is ' + d.name + '.'];
      lines.push('I would like to enquire about: ' + d.service + '.');
      if (d.area) lines.push('My pick-up area in Centurion: ' + d.area + '.');
      if (d.when) lines.push('Preferred days and times: ' + d.when + '.');
      if (d.note) lines.push('Additional details: ' + d.note);
      lines.push('Please let me know your availability.');
      return lines.join('\n');
    }
    f.addEventListener('submit', function (e) {
      e.preventDefault();
      if (!f.reportValidity()) return;
      window.open(waLink(compose()), '_blank', 'noopener');
    });
    var mail = $('#send-email');
    if (mail) mail.addEventListener('click', function () {
      if (!f.reportValidity()) return;
      var body = compose().replace(/^Hello Schalk,/, 'Hello Schalk,') + '\n\n' + CONFIG.siteTag;
      window.location.href = 'mailto:' + CONFIG.email + '?subject=' + encodeURIComponent('Driving lesson enquiry') + '&body=' + encodeURIComponent(body);
    });
    var pre = new URLSearchParams(window.location.search).get('service');
    if (pre && f.elements.service) {
      Array.prototype.forEach.call(f.elements.service.options, function (o) { if (o.value === pre) o.selected = true; });
    }
  }

  function init() {
    wireWhatsApp();
    initHeader();
    initHours();
    initViewer();
    initJourney();
    initTestimonials();
    initGallery();
    initSocial();
    initForm();
    $$('[data-year]').forEach(function (el) { el.textContent = new Date().getFullYear(); });
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init); else init();
})();
