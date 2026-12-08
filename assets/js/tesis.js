/* La tesis en la página: ensayos reales y lo que predice cada modelo.

   Los datos (assets/js/tesis-datos.js) vienen de la tesis: las curvas medidas
   se digitalizaron de sus figuras y las de cada modelo se simularon de nuevo
   con su método. Los errores son los de sus tablas.

   La columna muestra la simulación del modelo destacado: la ley de
   conservación de Kynch, phi_t + f(phi)_z = 0, resuelta por volúmenes finitos
   (Godunov, flujo nulo arriba y abajo, sin compresión). El sólido va en
   bermellón, más intenso donde está más concentrado; arriba queda el agua
   clarificada. Colores y letra, los del gráfico de la portada (tesis.css). */

(function () {
  "use strict";

  var D = window.TESIS_DATOS;
  var reduce = window.matchMedia("(prefers-reduced-motion: reduce)");
  var NS = "http://www.w3.org/2000/svg";
  var MODEL_NAME = { ves: "Vesilind", mb: "Michaels y Bolger" };

  var el = function (tag, attrs, parent) {
    var node = document.createElementNS(NS, tag);
    for (var k in attrs) node.setAttribute(k, attrs[k]);
    if (parent) parent.appendChild(node);
    return node;
  };
  var pct = function (e) {
    return (e * 100).toFixed(1).replace(".", ",");
  };
  var num = function (x) {
    return Math.round(x).toLocaleString("es-CL");
  };
  var clamp = function (v, a, b) {
    return Math.min(b, Math.max(a, v));
  };
  // Paso «redondo» para los ejes: 1, 2, 2,5 o 5 por potencia de 10
  var niceStep = function (raw) {
    var p = Math.pow(10, Math.floor(Math.log10(raw)));
    var steps = [1, 2, 2.5, 5, 10];
    for (var i = 0; i < steps.length; i++) if (steps[i] * p >= raw) return steps[i] * p;
    return 10 * p;
  };
  var interp = function (pts, t) {
    if (t <= pts[0][0]) return pts[0][1];
    for (var i = 1; i < pts.length; i++) {
      if (pts[i][0] >= t) {
        var a = pts[i - 1];
        var b = pts[i];
        var w = (t - a[0]) / (b[0] - a[0] || 1);
        return a[1] + (b[1] - a[1]) * w;
      }
    }
    return pts[pts.length - 1][1];
  };

  if (D) {
    var simRoot = document.querySelector("[data-sim]");
    if (simRoot) initSim(simRoot);
    var resRoot = document.querySelector("[data-results]");
    if (resRoot) initResults(resRoot);
  }

  /* ==================================================================== */
  /* Ensayos y simulaciones                                                */
  /* ==================================================================== */

  function initSim(root) {
    var svg = root.querySelector(".sim-svg");
    var range = root.querySelector(".sim-range");
    var timeOut = root.querySelector(".sim-time");
    var playBtn = root.querySelector(".sim-play");
    var concs = root.querySelector(".sim-concs");
    var source = root.querySelector(".sim-source");
    var setLine = root.querySelector(".sim-set");
    var verdict = root.querySelector(".sim-verdict");
    var rows = { ves: root.querySelector('[data-row="ves"]'), mb: root.querySelector('[data-row="mb"]') };

    var state = { ds: "lodos", ci: {}, model: "ves", t: 0, playing: false };
    Object.keys(D.sets).forEach(function (k) {
      state.ci[k] = D.sets[k].def || 0;
    });
    var touched = false;
    var autoRun = false;

    var set = function () {
      return D.sets[state.ds];
    };
    var curve = function () {
      return set().curves[state.ci[state.ds]];
    };
    var concLabel = function (s, c) {
      return s.pct ? Math.round(c * 100) + " %" : String(c).replace(".", ",") + " g/l";
    };

    /* ---------------- Columna: perfil de concentración ---------------- */

    var N = 100; // celdas de la columna
    var FR = 240; // cuadros guardados por ensayo
    var profiles = {};

    function simulate(model, s, cv) {
      var key = state.ds + "|" + cv.c + "|" + model;
      if (profiles[key]) return profiles[key];
      var p = s.params[model];
      var k = p[0];
      var n = p[1];
      var phimax = s.phimax;
      var phi0 = cv.c;
      var v =
        model === "ves"
          ? function (u) {
              return k * Math.exp(-n * u);
            }
          : function (u) {
              var r = 1 - u / phimax;
              return r > 0 ? k * Math.pow(r, n) : 0;
            };
      var f = function (u) {
        return u * v(u);
      };
      // Máximo del flujo (para el problema de Riemann)
      var fstar = 0;
      var phistar = 0;
      for (var g = 0; g <= 2000; g++) {
        var u = (phimax * g) / 2000;
        if (f(u) > fstar) {
          fstar = f(u);
          phistar = u;
        }
      }
      var dz = cv.h0 / N;
      var dt = (0.99 * dz) / k; // condición CFL: |f'(0)| = k (s)
      var tEnd = cv.tEnd * 60;
      var phi = new Float64Array(N).fill(phi0);
      var F = new Float64Array(N + 1);
      var fc = new Float64Array(N);
      var frames = new Float32Array((FR + 1) * N);
      var rec = function (i) {
        frames.set(phi, i * N);
      };
      rec(0);
      var t = 0;
      var next = 1;
      while (next <= FR) {
        for (var q = 0; q < N; q++) fc[q] = f(phi[q]);
        for (var i = 1; i < N; i++) {
          var a = phi[i - 1];
          var b = phi[i];
          if (a <= b) F[i] = Math.min(fc[i - 1], fc[i]);
          else F[i] = b <= phistar && phistar <= a ? fstar : Math.max(fc[i - 1], fc[i]);
        }
        for (var j = 0; j < N; j++) phi[j] += (dt / dz) * (F[j] - F[j + 1]);
        t += dt;
        while (next <= FR && t >= (next * tEnd) / FR) rec(next++);
      }
      var top = 0;
      for (var m = FR * N; m < (FR + 1) * N; m++) top = Math.max(top, frames[m]);
      profiles[key] = { frames: frames, top: top };
      return profiles[key];
    }

    // Opacidad del bermellón según la concentración: nada en el agua
    // clarificada, tenue en la suspensión inicial y firme en el sedimento,
    // como el degradado del gráfico de la portada
    function alpha(a) {
      a = clamp(a, 0, 1);
      return a < 0.004 ? 0 : (0.08 + 0.5 * Math.pow(a, 0.75)).toFixed(3);
    }

    /* ---------------- Geometría y dibujo ---------------- */

    var VBW, VBH = 380, X0, X1, YT = 34, Y0 = 330, COL, compact;
    var xMax, yMax, xOf, yOf;

    function isCompact() {
      return svg.parentNode.clientWidth < 520;
    }
    function setGeometry() {
      compact = isCompact();
      VBW = compact ? 400 : 640;
      X0 = compact ? 104 : 128;
      X1 = VBW - 8;
      COL = compact ? { x: 8, w: 36 } : { x: 22, w: 44 };
      svg.setAttribute("viewBox", "0 0 " + VBW + " " + VBH);
      svg.classList.toggle("is-compact", compact);
      // La línea de tiempo queda bajo el eje del gráfico
      root.style.setProperty("--x0", ((X0 / VBW) * 100).toFixed(2) + "%");
      root.style.setProperty("--x1", (((VBW - X1) / VBW) * 100).toFixed(2) + "%");
    }

    var g = {};

    function build() {
      Array.prototype.slice.call(svg.childNodes).forEach(function (n) {
        if (n.nodeName !== "title" && n.nodeName !== "desc") svg.removeChild(n);
      });
      var s = set();
      var cv = curve();
      xMax = cv.tEnd;
      yMax = cv.h0 * 1.06;
      xOf = function (t) {
        return X0 + (t / xMax) * (X1 - X0);
      };
      yOf = function (h) {
        return Y0 - (h / yMax) * (Y0 - YT);
      };

      var plot = el("g", { class: "sim-plot" }, svg);
      var defs = el("defs", {}, plot);
      var colTop = yOf(cv.h0);
      var rx = COL.w * 0.3;
      // El sólido es un degradado por escalones, uno por celda: sin costuras
      var grad = el("linearGradient", { id: "sim-col-grad", class: "sim-col-grad", gradientUnits: "userSpaceOnUse", x1: 0, x2: 0, y1: colTop, y2: Y0 }, defs);
      g.stops = [];
      for (var q = 0; q < N; q++) {
        g.stops.push(el("stop", { offset: (q / N).toFixed(4) }, grad), el("stop", { offset: ((q + 1) / N).toFixed(4) }, grad));
      }
      var colClip = el("clipPath", { id: "sim-col-clip" }, defs);
      el("rect", { x: COL.x, y: colTop, width: COL.w, height: Y0 - colTop, rx: rx }, colClip);
      var reveal = el("clipPath", { id: "sim-reveal" }, defs);
      g.revealRect = el("rect", { x: 0, y: 0, width: X0, height: VBH }, reveal);
      var fs = compact ? 14 : 12;

      // Zona lineal: donde la tesis mide el error. La etiqueta va adentro de
      // la franja si cabe; si no, justo a su derecha.
      var zx = xOf(cv.tLin);
      el("rect", { class: "sim-zone", x: X0, y: YT, width: Math.max(0, zx - X0), height: Y0 - YT }, plot);
      el("line", { class: "sim-zone-edge", x1: zx, x2: zx, y1: YT, y2: Y0 }, plot);
      var zoneW = (compact ? 13 : 11) * 0.6 * 11;
      var inside = zx - X0 > zoneW + 14;
      el("text", { class: "sim-zone-label", x: inside ? zx - 7 : zx + 7, y: Y0 - 10, "text-anchor": inside ? "end" : "start" }, plot).textContent = "zona lineal";

      // Ejes como en la portada: líneas horizontales finas y marcas en mono
      var axes = el("g", { class: "sim-axes" }, plot);
      var ys = niceStep(yMax / 4);
      for (var h = 0; h <= yMax; h += ys) {
        el("line", { class: "sim-grid", x1: X0, x2: X1, y1: yOf(h), y2: yOf(h) }, axes);
        el("text", { class: "sim-tick", x: X0 - 10, y: yOf(h) + fs * 0.35, "text-anchor": "end" }, axes).textContent = num(h);
      }
      var xs = niceStep(xMax / (compact ? 3 : 4));
      for (var t = 0; t <= xMax + 1e-9; t += xs) {
        el("text", { class: "sim-tick", x: xOf(t), y: Y0 + 21, "text-anchor": "middle" }, axes).textContent = num(t);
      }
      el("text", { class: "sim-axis-title", x: X0, y: YT - 16 }, axes).textContent = compact ? "altura (mm)" : "altura de la interfaz (mm)";
      el("text", { class: "sim-axis-title", x: X1, y: Y0 + 44, "text-anchor": "end" }, axes).textContent = "tiempo (min)";

      // La columna de vidrio: agua clarificada casi transparente y el sólido
      // en bermellón
      var colG = el("g", { class: "sim-column" }, plot);
      var bandsG = el("g", { "clip-path": "url(#sim-col-clip)" }, colG);
      el("rect", { class: "sim-col-water", x: COL.x, y: colTop, width: COL.w, height: Y0 - colTop }, bandsG);
      el("rect", { x: COL.x, y: colTop, width: COL.w, height: Y0 - colTop, fill: "url(#sim-col-grad)" }, bandsG);
      g.iface = el("line", { class: "sim-iface", x1: COL.x, x2: COL.x + COL.w }, bandsG);
      el("rect", { class: "sim-col-glass", x: COL.x, y: colTop, width: COL.w, height: Y0 - colTop, rx: rx }, colG);
      g.obsTick = el("circle", { class: "sim-obs-tick", cx: COL.x + COL.w, r: compact ? 4 : 3.5 }, colG);
      el(
        "text",
        compact
          ? { class: "sim-tick sim-col-label", x: 2, y: Y0 + 21 }
          : { class: "sim-tick sim-col-label", x: COL.x + COL.w / 2, y: Y0 + 21, "text-anchor": "middle" },
        colG
      ).textContent = concLabel(s, cv.c);

      g.link = el("line", { class: "sim-link", x1: COL.x + COL.w + 6 }, plot);

      // Leyenda arriba a la derecha, como en la portada: el texto y su marca
      var key = el("g", { class: "sim-keys" }, plot);
      var kx = X1 - 2;
      var ky = YT + (compact ? 20 : 16);
      var kStep = compact ? 23 : 20;
      [
        ["mediciones", "dot"],
        ["Vesilind", "ves"],
        ["Michaels y Bolger", "mb"],
      ].forEach(function (k, i) {
        var y = ky + i * kStep;
        el("text", { class: "sim-key", x: kx - 26, y: y + (compact ? 5 : 4.4), "text-anchor": "end" }, key).textContent = k[0];
        if (k[1] === "dot") el("circle", { class: "sim-key-dot", cx: kx - 9, cy: y, r: compact ? 4 : 3.5 }, key);
        else el("line", { class: "sim-key-" + k[1], x1: kx - 18, x2: kx, y1: y, y2: y }, key);
      });

      // Curvas de cada modelo (se trazan con el tiempo) y el ensayo: los
      // puntos ya medidos, llenos; los que vienen, tenues
      g.paths = {};
      ["mb", "ves"].forEach(function (m) {
        var d = "";
        cv[m].forEach(function (p, i) {
          d += (i ? "L" : "M") + xOf(p[0]).toFixed(1) + " " + yOf(p[1]).toFixed(1);
        });
        g.paths[m] = el("path", { class: "sim-model sim-model--" + m, d: d, "clip-path": "url(#sim-reveal)" }, plot);
      });
      var r = compact ? 2.9 : 3.2;
      var ghost = el("g", { class: "sim-pts sim-pts--ghost" }, plot);
      var pts = el("g", { class: "sim-pts", "clip-path": "url(#sim-reveal)" }, plot);
      cv.obs.forEach(function (p) {
        var at = { cx: xOf(p[0]).toFixed(1), cy: yOf(p[1]).toFixed(1), r: r };
        el("circle", at, ghost);
        el("circle", at, pts);
      });
      g.cursor = el("line", { class: "sim-cursor", y1: YT, y2: Y0 }, plot);
      g.markers = {
        mb: el("circle", { class: "sim-marker sim-marker--mb", r: 4.5 }, plot),
        ves: el("circle", { class: "sim-marker sim-marker--ves", r: 4.5 }, plot),
      };
      g.obsMarker = el("circle", { class: "sim-obs-marker", r: 4.5 }, plot);
      g.clock = el("text", { class: "sim-clock", x: X1, y: YT - 16, "text-anchor": "end" }, plot);

      range.max = cv.tEnd;
      range.step = cv.tEnd / 1000;
      highlight();
    }

    function highlight() {
      ["ves", "mb"].forEach(function (m) {
        var on = m === state.model;
        g.paths[m].classList.toggle("is-active", on);
        g.markers[m].classList.toggle("is-active", on);
      });
      root.style.setProperty("--mine", "var(--m-" + state.model + ")");
    }

    function drawTime() {
      var s = set();
      var cv = curve();
      var t = clamp(state.t, 0, cv.tEnd);
      var x = xOf(t);

      // Perfil del modelo destacado en este instante
      var prof = simulate(state.model, s, cv);
      var other = simulate(state.model === "ves" ? "mb" : "ves", s, cv);
      var ref = Math.max(prof.top, other.top, cv.c * 1.5);
      var fi = Math.round((t / cv.tEnd) * FR);
      var base = fi * N;
      for (var b = 0; b < N; b++) {
        var o = alpha(prof.frames[base + b] / ref);
        g.stops[2 * b].setAttribute("stop-opacity", o);
        g.stops[2 * b + 1].setAttribute("stop-opacity", o);
      }

      var hm = interp(cv[state.model], t);
      var ho = interp(cv.obs, t);
      g.iface.setAttribute("y1", yOf(hm));
      g.iface.setAttribute("y2", yOf(hm));
      g.obsTick.setAttribute("cy", yOf(ho));
      g.link.setAttribute("y1", yOf(hm));
      g.link.setAttribute("y2", yOf(hm));
      g.link.setAttribute("x2", x);
      g.cursor.setAttribute("x1", x);
      g.cursor.setAttribute("x2", x);
      g.revealRect.setAttribute("width", x + 4);
      ["ves", "mb"].forEach(function (m) {
        g.markers[m].setAttribute("cx", x);
        g.markers[m].setAttribute("cy", yOf(interp(cv[m], t)));
      });
      g.obsMarker.setAttribute("cx", x);
      g.obsMarker.setAttribute("cy", yOf(ho));

      range.value = t;
      range.style.setProperty("--p", ((t / cv.tEnd) * 100).toFixed(2) + "%");
      var mins = Math.round(t);
      timeOut.textContent = mins + " min";
      if (!state.playing) range.setAttribute("aria-valuetext", minutes(mins));
      g.clock.textContent = "t = " + num(mins) + " min";
    }

    function minutes(m) {
      return num(m) + (m === 1 ? " minuto" : " minutos");
    }

    /* ---------------- Resultado: errores de la tesis ---------------- */

    function drawResult(announce) {
      var s = set();
      var cv = curve();
      var e = cv.err;
      var worst = Math.max(e.ves, e.mb);
      var best = e.ves <= e.mb ? "ves" : "mb";
      ["ves", "mb"].forEach(function (m) {
        rows[m].querySelector(".sim-val").textContent = pct(e[m]);
        rows[m].querySelector(".sim-fill").style.transform = "scaleX(" + (e[m] / worst).toFixed(3) + ")";
        rows[m].classList.toggle("is-best", m === best);
      });

      var setBest = s.eT.ves <= s.eT.mb ? "ves" : "mb";
      setLine.innerHTML =
        "En promedio, en los " + s.curves.length + " ensayos: Vesilind " + pct(s.eT.ves) + "&nbsp;%, Michaels y Bolger " + pct(s.eT.mb) + "&nbsp;%.";
      var text = "Con este material, el selector elige " + MODEL_NAME[setBest] + ".";
      if (verdict.textContent !== text) verdict.textContent = text;
      source.textContent = s.source;
    }

    /* ---------------- Controles ---------------- */

    var segs = Array.prototype.slice.call(root.querySelectorAll(".seg"));
    // snap: sin deslizarse (al cambiar el ancho de la ventana)
    function placeThumb(seg, snap) {
      var on = seg.querySelector("button[aria-checked=true]");
      var thumb = seg.querySelector(".seg-thumb");
      if (!on || !thumb) return;
      if (snap) seg.classList.add("is-snap");
      thumb.style.width = on.offsetWidth + "px";
      thumb.style.transform = "translateX(" + on.offsetLeft + "px)";
      seg.classList.add("is-ready");
      if (snap) {
        void thumb.offsetWidth;
        seg.classList.remove("is-snap");
      }
    }
    function press(attr, value) {
      Array.prototype.forEach.call(root.querySelectorAll("[" + attr + "]"), function (btn) {
        var on = btn.getAttribute(attr) === value;
        btn.setAttribute("aria-checked", String(on));
        btn.tabIndex = on ? 0 : -1;
      });
      segs.forEach(function (seg) {
        placeThumb(seg);
      });
    }

    // Un botón por ensayo del conjunto, con su concentración inicial
    function buildConcs() {
      Array.prototype.slice.call(concs.querySelectorAll("button")).forEach(function (b) {
        concs.removeChild(b);
      });
      var s = set();
      s.curves.forEach(function (cv, i) {
        var b = document.createElement("button");
        b.type = "button";
        b.setAttribute("role", "radio");
        b.setAttribute("data-conc", String(i));
        b.textContent = concLabel(s, cv.c);
        concs.appendChild(b);
      });
      press("data-conc", String(state.ci[state.ds]));
    }

    function show(full) {
      build();
      if (full) state.t = curve().tEnd;
      drawTime();
      drawResult(true);
    }

    root.addEventListener("keydown", function (e) {
      var radio = e.target.closest("[role=radio]");
      if (!radio) return;
      var dir = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 }[e.key];
      if (!dir) return;
      e.preventDefault();
      var group = Array.prototype.slice.call(radio.closest("[role=radiogroup]").querySelectorAll("[role=radio]"));
      var next = group[(group.indexOf(radio) + dir + group.length) % group.length];
      next.focus();
      next.click();
    });

    root.addEventListener("click", function (e) {
      var btn = e.target.closest("button");
      if (!btn || !root.contains(btn)) return;
      touched = true;
      if (btn.hasAttribute("data-dataset")) {
        var ds = btn.getAttribute("data-dataset");
        if (ds === state.ds) return;
        pause();
        state.ds = ds;
        press("data-dataset", ds);
        buildConcs();
        show(true);
      } else if (btn.hasAttribute("data-model")) {
        var m = btn.getAttribute("data-model");
        if (m === state.model) return;
        state.model = m;
        press("data-model", m);
        highlight();
        drawTime();
      } else if (btn.hasAttribute("data-conc")) {
        var i = Number(btn.getAttribute("data-conc"));
        if (i === state.ci[state.ds]) return;
        pause();
        state.ci[state.ds] = i;
        press("data-conc", String(i));
        show(true);
      } else if (btn === playBtn) {
        if (state.playing) pause();
        else play(state.t >= curve().tEnd - 1e-6 ? 0 : state.t);
      }
    });

    range.addEventListener("keydown", function (e) {
      var T = curve().tEnd;
      var jump = { ArrowRight: 0.01, ArrowUp: 0.01, ArrowLeft: -0.01, ArrowDown: -0.01, PageUp: 0.1, PageDown: -0.1 }[e.key];
      var to = e.key === "Home" ? 0 : e.key === "End" ? T : jump !== undefined ? state.t + jump * T : null;
      if (to === null) return;
      e.preventDefault();
      touched = true;
      pause();
      state.t = clamp(to, 0, T);
      drawTime();
    });
    range.addEventListener("input", function () {
      touched = true;
      pause();
      state.t = Number(range.value);
      drawTime();
    });

    // Arrastrar sobre el gráfico mueve el tiempo, 1:1. Con el dedo, primero se
    // decide si el gesto es lateral (mover el tiempo) o vertical (scroll).
    var scrubbing = false;
    var pendingTouch = null;
    function tFromEvent(e) {
      var r = svg.getBoundingClientRect();
      var x = ((e.clientX - r.left) / r.width) * VBW;
      return clamp(((x - X0) / (X1 - X0)) * xMax, 0, xMax);
    }
    function startScrub(e) {
      scrubbing = true;
      touched = true;
      pendingTouch = null;
      pause();
      try {
        svg.setPointerCapture(e.pointerId);
      } catch (err) {}
      root.classList.add("is-scrubbing");
      state.t = tFromEvent(e);
      drawTime();
    }
    svg.addEventListener("pointerdown", function (e) {
      var r = svg.getBoundingClientRect();
      if (((e.clientX - r.left) / r.width) * VBW < X0 - 8) return;
      if (e.pointerType === "mouse") startScrub(e);
      else pendingTouch = { x: e.clientX, y: e.clientY };
    });
    svg.addEventListener("pointermove", function (e) {
      if (pendingTouch) {
        var dx = Math.abs(e.clientX - pendingTouch.x);
        var dy = Math.abs(e.clientY - pendingTouch.y);
        if (dx > 8 && dx > dy) startScrub(e);
        else if (dy > 8) pendingTouch = null;
        return;
      }
      if (!scrubbing) return;
      state.t = tFromEvent(e);
      drawTime();
    });
    var endScrub = function () {
      scrubbing = false;
      pendingTouch = null;
      root.classList.remove("is-scrubbing");
    };
    svg.addEventListener("pointerup", endScrub);
    svg.addEventListener("pointercancel", endScrub);

    // Reproducción: cada ensayo dura unos 7 segundos, sea de una hora o de un día
    var raf = 0;
    var last = 0;
    function play(from, auto) {
      autoRun = !!auto;
      state.t = from;
      state.playing = true;
      playBtn.classList.add("is-playing");
      playBtn.setAttribute("aria-label", "Pausar");
      last = 0;
      cancelAnimationFrame(raf);
      raf = requestAnimationFrame(tick);
    }
    function pause() {
      if (!state.playing) return;
      state.playing = false;
      range.setAttribute("aria-valuetext", minutes(Math.round(state.t)));
      playBtn.classList.remove("is-playing");
      playBtn.setAttribute("aria-label", "Reproducir");
      cancelAnimationFrame(raf);
    }
    function tick(now) {
      if (!last) last = now;
      var dt = Math.min(0.05, (now - last) / 1000);
      last = now;
      var T = curve().tEnd;
      state.t = Math.min(T, state.t + (dt * T) / 7);
      drawTime();
      if (state.t >= T) {
        pause();
        return;
      }
      raf = requestAnimationFrame(tick);
    }

    /* ---------------- Inicio ---------------- */

    setGeometry();
    press("data-dataset", state.ds);
    press("data-model", state.model);
    buildConcs();
    show(true);

    if ("ResizeObserver" in window) {
      new ResizeObserver(function () {
        segs.forEach(function (seg) {
          placeThumb(seg, true);
        });
        if (isCompact() === compact) return;
        setGeometry();
        build();
        drawTime();
      }).observe(root);
    }

    // Se reproduce sola una vez al aparecer (nunca con movimiento reducido ni
    // después de que la persona la tocó) y se pausa al salir de la pantalla.
    var autoplayed = false;
    if ("IntersectionObserver" in window) {
      new IntersectionObserver(
        function (entries) {
          if (!entries[0].isIntersecting) {
            if (state.playing && autoRun) {
              pause();
              state.t = curve().tEnd;
              drawTime();
            } else pause();
            return;
          }
          if (!autoplayed && !touched && !reduce.matches) {
            autoplayed = true;
            setTimeout(function () {
              if (!touched && !state.playing) play(0, true);
            }, 450);
          }
        },
        { threshold: 0.45 }
      ).observe(svg);
    }
    window.addEventListener("beforeprint", function () {
      pause();
      state.t = curve().tEnd;
      drawTime();
    });
    document.addEventListener("visibilitychange", function () {
      if (document.hidden) pause();
    });
  }

  /* ==================================================================== */
  /* Los 12 conjuntos: error promedio de cada modelo                       */
  /* ==================================================================== */

  function initResults(root) {
    var plot = root.querySelector(".res-plot");
    var body = root.querySelector("[data-results-body]");
    var MAX = 0.2; // eje de 0 a 20 %
    var tip = document.createElement("div");
    tip.className = "res-tip";
    tip.hidden = true;
    root.appendChild(tip);

    var html = "";
    var k = 0;
    D.resultados.forEach(function (group) {
      html += '<p class="res-group">' + group.g + "</p>";
      group.rows.forEach(function (r) {
        var lo = Math.min(r.ves, r.mb);
        var hi = Math.max(r.ves, r.mb);
        var d = "--d:" + (k++ * 0.04).toFixed(2) + "s";
        html +=
          '<div class="res-row' + (r.n === 12 ? " is-mine" : "") + '" data-n="' + r.n + '">' +
          '<span class="res-label">' + r.label.replace(" · medido por mí", " <em>· medido por mí</em>") + "</span>" +
          '<span class="res-track">' +
          '<span class="res-span" style="' + d + ";left:" + (lo / MAX) * 100 + "%;width:" + ((hi - lo) / MAX) * 100 + '%"></span>' +
          '<span class="res-dot res-dot--mb" style="' + d + ";left:" + (r.mb / MAX) * 100 + '%"></span>' +
          '<span class="res-dot res-dot--ves" style="' + d + ";left:" + (r.ves / MAX) * 100 + '%"></span>' +
          "</span></div>";
        body.insertAdjacentHTML(
          "beforeend",
          "<tr><td>" + r.n + "</td><td>" + group.g + ": " + r.label + "</td><td>" + pct(r.ves) + " %</td><td>" + pct(r.mb) + " %</td></tr>"
        );
      });
    });
    html += '<div class="res-axis"><span class="res-label"></span><span class="res-track">';
    [0, 0.05, 0.1, 0.15, 0.2].forEach(function (v) {
      html += '<span class="res-tick" style="left:' + (v / MAX) * 100 + '%">' + Math.round(v * 100) + " %</span>";
    });
    html += "</span></div>";
    plot.innerHTML = html;

    // Al llegar al gráfico, cada punto avanza desde cero hasta su error
    if ("IntersectionObserver" in window && !reduce.matches) {
      root.classList.add("is-armed");
      var io = new IntersectionObserver(
        function (entries) {
          if (!entries[0].isIntersecting) return;
          io.disconnect();
          void root.offsetWidth;
          root.classList.add("is-in");
        },
        { threshold: 0.35 }
      );
      io.observe(plot);
    }

    // Al pasar sobre una fila, sus dos valores
    var current = null;
    plot.addEventListener("pointermove", function (e) {
      var row = e.target.closest(".res-row");
      if (!row) {
        tip.hidden = true;
        if (current) current.classList.remove("is-hover");
        current = null;
        return;
      }
      var r = null;
      D.resultados.forEach(function (gr) {
        gr.rows.forEach(function (x) {
          if (String(x.n) === row.getAttribute("data-n")) r = x;
        });
      });
      if (current !== row) {
        if (current) current.classList.remove("is-hover");
        row.classList.add("is-hover");
        current = row;
        tip.innerHTML =
          "<strong>" + r.label + "</strong>" +
          '<span><i class="dot dot--ves"></i>Vesilind<b>' + pct(r.ves) + " %</b></span>" +
          '<span><i class="dot dot--mb"></i>Michaels y Bolger<b>' + pct(r.mb) + " %</b></span>";
      }
      tip.hidden = false;
      var box = root.getBoundingClientRect();
      var x = e.clientX - box.left;
      var y = row.getBoundingClientRect().top - box.top;
      tip.style.transform =
        "translate(" + Math.round(clamp(x - tip.offsetWidth / 2, 0, box.width - tip.offsetWidth)) + "px," + Math.round(y - tip.offsetHeight - 8) + "px)";
    });
    plot.addEventListener("pointerleave", function () {
      tip.hidden = true;
      if (current) current.classList.remove("is-hover");
      current = null;
    });
  }
})();
