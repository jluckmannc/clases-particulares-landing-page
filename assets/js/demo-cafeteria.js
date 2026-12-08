/* Demo de La Cafetería para el portafolio (juegos/demo-cafeteria.html).

   Esa página es una copia del juego (juegos/la-chocolateria.html) con este
   archivo al final: corre el motor de verdad, pero entra directo a «Prepara
   el pedido» con dos recetas de dos ingredientes, y no guarda nada.

   Para ponerla al día cuando cambie el juego: copia de nuevo
   la-chocolateria.html a juegos/demo-cafeteria.html y agrega, justo antes
   de </body>:
     <script src="../assets/js/demo-cafeteria.js"></script>
*/
(function () {
  "use strict";

  // Nada queda guardado, y el «atrás» de la página no se queda en la demo
  guardar = function () {};
  marcar = function () {};
  quiereLlena = false;

  var css = document.createElement("style");
  // (y dentro del celular del portafolio la página no se desplaza)
  css.textContent = ".btn-atras, .btn-pantalla { display: none !important; } html, body { overflow: hidden; }";
  document.head.appendChild(css);

  // Dos recetas al azar de las de dos ingredientes (chocolate caliente, café con leche…)
  NIVELES_PREP[0].gen = function () {
    return genPrep1().slice(2, 4);
  };

  // Al terminar, solo «Jugar otra vez»
  var terminar = terminarNivel;
  terminarNivel = function (juego, i, r) {
    terminar(juego, i, r);
    ["fin-sig", "fin-mapa"].forEach(function (id) {
      var b = document.getElementById(id);
      if (b) b.remove();
    });
  };

  // Callada hasta que alguien la toque (el primer timbre sonaría solo)
  var sonido = G.sonido;
  G.sonido = false;
  document.addEventListener(
    "pointerdown",
    function () {
      G.sonido = sonido;
    },
    { once: true, capture: true }
  );

  empezarPrep(0);
})();
