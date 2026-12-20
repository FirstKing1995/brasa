/* BRASA · conta única para jogos e sistemas em qualquer endereço
   Uso, no <head> do produto:
     <script src="https://obrasa.com.br/assets/js/conta.js" data-produto="SLUG" data-nome="Nome do produto" data-area="apps"></script>
   Depois:
     BrasaConta.exigir().then(function (s) { ... s.user.first_name, s.access, s.sub ... });   // pede login se precisar
     BrasaConta.sessao()        // sessão guardada ou null (sem rede)
     BrasaConta.conferir()      // confere de novo no BRASA (Promise)
     BrasaConta.passe()         // texto que o servidor do produto confere com a ação accountCheck
     BrasaConta.sair()
     BrasaConta.entrar({ titulo, texto, fechar: true })   // tela opcional com "Agora não" (devolve null se fechar)
   Links de e-mail e o botão Abrir da loja chegam com #entrar=CODIGO: uso único e prazo curto. O exigir()
   troca o código pelo passe, pede só a senha quando ela ainda não existe e oferece outro link se venceu.
   O produto nunca vê a senha: a tela de entrar conversa direto com o BRASA e guarda só um passe
   que vale para este produto por 30 dias. Com ?demo=1 (ou data-demo) entra uma conta de demonstração. */
