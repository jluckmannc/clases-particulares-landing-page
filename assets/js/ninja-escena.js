/* ==========================================================================
   Signo Ninja en la portada: una escena que se juega sola
   --------------------------------------------------------------------------
   Cuando la escena entra en pantalla al bajar, se ve una jugada completa con
   las animaciones de Signo Ninja (Juegos de matemática/
   signo-ninja.html): llega la hoja, se ilumina el número que manda el signo,
   se escribe la respuesta, el ninja se asoma y lanza un shuriken, y otro
   ninja cruza corriendo. No se puede tocar ni jugar: es solo una muestra.

   Corre en silencio: el sonido del juego molestaba en el portafolio.

   Vuelve a jugarse cada vez que la escena sale de la pantalla y entra de
   nuevo. Con «reducir movimiento» se muestra quieta, ya resuelta.
   ========================================================================== */
(function () {
  "use strict";

  var host = document.querySelector("[data-ninja-escena]");
  if (!host || !("IntersectionObserver" in window) || !document.body.animate) return;

  var reduce = window.matchMedia("(prefers-reduced-motion: reduce)");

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
      if (alLlegar) alLlegar();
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

    // 2. Se ilumina el número que manda el signo
    luego(650, function () {
      num.classList.add("fija");
      num.animate([{ transform: "scale(1)" }, { transform: "scale(1.14)", boxShadow: "0 0 0 .2em #ffd34d" }, { transform: "scale(1)" }], { duration: 700, iterations: 2, easing: "ease-in-out" });
    });

    // 3. Se escribe la respuesta, tecla por tecla
    luego(1900, function () { box.classList.add("activa"); });
    luego(2250, function () { val.textContent = "−"; });
    luego(2500, function () { val.textContent = "−5"; });

    // 4. Correcta: el ninja se asoma y lanza el shuriken
    luego(2800, function () {
      box.classList.remove("activa");
      box.classList.add("hecha");
      animar(peek, 100, 0, function (y) { return "translateY(" + y + "%)"; }, 0.62, 0.38);
    });
    // Dos shuriken seguidos, en cruz (una de las celebraciones del juego)
    luego(3000, function () {
      brazo.animate([{ transform: "rotate(0)" }, { transform: "rotate(-70deg)" }, { transform: "rotate(30deg)" }, { transform: "rotate(-70deg)" }, { transform: "rotate(30deg)" }, { transform: "rotate(0)" }], { duration: 420, easing: "ease-out" });
      lanzarShuriken(null, { x: -0.18, y: -0.14 });
    });
    luego(3130, function () {
      lanzarShuriken(function () {
        box.classList.remove("corte");
        void box.offsetWidth;
        box.classList.add("corte");
        box.animate([{ transform: "scale(1)" }, { transform: "scale(1.18)", offset: 0.4 }, { transform: "scale(1)" }], { duration: 400, easing: "cubic-bezier(.2,.9,.25,1)" });
      }, { x: 0.18, y: 0.14 });
    });

    // 5. Racha: otro ninja cruza corriendo por arriba
    luego(4100, function () {
      ninjaCorre();
      sakura(12);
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
