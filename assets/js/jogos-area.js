/* BRASA Jogos · páginas comuns às áreas (venda, compra, pedido, termos) com a identidade dos jogos.
   No endereço jogos.* entra sozinho; na pré-visualização do ADM, core.js chama BRASA_JOGOS_ID(). */
(function (w, d) {
  var root = d.documentElement, eu = d.currentScript, base = eu ? eu.src.replace(/js\/jogos-area\.js.*$/, '') : 'assets/';
  var V = '?v=c1d7854c'; // gravado por ferramentas/carimbar.js
  var CSS = ['https://fonts.googleapis.com/css2?family=Londrina+Solid:wght@900&family=Rubik:wght@400..700&display=swap', base + 'css/jogos.css' + V, base + 'css/jogos-paginas.css' + V];
  function cabeca() {
    var t = d.querySelector('meta[name="theme-color"]'); if (t) t.content = '#ffc60a';
    [].forEach.call(d.querySelectorAll('link[rel="icon"]'), function (l) { l.remove(); });
    var i = d.createElement('link'); i.rel = 'icon'; i.type = 'image/svg+xml'; i.href = base + 'jogos/icone.svg'; d.head.appendChild(i);
  }
  w.BRASA_JOGOS_ID = function () {
    if (root.classList.contains('jg-area')) return;
    root.classList.add('jg-area'); cabeca();
    CSS.forEach(function (h) {
      if (d.readyState === 'loading' && eu) { d.write('<link rel="stylesheet" href="' + h.replace(/&/g, '&amp;') + '">'); return; }
      var l = d.createElement('link'); l.rel = 'stylesheet'; l.href = h; d.head.appendChild(l);
    });
  };
  if (!/^jogos\./.test(w.location.hostname)) return;
  w.BRASA_JOGOS_ID(); eu = null;
  d.addEventListener('DOMContentLoaded', function () {
    d.title = d.title.replace(/\| BRASA$/, '| BRASA Jogos');
    var m = d.querySelector('.legal-marca'); if (m) { m.href = '/'; m.setAttribute('aria-label', 'BRASA Jogos, início'); }
    var p = d.querySelector('.legal-rodape p'); if (p) p.innerHTML = p.innerHTML.replace(/^BRASA /, 'BRASA Jogos ');
  });
})(window, document);