(function (w, d) {
  'use strict';
  var eu = d.currentScript || {};
  function attr(k, def) { return (eu.getAttribute && eu.getAttribute(k)) || def; }
  var PRODUTO = attr('data-produto', ''), NOME = attr('data-nome', 'este produto'), AREA = attr('data-area', 'apps');
  var API = attr('data-api', 'https://script.google.com/macros/s/AKfycbwYKNFZ3p5aLAUWiOKdCXCmlkWLGzMvPu9st4gQgpfCldQqgx425UWtisZflOouFajLXg/exec');
  var LOJA = AREA === 'jogos' ? 'https://jogos.obrasa.com.br/' : 'https://apps.obrasa.com.br/';
  var DEMO = attr('data-demo', '') === '1' || /[?&]demo=/.test(location.search);
  var RX_LINK = /(?:^#|&)entrar=([a-z0-9]{40})(?=&|$)/, LINK = '';
  var CHAVE = 'brasa_conta_' + (PRODUTO || 'geral'), VISTO = CHAVE + '_visto', DIA = 864e5;

  function ler(k) { try { return JSON.parse(localStorage.getItem(k) || 'null'); } catch (e) { return null; } }
  function gravar(k, v) { try { if (v == null) localStorage.removeItem(k); else localStorage.setItem(k, JSON.stringify(v)); } catch (e) {} }
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function api(action, body) {
    var b = {}; for (var k in body) b[k] = body[k];
    b.action = action; b.area = AREA;
    return fetch(API, { method: 'POST', body: JSON.stringify(b), headers: { 'Content-Type': 'text/plain;charset=utf-8' } })
      .then(function (r) { return r.json(); })
      .then(function (r) { if (!r.ok) { var e = new Error(r.error || 'Não deu certo agora.'); e.code = r.code || 'ERRO'; e.data = r.data; throw e; } return r.data; });
  }

  /* ---------- link de entrada ---------- */
  // o código sai da barra de endereço assim que é lido: não fica no histórico nem vai junto num print
  function lerLink() {
    var m = RX_LINK.exec(location.hash || ''); if (!m) return;
    LINK = m[1];
    try { history.replaceState(history.state, '', location.pathname + location.search); } catch (e) { location.hash = ''; }
  }
  lerLink();
  // app instalado já aberto: o link só troca o #, então recarrega para entrar com ele
  w.addEventListener('hashchange', function () { if (RX_LINK.test(location.hash)) location.reload(); });
  function mascara(e) { var p = String(e || '').split('@'); return p.length < 2 ? e : p[0].slice(0, 2) + '***@' + p[1]; }
  function aceitar(r) {
    var n = { pass: r.pass, expires_at: r.expires_at, user: r.user, access: !!r.access, admin: !!r.admin, sub: r.sub || null };
    gravar(CHAVE, n); gravar(VISTO, Date.now()); LINK = '';
    return n;
  }
  function abrirLink() {
    var code = LINK, antes = sessao();
    return api('accountEnter', { code: code, product: PRODUTO }).then(function (r) {
      if (r.need_password) return tela({ modo: 'criarSenha', code: code, info: r });
      if (antes && antes.user && r.user && antes.user.email !== r.user.email) toast('Agora você está na conta ' + r.user.email + '.');
      return aceitar(r);
    }, function (e) {
      if (!e.code) throw e; // sem internet: guarda o código para tentar de novo
      LINK = '';
      // link velho da mesma conta que já está neste aparelho: entra direto
      if (antes && e.data && e.data.email_masked && mascara(antes.user && antes.user.email) === e.data.email_masked) return conferir().then(function (s) { return s || tela({ modo: 'linkVelho', code: code, info: e.data, aviso: e.message }); });
      if (e.code === 'LINK_OLD') return tela({ modo: 'linkVelho', code: code, info: e.data || {}, aviso: e.message });
      if (antes) return conferir();
      return tela({ aviso: e.message });
    });
  }

  /* ---------- sessão ---------- */
  function sessao() {
    var s = ler(CHAVE);
    return s && s.pass && s.expires_at > Date.now() ? s : null;
  }
  function conferir() {
    var s = sessao();
    if (!s) return Promise.resolve(null);
    if (DEMO) return Promise.resolve(s);
    return api('accountCheck', { pass: s.pass, product: PRODUTO }).then(function (r) {
      if (!r.valid) { sair(); return null; }
      var n = { pass: s.pass, expires_at: r.expires_at, user: r.user, access: !!r.access, admin: !!r.admin, sub: r.sub || null };
      gravar(CHAVE, n); gravar(VISTO, Date.now());
      return n;
    }, function () { return s; }); // sem internet: segue com o que já foi conferido
  }
  function guardar(token, aviso) {
    return api('accountPass', { token: token, product: PRODUTO }).then(function (r) {
      gravar(CHAVE, { pass: r.pass, expires_at: r.expires_at, user: r.user, access: false });
      if (aviso) toast(aviso);
      return conferir();
    });
  }
  function sair() { gravar(CHAVE, null); gravar(VISTO, null); }

  /* ---------- tela de entrar ---------- */
  var CSS = '.bcx{position:fixed;inset:0;z-index:2147483000;display:grid;place-items:center;padding:20px;background:rgba(16,11,7,.92);font:15px/1.5 system-ui,-apple-system,"Segoe UI",sans-serif;color:#f0e6d2}' +
    '.bcx *{box-sizing:border-box}.bcx__c{width:100%;max-width:390px;background:#1a1209;border:1px solid rgba(226,167,46,.28);border-radius:10px;padding:26px 24px}' +
    '.bcx__m{font-weight:800;letter-spacing:.16em;color:#e2a72e;font-size:13px}.bcx h2{margin:6px 0 4px;font-size:21px;line-height:1.25}.bcx p{margin:0 0 14px;color:#c9b99a;font-size:14px}' +
    '.bcx label{display:block;font-size:13px;color:#c9b99a;margin:10px 0 4px}.bcx input{width:100%;padding:11px 12px;border-radius:6px;border:1px solid rgba(240,230,210,.18);background:#100b07;color:#f0e6d2;font:inherit}' +
    '.bcx input:focus{outline:2px solid #e2a72e;outline-offset:1px}.bcx__b{display:block;width:100%;margin-top:16px;padding:12px;border:0;border-radius:6px;background:#e2a72e;color:#1a1206;font-family:inherit;font-weight:700;font-size:15px;line-height:1.2;cursor:pointer;text-align:center;text-decoration:none}' +
    '.bcx__b[disabled]{opacity:.6;cursor:wait}.bcx__l{background:none;border:0;color:#f4c55a;font:inherit;font-size:13px;cursor:pointer;padding:0;text-decoration:underline}' +
    '.bcx__r{display:flex;justify-content:space-between;gap:10px;margin-top:14px;flex-wrap:wrap}.bcx__e{color:#ff9b7a;font-size:13px;min-height:18px;margin-top:10px}' +
    '.bcx__n{font-size:12px;color:#8f826b;margin-top:16px}.bcx__n a{color:#e2a72e}.bct{position:fixed;left:50%;bottom:22px;transform:translateX(-50%);z-index:2147483001;background:#1a1209;color:#f0e6d2;border:1px solid #e2a72e;border-radius:8px;padding:12px 16px;max-width:92vw;font:14px/1.4 system-ui,sans-serif}';
  function estilo() { if (d.getElementById('bcx-css')) return; var s = d.createElement('style'); s.id = 'bcx-css'; s.textContent = CSS; d.head.appendChild(s); }
  function toast(t) { estilo(); var e = d.createElement('div'); e.className = 'bct'; e.textContent = t; d.body.appendChild(e); setTimeout(function () { e.remove(); }, 6500); }

  function tela(opts) {
    opts = opts || {};
    estilo();
    return new Promise(function (resolve) {
      var veu = d.createElement('div'); veu.className = 'bcx'; veu.setAttribute('role', 'dialog'); veu.setAttribute('aria-modal', 'true');
      var modo = opts.modo || 'entrar', email = '';
      function fim(s) { veu.remove(); resolve(s); }
      function pinta() {
        var h = '<div class="bcx__c"><div class="bcx__m">BRASA</div>';
        if (modo === 'entrar') h += '<h2>' + esc(opts.titulo || 'Entre para usar ' + NOME) + '</h2><p>' + esc(opts.texto || 'Use o e-mail e a senha da sua conta BRASA. A mesma conta vale em todos os jogos e sistemas.') + '</p>' +
          '<form data-f="entrar"><label>E-mail</label><input name="email" type="email" autocomplete="email" required value="' + esc(email) + '"><label>Senha</label><input name="password" type="password" autocomplete="current-password" required>' +
          '<div class="bcx__e"></div><button class="bcx__b">Entrar</button></form><div class="bcx__r"><button class="bcx__l" data-m="criar">Criar conta grátis</button><button class="bcx__l" data-m="esqueci">Esqueci minha senha</button></div>';
        if (modo === 'criar') h += '<h2>Crie a sua conta BRASA</h2><p>Leva um minuto. Com ela você entra em ' + esc(NOME) + ' e em tudo do BRASA.</p>' +
          '<form data-f="criar"><label>Seu nome</label><input name="name" autocomplete="name" required><label>E-mail</label><input name="email" type="email" autocomplete="email" required value="' + esc(email) + '">' +
          '<label>Crie uma senha (mínimo 6 caracteres)</label><input name="password" type="password" autocomplete="new-password" minlength="6" required>' +
          '<div class="bcx__e"></div><button class="bcx__b">Criar conta e entrar</button></form><div class="bcx__r"><button class="bcx__l" data-m="entrar">Já tenho conta</button></div>';
        if (modo === 'esqueci') h += '<h2>Vamos criar uma senha nova</h2><p>Mandamos um código de 6 números para o seu e-mail.</p>' +
          '<form data-f="esqueci"><label>E-mail</label><input name="email" type="email" autocomplete="email" required value="' + esc(email) + '"><div class="bcx__e"></div><button class="bcx__b">Enviar código</button></form>' +
          '<div class="bcx__r"><button class="bcx__l" data-m="entrar">Voltar</button></div>';
        if (modo === 'codigo') h += '<h2>Confira o seu e-mail</h2><p>Digite o código que chegou em ' + esc(email) + ' e a senha nova.</p>' +
          '<form data-f="codigo"><label>Código</label><input name="code" inputmode="numeric" autocomplete="one-time-code" maxlength="6" required><label>Senha nova</label><input name="password" type="password" autocomplete="new-password" minlength="6" required>' +
          '<div class="bcx__e"></div><button class="bcx__b">Salvar e entrar</button></form><div class="bcx__r"><button class="bcx__l" data-m="esqueci">Mandar outro código</button></div>';
        if (modo === 'criarSenha') h += '<h2>' + (opts.info.first ? 'Falta só a sua senha' : 'Crie a senha nova') + '</h2><p>' + (opts.info.first_name ? 'Olá, ' + esc(opts.info.first_name) + '. ' : '') + 'Ela vale para a conta ' + esc(opts.info.email_masked) + ', em ' + esc(NOME) + ' e em tudo do BRASA.</p>' +
          '<form data-f="criarSenha"><label>Senha (mínimo 6 caracteres)</label><input name="password" type="password" autocomplete="new-password" minlength="6" required><label>Repita a senha</label><input name="password2" type="password" autocomplete="new-password" minlength="6" required>' +
          '<div class="bcx__e" role="alert"></div><button class="bcx__b">Salvar e abrir ' + esc(NOME) + '</button></form>';
        if (modo === 'linkVelho') h += '<h2>' + esc(opts.aviso || 'Este link venceu.') + '</h2><p>Por segurança, cada link entra uma vez só e dura pouco.' + (opts.info.can_relink ? ' Podemos mandar outro para ' + esc(opts.info.email_masked) + '.' : ' Entre com o seu e-mail e a sua senha.') + '</p>' +
          (opts.info.can_relink ? '<form data-f="relink"><div class="bcx__e" role="alert"></div><button class="bcx__b">Mandar outro link</button></form>' : '') +
          '<div class="bcx__r"><button class="bcx__l" data-m="entrar">Entrar com a senha</button></div>';
        if (modo === 'linkEnviado') h += '<h2>Confira o seu e-mail</h2><p>Mandamos um link novo para ' + esc(opts.info.email_masked) + '. Abra neste aparelho: ele já entra em ' + esc(NOME) + '.</p>' +
          '<div class="bcx__r"><button class="bcx__l" data-m="entrar">Entrar com a senha</button></div>';
        if (modo === 'assinar') {
          var s = opts.sessao || {}, st = s.sub && s.sub.status;
          h += '<h2>' + (st === 'trial_over' ? 'Seu teste grátis terminou' : st === 'suspended' ? 'Seu acesso está pausado' : 'Falta ativar ' + esc(NOME)) + '</h2>' +
            '<p>' + (st === 'suspended' ? 'Seus dados continuam guardados. Assim que o pagamento cair, tudo volta como estava.' : st === 'trial_over' ? 'Escolha um plano para continuar de onde parou. Nada foi apagado.' : 'Você entrou como ' + esc((s.user || {}).first_name || '') + '. Comece agora o teste grátis, sem cartão.') + '</p>' +
            (st ? '<a class="bcx__b" href="' + esc(LOJA + '#/assinatura/' + encodeURIComponent(PRODUTO)) + '">Escolher o plano</a>' : '<form data-f="testar"><div class="bcx__e" role="alert"></div><button class="bcx__b">Começar o teste grátis</button></form>') +
            '<div class="bcx__r"><button class="bcx__l" data-m="trocar">Entrar com outra conta</button></div>';
        }
        if (opts.fechar) h += '<div class="bcx__r"><button class="bcx__l" data-m="fechar">' + esc(opts.fechar === true ? 'Agora não' : opts.fechar) + '</button></div>';
        h += '<div class="bcx__n">Ao continuar, você aceita os <a href="https://obrasa.com.br/termos.html" target="_blank" rel="noopener">Termos de uso</a> e a <a href="https://obrasa.com.br/privacidade.html" target="_blank" rel="noopener">Política de privacidade</a> do Brasa. Você pode pedir para apagar os seus dados quando quiser.</div></div>';
        veu.innerHTML = h;
        var f = veu.querySelector('form'), i = f && f.querySelector('input:not([value]),input[value=""]');
        if (opts.aviso && modo === 'entrar' && f) { erro(f, opts.aviso); opts.aviso = ''; }
        if (i) setTimeout(function () { i.focus(); }, 30);
      }
      function erro(f, t) { var e = f.querySelector('.bcx__e'); if (e) e.textContent = t; }
      veu.addEventListener('click', function (ev) {
        var m = ev.target.getAttribute && ev.target.getAttribute('data-m');
        if (!m) return;
        ev.preventDefault();
        if (m === 'fechar') { fim(null); return; }
        var inp = veu.querySelector('input[name=email]'); if (inp) email = inp.value.trim();
        if (m === 'trocar') { sair(); modo = 'entrar'; } else modo = m;
        pinta();
      });
      veu.addEventListener('submit', function (ev) {
        ev.preventDefault();
        var f = ev.target, bt = f.querySelector('button'), v = {};
        Array.prototype.forEach.call(f.querySelectorAll('input'), function (x) { v[x.name] = x.value.trim(); });
        if (v.email) email = v.email;
        bt.disabled = true; erro(f, '');
        var tipo = f.getAttribute('data-f'), p;
        if (tipo === 'entrar') p = api('login', { email: v.email, password: v.password }).then(function (r) { return guardar(r.token, r.joined_area ? 'Sua conta BRASA agora vale também em ' + NOME + '. A senha é a mesma.' : ''); });
        else if (tipo === 'criarSenha') {
          if (v.password !== v.password2) { bt.disabled = false; erro(f, 'As duas senhas não são iguais.'); return; }
          p = api('accountEnter', { code: opts.code, product: PRODUTO, password: v.password }).then(aceitar);
        }
        else if (tipo === 'relink') p = api('accountRelink', { code: opts.code, product: PRODUTO }).then(function () { modo = 'linkEnviado'; pinta(); return 'fica'; });
        else if (tipo === 'testar') p = api('accountTrial', { pass: (sessao() || {}).pass, product: PRODUTO }).then(function (r) { return conferir().then(function (s) { if (!s || s.access) return s; location.href = LOJA + '#/assinatura/' + encodeURIComponent(PRODUTO); return 'fica'; }); });
        else if (tipo === 'criar') p = api('register', { name: v.name, email: v.email, password: v.password }).then(function (r) { return guardar(r.token); });
        else if (tipo === 'esqueci') p = api('forgot', { email: v.email, product: PRODUTO }).then(function () { modo = 'codigo'; pinta(); return 'fica'; });
        else p = api('reset', { email: email, code: v.code, password: v.password }).then(function (r) { return guardar(r.token); });
        p.then(function (s) { if (s !== 'fica') fim(s); }, function (e) {
          bt.disabled = false;
          if (e.code === 'LINK_OLD') { opts.info = e.data || {}; opts.aviso = e.message; modo = 'linkVelho'; pinta(); return; }
          if (e.code === 'NO_PASSWORD') { modo = 'esqueci'; pinta(); erro(veu.querySelector('form'), 'Falta criar a sua senha. Toque em Enviar código.'); return; }
          if (e.code === 'EXISTS') { modo = 'entrar'; pinta(); erro(veu.querySelector('form'), e.message); return; }
          erro(f, e.message || 'Não deu certo agora. Tente de novo.');
        });
      });
      // pagou ou assinou em outra aba: ao voltar para cá, confere e abre sozinho
      function voltou() {
        if (!veu.parentNode) { d.removeEventListener('visibilitychange', voltou); return; }
        if (d.hidden || modo !== 'assinar') return;
        conferir().then(function (s) { if (s && s.access && veu.parentNode) fim(s); });
      }
      d.addEventListener('visibilitychange', voltou);
      pinta();
      d.body.appendChild(veu);
    });
  }

  function exigir(opts) {
    opts = opts || {};
    if (DEMO && !sessao()) gravar(CHAVE, { pass: 'demo', expires_at: Date.now() + 30 * DIA, user: { id: 'demo', name: 'Conta de demonstração', first_name: 'Demonstração', email: 'demo@obrasa.com.br' }, access: true, sub: { status: 'trial', plan: 'solo' } });
    var s = sessao(), recente = s && s.access && Date.now() - (Number(ler(VISTO)) || 0) < 10 * 60000;
    var p = LINK && !DEMO ? abrirLink() : s ? (recente ? Promise.resolve(s) : conferir()) : Promise.resolve(null);
    return p.then(function (s2) { return s2 || tela(); }).then(function (s3) {
      if (!s3) return exigir(opts);
      if (!PRODUTO || s3.access || opts.semAssinatura) return s3;
      return tela({ modo: 'assinar', sessao: s3 }).then(function (s4) { return s4 && s4.access ? s4 : exigir(opts); });
    });
  }

  w.BrasaConta = {
    produto: PRODUTO, exigir: exigir, sessao: sessao, conferir: conferir, sair: sair, entrar: function (o) { return tela(o); },
    passe: function () { var s = sessao(); return s ? s.pass : ''; }, demo: DEMO
  };
})(window, document);
