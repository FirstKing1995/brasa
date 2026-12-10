/* ==========================================================================
   BRASA CRM — Cérebros: o do cliente (um perfil por pessoa, com tudo o que
   sabemos) e o do BRASA (tudo o que a empresa tem, cria, publica e vende).
   ========================================================================== */
(function () {
  'use strict';
  var esc = C.esc, ic = C.ic;
  var aba = 'clientes', busca = '', ordem = '', tipoF = '', dados = null;
  var dataBr = function (d) { d = String(d || ''); return d ? d.slice(8, 10) + '/' + d.slice(5, 7) + '/' + d.slice(0, 4) : '—'; };
  var lista = function (v) { try { return (JSON.parse(v || '[]') || []).filter(Boolean); } catch (e) { return []; } };

  C.views.cerebro = {
    titulo: 'Cérebros',
    render: function (el) {
      el.innerHTML = '<div class="abas" style="margin-bottom:16px">' + [['clientes', 'Cérebro do cliente'], ['brasa', 'Cérebro do BRASA']].map(function (a) { return '<button data-cab="' + a[0] + '" class="' + (aba === a[0] ? 'on' : '') + '">' + a[1] + '</button>'; }).join('') + '</div>' +
        '<div id="cb-raiz"><div style="text-align:center;padding:50px"><span class="spin" style="color:var(--pri)"></span></div></div>';
      C.$$('[data-cab]', el).forEach(function (b) { b.onclick = function () { aba = b.dataset.cab; busca = ''; C.render(); }; });
      carregar();
    }
  };
  function carregar() {
    var p = aba === 'clientes' ? C.api('cliente.listar', { busca: busca, ordem: ordem }) : C.api('cerebro.listar', { busca: busca, tipo: tipoF });
    return p.then(function (d) { dados = d; (aba === 'clientes' ? pintarClientes : pintarBrasa)(); })
      .catch(function (e) { var r = C.$('#cb-raiz'); if (r) r.innerHTML = '<div class="aviso">' + ic('alerta') + '<div>' + esc(e.message) + '</div></div>'; });
  }
  function barra(ph, extra) {
    return '<div style="display:flex;gap:8px;flex-wrap:wrap;align-items:center;margin-bottom:14px"><input class="inp" id="cb-busca" style="flex:1;min-width:200px" placeholder="' + ph + '" value="' + esc(busca) + '">' + (extra || '') + '</div>';
  }
  function ligarBusca() {
    var i = C.$('#cb-busca'); if (!i) return;
    var t = null; i.oninput = function () { clearTimeout(t); t = setTimeout(function () { busca = i.value; carregar(); }, 350); };
  }

  /* ------------------------------------------------ cérebro do cliente */
  function pintarClientes() {
    var r = C.$('#cb-raiz'), d = dados;
    var h = '<p class="muted small" style="margin:0 0 12px">Uma pessoa, um perfil: todos os e-mails, telefones e o Instagram dela, o que comprou e concluiu, de onde é, como gosta de ser atendida e o que interessa. A equipe IA lê este perfil antes de responder e anota o que descobre. ' + d.total + ' perfis' + (d.sem_perfil ? ' · ' + d.sem_perfil + ' contato(s) ainda sendo juntados' : '') + '.</p>' +
      barra('Buscar por nome, e-mail, telefone, cidade, produto ou interesse', '<select class="inp" id="cb-ordem" style="width:auto"><option value="">Mais recentes</option><option value="gasto"' + (ordem === 'gasto' ? ' selected' : '') + '>Quem mais comprou</option><option value="engajamento"' + (ordem === 'engajamento' ? ' selected' : '') + '>Mais engajados</option></select>' + (d.sem_perfil ? '<button class="btn" id="cb-idx">' + ic('atualizar') + ' Juntar agora</button>' : ''));
    h += d.clientes.length ? '<div style="display:grid;gap:8px">' + d.clientes.map(function (x) {
      var em = lista(x.emails), tl = lista(x.telefones);
      return '<button class="card card-pad" data-cl="' + esc(x.id) + '" style="text-align:left;cursor:pointer;display:flex;gap:12px;align-items:center;justify-content:space-between;flex-wrap:wrap">' +
        '<div style="min-width:0;flex:1"><b>' + esc(x.nome || 'Sem nome') + '</b><div class="small muted" style="white-space:nowrap;overflow:hidden;text-overflow:ellipsis">' + esc(em.concat(tl.map(function (t) { return '+' + t; })).join(' · ') || '—') + '</div>' +
        '<div class="small" style="margin-top:4px">' + esc([x.cidade, x.estado].filter(Boolean).join(', ')) + (x.produtos ? ' · ' + esc(x.produtos) : '') + '</div></div>' +
        '<div style="text-align:right"><div><b>' + C.brl(Number(x.total_gasto) || 0) + '</b></div><div class="small muted">engajamento ' + (Number(x.engajamento) || 0) + '/100</div></div></button>';
    }).join('') + '</div>' : '<p class="muted">Nenhum perfil encontrado.</p>';
    r.innerHTML = h;
    ligarBusca();
    var o = C.$('#cb-ordem'); if (o) o.onchange = function () { ordem = o.value; carregar(); };
    var bi = C.$('#cb-idx'); if (bi) bi.onclick = function () { C.comBotao(bi, function () { return C.api('cliente.indexar', {}).then(function (x) { C.toast(x.feitos + ' contato(s) juntado(s)', 'ok'); carregar(); }); }); };
    C.$$('[data-cl]', r).forEach(function (b) { b.onclick = function () { abrirCliente(b.dataset.cl); }; });
  }
  function abrirCliente(id) {
    C.api('cliente.ver', { id: id }).then(function (d) {
      var x = d.cliente, compras = lista(x.compras);
      var linha = function (r, v) { return v ? '<div style="display:grid;grid-template-columns:140px 1fr;gap:8px;padding:6px 0;border-bottom:1px solid var(--borda)"><span class="muted small">' + r + '</span><span>' + v + '</span></div>' : ''; };
      C.modal({ titulo: x.nome || 'Perfil', tamanho: 'xl',
        corpo: '<div class="grid-2" style="align-items:start;gap:18px"><div>' +
          linha('E-mails', esc(lista(x.emails).join(', '))) + linha('Telefones', esc(lista(x.telefones).map(function (t) { return '+' + t; }).join(', '))) + linha('Instagram', x.instagram ? '@' + esc(x.instagram) : '') +
          linha('De onde é', esc([x.cidade, x.estado, x.pais].filter(Boolean).join(', '))) + linha('Canais', esc(x.canais)) + linha('Cliente desde', dataBr(x.primeiro_contato)) + linha('Última conversa', dataBr(x.ultima_interacao)) +
          linha('Total comprado', C.brl(Number(x.total_gasto) || 0)) + linha('Concluiu', esc(x.concluidos)) + linha('Engajamento', (Number(x.engajamento) || 0) + '/100') +
          '<h4 style="margin:16px 0 6px">Compras</h4>' + (compras.length ? compras.slice().reverse().map(function (c) { return '<div class="small">' + dataBr(c.data) + ' · ' + esc(c.produto) + ' · ' + C.brl(c.valor) + (c.tipo === 'reembolso' ? ' <span class="status st-erro">reembolso</span>' : '') + '</div>'; }).join('') : '<p class="muted small">Nenhuma ainda.</p>') +
          '<h4 style="margin:16px 0 6px">Contatos ligados</h4>' + d.contatos.map(function (c) { return '<div class="small">' + esc(c.nome) + ' · ' + esc(c.canal || '') + ' · ' + esc(c.status || '') + '</div>'; }).join('') +
          '</div><div>' +
          '<div class="campo"><label>Como gosta de ser atendido</label><textarea class="inp" id="cv-pref" rows="2">' + esc(x.preferencias) + '</textarea></div>' +
          '<div class="campo"><label>Interesses</label><textarea class="inp" id="cv-int" rows="2">' + esc(x.interesses) + '</textarea></div>' +
          '<div class="campo"><label>Resumo</label><textarea class="inp" id="cv-res" rows="4">' + esc(x.resumo) + '</textarea></div>' +
          '<div class="grid-2"><div class="campo"><label>Cidade</label><input class="inp" id="cv-cid" value="' + esc(x.cidade) + '"></div><div class="campo"><label>Estado</label><input class="inp" id="cv-uf" value="' + esc(x.estado) + '"></div></div>' +
          '<div class="campo"><label>Unir com outro perfil da mesma pessoa (cole o código)</label><div style="display:flex;gap:6px"><input class="inp" id="cv-unir" placeholder="CL..."><button class="btn" id="cv-unir-ok">Unir</button></div><p class="small muted" style="margin:4px 0 0">Código deste perfil: <b>' + esc(x.id) + '</b></p></div>' +
          '<h4 style="margin:16px 0 6px">Últimos acontecimentos</h4>' + d.historico.slice(0, 15).map(function (hh) { return '<div class="small"><span class="muted">' + dataBr(hh.criado_em) + '</span> ' + esc(hh.detalhe || hh.acao) + '</div>'; }).join('') +
          '</div></div>',
        pe: '<button class="btn" data-fechar>Fechar</button><button class="btn pri" id="cv-ok">' + ic('check') + ' Salvar</button>',
        aoAbrir: function (el) {
          el.querySelector('#cv-ok').onclick = function () {
            C.comBotao(this, function () { return C.api('cliente.salvar', { id: x.id, preferencias: el.querySelector('#cv-pref').value, interesses: el.querySelector('#cv-int').value, resumo: el.querySelector('#cv-res').value, cidade: el.querySelector('#cv-cid').value, estado: el.querySelector('#cv-uf').value }).then(function () { C.toast('Salvo', 'ok'); el.fechar(); carregar(); }); });
          };
          el.querySelector('#cv-unir-ok').onclick = function () {
            var outro = el.querySelector('#cv-unir').value.trim(); if (!outro) return;
            C.confirmar('Juntar o perfil <b>' + esc(outro) + '</b> neste? O outro deixa de existir e os contatos dele passam para cá.', { botao: 'Unir' }).then(function (s) {
              if (s) C.api('cliente.unir', { id: x.id, outro_id: outro }).then(function () { C.toast('Perfis unidos', 'ok'); el.fechar(); carregar(); }).catch(function (e) { C.toast(e.message, 'erro'); });
            });
          };
        } });
    }).catch(function (e) { C.toast(e.message, 'erro'); });
  }

  /* -------------------------------------------------- cérebro do BRASA */
  function pintarBrasa() {
    var r = C.$('#cb-raiz'), d = dados;
    var tipos = Object.keys(d.tipos);
    var h = '<p class="muted small" style="margin:0 0 12px">Tudo o que o BRASA tem, cria, publica e vende. Os atendentes consultam aqui antes de responder e o Marketing usa para criar. Produtos do BRASA, posts e documentos entram sozinhos (a cada 6 horas); o resto você anota. Última atualização: ' + (d.sincronizado ? dataBr(d.sincronizado) + ' ' + d.sincronizado.slice(11, 16) : 'ainda não') + '.</p>' +
      '<div style="display:flex;gap:6px;flex-wrap:wrap;margin-bottom:12px"><button class="btn peq ' + (!tipoF ? 'pri' : '') + '" data-tf="">Tudo</button>' + tipos.filter(function (k) { return d.contagem[k]; }).map(function (k) { return '<button class="btn peq ' + (tipoF === k ? 'pri' : '') + '" data-tf="' + k + '">' + esc(d.tipos[k]) + ' (' + d.contagem[k] + ')</button>'; }).join('') + '</div>' +
      barra('Buscar no cérebro', '<button class="btn" id="ce-sync">' + ic('atualizar') + ' Atualizar agora</button><button class="btn pri" id="ce-novo">' + ic('plus') + ' Anotar</button>');
    h += d.itens.length ? '<div style="display:grid;gap:8px">' + d.itens.map(function (x) {
      return '<button class="card card-pad" data-ce="' + esc(x.id) + '" style="text-align:left;cursor:pointer"><div class="small muted">' + esc(d.tipos[x.tipo] || x.tipo) + ' · ' + (x.fonte === 'manual' ? 'anotado' : 'automático') + '</div><b>' + esc(x.titulo) + '</b><div class="small" style="margin-top:4px;display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical;overflow:hidden">' + esc(x.texto) + '</div></button>';
    }).join('') + '</div>' : '<p class="muted">Nada aqui ainda. Clique em "Atualizar agora" para puxar os produtos do BRASA, os posts e os documentos.</p>';
    r.innerHTML = h;
    ligarBusca();
    C.$$('[data-tf]', r).forEach(function (b) { b.onclick = function () { tipoF = b.dataset.tf; carregar(); }; });
    C.$('#ce-sync').onclick = function () { var b = this; C.comBotao(b, function () { return C.api('cerebro.sincronizar', {}).then(function (x) { C.toast(x.itens + ' itens atualizados', 'ok'); carregar(); }); }); };
    C.$('#ce-novo').onclick = function () { editar({ tipo: 'faq' }); };
    C.$$('[data-ce]', r).forEach(function (b) { b.onclick = function () { editar(d.itens.filter(function (x) { return x.id === b.dataset.ce; })[0]); }; });
  }
  function editar(x) {
    var d = dados;
    C.modal({ titulo: x.id ? x.titulo : 'Anotar no cérebro do BRASA', tamanho: 'largo',
      corpo: (x.fonte && x.fonte !== 'manual' ? '<div class="aviso" style="margin-bottom:12px">' + ic('info') + '<div>Este item vem sozinho do sistema e é atualizado a cada 6 horas. Edite na origem (BRASA, Conteúdo ou Escritório).</div></div>' : '') +
        '<div class="grid-2"><div class="campo"><label>Tipo</label><select class="inp" id="ce-tipo">' + Object.keys(d.tipos).map(function (k) { return '<option value="' + k + '"' + (x.tipo === k ? ' selected' : '') + '>' + esc(d.tipos[k]) + '</option>'; }).join('') + '</select></div>' +
        '<div class="campo"><label>Link (opcional)</label><input class="inp" id="ce-link" value="' + esc(x.link) + '" placeholder="https://"></div></div>' +
        '<div class="campo"><label>Título</label><input class="inp" id="ce-tit" value="' + esc(x.titulo) + '"></div>' +
        '<div class="campo"><label>O que os atendentes e o Marketing precisam saber</label><textarea class="inp" id="ce-txt" rows="8">' + esc(x.texto) + '</textarea></div>' +
        '<div class="campo"><label>Palavras-chave</label><input class="inp" id="ce-tags" value="' + esc(x.tags) + '" placeholder="ex.: garantia, devolução, prazo"></div>',
      pe: (x.id && x.fonte === 'manual' ? '<button class="btn perigo" id="ce-del" style="margin-right:auto">' + ic('lixo') + ' Apagar</button>' : '') + '<button class="btn" data-fechar>Cancelar</button>' + (!x.fonte || x.fonte === 'manual' ? '<button class="btn pri" id="ce-ok">' + ic('check') + ' Salvar</button>' : ''),
      aoAbrir: function (el) {
        var v = function (s) { return el.querySelector(s).value; };
        var ok = el.querySelector('#ce-ok');
        if (ok) ok.onclick = function () { C.comBotao(ok, function () { return C.api('cerebro.salvar', { id: x.id, tipo: v('#ce-tipo'), titulo: v('#ce-tit'), texto: v('#ce-txt'), link: v('#ce-link'), tags: v('#ce-tags') }).then(function () { C.toast('Salvo no cérebro', 'ok'); el.fechar(); carregar(); }); }); };
        var del = el.querySelector('#ce-del');
        if (del) del.onclick = function () { C.confirmar('Apagar "' + esc(x.titulo) + '" do cérebro?', { botao: 'Apagar', perigo: true }).then(function (s) { if (s) C.api('cerebro.excluir', { id: x.id }).then(function () { el.fechar(); carregar(); }); }); };
      } });
  }
})();
