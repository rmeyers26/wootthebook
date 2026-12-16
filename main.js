/* =========================================================
   WOOT! — cinematic effects
   Plain JavaScript, no libraries. Every effect is optional:
   if this file fails to load, the page is still fully readable.
   ========================================================= */
(function () {
  'use strict';

  var reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  var root = document.documentElement;

  // Tell the CSS that JS is running, so it's safe to hide .reveal items
  // until they scroll into view.
  root.classList.add('js');

  // ---------- 1. Opening: slide the letterbox bars away ----------
  // This script is loaded with `defer`, so it runs as soon as the HTML is
  // parsed. We start the bars moving right away instead of waiting for the
  // 'load' event (which waits for every image and font and could keep the
  // screen dark for seconds on a slow phone). Two frames: one to paint the
  // bars, one to start the slide.
  requestAnimationFrame(function () {
    requestAnimationFrame(function () { document.body.classList.add('loaded'); });
  });

  // ---------- 2. Scroll reveal ----------
  var revealEls = document.querySelectorAll('.reveal');
  if ('IntersectionObserver' in window && !reduceMotion) {
    var revealObserver = new IntersectionObserver(function (entries) {
      entries.forEach(function (entry) {
        if (entry.isIntersecting) {
          entry.target.classList.add('in');
          revealObserver.unobserve(entry.target); // animate once only
        }
      });
    // Low threshold so text is fully visible by the time a fast scroller reaches it.
    }, { threshold: 0.05, rootMargin: '0px 0px -4% 0px' });
    revealEls.forEach(function (el) { revealObserver.observe(el); });
  } else {
    revealEls.forEach(function (el) { el.classList.add('in'); });
  }

  // ---------- 3. Count-up numbers ----------
  // Each <b data-count="1300"> counts from 0 to its value when visible.
  // The digits are aria-hidden; a .sr-only sibling in the HTML always holds the
  // real value, so screen readers never hear "0" or a half-counted number.
  var counters = document.querySelectorAll('[data-count]');
  function runCounter(el) {
    var target = parseInt(el.getAttribute('data-count'), 10);
    var duration = 1200;
    var start = null;
    function step(ts) {
      if (start === null) start = ts;
      var t = Math.min((ts - start) / duration, 1);
      var eased = 1 - Math.pow(1 - t, 4);           // fast start, slow finish
      el.textContent = Math.round(target * eased).toLocaleString('en-US');
      if (t < 1) requestAnimationFrame(step);
    }
    requestAnimationFrame(step);
  }
  if ('IntersectionObserver' in window && !reduceMotion) {
    var countObserver = new IntersectionObserver(function (entries) {
      entries.forEach(function (entry) {
        if (entry.isIntersecting) {
          runCounter(entry.target);
          countObserver.unobserve(entry.target);
        }
      });
    }, { threshold: 0.6 });
    counters.forEach(function (el) { el.textContent = '0'; countObserver.observe(el); });
  }

  // ---------- 4. Scroll-linked effects (one shared rAF loop) ----------
  var header = document.querySelector('.site-header');
  var progress = document.querySelector('.progress');
  var moon = document.querySelector('.moon');
  var parallaxEls = document.querySelectorAll('[data-parallax]');
  var stills = document.querySelectorAll('.still-frame img');
  var ticking = false;

  // Performance note: reading a layout value (getBoundingClientRect, scrollHeight)
  // right after writing a style forces the browser to recalculate layout
  // immediately ("layout thrashing"). So each frame we do ALL reads first,
  // collect the results, then do ALL writes.
  var wide = window.innerWidth > 900;
  var docH = 0;                       // cached; re-measured on resize/load only
  var heroEl = document.querySelector('.hero');
  var heroH = 0;
  function measure() {
    docH = document.documentElement.scrollHeight - window.innerHeight;
    heroH = heroEl ? heroEl.offsetHeight : window.innerHeight;
    wide = window.innerWidth > 900;
  }

  function onScroll() {
    var y = window.scrollY;
    var vh = window.innerHeight;

    // ---- READ phase ----
    var parallaxOffsets = [];
    var kenBurns = [];
    if (!reduceMotion) {
      if (wide) {
        parallaxEls.forEach(function (el) {
          var rect = el.getBoundingClientRect();
          parallaxOffsets.push((rect.top + rect.height / 2 - vh / 2) * parseFloat(el.dataset.parallax));
        });
      }
      stills.forEach(function (img) {
        var rect = img.parentElement.getBoundingClientRect();
        var p = 1 - (rect.top + rect.height) / (vh + rect.height); // 0 → 1 while visible
        kenBurns.push(Math.max(0, Math.min(1, p)));
      });
    }

    // ---- WRITE phase ----
    header.classList.toggle('scrolled', y > 40);
    // Once the hero's own Buy button has scrolled away, show the header
    // button (desktop) or bottom bar (phones). heroH is measured in measure().
    document.body.classList.toggle('past-hero', y > heroH * 0.75);
    progress.style.transform = 'scaleX(' + (docH > 0 ? Math.min(y / docH, 1) : 0) + ')';
    if (reduceMotion) return;

    // Moon drifts up slower than the page = feels far away.
    if (moon && y < vh * 1.2) moon.style.translate = '0 ' + (y * 0.25) + 'px';

    // Illustrations float at slightly different speeds (parallax), wide screens only.
    parallaxEls.forEach(function (el, i) {
      el.style.setProperty('translate', wide ? '0 ' + parallaxOffsets[i].toFixed(1) + 'px' : 'none');
    });
    // Ken Burns: each still zooms in a bit as it crosses the screen.
    stills.forEach(function (img, i) {
      img.style.setProperty('--kb', kenBurns[i].toFixed(3));
    });
  }

  window.addEventListener('scroll', function () {
    if (!ticking) {
      ticking = true;
      requestAnimationFrame(function () { onScroll(); ticking = false; });
    }
  }, { passive: true });
  window.addEventListener('resize', function () { measure(); onScroll(); });
  // Measure once the page (fonts, images) has finished laying out, so the
  // first measurement isn't taken mid-load and thrown away.
  window.addEventListener('load', function () { measure(); onScroll(); });
  measure();
  onScroll();

  // ---------- 5. 3D tilt on the book cover ----------
  var tilt = document.querySelector('[data-tilt]');
  var canHover = window.matchMedia('(hover: hover)').matches;
  if (tilt && canHover && !reduceMotion) {
    tilt.addEventListener('mousemove', function (e) {
      var r = tilt.getBoundingClientRect();
      var x = (e.clientX - r.left) / r.width;   // 0 → 1 across the cover
      var y = (e.clientY - r.top) / r.height;   // 0 → 1 down the cover
      tilt.style.setProperty('--ry', ((x - 0.5) * 16).toFixed(2) + 'deg');
      tilt.style.setProperty('--rx', ((0.5 - y) * 12).toFixed(2) + 'deg');
      tilt.style.setProperty('--gx', (x * 100).toFixed(0) + '%');
      tilt.style.setProperty('--gy', (y * 100).toFixed(0) + '%');
    });
    tilt.addEventListener('mouseleave', function () {
      tilt.style.setProperty('--rx', '0deg');
      tilt.style.setProperty('--ry', '0deg');
    });
  }

  // ---------- 6. Flock of pigeons crossing the sky ----------
  // A <canvas> is a blank drawing surface. Each frame we clear it and
  // redraw every bird a few pixels further along, with wings flapping.
  var canvas = document.querySelector('.flock');
  if (!canvas || reduceMotion) return;
  var ctx = canvas.getContext('2d');
  var birds = [];
  var width = 0, height = 0, dpr = 1;
  var running = false;

  function sizeCanvas() {
    dpr = Math.min(window.devicePixelRatio || 1, window.innerWidth < 700 ? 1.5 : 2);
    width = canvas.clientWidth;
    height = canvas.clientHeight;
    canvas.width = width * dpr;
    canvas.height = height * dpr;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  }

  function makeBird(startAnywhere) {
    var depth = Math.random();                    // 0 = far away, 1 = close
    return {
      x: startAnywhere ? Math.random() * width : -40 - Math.random() * 200,
      y: height * (0.08 + Math.random() * 0.6),
      size: 5 + depth * 15,                       // closer birds look bigger…
      speed: 0.4 + depth * 1.3,                   // …and move faster (parallax)
      flap: Math.random() * Math.PI * 2,          // each bird flaps out of sync
      flapSpeed: 0.08 + Math.random() * 0.06,
      drift: Math.random() * Math.PI * 2,         // gentle up/down wandering
      alpha: 0.35 + depth * 0.5
    };
  }

  function initBirds() {
    // Fewer birds on small screens so phones stay smooth.
    var count = width < 700 ? 10 : 28;
    birds = [];
    for (var i = 0; i < count; i++) birds.push(makeBird(true));
  }

  function drawBird(b) {
    var wing = Math.sin(b.flap) * b.size * 0.7;   // wing tip goes up and down
    ctx.beginPath();
    ctx.moveTo(b.x - b.size, b.y - wing);
    ctx.quadraticCurveTo(b.x - b.size * 0.4, b.y - wing * 0.9 - b.size * 0.3, b.x, b.y);
    ctx.quadraticCurveTo(b.x + b.size * 0.4, b.y - wing * 0.9 - b.size * 0.3, b.x + b.size, b.y - wing);
    ctx.lineWidth = Math.max(1.2, b.size * 0.16);
    ctx.lineCap = 'round';
    ctx.strokeStyle = 'rgba(8, 6, 12,' + b.alpha + ')';
    ctx.stroke();
  }

  function frame() {
    if (!running) return;
    ctx.clearRect(0, 0, width, height);
    for (var i = 0; i < birds.length; i++) {
      var b = birds[i];
      b.x += b.speed;
      b.flap += b.flapSpeed;
      b.drift += 0.01;
      b.y += Math.sin(b.drift) * 0.25;
      drawBird(b);
      if (b.x > width + 60) birds[i] = makeBird(false); // loop back in from the left
    }
    requestAnimationFrame(frame);
  }

  function start() { if (!running) { running = true; requestAnimationFrame(frame); } }
  function stop()  { running = false; }

  sizeCanvas();
  initBirds();
  window.addEventListener('resize', function () { sizeCanvas(); initBirds(); });

  // Only animate while the hero is on screen — saves battery.
  new IntersectionObserver(function (entries) {
    entries[0].isIntersecting ? start() : stop();
  }).observe(canvas.parentElement);
})();
