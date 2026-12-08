/* Portafolio · Jaime Luckmann
   - Barra: borde al bajar, sección activa y menú en el celular.
   - «Copiar enlace»: copia la dirección directa de cada caso.
   - Aparición suave de las secciones.
   - Galerías: el desplazamiento nativo manda (dedo, trackpad, teclado). Con el
     mouse se puede arrastrar: sigue 1:1, al soltar proyecta la inercia, elige la
     pantalla más cercana a ese punto y llega con un resorte que hereda la
     velocidad. Se puede volver a tomar en pleno movimiento. */

(function () {
  "use strict";

  var reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)");

  function onMedia(mq, fn) {
    if (mq.addEventListener) mq.addEventListener("change", fn);
    else if (mq.addListener) mq.addListener(fn);
  }

  var year = document.getElementById("year");
  if (year) year.textContent = new Date().getFullYear();

  /* ------------------------------------------------------------------ */
  /* Barra de navegación                                                 */
  /* ------------------------------------------------------------------ */

  var nav = document.getElementById("nav");
  var onScroll = function () {
    nav.classList.toggle("is-scrolled", window.scrollY > 4);
  };
  onScroll();
  window.addEventListener("scroll", onScroll, { passive: true });

  // Menú del celular: nace del botón y se cierra con Escape, al tocar fuera o al elegir
  var menuBtn = nav.querySelector(".nav-menu-btn");
  var sheet = document.getElementById("nav-sheet");
  var setMenu = function (open) {
    menuBtn.setAttribute("aria-expanded", String(open));
    menuBtn.setAttribute("aria-label", open ? "Cerrar menú" : "Abrir menú");
    sheet.hidden = !open;
  };
  menuBtn.addEventListener("click", function () {
    setMenu(menuBtn.getAttribute("aria-expanded") !== "true");
  });
  sheet.addEventListener("click", function (e) {
    if (e.target.closest("a")) setMenu(false);
  });
  document.addEventListener("keydown", function (e) {
    if (e.key === "Escape" && !sheet.hidden) {
      setMenu(false);
      menuBtn.focus();
    }
  });
  document.addEventListener("pointerdown", function (e) {
    if (!sheet.hidden && !nav.contains(e.target) && !sheet.contains(e.target)) setMenu(false);
  });
  // Si el foco sale del menú (por ejemplo con Tab), se cierra
  sheet.addEventListener("focusout", function (e) {
    if (e.relatedTarget && !sheet.contains(e.relatedTarget) && e.relatedTarget !== menuBtn) setMenu(false);
  });
  onMedia(window.matchMedia("(min-width: 40.0625rem)"), function (e) {
    if (e.matches) setMenu(false);
  });

  // Sin un tema guardado, el sitio sigue al sistema también si cambia en vivo
  onMedia(window.matchMedia("(prefers-color-scheme: dark)"), function (e) {
    var stored = null;
    try {
      stored = localStorage.getItem("theme");
    } catch (err) {}
    if (!stored) document.documentElement.classList.toggle("dark", e.matches);
  });

  // Sobre un escenario oscuro, la barra también se oscurece
  var darkStages = document.querySelectorAll('[data-tone="dark"]');
  if ("IntersectionObserver" in window && darkStages.length) {
    var under = new Set();
    var toneObserver = new IntersectionObserver(
      function (entries) {
        entries.forEach(function (entry) {
          if (entry.isIntersecting) under.add(entry.target);
          else under.delete(entry.target);
        });
        nav.classList.toggle("is-on-dark", under.size > 0);
      },
      { rootMargin: "0px 0px -94% 0px" }
    );
    darkStages.forEach(function (el) {
      toneObserver.observe(el);
    });
  }

  // Sección activa en la barra. Un enlace puede cubrir varias secciones
  // (data-section="proyectos mas-proyectos").
  var navLinks = Array.prototype.slice.call(document.querySelectorAll("a[data-section]"));
  if ("IntersectionObserver" in window && navLinks.length) {
    var visible = {};
    var idsOf = function (a) {
      return a.dataset.section.split(/\s+/);
    };
    var sectionObserver = new IntersectionObserver(
      function (entries) {
        entries.forEach(function (entry) {
          visible[entry.target.id] = entry.isIntersecting;
        });
        var current = null;
        navLinks.forEach(function (a) {
          if (idsOf(a).some(function (id) { return visible[id]; })) current = a.dataset.section;
        });
        navLinks.forEach(function (a) {
          if (a.dataset.section === current) a.setAttribute("aria-current", "true");
          else a.removeAttribute("aria-current");
        });
      },
      { rootMargin: "-45% 0px -50% 0px" }
    );
    var observed = {};
    navLinks.forEach(function (a) {
      idsOf(a).forEach(function (id) {
        var section = document.getElementById(id);
        if (section && !observed[id]) {
          observed[id] = true;
          sectionObserver.observe(section);
        }
      });
    });
  }

  /* ------------------------------------------------------------------ */
  /* Copiar el enlace directo de un caso                                 */
  /* ------------------------------------------------------------------ */

  // Copia la dirección publicada (la canónica), lista para mandarla según la vacante
  var canonical = document.querySelector('link[rel="canonical"]');
  var base = canonical ? canonical.href.split("#")[0] : location.href.split("#")[0];
  var shareStatus = document.createElement("p");
  shareStatus.className = "visually-hidden";
  shareStatus.setAttribute("aria-live", "polite");
  document.body.appendChild(shareStatus);

  // El método clásico: sirve donde el portapapeles moderno no está o se niega
  var copyLegacy = function (text) {
    var area = document.createElement("textarea");
    area.value = text;
    area.setAttribute("readonly", "");
    area.style.position = "fixed";
    area.style.opacity = "0";
    document.body.appendChild(area);
    area.select();
    var ok = false;
    try {
      ok = document.execCommand("copy");
    } catch (err) {}
    document.body.removeChild(area);
    return ok ? Promise.resolve() : Promise.reject();
  };
  var copyText = function (text) {
    if (navigator.clipboard && window.isSecureContext) {
      return navigator.clipboard.writeText(text).catch(function () {
        return copyLegacy(text);
      });
    }
    return copyLegacy(text);
  };

  document.addEventListener("click", function (e) {
    var btn = e.target.closest && e.target.closest("[data-share]");
    if (!btn) return;
    var url = base + "#" + btn.getAttribute("data-share");
    var label = btn.querySelector(".case-share-label");
    var settle = function (text, copied) {
      btn.classList.toggle("is-copied", copied);
      if (label) label.textContent = text;
      shareStatus.textContent = copied ? "Enlace copiado: " + url : text;
      clearTimeout(btn._shareTimer);
      btn._shareTimer = setTimeout(function () {
        btn.classList.remove("is-copied");
        if (label) label.textContent = "Copiar enlace";
      }, 2400);
    };
    copyText(url).then(
      function () {
        settle("Enlace copiado", true);
      },
      function () {
        // Sin portapapeles: el enlace queda al menos en la barra de direcciones
        history.replaceState(null, "", "#" + btn.getAttribute("data-share"));
        settle("Copia la dirección", false);
      }
    );
  });

  /* ------------------------------------------------------------------ */
  /* Aparición al bajar                                                  */
  /* ------------------------------------------------------------------ */

  var reveals = document.querySelectorAll(".reveal");
  if ("IntersectionObserver" in window) {
    // Recién aquí se ocultan: sin script, o si algo falla antes, todo queda visible
    document.documentElement.classList.add("reveal-ready");
    var revealObserver = new IntersectionObserver(
      function (entries) {
        entries.forEach(function (entry) {
          if (entry.isIntersecting) {
            entry.target.classList.add("is-in");
            revealObserver.unobserve(entry.target);
          }
        });
      },
      { rootMargin: "0px 0px -8% 0px", threshold: 0.04 }
    );
    reveals.forEach(function (el) {
      revealObserver.observe(el);
    });
  } else {
    reveals.forEach(function (el) {
      el.classList.add("is-in");
    });
  }

  /* ------------------------------------------------------------------ */
  /* Física                                                               */
  /* ------------------------------------------------------------------ */

  // Resorte con los parámetros de Apple: response (s) y dampingRatio.
  // Parte del valor y la velocidad actuales, así que se puede redirigir en vuelo.
  function Spring(opts) {
    this.k = Math.pow((2 * Math.PI) / opts.response, 2);
    this.c = (4 * Math.PI * opts.damping) / opts.response;
    this.x = opts.from;
    this.v = opts.velocity || 0;
    this.to = opts.to;
    this.onUpdate = opts.onUpdate;
    this.onDone = opts.onDone;
    this.last = 0;
    this.frame = this.step.bind(this);
    this.raf = requestAnimationFrame(this.frame);
  }
  Spring.prototype.step = function (now) {
    var dt = this.last ? Math.min((now - this.last) / 1000, 1 / 30) : 1 / 60;
    this.last = now;
    var n = 4;
    var h = dt / n;
    for (var i = 0; i < n; i++) {
      var a = -this.k * (this.x - this.to) - this.c * this.v;
      this.v += a * h;
      this.x += this.v * h;
    }
    if (Math.abs(this.v) < 4 && Math.abs(this.x - this.to) < 0.5) {
      this.x = this.to;
      this.v = 0;
      this.onUpdate(this.x);
      this.raf = 0;
      if (this.onDone) this.onDone();
      return;
    }
    this.onUpdate(this.x);
    this.raf = requestAnimationFrame(this.frame);
  };
  Spring.prototype.stop = function () {
    if (this.raf) cancelAnimationFrame(this.raf);
    this.raf = 0;
  };

  // Dónde terminaría un lanzamiento (la misma deceleración del scroll de iOS)
  function project(velocity, rate) {
    rate = rate || 0.998;
    return ((velocity / 1000) * rate) / (1 - rate);
  }

  // Resistencia progresiva al pasar el borde
  function rubberband(overshoot, dimension) {
    var c = 0.55;
    var sign = overshoot < 0 ? -1 : 1;
    var x = Math.abs(overshoot);
    return sign * ((x * dimension * c) / (dimension + c * x));
  }

  function clamp(v, min, max) {
    return Math.min(Math.max(v, min), max);
  }

  /* ------------------------------------------------------------------ */
  /* Galerías                                                             */
  /* ------------------------------------------------------------------ */

  function Gallery(root) {
    this.root = root;
    this.track = root.querySelector(".gallery-track");
    this.list = root.querySelector(".gallery-list");
    this.items = Array.prototype.slice.call(this.list.children);
    this.prevBtn = root.querySelector("[data-prev]");
    this.nextBtn = root.querySelector("[data-next]");
    this.scrollSpring = null;
    this.offsetSpring = null;
    this.offset = 0;
    this.drag = null;
    this.suppressClick = false;

    var self = this;
    this.prevBtn.addEventListener("click", function () {
      self.step(-1);
    });
    this.nextBtn.addEventListener("click", function () {
      self.step(1);
    });

    var ticking = false;
    this.track.addEventListener(
      "scroll",
      function () {
        if (ticking) return;
        ticking = true;
        requestAnimationFrame(function () {
          ticking = false;
          self.updateControls();
        });
      },
      { passive: true }
    );

    // Si la persona toma el control con la rueda, el dedo o el teclado, el resorte cede
    var interrupt = function () {
      self.stopScroll();
    };
    this.track.addEventListener("wheel", interrupt, { passive: true });
    this.track.addEventListener("touchstart", interrupt, { passive: true });
    this.track.addEventListener("keydown", interrupt);

    this.track.addEventListener("pointerdown", this.onDown.bind(this));
    this.track.addEventListener("pointermove", this.onMove.bind(this));
    this.track.addEventListener("pointerup", this.onUp.bind(this));
    this.track.addEventListener("pointercancel", this.onUp.bind(this));
    this.track.addEventListener("lostpointercapture", this.onUp.bind(this));
    this.track.addEventListener("dragstart", function (e) {
      e.preventDefault();
    });
    this.track.addEventListener(
      "click",
      function (e) {
        if (self.suppressClick) {
          e.preventDefault();
          e.stopPropagation();
          self.suppressClick = false;
        }
      },
      true
    );

    if ("ResizeObserver" in window) {
      new ResizeObserver(function () {
        self.updateControls();
      }).observe(this.track);
    }
    this.updateControls();
  }

  Gallery.prototype.max = function () {
    return Math.max(0, this.track.scrollWidth - this.track.clientWidth);
  };

  Gallery.prototype.snapPoints = function () {
    var pad = parseFloat(getComputedStyle(this.track).scrollPaddingLeft) || 0;
    var max = this.max();
    var points = this.items.map(function (el) {
      return clamp(el.offsetLeft - pad, 0, max);
    });
    points.push(max);
    return points
      .filter(function (p, i, arr) {
        return arr.indexOf(p) === i;
      })
      .sort(function (a, b) {
        return a - b;
      });
  };

  Gallery.prototype.nearest = function (x) {
    var points = this.snapPoints();
    var best = points[0];
    points.forEach(function (p) {
      if (Math.abs(p - x) < Math.abs(best - x)) best = p;
    });
    return best;
  };

  Gallery.prototype.current = function () {
    // El valor «en pantalla»: si hay un resorte en curso, su posición
    return this.scrollSpring && this.scrollSpring.raf ? this.scrollSpring.x : this.track.scrollLeft;
  };

  Gallery.prototype.updateControls = function () {
    var max = this.max();
    var x = this.track.scrollLeft;
    if (max > 4) this.root.setAttribute("data-overflow", "");
    else this.root.removeAttribute("data-overflow");
    this.prevBtn.setAttribute("aria-disabled", String(x <= 2));
    this.nextBtn.setAttribute("aria-disabled", String(x >= max - 2));
  };

  Gallery.prototype.stopScroll = function () {
    if (this.scrollSpring) this.scrollSpring.stop();
    this.scrollSpring = null;
    this.root.classList.remove("is-animating");
  };

  Gallery.prototype.setOffset = function (x) {
    this.offset = x;
    this.list.style.transform = x ? "translate3d(" + x + "px,0,0)" : "";
  };

  Gallery.prototype.animateTo = function (target, velocity) {
    var self = this;
    var from = this.current();
    var v = velocity;
    if (v === undefined) v = this.scrollSpring && this.scrollSpring.raf ? this.scrollSpring.v : 0;
    this.stopScroll();

    if (reduceMotion.matches) {
      this.track.scrollLeft = target;
      return;
    }

    this.root.classList.add("is-animating");
    this.scrollSpring = new Spring({
      from: from,
      to: target,
      velocity: v,
      response: 0.45,
      damping: 1,
      onUpdate: function (x) {
        self.track.scrollLeft = x;
      },
      onDone: function () {
        self.root.classList.remove("is-animating");
        self.updateControls();
      },
    });
  };

  Gallery.prototype.step = function (dir) {
    var btn = dir > 0 ? this.nextBtn : this.prevBtn;
    if (btn.getAttribute("aria-disabled") === "true") return;
    var base = this.scrollSpring && this.scrollSpring.raf ? this.scrollSpring.to : this.track.scrollLeft;
    var points = this.snapPoints();
    var target = base;
    if (dir > 0) {
      for (var i = 0; i < points.length; i++) {
        if (points[i] > base + 2) {
          target = points[i];
          break;
        }
      }
    } else {
      for (var j = points.length - 1; j >= 0; j--) {
        if (points[j] < base - 2) {
          target = points[j];
          break;
        }
      }
    }
    this.animateTo(target);
  };

  Gallery.prototype.onDown = function (e) {
    if (e.pointerType !== "mouse" || e.button !== 0 || this.max() <= 4) return;
    e.preventDefault();
    // Tomar en pleno vuelo: se detiene donde está, sin saltos
    var grabbedMoving = !!(this.scrollSpring && this.scrollSpring.raf);
    this.stopScroll();
    if (this.offsetSpring) this.offsetSpring.stop();
    this.drag = {
      id: e.pointerId,
      x0: e.clientX,
      s0: this.track.scrollLeft - this.offset,
      active: grabbedMoving,
      history: [{ x: e.clientX, t: e.timeStamp }],
    };
    if (grabbedMoving) this.beginDrag(e);
  };

  Gallery.prototype.beginDrag = function (e) {
    this.drag.active = true;
    this.drag.x0 = e.clientX;
    this.drag.s0 = this.track.scrollLeft - this.offset;
    try {
      this.track.setPointerCapture(e.pointerId);
    } catch (err) {}
    this.root.classList.add("is-dragging");
    var sel = window.getSelection && window.getSelection();
    if (sel && sel.removeAllRanges) sel.removeAllRanges();
  };

  Gallery.prototype.onMove = function (e) {
    var d = this.drag;
    if (!d || e.pointerId !== d.id) return;
    if (!d.active) {
      // Un poco de holgura antes de decidir que es un arrastre
      if (Math.abs(e.clientX - d.x0) < 6) return;
      this.beginDrag(e);
    }
    var desired = d.s0 - (e.clientX - d.x0);
    var max = this.max();
    var clamped = clamp(desired, 0, max);
    this.track.scrollLeft = clamped;
    this.setOffset(-rubberband(desired - clamped, this.track.clientWidth));

    d.history.push({ x: e.clientX, t: e.timeStamp });
    while (d.history.length > 2 && e.timeStamp - d.history[0].t > 100) d.history.shift();
  };

  Gallery.prototype.onUp = function (e) {
    var d = this.drag;
    if (!d || (e.pointerId !== undefined && e.pointerId !== d.id)) return;
    this.drag = null;
    if (!d.active) return;

    this.root.classList.remove("is-dragging");
    this.suppressClick = true;
    var self = this;
    setTimeout(function () {
      self.suppressClick = false;
    }, 0);

    // Velocidad del dedo al soltar (px/s), con las últimas muestras
    var h = d.history;
    var last = h[h.length - 1];
    var first = h[0];
    var pointerV = 0;
    if (h.length > 1 && last.t - first.t > 0 && (e.timeStamp || last.t) - last.t < 80) {
      pointerV = ((last.x - first.x) / (last.t - first.t)) * 1000;
    }
    if (e.type === "pointercancel") pointerV = 0;
    var scrollV = -pointerV;

    // El borde elástico vuelve a su lugar
    if (this.offset) {
      if (reduceMotion.matches) this.setOffset(0);
      else
        this.offsetSpring = new Spring({
          from: this.offset,
          to: 0,
          velocity: 0,
          response: 0.4,
          damping: 1,
          onUpdate: function (x) {
            self.setOffset(Math.abs(x) < 0.5 ? 0 : x);
          },
        });
    }

    var projected = this.track.scrollLeft + project(scrollV);
    var target = this.nearest(projected);
    this.animateTo(target, scrollV);
  };

  Array.prototype.forEach.call(document.querySelectorAll("[data-gallery]"), function (root) {
    new Gallery(root);
  });

  /* ------------------------------------------------------------------ */
  /* Demos jugables (los juegos de verdad, dentro del celular)           */
  /* ------------------------------------------------------------------ */

  // El iframe mide lo que un celular (375 px de ancho) y se escala al ancho
  // de la pantalla. Se carga recién cuando la demo se acerca a la vista.
  var demos = document.querySelectorAll("[data-demo]");
  if (demos.length) {
    var fit = function (demo) {
      var w = demo.clientWidth;
      if (w) demo.style.setProperty("--demo-k", String(w / 375));
    };
    var load = function (demo) {
      var frame = demo.querySelector("iframe");
      if (!frame || frame.src) return;
      frame.addEventListener("load", function () {
        demo.classList.add("is-ready");
      });
      frame.src = frame.getAttribute("data-src");
    };
    var ro =
      "ResizeObserver" in window
        ? new ResizeObserver(function (entries) {
            entries.forEach(function (en) {
              fit(en.target);
            });
          })
        : null;
    var io =
      "IntersectionObserver" in window
        ? new IntersectionObserver(
            function (entries) {
              entries.forEach(function (en) {
                if (!en.isIntersecting) return;
                io.unobserve(en.target);
                load(en.target);
              });
            },
            { rootMargin: "600px" }
          )
        : null;
    Array.prototype.forEach.call(demos, function (demo) {
      fit(demo);
      if (ro) ro.observe(demo);
      if (io) io.observe(demo);
      else load(demo);
    });
  }

  /* ------------------------------------------------------------------ */
  /* Videos                                                               */
  /* ------------------------------------------------------------------ */

  // El reproductor nace del póster que se tocó y vuelve a él al cerrar. Todo
  // el recorrido es un solo resorte (0 = en el póster, 1000 = abierto): si se
  // cierra mientras se abre, da la vuelta desde donde está, con su velocidad.
  var film = document.getElementById("film");
  if (film && typeof film.showModal === "function") {
    var root = document.documentElement;
    var frame = film.querySelector(".film-frame");
    var video = film.querySelector("video");
    var scrim = film.querySelector(".film-scrim");
    var closeBtn = film.querySelector(".film-close");
    var trigger = null;
    var spring = null;
    var progress = 0;
    var closing = false;
    var geo = null;

    // El póster de donde nace el video: el del propio botón o, si el botón no
    // tiene (por ejemplo «Ver el video» junto al resumen), el de la galería
    // indicado en data-film-origin, siempre que esté a la vista.
    var posterOf = function (btn) {
      if (!btn) return null;
      var poster = btn.querySelector(".film-poster");
      if (!poster && btn.getAttribute("data-film-origin")) {
        var origin = document.getElementById(btn.getAttribute("data-film-origin"));
        poster = origin && origin.querySelector(".film-poster");
        if (poster) {
          var r = poster.getBoundingClientRect();
          if (!r.width || r.bottom < 0 || r.top > window.innerHeight || r.right < 0 || r.left > window.innerWidth) poster = null;
        }
      }
      return poster;
    };

    // Cómo llevar el marco abierto hasta el póster: traslado, escala y radio
    var measure = function () {
      var finalRadius = parseFloat(getComputedStyle(frame).borderTopLeftRadius) || 0;
      var poster = posterOf(trigger);
      if (reduceMotion.matches) return { dx: 0, dy: 0, s: 1, r0: finalRadius, r1: finalRadius };
      // Sin póster a la vista, el video crece apenas desde su lugar final
      if (!poster) return { dx: 0, dy: 24, s: 0.9, r0: finalRadius, r1: finalRadius };
      var saved = frame.style.transform;
      frame.style.transform = "none";
      var b = frame.getBoundingClientRect();
      frame.style.transform = saved;
      var a = poster.getBoundingClientRect();
      var s = a.width / b.width;
      var posterRadius = parseFloat(getComputedStyle(poster).borderTopLeftRadius) || 0;
      return {
        dx: a.left + a.width / 2 - (b.left + b.width / 2),
        dy: a.top + a.height / 2 - (b.top + b.height / 2),
        s: s,
        r0: posterRadius / s,
        r1: finalRadius,
      };
    };

    var render = function (p) {
      progress = p;
      var t = p / 1000;
      var u = 1 - t;
      frame.style.transform =
        "translate(" + geo.dx * u + "px," + geo.dy * u + "px) scale(" + (geo.s + (1 - geo.s) * t) + ")";
      frame.style.borderRadius = geo.r0 + (geo.r1 - geo.r0) * t + "px";
      // El marco aparece enseguida; el fondo acompaña todo el recorrido
      frame.style.opacity = clamp(t * 5, 0, 1);
      scrim.style.opacity = clamp(t, 0, 1);
      closeBtn.style.opacity = clamp((t - 0.5) * 2, 0, 1);
    };

    var animate = function (to, done) {
      var v = spring ? spring.v : 0;
      if (spring) spring.stop();
      spring = new Spring({
        from: progress,
        to: to,
        velocity: v,
        response: reduceMotion.matches ? 0.3 : 0.42,
        damping: 1,
        onUpdate: render,
        onDone: function () {
          spring = null;
          if (done) done();
        },
      });
    };

    var reset = function () {
      if (spring) spring.stop();
      spring = null;
      closing = false;
      progress = 0;
      video.pause();
      root.classList.remove("film-open");
      frame.removeAttribute("style");
      scrim.removeAttribute("style");
      closeBtn.removeAttribute("style");
    };

    var open = function (btn) {
      if (film.open) return;
      closing = false;
      trigger = btn;
      var src = btn.getAttribute("data-film");
      if (video.getAttribute("src") !== src) {
        video.setAttribute("poster", btn.getAttribute("data-poster"));
        video.setAttribute("src", src);
      }
      film.setAttribute("aria-label", btn.getAttribute("data-title") || "Video");
      root.classList.add("film-open");
      film.showModal();
      closeBtn.focus();
      geo = measure();
      render(0);
      animate(1000);
      // Suena porque el gesto de la persona lo pidió
      var playing = video.play();
      if (playing && playing.catch) playing.catch(function () {});
    };

    var close = function () {
      if (!film.open || closing) return;
      closing = true;
      video.pause();
      geo = measure();
      animate(0, finish);
    };

    // Al terminar: ordenar, cerrar y devolver el foco al póster
    var finish = function () {
      reset();
      if (film.open) film.close();
      if (trigger) trigger.focus({ preventScroll: true });
    };

    document.addEventListener("click", function (e) {
      var btn = e.target.closest && e.target.closest("[data-film]");
      if (btn) open(btn);
    });
    closeBtn.addEventListener("click", close);
    // Tocar fuera del video cierra; tocar el video no
    film.addEventListener("click", function (e) {
      if (!frame.contains(e.target) && !closeBtn.contains(e.target)) close();
    });
    film.addEventListener("cancel", function (e) {
      e.preventDefault();
      close();
    });
    // Por si el navegador lo cierra por su cuenta (por ejemplo, Escape dos veces)
    film.addEventListener("close", function () {
      if (film.open || !root.classList.contains("film-open")) return;
      finish();
    });
  }
})();
