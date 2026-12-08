/* Portafolio · Jaime Luckmann (todas las páginas)
   - Barra: borde al bajar y menú del celular, que nace del botón.
   - «Copiar enlace»: copia la dirección publicada de la ficha.
   - Galerías: el desplazamiento nativo manda (dedo, trackpad, teclado). Con el
     mouse se puede arrastrar: sigue 1:1, al soltar proyecta la inercia, elige la
     pantalla más cercana a ese punto y llega con un resorte que hereda la
     velocidad. Se puede volver a tomar en pleno movimiento.
   - Demos jugables dentro de un celular y el reproductor de video. */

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
  if (nav) {
    var onScroll = function () {
      nav.classList.toggle("is-scrolled", window.scrollY > 4);
    };
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });

    // En la portada el nombre ya está en grande: el de la barra aparece
    // recién cuando el grande sale por arriba, para no repetirlo.
    var bigName = document.getElementById("nombre");
    if (nav.classList.contains("is-home-top")) {
      if (bigName && "IntersectionObserver" in window) {
        var navH = nav.getBoundingClientRect().height || 56;
        new IntersectionObserver(
          function (entries) {
            nav.classList.toggle("is-home-top", entries[0].isIntersecting);
          },
          { rootMargin: "-" + Math.round(navH) + "px 0px 0px 0px" }
        ).observe(bigName);
      } else {
        nav.classList.remove("is-home-top");
      }
    }

    // Menú del celular: se cierra con Escape, al tocar fuera, al elegir o si el foco sale
    var menuBtn = nav.querySelector(".nav-menu-btn");
    var sheet = document.getElementById("nav-sheet");
    if (menuBtn && sheet) {
      var isOpen = function () {
        return menuBtn.getAttribute("aria-expanded") === "true";
      };
      var setMenu = function (open) {
        menuBtn.setAttribute("aria-expanded", String(open));
        menuBtn.setAttribute("aria-label", open ? "Cerrar menú" : "Abrir menú");
        sheet.classList.toggle("is-open", open);
        sheet.setAttribute("aria-hidden", String(!open));
        if (open) sheet.removeAttribute("inert");
        else sheet.setAttribute("inert", "");
      };
      setMenu(false);
      menuBtn.addEventListener("click", function () {
        var open = !isOpen();
        setMenu(open);
        if (open) {
          var first = sheet.querySelector("a");
          if (first) first.focus({ preventScroll: true });
        }
      });
      sheet.addEventListener("click", function (e) {
        if (e.target.closest("a")) setMenu(false);
      });
      document.addEventListener("keydown", function (e) {
        if (e.key === "Escape" && isOpen()) {
          setMenu(false);
          menuBtn.focus();
        }
      });
      document.addEventListener("pointerdown", function (e) {
        if (isOpen() && !nav.contains(e.target) && !sheet.contains(e.target)) setMenu(false);
      });
      sheet.addEventListener("focusout", function (e) {
        if (e.relatedTarget && !sheet.contains(e.relatedTarget) && e.relatedTarget !== menuBtn) setMenu(false);
      });
      onMedia(window.matchMedia("(min-width: 52.0625rem)"), function (e) {
        if (e.matches) setMenu(false);
      });
    }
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
  /* ------------------------------------------------------------------ */
  /* Índice de la página: marca la sección donde vas                      */
  /* ------------------------------------------------------------------ */

  (function () {
    var toc = document.querySelector("[data-toc]");
    if (!toc) return;
    var links = Array.prototype.slice.call(toc.querySelectorAll('a[href^="#"]'));
    var secs = links.map(function (a) {
      return document.getElementById(a.hash.slice(1));
    });
    var current = null;
    var update = function () {
      var line = window.innerHeight * 0.35;
      var atEnd = window.innerHeight + window.scrollY >= document.documentElement.scrollHeight - 4;
      var idx = -1;
      secs.forEach(function (sec, i) {
        if (sec && sec.getBoundingClientRect().top <= line) idx = i;
      });
      if (atEnd) idx = secs.length - 1;
      if (idx < 0) idx = 0;
      if (idx === current) return;
      current = idx;
      links.forEach(function (a, i) {
        if (i === idx) a.setAttribute("aria-current", "location");
        else a.removeAttribute("aria-current");
      });
    };
    var queued = false;
    window.addEventListener(
      "scroll",
      function () {
        if (queued) return;
        queued = true;
        requestAnimationFrame(function () {
          queued = false;
          update();
        });
      },
      { passive: true }
    );
    window.addEventListener("resize", update);
    update();
  })();

  /* ------------------------------------------------------------------ */
  /* Desplegables solo en celular (data-fold)                             */
  /* ------------------------------------------------------------------ */

  // En celular se cierran y cada uno se abre al tocarlo; desde tableta van
  // abiertos y el título no se toca. Sin JavaScript quedan abiertos.
  // Abrir y cerrar se anima en altura; si se vuelve a tocar a medio camino,
  // parte desde donde va, sin saltos.
  (function () {
    var folds = Array.prototype.slice.call(document.querySelectorAll("details[data-fold]"));
    if (!folds.length || !window.matchMedia) return;
    var wide = window.matchMedia("(min-width: 48rem)");
    var calm = window.matchMedia("(prefers-reduced-motion: reduce)");
    var EASE = "cubic-bezier(0.32, 0.72, 0, 1)";

    var stop = function (d) {
      if (d._grow) d._grow.cancel();
      if (d._fade) d._fade.cancel();
      d._grow = d._fade = null;
      d.style.overflow = "";
      d.classList.remove("is-closing");
    };

    var apply = function () {
      folds.forEach(function (d) {
        stop(d);
        d.open = wide.matches;
        var sum = d.querySelector("summary");
        if (sum) sum.tabIndex = wide.matches ? -1 : 0;
      });
    };

    var run = function (d, sum, open) {
      var body = sum.nextElementSibling;
      if (calm.matches || !d.animate || !body) {
        stop(d);
        d.open = open;
        return;
      }
      // Punto de partida: lo que se ve ahora mismo, aunque vaya a medio camino
      var from = d.getBoundingClientRect().height;
      var fadeFrom = d.open ? parseFloat(getComputedStyle(body).opacity) : 0;
      stop(d);
      d.open = true;
      var full = d.getBoundingClientRect().height;
      var shut = sum.getBoundingClientRect().height;
      var to = open ? full : shut;
      var ms = Math.round(Math.min(480, Math.max(300, Math.abs(to - from) * 2.2)));

      d.style.overflow = "hidden";
      if (!open) d.classList.add("is-closing");
      d._grow = d.animate({ height: [from + "px", to + "px"] }, { duration: ms, easing: EASE });
      d._fade = body.animate(
        {
          opacity: [fadeFrom, open ? 1 : 0],
          transform: [open && fadeFrom === 0 ? "translateY(-0.35rem)" : "none", open ? "none" : "translateY(-0.2rem)"]
        },
        { duration: open ? ms : ms * 0.6, easing: EASE, fill: "forwards" }
      );
      var grow = d._grow;
      grow.onfinish = function () {
        if (d._grow !== grow) return;
        stop(d);
        d.open = open;
      };
    };

    folds.forEach(function (d) {
      var sum = d.querySelector("summary");
      if (!sum) return;
      sum.addEventListener("click", function (e) {
        e.preventDefault();
        if (wide.matches) return;
        // Si va cerrándose, el toque lo vuelve a abrir (y al revés)
        var isOpen = d.open && !d.classList.contains("is-closing");
        run(d, sum, !isOpen);
      });
    });
    if (wide.addEventListener) wide.addEventListener("change", apply);
    else if (wide.addListener) wide.addListener(apply);
    apply();
  })();

  /* ------------------------------------------------------------------ */
  /* Aparición al bajar                                                   */
  /* ------------------------------------------------------------------ */

  // Lo que está más abajo de la primera pantalla aparece al llegar a él: los
  // títulos suben como si salieran de una línea, las filas llegan escalonadas
  // y sus líneas divisorias se dibujan. Lo que ya se ve al cargar no se toca.
  (function () {
    if (!("IntersectionObserver" in window)) return;
    var titles = ".block-head .t-h2, .contact .t-h2, .xp-sec > .t-h2, .case-sec > header .t-h2, .chapter-title, .story-title";
    var items = [
      ".cases > li", ".path > li", ".path-more",
      ".story-name", ".story-body", ".story-meta", ".story-go", ".story-media", ".aside-case",
      ".contact-text", ".contact-mail", ".contact-actions", ".foot-meta",
      ".case-proof", ".case-sec > div", ".case-sec > .t-h3", ".case-end > *",
      ".role-when", ".role-title", ".role-body", ".jobs > li", ".flow", ".role-points", ".quote", ".games",
      ".ia-lead", ".ia-list > li", ".ia-media",
      ".cap tbody tr", ".kit > div", ".xp-sub", ".courses", ".off"
    ].join(",");

    var fold = window.innerHeight;
    var marked = [];
    var mark = function (el, kind) {
      if (el.hasAttribute("data-reveal")) return;
      if (el.getBoundingClientRect().top < fold * 0.92) return;
      el.setAttribute("data-reveal", kind);
      marked.push(el);
    };
    document.querySelectorAll(titles).forEach(function (el) {
      mark(el, "title");
    });
    document.querySelectorAll(items).forEach(function (el) {
      mark(el, "item");
    });
    if (!marked.length) return;
    document.documentElement.classList.add("reveal");

    var io = new IntersectionObserver(
      function (entries) {
        // Las que entran juntas llegan una tras otra, en el orden de la página
        var batch = entries
          .filter(function (e) {
            return e.isIntersecting;
          })
          .map(function (e) {
            return e.target;
          })
          .sort(function (a, b) {
            return a.compareDocumentPosition(b) & Node.DOCUMENT_POSITION_FOLLOWING ? -1 : 1;
          });
        batch.forEach(function (el, i) {
          el.style.setProperty("--d", Math.min(i, 6) * 70 + "ms");
          el.classList.add("is-in");
          io.unobserve(el);
        });
      },
      { rootMargin: "0px 0px -8% 0px" }
    );
    marked.forEach(function (el) {
      io.observe(el);
    });
    // Si se salta con un enlace (por ejemplo, a #contacto), lo que quedó
    // arriba sin pasar por la pantalla aparece igual; y al llegar al final,
    // lo que quedó en el borde inferior
    var pending = false;
    window.addEventListener(
      "scroll",
      function () {
        if (pending) return;
        pending = true;
        setTimeout(function () {
          pending = false;
          // Al final de la página también aparece lo que quedó muy abajo
          var atEnd = window.innerHeight + window.scrollY >= document.documentElement.scrollHeight - 4;
          marked.forEach(function (el) {
            var r = el.getBoundingClientRect();
            if (!el.classList.contains("is-in") && (r.bottom < 0 || (atEnd && r.top < window.innerHeight))) {
              el.classList.add("is-in");
              io.unobserve(el);
            }
          });
        }, 200);
      },
      { passive: true }
    );
  })();
})();
