/* Demo de Tablas al vuelo para el portafolio (juegos/demo-tablas-al-vuelo.html).

   Esa página es una copia del juego de cartas que va dentro de
   juegos/tablas-al-vuelo.html (el bloque <script type="text/plain"
   id="juego-primero">) con este archivo al final: corre el motor de verdad,
   pero entra directo a la tabla del 4 con las cartas revueltas, y no guarda
   nada en el aparato de quien la prueba.

   Para ponerla al día cuando cambie el juego: copia de nuevo ese bloque a
   juegos/demo-tablas-al-vuelo.html, cambia cada «<\/script» por «</script»
   y agrega, justo antes de </body>:
     <script src="../assets/js/demo-tablas-al-vuelo.js"></script>
*/
(function () {
  "use strict";

  // Nada queda guardado, y no le avisa nada a la página que la contiene
  guardar = function () {};
  aLaMesa = function () {};

  // Sin salir ni cambiar de tabla: dentro del celular del portafolio solo se juega
  var css = document.createElement("style");
  css.textContent = "#btn-salir { visibility: hidden; } html, body { overflow: hidden; }";
  document.head.appendChild(css);

  // Al terminar, solo «Practicar solo estas» y «Otra vez»
  var fin = pintarFin;
  pintarFin = function (res) {
    fin(res);
    ["fin-inicio", "fin-mesa"].forEach(function (id) {
      var b = document.getElementById(id);
      if (b) b.remove();
    });
  };

  // Callada hasta que alguien la toque (el barajado sonaría solo)
  var sonido = J.sonido;
  J.sonido = false;
  document.addEventListener(
    "pointerdown",
    function () {
      J.sonido = sonido;
    },
    { once: true, capture: true }
  );

  // La tabla del 4, revuelta, escribiendo cada resultado
  J.modo = "solo";
  J.tablas = [4];
  J.orden = "azar";
  empezar(armarMazo(J.tablas, J.orden), "normal");
})();
