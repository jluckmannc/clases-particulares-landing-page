/* ==========================================================================
   Portada · Jaime Luckmann
   1. El nombre decanta. Cada letra está hecha de partículas que parten como
      una nube alrededor de su lugar (el nombre ya se lee) y caen con la
      velocidad de sedimentación obstaculizada de Vesilind, v = v0 · e^(−n·c),
      donde c es la concentración local: donde hay más partículas, caen más
      lento. Es el modelo que mejor ajustó la mayoría de los ensayos de la
      tesis. Las letras se asientan de izquierda a derecha y al final cae el
      punto. Cuando todo decantó, el nombre se queda hecho de partículas: el
      texto real sigue debajo, transparente, para leerlo y seleccionarlo.
   2. Paralaje suave al bajar por la portada.
   ========================================================================== */
(function () {
  "use strict";

  var reduce = window.matchMedia("(prefers-reduced-motion: reduce)");

  /* 1. El nombre ------------------------------------------------------------ */

  var name = document.querySelector(".name");
  var h1 = document.getElementById("nombre");
  var canvas = document.createElement("canvas");
  var ctx = canvas.getContext && canvas.getContext("2d");

  if (name && h1) {
    if (ctx && !reduce.matches) startName();
    else name.classList.add("is-live", "is-settled");
  }

  function startName() {
    canvas.className = "name-canvas";
    canvas.setAttribute("aria-hidden", "true");
    name.insertBefore(canvas, name.firstChild);

    // Partículas en arreglos planos: posición de reposo (hx, hy), posición,
    // velocidad, tipo (1 = el punto), estado y espera antes de caer.
    // Estados: 0 decanta, 1 en suspensión esperando, 2 el punto cayendo.
    var N = 0, hx, hy, x, y, vx, vy, kind, still, mode, wait;
    var W = 0, H = 0, rise = 0, padX = 0, step = 2, dot = 1.8, fs = 100;
    var dpr = 1, colors = {};
    var grid, gw, gh, G = 10, cap = 1, v0 = 4;
    var t0 = 0, lastT = 0, done = false, dotCx = 0, dotCy = 0;
    // El punto cae entero, como un cuerpo rígido: un solo desplazamiento y una velocidad
    var dotN = 0, dotOff = 0, dotV = 0, dotState = 0; // 0 espera, 1 cae, 2 en reposo

    function readColors() {
      var cs = getComputedStyle(name);
      colors.ink = cs.getPropertyValue("--ink").trim() || "#f4f4f1";
      colors.accent = cs.getPropertyValue("--accent").trim() || "#ff4a1c";
    }

    // Dibuja el texto del h1 en un lienzo aparte, palabra por palabra, en el
    // mismo lugar donde lo pone el navegador, y toma una muestra de sus píxeles.
    // Un trazo fino engrosa las líneas delgadas de la Bodoni para que no se
    // pierdan en la muestra.
    function sample() {
      var nb = name.getBoundingClientRect();
      var hb = h1.getBoundingClientRect();
      fs = parseFloat(getComputedStyle(h1).fontSize) || 100;
      padX = Math.max(0, Math.min(32, nb.left));
      var padR = Math.max(0, Math.min(32, document.documentElement.clientWidth - nb.right));
      rise = Math.round(Math.min(window.innerHeight * 0.45, hb.height * 1.2 + 60));
      W = Math.floor(nb.width + padX + padR);
      H = Math.ceil(rise + hb.bottom - nb.top + fs * 0.3);
      var ox = nb.left - padX, oy = nb.top - rise;

      var off = document.createElement("canvas");
      off.width = W;
      off.height = H;
      var o = off.getContext("2d", { willReadFrequently: true });
      var ink = 0, i;

      function paint(thick) {
        o.clearRect(0, 0, W, H);
        var walker = document.createTreeWalker(h1, NodeFilter.SHOW_TEXT);
        var range = document.createRange();
        var node;
        while ((node = walker.nextNode())) {
          var el = node.parentElement;
          var cs = getComputedStyle(el);
          o.font = cs.fontStyle + " " + cs.fontWeight + " " + cs.fontSize + " " + cs.fontFamily;
          if ("letterSpacing" in o) o.letterSpacing = cs.letterSpacing === "normal" ? "0px" : cs.letterSpacing;
          o.fillStyle = o.strokeStyle = el.closest(".name-dot") ? "#ff0000" : "#ffffff";
          o.lineWidth = thick;
          o.lineJoin = "round";
          var m = o.measureText("Hg");
          var asc = m.fontBoundingBoxAscent || parseFloat(cs.fontSize) * 0.8;
          var desc = m.fontBoundingBoxDescent || parseFloat(cs.fontSize) * 0.2;
          var text = node.textContent;
          var re = /\S+/g, w;
          while ((w = re.exec(text))) {
            range.setStart(node, w.index);
            range.setEnd(node, w.index + w[0].length);
            var r = range.getBoundingClientRect();
            if (!r.width) continue;
            var base = r.top + (r.height * asc) / (asc + desc);
            o.fillText(w[0], r.left - ox, base - oy);
            if (thick > 0) o.strokeText(w[0], r.left - ox, base - oy);
          }
        }
      }

      paint(0);
      var data = o.getImageData(0, 0, W, H).data;
      for (i = 3; i < data.length; i += 4) if (data[i] > 90) ink++;
      var target = W < 640 ? 8000 : 22000;
      step = Math.max(1.4, Math.sqrt(ink / target));
      dot = Math.min(3, step * 1.15);
      paint(step * 0.45);
      data = o.getImageData(0, 0, W, H).data;

      var px = [], py = [], pk = [];
      for (var sy = 0; sy < H; sy += step) {
        for (var sx = 0; sx < W; sx += step) {
          var jx = sx + Math.random() * step * 0.7, jy = sy + Math.random() * step * 0.7;
          var idx = ((jy | 0) * W + (jx | 0)) * 4;
          if (data[idx + 3] > 90) {
            px.push(jx);
            py.push(jy);
            pk.push(data[idx + 1] < 128 ? 1 : 0); // 1 = el punto bermellón
          }
        }
      }

      N = px.length;
      hx = new Float32Array(px);
      hy = new Float32Array(py);
      x = new Float32Array(N);
      y = new Float32Array(N);
      vx = new Float32Array(N);
      vy = new Float32Array(N);
      kind = new Uint8Array(pk);
      still = new Uint8Array(N);
      mode = new Uint8Array(N);
      wait = new Float32Array(N);

      gw = Math.ceil(W / G);
      gh = Math.ceil(H / G);
      grid = new Uint16Array(gw * gh);
      cap = Math.max(1, (G / step) * (G / step));
      v0 = Math.max(3.2, fs / 30);

      dpr = Math.min(window.devicePixelRatio || 1, 2);
      canvas.width = Math.round(W * dpr);
      canvas.height = Math.round(H * dpr);
      canvas.style.width = W + "px";
      canvas.style.height = H + "px";
      canvas.style.left = -padX + "px";
      canvas.style.top = -rise + "px";
    }

    function gauss() {
      return (Math.random() + Math.random() + Math.random() - 1.5) * 1.414;
    }

    // Estado inicial. Casi todo parte como una nube pegada a su letra, algo
    // más arriba y difusa: el nombre ya se lee. Una parte cae desde más alto,
    // como sedimento que llega. El punto espera arriba, fuera de la vista.
    function suspend() {
      var minX = Infinity, maxX = -Infinity, dotBottom = -Infinity, nd = 0, i;
      dotCx = dotCy = 0;
      for (i = 0; i < N; i++) {
        if (kind[i]) {
          dotBottom = Math.max(dotBottom, hy[i]);
          dotCx += hx[i];
          dotCy += hy[i];
          nd++;
        } else {
          if (hx[i] < minX) minX = hx[i];
          if (hx[i] > maxX) maxX = hx[i];
        }
      }
      if (nd) {
        dotCx /= nd;
        dotCy /= nd;
      }
      dotN = nd;
      dotOff = -(dotBottom + dot * 6);
      dotV = 0;
      dotState = nd ? 0 : 2;
      var span = Math.max(1, maxX - minX);
      for (i = 0; i < N; i++) {
        vx[i] = vy[i] = 0;
        still[i] = 0;
        if (kind[i]) {
          // El punto: una gota que espera fuera de la vista y cae al final
          x[i] = hx[i];
          y[i] = hy[i] + dotOff;
          mode[i] = 2;
          continue;
        }
        var u = (hx[i] - minX) / span;
        mode[i] = 1;
        wait[i] = 60 + u * 640 + Math.random() * 200;
        if (Math.random() < 0.09) {
          x[i] = hx[i] + (Math.random() - 0.5) * 8;
          y[i] = hy[i] * (1 - Math.random() * 0.85) - 6;
          wait[i] *= 0.25;
        } else {
          x[i] = hx[i] + gauss() * fs * 0.03;
          y[i] = hy[i] - Math.abs(gauss()) * fs * 0.13 - fs * 0.02;
        }
      }
    }

    // Al tocar fondo, el punto empuja un poco el sedimento de la última letra
    function splash() {
      var R = fs * 0.6, R2 = R * R;
      for (var i = 0; i < N; i++) {
        if (kind[i]) continue;
        var dx = hx[i] - dotCx, dy = hy[i] - dotCy, d2 = dx * dx + dy * dy;
        if (d2 > R2) continue;
        var d = Math.sqrt(d2) || 1, f = 1 - d / R;
        f *= f;
        vx[i] += (dx / d) * f * 3.2;
        vy[i] -= f * (2.5 + Math.random() * 2.5);
        still[i] = 0;
        mode[i] = 0;
      }
    }

    function tick(t) {
      if (done) return;
      var dt = lastT ? Math.min(2.5, (t - lastT) / 16.667) : 1;
      lastT = t;
      var now = performance.now() - t0;

      // Concentración local en una grilla gruesa
      grid.fill(0);
      var i, c, gx, gy, awake = 0;
      for (i = 0; i < N; i++) {
        gx = (x[i] / G) | 0;
        gy = (y[i] / G) | 0;
        if (gx >= 0 && gy >= 0 && gx < gw && gy < gh) grid[gy * gw + gx]++;
      }

      for (i = 0; i < N; i++) {
        if (still[i]) continue;
        awake++;

        if (mode[i] === 1) {
          if (now < wait[i]) {
            // En suspensión: un temblor leve, como en el agua
            x[i] += (Math.random() - 0.5) * 0.5 * dt;
            y[i] += (Math.random() - 0.5) * 0.5 * dt;
            continue;
          }
          mode[i] = 0;
        } else if (mode[i] === 2) {
          awake--;
          continue;
        }

        gx = (x[i] / G) | 0;
        gy = (y[i] / G) | 0;
        c = gx >= 0 && gy >= 0 && gx < gw && gy < gh ? grid[gy * gw + gx] / cap : 0;
        // Vesilind: la velocidad de caída baja exponencialmente con la concentración
        var vs = v0 * Math.exp(-2.4 * c);

        var ddy = hy[i] - y[i];
        if (ddy > 0.4) {
          var target = Math.min(vs, ddy * 0.2 + 0.25);
          vy[i] += (target - vy[i]) * Math.min(1, 0.18 * dt);
        } else {
          vy[i] += (ddy * 0.16 - vy[i]) * Math.min(1, 0.3 * dt);
        }
        vx[i] += (hx[i] - x[i]) * 0.04 * dt;
        vx[i] *= Math.pow(0.84, dt);

        x[i] += vx[i] * dt;
        y[i] += vy[i] * dt;

        if (Math.abs(hx[i] - x[i]) < 0.3 && Math.abs(hy[i] - y[i]) < 0.3 && Math.abs(vx[i]) + Math.abs(vy[i]) < 0.15) {
          x[i] = hx[i];
          y[i] = hy[i];
          vx[i] = vy[i] = 0;
          still[i] = 1;
          awake--;
        }
      }

      // El punto: caída libre y un rebote corto que pierde energía
      if (dotState === 0 && now >= 640) dotState = 1;
      if (dotState === 1) {
        dotV = Math.min(48, dotV + 1.1 * dt);
        dotOff += dotV * dt;
        if (dotOff >= 0) {
          if (dotV > 12) splash();
          dotOff = 0;
          dotV = -dotV * 0.28;
          if (Math.abs(dotV) < 1.2) {
            dotV = 0;
            dotState = 2;
          }
        }
        for (i = 0; i < N; i++) if (mode[i] === 2) y[i] = hy[i] + dotOff;
        if (dotState === 2) for (i = 0; i < N; i++) if (mode[i] === 2) still[i] = 1;
      }
      draw();

      // Cuando todo decantó, el nombre queda así, hecho de partículas
      if (dotState === 2 && (awake === 0 || now > 6000)) {
        hold();
        return;
      }
      requestAnimationFrame(tick);
    }

    // Deja cada partícula en su lugar y dibuja el nombre quieto
    function hold() {
      done = true;
      for (var i = 0; i < N; i++) {
        x[i] = hx[i];
        y[i] = hy[i];
        vx[i] = vy[i] = 0;
        still[i] = 1;
      }
      dotOff = dotV = 0;
      dotState = 2;
      draw();
    }

    // En reposo, color pleno; en suspensión, más tenue (como el agua turbia).
    // El punto, mientras cae, se estira con la velocidad.
    function draw() {
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.clearRect(0, 0, W, H);
      var pass, i;
      for (pass = 0; pass < 3; pass++) {
        ctx.beginPath();
        for (i = 0; i < N; i++) {
          var k = kind[i] === 1 ? 2 : still[i] ? 0 : 1;
          if (k !== pass) continue;
          if (k === 2 && dotV > 2) ctx.rect(x[i], y[i] - dotV * 0.7, dot, dot + dotV * 0.7);
          else ctx.rect(x[i], y[i], dot, dot);
        }
        ctx.fillStyle = pass === 2 ? colors.accent : colors.ink;
        ctx.globalAlpha = pass === 1 ? 0.6 : 1;
        ctx.fill();
      }
      ctx.globalAlpha = 1;
    }

    var fontsReady = document.fonts && document.fonts.ready ? document.fonts.ready : Promise.resolve();
    var cs = getComputedStyle(h1);
    var loads = [];
    if (document.fonts && document.fonts.load) {
      loads.push(document.fonts.load("500 " + cs.fontSize + " " + cs.fontFamily, "Jaime"));
      loads.push(document.fonts.load("italic 400 " + cs.fontSize + " " + cs.fontFamily, "Luckmann"));
    }
    Promise.all(loads)
      .then(function () {
        return fontsReady;
      })
      .catch(function () {})
      .then(function () {
        if (done) return;
        readColors();
        sample();
        suspend();
        draw();
        name.classList.add("is-live");
        t0 = performance.now();
        requestAnimationFrame(tick);
      });

    // Si cambia el ancho (girar el celular, achicar la ventana), las letras
    // cambian de tamaño: se vuelven a muestrear y el nombre queda armado.
    var lastW = name.getBoundingClientRect().width;
    var resizeTimer = 0;
    window.addEventListener("resize", function () {
      clearTimeout(resizeTimer);
      resizeTimer = setTimeout(function () {
        var w = name.getBoundingClientRect().width;
        if (!N || Math.abs(w - lastW) < 1) return;
        lastW = w;
        readColors();
        sample();
        hold();
      }, 120);
    });

    // Si cambian los colores, se redibuja con los nuevos
    new MutationObserver(function () {
      readColors();
      if (done && N) draw();
    }).observe(document.documentElement, { attributes: true, attributeFilter: ["class"] });
  }

  /* 2. Paralaje al bajar --------------------------------------------------------
     En pantallas anchas, el nombre se queda un poco atrás y se apaga mientras
     los datos suben a ritmo normal. */

  var wide = window.matchMedia("(min-width: 60rem)");
  var ticking = false;

  function parallax() {
    ticking = false;
    if (!name || reduce.matches) return;
    var y = window.scrollY, vh = window.innerHeight;
    if (wide.matches && y < vh * 1.5) {
      name.style.translate = "0 " + (y * 0.3).toFixed(1) + "px";
      name.style.opacity = Math.max(0, 1 - y / (vh * 0.8)).toFixed(3);
    } else if (!wide.matches) {
      name.style.translate = name.style.opacity = "";
    }
  }

  window.addEventListener(
    "scroll",
    function () {
      if (ticking) return;
      ticking = true;
      requestAnimationFrame(parallax);
    },
    { passive: true }
  );
  parallax();

  /* 3. El ensayo de la tesis ------------------------------------------------------
     Al llegar al gráfico (casi entero a la vista), la columna sedimenta y las
     curvas de los modelos avanzan con ella. Se vuelve a armar cuando el gráfico
     sale por completo de la pantalla, para verlo de nuevo al volver. */

  var ensayo = document.querySelector(".shot--chart");
  if (ensayo && "IntersectionObserver" in window && !reduce.matches) {
    ensayo.classList.add("tc-arm");
    var rearm = function () {
      ensayo.classList.remove("tc-run");
      ensayo.classList.add("tc-reset");
      void ensayo.offsetWidth;
      ensayo.classList.remove("tc-reset");
    };
    new IntersectionObserver(
      function (entries) {
        var e = entries[0];
        if (e.intersectionRatio >= 0.55) ensayo.classList.add("tc-run");
        else if (!e.isIntersecting && ensayo.classList.contains("tc-run")) rearm();
      },
      { threshold: [0, 0.55] }
    ).observe(ensayo);
  }
})();
