/* =====================================================================
   BRASA Jogos · jogos-pele.js — o visual da loja de jogos
   O loja.js cuida de conta, compra, passe e rotas; aqui ficam as telas.
   Marca e mascote: jogos-marca.js. Capas leves: jogos-capas.js.
   ===================================================================== */
window.BRASA_PELE = function (K) {
  'use strict';
  var w = window, d = document, S = K.S, E = B.esc, CAPAS = w.BRASA_CAPAS || {}, COR = w.FAISCA_CORES;
  var MINI = B.base + 'assets/img/jogos/mini/', ID = B.base + 'assets/jogos/';
  var est = { filtro: '', palco: 0, giro: null };

  /* ---------- checkout só quando alguém vai pegar um jogo ---------- */
  if (!B.checkout) {
    var ckP = null;
    B.checkout = { open: function (o) {
      ckP = ckP || new Promise(function (ok, no) {
        var s = d.createElement('script'), l = d.getElementById('ckSrc');
        s.src = l ? l.href : B.base + 'assets/js/checkout.js';
        s.onload = ok; s.onerror = function () { ckP = null; no(new Error('A tela de pagamento não abriu. Confira a internet e tente de novo.')); };
        d.head.appendChild(s);
      });
      ckP.then(function () { B.checkout.open(o); }, B.fail);
    } };
  }

  /* ---------- mascote ---------- */
  function cara(nome, o) { o = o || {}; o.cara = nome; return '<svg class="fx ' + (o.cls || '') + '" viewBox="0 0 210 220" aria-hidden="true">' + w.FAISCA(o) + '</svg>'; }
  var HUMOR = [['terror', 'terror'], ['musica', 'musica'], ['cartas', 'cartas'], ['quebra-cabeca', 'blocos'], ['investigacao', 'pensando'], ['tiro', 'mira'], ['realidade-aumentada', 'susto'], ['cooperativo', 'coracao'], ['rpg', 'estrela'], ['tabuleiro', 'estrela'], ['arcade', 'blocos'], ['simulacao', 'fogo'], ['aventura', 'fogo'], ['acao', 'bravo'], ['crime', 'bravo'], ['corrida', 'pisca'], ['multijogador', 'coracao'], ['casual', 'pisca'], ['estrategia', 'pensando']];
  function caraTag(t) { var k = B.slug(t); return (HUMOR.filter(function (h) { return h[0] === k; })[0] || [])[1] || 'normal'; }
  function caraJogo(g) { var ts = (g.tags || []).map(B.slug); return (HUMOR.filter(function (h) { return ts.indexOf(h[0]) > -1; })[0] || [])[1] || 'normal'; }

  /* ---------- catálogo: a versão completa mora na página do jogo ---------- */
  function base(g) {
    if (!/-completo$/.test(g.slug)) return null;
    var s = g.slug.slice(0, -9);
    return K.bySlug(s === 'first' ? 'sina' : s);
  }
  function completo(g) { return (S.games || []).filter(function (x) { return x !== g && base(x) === g && K.live(x); })[0] || null; }
  function vitrine() { return (S.games || []).filter(function (g) { return !base(g); }); }
  function nome(g) { return String(g.title || '').replace(/:\s*versão completa$/i, ''); }
  function recentes(l) { return l.slice().sort(function (a, b) { return (K.live(b) - K.live(a)) || (b.released_at || b.created_at) - (a.released_at || a.created_at); }); }
  // versão completa sem o jogo grátis cadastrado: na vitrine vale o jogo grátis dela
  function gratisJunto(g) { return g.price > 0 && !g.owned && !g.can_play && /-completo$/.test(g.slug) && !!g.demo_url && !base(g); }
  var GENTE = /jogador|cooperativo|^online$/i, SO_GENTE = /jogador|^online$/i, APARELHO = /^para |^controle$|^celular$|^tela dividida$/i;
  function generos(g, n) { return (g.tags || []).filter(function (t) { return !SO_GENTE.test(t) && !APARELHO.test(t); }).slice(0, n || 9); }
  function gente(g) { return (g.tags || []).filter(function (t) { return GENTE.test(t); }); }
  function soCelular(g) { return K.hasTag(g, 'Realidade aumentada'); }
  function onde(g) { return K.paraPC(g) ? (K.paraAndroid(g) ? 'Windows e Android, para baixar' : 'Windows, para baixar') : soCelular(g) ? 'Navegador do celular, com câmera' : 'Navegador do computador e do celular'; }
  function verbo(g) { return K.paraPC(g) ? 'Baixar' : 'Jogar'; }

  /* ---------- imagens leves, com a original de reserva ---------- */
  function capa(g, tipo, tam, pressa) {
    var c = CAPAS[(base(g) || g).slug] || {}, u = tipo === 'p' ? (g.poster || g.banner) : (g.banner || (g.gallery || [])[0]);
    var ok = c[tipo] && (c.id || c[tipo + 'u'] === u), wh = tipo === 'p' ? 'width="600" height="900"' : 'width="920" height="430"';
    var ext = ' alt="" ' + wh + (pressa ? ' fetchpriority="high"' : ' loading="lazy"') + ' decoding="async"';
    if (ok) return '<img src="' + MINI + c[tipo][1] + '" srcset="' + MINI + c[tipo][1] + ' ' + (tipo === 'p' ? '320w' : '480w') + ', ' + MINI + c[tipo][0] + ' ' + (tipo === 'p' ? '600w' : '920w') + '" sizes="' + tam + '"' + ext + '>';
    if (u) return '<img src="' + E(B.safeUrl(u)) + '"' + ext + '>';
    return '<span class="jg-semcapa">' + cara(caraJogo(g)) + '<b>' + E(nome(g)) + '</b></span>';
  }
  function mini(g, u) { var c = CAPAS[(base(g) || g).slug] || {}; return c.g && c.g[u] ? MINI + c.g[u] : B.safeUrl(u); }

  /* ---------- peças ---------- */
  function botaoJogar(g, cls) {
    var at = g.owned || g.can_play ? 'data-play' : g.demo_url ? 'data-demo' : '';
    if (!K.live(g)) return '<button type="button" class="jg-btn ' + (cls || '') + '" data-wish="' + E(g.slug) + '">' + K.wishLabel(g) + '</button>';
    if (g.price > 0 && !g.owned && !g.can_play && !gratisJunto(g)) return '<button type="button" class="jg-btn ' + (cls || '') + '" data-buy="' + E(g.slug) + '">Comprar por ' + B.fmt.money(g.price) + '</button>';
    if (!at) return '<button type="button" class="jg-btn ' + (cls || '') + '" data-buy="' + E(g.slug) + '">Pegar grátis</button>';
    return '<button type="button" class="jg-btn ' + (cls || '') + '" ' + at + '="' + E(g.slug) + '" aria-label="' + verbo(g) + ' ' + E(nome(g)) + '">' + B.icon(K.paraPC(g) ? 'download' : 'play') + verbo(g) + '</button>';
  }
  function cartao(g, i) {
    var linha = generos(g, 2).join(' e ');
    return '<a class="jg-card" href="#/jogo/' + E(g.slug) + '"><span class="jg-card__cap">' + capa(g, 'p', '(max-width:640px) 45vw, 230px', i < 4) +
      (K.paraPC(g) ? '<span class="jg-selo">Para baixar</span>' : '') + (!K.live(g) ? '<span class="jg-selo">Em breve</span>' : g.price > 0 && !g.owned && !gratisJunto(g) ? '<span class="jg-selo">' + B.fmt.money(g.price) + '</span>' : '') +
      '<span class="jg-card__cara">' + cara(caraJogo(g), { faiscas: false, contorno: COR.osso, larg: 20 }) + '</span></span>' +
      '<span class="jg-card__nome">' + E(nome(g)) + '</span><span class="jg-card__linha">' + E(linha) + '</span></a>';
  }
  function telhas(max) {
    var cont = {}, rot = {};
    vitrine().forEach(function (g) { generos(g).forEach(function (t) { var k = B.slug(t); cont[k] = (cont[k] || 0) + 1; rot[k] = t; }); });
    return HUMOR.filter(function (h) { return cont[h[0]]; }).sort(function (a, b) { return cont[b[0]] - cont[a[0]]; }).slice(0, max).map(function (h) {
      return '<a class="jg-cara" href="#/genero/' + h[0] + '">' + cara(h[1], { faiscas: false }) + '<b>' + E(rot[h[0]]) + '</b><span>' + B.fmt.plural(cont[h[0]], 'jogo', 'jogos') + '</span></a>';
    }).join('');
  }

  /* ---------- moldura ---------- */
  function shell() {
    var busca = '<form class="jg-busca" id="sxSearch" role="search"><input type="search" name="q" placeholder="Buscar jogo" aria-label="Buscar jogos" autocomplete="off"><button type="submit" aria-label="Buscar">' + B.icon('search') + '</button></form>';
    return '<a class="jg-pular" href="#sxMain" data-pular>Pular para o conteúdo</a>' +
      '<header class="jg-top"><div class="jg-wrap jg-top__in">' +
      '<a class="jg-logo" href="#/" aria-label="BRASA Jogos, início"><img src="' + ID + 'logo.svg" width="484" height="262" alt=""></a>' +
      '<nav class="jg-nav" aria-label="Principal"><a href="#/" data-nav="store">Jogos</a>' +
      '<div class="sx-drop jg-nav__gen"><button type="button" id="sxGenBtn" aria-haspopup="true" aria-expanded="false">Gêneros ' + B.icon('down') + '</button><div class="sx-drop__menu jg-mega" id="sxGenMenu" hidden></div></div>' +
      '<a href="#/biblioteca" data-nav="library">Biblioteca</a><a href="' + K.BLOG + '">Blog</a></nav>' +
      '<span class="grow"></span>' + busca + '<div class="jg-eu" id="sxMe"></div></div></header>' +
      '<main id="sxMain" class="jg-main" tabindex="-1"></main>' + footer() +
      '<nav class="jg-baixo" aria-label="Atalhos"><a href="#/" data-nav="store">' + K.GAMEPAD + 'Jogos</a><a href="#/buscar" data-nav="search">' + B.icon('search') + 'Buscar</a><a href="#/biblioteca" data-nav="library">' + B.icon('grid') + 'Biblioteca</a><a href="' + K.BLOG + '">' + B.icon('info') + 'Blog</a></nav>';
  }
  function footer() {
    return '<footer class="sx-foot jg-pe"><div class="jg-wrap jg-pe__in"><img class="jg-pe__logo" src="' + ID + 'logo-adesivo.svg" width="484" height="262" alt="BRASA Jogos" loading="lazy">' +
      '<div class="jg-pe__txt"><p>Jogos feitos no Brasil para jogar no computador e no celular.</p><nav class="jg-pe__links" aria-label="Rodapé"><a href="' + K.BLOG + '">Blog</a><a href="/sobre">Sobre</a><a href="/contato">Contato</a>' +
      '<a href="' + E(B.safeUrl(B.brand.terms_url || '/termos')) + '">Termos de uso</a><a href="' + E(B.safeUrl(B.brand.privacy_url || '/privacidade')) + '">Privacidade</a>' +
      (B.brand.support_email ? '<a href="mailto:' + E(B.brand.support_email) + '">' + E(B.brand.support_email) + '</a>' : '') + '</nav><p class="jg-pe__c">© ' + new Date().getFullYear() + ' BRASA Jogos</p></div></div></footer>';
  }
  function genMenu() { return '<div class="jg-mega__in">' + telhas(12) + '</div>'; }
  function loading() { K.main().innerHTML = '<div class="jg-vazio" role="status">' + cara('dormindo', { cls: 'fx--pulo' }) + '<p>Acendendo...</p></div>'; }
  function vazio(rosto, h, p, acao) { return '<div class="jg-vazio">' + cara(rosto) + '<h1>' + h + '</h1><p>' + p + '</p>' + (acao || '') + '</div>'; }

  // link da loja abre a tela nova no começo; só o Voltar do navegador devolve a posição antiga
  d.addEventListener('click', function (e) {
    if (e.defaultPrevented || e.button || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
    var a = e.target.closest && e.target.closest('a[href^="#"]'); if (!a) return;
    e.preventDefault();
    if (a.hasAttribute('data-pular')) { K.main().focus(); return; }
    B.router.go(a.getAttribute('href').slice(1));
  });

  /* ---------- início ---------- */
  function home(refaz) {
    var main = K.main(), l = vitrine();
    if (!l.length) { main.innerHTML = vazio('dormindo', 'A loja abre em breve', 'Os primeiros jogos estão sendo preparados.'); return; }
    var vivos = l.filter(K.live), palco = recentes(vivos).slice(0, 8), mine = K.owned();
    if (!refaz) { est.palco = 0; est.filtro = ''; }
    var tags = {}; l.forEach(function (g) { generos(g).forEach(function (t) { tags[t] = (tags[t] || 0) + 1; }); });
    var chips = Object.keys(tags).filter(function (t) { return tags[t] > 1; }).sort(function (a, b) { return tags[b] - tags[a] || a.localeCompare(b); });
    var pagos = (S.games || []).filter(function (g) { return K.live(g) && g.price > 0 && !g.owned && /-completo$/.test(g.slug); });
    var menor = pagos.reduce(function (m, g) { return Math.min(m, g.price); }, Infinity);
    main.innerHTML =
      '<section class="jg-hero"><div class="jg-wrap jg-hero__in"><div class="jg-hero__txt"><h1>Jogos grátis que abrem na hora</h1>' +
      '<p>São ' + l.length + ' jogos feitos no Brasil. Quase todos rodam no navegador, no computador e no celular, sem instalar nada.</p>' +
      '<button type="button" class="jg-btn jg-btn--grande" id="jgSorte">' + B.icon('refresh') + 'Sortear um jogo</button></div>' +
      '<div class="jg-palco" id="jgPalco"><div class="jg-palco__fx" id="jgFx">' + cara('normal', { cls: 'fx--vivo' }) + '</div><div class="jg-palco__tela"></div></div></div></section>' +
      (mine.length ? '<section class="jg-sec jg-sec--osso"><div class="jg-wrap"><div class="jg-tit"><h2>Continue jogando</h2><a href="#/biblioteca">Ver a biblioteca</a></div><div class="jg-cont">' + mine.slice(0, 4).map(function (g) {
        return '<div class="jg-cont__i"><a href="#/biblioteca/' + E(g.slug) + '">' + capa(g, 'b', '(max-width:640px) 90vw, 300px') + '<b>' + E(nome(g)) + '</b></a>' + botaoJogar(g, 'jg-btn--fogo') + '</div>'; }).join('') + '</div></div></section>' : '') +
      '<section class="jg-sec jg-sec--carvao" id="jgTodos"><div class="jg-wrap"><div class="jg-tit"><h2>Todos os jogos</h2><p id="jgConta" aria-live="polite"></p></div>' +
      '<div class="jg-chips" role="group" aria-label="Filtrar por gênero"><button type="button" data-f="">Todos</button>' + chips.map(function (t) { return '<button type="button" data-f="' + E(B.slug(t)) + '">' + E(t) + '</button>'; }).join('') + '</div>' +
      '<div class="jg-grade" id="jgGrade"></div></div></section>' +
      '<section class="jg-sec jg-sec--fogo"><div class="jg-wrap"><div class="jg-tit"><h2>Com que cara você está?</h2></div><div class="jg-caras">' + telhas(12) + '</div></div></section>' +
      (pagos.length ? '<section class="jg-sec jg-sec--osso"><div class="jg-wrap jg-comp"><div class="jg-comp__txt"><h2>Gostou? Leve a versão completa</h2><p>O jogo sem anúncios e com extras que só ela tem. Você paga ' + B.fmt.money(menor) + ' uma vez e ela fica na sua conta.</p></div><div class="jg-comp__l">' + pagos.map(function (g) {
        return '<a href="#/jogo/' + E(g.slug) + '">' + capa(g, 'p', '120px') + '<b>' + E(nome(g)) + '</b></a>'; }).join('') + '</div></div></section>' : '');

    function filtra() {
      var x = recentes(l).filter(function (g) { return !est.filtro || (g.tags || []).some(function (t) { return B.slug(t) === est.filtro; }); });
      B.$('#jgGrade').innerHTML = x.map(cartao).join('');
      B.$('#jgConta').textContent = B.fmt.plural(x.length, 'jogo', 'jogos');
      B.$$('[data-f]', main).forEach(function (b) { b.setAttribute('aria-pressed', b.dataset.f === est.filtro ? 'true' : 'false'); });
    }
    B.$('.jg-chips', main).addEventListener('click', function (e) { var b = e.target.closest('[data-f]'); if (b) { est.filtro = b.dataset.f; filtra(); } });
    filtra();
    montaPalco(palco, vivos);
  }
  function montaPalco(lista, todos) {
    var el = B.$('#jgPalco'), tela = B.$('.jg-palco__tela', el), bt = B.$('#jgSorte'), fx = B.$('#jgFx'), sorteado = null;
    var calmo = w.matchMedia && w.matchMedia('(prefers-reduced-motion: reduce)').matches;
    clearTimeout(est.giro);
    function rosto(c, cls) { fx.innerHTML = cara(c, { cls: cls || 'fx--vivo' }); }
    function pinta(g, girando) {
      tela.innerHTML = '<a class="jg-palco__cap" href="#/jogo/' + E(g.slug) + '" aria-label="Ver ' + E(nome(g)) + '">' + capa(g, 'b', '(max-width:900px) 94vw, 720px', true) + '</a>' +
        '<div class="jg-palco__pe' + (girando ? ' is-girando' : '') + '"><div class="jg-palco__nome"><h2>' + E(nome(g)) + '</h2><p>' + E(generos(g, 3).join(', ')) + '</p></div>' +
        '<div class="jg-palco__acao">' + botaoJogar(g, 'jg-btn--gema') + '<button type="button" class="jg-seta" data-p="-1" aria-label="Jogo anterior">' + B.icon('left') + '</button><button type="button" class="jg-seta" data-p="1" aria-label="Próximo jogo">' + B.icon('right') + '</button></div></div>';
    }
    pinta(lista[est.palco % lista.length]);
    el.addEventListener('click', function (e) {
      var b = e.target.closest('[data-p]'); if (!b || bt.disabled) return;
      var p = b.dataset.p; est.palco = (est.palco + Number(p) + lista.length) % lista.length; pinta(lista[est.palco]); rosto(caraJogo(lista[est.palco]));
      B.$('[data-p="' + p + '"]', el).focus({ preventScroll: true });
    });
    bt.addEventListener('click', function () {
      if (bt.disabled) return;
      var pool = todos.filter(function (g) { return g !== sorteado; }), alvo = pool[Math.floor(Math.random() * pool.length)] || todos[0], n = calmo ? 1 : 11, i = 0;
      sorteado = alvo; bt.disabled = true; rosto('susto', 'fx--treme');
      if (w.innerWidth < 900) el.scrollIntoView({ behavior: calmo ? 'auto' : 'smooth', block: 'center' });
      (function passo() {
        if (!d.body.contains(el)) return;
        i++;
        if (i >= n) { pinta(alvo); rosto(caraJogo(alvo), 'fx--pulo1'); bt.disabled = false; bt.innerHTML = B.icon('refresh') + 'Sortear outro'; tela.classList.remove('is-caiu'); void tela.offsetWidth; tela.classList.add('is-caiu'); return; }
        pinta(pool[(i * 5) % pool.length], true); est.giro = setTimeout(passo, 60 + i * i * 2.2);
      })();
    });
  }
  // os olhos acompanham o ponteiro
  if (w.matchMedia && w.matchMedia('(hover: hover) and (prefers-reduced-motion: no-preference)').matches) {
    var fila = false;
    d.addEventListener('pointermove', function (e) {
      if (fila) return; fila = true;
      requestAnimationFrame(function () {
        fila = false; var o = d.querySelector('#jgFx .fx-olhos'); if (!o) return;
        var r = o.getBoundingClientRect(), x = e.clientX - r.left - r.width / 2, y = e.clientY - r.top - r.height / 2, m = Math.hypot(x, y) || 1, f = Math.min(1, m / 260) * 9;
        o.style.transform = 'translate(' + (x / m * f).toFixed(1) + 'px,' + (y / m * f * .7).toFixed(1) + 'px)';
      });
    }, { passive: true });
  }

  /* ---------- página do jogo ---------- */
  function game(params) {
    var main = K.main(), g = K.bySlug(params.slug);
    if (!g) { main.innerHTML = vazio('terror', 'Jogo não encontrado', 'Ele pode ter saído da loja ou o endereço está errado.', '<a class="jg-btn jg-btn--gema" href="#/">Ver todos os jogos</a>'); return; }
    d.title = g.title + ' · BRASA Jogos';
    var b = base(g), c = b ? null : completo(g), itens = K.media(g), free = !(g.price > 0), n = nome(g), ts = generos(g).map(B.slug);
    var irmaos = vitrine().filter(function (x) { return x !== g && x !== b && K.live(x); }).map(function (x) { return [x, generos(x).filter(function (t) { return ts.indexOf(B.slug(t)) > -1; }).length]; }).sort(function (x, y) { return y[1] - x[1]; }).slice(0, 5).map(function (x) { return x[0]; });
    var nota = !K.live(g) ? 'Ainda não saiu. Entre na lista e avisamos no lançamento.' : g.owned ? 'Já está na sua biblioteca.' : gratisJunto(g) ? 'A versão grátis abre direto, sem cadastro.' : !free ? 'Pagamento único. Fica na sua conta para sempre.' :
      K.paraPC(g) ? 'Grátis. O botão abre a página do download, sem cadastro.' : 'Grátis. Abre direto, sem cadastro.';
    var fatos = [['Onde roda', onde(g)], ['Quem joga', gente(g).join(', ')], ['Idioma', (g.languages || []).join(', ')], ['Lançado em', K.live(g) ? K.dateLabel(g.released_at || g.created_at) : ''], ['Feito por', g.developer]].filter(function (f) { return f[1]; });
    main.innerHTML =
      '<section class="jg-jogo"><div class="jg-wrap"><nav class="jg-trilha" aria-label="Caminho"><a href="#/">Jogos</a>' + (b ? '<a href="#/jogo/' + E(b.slug) + '">' + E(nome(b)) + '</a>' : generos(g, 1).map(function (t) { return '<a href="#/genero/' + E(B.slug(t)) + '">' + E(t) + '</a>'; }).join('')) + '</nav>' +
      '<h1>' + E(n) + (n !== g.title && !gratisJunto(g) ? '<small>Versão completa</small>' : '') + '</h1>' +
      '<div class="jg-jogo__in"><div class="jg-midia"><div class="jg-midia__palco" id="jgStage">' + (itens.length ? K.stage(itens[0], g) : capa(g, 'b', '(max-width:900px) 94vw, 820px', true)) + '</div>' +
      (itens.length > 1 ? '<div class="jg-midia__fila" id="jgFila">' + itens.map(function (it, i) { var vid = it.type === 'video'; return '<button type="button" data-m="' + i + '" aria-pressed="' + (i ? 'false' : 'true') + '" aria-label="' + (vid ? 'Trailer' : 'Imagem ' + (itens[0].type === 'video' ? i : i + 1)) + '">' + (vid ? '<span>' + B.icon('play') + '</span>' : '') + '<img src="' + E(mini(g, vid ? (g.gallery || [])[0] || g.banner : it.url)) + '" alt="" width="260" height="146" loading="lazy" decoding="async"></button>'; }).join('') + '</div>' : '') + '</div>' +
      '<aside class="jg-ficha"><div class="jg-ficha__cara">' + cara(caraJogo(g), { cls: 'fx--vivo' }) + '</div><p class="jg-ficha__desc">' + E(g.short_desc || '') + '</p>' +
      botaoJogar(g, 'jg-btn--grande jg-btn--cheio') + '<p class="jg-ficha__nota">' + nota + '</p>' +
      (free && K.live(g) && !g.owned && g.demo_url ? '<button type="button" class="jg-btn jg-btn--linha jg-btn--cheio" data-buy="' + E(g.slug) + '">Guardar na biblioteca</button>' : '') +
      (gratisJunto(g) ? '<button type="button" class="jg-btn jg-btn--linha jg-btn--cheio" data-buy="' + E(g.slug) + '">Versão completa por ' + B.fmt.money(g.price) + '</button>' : !free && g.demo_url && !g.owned ? '<button type="button" class="jg-btn jg-btn--linha jg-btn--cheio" data-demo="' + E(g.slug) + '">Jogar a versão grátis</button>' : '') +
      '<dl>' + fatos.map(function (f) { return '<div><dt>' + f[0] + '</dt><dd>' + E(f[1]) + '</dd></div>'; }).join('') + '</dl></aside></div></div></section>' +
      '<section class="jg-sec jg-sec--osso"><div class="jg-wrap jg-sobre' + (c ? '' : ' jg-sobre--so') + '"><div><h2>Sobre o jogo</h2><div class="jg-sobre__txt">' + B.nl2br(g.description || g.short_desc || '') + '</div>' +
      '<div class="jg-chips jg-chips--claro">' + generos(g).map(function (t) { return '<a href="#/genero/' + E(B.slug(t)) + '">' + E(t) + '</a>'; }).join('') + '</div></div>' +
      (c ? '<aside class="jg-oferta">' + cara('estrela', { corpo: COR.gema, boca: COR.fogo, faiscas: false }) + '<h2>Versão completa</h2><p>' + E(c.short_desc || '') + '</p>' + (c.owned ? botaoJogar(c) : '<button type="button" class="jg-btn" data-buy="' + E(c.slug) + '">Comprar por ' + B.fmt.money(c.price) + '</button><a href="#/jogo/' + E(c.slug) + '">O que vem nela</a>') + '</aside>' : '') + '</div></section>' +
      '<section class="jg-sec jg-sec--carvao"><div class="jg-wrap"><div class="jg-tit"><h2>Jogue também</h2><a href="#/">Ver todos</a></div><div class="jg-grade jg-grade--fila">' + irmaos.map(function (x) { return cartao(x, 9); }).join('') + '</div></div></section>';
    var fila = B.$('#jgFila');
    if (fila) fila.addEventListener('click', function (e) {
      var t = e.target.closest('[data-m]'); if (!t) return;
      B.$$('[data-m]', fila).forEach(function (x) { x.setAttribute('aria-pressed', x === t ? 'true' : 'false'); });
      B.$('#jgStage').innerHTML = K.stage(itens[Number(t.dataset.m)], g);
    });
    if (B.boot0 && B.boot0.pixel_id) B.pixel.track('ViewContent', { content_ids: [g.id], content_type: 'product', value: g.price, currency: 'BRL' });
  }

  /* ---------- gênero, em breve e busca ---------- */
  function lista(titulo, l, sub, rosto) {
    l = l.filter(function (g) { return !base(g); });
    K.main().innerHTML = '<section class="jg-faixa"><div class="jg-wrap jg-faixa__in"><div><h1>' + E(titulo) + '</h1><p>' + (sub || B.fmt.plural(l.length, 'jogo', 'jogos')) + '</p></div>' + cara(rosto || caraTag(titulo), { cls: 'fx--vivo' }) + '</div></section>' +
      '<section class="jg-sec jg-sec--carvao"><div class="jg-wrap">' + (l.length ? '<div class="jg-grade">' + recentes(l).map(cartao).join('') + '</div>' : '<div class="jg-nada"><p>Nada por aqui ainda.</p><a class="jg-btn jg-btn--gema" href="#/">Ver todos os jogos</a></div>') + '</div></section>';
  }
  function busca(q) {
    var main = K.main(), antes = B.$('.jg-buscona input', main), foco = antes && d.activeElement === antes;
    if (antes) q = antes.value; // redesenho com o catálogo novo: guarda o que a pessoa digitou
    B.$$('[data-nav]').forEach(function (a) { a.classList.toggle('is-active', a.dataset.nav === 'search'); });
    main.innerHTML = '<section class="jg-faixa"><div class="jg-wrap"><h1>Buscar jogos</h1><form class="jg-buscona" role="search"><input type="search" value="' + E(q) + '" placeholder="Nome, gênero ou jeito de jogar" aria-label="Buscar jogos" autocomplete="off">' + B.icon('search') + '</form></div></section><section class="jg-sec jg-sec--carvao"><div class="jg-wrap" id="jgRes" aria-live="polite"></div></section>';
    var inp = B.$('.jg-buscona input', main);
    function acha() {
      var k = B.slug(inp.value), l = vitrine().filter(function (g) { return !k || B.slug([g.title, g.subtitle, g.short_desc, (g.tags || []).join(' ')].join(' ')).indexOf(k) > -1; });
      B.$('#jgRes').innerHTML = l.length ? '<div class="jg-grade">' + recentes(l).map(cartao).join('') + '</div>' : '<div class="jg-nada">' + cara('pensando', { casca: COR.osso, boca: COR.carvao }) + '<p>Nenhum jogo com "' + E(inp.value) + '". Tente um gênero, como terror ou cartas.</p></div>';
    }
    inp.addEventListener('input', function () { acha(); try { history.replaceState(null, '', '#/buscar' + (inp.value ? '?q=' + encodeURIComponent(inp.value) : '')); } catch (x) {} });
    B.$('.jg-buscona', main).addEventListener('submit', function (e) { e.preventDefault(); inp.blur(); });
    acha();
    if (!q || foco) { inp.focus({ preventScroll: true }); inp.setSelectionRange(q.length, q.length); }
  }

  function fail(e) {
    K.main().innerHTML = '<div role="alert">' + vazio('susto', 'Não deu para carregar', E((e && e.message) || 'Tente de novo em instantes.'), '<button type="button" class="jg-btn" data-retry>' + B.icon('refresh') + 'Tentar de novo</button>') + '</div>';
  }

  /* ---------- biblioteca ---------- */
  function library(params) {
    var main = K.main();
    if (!S.user) { main.innerHTML = vazio('pisca', 'Sua biblioteca', 'Entre na sua conta para ver os jogos que você guardou.', '<button type="button" class="jg-btn jg-btn--gema" data-login>Entrar</button>'); return; }
    var mine = K.owned().sort(function (a, b) { return a.title.localeCompare(b.title); });
    if (!mine.length) { main.innerHTML = vazio('dormindo', 'Nada por aqui ainda', 'Os jogos que você guardar na loja aparecem aqui.', '<a class="jg-btn jg-btn--gema" href="#/">Escolher um jogo</a>'); return; }
    var cur = mine.filter(function (g) { return g.slug === (params && params.slug); })[0] || mine[0];
    main.innerHTML = '<section class="jg-faixa jg-bib"><div class="jg-wrap jg-bib__in"><div class="jg-bib__cap">' + capa(cur, 'b', '(max-width:900px) 94vw, 640px', true) + '</div><div class="jg-bib__txt"><h1>' + E(nome(cur)) + '</h1><p>' + E(cur.short_desc || '') + '</p><p>' + E(onde(cur)) + '</p>' +
      '<button type="button" class="jg-btn jg-btn--grande" data-play="' + E(cur.slug) + '">' + B.icon(K.paraPC(cur) ? 'download' : 'play') + verbo(cur) + '</button><a href="#/jogo/' + E(cur.slug) + '">Página na loja</a></div></div></section>' +
      '<section class="jg-sec jg-sec--carvao"><div class="jg-wrap"><div class="jg-tit"><h2>Sua biblioteca</h2><p>' + B.fmt.plural(mine.length, 'jogo', 'jogos') + '</p></div><div class="jg-grade">' + mine.map(function (g) {
        return '<a class="jg-card' + (g === cur ? ' is-on' : '') + '" href="#/biblioteca/' + E(g.slug) + '"' + (g === cur ? ' aria-current="true"' : '') + '><span class="jg-card__cap">' + capa(g, 'p', '(max-width:640px) 45vw, 230px') + '</span><span class="jg-card__nome">' + E(nome(g)) + '</span><span class="jg-card__linha">' + (nome(g) !== g.title ? 'Versão completa' : E(generos(g, 2).join(' e '))) + '</span></a>'; }).join('') + '</div></div></section>';
  }
  return { fail: fail, shell: shell, footer: footer, genMenu: genMenu, loading: loading, home: home, game: game, lista: lista, busca: busca, library: library };
};
