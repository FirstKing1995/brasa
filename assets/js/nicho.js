/* Páginas do Agenda Studio por nicho: conta do sinal, vagas de fundadora e entrada das seções. */
(function () {
  'use strict';
  var real = function (v) { return 'R$ ' + v.toFixed(2).replace('.', ','); };
  var sinal = document.getElementById('sinal'), resto = document.getElementById('resto');
  document.addEventListener('change', function (e) {
    if (e.target.name !== 'servico' || !sinal) return;
    var v = Number(e.target.value);
    sinal.textContent = real(v * 0.2);
    resto.textContent = 'de sinal, 20% do valor. Os outros ' + real(v * 0.8) + ' a cliente paga no dia.';
  });
  // número real de vagas, direto do servidor; se não vier, a linha não aparece
  var r = document.getElementById('restam');
  if (r) fetch('https://script.google.com/macros/s/AKfycbwYKNFZ3p5aLAUWiOKdCXCmlkWLGzMvPu9st4gQgpfCldQqgx425UWtisZflOouFajLXg/exec', { method: 'POST', body: JSON.stringify({ action: 'subPlans', slug: 'agenda-studio' }), headers: { 'Content-Type': 'text/plain;charset=utf-8' } })
    .then(function (x) { return x.json(); }).then(function (x) {
      var n = x.ok && x.data.founders_left;
      if (typeof n !== 'number') return;
      r.textContent = n > 0 ? 'Vagas de fundadora agora: ' + n + ' de ' + x.data.founders_total + '.' : 'As vagas de fundadora acabaram. O teste grátis continua aberto.';
      r.hidden = false;
    }).catch(function () {});
  if (!('IntersectionObserver' in window) || matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  var alvos = [].slice.call(document.querySelectorAll('.quadro-h, main section:not(.abre) .b, .pe .b')).filter(function (el) { return el.getBoundingClientRect().top > innerHeight; });
  var ob = new IntersectionObserver(function (l) {
    l.filter(function (x) { return x.isIntersecting; }).forEach(function (x, i) {
      x.target.style.transitionDelay = i * 70 + 'ms';
      x.target.classList.remove('espera');
      ob.unobserve(x.target);
      setTimeout(function () { x.target.style.transitionDelay = ''; }, 900);
    });
  }, { rootMargin: '0px 0px -6% 0px' });
  alvos.forEach(function (el) { el.classList.add('espera'); ob.observe(el); });
})();
