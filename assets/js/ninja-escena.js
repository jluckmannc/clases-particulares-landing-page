/* ==========================================================================
   Signo Ninja en la portada: una escena que se juega sola
   --------------------------------------------------------------------------
   Cuando la escena entra en pantalla al bajar, se ve una jugada completa con
   las animaciones y los sonidos de Signo Ninja (Juegos de matemática/
   signo-ninja.html): llega la hoja, se ilumina el número que manda el signo,
   se escribe la respuesta, el ninja se asoma y lanza un shuriken, y otro
   ninja cruza corriendo. No se puede tocar ni jugar: es solo una muestra.

   Sonido: los navegadores no dejan sonar nada hasta que la persona toca o
   hace clic en la página (bajar no cuenta). Antes de eso la escena corre en
   silencio; después, con el sonido del juego.

   Vuelve a jugarse cada vez que la escena sale de la pantalla y entra de
   nuevo. Con «reducir movimiento» se muestra quieta, ya resuelta.
   ========================================================================== */
(function () {
  "use strict";

  var host = document.querySelector("[data-ninja-escena]");
  if (!host || !("IntersectionObserver" in window) || !document.body.animate) return;

  var reduce = window.matchMedia("(prefers-reduced-motion: reduce)");

  /* Sonido sintetizado, tal como en el juego ----------------------------- */

  var ac = null, master = null;
  function puedeSonar() {
    var ua = navigator.userActivation;
    return ua ? ua.hasBeenActive : !!ac;
  }
  function ctxA() {
    if (!puedeSonar()) return null;
    if (!ac) {
      try {
        ac = new (window.AudioContext || window.webkitAudioContext)();
        master = ac.createGain();
        master.gain.value = 0.7;
        master.connect(ac.destination);
      } catch (e) {
        return null;
      }
    }
    if (ac.state === "suspended") ac.resume();
    return ac;
  }
  // Con el primer toque o clic en cualquier parte, el audio queda listo
  function desbloquear() {
    ctxA();
    window.removeEventListener("pointerdown", desbloquear);
    window.removeEventListener("keydown", desbloquear);
  }
  window.addEventListener("pointerdown", desbloquear, { passive: true });
  window.addEventListener("keydown", desbloquear);

  function osc(f, t0, dur, tipo, vol, f2) {
    var c = ctxA(); if (!c) return;
    var o = c.createOscillator(), g = c.createGain(), t = c.currentTime + t0;
    o.type = tipo; o.frequency.setValueAtTime(f, t);
    if (f2) o.frequency.exponentialRampToValueAtTime(f2, t + dur);
    g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(vol, t + 0.008); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(g); g.connect(master); o.start(t); o.stop(t + dur + 0.03);
  }
  function ruido(t0, dur, f1, f2, vol, tipo) {
    var c = ctxA(); if (!c) return;
    var n = Math.max(1, Math.floor(c.sampleRate * dur)), buf = c.createBuffer(1, n, c.sampleRate), d = buf.getChannelData(0);
    for (var i = 0; i < n; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / n, 2);
    var s = c.createBufferSource(); s.buffer = buf;
    var f = c.createBiquadFilter(); f.type = tipo || "bandpass"; f.Q.value = 1.2;
    var t = c.currentTime + t0;
    f.frequency.setValueAtTime(f1, t); f.frequency.exponentialRampToValueAtTime(f2, t + dur);
    var g = c.createGain(); g.gain.value = vol;
    s.connect(f); f.connect(g); g.connect(master); s.start(t);
  }
  // koto: cuerda pulsada, escala hirajoshi
  var ESCALA = [293.7, 329.6, 349.2, 440, 466.2, 587.3, 659.3, 698.5, 880, 932.3, 1174.7, 1318.5];
  function koto(i, t0, vol) {
    var c = ctxA(); if (!c) return;
    var f = ESCALA[Math.max(0, Math.min(ESCALA.length - 1, i))], t = c.currentTime + (t0 || 0);
    var o = c.createOscillator(), o2 = c.createOscillator(), lp = c.createBiquadFilter(), g = c.createGain();
    o.type = "sawtooth"; o2.type = "triangle"; o.frequency.value = f; o2.frequency.value = f * 2.005;
    lp.type = "lowpass"; lp.frequency.setValueAtTime(f * 6, t); lp.frequency.exponentialRampToValueAtTime(f * 1.2, t + 0.5);
    g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(vol || 0.09, t + 0.004); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.9);
    o.connect(lp); o2.connect(lp); lp.connect(g); g.connect(master);
    o.start(t); o2.start(t); o.stop(t + 1); o2.stop(t + 1);
  }
  // shakuhachi: seno con vibrato y soplido
  function flauta(f, t0, dur, vol) {
    var c = ctxA(); if (!c) return;
    var t = c.currentTime + t0, o = c.createOscillator(), g = c.createGain(), lfo = c.createOscillator(), lg = c.createGain();
    o.type = "sine"; o.frequency.setValueAtTime(f * 0.94, t); o.frequency.exponentialRampToValueAtTime(f, t + 0.12);
    lfo.frequency.value = 5.2; lg.gain.setValueAtTime(0, t); lg.gain.linearRampToValueAtTime(f * 0.014, t + dur * 0.6);
    lfo.connect(lg); lg.connect(o.frequency);
    g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(vol, t + 0.09); g.gain.setValueAtTime(vol, t + dur * 0.7); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(g); g.connect(master); o.start(t); lfo.start(t); o.stop(t + dur + 0.05); lfo.stop(t + dur + 0.05);
    ruido(t0, Math.min(0.25, dur), f * 2.2, f * 1.6, vol * 1.4);
  }
  var sfx = {
    hyoshigi: function () { [0, 0.17].forEach(function (t, i) { osc(2050 - i * 140, t, 0.06, "square", 0.045); ruido(t, 0.05, 3600, 2600, 0.45); }); },
    rin: function () { [1318, 3295, 5420].forEach(function (f, i) { osc(f, 0, 2.2 - i * 0.6, "sine", 0.05 / (i + 1)); }); },
    maquina: function () { ruido(0, 0.022, 3400, 2200, 0.1); osc(1900 + Math.random() * 240 - 120, 0, 0.012, "triangle", 0.012); },
    fwip: function () { ruido(0, 0.1, 2000, 700, 0.12); },
    silbido: function () { ruido(0, 0.22, 900, 5200, 0.5); },
    silbidoCorto: function () { ruido(0, 0.14, 1400, 6000, 0.4); },
    clavo: function () { [2350, 3720, 5100].forEach(function (f, i) { osc(f, 0, 0.35 - i * 0.08, "sine", 0.05 / (i + 1)); }); osc(140, 0, 0.25, "sine", 0.35, 55); ruido(0, 0.08, 300, 120, 0.5, "lowpass"); },
    bien: function () {
      [0, 2, 4, 5].forEach(function (d, i, m) { koto(2 + d, 0.02 + i * 0.08, i === m.length - 1 ? 0.07 : 0.09); });
      osc(110, 0, 0.35, "sine", 0.35, 48); ruido(0, 0.06, 400, 120, 0.3, "lowpass");
      var t0 = 0.36, n = 5;
      for (var i = 0; i < n; i++) koto(ESCALA.length - n + i, t0 + i * 0.065, 0.075);
      var t1 = t0 + (n - 1) * 0.065;
      osc(2637, t1, 1.1, "sine", 0.032); osc(3520, t1 + 0.04, 0.9, "sine", 0.02); osc(5274, t1 + 0.08, 0.6, "sine", 0.01);
    },
    frase: function () { [587, 659, 880].forEach(function (f, i, L) { flauta(f, i * 0.26, i === L.length - 1 ? 0.9 : 0.32, 0.07); }); }
  };

  /* El ninja, dibujado como en el juego ---------------------------------- */

  function ninjaSVG() {
    return '<svg class="ninja" viewBox="0 0 120 150" aria-hidden="true">' +
      '<ellipse cx="60" cy="145" rx="30" ry="4.5" fill="rgba(0,0,0,.28)"/>' +
      '<g class="nj-todo">' +
        '<g class="nj-cuerpo">' +
          '<path d="M30 142 Q27 98 60 93 Q93 98 90 142 Z" fill="#242a3b"/>' +
          '<path d="M36 104 Q20 112 24 126" stroke="#242a3b" stroke-width="12" stroke-linecap="round" fill="none"/>' +
          '<path class="nj-brazo-d" d="M84 104 Q100 112 96 126" stroke="#242a3b" stroke-width="12" stroke-linecap="round" fill="none"/>' +
          '<rect x="33" y="116" width="54" height="8" rx="4" fill="#e23b3b"/>' +
          '<path d="M57 122 l-7 14 M63 122 l7 14" stroke="#e23b3b" stroke-width="5" stroke-linecap="round"/>' +
        '</g>' +
        '<g class="nj-cabeza">' +
          '<path d="M92 40 Q112 30 118 44 Q106 42 95 50 Z" fill="#e23b3b"/>' +
          '<path d="M94 48 Q114 54 110 68 Q103 58 92 54 Z" fill="#b42828"/>' +
          '<circle cx="60" cy="54" r="38" fill="#242a3b"/>' +
          '<path d="M30 30 Q44 18 60 17" stroke="rgba(255,255,255,.13)" stroke-width="5" fill="none" stroke-linecap="round"/>' +
          '<path d="M23 38 Q60 22 97 38 L97 48 Q60 33 23 48 Z" fill="#e23b3b"/>' +
          '<rect x="27" y="51" width="66" height="23" rx="11.5" fill="#f2d3b3"/>' +
          '<g class="nj-ojos"><ellipse cx="46" cy="62" rx="5.4" ry="6.4" fill="#15171e"/><ellipse cx="74" cy="62" rx="5.4" ry="6.4" fill="#15171e"/>' +
          '<circle cx="47.9" cy="59.6" r="1.8" fill="#fff"/><circle cx="75.9" cy="59.6" r="1.8" fill="#fff"/></g>' +
          '<path d="M38 54 L52 57 M82 54 L68 57" stroke="#15171e" stroke-width="3" stroke-linecap="round"/>' +
        '</g>' +
      '</g></svg>';
  }
  var SHURIKEN = '<svg viewBox="-20 -20 40 40" aria-hidden="true"><path d="M0-18L5-5 18 0 5 5 0 18-5 5-18 0-5-5Z" fill="#dfe4ee" stroke="#8a92a6" stroke-width="1.4" stroke-linejoin="round"/><circle r="4" fill="#242a3b"/></svg>';

  // Resorte (amortiguación y respuesta, como en el juego) muestreado a 60 Hz
  function resorte(desde, hasta, amort, resp) {
    var w0 = 2 * Math.PI / resp, x0 = desde - hasta, out = [];
    for (var t = 0; t < 3; t += 1 / 60) {
      var x;
      if (amort >= 1) x = (x0 + w0 * x0 * t) * Math.exp(-w0 * t);
      else {
        var wd = w0 * Math.sqrt(1 - amort * amort);
        x = Math.exp(-amort * w0 * t) * (x0 * Math.cos(wd * t) + (amort * w0 * x0 / wd) * Math.sin(wd * t));
      }
      out.push(hasta + x);
      if (t > 0.1 && Math.abs(x) < Math.abs(x0) * 0.002 + 0.01) break;
    }
    out.push(hasta);
    return out;
  }
  function animar(el, desde, hasta, css, amort, resp) {
    var v = resorte(desde, hasta, amort == null ? 1 : amort, resp || 0.4);
    return el.animate(v.map(function (x) { return { transform: css(x) }; }), { duration: v.length * 1000 / 60, easing: "linear", fill: "forwards" });
  }

  /* La escena ------------------------------------------------------------ */

  host.innerHTML =
    '<div class="nj-scene">' +
      '<div class="nj-sol"></div>' +
      '<svg class="nj-montes" viewBox="0 0 1200 260" preserveAspectRatio="none" aria-hidden="true"><path d="M0 260 L0 170 L140 90 L230 150 L360 40 L470 140 L560 100 L690 190 L800 70 L930 160 L1040 110 L1200 180 L1200 260Z" fill="#10141f"/><path d="M0 260 L0 210 L180 150 L300 200 L430 130 L590 210 L720 160 L880 220 L1010 170 L1200 220 L1200 260Z" fill="#0b0e16"/></svg>' +
      '<div class="nj-peek">' + ninjaSVG() + '</div>' +
      '<div class="nj-hoja"><div class="nj-linea">' +
        '<span class="nj-apaga">+1</span><span class="nj-op">+</span><span class="nj-pa">(</span><span class="nj-num">−6</span><span class="nj-pa">)</span><span class="nj-ig">=</span>' +
        '<span class="nj-box"><span class="nj-val"></span></span>' +
      '</div></div>' +
      '<div class="nj-fx"></div>' +
    '</div>';

  var scene = host.querySelector(".nj-scene");
  var peek = host.querySelector(".nj-peek");
  var hoja = host.querySelector(".nj-hoja");
  var num = host.querySelector(".nj-num");
  var box = host.querySelector(".nj-box");
  var val = host.querySelector(".nj-val");
  var fx = host.querySelector(".nj-fx");
  var brazo = peek.querySelector(".nj-brazo-d");
  var ojos = peek.querySelector(".nj-ojos");
  host.classList.add("is-live");

  var timers = [], playing = false;
  function luego(ms, fn) { timers.push(setTimeout(fn, ms)); }
  function cancelarTodo() {
    timers.forEach(clearTimeout);
    timers = [];
    scene.getAnimations({ subtree: true }).forEach(function (a) { a.cancel(); });
    fx.innerHTML = "";
  }

  // Estado inicial (antes de entrar) y final (resuelto, como en la captura)
  function inicial() {
    cancelarTodo();
    hoja.style.opacity = "0";
    num.className = "nj-num";
    box.className = "nj-box";
    val.textContent = "";
    peek.style.transform = "translateY(100%)";
  }
  function final() {
    cancelarTodo();
    hoja.style.opacity = "1";
    num.className = "nj-num fija";
    box.className = "nj-box hecha";
    val.textContent = "−5";
    peek.style.transform = "translateY(0)";
  }

  function rel(el) {
    var s = scene.getBoundingClientRect(), r = el.getBoundingClientRect();
    return { x: r.left - s.left + r.width / 2, y: r.top - s.top + r.height / 2, w: r.width, h: r.height };
  }

  function lanzarShuriken(alLlegar, off) {
    var s = document.createElement("div");
    s.className = "nj-shu";
    s.innerHTML = SHURIKEN;
    fx.appendChild(s);
    var a = rel(peek), b = rel(box);
    a.y -= a.h * 0.25;
    if (off) {
      b.x += off.x * b.w;
      b.y += off.y * b.h;
    }
    var k = s.animate([
      { transform: "translate(" + a.x + "px," + a.y + "px) rotate(0deg) scale(.7)" },
      { transform: "translate(" + b.x + "px," + b.y + "px) rotate(900deg) scale(1)" }
    ], { duration: 340, easing: "cubic-bezier(.3,.1,.6,1)", fill: "forwards" });
    k.onfinish = function () {
      alLlegar();
      s.animate([
        { opacity: 1, transform: "translate(" + b.x + "px," + b.y + "px) rotate(900deg) scale(1)" },
        { opacity: 0, transform: "translate(" + b.x + "px," + (b.y + 14) + "px) rotate(960deg) scale(.6)" }
      ], { duration: 260, fill: "forwards" }).onfinish = function () { s.remove(); };
    };
  }

  function ninjaCorre() {
    var d = document.createElement("div");
    d.className = "nj-corre";
    d.innerHTML = ninjaSVG() + [10, 24, 38].map(function (t, i) {
      return '<span class="nj-estela" style="top:' + (t + 20) + "%;width:" + (78 - i * 16) + '%"></span>';
    }).join("");
    fx.appendChild(d);
    var W = scene.clientWidth, w = d.offsetWidth, y = scene.clientHeight * 0.06;
    d.animate([
      { transform: "translate(" + (-w - 10) + "px," + y + "px) rotate(14deg)" },
      { transform: "translate(" + (W * 0.5 - w / 2) + "px," + (y - w * 0.22) + "px) rotate(14deg)", offset: 0.5 },
      { transform: "translate(" + (W + 10) + "px," + y + "px) rotate(14deg)" }
    ], { duration: 900, easing: "cubic-bezier(.45,.05,.55,.95)", fill: "forwards" }).onfinish = function () { d.remove(); };
  }

  // Pétalos de cerezo que caen por la escena
  function sakura(n) {
    var W = scene.clientWidth, H = scene.clientHeight;
    for (var i = 0; i < n; i++) {
      var p = document.createElement("div");
      p.className = "nj-petalo";
      fx.appendChild(p);
      var x = Math.random() * W, y1 = H * (0.5 + Math.random() * 0.45), vaiven = W * (0.03 + Math.random() * 0.04), r = Math.random() * 360;
      var kf = [0, 0.25, 0.5, 0.75, 1].map(function (t) {
        return { transform: "translate(" + (x + Math.sin(t * Math.PI * 2) * vaiven) + "px," + (-12 + t * (y1 + 12)) + "px) rotate(" + (r + t * 300) + "deg)", opacity: t > 0.8 ? 0 : 1 };
      });
      p.animate(kf, { duration: 1500 + Math.random() * 800, delay: Math.random() * 300, easing: "linear", fill: "both" }).onfinish = (function (el) { return function () { el.remove(); }; })(p);
    }
  }

  // La jugada, en tiempo (ms desde que entra)
  function jugar() {
    inicial();
    playing = true;

    // 1. Llega la hoja, con las tablillas que abren cada ronda
    hoja.style.opacity = "1";
    hoja.animate([{ opacity: 0, transform: "translateX(8%)" }, { opacity: 1, transform: "none" }], { duration: 420, easing: "cubic-bezier(.2,.9,.25,1)" });
    sfx.hyoshigi();

    // 2. Se ilumina el número que manda el signo
    luego(650, function () {
      num.classList.add("fija");
      num.animate([{ transform: "scale(1)" }, { transform: "scale(1.14)", boxShadow: "0 0 0 .2em #ffd34d" }, { transform: "scale(1)" }], { duration: 700, iterations: 2, easing: "ease-in-out" });
      sfx.rin();
    });

    // 3. Se escribe la respuesta, tecla por tecla
    luego(1900, function () { box.classList.add("activa"); });
    luego(2250, function () { val.textContent = "−"; sfx.maquina(); });
    luego(2500, function () { val.textContent = "−5"; sfx.maquina(); });

    // 4. Correcta: el ninja se asoma y lanza el shuriken
    luego(2800, function () {
      box.classList.remove("activa");
      box.classList.add("hecha");
      sfx.fwip();
      animar(peek, 100, 0, function (y) { return "translateY(" + y + "%)"; }, 0.62, 0.38);
    });
    // Dos shuriken seguidos, en cruz (una de las celebraciones del juego)
    luego(3000, function () {
      sfx.silbidoCorto();
      brazo.animate([{ transform: "rotate(0)" }, { transform: "rotate(-70deg)" }, { transform: "rotate(30deg)" }, { transform: "rotate(-70deg)" }, { transform: "rotate(30deg)" }, { transform: "rotate(0)" }], { duration: 420, easing: "ease-out" });
      lanzarShuriken(function () { sfx.clavo(); }, { x: -0.18, y: -0.14 });
    });
    luego(3130, function () {
      sfx.silbidoCorto();
      lanzarShuriken(function () {
        box.classList.remove("corte");
        void box.offsetWidth;
        box.classList.add("corte");
        box.animate([{ transform: "scale(1)" }, { transform: "scale(1.18)", offset: 0.4 }, { transform: "scale(1)" }], { duration: 400, easing: "cubic-bezier(.2,.9,.25,1)" });
        sfx.clavo();
        sfx.bien();
      }, { x: 0.18, y: 0.14 });
    });

    // 5. Racha: otro ninja cruza corriendo por arriba
    luego(4100, function () {
      ninjaCorre();
      sakura(12);
      sfx.frase();
    });

    // 6. Queda asomado y parpadea
    luego(5200, function () {
      ojos.animate([{ transform: "scaleY(1)" }, { transform: "scaleY(.1)" }, { transform: "scaleY(1)" }], { duration: 180 });
      playing = false;
    });
  }

  if (reduce.matches) {
    final();
    return;
  }
  inicial();

  // Se juega al entrar (con casi toda la escena a la vista) y se prepara de
  // nuevo cuando sale del todo
  var visto = false;
  new IntersectionObserver(function (entries) {
    entries.forEach(function (e) {
      if (e.intersectionRatio >= 0.6 && !visto) {
        visto = true;
        jugar();
      } else if (!e.isIntersecting && visto) {
        visto = false;
        playing = false;
        inicial();
      }
    });
  }, { threshold: [0, 0.6] }).observe(scene);
})();
