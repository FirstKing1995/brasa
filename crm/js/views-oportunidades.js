/* ==========================================================================
   BRASA CRM — Caçador de oportunidades: o que é top 1 em cada vitrine e a
   nossa versão dele (cursos, sistemas, jogos, músicas e livros).
   ========================================================================== */
(function () {
  'use strict';
  var esc = C.esc, ic = C.ic;
  var filtro = 'nova', seg = '', dados = null;
  var COR = { nova: 'st-aviso', aprovada: 'st-on', descartada: 'st-off' };

  C.views.oportunidades = {
    titulo: 'Caçador de oportunidades',
    render: function (el) {
      el.innerHTML = '<div id="op-raiz"><div style="text-align:center;padding:50px"><span class="spin" style="color:var(--pri)"></span></div></div>';
      carregar();
    }
  };
  function carregar() {
    return C.api('oportunidade.listar', { status: filtro, segmento: seg }).then(function (d) { dados = d; pintar(); })
      .catch(function (e) { var r = C.$('#op-raiz'); if (r) r.innerHTML = '<div class="aviso">' + ic('alerta') + '<div>' + esc(e.message) + '</div></div>'; });
  }
  function pintar() {
    var r = C.$('#op-raiz'), d = dados, segs = Object.keys(d.segmentos);
    var h = (d.ia ? '' : '<div class="aviso" style="margin-bottom:14px">' + ic('robo') + '<div>Ligue a equipe IA (chave da Anthropic) em <b>Equipe IA</b> para o caçador pesquisar.</div></div>') +
      '<div class="card card-pad" style="margin-bottom:16px"><p class="small muted" style="margin:0 0 10px">O caçador pesquisa na internet o que é top 1 nas grandes vitrines (Hotmart, Udemy, Product Hunt, Steam, itch.io, Spotify, Amazon...), entende por que vende e propõe a versão BRASA que cabe no que você sabe fazer, com custo zero. Inspiração na estrutura, nunca cópia de marca, texto, código, arte ou música. Toda segunda ele caça sozinho num segmento diferente.</p>' +
      '<div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(200px,1fr));gap:12px"><div class="campo"><label>Segmento</label><select class="inp" id="op-seg"><option value="">Todos</option>' + segs.map(function (k) { return '<option value="' + k + '">' + esc(d.segmentos[k].nome) + '</option>'; }).join('') + '</select></div>' +
      '<div class="campo" style="grid-column:span 2"><label>Nicho (opcional)</label><input class="inp" id="op-nicho" placeholder="Ex.: restaurantes, fitness, cristão, lo-fi para estudar, romance de fantasia"></div></div>' +
      '<div style="display:flex;gap:8px;flex-wrap:wrap;align-items:center"><button class="btn pri" id="op-ok">' + ic('busca') + ' Caçar agora</button>' +
      '<label class="check" style="margin-left:auto"><input type="checkbox" id="op-auto"' + (d.config.OP_ATIVO !== 'NAO' ? ' checked' : '') + '> Toda segunda</label></div>' +
      (d.fila.length ? '<p class="small" style="margin:10px 0 0">' + ic('relogio') + ' ' + d.fila.map(function (f) { return f.status === 'erro' ? 'Erro: ' + esc(f.erro) : 'Pesquisando (leva 2 a 5 minutos)...'; }).join(' · ') + '</p>' : '') + '</div>' +
      '<div style="display:flex;gap:6px;flex-wrap:wrap;margin-bottom:12px">' + [['nova', 'Novas'], ['aprovada', 'Aprovadas'], ['descartada', 'Descartadas'], ['todas', 'Todas']].map(function (f) { return '<button class="btn peq ' + (filtro === f[0] ? 'pri' : '') + '" data-of="' + f[0] + '">' + f[1] + '</button>'; }).join('') +
      '<select class="inp" id="op-fseg" style="width:auto;margin-left:auto"><option value="">Todos os segmentos</option>' + segs.map(function (k) { return '<option value="' + k + '"' + (seg === k ? ' selected' : '') + '>' + esc(d.segmentos[k].nome) + '</option>'; }).join('') + '</select></div>';
    h += d.oportunidades.length ? '<div style="display:grid;gap:12px">' + d.oportunidades.map(function (o) {
      return '<div class="card card-pad"><div style="display:flex;gap:10px;justify-content:space-between;align-items:flex-start;flex-wrap:wrap"><div style="min-width:0;flex:1">' +
        '<div class="small muted">' + esc((d.segmentos[o.segmento] || {}).nome || o.segmento) + ' · ' + esc(o.nicho) + '</div><h3 style="margin:4px 0">' + esc(o.titulo) + '</h3></div>' +
        '<div style="text-align:right"><div style="font-size:22px;font-weight:800">' + esc(o.nota) + '<span class="small muted">/10</span></div><span class="status ' + (COR[o.status] || '') + '">' + esc(o.status) + '</span></div></div>' +
        '<div class="small" style="display:grid;gap:6px;margin-top:8px">' +
        '<div><b>Inspiração:</b> ' + esc(o.referencia) + (o.fonte_link ? ' <a href="' + esc(o.fonte_link) + '" target="_blank" rel="noopener">ver</a>' : '') + '</div>' +
        '<div><b>Por que vende:</b> ' + esc(o.por_que_vende) + '</div><div><b>Nossa versão:</b> ' + esc(o.nossa_versao) + '</div><div><b>Diferencial:</b> ' + esc(o.diferencial) + '</div>' +
        '<div class="muted">Público: ' + esc(o.publico) + ' · Preço: ' + esc(o.preco) + ' · Esforço: ' + esc(o.esforco) + '</div></div>' +
        (o.status === 'nova' ? '<div style="display:flex;gap:8px;margin-top:12px"><button class="btn pri peq" data-op-sim="' + esc(o.id) + '">' + ic('check') + ' Vamos fazer</button><button class="btn peq" data-op-nao="' + esc(o.id) + '">Descartar</button></div>' : '') + '</div>';
    }).join('') + '</div>' : '<p class="muted">Nada por aqui. Clique em "Caçar agora".</p>';
    r.innerHTML = h;
    C.$('#op-ok').onclick = function () { var b = this; C.comBotao(b, function () { return C.api('oportunidade.cacar', { segmento: C.$('#op-seg').value, nicho: C.$('#op-nicho').value }).then(function () { C.toast('O caçador saiu para pesquisar. Volte em alguns minutos.', 'ok'); carregar(); }); }); };
    C.$('#op-auto').onchange = function () { var c = this; C.api('config.salvar', { config: { OP_ATIVO: c.checked ? 'SIM' : 'NAO' } }).then(function () { C.toast('Salvo', 'ok'); }); };
    C.$$('[data-of]', r).forEach(function (b) { b.onclick = function () { filtro = b.dataset.of; carregar(); }; });
    C.$('#op-fseg').onchange = function () { seg = this.value; carregar(); };
    C.$$('[data-op-sim]', r).forEach(function (b) { b.onclick = function () { C.comBotao(b, function () { return C.api('oportunidade.decidir', { id: b.dataset.opSim, aprovar: true }).then(function (x) { C.toast(x.trabalho ? 'O Produto vai planejar o curso (Escritório > Produto).' : 'Pedido de produção na Minha mesa.', 'ok'); carregar(); }); }); }; });
    C.$$('[data-op-nao]', r).forEach(function (b) { b.onclick = function () { C.api('oportunidade.decidir', { id: b.dataset.opNao, aprovar: false }).then(carregar).catch(function (e) { C.toast(e.message, 'erro'); }); }; });
  }
})();
