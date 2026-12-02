/* Portafolio · Jaime Luckmann
   - Barra: borde al bajar, sección activa y menú en el celular.
   - Aparición suave de las secciones.
   - Galerías: el desplazamiento nativo manda (dedo, trackpad, teclado). Con el
     mouse se puede arrastrar: sigue 1:1, al soltar proyecta la inercia, elige la
     pantalla más cercana a ese punto y llega con un resorte que hereda la
     velocidad. Se puede volver a tomar en pleno movimiento. */

(function () {
  "use strict";

  var reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)");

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
  window.matchMedia("(min-width: 40.0625rem)").addEventListener("change", function (e) {
    if (e.matches) setMenu(false);
  });

  // Sección activa en la barra
  var navLinks = Array.prototype.slice.call(nav.querySelectorAll("[data-section]"));
  if ("IntersectionObserver" in window && navLinks.length) {
    var visible = {};
    var sectionObserver = new IntersectionObserver(
      function (entries) {
        entries.forEach(function (entry) {
          visible[entry.target.id] = entry.isIntersecting;
        });
        var current = null;
        navLinks.forEach(function (a) {
          if (visible[a.dataset.section]) current = a.dataset.section;
        });
        navLinks.forEach(function (a) {
          if (a.dataset.section === current) a.setAttribute("aria-current", "true");
          else a.removeAttribute("aria-current");
        });
      },
      { rootMargin: "-45% 0px -50% 0px" }
    );
    navLinks.forEach(function (a) {
      var section = document.getElementById(a.dataset.section);
      if (section) sectionObserver.observe(section);
    });
  }

  /* ------------------------------------------------------------------ */
  /* Aparición al bajar                                                  */
  /* ------------------------------------------------------------------ */

  var reveals = document.querySelectorAll(".reveal");
  if ("IntersectionObserver" in window) {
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
    this.raf = requestAnimationFrame(this.step.bind(this));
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
    this.raf = requestAnimationFrame(this.step.bind(this));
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
    window.addEventListener("load", function () {
      self.updateControls();
    });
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
    this.prevBtn.disabled = x <= 2;
    this.nextBtn.disabled = x >= max - 2;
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
})();
