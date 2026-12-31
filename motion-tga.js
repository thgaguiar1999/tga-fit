/* TGA Fit — núcleo de motion vanilla (Thiago, 2026-12-29).
   Três peças que servem no site atual, sem React e sem peso de catálogo:
   1) bezierEasing — curva cúbica igual à do CSS (algoritmo da lib
      bezier-easing, MIT, Gaëtan Renaudeau) p/ animações em JS.
   2) springTo — mola física estilo Motion (motion-dom é MIT, Motion
      Division): indicador da barra inferior assenta com física, não
      com duração fixa.
   3) rollNumber — dígitos rolando estilo NumberFlow (MIT, Maxwell
      Barvian), núcleo vanilla: métricas sobem rolando, tabular.
   Licenças e fontes em THIRD-PARTY.md. Reduced-motion sempre respeitado
   por quem chama (app.js) e aqui dentro. */
(function (root, factory) {
  if (typeof module === "object" && module.exports) module.exports = factory();
  else root.TGAMotion = factory();
})(typeof self !== "undefined" ? self : this, function () {
  "use strict";

  // --- bezier-easing (MIT): Newton-Raphson + bisseção, igual ao CSS ---
  var NEWTON_ITERATIONS = 4, NEWTON_MIN_SLOPE = 0.001;
  var SUBDIVISION_PRECISION = 0.0000001, SUBDIVISION_MAX_ITERATIONS = 10;
  var kSplineTableSize = 11, kSampleStepSize = 1.0 / (kSplineTableSize - 1.0);
  function A(a1, a2) { return 1.0 - 3.0 * a2 + 3.0 * a1; }
  function B(a1, a2) { return 3.0 * a2 - 6.0 * a1; }
  function C(a1) { return 3.0 * a1; }
  function calcBezier(t, a1, a2) { return ((A(a1, a2) * t + B(a1, a2)) * t + C(a1)) * t; }
  function getSlope(t, a1, a2) { return 3.0 * A(a1, a2) * t * t + 2.0 * B(a1, a2) * t + C(a1); }
  function binarySubdivide(x, a, b, mX1, mX2) {
    var currentX, currentT, i = 0;
    do {
      currentT = a + (b - a) / 2.0;
      currentX = calcBezier(currentT, mX1, mX2) - x;
      if (currentX > 0.0) b = currentT; else a = currentT;
    } while (Math.abs(currentX) > SUBDIVISION_PRECISION && ++i < SUBDIVISION_MAX_ITERATIONS);
    return currentT;
  }
  function newtonRaphsonIterate(x, guessT, mX1, mX2) {
    for (var i = 0; i < NEWTON_ITERATIONS; ++i) {
      var slope = getSlope(guessT, mX1, mX2);
      if (slope === 0.0) return guessT;
      var currentX = calcBezier(guessT, mX1, mX2) - x;
      guessT -= currentX / slope;
    }
    return guessT;
  }
  function bezierEasing(mX1, mY1, mX2, mY2) {
    if (!(0 <= mX1 && mX1 <= 1 && 0 <= mX2 && mX2 <= 1))
      throw new Error("bezier x values must be in [0, 1] range");
    if (mX1 === mY1 && mX2 === mY2) return function (x) { return x; };
    var sampleValues = new Float32Array(kSplineTableSize);
    for (var i = 0; i < kSplineTableSize; ++i)
      sampleValues[i] = calcBezier(i * kSampleStepSize, mX1, mX2);
    function getTForX(x) {
      var intervalStart = 0.0, currentSample = 1;
      var lastSample = kSplineTableSize - 1;
      for (; currentSample !== lastSample && sampleValues[currentSample] <= x; ++currentSample)
        intervalStart += kSampleStepSize;
      --currentSample;
      var dist = (x - sampleValues[currentSample]) /
        (sampleValues[currentSample + 1] - sampleValues[currentSample]);
      var guessForT = intervalStart + dist * kSampleStepSize;
      var initialSlope = getSlope(guessForT, mX1, mX2);
      if (initialSlope >= NEWTON_MIN_SLOPE) return newtonRaphsonIterate(x, guessForT, mX1, mX2);
      if (initialSlope === 0.0) return guessForT;
      return binarySubdivide(x, intervalStart, intervalStart + kSampleStepSize, mX1, mX2);
    }
    return function (x) {
      if (x === 0 || x === 1) return x;
      return calcBezier(getTForX(x), mY1, mY2);
    };
  }
  // Curvas da casa (mesmas do styles.css --ease-*)
  var EASE = {
    premium: bezierEasing(0.4, 0, 0.2, 1),
    enter: bezierEasing(0.32, 0.72, 0, 1),
    exit: bezierEasing(0.3, 0, 1, 1),
    settle: bezierEasing(0.22, 1.18, 0.36, 1)
  };

  function reducedMotion() {
    return typeof matchMedia === "function" &&
      matchMedia("(prefers-reduced-motion: reduce)").matches;
  }

  // --- springTo (estilo Motion): mola com stiffness/damping/mass ---
  // onUpdate(valor) a cada frame; retorna cancel(). Assenta e chama
  // onRest uma vez. dt clampado: aba dormindo não explode a mola.
  function springTo(opts) {
    var from = opts.from, to = opts.to;
    var stiffness = opts.stiffness > 0 ? opts.stiffness : 380;
    var damping = opts.damping >= 0 ? opts.damping : 34;
    var mass = opts.mass > 0 ? opts.mass : 1;
    var velocity = isFinite(opts.velocity) ? opts.velocity : 0;
    var onUpdate = opts.onUpdate, onRest = opts.onRest || function () {};
    if (reducedMotion() || typeof requestAnimationFrame !== "function" ||
        !isFinite(from) || !isFinite(to)) {
      onUpdate(to); onRest(to);
      return function () {};
    }
    var x = from, raf = 0, last = null, cancelled = false;
    function frame(t) {
      if (cancelled) return;
      if (last === null) last = t;
      var dt = Math.min(0.032, Math.max(0.001, (t - last) / 1000));
      last = t;
      // integração semi-implícita em subpassos (estável em mola dura)
      var steps = Math.max(1, Math.ceil(dt / 0.008)), h = dt / steps;
      for (var i = 0; i < steps; i++) {
        var force = -stiffness * (x - to) - damping * velocity;
        velocity += (force / mass) * h;
        x += velocity * h;
      }
      if (Math.abs(x - to) < 0.001 && Math.abs(velocity) < 0.01) {
        onUpdate(to); onRest(to); return;
      }
      onUpdate(x);
      raf = requestAnimationFrame(frame);
    }
    raf = requestAnimationFrame(frame);
    return function cancel() {
      cancelled = true;
      if (raf && typeof cancelAnimationFrame === "function") cancelAnimationFrame(raf);
    };
  }

  // --- rollNumber (estilo NumberFlow vanilla): inteiro rolando ---
  // Cada dígito rola numa coluna 0-9; largura tabular, sem pular layout.
  // Valor final sempre exato; aria-label com o número final.
  function rollNumber(el, target, opts) {
    opts = opts || {};
    var dur = opts.duration || 850;
    target = Math.min(999999, Math.max(0, Math.round(Number(target) || 0)));
    if (!el || typeof document === "undefined") return;
    el.setAttribute("role", "img");
    el.setAttribute("aria-label", String(target));
    if (reducedMotion() || target === 0) { el.textContent = String(target); return; }
    var digits = String(target).split("");
    el.textContent = "";
    el.classList.add("nf");
    var cols = digits.map(function (d, i) {
      var col = document.createElement("span");
      col.className = "nf-col"; col.setAttribute("aria-hidden", "true");
      var strip = document.createElement("span");
      strip.className = "nf-strip";
      for (var n = 0; n <= 19; n++) {
        var s = document.createElement("span");
        s.className = "nf-digit"; s.textContent = String(n % 10);
        strip.appendChild(s);
      }
      col.appendChild(strip); el.appendChild(col);
      return { strip: strip, digit: Number(d) + 10, delay: i * 120 };
    });
    // dois frames: strip nasce em 0, depois rola com easing da casa
    requestAnimationFrame(function () {
      requestAnimationFrame(function () {
        cols.forEach(function (c) {
          c.strip.style.transition =
            "transform " + dur + "ms cubic-bezier(.32,.72,0,1) " + c.delay + "ms";
          c.strip.style.transform = "translateY(-" + c.digit + "em)";
        });
      });
    });
    // segurança: se a aba dormir no meio, o número final fica exato
    setTimeout(function () {
      if (el.isConnected) {
        cols.forEach(function (c) {
          c.strip.style.transition = "none";
          c.strip.style.transform = "translateY(-" + c.digit + "em)";
        });
      }
    }, dur + cols.length * 55 + 250);
  }

  return { bezierEasing: bezierEasing, EASE: EASE, springTo: springTo,
           rollNumber: rollNumber, reducedMotion: reducedMotion };
});
