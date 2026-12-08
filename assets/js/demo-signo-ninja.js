/* Demo de Signo Ninja para el portafolio (juegos/demo-signo-ninja.html).

   Esa página es una copia del juego (Juegos de matemática/signo-ninja.html)
   con este archivo al final: corre el motor de verdad, con sus animaciones y
   sus sonidos, pero entra directo a una ronda corta de cinco ejercicios de
   etapas distintas, y no guarda nada en el aparato de quien la prueba.

   Para ponerla al día cuando cambie el juego: copia de nuevo signo-ninja.html
   a juegos/demo-signo-ninja.html y agrega, justo antes de </body>:
     <script src="../assets/js/demo-signo-ninja.js"></script>
*/
(function () {
  "use strict";

  // Nada queda guardado
  guardar = function () {};

  // Ni portada, ni pantalla completa, ni «Inicio» al final
  var full = document.getElementById("b-full");
  full.hidden = true;
  full.onclick = null;
  document.body.classList.remove("con-full");
  document.getElementById("b-fin-inicio").hidden = true;

  // La ✕ de salir pasa a ser el botón del sonido
  var son = document.getElementById("b-salir");
  function pintarSon() {
    son.textContent = SONIDO ? "🔊" : "🔇";
    son.setAttribute("aria-label", SONIDO ? "Silenciar" : "Activar el sonido");
  }
  son.onclick = function () {
    SONIDO = !SONIDO;
    pintarSon();
    if (SONIDO) sfx.bienChico();
  };
  pintarSon();

  // Una ronda: suma, juntar opuestos (arrastrar), resta con ayuda,
  // multiplicación y una cadena paso a paso. Cambia cada vez.
  function ronda() {
    var suma = generar(1, false).filter(function (e) { return e.caso !== "pp" && e.caso !== "nn"; })[0];
    return [suma, generar(13, false)[0], generar(3, false)[0], generar(14, false)[0], generar(8, false)[0]];
  }

  // fin() llama a empezarJugar con «OTRA VEZ»: vuelve a la demo
  empezarJugar = function (n, callado) {
    S = { modo: "jugar", et: 1, ronda: RONDAS - 1, racha: 0, bien: 0, reg: { f: Date.now(), et: 1, rondas: [] } };
    S.items = ronda();
    S.cola = S.items.map(function (e, i) { return { i: i, rep: false }; });
    S.pos = 0;
    S.regRonda = { items: S.items, res: [] };
    S.reg.rondas.push(S.regRonda);
    if (!callado) sfx.hyoshigi();
    empezarEjercicio();
  };

  // Dentro del celular del portafolio la página no se desplaza: la rueda y el
  // dedo mueven la página de afuera
  var css = document.createElement("style");
  css.textContent =
    "html, body { overflow: hidden; }" +
    ".demo-consigna{position:absolute;left:0;right:0;top:calc(100% + 18px);margin:0;padding:0 12px;text-align:center;" +
    "font-size:16px;font-weight:600;line-height:1.35;color:rgba(255,255,255,.82);pointer-events:none;" +
    "opacity:0;transform:translateY(-6px);transition:opacity .35s ease,transform .5s cubic-bezier(.32,.72,0,1)}" +
    ".demo-consigna.on{opacity:1;transform:none}";
  document.head.appendChild(css);

  // En el juego el profe elige la etapa y antes se ve una ficha que la explica.
  // La demo mezcla etapas, así que el paso de juntar opuestos (sin cuadrito y
  // con el teclado apagado) dice qué hacer, y una copia muestra el gesto una vez
  var consigna = document.createElement("p");
  consigna.className = "demo-consigna";
  consigna.textContent = "Junta los opuestos: arrastra uno encima del otro";
  document.querySelector("#zona .marco").appendChild(consigna);
  var enMover = function () {
    return !!(S && S.modo === "jugar" && S.E && (S.E.plan.pasos[S.E.paso] || {}).tipo === "mover");
  };
  var mostrado = null;
  var pintarJuego = pintarCajas;
  pintarCajas = function () {
    pintarJuego.apply(this, arguments);
    var mover = enMover();
    consigna.classList.toggle("on", mover);
    if (!mover || mostrado === S.E) return;
    var E = (mostrado = S.E);
    setTimeout(function () {
      if (S.E === E && enMover() && !S.bloqueo && !ARR && !document.querySelector("#hoja .pieza.elegida")) fantasma();
    }, 1400);
  };

  empezarJugar(1, true); // sin sonido: todavía nadie la ha tocado

  // Cuando la demo aparece en pantalla, el ninja se asoma y saluda una vez
  var tocada = false;
  document.addEventListener("pointerdown", function () { tocada = true; }, { capture: true, once: true });
  if (!quieto() && "IntersectionObserver" in window) {
    var io = new IntersectionObserver(function (es) {
      if (!es[0].isIntersecting) return;
      io.disconnect();
      setTimeout(function () {
        if (tocada || !S || !S.E || S.E.paso || S.bloqueo) return;
        var n = njEj();
        n.style.opacity = 1;
        animar(n, 70, 6, function (y) { return "translateY(" + y + "%)"; }, 0.62, 0.38);
        setTimeout(function () { brazo(n, [0, -120, -100, -120, -100, 0], 900); }, 350);
        setTimeout(ninjaBaja, 1500);
      }, 600);
    }, { threshold: 0.6 });
    io.observe(document.getElementById("hoja"));
  }
})();
