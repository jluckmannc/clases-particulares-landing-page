/* ==========================================================================
   SYMO: el panel en vivo (proyectos/symo.html)
   --------------------------------------------------------------------------
   Reemplaza la captura del panel por una copia que se mueve sola, con datos
   simulados, igual que el prototipo (static/js/dashboard.js del proyecto):
   cada 5 segundos entra una lectura nueva al gráfico y la hora avanza, y se
   recalculan el promedio, los expuestos, la dona y la actividad reciente.

   Los gráficos imitan a Chart.js (curva con tensión 0,35, umbral de 75 dB,
   dona con bordes redondeados) y se animan como él: 1 s, easeOutQuart.
   No se puede tocar ni seleccionar: es solo una muestra.

   Arranca con los mismos datos de la captura y se pausa fuera de pantalla.
   Con «reducir movimiento» los datos cambian igual, pero sin animaciones.
   Sin JavaScript queda la captura.
   ========================================================================== */
(function () {
  "use strict";

  var host = document.querySelector("[data-symo-panel]");
  var foto = host && host.querySelector("img");
  if (!foto) return;

  var reduce = window.matchMedia("(prefers-reduced-motion: reduce)");
  var logo = foto.getAttribute("src").replace(/[^/]+$/, "logo.webp");

  /* Datos simulados, como en dashboard.js -------------------------------- */

  var WORKERS = ["Ana R.", "Bruno M.", "Carla P.", "Diego S."];
  var SENSORS = ["#01", "#02", "#03", "#04"];
  var SENSOR_COUNT = 4;

  function pickRandom(arr, n) {
    var copy = arr.slice(), out = [];
    while (n-- > 0 && copy.length) out.push(copy.splice(Math.floor(Math.random() * copy.length), 1)[0]);
    return out;
  }
  function randLevel(min, max) { return Math.round(min + Math.random() * (max - min)); }
  function randomDb() { return Math.round(65 + Math.random() * 20); }

  function hora(seg) {
    var o = { hour: "2-digit", minute: "2-digit", hour12: false };
    if (seg) o.second = "2-digit";
    return new Date().toLocaleTimeString("es-CL", o);
  }

  // El estado de la captura
  var labels = [];
  for (var h = 8; h <= 18; h++) labels.push(h + ":00");
  var data = [84, 82, 65, 69, 66, 85, 72, 79, 82, 67, 70];
  var exposed = 3;
  var ahora = hora();
  var alerts = [
    { type: "exposure", name: "Carla P.", sensor: "#04", level: 90, time: ahora },
    { type: "exposure", name: "Bruno M.", sensor: "#04", level: 80, time: ahora },
    { type: "exposure", name: "Ana R.", sensor: "#03", level: 80, time: ahora }
  ];

  /* El panel, con el marcado del proyecto -------------------------------- */

  var SVG = 'xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" aria-hidden="true"';
  var ICO = {
    home: '<svg ' + SVG + ' fill="currentColor"><path d="M11.47 3.84a.75.75 0 0 1 1.06 0l8.69 8.69a.75.75 0 0 1-1.06 1.06l-.91-.91V20a2 2 0 0 1-2 2h-3v-5.25a2.75 2.75 0 0 0-5.5 0V22H5a2 2 0 0 1-2-2v-7.32l-.91.91a.75.75 0 1 1-1.06-1.06l8.69-8.69Z"/></svg>',
    alert: '<svg ' + SVG + ' fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><path d="M12 9v3m0 3h.01M3 12a9 9 0 1 0 18 0A9 9 0 0 0 3 12Z"/></svg>',
    report: '<svg ' + SVG + ' fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><path d="M9 12h6m-6 4h6M7 4h7l3 3v13a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2Z"/></svg>',
    config: '<svg ' + SVG + ' fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><path d="M10.325 4.317a1 1 0 0 1 .95-.317l1.812.403a1 1 0 0 0 1.067-.466l.93-1.55a1 1 0 0 1 1.356-.37l1.732 1a1 1 0 0 1 .37 1.356l-.93 1.55a1 1 0 0 0 .145 1.19l1.286 1.286a1 1 0 0 1 0 1.414l-1.286 1.286a1 1 0 0 0-.145 1.19l.93 1.55a1 1 0 0 1-.37 1.356l-1.732 1a1 1 0 0 1-1.356-.37l-.93-1.55a1 1 0 0 0-1.067-.466l-1.812.403a1 1 0 0 1-1.19-.898l-.13-2.022a1 1 0 0 0-.293-.64l-1.458-1.458a1 1 0 0 1 0-1.414l1.458-1.458a1 1 0 0 0 .293-.64l.13-2.022a1 1 0 0 1 .24-.662Z"/><circle cx="12" cy="12" r="2.25" fill="currentColor"/></svg>',
    vol: '<svg ' + SVG + ' fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"><path d="M11 5 6 9H3v6h3l5 4V5zM15 9a3 3 0 010 6M17.5 7a6 6 0 010 10"/></svg>',
    clock: '<svg ' + SVG + ' fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"><path d="M12 6v6l4 2"/></svg>',
    warn: '<svg ' + SVG + ' fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"><path d="M12 9v4m0 4h.01M10.29 3.86 1.82 18a1 1 0 0 0 .86 1.5h18.64a1 1 0 0 0 .86-1.5L13.71 3.86a1 1 0 0 0-1.72 0z"/></svg>',
    sensor: '<svg ' + SVG + ' fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"><path d="M12 18v-6m0 0a6 6 0 1 0-6 6h12a6 6 0 1 0-6-6z"/></svg>',
    refresh: '<svg ' + SVG + ' fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"><path d="M4 4v6h6M20 20v-6h-6M5 19A9 9 0 1 0 6 6"/></svg>',
    chevron: '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 12 12" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"><path d="M2.5 4.5 6 8l3.5-3.5"/></svg>',
    check: '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 12 12" aria-hidden="true" fill="none" stroke="#fff" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M2.5 6.2 5 8.6l4.5-5"/></svg>'
  };

  // Medidas del lienzo de cada gráfico, a 1280 px de ancho (h-64 = 256 px)
  var COL = (1280 - 256 - 48 - 48) / 3;            // una columna de la grilla
  var LW = 2 * COL + 24 - 32, LH = 256;            // gráfico de línea
  var DW = COL - 32, DH = 256;                     // dona
  // Área del gráfico de línea, como la deja Chart.js
  var A = { l: 26, r: LW - 16, t: 10, b: 226 };
  var YMIN = 65, YMAX = 85;
  function yOf(v) { return A.b - (v - YMIN) * (A.b - A.t) / (YMAX - YMIN); }
  function xOf(i) { return A.l + i * (A.r - A.l) / (labels.length - 1); }
  // Dona: radio 90 %, hueco 66 %, sobre la leyenda
  var D = { cx: DW / 2, cy: 4 + (DH - 4 - 38) / 2 };
  D.ro = Math.min(DW - 16, DH - 4 - 38) / 2 * 0.9;
  D.ri = D.ro * 0.66;

  function card(label, icoClass, ico, valueClass, value, detail) {
    return '<div class="sy-card"><div class="sy-stat-top"><p class="sy-label">' + label + '</p>' +
      '<span class="sy-ico' + icoClass + '">' + ico + '</span></div>' +
      '<span class="sy-value' + valueClass + '" data-v="' + value + '"></span>' +
      (detail ? '<p class="sy-detail" data-v="' + detail + '"></p>' : '') + '</div>';
  }

  var grid = "", yl = "", xl = "", pts = "";
  for (var v = YMIN; v <= YMAX; v += 5) {
    grid += '<line x1="' + A.l + '" x2="' + A.r + '" y1="' + yOf(v) + '" y2="' + yOf(v) + '" stroke="#E6E6E6"/>';
    yl += '<text x="' + (A.l - 10) + '" y="' + yOf(v) + '" text-anchor="end" dominant-baseline="central">' + v + '</text>';
  }
  for (var i = 0; i < labels.length; i++) {
    xl += '<text x="' + xOf(i) + '" y="244" text-anchor="middle" dominant-baseline="central"></text>';
    pts += '<circle cx="' + xOf(i) + '" r="3.5"/>';
  }

  var live = document.createElement("div");
  live.className = "symo-live";
  live.setAttribute("role", "img");
  live.setAttribute("aria-label", "Panel de SYMO con datos simulados que cambian cada cinco segundos: el ruido promedio del día, cuántos trabajadores están expuestos, los sensores conectados, el ruido hora a hora y las últimas alertas");
  live.innerHTML =
    '<div class="sy" aria-hidden="true">' +
      '<aside class="sy-side">' +
        '<div class="sy-brand"><img src="' + logo + '" alt="" width="30" height="40"/><span>SYMO</span></div>' +
        '<nav class="sy-nav">' +
          '<div class="sy-item is-on">' + ICO.home + '<span>Dashboard</span></div>' +
          '<div class="sy-item">' + ICO.alert + '<span>Alertas</span><span class="sy-badge">ALTA</span></div>' +
          '<div class="sy-item">' + ICO.report + '<span>Reportes</span></div>' +
          '<div class="sy-item">' + ICO.config + '<span>Configuración</span></div>' +
        '</nav>' +
        '<div class="sy-side-foot"><p>© 2025 SYMO</p><p>Seguridad y monitoreo acústico</p></div>' +
      '</aside>' +
      '<div class="sy-main">' +
        '<header class="sy-head">' +
          '<div><p class="sy-title">Dashboard</p><p class="sy-sub">Resumen general • Monitoreo en tiempo real</p></div>' +
          '<div class="sy-tools">' +
            '<span class="sy-select">Últimas 24 horas' + ICO.chevron + '</span>' +
            '<span class="sy-auto"><span class="sy-check">' + ICO.check + '</span>Auto</span>' +
            '<span class="sy-refresh">' + ICO.refresh + '</span>' +
            '<span class="sy-updated" data-v="clock"></span>' +
            '<span class="sy-avatar">JL</span>' +
          '</div>' +
        '</header>' +
        '<div class="sy-body">' +
          '<section class="sy-stats">' +
            card("Promedio diario", "", ICO.vol, "", "avg") +
            card("Nivel de exposición", " sy-ico--warn", ICO.clock, " sy-value--blue", "perc", "doseDetail") +
            card("Trabajadores en alerta", " sy-ico--warn", ICO.warn, "", "alertCount", "alertSub") +
            card("Sensores conectados", "", ICO.sensor, "", "sensors", "sensorSub") +
          '</section>' +
          '<section class="sy-charts">' +
            '<div class="sy-card"><h3>Nivel de ruido a lo largo del día</h3><div class="sy-plot">' +
              '<svg viewBox="0 0 ' + LW + ' ' + LH + '">' +
                '<defs><linearGradient id="sy-area" gradientUnits="userSpaceOnUse" x1="0" x2="0" y1="' + A.t + '" y2="' + A.b + '">' +
                  '<stop offset="0" stop-color="rgb(36,115,188)" stop-opacity=".18"/><stop offset="1" stop-color="rgb(36,115,188)" stop-opacity=".04"/></linearGradient></defs>' +
                grid +
                '<line x1="' + A.l + '" x2="' + A.l + '" y1="' + A.t + '" y2="' + A.b + '" stroke="rgba(0,0,0,.1)"/>' +
                '<g class="sy-axis">' + yl + '</g><g class="sy-axis" data-x>' + xl + '</g>' +
                '<path data-area fill="url(#sy-area)"/>' +
                '<line x1="' + A.l + '" x2="' + A.r + '" y1="' + yOf(75) + '" y2="' + yOf(75) + '" stroke="#FFD248" stroke-width="1.5" stroke-dasharray="6 6"/>' +
                '<path data-line fill="none" stroke="#005B9F" stroke-width="2" stroke-linejoin="round"/>' +
                '<g data-pts fill="#005B9F">' + pts + '</g>' +
              '</svg></div></div>' +
            '<div class="sy-card"><h3>Distribución de exposición</h3><div class="sy-plot">' +
              '<svg viewBox="0 0 ' + DW + ' ' + DH + '"><path data-arc="0" fill="#FFD248"/><path data-arc="1" fill="#93C5FD" fill-rule="evenodd"/></svg>' +
              '<div class="sy-legend"><span><i style="background:#FFD248"></i>Expuestos</span><span><i style="background:#93C5FD"></i>Sin exposición</span></div>' +
            '</div></div>' +
          '</section>' +
          '<section class="sy-card sy-feed-card">' +
            '<div class="sy-feed-head"><h3>Actividad reciente</h3><span>Últimos eventos</span></div>' +
            '<div class="sy-feed"></div>' +
          '</section>' +
        '</div>' +
      '</div>' +
    '</div>';

  var root = live.firstChild;
  function el(sel) { return root.querySelector(sel); }
  var V = {};
  Array.prototype.forEach.call(root.querySelectorAll("[data-v]"), function (n) { V[n.getAttribute("data-v")] = n; });
  var areaPath = el("[data-area]"), linePath = el("[data-line]");
  var dots = root.querySelectorAll("[data-pts] circle");
  var xText = root.querySelectorAll("[data-x] text");
  var arcs = [el('[data-arc="0"]'), el('[data-arc="1"]')];
  var feed = el(".sy-feed");
  var refreshIco = el(".sy-refresh svg");

  /* Dibujo de los gráficos, a la manera de Chart.js ---------------------- */

  // Curva con tensión 0,35 (splineCurve de Chart.js), con los puntos de
  // control dentro del área del gráfico
  function curva(ys) {
    var p = ys.map(function (y, i) { return { x: xOf(i), y: y }; });
    var cps = p.map(function (cur, i) {
      var prev = p[i - 1] || cur, next = p[i + 1] || cur;
      var d01 = Math.hypot(cur.x - prev.x, cur.y - prev.y), d12 = Math.hypot(next.x - cur.x, next.y - cur.y);
      var s01 = d01 / (d01 + d12) || 0, s12 = d12 / (d01 + d12) || 0;
      var fa = 0.35 * s01, fb = 0.35 * s12;
      function cap(q) { return { x: Math.min(A.r, Math.max(A.l, q.x)), y: Math.min(A.b, Math.max(A.t, q.y)) }; }
      return {
        a: cap({ x: cur.x - fa * (next.x - prev.x), y: cur.y - fa * (next.y - prev.y) }),
        b: cap({ x: cur.x + fb * (next.x - prev.x), y: cur.y + fb * (next.y - prev.y) })
      };
    });
    var d = "M" + p[0].x.toFixed(2) + " " + p[0].y.toFixed(2);
    for (var i = 1; i < p.length; i++) {
      d += "C" + cps[i - 1].b.x.toFixed(2) + " " + cps[i - 1].b.y.toFixed(2) + " " +
        cps[i].a.x.toFixed(2) + " " + cps[i].a.y.toFixed(2) + " " + p[i].x.toFixed(2) + " " + p[i].y.toFixed(2);
    }
    return d;
  }

  // Sector de la dona con esquinas redondeadas (borderRadius 6)
  function P(r, a) { return (D.cx + r * Math.cos(a)).toFixed(2) + " " + (D.cy + r * Math.sin(a)).toFixed(2); }
  function sector(a0, a1) {
    var span = a1 - a0, R = D.ro, r = D.ri;
    if (span < 1e-4) return "";
    if (span > 2 * Math.PI - 1e-4) {
      return "M" + P(R, 0) + "A" + R + " " + R + " 0 1 1 " + P(R, Math.PI) + "A" + R + " " + R + " 0 1 1 " + P(R, 0) + "Z" +
        "M" + P(r, 0) + "A" + r + " " + r + " 0 1 0 " + P(r, Math.PI) + "A" + r + " " + r + " 0 1 0 " + P(r, 0) + "Z";
    }
    var s = Math.sin(Math.min(span, Math.PI) / 2);
    var c = Math.min(6, (R - r) / 2, R * s / (1 + s), s < 1 ? r * s / (1 - s) : 6);
    var dO = Math.asin(c / (R - c)), dI = Math.asin(c / (r + c));
    var lO = Math.sqrt((R - c) * (R - c) - c * c), lI = Math.sqrt((r + c) * (r + c) - c * c);
    var bigO = span - 2 * dO > Math.PI ? 1 : 0, bigI = span - 2 * dI > Math.PI ? 1 : 0;
    var k = c.toFixed(2) + " " + c.toFixed(2) + " 0 0 1 ";
    return "M" + P(lO, a0) +
      "A" + k + P(R, a0 + dO) +
      "A" + R + " " + R + " 0 " + bigO + " 1 " + P(R, a1 - dO) +
      "A" + k + P(lO, a1) +
      "L" + P(lI, a1) +
      "A" + k + P(r, a1 - dI) +
      "A" + r + " " + r + " 0 " + bigI + " 0 " + P(r, a0 + dI) +
      "A" + k + P(lI, a0) + "Z";
  }

  // Lo que se ve en pantalla en cada cuadro (de aquí parte cada animación)
  var shown = { ys: data.map(function () { return A.b; }), f: 0, sweep: 0 };

  function pintar() {
    var d = curva(shown.ys);
    linePath.setAttribute("d", d);
    areaPath.setAttribute("d", d + "L" + A.r + " " + A.b + "L" + A.l + " " + A.b + "Z");
    for (var i = 0; i < dots.length; i++) dots[i].setAttribute("cy", shown.ys[i].toFixed(2));
    var a0 = -Math.PI / 2, total = 2 * Math.PI * shown.sweep, mid = a0 + total * shown.f;
    arcs[0].setAttribute("d", sector(a0, mid));
    arcs[1].setAttribute("d", sector(mid, a0 + total));
  }

  // Animación de 1 s con easeOutQuart, como Chart.js. Si llega otra antes de
  // terminar, sigue desde lo que se ve en ese momento.
  var anim = null;
  function animar(to) {
    var from = { ys: shown.ys.slice(), f: shown.f, sweep: shown.sweep };
    if (reduce.matches) {
      shown = to;
      pintar();
      return;
    }
    if (anim) cancelAnimationFrame(anim);
    var t0 = performance.now();
    (function paso(now) {
      var t = Math.min(1, (now - t0) / 1000), e = 1 - Math.pow(1 - t, 4);
      shown = {
        ys: from.ys.map(function (y, i) { return y + (to.ys[i] - y) * e; }),
        f: from.f + (to.f - from.f) * e,
        sweep: from.sweep + (to.sweep - from.sweep) * e
      };
      pintar();
      anim = t < 1 ? requestAnimationFrame(paso) : null;
    })(t0);
  }
  function destino() {
    return { ys: data.map(yOf), f: exposed / SENSOR_COUNT, sweep: 1 };
  }

  /* Tarjetas y actividad reciente ---------------------------------------- */

  function textos() {
    var avg = data.reduce(function (s, v) { return s + v; }, 0) / data.length;
    V.avg.textContent = (avg + 10).toFixed(1) + " dB";
    V.perc.textContent = Math.round(exposed / SENSOR_COUNT * 100) + "%";
    V.doseDetail.textContent = exposed + " de " + SENSOR_COUNT + " trabajadores";
    V.alertCount.textContent = exposed;
    V.alertSub.textContent = "con >75 dB";
    V.sensors.textContent = SENSOR_COUNT;
    V.sensorSub.textContent = SENSOR_COUNT + " sensores activos";
    V.clock.textContent = "Actualizado " + hora(true);
    for (var i = 0; i < xText.length; i++) xText[i].textContent = labels[i];
  }

  var FILA = 54 + 8, VISIBLES = 3;
  function evento(ev) {
    var n = document.createElement("div"), main;
    if (ev.type === "exposure") {
      var sev = ev.level >= 85 ? ["hi", "Crítico"] : ev.level >= 80 ? ["mid", "Moderado"] : ["lo", "Leve"];
      n.className = "sy-ev sy-ev--" + sev[0];
      main = "<strong>" + ev.name + "</strong> alcanza <b>" + ev.level + " dB(A)</b>" +
        '<span class="sy-sev sy-sev--' + sev[0] + '">' + sev[1] + "</span>";
    } else {
      n.className = "sy-ev sy-ev--info";
      main = "<b>" + ev.msg + "</b>";
    }
    n.innerHTML = "<div><p>" + main + "</p><p>Sensor " + ev.sensor + " • " + ev.time + "</p></div>";
    return n;
  }

  // Los nuevos entran arriba (aparecen y suben 8 px, como en el prototipo) y
  // empujan a los demás hacia abajo; los que salen del recuadro se quitan
  var filas = [];
  function sumarEventos(nuevos, quieto) {
    var mover = !quieto && !reduce.matches;
    var antes = filas.map(function (f) { return f.y; });
    var entran = nuevos.map(evento);
    filas = entran.map(function (n) { return { n: n, nueva: true }; }).concat(filas);
    entran.forEach(function (n) { feed.appendChild(n); });
    filas.forEach(function (f, i) {
      var y = i * FILA;
      f.n.style.transform = "translateY(" + y + "px)";
      if (mover && f.nueva) {
        f.n.animate([{ opacity: 0, transform: "translateY(" + (y + 8) + "px)" }, { opacity: 1, transform: "translateY(" + y + "px)" }],
          { duration: 500, delay: i * 70, easing: "cubic-bezier(0,0,.2,1)", fill: "backwards" });
      } else if (mover) {
        f.n.animate([{ transform: "translateY(" + antes[i - entran.length] + "px)" }, { transform: "translateY(" + y + "px)" }],
          { duration: 500, easing: "cubic-bezier(.32,.72,0,1)" });
      }
      f.y = y;
      f.nueva = false;
    });
    var fuera = filas.splice(VISIBLES);
    setTimeout(function () { fuera.forEach(function (f) { f.n.remove(); }); }, mover ? 600 : 0);
  }

  /* Cada 5 segundos, como el prototipo ----------------------------------- */

  function tick() {
    // updateChart: corre el gráfico una hora
    data.shift();
    data.push(randomDb());
    labels.shift();
    var last = parseInt(labels[labels.length - 1], 10);
    labels.push((last >= 18 ? 8 : last + 1) + ":00");

    // updateMetrics: cuántos de los sensores marcan sobre 75 dB
    exposed = 0;
    for (var i = 0; i < SENSOR_COUNT; i++) if (randomDb() > 75) exposed++;

    var t = hora(), nuevos = [];
    if (exposed > 0) {
      pickRandom(WORKERS, Math.min(exposed, WORKERS.length)).forEach(function (name) {
        nuevos.push({ type: "exposure", name: name, sensor: pickRandom(SENSORS, 1)[0], level: randLevel(75, 92), time: t });
      });
    } else if (Math.random() < 0.15) {
      var s = pickRandom(SENSORS, 1)[0];
      nuevos.push({ type: "info", sensor: s, msg: "Sensor " + s + " volvió a niveles normales", time: t });
    }

    textos();
    animar(destino());
    if (nuevos.length) sumarEventos(nuevos.reverse());
    if (!reduce.matches) {
      refreshIco.animate([{ transform: "rotate(0)" }, { transform: "rotate(-360deg)" }], { duration: 600, easing: "ease-in-out" });
    }
  }

  /* Montaje: tamaño, entrada y pausa fuera de pantalla -------------------- */

  textos();
  sumarEventos(alerts, true);
  pintar();
  host.replaceChild(live, foto);

  function escalar() { root.style.setProperty("--sy-k", live.clientWidth / 1280); }
  escalar();
  if ("ResizeObserver" in window) new ResizeObserver(escalar).observe(live);
  else window.addEventListener("resize", escalar);

  var visible = false, entro = false, reloj = null;
  function seguir() {
    var correr = visible && !document.hidden;
    if (correr && !reloj) reloj = setInterval(tick, 5000);
    if (!correr && reloj) { clearInterval(reloj); reloj = null; }
  }
  function entrar() {
    if (entro) return;
    entro = true;
    animar(destino()); // la entrada de Chart.js: la línea sube y la dona gira
  }
  if ("IntersectionObserver" in window) {
    new IntersectionObserver(function (es) {
      visible = es[0].isIntersecting;
      if (visible && es[0].intersectionRatio >= 0.25) entrar();
      seguir();
    }, { threshold: [0, 0.25] }).observe(live);
  } else {
    visible = true;
    entrar();
    seguir();
  }
  document.addEventListener("visibilitychange", seguir);
})();
