/* =====================================================================
   BRASA · loja.js — loja de jogos e biblioteca (jogos.html)
   Layout de loja de jogos para PC: destaque em carrossel, gêneros,
   listas em abas com prévia, página do jogo com galeria e caixa de
   compra, e biblioteca com o botão Jogar.
   A conta é a mesma do app de cursos (sessão "app").
   Comprar usa o checkout do BRASA; Jogar pede um passe (gamePlay) e
   abre o jogo, que confere o passe no BRASA (gameAccess).
   ===================================================================== */
(function (w, d) {
  'use strict';

  B.session.use('app');
  // a mesma loja serve ao BRASA Jogos e ao BRASA Sistemas e Apps; cada uma com os seus textos
  var AREA = B.area === 'apps' ? 'apps' : 'jogos';
  var X = AREA === 'apps' ? {
    tag: 'APPS', name: 'BRASA Sistemas e Apps', title: 'Sistemas e apps', item: 'sistema', items: 'sistemas', all: 'Todos os sistemas', lib: 'MEUS SISTEMAS', libName: 'Meus sistemas',
    foot: 'Sistemas e apps prontos para o seu negócio. Tudo roda no navegador, com a mesma conta BRASA.', soonTxt: 'Os primeiros sistemas estão sendo preparados.',
    how: 'Como funciona', play: 'Abrir', playNow: 'Abrir agora', search: 'Buscar sistemas', lists: 'Categorias', browse: 'Navegue por categoria', noTags: 'As categorias aparecem quando houver sistemas.',
    libLink: 'Meus sistemas', own: 'Na sua conta', kept: 'em Meus sistemas', first: 'Criar senha e entrar'
  } : {
    tag: 'JOGOS', name: 'BRASA Jogos', title: 'Loja de jogos', item: 'jogo', items: 'jogos', all: 'Todos os jogos', lib: 'BIBLIOTECA', libName: 'Minha biblioteca',
    foot: 'Jogos para o navegador do computador e do celular. Os que são só para PC avisam na página.', soonTxt: 'Os primeiros jogos do BRASA estão sendo preparados.',
    how: 'Como você joga', play: 'Jogar', playNow: 'Jogar agora', search: 'Buscar jogos', lists: 'Gêneros', browse: 'Navegue por gênero', noTags: 'Os gêneros aparecem quando houver jogos.',
    libLink: 'Biblioteca', own: 'Na biblioteca', kept: 'na sua biblioteca', first: 'Criar senha e abrir a biblioteca'
  };
  // na loja de sistemas também tem app: a palavra certa vem do produto
  function noun(g) { return B.words(g).noun; }
  // blog da área: no subdomínio da área é /blog/; fora dele, a pasta da área
  var BLOG = /^(jogos|apps)\./.test(location.hostname) ? '/blog/' : B.base + 'blog/' + AREA + '/';
  var S = { games: null, user: null, pending: null };
  var root = null, main = null, slideTimer = null;

  // ícones que a loja usa e o núcleo não tem
  var GAMEPAD = '<svg class="i" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M6 11h4M8 9v4M15 12h.01M18 10h.01"/><path d="M17.32 5H6.68a4 4 0 0 0-3.98 3.59l-.97 8.74A2.2 2.2 0 0 0 3.92 20c.8 0 1.53-.43 1.92-1.12L7.5 16h9l1.66 2.88A2.2 2.2 0 0 0 20.08 20a2.2 2.2 0 0 0 2.19-2.67l-.97-8.74A4 4 0 0 0 17.32 5z"/></svg>';
  if (AREA === 'apps') GAMEPAD = B.icon('grid');
  var MONITOR = '<svg class="i" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="2" y="3" width="20" height="14" rx="2"/><path d="M8 21h8M12 17v4"/></svg>';

  // o BRASA Jogos tem visual próprio (jogos-pele.js); conta, compra e rotas continuam aqui
  var PELE = AREA === 'jogos' && w.BRASA_PELE ? w.BRASA_PELE({ S: S, BLOG: BLOG, GAMEPAD: GAMEPAD, main: function () { return main; }, bySlug: bySlug, live: live, owned: owned, hasTag: hasTag, paraPC: paraPC, paraAndroid: paraAndroid, dateLabel: dateLabel, wishLabel: wishLabel, media: media, stage: stage }) : null;

  /* ---------------- dados ---------------- */
  function load(force) {
    if (S.games && !S.previa && !force) return Promise.resolve(S.games);
    if (S.pending && !force) return S.pending;
    S.pending = B.api('games', { area: AREA }).then(function (r) {
      S.games = r.games || [];
      S.previa = false;
      S.user = r.user || null;
      if (S.user) B.session.setUser(S.user); else if (B.session.token()) B.session.clear();
      S.pending = null;
      paintUser();
      return S.games;
    }, function (e) { S.pending = null; throw e; });
    return S.pending;
  }
  function bySlug(slug) { return (S.games || []).filter(function (g) { return g.slug === slug; })[0] || null; }
  function live(g) { return g.status === 'published'; }
  function owned() { return (S.games || []).filter(function (g) { return g.owned || g.can_play; }); }
  function pics(g) {
    var out = (g.gallery || []).slice();
    if (!out.length && g.banner) out.push(g.banner);
    return out;
  }
  function cover(g) { return g.banner || (g.gallery && g.gallery[0]) || ''; }
  function img(url, alt, cls) {
    return url ? '<img class="' + (cls || '') + '" src="' + B.esc(B.safeUrl(url)) + '" alt="' + B.esc(alt || '') + '" loading="lazy" decoding="async">' : '';
  }
  // capa: imagem do jogo ou a arte gerada do BRASA quando ainda não há imagem
  function capsule(g, kind) {
    var u = kind === 'tall' ? (g.poster || g.banner) : cover(g);
    if (u) return '<div class="sx-cap">' + img(u, g.title) + '</div>';
    return '<div class="sx-cap sx-cap--art">' + B.art(g, { tall: kind === 'tall' }) + '</div>';
  }
  function dateLabel(ts) {
    if (!ts) return '';
    return new Date(Number(ts)).toLocaleDateString('pt-BR', { day: 'numeric', month: 'short', year: 'numeric' }).replace(/ de /g, ' ').replace('.', '');
  }
  // jogo com a etiqueta "Para PC" é baixado e instalado; os outros abrem no navegador
  // realidade aumentada mostra o jogo pela câmera: é coisa de celular
  function soCelular(g) { return AREA !== 'apps' && (g.tags || []).some(function (t) { return B.slug(t) === 'realidade-aumentada'; }); }
  function paraPC(g) { return AREA !== 'apps' && (g.tags || []).some(function (t) { return B.slug(t) === 'para-pc'; }); }
  function paraAndroid(g) { return paraPC(g) && (g.tags || []).some(function (t) { return B.slug(t) === 'para-android'; }); }
  function platTxt(g) { return paraAndroid(g) ? 'Windows e Android (para baixar)' : 'Windows (para baixar)'; }
  function tagList(g, n) { return (g.tags || []).slice(0, n || 99); }
  // quantos jogam: sai das etiquetas do jogo; sem etiqueta, a linha não aparece
  function playersTxt(g) {
    var t = tagList(g).map(B.slug), by = [['cooperativo', 'Para jogar em equipe'], ['multijogador', 'Para jogar com mais gente'], ['dois-jogadores', 'Um ou dois jogadores'], ['um-jogador', 'Um jogador']];
    return (by.filter(function (x) { return t.indexOf(x[0]) > -1; })[0] || [])[1] || '';
  }
  function allTags() {
    var count = {};
    (S.games || []).forEach(function (g) { tagList(g).forEach(function (t) { count[t] = (count[t] || 0) + 1; }); });
    return Object.keys(count).sort(function (a, b) { return count[b] - count[a] || a.localeCompare(b); });
  }
  function hasTag(g, tag) { return tagList(g).some(function (t) { return B.slug(t) === B.slug(tag); }); }

  /* ---------------- preço ---------------- */
  function priceBox(g, opts) {
    opts = opts || {};
    if (!live(g)) return '<div class="sx-price sx-price--soon">Em breve</div>';
    if (g.billing === 'subscription') { var p0 = (g.plans || [])[0]; return '<div class="sx-price"><span class="sx-price__now">' + (p0 ? 'A partir de ' + B.fmt.money(p0.monthly) + '/mês' : 'Assinatura') + '</span></div>'; }
    if (g.owned) return '<div class="sx-price sx-price--own">' + B.icon('check') + X.own + '</div>';
    if (!(g.price > 0)) return '<div class="sx-price"><span class="sx-price__now">Grátis</span></div>';
    var off = g.anchor_price > g.price ? Math.round((1 - g.price / g.anchor_price) * 100) : 0;
    return '<div class="sx-price' + (off ? ' sx-price--off' : '') + '">' +
      (off ? '<span class="sx-price__pct">-' + off + '%</span>' : '') +
      '<span class="sx-price__vals">' + (off ? '<span class="sx-price__was">' + B.fmt.money(g.anchor_price) + '</span>' : '') +
      '<span class="sx-price__now">' + B.fmt.money(g.price) + '</span></span></div>';
  }

  /* ---------------- estrutura ---------------- */
  function footer() {
    if (PELE) return PELE.footer();
    return '<footer class="sx-foot"><div class="sx-wrap sx-foot__in">' +
      '<a class="brand" href="#/">' + B.brandMark() + '</a>' +
      '<p>' + X.foot + '</p>' +
      '<div class="sx-foot__links"><a href="' + BLOG + '">Blog</a><a href="/sobre">Sobre</a><a href="/contato">Contato</a>' +
      (B.brand.support_email ? '<span>' + B.icon('mail') + B.esc(B.brand.support_email) + '</span>' : '') +
      (B.brand.terms_url ? '<a href="' + B.esc(B.safeUrl(B.brand.terms_url)) + '" target="_blank" rel="noopener">Termos de uso</a>' : '') +
      (B.brand.privacy_url ? '<a href="' + B.esc(B.safeUrl(B.brand.privacy_url)) + '" target="_blank" rel="noopener">Privacidade</a>' : '') +
      '</div><p class="sx-foot__copy">© ' + new Date().getFullYear() + ' ' + X.name + '</p></div></footer>';
  }
  function mountShell() {
    root.innerHTML = PELE ? PELE.shell() :
      '<header class="sx-top"><div class="sx-wrap sx-top__in">' +
      '<a class="sx-logo brand" href="#/" aria-label="' + X.name + '">' + B.brandMark() + '<span class="sx-logo__tag">' + X.tag + '</span></a>' +
      '<nav class="sx-top__nav" aria-label="Principal">' +
      '<a href="#/" data-nav="store">LOJA</a><a href="#/biblioteca" data-nav="library">' + X.lib + '</a><a href="' + BLOG + '" class="hide-sm">BLOG</a>' +
      '</nav><span class="grow"></span><div class="sx-top__me" id="sxMe"></div></div></header>' +
      '<div class="sx-sub" id="sxSub"><div class="sx-wrap sx-sub__in">' +
      '<a href="#/" class="sx-sub__link">Sua loja</a>' +
      '<div class="sx-drop"><button type="button" class="sx-sub__link" id="sxGenBtn" aria-haspopup="true" aria-expanded="false">' + X.lists + ' ' + B.icon('down') + '</button><div class="sx-drop__menu" id="sxGenMenu" hidden></div></div>' +
      '<a href="#/em-breve" class="sx-sub__link">Em breve</a>' +
      '<span class="grow"></span>' +
      '<form class="sx-search" id="sxSearch" role="search"><input type="search" name="q" placeholder="buscar" aria-label="' + X.search + '" autocomplete="off"><button type="submit" aria-label="Buscar">' + B.icon('search') + '</button></form>' +
      '</div></div>' +
      '<main id="sxMain" class="sx-main" tabindex="-1"></main>' +
      footer();
    main = B.$('#sxMain');
    paintUser();
    B.$('#sxSearch').addEventListener('submit', function (e) {
      e.preventDefault();
      var q = String(e.target.q.value || '').trim();
      B.router.go('/buscar?q=' + encodeURIComponent(q));
    });
    B.$('#sxGenBtn').addEventListener('click', function (e) { e.stopPropagation(); toggleGen(); });
    d.addEventListener('click', function (e) { if (!e.target.closest('.sx-drop')) closeMenus(); });
    d.addEventListener('keydown', function (e) { if (e.key === 'Escape') closeMenus(); });
    root.addEventListener('click', onClick);
  }
  function toggleGen() {
    var m = B.$('#sxGenMenu'), b = B.$('#sxGenBtn'), open = m.hidden;
    closeMenus();
    if (!open) return;
    var tags = allTags();
    m.innerHTML = PELE ? PELE.genMenu() : tags.length ? tags.map(function (t) { return '<a href="#/genero/' + encodeURIComponent(B.slug(t)) + '">' + B.esc(t) + '</a>'; }).join('') : '<span class="sx-drop__empty">' + X.noTags + '</span>';
    m.hidden = false; b.setAttribute('aria-expanded', 'true');
  }
  function closeMenus() {
    B.$$('.sx-drop__menu', root).forEach(function (m) { m.hidden = true; });
    B.$$('[aria-expanded="true"]', root).forEach(function (b) { b.setAttribute('aria-expanded', 'false'); });
  }
  function paintUser() {
    var el = root && B.$('#sxMe'); if (!el) return;
    var u = S.user || (B.session.token() ? B.session.user() : null);
    if (!u) { el.innerHTML = '<button type="button" class="sx-login" data-login>' + B.icon('user') + 'Entrar</button>'; return; }
    el.innerHTML = '<div class="sx-drop"><button type="button" class="sx-user" data-usermenu aria-haspopup="true" aria-expanded="false">' + B.avatar(u, 30) + '<span class="hide-sm">' + B.esc(String(u.name || '').split(' ')[0]) + '</span>' + B.icon('down') + '</button>' +
      '<div class="sx-drop__menu sx-drop__menu--end" id="sxUserMenu" hidden>' +
      '<a href="#/biblioteca">' + GAMEPAD + X.libName + '</a>' +
      '<button type="button" data-logout>' + B.icon('logout') + 'Sair</button></div></div>';
  }
  function setNav(key) {
    B.$$('[data-nav]', root).forEach(function (a) { a.classList.toggle('is-active', a.dataset.nav === key); });
    var sub = B.$('#sxSub'); if (sub) sub.hidden = key === 'library';
    closeMenus();
    if (slideTimer) { clearInterval(slideTimer); slideTimer = null; }
  }
  function loading() { if (PELE) return PELE.loading(); main.innerHTML = '<div class="sx-loading"><div class="spinner" role="status" aria-label="Carregando"></div></div>'; }
  function fail(e) {
    if (PELE) return PELE.fail(e);
    main.innerHTML = '<div class="sx-wrap sx-empty"><h2>Não deu para carregar a loja</h2><p>' + B.esc((e && e.message) || 'Tente de novo em instantes.') + '</p><button type="button" class="sx-btn sx-btn--blue" data-retry>' + B.icon('refresh') + 'Tentar de novo</button></div>';
  }
  function page(key, fn) {
    return function (params, q) {
      setNav(key);
      main.onclick = null;
      function mostra(refaz) {
        var y = w.scrollY;
        d.title = X.title + ' · ' + X.name; fn(params, q, refaz);
        if (refaz) w.scrollTo(0, y); // o catálogo novo chegou: atualiza sem tirar a pessoa do lugar
      }
      // catálogo gravado na página: a loja abre preenchida e só redesenha se o servidor trouxer algo diferente
      var pode = key !== 'library' && !B.demo && !/^#\/comecar/.test(location.hash);
      if (pode && !S.games && Array.isArray(w.BRASA_VITRINE)) { S.games = w.BRASA_VITRINE; S.previa = true; }
      var antes = pode && S.previa ? JSON.stringify(S.games) : '', onde = location.hash;
      if (PELE && key === 'library' && !B.demo && !B.session.token()) { mostra(); return; } // sem login não há o que buscar
      if (antes) mostra(); else if (!S.games || S.previa) loading();
      load().then(function () { if (location.hash === onde && (!antes || S.user || JSON.stringify(S.games) !== antes)) mostra(!!antes); }, function (e) { if (!antes) fail(e); });
    };
  }

  /* ---------------- cliques ---------------- */
  function onClick(e) {
    var t;
    if ((t = e.target.closest('[data-login]'))) { e.preventDefault(); openLogin(); return; }
    if ((t = e.target.closest('[data-usermenu]'))) {
      e.preventDefault(); e.stopPropagation();
      var m = B.$('#sxUserMenu'), open = m.hidden; closeMenus();
      if (open) { m.hidden = false; t.setAttribute('aria-expanded', 'true'); }
      return;
    }
    if ((t = e.target.closest('[data-logout]'))) { e.preventDefault(); B.logout(); S.user = null; S.games = null; paintUser(); B.router.go('/'); B.toast('Você saiu da conta.', 'ok', 2000); return; }
    if ((t = e.target.closest('[data-retry]'))) { e.preventDefault(); S.games = null; B.router.reload(); return; }
    if ((t = e.target.closest('[data-buy]'))) { e.preventDefault(); buy(bySlug(t.dataset.buy)); return; }
    if ((t = e.target.closest('[data-play]'))) { e.preventDefault(); play(bySlug(t.dataset.play), t); return; }
    if ((t = e.target.closest('[data-wish]'))) { e.preventDefault(); wish(bySlug(t.dataset.wish), t); return; }
    if ((t = e.target.closest('[data-trial]'))) { e.preventDefault(); trial(bySlug(t.dataset.trial), t); return; }
    if ((t = e.target.closest('[data-demo]'))) { e.preventDefault(); var g = bySlug(t.dataset.demo); if (g && g.demo_url) w.open(g.demo_url, '_blank', 'noopener'); return; }
  }

  /* ---------------- conta ---------------- */
  function openLogin(after, mode) {
    mode = mode || 'login';
    var body = B.el('div', { class: 'sx-auth' });
    var m = B.modal({ title: mode === 'login' ? 'Entrar' : 'Criar conta', body: body });
    var mail0 = '';
    function paint() {
      var reg = mode === 'register';
      if (mode === 'forgot' || mode === 'reset') return paintForgot();
      body.innerHTML = '<p class="t-sm t-muted">' + (reg ? 'Crie sua conta para guardar seus ' + X.items + '.' : 'Entre com o seu e-mail e a sua senha.') + '</p>' +
        (B.demo && !reg ? '<p class="t-sm sx-auth__hint">' + B.icon('info') + 'Demonstração: <strong>aluno@brasa.demo</strong>, senha <strong>brasa123</strong></p>' : '') +
        '<form class="stack" style="--gap:12px" novalidate>' +
        (reg ? '<div class="field"><label for="sxName">Nome</label><input class="input" id="sxName" name="name" autocomplete="name" required></div>' : '') +
        '<div class="field"><label for="sxEmail">E-mail</label><input class="input" id="sxEmail" name="email" type="email" inputmode="email" autocomplete="email" required></div>' +
        '<div class="field"><label for="sxPass">Senha</label><input class="input" id="sxPass" name="password" type="password" autocomplete="' + (reg ? 'new-password' : 'current-password') + '" required>' + (reg ? '<p class="hint">Mínimo de 6 caracteres.</p>' : '') + '</div>' +
        '<button class="sx-btn sx-btn--green sx-btn--block" type="submit">' + (reg ? 'Criar conta' : 'Entrar') + '</button></form>' +
        '<div class="sx-auth__links">' + (reg
          ? '<span>Já tem conta?</span><button type="button" class="btn btn--link" data-mode="login">Entrar</button>'
          : '<button type="button" class="btn btn--link" data-mode="forgot">Esqueci minha senha</button><button type="button" class="btn btn--link" data-mode="register">Criar conta</button>') + '</div>';
      bindModes();
      var form = B.$('form', body);
      form.addEventListener('submit', function (ev) {
        ev.preventDefault();
        var f = B.formData(form), btn = form.querySelector('[type="submit"]');
        if (reg && String(f.name || '').trim().length < 2) return B.toast('Informe seu nome.', 'bad');
        if (!B.validEmail(f.email)) return B.toast('Confira o e-mail.', 'bad');
        if (String(f.password || '').length < (reg ? 6 : 1)) return B.toast(reg ? 'A senha precisa de 6 caracteres ou mais.' : 'Informe a senha.', 'bad');
        btn.classList.add('is-loading');
        (reg ? B.api('register', { name: f.name, email: f.email, password: f.password }) : B.api('login', { email: f.email, password: f.password }))
          .then(function (r) {
            B.loginDone(r); m.close();
            S.games = null;
            return load(true).then(function () {
              B.toast('Olá, ' + String((r.user && r.user.name) || '').split(' ')[0] + '.', 'ok', 2200);
              if (after) after(); else B.router.reload();
            });
          }, function (err) {
            btn.classList.remove('is-loading');
            if (err.code === 'EXISTS') { mode = 'login'; paint(); B.toast(err.message, 'info', 5000); return; }
            if (err.code === 'NO_PASSWORD') { B.toast('Seu acesso já existe. Crie a senha com o código que mandamos por e-mail.', 'info', 6000); mail0 = f.email; mode = 'forgot'; paint(); return; }
            B.fail(err);
          });
      });
      var first = form.querySelector('input'); if (first && !('ontouchstart' in w)) setTimeout(function () { first.focus(); }, 30);
    }
    function bindModes() {
      B.$$('[data-mode]', body).forEach(function (b) { b.addEventListener('click', function () { var em = B.$('[name="email"]', body); if (em && em.value) mail0 = em.value; mode = b.dataset.mode; paint(); }); });
    }
    function paintForgot() {
      var rs = mode === 'reset';
      body.innerHTML = '<p class="t-sm t-muted">' + (rs ? 'Digite o código que chegou em <strong>' + B.esc(mail0) + '</strong> e escolha a nova senha.' : 'Mandamos um código de 6 números para o seu e-mail. Serve também para quem comprou e ainda não criou a senha.') + '</p>' +
        '<form class="stack" style="--gap:12px" novalidate>' +
        (rs ? '<div class="field"><label for="sxCode">Código</label><input class="input" id="sxCode" name="code" inputmode="numeric" autocomplete="one-time-code" maxlength="6" required></div>' +
          '<div class="field"><label for="sxNew">Nova senha</label><input class="input" id="sxNew" name="password" type="password" autocomplete="new-password" minlength="6" required></div>'
          : '<div class="field"><label for="sxEmail">E-mail</label><input class="input" id="sxEmail" name="email" type="email" inputmode="email" autocomplete="email" required value="' + B.esc(mail0) + '"></div>') +
        '<button class="sx-btn sx-btn--green sx-btn--block" type="submit">' + (rs ? 'Salvar senha e entrar' : 'Enviar código') + '</button></form>' +
        '<div class="sx-auth__links"><button type="button" class="btn btn--link" data-mode="' + (rs ? 'forgot' : 'login') + '">' + (rs ? 'Mandar outro código' : 'Voltar para entrar') + '</button></div>';
      bindModes();
      var form = B.$('form', body);
      form.addEventListener('submit', function (ev) {
        ev.preventDefault();
        var f = B.formData(form), btn = form.querySelector('[type="submit"]');
        if (!rs && !B.validEmail(f.email)) return B.toast('Confira o e-mail.', 'bad');
        if (rs && String(f.password || '').length < 6) return B.toast('A senha precisa de 6 caracteres ou mais.', 'bad');
        btn.classList.add('is-loading');
        (rs ? B.api('reset', { email: mail0, code: f.code, password: f.password }) : B.api('forgot', { email: f.email })).then(function (r) {
          if (!rs) {
            mail0 = f.email;
            B.toast(r.demo_code ? 'Demonstração: seu código é ' + r.demo_code : 'Se o e-mail tiver cadastro, o código chega em instantes.', r.demo_code ? 'info' : 'ok', 7000);
            mode = 'reset'; paint(); return;
          }
          B.loginDone(r); m.close(); S.games = null;
          return load(true).then(function () { B.toast('Senha salva.', 'ok', 2200); if (after) after(); else B.router.reload(); });
        }, function (e) { btn.classList.remove('is-loading'); B.fail(e); });
      });
      var first = form.querySelector('input'); if (first && !('ontouchstart' in w)) setTimeout(function () { first.focus(); }, 30);
    }
    paint();
  }

  /* ---------------- comprar, jogar, avisar ---------------- */
  function buy(g) {
    if (!g || !live(g)) return;
    if (g.owned) { B.router.go('/biblioteca/' + g.slug); return; }
    B.checkout.open({
      course: g, user: S.user, src: AREA, owned: owned().map(function (x) { return x.id; }),
      onPaid: function (orderId) {
        if (!S.user) { location.href = B.base + 'obrigado.html?o=' + encodeURIComponent(orderId); return false; }
        S.games = null;
        setTimeout(function () {
          load(true).then(function () { B.toast(g.title + ' está ' + X.kept + '.', 'ok', 3200); B.router.go('/biblioteca/' + g.slug); });
        }, 900);
        return true;
      }
    });
    if (B.boot0 && B.boot0.pixel_id) B.pixel.track('InitiateCheckout', { value: g.price, currency: 'BRL', content_ids: [g.id], content_type: 'product' });
  }
  function play(g, btn) {
    if (!g) return;
    // sistemas: o acesso vai por e-mail na compra; aqui abre a demonstração quando houver
    if (AREA === 'apps') {
      if (g.playable && (g.sub ? g.sub.access : g.can_play || g.owned)) { openApp(g, btn); return; }
      if (g.billing === 'subscription' && g.sub) { B.router.go('/assinatura/' + g.slug); return; }
      if (g.demo_url && !g.owned) { w.open(g.demo_url, '_blank', 'noopener'); return; }
      B.toast('O acesso a ' + g.title + ' foi para o seu e-mail na compra. Não achou? Fale com o suporte.', 'info', 7000); return;
    }
    if (!S.user) { openLogin(function () { var g2 = bySlug(g.slug); if (g2 && g2.can_play) play(g2); else B.router.go('/jogo/' + g.slug); }); return; }
    if (!g.can_play) { B.router.go('/jogo/' + g.slug); return; }
    if (btn) btn.classList.add('is-loading');
    B.api('gamePlay', { slug: g.slug }).then(function (r) {
      location.href = r.url;
    }, function (e) { if (btn) btn.classList.remove('is-loading'); B.fail(e); });
  }
  // abre o sistema já com a conta: o servidor devolve o endereço com um código de uso único (2 minutos)
  function openApp(g, btn) {
    if (btn) btn.classList.add('is-loading');
    return B.api('accountTicket', { product: g.slug }).then(function (r) { location.href = r.url; }, function (e) {
      if (btn) btn.classList.remove('is-loading');
      B.fail(e);
      if (e.code === 'NOT_OWNED' || e.code === 'NOT_READY') B.router.go('/assinatura/' + g.slug);
    });
  }
  function wish(g, btn) {
    if (!g) return;
    if (!S.user) { openLogin(function () { wish(bySlug(g.slug)); }); return; }
    if (btn) btn.classList.add('is-loading');
    B.api('mylist', { course_id: g.id }).then(function (r) {
      g.in_list = r.in_list;
      B.toast(r.in_list ? 'Vamos avisar quando ' + g.title + ' sair.' : 'Aviso cancelado.', 'ok', 2400);
      B.$$('[data-wish="' + g.slug + '"]').forEach(function (b) { b.classList.toggle('is-on', !!r.in_list); b.innerHTML = wishLabel(g); });
    }, B.fail).then(function () { if (btn) btn.classList.remove('is-loading'); });
  }
  function wishLabel(g) { return g.in_list ? B.icon('check') + 'Vamos avisar' : B.icon('bell') + 'Avise-me quando sair'; }

  /* =================================================================
     LOJA (início)
     ================================================================= */
  function pageHome(params, q, refaz) {
    if (PELE) return PELE.home(refaz);
    var games = S.games || [];
    if (!games.length) {
      main.innerHTML = '<div class="sx-wrap sx-empty"><h2>A loja abre em breve</h2><p>' + X.soonTxt + '</p></div>';
      return;
    }
    var feat = games.filter(live).sort(function (a, b) { return (b.featured - a.featured); });
    if (!feat.length) feat = games.slice();
    feat = feat.slice(0, 8);
    var fresh = games.filter(live).sort(function (a, b) { return (b.released_at || b.created_at) - (a.released_at || a.created_at); });
    var soon = games.filter(function (g) { return g.status === 'coming_soon'; });
    var tags = allTags().slice(0, 8);
    var mine = owned();

    main.innerHTML =
      '<div class="sx-hero-bg" aria-hidden="true"></div>' +
      '<div class="sx-wrap sx-home">' +
      (mine.length ? '<section class="sx-sec sx-mine"><div class="sx-sec__head"><h2>' + (AREA === 'apps' ? 'Seus sistemas' : 'Continue jogando') + '</h2><a href="#/biblioteca" class="sx-more">' + X.libLink + ' ' + B.icon('right') + '</a></div><div class="sx-mine__row">' +
        mine.slice(0, 4).map(function (g) { return '<a class="sx-mine__item" href="#/biblioteca/' + B.esc(g.slug) + '">' + capsule(g) + '<span class="sx-mine__name">' + B.esc(g.title) + '</span><span class="sx-mine__play">' + B.icon('play') + X.play + '</span></a>'; }).join('') + '</div></section>' : '') +
      '<section class="sx-sec"><div class="sx-sec__head"><h2>Em destaque e recomendados</h2></div>' +
      '<div class="sx-car" id="sxCar"><div class="sx-car__track">' + feat.map(slide).join('') + '</div>' +
      (feat.length > 1 ? '<button type="button" class="sx-car__arrow sx-car__arrow--prev" data-car="-1" aria-label="Anterior">' + B.icon('left') + '</button><button type="button" class="sx-car__arrow sx-car__arrow--next" data-car="1" aria-label="Próximo">' + B.icon('right') + '</button>' : '') +
      '</div>' + (feat.length > 1 ? '<div class="sx-dots" role="tablist">' + feat.map(function (g, i) { return '<button type="button" role="tab" aria-label="' + B.esc(g.title) + '" data-dot="' + i + '"></button>'; }).join('') + '</div>' : '') + '</section>' +
      (tags.length ? '<section class="sx-sec"><div class="sx-sec__head"><h2>' + X.browse + '</h2></div><div class="sx-genres">' + tags.map(genreTile).join('') + '</div></section>' : '') +
      '<section class="sx-sec sx-tabs" id="sxTabs"><div class="sx-tabs__bar" role="tablist">' +
      '<button type="button" role="tab" class="is-on" data-tab="fresh">Novidades e em alta</button>' +
      (soon.length ? '<button type="button" role="tab" data-tab="soon">Em breve</button>' : '') +
      '<button type="button" role="tab" data-tab="all">' + X.all + '</button></div>' +
      '<div class="sx-tabs__body"><div class="sx-list" id="sxList"></div><aside class="sx-peek" id="sxPeek" aria-hidden="true"></aside></div></section>' +
      '</div>';

    var lists = { fresh: fresh.length ? fresh : games, soon: soon, all: games };
    function fill(key) {
      var l = lists[key] || [];
      B.$('#sxList').innerHTML = l.length ? l.map(row).join('') : '<p class="sx-list__empty">Nada por aqui ainda.</p>';
      peek(l[0]);
    }
    B.$$('[data-tab]', main).forEach(function (b) {
      b.addEventListener('click', function () {
        B.$$('[data-tab]', main).forEach(function (x) { x.classList.toggle('is-on', x === b); });
        fill(b.dataset.tab);
      });
    });
    B.$('#sxList').addEventListener('mouseover', function (e) { var r = e.target.closest('[data-row]'); if (r) peek(bySlug(r.dataset.row), r); });
    fill('fresh');
    carousel(feat.length);
  }
  function slide(g) {
    var p = pics(g).slice(0, 4);
    return '<div class="sx-slide">' +
      '<a class="sx-slide__main" href="#/jogo/' + B.esc(g.slug) + '" aria-label="' + B.esc(g.title) + '">' + capsule(g) + '</a>' +
      '<div class="sx-slide__info">' +
      '<a href="#/jogo/' + B.esc(g.slug) + '" class="sx-slide__title">' + B.esc(g.title) + '</a>' +
      (p.length ? '<div class="sx-slide__shots">' + p.map(function (u) { return '<a href="#/jogo/' + B.esc(g.slug) + '" tabindex="-1">' + img(u, '') + '</a>'; }).join('') + '</div>' : '<p class="sx-slide__desc">' + B.esc(g.short_desc || '') + '</p>') +
      '<div class="sx-slide__status">' + (g.owned ? X.own : live(g) ? 'Já disponível' : 'Em breve') + '</div>' +
      '<div class="sx-tags">' + tagList(g, 4).map(function (t) { return '<span>' + B.esc(t) + '</span>'; }).join('') + '</div>' +
      '<div class="sx-slide__foot"><span class="sx-plat" title="' + (paraPC(g) ? (paraAndroid(g) ? 'Windows e Android, para baixar' : 'Windows, para baixar') : 'Roda no navegador') + '">' + MONITOR + '</span>' + priceBox(g) + '</div>' +
      '</div></div>';
  }
  function carousel(n) {
    var car = B.$('#sxCar'); if (!car) return;
    var track = B.$('.sx-car__track', car), i = 0;
    function go(k) {
      i = (k + n) % n;
      track.style.transform = 'translateX(' + (-100 * i) + '%)';
      B.$$('[data-dot]', main).forEach(function (b, j) { b.classList.toggle('is-on', j === i); b.setAttribute('aria-selected', j === i ? 'true' : 'false'); });
    }
    go(0);
    if (n < 2) return;
    car.addEventListener('click', function (e) { var b = e.target.closest('[data-car]'); if (b) { go(i + Number(b.dataset.car)); restart(); } });
    B.$$('[data-dot]', main).forEach(function (b) { b.addEventListener('click', function () { go(Number(b.dataset.dot)); restart(); }); });
    car.addEventListener('mouseenter', function () { if (slideTimer) { clearInterval(slideTimer); slideTimer = null; } });
    car.addEventListener('mouseleave', restart);
    function restart() {
      if (slideTimer) clearInterval(slideTimer);
      if (w.matchMedia && w.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
      slideTimer = setInterval(function () { if (!d.body.contains(track)) { clearInterval(slideTimer); slideTimer = null; return; } go(i + 1); }, 7000);
    }
    restart();
  }
  function genreTile(t) {
    var g = (S.games || []).filter(function (x) { return hasTag(x, t) && cover(x); })[0];
    return '<a class="sx-genre" href="#/genero/' + encodeURIComponent(B.slug(t)) + '">' + (g ? img(cover(g), '', 'sx-genre__img') : '') + '<span class="sx-genre__name">' + B.esc(t) + '</span></a>';
  }
  function row(g) {
    return '<a class="sx-row" href="#/jogo/' + B.esc(g.slug) + '" data-row="' + B.esc(g.slug) + '">' +
      '<span class="sx-row__cap">' + capsule(g) + '</span>' +
      '<span class="sx-row__body"><span class="sx-row__title">' + B.esc(g.title) + '</span>' +
      '<span class="sx-row__meta"><span class="sx-plat">' + MONITOR + '</span>' + B.esc(tagList(g, 4).join(', ')) + '</span></span>' +
      '<span class="sx-row__price">' + priceBox(g) + '</span></a>';
  }
  function peek(g, rowEl) {
    var el = B.$('#sxPeek'); if (!el) return;
    B.$$('.sx-row.is-hover', main).forEach(function (r) { r.classList.remove('is-hover'); });
    if (rowEl) rowEl.classList.add('is-hover');
    if (!g) { el.innerHTML = ''; return; }
    var p = pics(g).slice(0, 4);
    el.innerHTML = '<h3>' + B.esc(g.title) + '</h3>' +
      '<div class="sx-peek__meta">' + (live(g) ? (g.released_at ? 'Lançado em ' + dateLabel(g.released_at) : 'Já disponível') : 'Em breve') + '</div>' +
      '<div class="sx-tags">' + tagList(g, 5).map(function (t) { return '<span>' + B.esc(t) + '</span>'; }).join('') + '</div>' +
      (p.length ? p.map(function (u) { return img(u, '', 'sx-peek__shot'); }).join('') : '<p class="sx-peek__desc">' + B.esc(g.short_desc || '') + '</p>');
  }

  /* =================================================================
     PÁGINA DO JOGO
     ================================================================= */
  function ytId(u) { var m = String(u || '').match(/(?:youtube\.com\/(?:watch\?(?:.*&)?v=|embed\/|shorts\/|live\/)|youtu\.be\/)([\w-]{6,})/); return m ? m[1] : ''; }
  function media(g) {
    var items = [];
    if (g.trailer) items.push({ type: 'video', url: g.trailer });
    pics(g).forEach(function (u) { items.push({ type: 'img', url: u }); });
    return items;
  }
  function stage(it, g) {
    if (!it) return capsule(g);
    if (it.type === 'video') {
      var id = ytId(it.url);
      if (id) return '<iframe src="https://www.youtube-nocookie.com/embed/' + B.esc(id) + '?rel=0&modestbranding=1" title="Trailer de ' + B.esc(g.title) + '" allow="accelerometer; encrypted-media; gyroscope; picture-in-picture; fullscreen" allowfullscreen loading="lazy"></iframe>';
      var pst = pics(g)[0] || cover(g);
      return '<video src="' + B.esc(B.safeUrl(it.url)) + '"' + (pst ? ' poster="' + B.esc(B.safeUrl(pst)) + '"' : '') + ' controls playsinline preload="metadata"></video>';
    }
    return img(it.url, 'Imagem de ' + g.title);
  }
  function pageGame(params) {
    if (PELE) return PELE.game(params);
    var g = bySlug(params.slug);
    if (!g) {
      main.innerHTML = '<div class="sx-wrap sx-empty"><h2>' + (AREA === 'apps' ? 'Sistema' : 'Jogo') + ' não encontrado</h2><p>Ele pode ter saído da loja ou o endereço está errado.</p><a class="sx-btn sx-btn--blue" href="#/">Voltar para a loja</a></div>';
      return;
    }
    d.title = g.title + ' · ' + X.name;
    var items = media(g), first = (tagList(g)[0] || '');
    var bg = pics(g)[0] || cover(g);
    main.innerHTML =
      '<div class="sx-app-bg" aria-hidden="true">' + (bg ? img(bg, '') : '') + '</div>' +
      '<div class="sx-wrap sx-app">' +
      '<nav class="sx-crumbs" aria-label="Caminho"><a href="#/">' + X.all + '</a>' + (first ? ' &gt; <a href="#/genero/' + encodeURIComponent(B.slug(first)) + '">' + B.esc(first) + '</a>' : '') + ' &gt; <span>' + B.esc(g.title) + '</span></nav>' +
      '<h1 class="sx-app__title">' + B.esc(g.title) + '</h1>' +
      '<div class="sx-glance">' +
      '<div class="sx-media"><div class="sx-media__stage" id="sxStage">' + stage(items[0], g) + '</div>' +
      (items.length > 1 ? '<div class="sx-media__strip" id="sxStrip">' + items.map(function (it, i) {
        return '<button type="button" class="sx-media__thumb' + (i === 0 ? ' is-on' : '') + '" data-media="' + i + '" aria-label="' + (it.type === 'video' ? 'Trailer' : 'Imagem ' + (i + 1)) + '">' +
          (it.type === 'video' ? '<span class="sx-media__vid">' + B.icon('play') + '</span>' + (pics(g)[0] ? img(pics(g)[0], '') : '') : img(it.url, '')) + '</button>';
      }).join('') + '</div>' : '') + '</div>' +
      '<aside class="sx-side">' +
      '<div class="sx-side__cap">' + capsule(g) + '</div>' +
      '<p class="sx-side__desc">' + B.esc(g.short_desc || '') + '</p>' +
      '<dl class="sx-facts">' +
      '<div><dt>Data de lançamento</dt><dd>' + (live(g) ? B.esc(dateLabel(g.released_at || g.created_at)) : 'Em breve') + '</dd></div>' +
      (g.developer ? '<div><dt>' + (AREA === 'apps' ? 'Feito por' : 'Desenvolvedora') + '</dt><dd><span class="sx-link">' + B.esc(g.developer) + '</span></dd></div>' : '') +
      '<div><dt>Plataforma</dt><dd>' + (paraPC(g) ? platTxt(g) : soCelular(g) ? 'Navegador do celular, com câmera' : 'Navegador (computador e celular)') + '</dd></div>' +
      '</dl>' +
      (tagList(g).length ? '<div class="sx-side__tagsl">Marcadores deste ' + noun(g) + ':</div><div class="sx-tags sx-tags--link">' + tagList(g, 6).map(function (t) { return '<a href="#/genero/' + encodeURIComponent(B.slug(t)) + '">' + B.esc(t) + '</a>'; }).join('') + '</div>' : '') +
      '</aside></div>' +
      '<div class="sx-cols"><div class="sx-cols__main">' +
      (g.owned || g.can_play ? '<div class="sx-owned">' + GAMEPAD + '<span><strong>' + B.esc(g.title) + '</strong> ' + (g.owned ? 'já está na sua conta.' : 'está liberado para você (administrador).') + '</span><button type="button" class="sx-btn sx-btn--green" data-play="' + B.esc(g.slug) + '">' + B.icon(paraPC(g) ? 'download' : 'play') + (paraPC(g) ? 'Baixar' : X.playNow) + '</button></div>' : '') +
      purchase(g) +
      '<section class="sx-about"><h2>Sobre este ' + noun(g) + '</h2>' + B.nl2br(g.description || g.short_desc || '') + '</section>' +
      '</div><aside class="sx-cols__side">' +
      '<div class="sx-box"><h3>' + X.how + '</h3><ul class="sx-feat">' +
      '<li>' + MONITOR + (paraPC(g) ? (paraAndroid(g) ? 'Para computador com Windows e celular Android' : 'Para computador com Windows') : 'Roda no navegador, sem instalar nada') + '</li>' +
      '<li>' + (paraPC(g) ? B.icon('download') + (paraAndroid(g) ? 'Baixe e jogue no computador ou no celular Android' : 'Baixe e jogue no computador. Não roda no celular') : B.icon('phone') + (soCelular(g) ? 'Feito para o celular: o jogo usa a câmera' : 'Funciona no computador e no celular')) + '</li>' +
      // quem ainda não saiu não promete forma de pagamento nem garantia: isso só existe quando está à venda
      (!live(g) ? '' : AREA === 'apps' ? '<li>' + B.icon('shield') + (g.billing === 'subscription' ? 'Mensalidade sem fidelidade: cancele quando quiser' : g.price > 0 ? 'Pagamento único: o ' + noun(g) + ' fica com você' : 'Entrar é grátis, com a sua conta BRASA') + '</li>' + (g.billing === 'subscription' ? '<li>' + B.icon('check') + 'Teste grátis de ' + (g.trial_days || 14) + ' dias, sem cartão</li><li>' + B.icon('user') + 'Entra com a sua conta BRASA</li>' : '')
        : (playersTxt(g) ? '<li>' + B.icon('user') + playersTxt(g) + '</li>' : '') + '<li>' + B.icon('shield') + (g.price > 0 ? 'Compra única, sem assinatura' : 'Grátis para jogar') + '</li>') +
      '</ul></div>' +
      (g.languages && g.languages.length ? '<div class="sx-box"><h3>' + (g.languages.length > 1 ? 'Idiomas' : 'Idioma') + '</h3>' + (AREA === 'apps' ? '<p>' + g.languages.map(B.esc).join(', ') + '</p>' : '<table class="sx-langs"><thead><tr><th></th><th>Interface</th><th>Legendas</th></tr></thead><tbody>' +
        g.languages.map(function (l) { return '<tr><td>' + B.esc(l) + '</td><td>' + B.icon('check') + '</td><td>' + B.icon('check') + '</td></tr>'; }).join('') + '</tbody></table>') + '</div>' : '') +
      (live(g) && g.guarantee_days > 0 && g.price > 0 ? '<div class="sx-box"><h3>Garantia</h3><p>Se não gostar, peça o reembolso em até ' + g.guarantee_days + ' dias depois da compra.</p></div>' : '') +
      '</aside></div></div>';

    var strip = B.$('#sxStrip');
    if (strip) strip.addEventListener('click', function (e) {
      var b = e.target.closest('[data-media]'); if (!b) return;
      B.$$('.sx-media__thumb', strip).forEach(function (x) { x.classList.toggle('is-on', x === b); });
      B.$('#sxStage').innerHTML = stage(items[Number(b.dataset.media)], g);
    });
    if (B.boot0 && B.boot0.pixel_id) B.pixel.track('ViewContent', { content_ids: [g.id], content_type: 'product', value: g.price, currency: 'BRL' });
  }
  function purchase(g) {
    if (!live(g)) {
      return '<div class="sx-buy"><h2>' + B.esc(g.title) + ' ainda não saiu</h2><p class="sx-buy__note">Entre na lista e avisamos você no lançamento.</p>' +
        '<div class="sx-buy__act"><button type="button" class="sx-btn sx-btn--blue' + (g.in_list ? ' is-on' : '') + '" data-wish="' + B.esc(g.slug) + '">' + wishLabel(g) + '</button></div></div>' + demoBox(g);
    }
    if (g.billing === 'subscription') return subBlock(g);
    if (g.owned) return '';
    var free = !(g.price > 0), par = B.parcel(g.price, g.max_installments || 1);
    var add = AREA === 'apps' ? (g.playable ? 'Usar grátis' : 'Guardar ' + X.kept) : 'Adicionar à biblioteca';
    // jogo grátis com endereço aberto: joga na hora, sem conta (a biblioteca fica como opção)
    if (free && g.demo_url) return '<div class="sx-buy"><h2>' + (AREA === 'apps' ? 'Usar ' : paraPC(g) ? 'Baixar ' : 'Jogar ') + B.esc(g.title) + '</h2>' +
      '<p class="sx-buy__note">' + (paraPC(g) ? (paraAndroid(g) ? 'Grátis, para Windows e Android. O botão abre a página do download, sem cadastro.' : 'Grátis, para computador com Windows. O botão abre a página do download, sem cadastro.') : soCelular(g) ? 'Grátis. Abre no navegador do celular, sem cadastro.' : 'Grátis. Abre no navegador do computador ou do celular, sem cadastro.') + '</p>' +
      '<div class="sx-buy__act">' + priceBox(g) + '<button type="button" class="sx-btn sx-btn--blue" data-buy="' + B.esc(g.slug) + '">' + add + '</button>' +
      '<button type="button" class="sx-btn sx-btn--green" data-demo="' + B.esc(g.slug) + '">' + B.icon(paraPC(g) ? 'download' : 'play') + (paraPC(g) ? 'Baixar' : X.playNow) + '</button></div></div>';
    return '<div class="sx-buy"><h2>' + (free ? (AREA === 'apps' ? 'Usar ' : paraPC(g) ? 'Baixar ' : 'Jogar ') : 'Comprar ') + B.esc(g.title) + '</h2>' +
      '<p class="sx-buy__note">' + (free ? (AREA === 'apps' ? 'Entrar é grátis, com a sua conta BRASA.' : 'Grátis para sempre na sua conta.') : 'Pagamento único: o ' + noun(g) + ' fica na sua conta para sempre.' + (par.n > 1 ? ' Pix ou cartão em até ' + par.n + 'x.' : ' Pix ou cartão.')) + '</p>' +
      '<div class="sx-buy__act">' + priceBox(g) + '<button type="button" class="sx-btn sx-btn--green" data-buy="' + B.esc(g.slug) + '">' + (free ? add : 'Comprar') + '</button></div></div>' + demoBox(g);
  }
  function demoBox(g) {
    return !g.demo_url ? '' : '<div class="sx-buy sx-buy--demo"><h2>' + (AREA === 'apps' ? 'Ver a demonstração de ' : 'Jogar a demo de ') + B.esc(g.title) + '</h2><div class="sx-buy__act"><button type="button" class="sx-btn sx-btn--blue" data-demo="' + B.esc(g.slug) + '">' + B.icon('play') + (AREA === 'apps' ? 'Abrir a demonstração' : 'Jogar a demo') + '</button></div></div>';
  }

  /* =================================================================
     ASSINATURA (sistemas por mensalidade)
     ================================================================= */
  var SUB_ST = { courtesy: 'Cortesia do Brasa', trial: 'Teste grátis', trial_over: 'Teste encerrado', active: 'Ativa', past_due: 'Vencida', suspended: 'Pausada', canceled: 'Cancelada', ended: 'Encerrada', none: 'Sem assinatura' };
  function planCards(g, sel, cycle, pick) {
    return '<div class="sx-plans">' + (g.plans || []).map(function (p) {
      var on = sel === p.id, val = cycle === 'yearly' ? p.yearly_month : p.monthly;
      return '<' + (pick ? 'button type="button" data-plan="' + B.esc(p.id) + '"' : 'div') + ' class="sx-plan' + (on ? ' is-on' : '') + '">' +
        '<strong class="sx-plan__name">' + B.esc(p.name) + '</strong>' + (p.desc ? '<span class="sx-plan__desc">' + B.esc(p.desc) + '</span>' : '') +
        '<span class="sx-plan__price">' + B.fmt.money(val) + '<small>/mês</small></span>' +
        '<span class="sx-plan__foot">' + (cycle === 'yearly' ? B.fmt.money(p.yearly) + ' por ano' : 'ou ' + B.fmt.money(p.yearly_month) + '/mês no anual') + '</span></' + (pick ? 'button' : 'div') + '>';
    }).join('') + '</div>';
  }
  function subBlock(g) {
    if (g.sub) return '<div class="sx-buy"><h2>Sua assinatura de ' + B.esc(g.title) + '</h2><p class="sx-buy__note">' + SUB_ST[g.sub.status] + (g.sub.status === 'courtesy' ? ', sem cobrança' : ' · plano ' + B.esc(g.sub.plan_name)) + '</p>' +
      '<div class="sx-buy__act"><a class="sx-btn sx-btn--' + (g.sub.access && g.playable ? 'blue' : 'green') + '" href="#/assinatura/' + B.esc(g.slug) + '">Ver minha assinatura</a>' + (g.sub.access && g.playable ? '<button type="button" class="sx-btn sx-btn--green" data-play="' + B.esc(g.slug) + '">' + B.icon('play') + 'Abrir o ' + B.esc(g.title) + '</button>' : '') + '</div></div>';
    return '<div class="sx-buy sx-buy--sub"><h2>Planos do ' + B.esc(g.title) + '</h2>' +
      '<p class="sx-buy__note">Teste grátis por ' + (g.trial_days || 14) + ' dias, sem cartão. Depois, escolha o plano. Sem fidelidade.</p>' +
      planCards(g, '', 'monthly', false) +
      '<div class="sx-buy__act"><button type="button" class="sx-btn sx-btn--green" data-trial="' + B.esc(g.slug) + '">Começar o teste grátis</button></div></div>' + demoBox(g);
  }
  function trial(g, btn, plan) {
    if (!g) return;
    if (!S.user) { openLogin(function () { load(true).then(function () { trial(bySlug(g.slug), null, plan); }); }, 'register'); return; }
    // quem já tem acesso (assinatura, teste ou cortesia) só abre
    if (g.sub && g.sub.access) { if (g.playable) openApp(g, btn); else B.router.go('/assinatura/' + g.slug); return; }
    if (btn) btn.classList.add('is-loading');
    B.api('subStart', { slug: g.slug, plan: plan || undefined }).then(function (r) {
      S.games = null;
      if (!r.sub.access) { B.toast('O seu teste grátis já foi usado. Escolha um plano para continuar.', 'info', 5000); return load(true).then(function () { B.router.go('/assinatura/' + g.slug); }); }
      return load(true).then(function () {
        var g2 = bySlug(g.slug) || g;
        if (!g2.playable) { B.toast('Teste grátis ativado. Aproveite.', 'ok', 3200); B.router.go('/assinatura/' + g.slug); return; }
        B.toast('Teste grátis ativado. Abrindo o ' + g2.title + '.', 'ok', 6000);
        return openApp(g2, btn);
      });
    }, function (e) { if (btn) btn.classList.remove('is-loading'); B.fail(e); });
  }
  // entrada das páginas de venda: #/comecar/agenda-studio?plano=solo
  function pageStart(params, q) {
    var g = bySlug(params.slug);
    if (!g || g.billing !== 'subscription') { B.router.go('/', { replace: true }); return; }
    B.router.go('/jogo/' + g.slug, { replace: true });
    if (live(g)) setTimeout(function () { trial(g, null, String((q && q.get('plano')) || '')); }, 60);
  }
  function pageSub(params) {
    var g = bySlug(params.slug);
    if (!g || g.billing !== 'subscription') { B.router.go('/', { replace: true }); return; }
    d.title = 'Assinatura · ' + g.title + ' · ' + X.name;
    if (!S.user) {
      main.innerHTML = '<div class="sx-lib sx-lib--out"><div class="sx-empty">' + GAMEPAD + '<h2>Sua assinatura</h2><p>Entre com a sua conta BRASA para ver e pagar a assinatura do ' + B.esc(g.title) + '.</p><button type="button" class="sx-btn sx-btn--green" data-login>Entrar</button></div></div>';
      return;
    }
    loading();
    B.api('subPlans', { slug: g.slug }).then(function (r) {
      var s = r.mine, cycle = s && s.cycle === 'yearly' ? 'yearly' : 'monthly', sel = (s && s.plan) || ((r.plans[0] || {}).id);
      function paint() {
        var p = (r.plans.filter(function (x) { return x.id === sel; })[0]) || r.plans[0] || {};
        var val = cycle === 'yearly' ? p.yearly : p.monthly;
        var head = !s ? '<p>Você ainda não começou. O teste grátis dura ' + r.trial_days + ' dias e não pede cartão.</p><button type="button" class="sx-btn sx-btn--green" data-trial="' + B.esc(g.slug) + '">Começar o teste grátis</button>'
          : '<dl class="sx-facts"><div><dt>Situação</dt><dd>' + SUB_ST[s.status] + (s.founder ? ' · preço de lançamento garantido' : '') + '</dd></div><div><dt>Plano</dt><dd>' + B.esc(s.status === 'courtesy' ? 'Sem cobrança' : s.plan_name) + (s.price ? ' · ' + B.fmt.money(s.price) + (s.cycle === 'yearly' ? '/ano' : '/mês') : '') + '</dd></div>' +
            '<div><dt>' + (s.status === 'trial' ? 'Teste até' : s.status === 'past_due' || s.status === 'courtesy' ? 'Usa até' : s.status === 'trial_over' ? 'Teste acabou em' : 'Pago até') + '</dt><dd>' + (s.until ? B.esc(new Date(s.until).toLocaleDateString('pt-BR')) : s.status === 'courtesy' ? 'Sem prazo' : '-') + '</dd></div>' +
            (s.status === 'courtesy' ? '' : '<div><dt>Pagamento</dt><dd>' + (s.card_auto ? 'Cartão automático' : s.method === 'pix' ? 'Pix' : s.method === 'card' ? 'Cartão' : 'Ainda não escolhido') + '</dd></div>') + '</dl>' +
            (s.access && g.playable ? '<button type="button" class="sx-btn sx-btn--green" data-play="' + B.esc(g.slug) + '">' + B.icon('play') + 'Abrir o ' + B.esc(g.title) + '</button>' : '');
        main.innerHTML = '<div class="sx-wrap sx-app sx-subpage"><nav class="sx-crumbs"><a href="#/">' + X.all + '</a> &gt; <a href="#/jogo/' + B.esc(g.slug) + '">' + B.esc(g.title) + '</a> &gt; <span>Assinatura</span></nav>' +
          '<h1 class="sx-app__title">Assinatura do ' + B.esc(g.title) + '</h1>' +
          '<div class="sx-box">' + head + '</div>' +
          (r.plans.length && !(s && s.status === 'courtesy' && !s.until) ? '<div class="sx-box"><h3>' + (s && s.status !== 'trial' && s.status !== 'trial_over' ? 'Pagar ou trocar de plano' : 'Escolha o seu plano') + '</h3>' +
            '<div class="sx-cycle" role="group" aria-label="Ciclo"><button type="button" data-cycle="monthly" class="' + (cycle === 'monthly' ? 'is-on' : '') + '">Mensal</button><button type="button" data-cycle="yearly" class="' + (cycle === 'yearly' ? 'is-on' : '') + '">Anual (2 meses grátis)</button></div>' +
            planCards(r, sel, cycle, true) +
            '<p class="sx-buy__note">Total: <strong>' + B.fmt.money(val) + (cycle === 'yearly' ? ' por ano' : ' por mês') + '</strong>. Sem fidelidade: cancele quando quiser.</p>' +
            (B.payIP() ? '<div class="sx-buy__act"><button type="button" class="sx-btn sx-btn--green" data-pay="link">' + B.icon('lock') + 'Pagar ' + B.fmt.money(val) + '</button></div>' +
              '<p class="sx-buy__note">Pix ou cartão, na página segura da InfinitePay. Você paga um período por vez: nada é cobrado sozinho, e avisamos por e-mail antes de vencer.</p>'
              : '<div class="sx-buy__act"><button type="button" class="sx-btn sx-btn--green" data-pay="card">' + B.icon('shield') + 'Cartão automático</button><button type="button" class="sx-btn sx-btn--blue" data-pay="pix">Pagar com Pix</button></div>') +
            (s && s.status === 'trial' ? '<p class="sx-buy__note">Pagando agora, o período pago começa quando o teste acabar.</p>' : '') + '</div>' : '') +
          (s && s.status !== 'canceled' && s.status !== 'ended' && s.status !== 'courtesy' ? '<p class="sx-subpage__cancel"><button type="button" class="btn btn--link" data-cancel>Cancelar assinatura</button></p>' : '') +
          '</div>';
      }
      function reload() { S.games = null; load(true).then(function () { B.router.reload(); }); }
      paint();
      main.onclick = function (e) {
        var t;
        if ((t = e.target.closest('[data-plan]'))) { sel = t.dataset.plan; paint(); return; }
        if ((t = e.target.closest('[data-cycle]'))) { cycle = t.dataset.cycle; paint(); return; }
        if ((t = e.target.closest('[data-cancel]'))) {
          B.modal({ title: 'Cancelar assinatura', body: '<p>Você continua usando até o fim do período já pago. Seus dados ficam guardados por 90 dias, caso queira voltar.</p>',
            actions: [{ label: 'Manter' }, { label: 'Cancelar assinatura', kind: 'danger', onClick: function () { B.api('subCancel', { sub_id: s.id }).then(function () { B.toast('Assinatura cancelada.', 'ok', 2600); reload(); }, B.fail); } }] });
          return;
        }
        if ((t = e.target.closest('[data-pay]'))) {
          t.classList.add('is-loading');
          var method = t.dataset.pay;
          B.api('subPay', { slug: g.slug, plan: sel, cycle: cycle, method: method }).then(function (x) {
            // InfinitePay: vai para a página deles e volta em obrigado.html, que mostra a assinatura em dia
            if (x.method === 'link') {
              if (/^demo:/.test(x.url) && w.BrasaDemo) { w.BrasaDemo.pay(x.order_id, 'approved'); B.toast('Demonstração: pagamento confirmado.', 'ok', 2600); reload(); return; }
              B.store.set('pedido', { id: x.order_id, course: g.id, at: Date.now() });
              location.href = B.safeUrl(x.url); return;
            }
            t.classList.remove('is-loading');
            if (x.method === 'card') {
              if (/^demo:/.test(x.url) && w.BrasaDemo) { w.BrasaDemo.subCharge(x.sub.id); B.toast('Demonstração: cartão cobrado.', 'ok', 2600); reload(); return; }
              location.href = x.url; return;
            }
            var body = '<div class="sx-pix">' + (x.pix.qr_base64 ? '<img alt="QR Code do Pix" src="data:' + (/^PHN2Zy|^PD94/.test(x.pix.qr_base64) ? 'image/svg+xml' : 'image/png') + ';base64,' + x.pix.qr_base64 + '">' : '') +
              '<p>Valor: <strong>' + B.fmt.money(x.amount) + '</strong></p><textarea class="textarea" readonly onclick="this.select()">' + B.esc(x.pix.qr_code || '') + '</textarea>' +
              '<p class="hint">Abra o app do banco, escolha Pix copia e cola e cole o código. Esta tela muda sozinha quando o pagamento cair.</p></div>';
            var antes = s ? s.status + '|' + s.until : '', feito = false, vezes = 0, cx;
            // pergunta ao servidor até o pagamento cair; a tela muda sozinha
            var olhar = function (avisa) {
              return B.api('subPlans', { slug: g.slug }).then(function (n) {
                var m = n.mine;
                if (feito || !m || !m.access || m.status + '|' + m.until === antes) { if (avisa && !feito) B.toast('O banco ainda não confirmou. Costuma levar menos de um minuto.', 'info', 4000); return; }
                feito = true; if (cx && cx.close) cx.close(); B.toast('Pagamento confirmado.', 'ok', 2600); reload();
              }, function () { });
            };
            var ronda = setInterval(function () {
              if (feito || !d.body.contains(cx && cx.el || null) || ++vezes > 90) { clearInterval(ronda); return; }
              if (!d.hidden) olhar();
            }, 8000);
            cx = B.modal({ title: 'Pagar com Pix', body: body, actions: [{ label: 'Copiar código', onClick: function () { B.copy ? B.copy(x.pix.qr_code) : navigator.clipboard.writeText(x.pix.qr_code); return false; } }, { label: 'Já paguei', kind: 'primary', onClick: function () {
              if (w.BrasaDemo && B.demo) w.BrasaDemo.pay(x.order_id, 'approved');
              olhar(true); return false;
            } }] });
          }, function (e2) { t.classList.remove('is-loading'); B.fail(e2); });
        }
      };
    }, fail);
  }

  /* =================================================================
     GÊNERO, BUSCA E EM BREVE
     ================================================================= */
  function pageList(title, list, sub, cara) {
    if (PELE) return PELE.lista(title, list, sub, cara);
    main.innerHTML = '<div class="sx-hero-bg" aria-hidden="true"></div><div class="sx-wrap sx-results">' +
      '<nav class="sx-crumbs"><a href="#/">' + X.all + '</a> &gt; <span>' + B.esc(title) + '</span></nav>' +
      '<h1 class="sx-results__title">' + B.esc(title) + '</h1>' + (sub ? '<p class="sx-results__sub">' + sub + '</p>' : '') +
      (list.length ? '<div class="sx-list sx-list--full">' + list.map(row).join('') + '</div>' : '<div class="sx-empty sx-empty--in"><p>Nada encontrado.</p><a class="sx-btn sx-btn--blue" href="#/">' + X.all + '</a></div>') +
      '</div>';
  }
  function pageGenre(params) {
    var tag = allTags().filter(function (t) { return B.slug(t) === params.tag; })[0] || params.tag;
    d.title = tag + ' · ' + X.name;
    pageList(tag, (S.games || []).filter(function (g) { return hasTag(g, tag); }));
  }
  function pageSearch(params, q) {
    var term = String(q.get('q') || '').trim(), k = B.slug(term);
    if (PELE) return PELE.busca(term);
    var input = B.$('#sxSearch input'); if (input) input.value = term;
    var list = (S.games || []).filter(function (g) {
      if (!k) return true;
      return B.slug([g.title, g.subtitle, g.short_desc, tagList(g).join(' '), g.developer].join(' ')).indexOf(k) > -1;
    });
    pageList(term ? 'Resultados para "' + term + '"' : X.all, list, list.length ? B.fmt.plural(list.length, X.item, X.items) : '');
  }
  function pageSoon() { pageList('Em breve', (S.games || []).filter(function (g) { return g.status === 'coming_soon'; }), 'Entre na lista e avisamos você no lançamento.'); }

  /* =================================================================
     BIBLIOTECA
     ================================================================= */
  function pageLibrary(params) {
    d.title = X.libName + ' · ' + X.name;
    if (PELE) return PELE.library(params);
    if (!S.user) {
      main.innerHTML = '<div class="sx-lib sx-lib--out"><div class="sx-empty">' + GAMEPAD + '<h2>' + X.libName + '</h2><p>Entre na sua conta para ver os ' + X.items + ' que você tem.</p><button type="button" class="sx-btn sx-btn--green" data-login>Entrar</button><a class="btn btn--link" href="#/">Ver a loja</a></div></div>';
      return;
    }
    var mine = owned().sort(function (a, b) { return a.title.localeCompare(b.title); });
    if (!mine.length) {
      main.innerHTML = '<div class="sx-lib sx-lib--out"><div class="sx-empty">' + GAMEPAD + '<h2>Nada por aqui ainda</h2><p>Os ' + X.items + ' que você pegar na loja aparecem aqui.</p><a class="sx-btn sx-btn--green" href="#/">Ir para a loja</a></div></div>';
      return;
    }
    var cur = (params && params.slug && mine.filter(function (g) { return g.slug === params.slug; })[0]) || mine[0];
    var hero = pics(cur)[0] || cover(cur);
    main.innerHTML = '<div class="sx-lib">' +
      '<aside class="sx-lib__side"><div class="sx-lib__head">' + GAMEPAD + '<span>' + X.tag + '</span><span class="sx-lib__count">(' + mine.length + ')</span></div>' +
      '<nav class="sx-lib__list">' + mine.map(function (g) {
        return '<a href="#/biblioteca/' + B.esc(g.slug) + '" class="' + (g.slug === cur.slug ? 'is-on' : '') + '"><span class="sx-lib__ico">' + (g.poster || g.banner ? img(g.poster || g.banner, '') : '') + '</span>' + B.esc(g.title) + '</a>';
      }).join('') + '</nav></aside>' +
      '<section class="sx-lib__main">' +
      '<div class="sx-lib__hero">' + (hero ? img(hero, '') : B.art(cur)) + '<div class="sx-lib__shade"></div>' +
      '<div class="sx-lib__logo">' + B.esc(cur.title) + '</div></div>' +
      '<div class="sx-lib__bar"><button type="button" class="sx-btn sx-btn--green sx-btn--play" data-play="' + B.esc(cur.slug) + '">' + B.icon(paraPC(cur) ? 'download' : 'play') + (paraPC(cur) ? 'BAIXAR' : X.play.toUpperCase()) + '</button>' +
      '<div class="sx-lib__stat"><span>PLATAFORMA</span><strong>' + (paraPC(cur) ? (paraAndroid(cur) ? 'Windows e Android' : 'Windows') : 'Navegador') + '</strong></div>' +
      (cur.sub ? '<div class="sx-lib__stat"><span>ASSINATURA</span><strong>' + SUB_ST[cur.sub.status] + '</strong></div><a class="sx-lib__store" href="#/assinatura/' + B.esc(cur.slug) + '">Gerenciar</a>' : cur.owned ? '<div class="sx-lib__stat"><span>SITUAÇÃO</span><strong>' + (cur.price > 0 ? 'Comprado' : 'Na conta') + '</strong></div>' : '<div class="sx-lib__stat"><span>SITUAÇÃO</span><strong>Liberado (ADM)</strong></div>') +
      '<span class="grow"></span><a class="sx-lib__store" href="#/jogo/' + B.esc(cur.slug) + '">Página na loja ' + B.icon('right') + '</a></div>' +
      '<div class="sx-lib__body"><div class="sx-box"><h3>Sobre</h3><p>' + B.esc(cur.short_desc || '') + '</p></div>' +
      '<div class="sx-box"><h3>Dica</h3><p>' + (AREA === 'apps' ? (cur.sub || cur.playable ? 'Você entra no ' + noun(cur) + ' com o mesmo e-mail e senha da sua conta BRASA. Nada para instalar.' : 'O acesso e o passo a passo de instalação foram para o seu e-mail na compra. Guarde aquele e-mail.') : paraPC(cur) ? (paraAndroid(cur) ? 'O botão Baixar abre a página do download. O jogo roda em computador com Windows e em celular Android.' : 'O botão Baixar abre a página do download. O jogo roda em computador com Windows.') : 'O jogo abre nesta mesma aba e lembra que você tem acesso por 90 dias neste aparelho. Para jogar em outro aparelho, entre na biblioteca por lá e toque em Jogar.') + '</p></div></div>' +
      '</section></div>';
  }

  /* ---------------- primeiro acesso (link do e-mail da compra) ---------------- */
  function firstAccess(first) {
    var body = B.el('div', { class: 'sx-auth' });
    var m = B.modal({ title: 'Crie sua senha', body: body });
    body.innerHTML = '<p class="t-sm t-muted" id="sxFirstTxt">Sua compra está liberada. Crie a senha da sua conta e o ' + X.item + ' aparece ' + X.kept + '.</p>' +
      '<form class="stack" style="--gap:12px" novalidate>' +
      '<div class="field"><label for="sxP1">Crie sua senha</label><input class="input" id="sxP1" name="password" type="password" autocomplete="new-password" minlength="6" required><p class="hint">Mínimo de 6 caracteres.</p></div>' +
      '<div class="field"><label for="sxP2">Repita a senha</label><input class="input" id="sxP2" name="password2" type="password" autocomplete="new-password" minlength="6" required></div>' +
      '<button class="sx-btn sx-btn--green sx-btn--block" type="submit">' + X.first + '</button></form>';
    B.api('firstInfo', { first: first }).then(function (r) {
      var t = B.$('#sxFirstTxt', body);
      if (t && r.email_masked) t.innerHTML = (r.name ? 'Olá, ' + B.esc(String(r.name).split(' ')[0]) + '. ' : '') + 'Sua compra está liberada para <strong>' + B.esc(r.email_masked) + '</strong>. Crie a senha e o ' + X.item + ' aparece ' + X.kept + '.';
    }, function (e) { m.close(); B.toast(e.message, 'bad', 7000); openLogin(); });
    var form = B.$('form', body);
    form.addEventListener('submit', function (ev) {
      ev.preventDefault();
      var f = B.formData(form), btn = form.querySelector('[type="submit"]');
      if (String(f.password || '').length < 6) return B.toast('A senha precisa de 6 caracteres ou mais.', 'bad');
      if (f.password !== f.password2) return B.toast('As senhas não são iguais.', 'bad');
      btn.classList.add('is-loading');
      B.api('firstAccess', { first: first, password: f.password }).then(function (r) {
        B.loginDone(r); m.close();
        try { history.replaceState(null, '', location.pathname + '#/biblioteca'); } catch (x) {}
        S.games = null;
        return load(true).then(function () {
          B.toast(AREA === 'apps' ? 'Senha criada.' : 'Senha criada. Bom jogo.', 'ok', 2600);
          // quem só tem um sistema vai direto para ele, sem parar na biblioteca
          var mine = owned().filter(function (x) { return x.playable && (!x.sub || x.sub.access); });
          if (AREA === 'apps' && mine.length === 1) return openApp(mine[0]);
          B.router.go('/biblioteca', { replace: true });
        });
      }, function (e) { btn.classList.remove('is-loading'); B.fail(e); });
    });
  }

  /* =================================================================
     INÍCIO
     ================================================================= */
  B.boot(function () {
    root = B.$('#loja');
    B.demoBar(AREA === 'apps' ? '' : 'jogos');
    var first = B.qs('primeiro');
    if (first) { B.session.clear(); setTimeout(function () { firstAccess(first); }, 400); }
    // monta a loja na hora; a marca (rodapé, pixel) chega do servidor logo depois
    function monta() {
      mountShell();
      B.router
        .on('/', page('store', pageHome))
        .on('/jogo/:slug', page('store', pageGame))
        .on('/genero/:tag', page('store', pageGenre))
        .on('/buscar', page('store', pageSearch))
        .on('/em-breve', page('store', pageSoon))
        .on('/assinatura/:slug', page('library', pageSub))
        .on('/comecar/:slug', page('store', pageStart))
        .on('/biblioteca', page('library', function () { pageLibrary({}); }))
        .on('/biblioteca/:slug', page('library', pageLibrary))
        .otherwise(function () { B.router.go('/', { replace: true }); });
      B.router.start('/');
    }
    function marca(boot) {
      var pe = B.$('.sx-foot', root); if (pe) pe.outerHTML = footer();
      var px = boot && boot.pixel_id;
      if (px) {
        B.pixel.init([px]); B.pixel.track('PageView');
        // a página do jogo pode ter sido desenhada antes de o pixel existir
        var m = location.hash.match(/^#\/jogo\/([^?]+)/), g = m && bySlug(decodeURIComponent(m[1]));
        if (g) B.pixel.track('ViewContent', { content_ids: [g.id], content_type: 'product', value: g.price, currency: 'BRL' });
      }
    }
    // voltou da página do pagamento pelo botão Voltar: a tela vem da memória do navegador, então busca tudo de novo
    w.addEventListener('pageshow', function (e) { if (e.persisted) { S.games = null; B.router.reload(); } });
    if (B.demo) return (first ? Promise.resolve() : B.ensureDemoLogin()).then(B.loadBrand).then(function (boot) { monta(); marca(boot); });
    monta();
    return B.loadBrand().then(marca, function () {});
  });
})(window, document);
