/* =====================================================================
   BRASA · logic.js — regras de negócio
   O MESMO arquivo roda em dois lugares:
     • Google Apps Script (copiado como Logic.gs) — produção
     • navegador, no modo demonstração (demo.js fornece um "env" local)
   Nada aqui conhece planilha, InfinitePay, Mercado Pago ou IA diretamente:
   tudo passa pelo objeto `env`, que cada ambiente implementa.

   env = {
     now(), uuid(), sha256(str)->hex, hmac(str,key)->hex, b64enc(str), b64dec(str),
     db: { rows(table), insert(table,row), update(table,id,row), remove(table,id) },
     config()->{k:v}, setConfig({k:v}), secret(name), setSecret(name,value),
     lock(fn), cache: { get(k), put(k,v,sec), del(k) },
     pay: { link(o)->{url}, linkCheck(o)->pagamento|null, linkPing(),                  (InfinitePay)
            pix(o), preference(o), card(o), get(id), search(ref), refund(id), ping() }, (Mercado Pago)
     mail(to, subject, html), ai(system, user, maxTokens)->text,
     capi(pixelId, token, version, payload), github(path, content, message)->url,
     upload(name, mime, base64)->url, log(level, where, msg, data),
     apiUrl(), siteUrl(), isDemo
   }
   Sintaxe compatível com o runtime V8 do Apps Script (sem ?. e ??).
   ===================================================================== */
var BrasaLogic = (function () {
  'use strict';

  /* ---------------- esquema das abas ---------------- */
  var SCHEMA = {
    Users: ['id', 'created_at', 'updated_at', 'name', 'email', 'phone', 'pass_hash', 'salt', 'roles', 'status', 'avatar', 'avatar_color', 'aff_code', 'pix_key', 'instagram', 'xp', 'streak', 'streak_day', 'badges', 'my_list', 'last_seen', 'reset_code', 'reset_exp', 'first_token', 'notes', 'seller_commission', 'seller_max_discount', 'areas'],
    Courses: ['id', 'created_at', 'updated_at', 'slug', 'status', 'order', 'featured', 'title', 'subtitle', 'category', 'tags', 'level', 'short_desc', 'description', 'banner', 'poster', 'logo', 'show_title', 'trailer', 'color', 'instructor_name', 'instructor_bio', 'instructor_photo', 'price', 'anchor_price', 'max_installments', 'methods', 'checkout_url', 'guarantee_days', 'access_days', 'pixel_id', 'promise', 'audience', 'pains', 'benefits', 'bonuses', 'faq', 'testimonials', 'cta_text', 'scarcity_until', 'support_url', 'aff_enabled', 'aff_commission', 'aff_auto', 'aff_cookie_days', 'aff_materials', 'lp', 'lp_status', 'lp_updated_at', 'lp_static_url', 'seo_title', 'seo_desc', 'bump_enabled', 'bump_type', 'bump_course_id', 'bump_title', 'bump_text', 'bump_price', 'bump_image', 'bump_delivery', 'upsell_enabled', 'upsell_course_id', 'upsell_price', 'upsell_title', 'upsell_text', 'upsell_minutes', 'released_at', 'ads', 'ads_updated_at', 'kind', 'bump_support_months', 'game_url', 'demo_url', 'gallery', 'developer', 'languages', 'billing', 'plans', 'trial_days'],
    Seasons: ['id', 'created_at', 'course_id', 'order', 'title', 'description', 'release_mode', 'release_days', 'release_at'],
    Lessons: ['id', 'created_at', 'updated_at', 'course_id', 'season_id', 'order', 'title', 'description', 'video_url', 'duration_min', 'thumb', 'materials', 'free_preview', 'xp', 'content'],
    Enrollments: ['id', 'created_at', 'user_id', 'course_id', 'expires_at', 'source', 'order_id', 'status'],
    Progress: ['id', 'created_at', 'updated_at', 'user_id', 'course_id', 'lesson_id', 'status', 'position', 'completed_at', 'note', 'liked'],
    Orders: ['id', 'created_at', 'updated_at', 'paid_at', 'data_br', 'status', 'course_id', 'course_title', 'user_id', 'name', 'email', 'phone', 'doc', 'price', 'discount', 'coupon', 'amount', 'method', 'installments', 'mp_payment_id', 'mp_preference_id', 'status_detail', 'fee', 'net', 'aff_id', 'aff_code', 'commission', 'utm_source', 'utm_medium', 'utm_campaign', 'utm_content', 'utm_term', 'src', 'fbp', 'fbc', 'ua', 'recovery_sent', 'capi_sent', 'checked_at', 'bump_type', 'bump_ref', 'bump_title', 'bump_amount', 'bump_delivery', 'parent_order_id', 'offer_id', 'seller_id', 'seller_commission', 'banner_id', 'card_brand', 'support_until', 'sub_id', 'sub_plan', 'sub_cycle', 'provider', 'pay_url', 'pay_expires', 'pay_notices', 'pay_slug', 'receipt_url'],
    Affiliations: ['id', 'created_at', 'updated_at', 'user_id', 'course_id', 'status', 'commission', 'pixel_id', 'note'],
    Clicks: ['id', 'ts', 'course_id', 'aff_code', 'type', 'sid', 'utm_source', 'utm_campaign', 'ref_url'],
    Commissions: ['id', 'created_at', 'updated_at', 'order_id', 'aff_id', 'course_id', 'amount', 'status', 'release_at', 'paid_at', 'payout_id', 'kind'],
    Payouts: ['id', 'created_at', 'aff_id', 'amount', 'count', 'pix_key', 'note'],
    Coupons: ['id', 'created_at', 'code', 'course_id', 'type', 'value', 'max_uses', 'uses', 'expires_at', 'active', 'aff_code'],
    Messages: ['id', 'ts', 'thread', 'from', 'text', 'read_admin', 'read_user'],
    AdStats: ['id', 'created_at', 'updated_at', 'date', 'campaign_id', 'campaign', 'adset_id', 'adset', 'ad_id', 'ad', 'spend', 'impressions', 'reach', 'clicks', 'link_clicks', 'lp_views', 'checkouts', 'purchases', 'purchase_value', 'source'],
    Certificates: ['id', 'code', 'created_at', 'user_id', 'course_id', 'name', 'course_title', 'hours'],
    Logs: ['id', 'ts', 'level', 'where', 'msg', 'data'],
    Templates: ['id', 'created_at', 'updated_at', 'channel', 'audience', 'key', 'title', 'subject', 'heading', 'body', 'cta', 'active', 'order'],
    Emails: ['id', 'ts', 'to', 'user_id', 'key', 'subject', 'status', 'error'],
    Banners: ['id', 'created_at', 'updated_at', 'active', 'title', 'text', 'cta_label', 'action', 'url', 'course_id', 'coupon', 'image', 'placement', 'audience', 'audience_course_id', 'starts_at', 'ends_at', 'priority', 'clicks'],
    Leads: ['id', 'created_at', 'updated_at', 'user_id', 'name', 'email', 'phone', 'source', 'ref', 'course_id', 'status', 'seller_id', 'value', 'next_at', 'last_at', 'lost_reason', 'order_id', 'note'],
    Activities: ['id', 'ts', 'lead_id', 'user_id', 'actor_id', 'type', 'text', 'data'],
    Offers: ['id', 'created_at', 'code', 'seller_id', 'lead_id', 'course_id', 'email', 'price', 'expires_at', 'max_uses', 'uses', 'order_id', 'note'],
    Intents: ['id', 'ts', 'course_id', 'name', 'email', 'phone', 'aff_code', 'src', 'done'],
    CrmOutbox: ['id', 'ts', 'event', 'payload', 'tries', 'last_error', 'sent_at'],
    GameSaves: ['id', 'created_at', 'updated_at', 'user_id', 'product', 'data'],
    GameScores: ['id', 'created_at', 'updated_at', 'user_id', 'product', 'board', 'name', 'score', 'detail', 'team'],
    Subscriptions: ['id', 'created_at', 'updated_at', 'user_id', 'email', 'name', 'course_id', 'plan', 'cycle', 'price', 'status', 'trial_ends', 'period_end', 'method', 'mp_preapproval_id', 'last_paid_at', 'canceled_at', 'founder', 'notified', 'addons', 'tenant'],
    // códigos de entrada (links de e-mail e passagem da loja para o sistema): só o hash fica guardado
    AccessCodes: ['id', 'created_at', 'updated_at', 'hash', 'user_id', 'product', 'kind', 'user_key', 'expires_at', 'used_at']
  };
  var NUM = {};
  ['created_at', 'updated_at', 'paid_at', 'order', 'trial_days', 'trial_ends', 'period_end', 'last_paid_at', 'canceled_at', 'price', 'anchor_price', 'max_installments', 'guarantee_days', 'access_days',
    'aff_commission', 'aff_cookie_days', 'lp_updated_at', 'ads_updated_at', 'scarcity_until', 'release_days', 'release_at', 'duration_min', 'xp',
    'expires_at', 'position', 'completed_at', 'discount', 'amount', 'installments', 'fee', 'net', 'commission', 'ts', 'value',
    'max_uses', 'uses', 'hours', 'streak', 'last_seen', 'reset_exp', 'count', 'checked_at', 'seller_commission', 'seller_max_discount', 'bump_price', 'upsell_price', 'upsell_minutes', 'bump_amount', 'starts_at', 'ends_at', 'priority', 'clicks', 'next_at', 'last_at', 'released_at', 'tries', 'sent_at', 'spend', 'impressions', 'reach', 'link_clicks', 'lp_views', 'checkouts', 'purchases', 'purchase_value', 'bump_support_months', 'support_until', 'used_at', 'pay_expires'].forEach(function (k) { NUM[k] = 1; });
  NUM.score = 1;
  var BOOL = {};
  ['featured', 'show_title', 'free_preview', 'aff_enabled', 'aff_auto', 'active', 'liked', 'read_admin', 'read_user', 'recovery_sent', 'capi_sent', 'bump_enabled', 'upsell_enabled', 'done', 'founder'].forEach(function (k) { BOOL[k] = 1; });
  var ID_PREFIX = { Users: 'u', Courses: 'c', Seasons: 's', Lessons: 'l', Enrollments: 'e', Progress: 'p', Orders: 'o', Affiliations: 'a', Clicks: 'k', Commissions: 'm', Payouts: 'y', Coupons: 'q', Messages: 'g', Certificates: 'x', Logs: 'z', Templates: 't', Emails: 'w', Banners: 'b', Leads: 'd', Activities: 'v', Offers: 'f', Intents: 'i', AdStats: 'n', Subscriptions: 'r', AccessCodes: 'j' };

  var DEFAULT_CONFIG = {
    brand_name: 'BRASA',
    brand_tagline: 'Cursos para quem quer viver de verdade',
    brand_logo: '',
    support_whatsapp: '',
    support_email: '',
    site_url: '',
    api_url: '',
    pixel_id: '',
    installment_rate: 0.0299,
    max_installments: 12,
    pix_expiration_min: 60,
    commission_release_days: 8,
    notify_sales: true,
    recovery_emails: true,
    recovery_delay_min: 60,
    ai_model: 'claude-sonnet-5-5',
    meta_api_version: 'v24.0',
    meta_ad_account: '',
    github_repo: '',
    github_branch: 'main',
    email_sender_name: 'BRASA',
    admin_email: '',
    checkout_cpf: 'optional',
    // quem cobra: infinitepay (link de pagamento; Pix e cartão na página deles) ou mercadopago (Pix e cartão aqui dentro)
    pay_provider: 'infinitepay',
    ip_handle: '',
    ip_card_fee: 4.2,
    ip_link_hours: 24,
    terms_url: 'https://obrasa.com.br/termos.html',
    privacy_url: 'https://obrasa.com.br/privacidade.html',
    affiliate_program: true,
    aff_default_commission: 40,
    aff_default_cookie_days: 60,
    mp_public_key: '',
    card_mode: 'transparent',
    card_3ds: true,
    aff_on_bump: true,
    crm_inactive_days: 14,
    seller_default_commission: 10,
    seller_default_max_discount: 20,
    email_provider: 'gmail',
    email_from: ''
  };
  var SECRET_KEYS = ['INFINITEPAY_API_KEY', 'MP_ACCESS_TOKEN', 'AI_API_KEY', 'GITHUB_TOKEN', 'META_CAPI_TOKEN', 'META_ADS_TOKEN', 'EMAIL_API_KEY', 'CRM_WEBHOOK_URL'];

  var RANKS = [
    { min: 1, name: 'Iniciado' }, { min: 3, name: 'Andarilho' }, { min: 5, name: 'Guerreiro' },
    { min: 8, name: 'Berserker' }, { min: 11, name: 'Skald' }, { min: 15, name: 'Jarl' }, { min: 20, name: 'Lenda' }
  ];
  var BADGES = [
    { id: 'primeiro-passo', rune: 'ᚱ', name: 'Primeiro passo', desc: 'Concluiu a primeira aula.' },
    { id: 'investidor', rune: 'ᚠ', name: 'Investidor', desc: 'Fez a primeira compra no BRASA.' },
    { id: 'maratona', rune: 'ᚢ', name: 'Maratonista', desc: 'Cinco aulas concluídas no mesmo dia.' },
    { id: 'coruja', rune: 'ᛞ', name: 'Coruja', desc: 'Concluiu uma aula entre meia-noite e 5h.' },
    { id: 'chama', rune: 'ᚲ', name: 'Chama acesa', desc: 'Sete dias seguidos estudando.' },
    { id: 'escriba', rune: 'ᚨ', name: 'Escriba', desc: 'Fez anotações em cinco aulas.' },
    { id: 'conquista', rune: 'ᛊ', name: 'Conquistador', desc: 'Concluiu o primeiro curso.' },
    { id: 'veterano', rune: 'ᛏ', name: 'Veterano', desc: 'Cinquenta aulas concluídas.' },
    { id: 'colheita', rune: 'ᛃ', name: 'Colheita', desc: 'Concluiu três cursos.' },
    { id: 'colecionador', rune: 'ᛟ', name: 'Colecionador', desc: 'Tem três produtos do BRASA na conta.' }
  ];
  var DAY = 86400000;
  var VISIBLE = { published: 1, coming_soon: 1 };

  /* ---------------- vocabulário por tipo de produto ----------------
     Curso se assiste, jogo se joga, sistema se usa, livro se lê. Tudo o que o servidor escreve
     (e-mail, página de vendas, anúncio, aviso de erro, CRM) pega as palavras daqui.
     core.js tem a mesma tabela para as telas; ferramentas/testar-textos.js confere se são iguais. */
  var WORDS = {
    curso: { noun: 'curso', plural: 'cursos', kicker: 'Curso online', kept: 'na sua estante', open: 'Assistir agora', first: 'Criar senha e assistir', page: 'Ver o curso', use: 'assistir', get: 'Quero o curso', free: 'Assistir grátis' },
    jogo: { noun: 'jogo', plural: 'jogos', kicker: 'Jogo', kept: 'na sua biblioteca', open: 'Jogar agora', first: 'Criar senha e jogar', page: 'Ver o jogo', use: 'jogar', get: 'Quero o jogo', free: 'Jogar grátis' },
    sistema: { noun: 'sistema', plural: 'sistemas', kicker: 'Sistema online', kept: 'em Meus sistemas', open: 'Abrir o sistema', first: 'Criar senha e abrir', page: 'Ver o sistema', use: 'usar', get: 'Quero o sistema', free: 'Usar grátis' },
    app: { noun: 'app', plural: 'apps', kicker: 'App', kept: 'em Meus sistemas', open: 'Abrir o app', first: 'Criar senha e abrir', page: 'Ver o app', use: 'usar', get: 'Quero o app', free: 'Usar grátis' },
    livro: { noun: 'livro', plural: 'livros', kicker: 'Livro digital', kept: 'na sua conta', open: 'Ler agora', first: 'Criar senha e ler', page: 'Ver o livro', use: 'ler', get: 'Quero o livro', free: 'Ler grátis' }
  };
  var KIND_WORD = { game: 'jogo', system: 'sistema', app: 'app', book: 'livro' };
  function wordsOf(c) { return WORDS[KIND_WORD[c && c.kind] || 'curso']; }
  var LAUNCH_LINE = {
    curso: 'Os episódios já estão no ar, esperando por você.', jogo: 'O jogo já está na loja, é só entrar e jogar.',
    sistema: 'Já dá para abrir e usar no seu negócio.', app: 'Já dá para abrir e usar.', livro: 'Já dá para ler.'
  };
  // forma de pagamento por extenso; "link" é o pedido que ainda não foi pago pela InfinitePay
  var METHOD_LABEL = { pix: 'Pix', card: 'cartão', boleto: 'boleto', free: 'acesso grátis', link: 'Pix ou cartão' };
  // quem cobra e a chave secreta de cada um
  var PROVIDERS = { infinitepay: { name: 'InfinitePay', secret: 'INFINITEPAY_API_KEY' }, mercadopago: { name: 'Mercado Pago', secret: 'MP_ACCESS_TOKEN' } };

  /* ---------------- comercial, mensagens e modelos ---------------- */
  var SOURCE_LABEL = { abandoned: 'Carrinho abandonado', pix_expired: 'Pix não pago', upsell: 'Concluiu um curso', inactive: 'Aluno parado', waitlist: 'Lista de espera', manual: 'Cadastro manual' };
  var STATUS_LABEL = { 'new': 'Novo', contact: 'Em contato', negotiating: 'Negociando', won: 'Ganho', lost: 'Perdido' };
  var LOST_REASONS = ['Sem dinheiro agora', 'Achou caro', 'Sem tempo agora', 'Comprou em outro lugar', 'Parou de responder', 'Não é o público', 'Outro motivo'];
  var MONTHS_FULL = ['janeiro', 'fevereiro', 'março', 'abril', 'maio', 'junho', 'julho', 'agosto', 'setembro', 'outubro', 'novembro', 'dezembro'];
  var EMAIL_LABELS = {
    welcome: 'Boas-vindas após a compra', access: 'Reenvio de acesso (quem ainda não tem senha)', code: 'Código para criar ou trocar a senha',
    recovery: 'Recuperação de carrinho', inactive: 'Cursos: lembrete para quem parou de assistir', bump_delivery: 'Entrega do produto do order bump',
    aff_sale: 'Afiliado: venda confirmada', aff_approved: 'Afiliado: afiliação aprovada', aff_rejected: 'Afiliado: afiliação recusada',
    payout: 'Comissão paga', support_reply: 'Resposta do suporte',
    seller_sale: 'Vendedor: venda fechada', offer: 'Condição especial enviada pelo vendedor', launch: 'Estreia (lista de espera)',
    app_link: 'Sistema: link novo para entrar', sub_courtesy: 'Assinatura: cortesia liberada pelo ADM',
    sub_trial: 'Assinatura: teste grátis começou', sub_trial_end: 'Assinatura: fim do teste grátis', sub_paid: 'Assinatura: pagamento confirmado',
    sub_due: 'Assinatura: renovação vencendo ou vencida', sub_suspended: 'Assinatura: acesso suspenso', sub_canceled: 'Assinatura: cancelada'
  };
  var EMAIL_VARS = {
    welcome: ['primeiro_nome', 'nome', 'curso', 'confirmacao', 'onde_fica', 'itens', 'instrucao_acesso', 'cta_acesso', 'marca'],
    access: ['primeiro_nome', 'nome', 'marca'],
    code: ['primeiro_nome', 'codigo', 'codigo_html', 'marca'],
    recovery: ['primeiro_nome', 'nome', 'curso', 'motivo', 'marca'],
    inactive: ['primeiro_nome', 'dias_sem_acessar', 'episodio_atual', 'curso_atual', 'progresso', 'marca'],
    bump_delivery: ['primeiro_nome', 'produto', 'curso', 'marca'],
    aff_sale: ['primeiro_nome', 'curso', 'comissao', 'marca'],
    aff_approved: ['primeiro_nome', 'curso', 'marca'],
    aff_rejected: ['primeiro_nome', 'curso', 'marca'],
    payout: ['primeiro_nome', 'valor', 'quantidade', 'marca'],
    support_reply: ['primeiro_nome', 'mensagem', 'marca'],
    seller_sale: ['primeiro_nome', 'curso', 'valor', 'comissao_frase', 'marca'],
    offer: ['primeiro_nome', 'curso', 'valor', 'valor_oferta', 'validade', 'vendedor', 'marca'],
    launch: ['primeiro_nome', 'nome', 'curso', 'valor', 'estreia', 'ver_produto', 'marca'],
    app_link: ['primeiro_nome', 'produto', 'validade_link', 'cta_acesso', 'marca'], sub_courtesy: ['primeiro_nome', 'produto', 'prazo', 'instrucao_acesso', 'cta_acesso', 'marca'],
    sub_trial: ['primeiro_nome', 'produto', 'plano', 'dias', 'data_limite', 'marca'], sub_trial_end: ['primeiro_nome', 'produto', 'plano', 'valor', 'data_limite', 'marca'],
    sub_paid: ['primeiro_nome', 'produto', 'plano', 'valor', 'data_limite', 'marca'], sub_due: ['primeiro_nome', 'produto', 'plano', 'valor', 'data_limite', 'marca'],
    sub_suspended: ['primeiro_nome', 'produto', 'plano', 'valor', 'marca'], sub_canceled: ['primeiro_nome', 'produto', 'data_limite', 'marca']
  };
  var AUDIENCE_VARS = {
    student: ['primeiro_nome', 'nome', 'email', 'link_acesso', 'instrucao_senha', 'cursos', 'onde_parou', 'curso_atual', 'episodio_atual', 'progresso', 'dias_sem_acessar', 'ultimo_acesso', 'link_app', 'link_afiliacao', 'marca'],
    affiliate: ['primeiro_nome', 'nome', 'codigo', 'mes', 'vendas_mes', 'valor_vendido_mes', 'comissao_mes', 'comissao_disponivel', 'comissao_a_liberar', 'comissao_paga_total', 'cliques_mes', 'ranking_posicao', 'cursos_afiliados', 'link_principal', 'link_painel', 'chave_pix', 'marca'],
    lead: ['primeiro_nome', 'nome', 'curso', 'valor', 'valor_oferta', 'link_oferta', 'validade', 'link_checkout', 'link_curso', 'curso_concluido', 'episodio_atual', 'dias_sem_acessar', 'link_acesso', 'vendedor', 'origem', 'marca'],
    order: ['primeiro_nome', 'nome', 'curso', 'valor', 'metodo', 'link_recuperacao', 'link_acesso', 'marca']
  };
  var VAR_DOCS = {
    primeiro_nome: 'Primeiro nome', nome: 'Nome completo', email: 'E-mail', telefone: 'WhatsApp', marca: 'Nome da plataforma',
    link_acesso: 'Link de acesso (cria a senha se ainda não tiver)', instrucao_senha: 'Instrução de senha conforme o caso', link_app: 'Link da plataforma',
    link_afiliacao: 'Link para virar afiliado', cursos: 'Produtos que a pessoa tem', curso_atual: 'Curso que está assistindo',
    onde_parou: 'Frase com o ponto em que a pessoa parou (ou o que ela tem na conta)',
    episodio_atual: 'Próximo episódio (ex.: T2:E3 · título)', progresso: 'Progresso no curso atual', dias_sem_acessar: 'Dias desde o último acesso',
    ultimo_acesso: 'Data do último acesso', codigo: 'Código de afiliado', mes: 'Mês atual', vendas_mes: 'Vendas no mês',
    valor_vendido_mes: 'Valor vendido no mês', comissao_mes: 'Comissão do mês', comissao_disponivel: 'Comissão disponível para receber',
    comissao_a_liberar: 'Comissão em garantia', comissao_paga_total: 'Total já recebido', cliques_mes: 'Cliques no mês',
    ranking_posicao: 'Posição no ranking do mês', cursos_afiliados: 'Produtos que divulga', link_principal: 'Link de divulgação principal',
    link_painel: 'Link do painel do afiliado', chave_pix: 'Chave Pix cadastrada', curso: 'Nome do produto (curso, jogo, sistema ou livro)', valor: 'Preço normal ou valor do pedido',
    valor_oferta: 'Preço da condição especial', link_oferta: 'Link da condição especial', validade: 'Validade da condição',
    link_checkout: 'Link do checkout', link_curso: 'Link da página de vendas', curso_concluido: 'Último curso concluído',
    vendedor: 'Primeiro nome de quem vende', origem: 'Origem do lead', metodo: 'Forma de pagamento', link_recuperacao: 'Link para concluir o pagamento',
    itens: 'Itens liberados na compra', confirmacao: 'Pagamento confirmado, ou "Tudo certo" quando é grátis', onde_fica: 'Onde o produto fica guardado (na sua estante, na sua biblioteca...)',
    estreia: 'Frase da estreia conforme o tipo do produto', ver_produto: 'Texto do botão (Ver o curso, Ver o jogo...)', instrucao_acesso: 'Instrução de acesso conforme o caso', cta_acesso: 'Texto do botão de acesso',
    codigo_html: 'Código em destaque', plano: 'Plano da assinatura', data_limite: 'Data limite (fim do teste ou do período pago)', prazo: 'Prazo da cortesia', validade_link: 'Por quanto tempo o link vale', dias: 'Dias de teste grátis', motivo: 'Motivo do pagamento não concluído', produto: 'Produto do order bump', comissao: 'Valor da comissão',
    quantidade: 'Quantidade de vendas', mensagem: 'Texto da resposta', comissao_info: 'Frase sobre a comissão do vendedor', comissao_frase: 'Frase com a comissão da venda'
  };
  var SAMPLE_VARS = {
    primeiro_nome: 'Iara', nome: 'Iara Soares', email: 'iara@exemplo.com', curso: 'Tráfego Sem Romance',
    itens: '**Tráfego Sem Romance**\n**Pack de 30 criativos editáveis**', instrucao_acesso: 'No primeiro acesso você cria a sua senha. Leva menos de um minuto.',
    cta_acesso: 'Criar senha e assistir', confirmacao: 'Pagamento confirmado.', onde_fica: 'na sua estante', estreia: 'Os episódios já estão no ar, esperando por você.', ver_produto: 'Ver o curso',
    onde_parou: 'Você parou em T2:E3 · Estáticos e carrosséis, de Tráfego Sem Romance (58% concluído). Que tal 10 minutos hoje?', codigo: '482913', codigo_html: '<div style="font-size:34px;letter-spacing:10px;color:#e2a72e;font-weight:bold;margin:6px 0">482913</div>',
    motivo: ' (o link de pagamento vence por segurança)', dias_sem_acessar: '12', episodio_atual: 'T2:E3 · Estáticos e carrosséis', curso_atual: 'Tráfego Sem Romance',
    progresso: '58%', produto: 'Pack de 30 criativos editáveis', comissao: 'R$ 198,80', valor: 'R$ 497,00', quantidade: '3',
    mensagem: 'Pode sim! Os criativos da pasta podem ser usados nos seus Reels.', comissao_info: '\n\nSua comissão é de **10%** sobre cada venda que você fechar.',
    comissao_frase: 'Sua comissão: **R$ 39,70**, liberada depois do período de garantia.', valor_oferta: 'R$ 397,00', validade: '22/10/2026 20:00', vendedor: 'Rafa'
  };
  function E(key, subject, heading, body, cta, order) { return { channel: 'email', audience: 'system', key: key, title: EMAIL_LABELS[key], subject: subject, heading: heading, body: body, cta: cta, order: order }; }
  function W(audience, key, title, body, order) { return { channel: 'wa', audience: audience, key: key, title: title, subject: '', heading: '', body: body, cta: '', order: order }; }
  var DEFAULT_TEMPLATES = [
    E('welcome', 'Seu acesso a {curso} está liberado', 'Tudo pronto, {primeiro_nome}.', '{confirmacao} Já está {onde_fica}:\n\n{itens}\n\n{instrucao_acesso}', '{cta_acesso}', 1),
    E('access', 'Seu acesso ao {marca} está pronto', 'Crie sua senha, {primeiro_nome}.', 'Seu acesso já está liberado. Falta só criar a sua senha. Leva menos de um minuto.', 'Criar senha e entrar', 2),
    E('code', 'Seu código de acesso: {codigo}', 'Código de acesso', 'Use este código para criar uma nova senha. Ele vale por 30 minutos.\n\n{codigo_html}\n\nSe não foi você que pediu, ignore este e-mail.', 'Criar a senha nova', 3),
    E('recovery', '{curso} ainda está esperando por você', '{primeiro_nome}, faltou só o pagamento.', 'Você começou a comprar **{curso}**, mas o pagamento não foi concluído{motivo}.\n\nSe ainda faz sentido para você, é só gerar um novo pagamento. Leva um minuto.', 'Concluir a compra', 4),
    E('inactive', '{primeiro_nome}, sua próxima aula está te esperando', 'Bora voltar?', 'Faz {dias_sem_acessar} dias que você não aparece por aqui. Você parou em **{episodio_atual}**, de {curso_atual}.\n\nDez minutos hoje já colocam você de volta no ritmo.', 'Continuar de onde parei', 5),
    E('bump_delivery', 'Seu adicional: {produto}', 'Aqui está: {produto}', 'Obrigado por adicionar **{produto}** à sua compra de {curso}.\n\nO acesso é pelo botão abaixo. Guarde este e-mail.', 'Acessar agora', 6),
    E('aff_sale', 'Venda confirmada: {curso}', 'Você vendeu, {primeiro_nome}.', '**{curso}** acabou de ser comprado pelo seu link.\n\nComissão: **{comissao}**, liberada depois do período de garantia.', 'Ver meu painel', 7),
    E('aff_approved', 'Afiliação aprovada: {curso}', 'Pode divulgar.', 'Sua afiliação a **{curso}** foi aprovada. Seus links já estão no painel.', 'Abrir painel', 8),
    E('aff_rejected', 'Pedido de afiliação: {curso}', 'Pedido não aprovado', 'Desta vez sua afiliação a {curso} não foi aprovada. Fale com o suporte se quiser entender o motivo.', 'Abrir painel', 9),
    E('payout', 'Pagamento de comissões: {valor}', 'Comissão paga', 'Enviamos **{valor}** referentes a {quantidade} venda(s) para a sua chave Pix.', 'Ver extrato', 10),
    E('support_reply', 'Nova resposta do suporte', 'Você tem uma resposta', '{mensagem}', 'Responder', 11),
    E('seller_sale', 'Venda fechada: {curso}', 'Fechou, {primeiro_nome}.', '**{curso}** foi pago com a sua condição especial: {valor}.\n\n{comissao_frase}', 'Abrir área comercial', 13),
    E('offer', 'Condição especial para {curso}', '{primeiro_nome}, separei uma condição para você', '**{curso}** por **{valor_oferta}** (de {valor}).\n\nA condição vale até {validade} e é só sua.\n\n{vendedor}', 'Garantir com desconto', 14),
    E('sub_trial', 'Seu teste do {produto} começou', 'Pode usar, {primeiro_nome}.', 'Seu teste grátis do **{produto}** está ativo por {dias} dias, até {data_limite}. Não pedimos cartão.\n\nConfigure o seu negócio, compartilhe o link com os clientes e veja como fica a rotina. Antes do fim do teste a gente avisa.\n\nO botão abaixo já abre o sistema com a sua conta. Ele entra uma vez só e vale por {validade_link}; depois disso, é só usar o seu e-mail e a sua senha.', 'Abrir o {produto}', 16),
    E('sub_courtesy', 'Seu acesso ao {produto} está liberado', 'Pode usar, {primeiro_nome}.', 'O **{produto}** está liberado para você {prazo}, sem cobrança.\n\n{instrucao_acesso}', '{cta_acesso}', 15),
    E('app_link', 'Seu link para entrar no {produto}', 'Aqui está, {primeiro_nome}.', 'Este é o seu link novo para entrar no **{produto}**. Ele entra uma vez só e vale por {validade_link}.\n\nSe não foi você que pediu, ignore este e-mail. Ninguém entra sem o link.', '{cta_acesso}', 15),
    E('sub_trial_end', 'Seu teste do {produto} termina em {data_limite}', '{primeiro_nome}, o teste está acabando.', 'O teste grátis do **{produto}** vai até {data_limite}. Para continuar sem perder nada, escolha o seu plano.\n\nO plano {plano} sai por **{valor}** e você pode cancelar quando quiser.', 'Escolher o plano', 17),
    E('sub_paid', 'Pagamento confirmado: {produto}', 'Tudo certo, {primeiro_nome}.', 'Recebemos o pagamento do **{produto}** (plano {plano}, {valor}).\n\nSeu acesso está garantido até {data_limite}.', 'Abrir o {produto}', 18),
    E('sub_due', 'Sua assinatura do {produto} vence em {data_limite}', '{primeiro_nome}, chegou a hora de renovar.', 'A assinatura do **{produto}** (plano {plano}, {valor}) vence em {data_limite}.\n\nO pagamento é por Pix ou cartão e leva um minuto.', 'Pagar agora', 19),
    E('sub_suspended', 'Seu acesso ao {produto} está pausado', '{primeiro_nome}, pausamos o seu acesso.', 'Não recebemos o pagamento da assinatura do **{produto}**, então o acesso está pausado. Seus dados continuam guardados.\n\nAssim que o pagamento cair, tudo volta como estava.', 'Reativar agora', 20),
    E('sub_canceled', 'Assinatura cancelada: {produto}', 'Cancelado, {primeiro_nome}.', 'Sua assinatura do **{produto}** foi cancelada. Você ainda usa até {data_limite}.\n\nSeus dados ficam guardados por 90 dias. Se quiser voltar, é só assinar de novo.', 'Ver minha assinatura', 21),
    E('launch', 'Estreou: {curso}', '{primeiro_nome}, chegou a hora.', 'Você pediu para ser avisado e o dia chegou: **{curso}** acabou de estrear no {marca}.\n\n{estreia}', '{ver_produto}', 15),
    W('student', 'wa_access', 'Dados de acesso', 'Oi, {primeiro_nome}! Aqui é do {marca}. Seu acesso está liberado.\n\nEntre por aqui: {link_acesso}\nSeu login é o e-mail {email}. {instrucao_senha}\n\nQualquer dúvida, é só responder esta mensagem.', 1),
    W('student', 'wa_inactive', 'Faz tempo que não acessa', 'Oi, {primeiro_nome}! Tudo certo? Faz {dias_sem_acessar} dias que você não entra no {marca}.\n\n{onde_parou}\n\n{link_app}', 2),
    W('student', 'wa_welcome', 'Boas-vindas', 'Oi, {primeiro_nome}! Que bom ter você no {marca}. Seu acesso a {cursos} já está liberado: {link_acesso}\n\nSe travar em qualquer coisa, me chama aqui.', 3),
    W('student', 'wa_invite_aff', 'Convite para afiliação', 'Oi, {primeiro_nome}! Você já usa o que a gente faz no {marca}. Quer ganhar comissão indicando para os amigos? O cadastro de afiliado leva um minuto: {link_afiliacao}', 4),
    W('affiliate', 'wa_aff_month', 'Resultado do mês', 'Oi, {primeiro_nome}! Seu resumo de {mes}:\n\nVendas: {vendas_mes}\nValor vendido: {valor_vendido_mes}\nComissão do mês: {comissao_mes}\nDisponível para receber: {comissao_disponivel}\nEm garantia: {comissao_a_liberar}\n\nSeu painel: {link_painel}', 1),
    W('affiliate', 'wa_aff_payout', 'Comissão disponível', 'Oi, {primeiro_nome}! Você tem {comissao_disponivel} liberado para receber. Vou pagar na chave Pix {chave_pix}. Confere se está certa?', 2),
    W('affiliate', 'wa_aff_push', 'Incentivo do ranking', 'Oi, {primeiro_nome}! Você está em {ranking_posicao} no ranking de {mes}, com {vendas_mes} vendas. Bora buscar o topo? Seu link: {link_principal}', 3),
    W('order', 'wa_order_recovery', 'Recuperar pagamento', 'Oi, {primeiro_nome}! Vi que você tentou garantir {curso} e o pagamento não foi concluído. Deixei um link para você finalizar em 1 minuto: {link_recuperacao}', 1),
    W('order', 'wa_order_access', 'Acesso da compra', 'Oi, {primeiro_nome}! Obrigado por garantir {curso}. Seu acesso: {link_acesso}\n\nQualquer dúvida, é só chamar.', 2)
  ];
  var CARD_MSG = {
    cc_rejected_insufficient_amount: 'Saldo ou limite insuficiente. Tente outro cartão ou pague com Pix.',
    cc_rejected_bad_filled_security_code: 'Código de segurança inválido. Confira e tente de novo.',
    cc_rejected_bad_filled_date: 'Data de validade inválida. Confira e tente de novo.',
    cc_rejected_bad_filled_card_number: 'Número do cartão inválido. Confira e tente de novo.',
    cc_rejected_bad_filled_other: 'Algum dado do cartão está incorreto. Confira e tente de novo.',
    cc_rejected_call_for_authorize: 'O banco pediu autorização. Ligue para o seu banco, libere a compra e tente de novo.',
    cc_rejected_card_disabled: 'Este cartão está desabilitado. Ative com o banco ou use outro cartão.',
    cc_rejected_duplicated_payment: 'Você já fez um pagamento igual há pouco. Se precisa pagar de novo, use outro cartão ou o Pix.',
    cc_rejected_high_risk: 'O pagamento foi recusado por segurança. Tente o Pix ou outro cartão.',
    cc_rejected_max_attempts: 'Você atingiu o limite de tentativas. Use outro cartão ou o Pix.',
    cc_rejected_3ds_challenge: 'A confirmação do banco não foi concluída. Tente de novo.',
    cc_rejected_card_error: 'Não deu para processar o cartão. Tente de novo ou use o Pix.',
    pending_contingency: 'Estamos processando o pagamento. A confirmação chega no seu e-mail em até 2 dias úteis.',
    pending_review_manual: 'O pagamento está em análise. A confirmação chega no seu e-mail em até 2 dias úteis.'
  };

  /* =================================================================== */
  function factory(env) {
    var memo = {};
    var cfgCache = null;

    /* ---------- utilidades ---------- */
    function now() { return env.now(); }
    function round2(n) { return Math.round((Number(n) || 0) * 100) / 100; }
    function J(s, def) { if (s && typeof s === 'object') return s; try { return s ? JSON.parse(s) : def; } catch (e) { return def; } }
    function trim(s) { return String(s == null ? '' : s).trim(); }
    function lines(s) { return String(s || '').split(/\r?\n/).map(trim).filter(Boolean); }
    function digits(s) { return String(s || '').replace(/\D/g, ''); }
    function normEmail(e) { return trim(e).toLowerCase(); }
    function validEmail(e) { return /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(e); }
    function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
    function slugify(s) {
      return String(s || '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase()
        .replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 60) || 'produto';
    }
    function rand(n, alphabet) {
      alphabet = alphabet || 'abcdefghijkmnpqrstuvwxyz23456789';
      var out = '', pool = '';
      while (out.length < n) {
        if (!pool.length) pool = env.uuid().replace(/-/g, '');
        var byte = parseInt(pool.slice(0, 2), 16); pool = pool.slice(2);
        if (isNaN(byte)) continue;
        out += alphabet[byte % alphabet.length];
      }
      return out;
    }
    function err(msg, code, data) { var e = new Error(msg); e.code = code || 'VALIDATION'; e.isPublic = true; e.data = data; return e; }
    function need(cond, msg, code) { if (!cond) throw err(msg, code); }
    function pad(n) { return (n < 10 ? '0' : '') + n; }
    function br(ts) { return new Date(Number(ts) - 3 * 3600e3); } // Brasil (-03:00, sem horário de verão)
    function dayKey(ts) { return br(ts).toISOString().slice(0, 10); }
    function fmtDate(ts) { var d = br(ts); return pad(d.getUTCDate()) + '/' + pad(d.getUTCMonth() + 1) + '/' + d.getUTCFullYear(); }
    function fmtDateTime(ts) { var d = br(ts); return fmtDate(ts) + ' ' + pad(d.getUTCHours()) + ':' + pad(d.getUTCMinutes()); }
    var MONTHS = ['jan', 'fev', 'mar', 'abr', 'mai', 'jun', 'jul', 'ago', 'set', 'out', 'nov', 'dez'];
    function dayLabel(key) { var p = key.split('-'); return Number(p[2]) + ' ' + MONTHS[Number(p[1]) - 1]; }
    function money(v) {
      v = round2(v); var neg = v < 0; v = Math.abs(v);
      var s = v.toFixed(2).split('.'); s[0] = s[0].replace(/\B(?=(\d{3})+(?!\d))/g, '.');
      return (neg ? '-' : '') + 'R$ ' + s[0] + ',' + s[1];
    }
    function pl(n, one, many) { return n + ' ' + (Number(n) === 1 ? one : many); }
    function firstName(n) { return trim(n).split(/\s+/)[0] || ''; }
    function maskName(n) { var p = trim(n).split(/\s+/); return p[0] + (p.length > 1 ? ' ' + p[p.length - 1][0] + '.' : ''); }
    function maskEmail(e) { var p = String(e || '').split('@'); return p.length < 2 ? e : p[0].slice(0, 2) + '***@' + p[1]; }
    function byOrder(a, b) { return (a.order - b.order) || (a.created_at - b.created_at); }
    function clamp(n, a, b) { n = Number(n); if (isNaN(n)) n = a; return Math.max(a, Math.min(b, n)); }
    function safe(fn, where) { try { return fn(); } catch (e) { env.log('error', where || 'safe', String(e && e.message || e), {}); return null; } }

    /* ---------- configuração ---------- */
    function cfg() {
      if (cfgCache) return cfgCache;
      var raw = env.config() || {}, out = {};
      Object.keys(DEFAULT_CONFIG).forEach(function (k) {
        var d = DEFAULT_CONFIG[k], v = raw[k];
        if (v === undefined || v === null || v === '') { out[k] = d; return; }
        if (typeof d === 'number') { var n = Number(String(v).replace(',', '.')); out[k] = isNaN(n) ? d : n; }
        else if (typeof d === 'boolean') out[k] = v === true || v === 'TRUE' || v === 'true' || v === 1 || v === '1' || v === 'sim';
        else out[k] = String(v);
      });
      cfgCache = out;
      return out;
    }
    function siteUrl() {
      var s = cfg().site_url || (env.siteUrl ? env.siteUrl() : '');
      return s ? s.replace(/\/?$/, '/') : '';
    }
    /* ---------- áreas: Jogos, Cursos, Sistemas e Apps, Livros ----------
       Cada área tem a sua cara e o seu endereço; por trás é a mesma conta e o mesmo cadastro. */
    var AREAS = { cursos: 'BRASA Cursos', jogos: 'BRASA Jogos', apps: 'BRASA Sistemas e Apps', livros: 'BRASA Livros' };
    var AREA_PAGE = { cursos: 'index.html', jogos: 'jogos.html', apps: 'apps.html', livros: 'livros.html' };
    var curArea = '';
    function areaKey(a) { a = String(a || '').toLowerCase(); return Object.prototype.hasOwnProperty.call(AREAS, a) ? a : ''; }
    function areaOfCourse(c) { var k = c && c.kind; return k === 'game' ? 'jogos' : (k === 'system' || k === 'app') ? 'apps' : k === 'book' ? 'livros' : 'cursos'; }
    function areaBrand(a) { return AREAS[areaKey(a)] || cfg().brand_name; }
    // a frase da marca (Configurações) é a dos cursos; cada outra área tem a sua, e o Brasa inteiro tem esta
    var BRAND_ALL = 'Jogos, cursos, livros e sistemas feitos no Brasil';
    var AREA_TAGLINE = { jogos: 'Jogos para o navegador do computador e do celular', apps: 'Sistemas e apps prontos para o seu negócio', livros: 'Romances com suspense e livros práticos' };
    function areaTagline(a) { a = areaKey(a); return AREA_TAGLINE[a] || (a ? cfg().brand_tagline : BRAND_ALL); }
    // livros.html é só vitrine (não tem login): quem precisa criar a senha entra pela casa principal
    function entryArea(a) { a = areaKey(a) || 'cursos'; return a === 'livros' ? 'cursos' : a; }
    // endereço do produto na área dele; "owned" leva para a biblioteca de quem já tem
    function productUrl(c, owned) {
      var a = areaOfCourse(c), home = areaUrl(a);
      return a === 'livros' ? home : home + (a === 'cursos' ? '#/curso/' : owned ? '#/biblioteca/' : '#/jogo/') + encodeURIComponent(c.slug);
    }
    // com domínio próprio cada área vira subdomínio (jogos.dominio); sem ele, a página da área
    function areaUrl(a) {
      a = areaKey(a) || 'cursos';
      var s = siteUrl(), m = s.match(/^https:\/\/(?:www\.)?([^\/]+)\/$/);
      if (m && m[1].indexOf('.') > 0 && !/localhost|github\.io|pages\.dev|workers\.dev/.test(m[1])) return 'https://' + a + '.' + m[1] + '/';
      return s + AREA_PAGE[a];
    }
    // página solta (obrigado.html) no endereço da área: a pessoa volta para onde comprou, com a conta dela já aberta
    function areaPage(a, file) { return areaUrl(a).replace(/[^\/]*$/, '') + file; }
    function withArea(a, fn) { var old = curArea; curArea = areaKey(a); try { return fn(); } finally { curArea = old; } }
    // anota a área na conta; devolve true quando a pessoa já tinha conta em outra área
    function markArea(u, a) {
      a = areaKey(a); if (!u || !a) return false;
      var cur = splitList(u.areas), prev = cur.length ? cur : ['cursos'];
      if (prev.indexOf(a) > -1) { if (!cur.length) T('Users').update(u.id, { areas: prev.join(',') }); return false; }
      T('Users').update(u.id, { areas: prev.concat(a).join(',') });
      return true;
    }
    function apiUrl() { return cfg().api_url || (env.apiUrl ? env.apiUrl() : ''); }
    function webhookUrl(kind) { var a = apiUrl(); return a ? a + (a.indexOf('?') > -1 ? '&' : '?') + 'hook=' + (kind || 'mp') : ''; }

    /* ---------- quem cobra ---------- */
    function payProvider() { return cfg().pay_provider === 'mercadopago' ? 'mercadopago' : 'infinitepay'; }
    function payName(p) { return (PROVIDERS[p || payProvider()] || PROVIDERS.mercadopago).name; }
    function payReady() { return !!env.secret(PROVIDERS[payProvider()].secret); }
    /** Máximo de parcelas para mostrar. Na InfinitePay quem define é a página deles: até 12x, com parcela de no mínimo R$ 1,00. */
    function instMax(c, price) {
      var n = Number(c && c.max_installments) || cfg().max_installments;
      if (!(n > 1)) return 1;
      return payProvider() === 'infinitepay' ? Math.max(1, Math.min(12, Math.floor(Number(price == null ? c && c.price : price) || 0))) : n;
    }

    /* ---------- tabelas ---------- */
    function T(name) {
      var cols = SCHEMA[name];
      var has = {}; cols.forEach(function (c) { has[c] = 1; });
      function norm(r) {
        var o = {};
        for (var i = 0; i < cols.length; i++) {
          var k = cols[i], v = r[k];
          if (NUM[k]) { v = (v === '' || v == null) ? 0 : (v instanceof Date ? v.getTime() : Number(v)); if (isNaN(v)) v = 0; }
          else if (BOOL[k]) v = v === true || v === 'TRUE' || v === 'true' || v === 1 || v === '1';
          else v = v == null ? '' : (v instanceof Date ? String(v.getTime()) : String(v));
          o[k] = v;
        }
        return o;
      }
      function clean(o) {
        var out = {};
        cols.forEach(function (k) {
          var v = o[k];
          if (NUM[k]) out[k] = (v === '' || v == null || isNaN(Number(v))) ? 0 : Number(v);
          else if (BOOL[k]) out[k] = v === true || v === 'TRUE' || v === 'true' || v === 1 || v === '1';
          else out[k] = v == null ? '' : (typeof v === 'object' ? JSON.stringify(v) : String(v));
        });
        return out;
      }
      function invalidate() { delete memo[name]; if (name === 'Courses' || name === 'Seasons' || name === 'Lessons') { delete memo.__idx; safe(function () { if (env.cache) env.cache.put('catver', String(now()), 21600); }); } }
      var api = {
        all: function () { if (!memo[name]) memo[name] = env.db.rows(name).map(norm); return memo[name].map(function (r) { return Object.assign({}, r); }); },
        where: function (fn) { return api.all().filter(fn); },
        find: function (fn) { var a = api.all(); for (var i = 0; i < a.length; i++) if (fn(a[i])) return a[i]; return null; },
        get: function (id) { if (!id) return null; id = String(id); return api.find(function (r) { return r.id === id; }); },
        insert: function (o) {
          var r = Object.assign({}, o);
          if (has.id && !r.id) r.id = ID_PREFIX[name] + '_' + rand(name === 'Orders' || name === 'Users' ? 16 : 12);
          if (has.created_at && !r.created_at) r.created_at = now();
          if (has.updated_at) r.updated_at = now();
          if (has.ts && !r.ts) r.ts = now();
          r = clean(r);
          env.db.insert(name, r);
          invalidate();
          return norm(r);
        },
        // várias linhas de uma vez (na planilha vira uma única escrita)
        insertMany: function (list) {
          var out = (list || []).map(function (o) {
            var r = Object.assign({}, o);
            if (has.id && !r.id) r.id = ID_PREFIX[name] + '_' + rand(12);
            if (has.created_at && !r.created_at) r.created_at = now();
            if (has.updated_at) r.updated_at = now();
            return clean(r);
          });
          if (!out.length) return [];
          if (env.db.insertMany) env.db.insertMany(name, out); else out.forEach(function (r) { env.db.insert(name, r); });
          invalidate();
          return out.map(norm);
        },
        update: function (id, patch) {
          var cur = api.get(id); if (!cur) return null;
          var r = Object.assign(cur, patch);
          if (has.updated_at) r.updated_at = now();
          r = clean(r);
          env.db.update(name, String(id), r);
          invalidate();
          return norm(r);
        },
        remove: function (id) { env.db.remove(name, String(id)); invalidate(); }
      };
      return api;
    }

    /* ---------- índice do catálogo ---------- */
    function idx() {
      if (memo.__idx) return memo.__idx;
      var courses = T('Courses').all(), seasons = T('Seasons').all().sort(byOrder), lessons = T('Lessons').all().sort(byOrder);
      var I = { courses: courses, byId: {}, bySlug: {}, seasonsOf: {}, lessonsOf: {}, seasonById: {}, lessonById: {}, seq: {} };
      courses.forEach(function (c) { I.byId[c.id] = c; I.bySlug[c.slug] = c; I.seasonsOf[c.id] = []; I.seq[c.id] = []; });
      seasons.forEach(function (s) { I.seasonById[s.id] = s; I.lessonsOf[s.id] = []; if (I.seasonsOf[s.course_id]) I.seasonsOf[s.course_id].push(s); });
      lessons.forEach(function (l) { if (I.lessonsOf[l.season_id]) { I.lessonsOf[l.season_id].push(l); I.lessonById[l.id] = l; } });
      courses.forEach(function (c) {
        I.seasonsOf[c.id].forEach(function (s, si) {
          I.lessonsOf[s.id].forEach(function (l, li) { l.label = 'T' + (si + 1) + ':E' + (li + 1); l.season_n = si + 1; l.ep = li + 1; I.seq[c.id].push(l); });
        });
      });
      memo.__idx = I;
      return I;
    }
    function statsOf(c, I) {
      var seq = I.seq[c.id] || [], min = 0;
      seq.forEach(function (l) { min += l.duration_min || 0; });
      return { seasons: (I.seasonsOf[c.id] || []).length, lessons: seq.length, minutes: min };
    }
    function parseBonuses(t) {
      return lines(t).map(function (ln) {
        var p = ln.split('|').map(trim);
        return { title: p[0] || '', text: p[1] || '', value: p[2] ? Number(String(p[2]).replace(/[^\d,.]/g, '').replace(/\./g, '').replace(',', '.')) || 0 : 0 };
      }).filter(function (b) { return b.title; });
    }
    function splitList(s) { return String(s || '').split(',').map(trim).filter(Boolean); }

    // visão pública do curso (sem links de vídeo nem materiais)
    function coursePub(c, I, opt) {
      opt = opt || {};
      var o = {
        id: c.id, slug: c.slug, status: c.status, title: c.title, subtitle: c.subtitle, category: c.category,
        tags: splitList(c.tags), level: c.level, short_desc: c.short_desc, description: c.description,
        banner: c.banner, poster: c.poster, logo: c.logo, show_title: c.show_title, trailer: c.trailer,
        color: c.color === '' ? '' : Number(c.color),
        instructor: { name: c.instructor_name, bio: c.instructor_bio, photo: c.instructor_photo },
        price: c.price, anchor_price: c.anchor_price, max_installments: instMax(c),
        methods: splitList(c.methods || 'pix,card'), checkout_url: c.checkout_url, guarantee_days: c.guarantee_days,
        access_days: c.access_days, featured: c.featured, order: c.order, created_at: c.created_at, updated_at: c.updated_at,
        scarcity_until: c.scarcity_until, support_url: c.support_url,
        aff_enabled: c.aff_enabled, aff_commission: c.aff_commission,
        stats: statsOf(c, I), bump: bumpOf(c, I), kind: c.kind || ''
      };
      if (c.kind === 'game' || c.kind === 'system' || c.kind === 'app') {
        o.gallery = lines(c.gallery); o.demo_url = c.demo_url || ''; o.developer = c.developer || ''; o.languages = splitList(c.languages);
        o.released_at = c.released_at || 0; o.playable = !!c.game_url;
        if (c.billing === 'subscription') { o.billing = 'subscription'; o.plans = plansOf(c); o.trial_days = Number(c.trial_days) || 14; }
      }
      if (opt.marketing) {
        o.promise = c.promise; o.audience = lines(c.audience); o.pains = lines(c.pains); o.benefits = lines(c.benefits);
        o.bonuses = parseBonuses(c.bonuses); o.faq = J(c.faq, []); o.testimonials = J(c.testimonials, []); o.cta_text = c.cta_text;
      }
      if (opt.seasons !== false) {
        o.seasons = (I.seasonsOf[c.id] || []).map(function (s, si) {
          return {
            id: s.id, n: si + 1, title: s.title, description: s.description, order: s.order,
            release_mode: s.release_mode || 'now', release_days: s.release_days, release_at: s.release_at,
            lessons: (I.lessonsOf[s.id] || []).map(function (l) {
              return { id: l.id, title: l.title, description: l.description, duration_min: l.duration_min, free_preview: l.free_preview, order: l.order, thumb: l.thumb, label: l.label, created_at: l.created_at };
            })
          };
        });
      }
      return o;
    }

    /* ---------- usuários, senhas e sessão ---------- */
    function pepper() {
      var s = env.secret('TOKEN_SECRET');
      if (!s) { s = rand(48); env.setSecret('TOKEN_SECRET', s); }
      return s;
    }
    function hashPw(pw, salt) {
      var h = env.sha256(salt + '::' + pw + '::' + pepper());
      for (var i = 0; i < 120; i++) h = env.sha256(h + ':' + salt);
      return h;
    }
    function tokenKey(u) { return String(u.pass_hash || u.salt || '').slice(0, 10); }
    function makeToken(u, days) {
      var b = env.b64enc(JSON.stringify({ u: u.id, k: tokenKey(u), e: now() + (days || 30) * DAY }));
      return b + '.' + env.hmac(b, pepper()).slice(0, 40);
    }
    function readToken(t) {
      if (!t) return null;
      var p = String(t).split('.');
      if (p.length !== 2 || env.hmac(p[0], pepper()).slice(0, 40) !== p[1]) return null;
      var o = J(env.b64dec(p[0]), null);
      if (!o || !o.e || o.e < now()) return null;
      return o;
    }
    function hasRole(u, r) { return (',' + (u.roles || '') + ',').indexOf(',' + r + ',') > -1; }
    function withRole(u, r) { return hasRole(u, r) ? u.roles : (u.roles ? u.roles + ',' + r : r); }
    function userFromToken(t) {
      var p = readToken(t); if (!p) return null;
      var u = T('Users').get(p.u);
      if (!u || u.status === 'blocked' || tokenKey(u) !== p.k) return null;
      return u;
    }
    function auth(req, role) {
      var u = userFromToken(req.token);
      if (!u) throw err('Sua sessão expirou. Entre de novo.', 'AUTH');
      if (role && !hasRole(u, role)) throw err(role === 'admin' ? 'Esta área é só para administradores.' : role === 'affiliate' ? 'Esta conta ainda não participa do programa de afiliados.' : 'Você não tem permissão para isso.', role === 'affiliate' ? 'NOT_AFFILIATE' : 'FORBIDDEN');
      if (now() - (u.last_seen || 0) > 10 * 60000) { safe(function () { T('Users').update(u.id, { last_seen: now() }); }); u.last_seen = now(); }
      return u;
    }
    function xpFor(level) { var n = level - 1; return 60 * n * n + 40 * n; }
    function levelOf(xp) { var L = 1; while (L < 99 && xpFor(L + 1) <= xp) L++; return L; }
    function rankOf(level) { var r = RANKS[0].name; RANKS.forEach(function (x) { if (level >= x.min) r = x.name; }); return r; }
    function list(u) { return splitList(u.my_list); }
    function badgesOf(u) { return splitList(u.badges); }
    function publicUser(u) {
      var lv = levelOf(u.xp || 0);
      return {
        id: u.id, name: u.name, email: u.email, phone: u.phone, avatar: u.avatar, avatar_color: u.avatar_color === '' ? '' : Number(u.avatar_color),
        roles: splitList(u.roles), status: u.status, xp: u.xp || 0, level: lv, rank: rankOf(lv),
        level_floor: xpFor(lv), next_xp: xpFor(lv + 1), streak: u.streak || 0, streak_day: u.streak_day,
        badges: badgesOf(u), my_list: list(u), aff_code: u.aff_code, pix_key: u.pix_key, instagram: u.instagram,
        created_at: u.created_at, has_password: !!u.pass_hash, areas: splitList(u.areas)
      };
    }
    function findUserByEmail(email) { email = normEmail(email); return T('Users').find(function (u) { return u.email === email; }); }
    function uniqueAffCode(name) {
      var base = slugify(firstName(name)).replace(/-/g, '').toUpperCase().slice(0, 6) || 'AFI';
      var code = base, i = 0;
      while (T('Users').find(function (u) { return u.aff_code === code; })) { i++; code = base + (i < 10 ? rand(2, '0123456789') : rand(3, '0123456789')); }
      return code;
    }
    function rateLimit(key, max, sec) {
      if (!env.cache) return;
      var n = Number(env.cache.get(key) || 0);
      if (n >= max) throw err('Muitas tentativas. Espere alguns minutos e tente de novo.', 'RATE');
      env.cache.put(key, String(n + 1), sec);
    }

    /* ---------- matrículas e progresso ---------- */
    function activeEnrollment(e) { return e && e.status === 'active' && (!e.expires_at || e.expires_at > now()); }
    function enrollMap(userId) {
      var m = {};
      T('Enrollments').where(function (e) { return e.user_id === userId; }).forEach(function (e) { if (activeEnrollment(e)) m[e.course_id] = e; });
      return m;
    }
    function owns(userId, courseId) { var m = enrollMap(userId); return m[courseId] || null; }
    function seasonOpensAt(s, en) {
      if (!en) return 0;
      if (s.release_mode === 'days' && s.release_days > 0) return en.created_at + s.release_days * DAY;
      if (s.release_mode === 'date' && s.release_at) return s.release_at;
      return 0;
    }
    function progressRows(userId) { return T('Progress').where(function (p) { return p.user_id === userId; }); }
    function courseProgress(c, I, rows) {
      var seq = I.seq[c.id] || [], done = {}, last = null, total = seq.length, n = 0;
      rows.forEach(function (p) {
        if (p.course_id !== c.id) return;
        if (p.status === 'done') done[p.lesson_id] = 1;
        if (!last || p.updated_at > last.updated_at) last = p;
      });
      seq.forEach(function (l) { if (done[l.id]) n++; });
      var nextL = null;
      if (last) {
        var li = -1; seq.forEach(function (l, i) { if (l.id === last.lesson_id) li = i; });
        if (li > -1 && !done[seq[li].id]) nextL = seq[li];
        else for (var i = li + 1; i < seq.length; i++) { if (!done[seq[i].id]) { nextL = seq[i]; break; } }
      }
      if (!nextL) for (var j = 0; j < seq.length; j++) { if (!done[seq[j].id]) { nextL = seq[j]; break; } }
      var lastLesson = last ? I.lessonById[last.lesson_id] : null;
      return {
        done: n, total: total, pct: total ? Math.round(n / total * 100) : 0,
        last_at: last ? last.updated_at : 0, last_lesson_id: last ? last.lesson_id : '',
        next_lesson_id: nextL ? nextL.id : (seq[0] ? seq[0].id : ''), next_label: nextL ? nextL.label : '', next_title: nextL ? nextL.title : '',
        last_position: last && lastLesson && !done[last.lesson_id] ? last.position : 0,
        last_pct: last && lastLesson && lastLesson.duration_min && !done[last.lesson_id] ? Math.min(100, Math.round(last.position / (lastLesson.duration_min * 60) * 100)) : 0
      };
    }
    function grant(user, course, source, orderId, days) {
      var exp = days ? now() + days * DAY : (course.access_days ? now() + course.access_days * DAY : 0);
      var e = T('Enrollments').find(function (x) { return x.user_id === user.id && x.course_id === course.id; });
      if (e) return T('Enrollments').update(e.id, { status: 'active', expires_at: exp, order_id: orderId || e.order_id, source: source || e.source });
      return T('Enrollments').insert({ user_id: user.id, course_id: course.id, expires_at: exp, source: source || 'manual', order_id: orderId || '', status: 'active' });
    }
    function certificateFor(u, c, I) {
      var cert = T('Certificates').find(function (x) { return x.user_id === u.id && x.course_id === c.id; });
      if (cert) return cert;
      var st = statsOf(c, I);
      return T('Certificates').insert({ code: rand(8, 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'), user_id: u.id, course_id: c.id, name: u.name, course_title: c.title, hours: Math.max(1, Math.round(st.minutes / 60 * 10) / 10) });
    }

    /* ---------- runas (conquistas) ---------- */
    function evalBadges(u, ctx) {
      var have = {}; badgesOf(u).forEach(function (b) { have[b] = 1; });
      var rows = ctx.rows || progressRows(u.id), doneRows = rows.filter(function (p) { return p.status === 'done'; });
      var today = dayKey(now()), fresh = [];
      var certs = T('Certificates').where(function (x) { return x.user_id === u.id; }).length;
      var ens = Object.keys(enrollMap(u.id));
      var purchased = T('Enrollments').where(function (e) { return e.user_id === u.id && e.source === 'purchase'; }).length;
      var rules = {
        'primeiro-passo': doneRows.length >= 1,
        'investidor': purchased >= 1,
        'maratona': doneRows.filter(function (p) { return dayKey(p.completed_at) === today; }).length >= 5,
        'coruja': !!ctx.justCompleted && br(now()).getUTCHours() < 5,
        'chama': (ctx.streak || u.streak || 0) >= 7,
        'escriba': rows.filter(function (p) { return trim(p.note); }).length >= 5,
        'conquista': certs >= 1,
        'veterano': doneRows.length >= 50,
        'colheita': certs >= 3,
        'colecionador': ens.length >= 3
      };
      BADGES.forEach(function (b) { if (rules[b.id] && !have[b.id]) { fresh.push(b.id); have[b.id] = 1; } });
      return { all: Object.keys(have), fresh: fresh };
    }
    function badgeObjs(ids) { return BADGES.filter(function (b) { return ids.indexOf(b.id) > -1; }); }

    /* ---------- e-mails ---------- */
    function mailLayout(title, body, cta) {
      var c = cfg(), brand = esc(curArea ? areaBrand(curArea) : c.brand_name);
      return '<div style="background:#100b07;padding:32px 14px;font-family:Arial,Helvetica,sans-serif;color:#f0e6d2">' +
        '<div style="max-width:540px;margin:0 auto;background:#18110b;border:1px solid #3a2817;border-radius:8px;padding:28px 26px">' +
        '<div style="font-family:Impact,\'Arial Narrow\',Arial,sans-serif;font-size:30px;letter-spacing:4px;color:#e2a72e">' + brand + '</div>' +
        '<h1 style="font-size:22px;line-height:1.25;color:#f0e6d2;margin:22px 0 12px;font-weight:bold">' + esc(title) + '</h1>' +
        '<div style="font-size:15px;line-height:1.65;color:#d9ccb4">' + body + '</div>' +
        (cta ? '<p style="margin:26px 0 10px"><a href="' + esc(cta.url) + '" style="display:inline-block;background:#e2a72e;color:#1a1206;padding:14px 24px;text-decoration:none;font-weight:bold;letter-spacing:1px;border-radius:3px;text-transform:uppercase;font-size:14px">' + esc(cta.label) + '</a></p>' +
          '<p style="font-size:12px;color:#84725c;word-break:break-all">Se o botão não abrir, copie este endereço: ' + esc(cta.url) + '</p>' : '') +
        '</div><p style="text-align:center;font-size:12px;color:#84725c;margin-top:16px">' + brand +
        (c.support_whatsapp ? ' · WhatsApp ' + esc(c.support_whatsapp) : '') + (c.support_email ? ' · ' + esc(c.support_email) : '') + '</p></div>';
    }
    function send(to, subject, html, meta) {
      if (!to) return false;
      meta = meta || {};
      var status = 'sent', error = '';
      try { env.mail(to, subject, html, curArea ? areaBrand(curArea) : ''); }
      catch (e) { status = 'failed'; error = String((e && e.message) || e).slice(0, 300); env.log('error', 'email', error, { to: to, key: meta.key || '' }); }
      safe(function () { T('Emails').insert({ to: to, user_id: meta.user_id || '', key: meta.key || '', subject: String(subject).slice(0, 200), status: status, error: error }); }, 'email-log');
      return status === 'sent';
    }
    function codeHtml(code) { return '<div style="font-size:34px;letter-spacing:10px;color:#e2a72e;font-weight:bold;margin:6px 0">' + esc(code) + '</div>'; }
    function cardMode() { var c = cfg(); return payProvider() === 'mercadopago' && c.mp_public_key && c.card_mode !== 'redirect' ? 'transparent' : 'redirect'; }
    function adminEmail() {
      var c = cfg(); if (c.admin_email) return c.admin_email;
      var a = T('Users').find(function (u) { return hasRole(u, 'admin'); });
      return a ? a.email : '';
    }
    function sendWelcome(u, course, order) {
      var first = !u.pass_hash, area = areaOfCourse(course), w = wordsOf(course), app = area === 'apps';
      if (first && !u.first_token) u = T('Users').update(u.id, { first_token: rand(32) });
      var url = first ? areaUrl(entryArea(area)) + '?primeiro=' + u.first_token : productUrl(course, true);
      return withArea(area, function () {
      // sistema por assinatura: o botão abre o próprio sistema, já na conta (ou na tela de criar a senha)
      if (app && course.billing === 'subscription' && course.game_url) {
        var en = owns(u.id, course.id);
        return sendTpl('sub_courtesy', u.email, {
          nome: u.name, primeiro_nome: firstName(u.name), produto: course.title,
          prazo: en && en.expires_at ? 'até ' + fmtDate(en.expires_at) : 'sem prazo para acabar',
          instrucao_acesso: (first ? 'O botão abaixo abre o sistema e pede só para você criar a sua senha.' : 'O botão abaixo já abre o sistema com a sua conta.') + ' Ele entra uma vez só e vale por ' + linkLife(u) + '; depois disso, é só usar o seu e-mail e a sua senha.',
          cta_acesso: (first ? 'Criar senha e abrir o ' : 'Abrir o ') + course.title
        }, appLink(u, course), u.id);
      }
      if (app && course.game_url && !first) url = course.game_url;
      var items = [course.title];
      if (order && order.bump_title) items.push(order.bump_title);
      sendTpl('welcome', u.email, {
        nome: u.name, primeiro_nome: firstName(u.name), email: u.email, curso: course.title,
        confirmacao: order && order.amount > 0 ? 'Pagamento confirmado.' : 'Tudo certo.', onde_fica: w.kept,
        itens: items.map(function (t) { return '**' + t + '**'; }).join('\n'),
        instrucao_acesso: first ? 'No primeiro acesso você cria a sua senha. Leva menos de um minuto.' : 'Entre com o seu e-mail e a senha de sempre.',
        // sistema sem endereço próprio: o botão leva à página dele na conta, não ao sistema
        cta_acesso: app && !course.game_url ? (first ? 'Criar senha e ver o acesso' : 'Ver o acesso') : first ? w.first : w.open
      }, url, u.id);
      });
    }

    /* ---------- o que o cadastro do produto já diz ---------- */
    /** Descrição separada em texto corrido e lista ("- item"). Títulos soltos ("O que muda:") e o link da demonstração ficam de fora. */
    function descParts(c) {
      var out = { text: [], items: [] };
      lines(c.description).forEach(function (l) {
        if (/^[-•*]\s+/.test(l)) out.items.push(l.replace(/^[-•*]\s+/, '').replace(/[.;]$/, ''));
        else if (!/:$/.test(l) && !/^veja a demonstra/i.test(l)) out.text.push(l);
      });
      return out;
    }
    /** Onde o jogo roda, pelas etiquetas "Para PC" e "Para Android" (as mesmas que a loja lê). */
    function runsOn(c) {
      if (c.kind !== 'game') return '';
      var t = splitList(c.tags).map(slugify), pc = t.indexOf('para-pc') > -1, an = t.indexOf('para-android') > -1;
      if (!pc && t.indexOf('realidade-aumentada') > -1) return 'Abre no navegador do celular e usa a câmera, sem instalar nada';
      return pc ? (an ? 'Para baixar no Windows e no Android' : 'Para baixar no computador com Windows') : 'Abre no navegador do computador e do celular, sem instalar nada';
    }
    /** Formas de pagamento por extenso. Na InfinitePay o cartão está sempre ligado; o Pix depende do produto. */
    function payWays(c) {
      var m = splitList(c.methods || 'pix,card'), n = instMax(c), pix = m.indexOf('pix') > -1, card = m.indexOf('card') > -1 || payProvider() === 'infinitepay';
      var cc = 'cartão de crédito' + (n > 1 ? ' em até ' + n + 'x' : '');
      return pix && card ? 'Pix ou ' + cc : pix ? 'Pix' : cc.charAt(0).toUpperCase() + cc.slice(1);
    }

    /* ---------- landing page: modelo e IA ---------- */
    /** Página de vendas de jogo, sistema, app ou livro. Usa só o que está no cadastro (descrição, benefícios,
        perguntas): nada de temporada, aula ou certificado, e nenhuma dor ou público inventado. */
    function lpTemplateStore(c, I) {
      var w = wordsOf(c), st = statsOf(c, I), d = descParts(c), game = w === WORDS.jogo, book = w === WORDS.livro;
      var sub = c.billing === 'subscription', free = !(c.price > 0), g = c.guarantee_days || 0, trial = Number(c.trial_days) || 14, runs = runsOn(c);
      var promise = trim(c.promise) || trim(c.subtitle) || c.title, bon = parseBonuses(c.bonuses), faq = J(c.faq, []), pains = lines(c.pains), O = 'o ' + w.noun;
      var cta = trim(c.cta_text) || (sub ? 'Começar o teste grátis' : free ? w.free : w.get);
      var days = c.access_days ? 'Acesso por ' + pl(c.access_days, 'dia', 'dias') : '';
      var pillars = lines(c.benefits).slice(0, 6).map(function (b) { var p = b.split(/:\s+|\s[—–-]\s/); return p.length > 1 && p[0].length <= 40 ? { title: p[0], text: p.slice(1).join(' ') } : { title: '', text: b }; });
      var base = [];
      if (runs) base.push(runs);
      if (st.lessons) base.push(pl(st.lessons, 'aula curta', 'aulas curtas') + ' de configuração e uso');
      base.push(sub ? 'Você entra com a sua conta BRASA' : 'Fica guardado ' + w.kept + ', na sua conta BRASA');
      base.push(sub ? 'Sem fidelidade: você cancela quando quiser' : free ? 'Grátis, sem cartão' : days || 'Pagamento único, sem mensalidade');
      var q;
      if (sub) q = [
        { q: 'Como funciona o teste grátis?', a: 'Você usa ' + O + ' por ' + trial + ' dias, sem cartão. Gostou, escolhe um plano. Não gostou, é só parar de usar.' },
        { q: 'Preciso instalar alguma coisa?', a: 'Não. Você entra com a sua conta BRASA e usa no navegador do computador ou do celular.' },
        { q: 'Como eu pago depois do teste?', a: 'Por Pix ou cartão, todo mês ou uma vez por ano. O botão de pagar fica na sua assinatura e também vai por e-mail.' },
        { q: 'Posso cancelar?', a: 'Quando quiser, direto na sua conta. Não tem fidelidade.' }
      ];
      else if (free) q = [
        game ? { q: 'Preciso pagar alguma coisa?', a: 'Não. O jogo é grátis e não pede cartão.' } : { q: 'Preciso pagar para começar?', a: 'Não. Você entra grátis com a sua conta BRASA, sem cartão.' },
        game ? { q: 'Onde eu jogo?', a: runs + '.' } : null,
        game && c.demo_url ? { q: 'Preciso ter conta?', a: 'Não. O jogo abre direto. Com a conta BRASA, que também é grátis, ele fica guardado na sua biblioteca.' } : { q: 'Preciso ter conta?', a: 'Sim, e ela é grátis. A mesma conta vale para tudo no BRASA.' }
      ];
      else q = [
        { q: 'Como recebo o acesso?', a: 'Assim que o pagamento é confirmado, ' + O + ' fica ' + w.kept + ' e você recebe um e-mail com o acesso.' },
        { q: 'Por quanto tempo é meu?', a: days ? days + ', a partir da compra.' : 'Sem prazo. É um pagamento só, e ' + O + ' fica na sua conta.' },
        game ? { q: 'Onde eu jogo?', a: runs + '.' } : null,
        { q: 'Quais as formas de pagamento?', a: payWays(c) + '.' },
        g ? { q: 'E se eu não gostar?', a: 'Você tem ' + pl(g, 'dia', 'dias') + ' de garantia. Pediu, devolvemos.' } : null
      ];
      var text = d.text.slice(0, 4).join('\n\n');
      return {
        seo: { title: (c.seo_title || c.title + ' | ' + areaBrand(areaOfCourse(c))).slice(0, 70), description: (c.seo_desc || c.short_desc || promise).slice(0, 160) },
        hero: {
          kicker: promise === c.title ? w.kicker : c.title, headline: promise, subheadline: c.short_desc || '', cta: cta,
          note: sub ? 'Teste grátis por ' + trial + ' dias, sem cartão' : free ? 'Grátis, sem cartão' : (g ? pl(g, 'dia', 'dias') + ' de garantia · ' : '') + (days || 'Pagamento único')
        },
        pain: { title: pains.length ? 'Se você chegou até aqui, talvez seja porque…' : '', items: pains },
        promise: { title: text || pillars.length ? 'Sobre ' + O : '', text: text, pillars: pillars },
        modules: { title: st.lessons ? 'Aulas de configuração e uso' : '', intro: st.lessons ? pl(st.lessons, 'aula curta', 'aulas curtas') + ' para colocar ' + O + ' no ar e usar no dia a dia.' : '' },
        audience: { title: 'Para quem é', for: lines(c.audience), not_for: [] },
        instructor: { title: c.instructor_bio && c.instructor_name ? 'Quem fez: ' + c.instructor_name : '', text: c.instructor_bio || '' },
        bonuses: { title: bon.length ? 'Bônus inclusos' : '', items: bon },
        offer: {
          title: book ? 'O que você leva' : 'O que vem no ' + w.noun, bullets: d.items.slice(0, 8 - base.length).concat(base, bon.map(function (b) { return 'Bônus: ' + b.title; })), cta: cta,
          urgency: c.scarcity_until && c.scarcity_until > now() ? 'Condição especial válida até ' + fmtDate(c.scarcity_until) + '.' : ''
        },
        guarantee: { title: pl(g || 7, 'dia', 'dias') + ' de garantia', text: (game ? 'Jogue à vontade.' : book ? 'Leia no seu ritmo.' : 'Use no seu dia a dia.') + ' Se em até ' + pl(g || 7, 'dia', 'dias') + ' você achar que não é para você, devolvemos 100% do valor, sem perguntas.' },
        faq: faq.length ? faq : q.filter(Boolean),
        final_cta: { title: game ? 'Pronto para jogar?' : book ? 'Comece a ler hoje' : 'Comece a usar hoje', text: promise, cta: cta },
        meta: { source: 'template', generated_at: now() }
      };
    }
    function lpTemplate(c, I) {
      if (KIND_WORD[c.kind]) return lpTemplateStore(c, I);
      var st = statsOf(c, I), brand = cfg().brand_name, free = !(c.price > 0), has = st.lessons > 0;
      var pains = lines(c.pains), benefits = lines(c.benefits), aud = lines(c.audience), bon = parseBonuses(c.bonuses), faq = J(c.faq, []);
      var promise = trim(c.promise) || trim(c.subtitle) || c.title;
      var hours = Math.max(1, Math.round(st.minutes / 60));
      var access = c.access_days ? 'Acesso por ' + pl(c.access_days, 'dia', 'dias') : 'Acesso vitalício';
      var pillars = (benefits.length ? benefits : [promise]).slice(0, 3).map(function (b) {
        var p = b.split(/[:—–-]\s+/);
        return p.length > 1 ? { title: p[0].slice(0, 40), text: p.slice(1).join(' ') } : { title: b.split(/\s+/).slice(0, 4).join(' '), text: b };
      });
      return {
        seo: { title: (c.seo_title || c.title + ' | ' + brand).slice(0, 70), description: (c.seo_desc || c.short_desc || promise).slice(0, 160) },
        hero: {
          kicker: c.category || 'Curso online', headline: promise,
          subheadline: c.short_desc || c.subtitle || '',
          cta: c.cta_text || (free ? 'Assistir grátis' : 'Quero começar agora'),
          note: (free ? 'Grátis, sem cartão · ' : c.guarantee_days ? c.guarantee_days + ' dias de garantia · ' : '') + access
        },
        pain: { title: 'Se você chegou até aqui, talvez seja porque…', items: pains.length ? pains : ['Você já consumiu muito conteúdo solto e continua sem um caminho claro.', 'Sabe que precisa agir, mas não sabe por onde começar.', 'Quer resultado prático, sem enrolação e sem teoria vazia.'] },
        promise: { title: 'O que muda depois de ' + c.title, text: lines(c.description).slice(0, 2).join(' ') || promise, pillars: pillars },
        modules: { title: 'O que você vai assistir', intro: !has ? '' : pl(st.seasons, 'temporada', 'temporadas') + ', ' + pl(st.lessons, 'aula', 'aulas') + ' e cerca de ' + hours + 'h de conteúdo direto ao ponto.' },
        audience: {
          title: 'Para quem é',
          for: aud.length ? aud : ['Quem quer aplicar no mesmo dia o que aprendeu.', 'Quem prefere método a motivação.', 'Quem está disposto a fazer a sua parte.'],
          not_for: ['Quem procura fórmula mágica ou resultado sem esforço.', 'Quem não vai assistir às aulas.']
        },
        instructor: { title: c.instructor_name ? 'Quem conduz: ' + c.instructor_name : 'Quem conduz', text: c.instructor_bio || '' },
        bonuses: { title: bon.length ? 'Bônus inclusos' : '', items: bon },
        offer: {
          title: 'Tudo o que você leva',
          bullets: (has ? [pl(st.lessons, 'aula', 'aulas') + ' em ' + pl(st.seasons, 'temporada', 'temporadas')] : []).concat([access + ', no celular ou no computador', 'Certificado de conclusão', 'Atualizações do curso sem custo extra'])
            .concat(bon.map(function (b) { return 'Bônus: ' + b.title; })),
          cta: c.cta_text || (free ? 'Assistir grátis' : 'Garantir meu acesso'),
          urgency: c.scarcity_until && c.scarcity_until > now() ? 'Condição especial válida até ' + fmtDate(c.scarcity_until) + '.' : ''
        },
        guarantee: { title: (c.guarantee_days || 7) + ' dias de garantia', text: 'Entre, assista e aplique. Se em até ' + (c.guarantee_days || 7) + ' dias você sentir que não é para você, devolvemos 100% do valor, sem perguntas.' },
        faq: faq.length ? faq : free ? [
          { q: 'Preciso pagar alguma coisa?', a: 'Não. O curso é grátis e não pede cartão.' },
          { q: 'Como recebo o acesso?', a: 'Você informa o seu e-mail, cria a senha e já pode assistir.' },
          { q: 'Por quanto tempo posso assistir?', a: access + '. Você assiste no seu ritmo, quantas vezes quiser.' }
        ] : [
          { q: 'Como recebo o acesso?', a: 'Assim que o pagamento é confirmado, você recebe um e-mail para criar sua senha e já pode assistir.' },
          { q: 'Por quanto tempo posso assistir?', a: access + '. Você assiste no seu ritmo, quantas vezes quiser.' },
          { q: 'Quais as formas de pagamento?', a: payWays(c) + '.' },
          { q: 'E se eu não gostar?', a: 'Você tem ' + (c.guarantee_days || 7) + ' dias de garantia. Pediu, devolvemos.' }
        ],
        final_cta: { title: 'Sua próxima temporada começa agora', text: promise, cta: c.cta_text || (free ? 'Assistir grátis' : 'Quero entrar agora') },
        meta: { source: 'template', generated_at: now() }
      };
    }
    var LP_SECTIONS = ['seo', 'hero', 'pain', 'promise', 'modules', 'audience', 'instructor', 'bonuses', 'offer', 'guarantee', 'faq', 'final_cta'];
    var LP_SHAPE = {
      seo: '{"title":"até 60 caracteres","description":"até 155 caracteres"}',
      hero: '{"kicker":"2 a 4 palavras","headline":"promessa específica, até 70 caracteres","subheadline":"até 170 caracteres","cta":"verbo de ação, até 26 caracteres","note":"até 70 caracteres, reduz o risco (garantia, acesso)"}',
      pain: '{"title":"até 60 caracteres","items":["4 ou 5 dores reais do público, até 110 caracteres cada"]}',
      promise: '{"title":"até 60 caracteres","text":"2 a 3 frases","pillars":[{"title":"até 32 caracteres","text":"até 120 caracteres"}]}',
      modules: '{"title":"até 50 caracteres","intro":"1 frase sobre o conteúdo e o formato"}',
      audience: '{"title":"até 40 caracteres","for":["4 itens"],"not_for":["2 ou 3 itens"]}',
      instructor: '{"title":"até 50 caracteres","text":"2 a 3 frases usando só a bio fornecida; vazio se não houver bio"}',
      bonuses: '{"title":"vazio se não houver bônus","items":[{"title":"","text":"","value":0}]}',
      offer: '{"title":"até 50 caracteres","bullets":["5 a 7 entregáveis concretos"],"cta":"até 26 caracteres","urgency":"vazio se não houver prazo"}',
      guarantee: '{"title":"até 40 caracteres","text":"2 frases"}',
      faq: '[{"q":"pergunta real de quem está em dúvida","a":"resposta curta e honesta"}] (5 a 7 itens)',
      final_cta: '{"title":"até 60 caracteres","text":"1 a 2 frases","cta":"até 26 caracteres"}'
    };
    var AI_MARKET = { curso: 'cursos online', jogo: 'jogos para navegador, computador e celular', sistema: 'sistemas online para pequenos negócios', app: 'aplicativos', livro: 'livros' };
    function aiSystem(c) {
      var k = KIND_WORD[c.kind] || 'curso', curso = k === 'curso';
      return 'Você é copywriter sênior de páginas de vendas de ' + AI_MARKET[k] + ' no Brasil. Escreve para a marca "' + (curso ? cfg().brand_name : areaBrand(areaOfCourse(c))) + '": voz direta, intensa e humana, com estética sombria e terrosa. ' +
        'Português do Brasil, frases curtas e concretas, falando com uma pessoa (você). ' +
        'Proibido: clichês como "revolucionário", "transforme sua vida", "incrível", "jornada transformadora", "desbloqueie seu potencial", "nível", "segredo"; emojis; promessas de renda. ' +
        'Nunca invente números, depoimentos, prêmios, clientes ou resultados que não estejam nos dados. ' +
        (curso ? 'Estrutura de persuasão: dor real, promessa específica, mecanismo (o conteúdo), oferta, garantia, objeções e chamada final. '
          : 'O produto é um ' + WORDS[k].noun + ', não um curso: não fale em aula, episódio, temporada, aluno, instrutor, matrícula, vaga ou certificado. ' +
            'Estrutura: o que é, por que vale a pena, o que vem junto, oferta, garantia (só quando houver preço), dúvidas reais e chamada final. ') +
        'Responda SOMENTE com um objeto JSON válido, sem markdown e sem texto fora do JSON.';
    }
    function aiPayload(c, I) {
      var st = statsOf(c, I), k = KIND_WORD[c.kind] || 'curso', sub = c.billing === 'subscription';
      var o = {
        tipo: k, nome: c.title, subtitulo: c.subtitle, categoria: c.category, resumo: c.short_desc, descricao: c.description,
        promessa: c.promise, publico: lines(c.audience), dores: lines(c.pains), beneficios: lines(c.benefits), bonus: parseBonuses(c.bonuses),
        faq_existente: J(c.faq, []), depoimentos: J(c.testimonials, []),
        preco: c.price, preco_ancora: c.anchor_price, parcelas: instMax(c), garantia_dias: c.guarantee_days,
        acesso: c.access_days ? pl(c.access_days, 'dia', 'dias') : 'vitalício', prazo_oferta: c.scarcity_until ? fmtDate(c.scarcity_until) : ''
      };
      if (sub) { o.assinatura = { teste_gratis_dias: Number(c.trial_days) || 14, planos: plansOf(c).map(function (p) { return { nome: p.name, por_mes: p.monthly, por_ano: p.yearly }; }) }; delete o.preco; delete o.preco_ancora; delete o.parcelas; delete o.garantia_dias; delete o.acesso; }
      if (k !== 'curso') { o.onde_roda = runsOn(c); o.demonstracao = !!c.demo_url; if (!st.lessons) return o; }
      else { o.nivel = c.level; o.certificado = true; o.instrutor = { nome: c.instructor_name, bio: c.instructor_bio }; }
      o.conteudo = (I.seasonsOf[c.id] || []).map(function (s) { return { temporada: s.title, aulas: (I.lessonsOf[s.id] || []).map(function (l) { return l.title; }) }; });
      o.totais = { temporadas: st.seasons, aulas: st.lessons, horas: Math.max(1, Math.round(st.minutes / 60)) };
      return o;
    }
    function extractJSON(txt) {
      txt = String(txt || '').replace(/^```(?:json)?/i, '').replace(/```\s*$/, '');
      var a = txt.indexOf('{'), b = txt.lastIndexOf('}');
      if (a < 0 || b < a) throw new Error('A IA não devolveu JSON.');
      return JSON.parse(txt.slice(a, b + 1));
    }
    function aiCall(c, I, keys, instructions) {
      // produto sem aulas não tem seção de conteúdo nem de instrutor para escrever
      if (KIND_WORD[c.kind]) keys = keys.filter(function (k) { return k === 'modules' ? statsOf(c, I).lessons > 0 : k === 'instructor' ? !!c.instructor_bio : true; });
      if (!keys.length) return {};
      var shape = '{' + keys.map(function (k) { return '"' + k + '":' + LP_SHAPE[k]; }).join(',') + '}';
      var user = 'Dados do produto (JSON):\n' + JSON.stringify(aiPayload(c, I)) +
        '\n\nEscreva as seções abaixo da página de vendas. Formato exato da resposta:\n' + shape +
        (instructions ? '\n\nInstruções extras do produtor: ' + String(instructions).slice(0, 800) : '');
      return extractJSON(env.ai(aiSystem(c), user, 2600));
    }
    function mergeLP(base, gen) {
      var out = Object.assign({}, base);
      LP_SECTIONS.forEach(function (k) {
        var g = gen[k];
        if (k === 'faq') { if (Array.isArray(g) && g.length) out.faq = g.filter(function (x) { return x && x.q && x.a; }).slice(0, 10); return; }
        if (g && typeof g === 'object' && !Array.isArray(g)) out[k] = Object.assign({}, base[k], g);
      });
      if (out.bonuses && (!out.bonuses.items || !out.bonuses.items.length)) out.bonuses = base.bonuses;
      return out;
    }

    /* ---------- anúncios: 10 criativos por produto (modelo e IA) ----------
       Cada anúncio é texto puro. A arte 1080x1920 é desenhada no navegador
       (assets/js/ads.js) e preço, parcelas, garantia e números do produto
       entram na hora do desenho, para nunca ficarem desatualizados. */
    var AD_MAX = { kicker: 28, hook: 96, sub: 150, cta: 22, primary: 700, headline: 40, description: 30, author: 40 };
    var AD_LAYOUTS = { statement: 1, pain: 1, list: 1, offer: 1, stats: 1, guarantee: 1, versus: 1, quote: 1 };
    function cutTxt(s, n) { s = trim(s).replace(/\s+/g, ' '); return s.length <= n ? s : s.slice(0, n - 1).replace(/\s+\S*$/, '') + '…'; }
    /** Anúncios de jogo, sistema, app ou livro: 10 ângulos montados com frases do próprio cadastro. */
    function adsTemplateStore(c) {
      var w = wordsOf(c), d = descParts(c), game = w === WORDS.jogo, sub = c.billing === 'subscription', free = !sub && !(Number(c.price) > 0), g = c.guarantee_days || 0;
      var trial = Number(c.trial_days) || 14, runs = runsOn(c), n = instMax(c), O = 'o ' + w.noun, promise = trim(c.promise) || trim(c.subtitle) || c.title, seen = {};
      function fresh(t) { var k = trim(t).toLowerCase().replace(/[.!]+$/, ''); if (!k || seen[k]) return false; seen[k] = 1; return true; }
      fresh(promise); fresh(c.short_desc);
      var bens = lines(c.benefits).map(function (b) { var p = b.split(/:\s+|\s[—–-]\s/); return p.length > 1 ? p[0] : b; }).concat(d.items).filter(function (t) { return t.length <= 72; });
      // frases do texto que servem de chamada; preço e pagamento ficam para o anúncio de oferta
      var says = d.text.join(' ').replace(/([.!?])\s+/g, '$1\n').split('\n').map(trim).filter(function (t) { return t.length > 20 && t.length <= 96 && !/pagamento|assinatura|r\$|pix|cart[ãa]o de cr|em breve/i.test(t) && fresh(t); });
      var tst = J(c.testimonials, []).filter(function (t) { return t && trim(t.text); }), pains = lines(c.pains), aud = lines(c.audience), bon = parseBonuses(c.bonuses), plan = sub ? plansOf(c)[0] : null;
      var cta = sub ? 'Testar grátis' : free ? w.free : w.get;
      var price = sub ? 'Teste grátis por ' + trial + ' dias, sem cartão.' + (plan ? ' Depois, a partir de ' + money(plan.monthly) + ' por mês.' : '') : free ? 'Grátis, sem cartão.' : (c.anchor_price > c.price ? 'De ' + money(c.anchor_price) + ' por ' : 'Por ') + money(c.price) + (n > 1 ? ' ou em até ' + n + 'x' : '') + '. Pagamento único.';
      var close = sub ? 'Teste grátis por ' + trial + ' dias, sem cartão.' : free ? 'Grátis, sem cartão.' : 'Pagamento único, no Pix ou no cartão.' + (g ? ' Garantia de ' + pl(g, 'dia', 'dias') + '.' : '');
      var short = trim(c.short_desc) || promise, ads = [];
      function ad(o) { ads.push(Object.assign({ kicker: c.title, hook: '', sub: '', bullets: [], before: [], cta: cta, author: '', primary: '', headline: cutTxt(c.title, AD_MAX.headline), description: sub ? 'Teste grátis' : free ? 'Grátis' : g ? g + ' dias de garantia' : money(c.price) }, o)); }
      function say(label, angle, back) { var t = says.shift(); ad({ angle: angle, label: label, layout: 'statement', hook: (t || back).replace(/\.$/, ''), sub: t ? cutTxt(promise, 140) : cutTxt(short, 140), primary: (t || back).replace(/\.$/, '') + '.\n\n' + c.title + ': ' + short.replace(/\.$/, '') + '.\n\n' + close }); }
      ad({ angle: 'promessa', label: 'Promessa', layout: 'statement', hook: promise.replace(/\.$/, ''), sub: cutTxt(short, 140), primary: promise.replace(/\.$/, '') + '.\n\n' + short + '\n\n' + close });
      if (pains.length) ad({ angle: 'dor', label: 'Dor', layout: 'pain', kicker: 'Isso é com você?', hook: pains[0], sub: cutTxt(c.title + ' resolve isso.', 140), primary: pains[0] + '\n\n' + short + '\n\n' + close });
      else say('Destaque', 'destaque', game ? 'Conheça o ' + c.title : c.title + ' no seu dia a dia');
      if (bens.length > 1) ad({ angle: 'beneficios', label: 'O que tem', layout: 'list', kicker: c.title, hook: 'O que vem no ' + w.noun, bullets: bens.slice(0, 4), primary: 'O que vem no ' + c.title + ':\n\n' + bens.slice(0, 4).map(function (b) { return '• ' + b; }).join('\n') + '\n\n' + close });
      else say('Detalhe', 'detalhe', short);
      ad({ angle: 'oferta', label: 'Oferta', layout: 'offer', kicker: sub ? 'Teste grátis' : free ? 'Grátis' : 'Oferta', hook: c.title, sub: price, primary: c.title + ': ' + short.replace(/\.$/, '') + '.\n\n' + price, description: sub ? 'Teste grátis' : free ? 'Grátis' : money(c.price) });
      say('Por dentro', 'conteudo', short);
      if (sub) ad({ angle: 'teste', label: 'Teste grátis', layout: 'statement', kicker: 'Sem cartão', hook: 'Use ' + trial + ' dias grátis', sub: 'Sem cartão e sem fidelidade. Gostou, escolhe um plano.', primary: 'Teste ' + O + ' por ' + trial + ' dias, sem cartão.\n\n' + short + '\n\nGostou, escolhe um plano. Não gostou, é só parar de usar.' });
      else if (free) ad({ angle: 'gratis', label: 'Sem custo', layout: 'statement', kicker: 'Sem custo', hook: game ? 'Jogue hoje sem pagar nada' : 'Comece hoje sem pagar nada', sub: runs || 'Você entra com a sua conta BRASA.', primary: c.title + ' é grátis.\n\n' + short + (runs ? '\n\n' + runs + '.' : '') });
      else ad({ angle: 'garantia', label: 'Garantia', layout: g ? 'guarantee' : 'statement', kicker: 'Sem risco', hook: g ? pl(g, 'dia', 'dias') + ' para testar' : 'Um pagamento só, sem mensalidade', sub: g ? (game ? 'Jogue e decida.' : 'Use e decida.') + ' Se não for para você, devolvemos 100% do valor.' : 'Fica guardado ' + w.kept + '.',
        primary: g ? 'Você tem ' + pl(g, 'dia', 'dias') + ' para testar ' + c.title + '. Se não for para você, devolvemos 100% do valor.\n\n' + price : price });
      if (aud.length > 1) ad({ angle: 'publico', label: 'Para quem é', layout: 'list', kicker: 'Para quem é', hook: 'Feito para quem', bullets: aud.slice(0, 4), primary: c.title + ' é para:\n\n' + aud.slice(0, 4).map(function (b) { return '• ' + b; }).join('\n') + '\n\n' + close });
      else if (runs) ad({ angle: 'onde', label: 'Onde roda', layout: 'statement', hook: runs, sub: cutTxt(promise, 140), primary: runs + '.\n\n' + c.title + ': ' + short.replace(/\.$/, '') + '.\n\n' + close });
      else ad({ angle: 'onde', label: 'Onde usar', layout: 'statement', hook: 'No navegador do computador e do celular', sub: 'Você entra com a sua conta BRASA.', primary: c.title + ' funciona no navegador do computador e do celular.\n\n' + short + '\n\n' + close });
      if (pains.length && bens.length) ad({ angle: 'antes-depois', label: 'Antes e depois', layout: 'versus', kicker: 'Antes e depois', hook: c.title, before: pains.slice(0, 2).map(function (p) { return cutTxt(p, 70); }), bullets: bens.slice(0, 2), primary: 'Antes: ' + pains[0] + '\n\nCom ' + c.title + ': ' + bens[0] + '.\n\n' + close });
      else say('Mais um motivo', 'motivo', short);
      if (tst.length) ad({ angle: 'prova', label: 'Prova', layout: 'quote', kicker: 'Quem já usa', hook: cutTxt(tst[0].text, 190), author: cutTxt(tst[0].name || '', AD_MAX.author), primary: '“' + trim(tst[0].text) + '”' + (tst[0].name ? '\n' + trim(tst[0].name) : '') + '\n\n' + close });
      else if (bon.length) ad({ angle: 'bonus', label: 'Bônus', layout: 'list', kicker: 'Bônus', hook: 'Entra junto no seu acesso', bullets: bon.slice(0, 4).map(function (b) { return b.title; }), primary: 'Quem leva ' + c.title + ' recebe também:\n\n' + bon.slice(0, 4).map(function (b) { return '• ' + b.title; }).join('\n') + '\n\n' + close });
      else say('Curiosidade', 'curiosidade', promise);
      ad({ angle: 'chamada', label: 'Chamada final', layout: 'statement', kicker: c.scarcity_until > now() ? 'Até ' + fmtDate(c.scarcity_until) : c.title, hook: game ? 'Pronto para jogar?' : w === WORDS.livro ? 'Comece a ler hoje' : 'Comece a usar hoje', sub: cutTxt(promise, 140),
        primary: (c.scarcity_until > now() ? 'A condição especial de ' + c.title + ' vale até ' + fmtDate(c.scarcity_until) + '.\n\n' : '') + short + '\n\n' + price });
      return ads.map(cleanAd);
    }
    function adsTemplate(c, I) {
      if (KIND_WORD[c.kind]) return adsTemplateStore(c);
      var st = statsOf(c, I);
      var pains = lines(c.pains), aud = lines(c.audience), bon = parseBonuses(c.bonuses);
      var bens = lines(c.benefits).map(function (b) { var p = b.split(/:\s+|\s[—–-]\s/); return p.length > 1 ? p[0] : b; });
      var tst = J(c.testimonials, []).filter(function (t) { return t && trim(t.text); });
      var promise = trim(c.promise) || trim(c.subtitle) || c.title;
      var free = !(Number(c.price) > 0), g = c.guarantee_days || 7, parc = instMax(c);
      var cta = free ? 'Assistir de graça' : 'Quero entrar';
      // curso ainda sem aulas cadastradas: nada de "0 aulas" no anúncio
      var has = st.lessons > 0, aulas = has ? pl(st.lessons, 'aula', 'aulas') : 'aulas curtas', temps = has ? pl(st.seasons, 'temporada', 'temporadas') : 'temporadas';
      var grade = has ? aulas + ' em ' + temps : 'Aulas curtas e práticas', cap = function (t) { return t.charAt(0).toUpperCase() + t.slice(1); };
      var pain1 = pains[0] || 'Você consome conteúdo todo dia e continua sem saber o próximo passo.';
      var pain2 = pains[1] || 'Você já tentou sozinho e parou no meio do caminho.';
      var price = free ? 'Grátis' : (c.anchor_price > c.price ? 'De ' + money(c.anchor_price) + ' por ' : 'Por ') + money(c.price) + (parc > 1 ? ' ou em até ' + parc + 'x' : '') + '.';
      var close = free ? 'Acesso liberado na hora, sem cartão.' : g + ' dias de garantia. Pix libera o acesso na hora.';
      var ads = [];
      function ad(o) { ads.push(Object.assign({ kicker: '', hook: '', sub: '', bullets: [], before: [], cta: cta, author: '', primary: '', headline: cutTxt(c.title, AD_MAX.headline), description: free ? 'Comece de graça' : g + ' dias de garantia' }, o)); }
      ad({ angle: 'promessa', label: 'Promessa', layout: 'statement', kicker: c.category || 'Curso online', hook: promise, sub: cutTxt(c.short_desc || c.subtitle, 140),
        primary: promise + '.\n\n' + (trim(c.short_desc) ? trim(c.short_desc) + '\n\n' : '') + grade + ', para assistir no seu ritmo. ' + close });
      ad({ angle: 'dor', label: 'Dor', layout: 'pain', kicker: 'Isso é com você?', hook: pain1, sub: c.title + ' mostra o caminho em ' + aulas + '.',
        primary: pain1 + '\n\n' + c.title + ' foi feito para esse momento: ' + promise.charAt(0).toLowerCase() + promise.slice(1) + '.\n\n' + close });
      ad({ angle: 'beneficios', label: 'Benefícios', layout: 'list', kicker: 'O que você leva', hook: 'Ao terminar, você vai ter', bullets: (bens.length ? bens : [promise]).slice(0, 4),
        primary: 'O que muda quando você termina ' + c.title + ':\n\n' + (bens.length ? bens : [promise]).slice(0, 4).map(function (b) { return '• ' + b; }).join('\n') + '\n\n' + close });
      ad({ angle: 'oferta', label: 'Oferta', layout: 'offer', kicker: free ? 'Aula aberta' : 'Oferta', hook: c.title, sub: free ? 'Acesso liberado agora, sem cartão.' : 'Pix libera na hora.' + (parc > 1 ? ' Cartão em até ' + parc + 'x.' : ''), cta: free ? 'Assistir de graça' : 'Garantir acesso',
        primary: c.title + ': ' + promise.charAt(0).toLowerCase() + promise.slice(1) + '.\n\n' + price + '\n' + cap(aulas) + ', certificado e ' + (c.access_days ? 'acesso por ' + pl(c.access_days, 'dia', 'dias') : 'acesso vitalício') + '.\n\n' + close,
        description: free ? 'Grátis' : money(c.price) });
      ad({ angle: 'conteudo', label: 'Conteúdo', layout: has ? 'stats' : 'statement', kicker: 'Por dentro', hook: cap(aulas) + ' para assistir no seu ritmo', sub: (I.seasonsOf[c.id] || []).slice(0, 3).map(function (s) { return s.title; }).join(' · '),
        primary: 'Por dentro de ' + c.title + ': ' + (has ? temps + ', ' + aulas + ' e cerca de ' + Math.max(1, Math.round(st.minutes / 60)) + 'h de conteúdo.' : 'aulas curtas e práticas, para assistir no celular.') + '\n\n' + (I.seasonsOf[c.id] || []).slice(0, 4).map(function (s, i) { return 'T' + (i + 1) + ': ' + s.title; }).join('\n') + '\n\n' + close });
      if (free) ad({ angle: 'gratis', label: 'Sem custo', layout: 'statement', kicker: 'Sem custo', hook: 'Comece hoje sem pagar nada', sub: has ? aulas + ' liberadas assim que você entra.' : 'Acesso liberado assim que você entra.', primary: c.title + ' é gratuito.\n\n' + cap(aulas) + ' para você começar hoje. Entre com o seu e-mail e assista.' });
      else ad({ angle: 'garantia', label: 'Garantia', layout: 'guarantee', kicker: 'Sem risco', hook: g + ' dias para testar', sub: 'Assista, aplique e decida. Se não servir, você recebe 100% do valor de volta.',
        primary: 'Você tem ' + g + ' dias para testar ' + c.title + '.\n\nAssista, aplique e decida. Se não fizer sentido, pede o reembolso e recebe tudo de volta.\n\n' + price, description: 'Garantia de ' + g + ' dias' });
      ad({ angle: 'publico', label: 'Para quem é', layout: 'list', kicker: 'Para quem é', hook: 'Feito para quem', bullets: (aud.length ? aud : ['Quer aplicar já na primeira semana', 'Prefere método a motivação', 'Tem pouco tempo e quer foco']).slice(0, 4),
        primary: c.title + ' é para você se:\n\n' + (aud.length ? aud : ['Quer aplicar já na primeira semana', 'Prefere método a motivação', 'Tem pouco tempo e quer foco']).slice(0, 4).map(function (b) { return '• ' + b; }).join('\n') + '\n\n' + close });
      ad({ angle: 'antes-depois', label: 'Antes e depois', layout: 'versus', kicker: 'Antes e depois', hook: c.title, before: [pain1, pain2].map(function (p) { return cutTxt(p, 70); }), bullets: (bens.length ? bens : [promise]).slice(0, 2).map(function (p) { return cutTxt(p, 70); }),
        primary: 'Antes: ' + pain1 + '\n\nDepois de ' + c.title + ': ' + (bens[0] || promise) + '.\n\n' + close });
      if (tst.length) ad({ angle: 'prova', label: 'Prova', layout: 'quote', kicker: 'Quem já fez', hook: cutTxt(tst[0].text, 190), author: cutTxt(tst[0].name || '', AD_MAX.author),
        primary: '“' + trim(tst[0].text) + '”' + (tst[0].name ? '\n' + trim(tst[0].name) : '') + '\n\n' + c.title + ': ' + promise + '.\n\n' + close });
      else if (bon.length) ad({ angle: 'bonus', label: 'Bônus', layout: 'list', kicker: 'Bônus', hook: 'Entra junto no seu acesso', bullets: bon.slice(0, 4).map(function (b) { return b.title; }),
        primary: 'Quem entra em ' + c.title + ' leva também:\n\n' + bon.slice(0, 4).map(function (b) { return '• ' + b.title + (b.value ? ' (vale ' + money(b.value) + ')' : ''); }).join('\n') + '\n\n' + close });
      else ad({ angle: 'objecao', label: 'Objeção', layout: 'pain', kicker: 'Já tentou antes?', hook: pain2, sub: 'Desta vez com método, aula por aula.', primary: pain2 + '\n\n' + c.title + ' organiza o caminho em ' + temps + ', com aulas curtas e práticas.\n\n' + close });
      ad({ angle: 'urgencia', label: 'Chamada final', layout: 'statement', kicker: c.scarcity_until > now() ? 'Até ' + fmtDate(c.scarcity_until) : 'Acesso na hora', hook: 'Sua próxima temporada começa hoje', sub: cutTxt(promise, 140), cta: free ? 'Assistir agora' : 'Começar agora',
        primary: (c.scarcity_until > now() ? 'A condição especial de ' + c.title + ' vale até ' + fmtDate(c.scarcity_until) + '.\n\n' : '') + promise + '.\n\n' + price + ' ' + close });
      return ads.map(cleanAd);
    }
    function cleanAd(a) {
      a = a || {};
      var o = { angle: slugify(a.angle || 'anuncio').slice(0, 30), label: cutTxt(a.label || a.angle || 'Anúncio', 30), layout: AD_LAYOUTS[a.layout] ? a.layout : 'statement' };
      ['kicker', 'hook', 'sub', 'cta', 'headline', 'description', 'author'].forEach(function (k) { o[k] = cutTxt(a[k] || '', o.layout === 'quote' && k === 'hook' ? 200 : AD_MAX[k]); });
      o.primary = String(a.primary || '').replace(/\r/g, '').trim().slice(0, AD_MAX.primary);
      ['bullets', 'before'].forEach(function (k) { o[k] = (Array.isArray(a[k]) ? a[k] : lines(a[k])).map(function (x) { return cutTxt(x, 72); }).filter(Boolean).slice(0, 4); });
      return o;
    }
    function aiAds(c, I, base, instructions) {
      var brief = base.map(function (a) { return { angle: a.angle, layout: a.layout, rascunho_hook: a.hook }; });
      var user = 'Dados do produto (JSON):\n' + JSON.stringify(aiPayload(c, I)) +
        '\n\nEscreva ' + base.length + ' anúncios estáticos para Instagram e Facebook (Meta Ads), um por ângulo, nesta ordem: ' + JSON.stringify(brief) +
        '\nRegras: hook é o texto grande da arte (até 70 caracteres, específico, sem ponto final; no layout quote use o depoimento real fornecido, sem inventar); kicker até 24 caracteres; sub até 120; bullets até 4 itens de até 60 caracteres (só nos layouts list e versus; no versus, before são as dores e bullets o depois); cta até 20 caracteres; primary é a legenda: 2 a 4 parágrafos curtos, a primeira frase prende em até 125 caracteres; headline até 40; description até 30. Sem travessão. Preço, parcelas e garantia só se estiverem nos dados.' +
        '\n\nFormato exato da resposta:\n{"ads":[{"angle":"","kicker":"","hook":"","sub":"","bullets":[],"before":[],"cta":"","primary":"","headline":"","description":""}]}' +
        (instructions ? '\n\nInstruções extras do produtor: ' + String(instructions).slice(0, 800) : '');
      var got = extractJSON(env.ai(aiSystem(c), user, 5000));
      return Array.isArray(got.ads) ? got.ads : [];
    }

    /* ---------- pagamentos ---------- */
    function mapStatus(s) {
      return ({ approved: 'approved', authorized: 'pending', in_process: 'pending', in_mediation: 'pending', pending: 'pending', rejected: 'rejected', cancelled: 'expired', refunded: 'refunded', charged_back: 'chargeback' })[s] || 'pending';
    }
    function methodOf(p, fallback) {
      if (p.payment_method_id === 'pix' || p.payment_type_id === 'bank_transfer') return 'pix';
      if (p.payment_type_id === 'credit_card' || p.payment_type_id === 'debit_card') return 'card';
      if (p.payment_type_id === 'ticket') return 'boleto';
      return fallback || 'pix';
    }
    function findCoupon(course, code) {
      code = trim(code).toUpperCase(); if (!code) return null;
      var q = T('Coupons').find(function (r) { return r.code.toUpperCase() === code; });
      need(q && q.active, 'Cupom inválido.');
      need(!q.course_id || q.course_id === course.id, 'Este cupom não vale para este ' + wordsOf(course).noun + '.');
      need(!q.expires_at || q.expires_at > now(), 'Este cupom expirou.');
      need(!q.max_uses || q.uses < q.max_uses, 'Este cupom esgotou.');
      var disc = q.type === 'fixed' ? q.value : course.price * q.value / 100;
      disc = round2(Math.min(course.price, Math.max(0, disc)));
      return { coupon: q, discount: disc, final: round2(course.price - disc) };
    }
    function resolveAffiliate(code, courseId, buyerEmail) {
      code = trim(code).toUpperCase(); if (!code) return null;
      var u = T('Users').find(function (x) { return x.aff_code === code; });
      if (!u || u.status === 'blocked' || !hasRole(u, 'affiliate') || u.email === normEmail(buyerEmail)) return null;
      var a = T('Affiliations').find(function (x) { return x.user_id === u.id && x.course_id === courseId && x.status === 'approved'; });
      return a ? { user: u, affiliation: a } : null;
    }
    function ensureUser(order) {
      var u = findUserByEmail(order.email);
      if (u) {
        if (!u.phone && order.phone) u = T('Users').update(u.id, { phone: order.phone });
        return { user: u, created: false };
      }
      u = T('Users').insert({ name: order.name, email: normEmail(order.email), phone: order.phone, roles: 'student', status: 'active', salt: rand(16), first_token: rand(32), xp: 0 });
      return { user: u, created: true };
    }
    function createCommissions(order, course) {
      var out = { aff: 0, seller: 0 }, conf = cfg();
      var existing = T('Commissions').where(function (m) { return m.order_id === order.id; });
      if (existing.length) { existing.forEach(function (m) { if (m.kind === 'seller') out.seller += m.amount; else out.aff += m.amount; }); return out; }
      var release = now() + Math.max(conf.commission_release_days, course.guarantee_days || 0) * DAY;
      if (order.seller_id) {
        var s = T('Users').get(order.seller_id), pct = s && hasRole(s, 'seller') ? (s.seller_commission || 0) : 0, amt = round2(order.amount * pct / 100);
        if (amt > 0) { T('Commissions').insert({ order_id: order.id, aff_id: s.id, course_id: order.course_id, amount: amt, status: 'pending', release_at: release, kind: 'seller' }); out.seller = amt; }
        return out;
      }
      if (order.aff_id) {
        var a = T('Affiliations').find(function (x) { return x.user_id === order.aff_id && x.course_id === order.course_id && x.status === 'approved'; });
        if (!a) return out;
        var pctA = a.commission > 0 ? a.commission : course.aff_commission;
        var base = order.amount - (conf.aff_on_bump ? 0 : (order.bump_amount || 0));
        var amtA = round2(base * pctA / 100);
        if (amtA > 0) { T('Commissions').insert({ order_id: order.id, aff_id: order.aff_id, course_id: order.course_id, amount: amtA, status: 'pending', release_at: release, kind: 'aff' }); out.aff = amtA; }
      }
      return out;
    }
    function commStatus(m) { return m.status === 'pending' && m.release_at <= now() ? 'available' : m.status; }
    function sendCapi(order, course) {
      var token = env.secret('META_CAPI_TOKEN'), pixel = course.pixel_id || cfg().pixel_id;
      if (!token || !pixel || order.capi_sent || !env.capi) return;
      var ud = { em: [env.sha256(normEmail(order.email))], country: [env.sha256('br')] };
      var ph = digits(order.phone); if (ph) ud.ph = [env.sha256(ph.length <= 11 ? '55' + ph : ph)];
      var fn = firstName(order.name).toLowerCase(); if (fn) ud.fn = [env.sha256(fn)];
      if (order.ua) ud.client_user_agent = order.ua;
      if (order.fbp) ud.fbp = order.fbp;
      if (order.fbc) ud.fbc = order.fbc;
      env.capi(pixel, token, cfg().meta_api_version, {
        data: [{
          event_name: 'Purchase', event_time: Math.floor((order.paid_at || now()) / 1000), event_id: order.id, action_source: 'website',
          event_source_url: siteUrl() + 'lp.html?c=' + course.slug, user_data: ud,
          custom_data: { currency: 'BRL', value: order.amount, content_ids: [course.id], content_name: course.title, content_type: 'product' }
        }]
      });
      T('Orders').update(order.id, { capi_sent: true });
    }
    /** Sistema vendido com o adicional de suporte: o suporte vale N meses a partir do pagamento. */
    function supportUntil(o, c) {
      var m = c && o.bump_type === 'product' && o.bump_amount > 0 ? Number(c.bump_support_months) || 0 : 0;
      return m > 0 ? now() + m * 30 * DAY : 0;
    }
    function approveOrder(order, p) {
      return env.lock(function () {
        memo = {};
        var cur = T('Orders').get(order.id);
        if (!cur || cur.status === 'approved') return cur;
        if (cur.sub_id) return approveSubOrder(cur, p);
        var I = idx(), course = I.byId[cur.course_id], c = cfg();
        var fee = 0; (p.fee_details || []).forEach(function (f) { fee += Number(f.amount) || 0; });
        var net = p.net_received_amount != null ? Number(p.net_received_amount) : (p.transaction_details && p.transaction_details.net_received_amount != null ? Number(p.transaction_details.net_received_amount) : cur.amount - fee);
        var r = ensureUser(cur);
        if (course) safe(function () { if (r.created) T('Users').update(r.user.id, { areas: areaOfCourse(course) }); else markArea(T('Users').get(r.user.id), areaOfCourse(course)); }, 'area');
        if (course) grant(r.user, course, cur.amount > 0 ? (cur.parent_order_id ? 'upsell' : 'purchase') : 'free', cur.id);
        var bc = cur.bump_type === 'course' ? I.byId[cur.bump_ref] : null;
        if (bc) grant(r.user, bc, 'bump', cur.id);
        var comm = course ? createCommissions(cur, course) : { aff: 0, seller: 0 };
        if (cur.coupon) {
          var q = T('Coupons').find(function (x) { return x.code.toUpperCase() === cur.coupon.toUpperCase(); });
          if (q) T('Coupons').update(q.id, { uses: q.uses + 1 });
        }
        var upd = T('Orders').update(cur.id, {
          status: 'approved', paid_at: now(), user_id: r.user.id, mp_payment_id: p.id ? String(p.id) : cur.mp_payment_id,
          status_detail: p.status_detail || 'accredited', method: cur.amount > 0 ? methodOf(p, cur.method) : 'free',
          installments: p.installments || 1, fee: round2(fee), net: round2(net), commission: comm.aff, seller_commission: comm.seller,
          support_until: supportUntil(cur, course)
        });
        var b = evalBadges(r.user, {});
        if (b.fresh.length) T('Users').update(r.user.id, { badges: b.all.join(',') });
        safe(function () { resolveLeadsFor(upd); }, 'crm');
        if (course) crmSend(upd.amount > 0 ? 'compra_aprovada' : 'cadastro', crmOrder(upd, course));
        if (course) {
          sendWelcome(T('Users').get(r.user.id), course, upd);
          if (upd.bump_type === 'product' && upd.bump_delivery) safe(function () {
            sendTpl('bump_delivery', upd.email, { nome: upd.name, primeiro_nome: firstName(upd.name), produto: upd.bump_title, curso: course.title }, upd.bump_delivery, r.user.id);
          }, 'mail-bump');
          if (comm.aff) safe(function () {
            var aff = T('Users').get(upd.aff_id);
            sendTpl('aff_sale', aff.email, { nome: aff.name, primeiro_nome: firstName(aff.name), curso: course.title, comissao: money(comm.aff) }, siteUrl() + 'afiliado.html', aff.id);
          }, 'mail-aff');
          if (upd.seller_id) safe(function () {
            var sl = T('Users').get(upd.seller_id);
            sendTpl('seller_sale', sl.email, { nome: sl.name, primeiro_nome: firstName(sl.name), curso: course.title, valor: money(upd.amount), comissao_frase: comm.seller ? 'Sua comissão: **' + money(comm.seller) + '**, liberada depois do período de garantia.' : '' }, siteUrl() + 'crm/', sl.id);
          }, 'mail-seller');
          if (c.notify_sales) safe(function () {
            var sname = upd.seller_id ? ((T('Users').get(upd.seller_id) || {}).name || '') : '';
            var lines = '<p><strong style="color:#f0e6d2">' + esc(course.title) + '</strong> · ' + money(upd.amount) + ' · ' + esc(METHOD_LABEL[upd.method] || upd.method) + (upd.installments > 1 ? ' em ' + upd.installments + 'x' : '') + '</p>' +
              (upd.bump_title ? '<p>Order bump: ' + esc(upd.bump_title) + ' (' + money(upd.bump_amount) + ')</p>' : '') +
              (upd.parent_order_id ? '<p>Oferta pós-compra aceita.</p>' : '') +
              '<p>Comprador: ' + esc(upd.name) + ' · ' + esc(upd.email) + (upd.phone ? ' · ' + esc(upd.phone) : '') + '</p>' +
              (upd.aff_code ? '<p>Afiliado: ' + esc(upd.aff_code) + ' · comissão ' + money(comm.aff) + '</p>' : '') +
              (sname ? '<p>Vendedor: ' + esc(sname) + (comm.seller ? ' · comissão ' + money(comm.seller) : '') + '</p>' : '') +
              (upd.utm_source ? '<p>Origem: ' + esc(upd.utm_source) + ' / ' + esc(upd.utm_campaign) + '</p>' : '');
            send(adminEmail(), 'Nova venda · ' + course.title + ' · ' + money(upd.amount), mailLayout('Nova venda confirmada', lines, { url: siteUrl() + 'admin.html#/vendas', label: 'Abrir vendas' }), { key: 'admin_sale' });
          }, 'mail-admin');
          safe(function () { sendCapi(upd, course); }, 'capi');
        }
        return T('Orders').get(cur.id);
      });
    }
    function reverseOrder(o, st, p) {
      return env.lock(function () {
        var cur = T('Orders').get(o.id);
        if (cur.status === st) return cur;
        T('Enrollments').where(function (e) { return e.order_id === cur.id; }).forEach(function (en) { T('Enrollments').update(en.id, { status: st === 'chargeback' ? 'revoked' : 'refunded' }); });
        T('Commissions').where(function (m) { return m.order_id === cur.id; }).forEach(function (m) {
          T('Commissions').update(m.id, { status: m.status === 'paid' ? 'reversed' : 'canceled' });
        });
        var out = T('Orders').update(cur.id, { status: st, status_detail: (p && p.status_detail) || st });
        crmSend('reembolso', Object.assign(crmOrder(out, idx().byId[out.course_id]), { motivo: st === 'chargeback' ? 'chargeback' : 'reembolso' }));
        return out;
      });
    }
    function applyPayment(o, p) {
      if (!p || String(p.external_reference || '') !== o.id) return o;
      var st = mapStatus(p.status);
      if (st === 'approved') {
        if (Math.abs(Number(p.transaction_amount) - o.amount) > 0.05) {
          env.log('warn', 'pagamento', 'Valor pago diferente do pedido', { order: o.id, pago: p.transaction_amount, pedido: o.amount });
          return T('Orders').update(o.id, { status_detail: 'valor_divergente', mp_payment_id: String(p.id) });
        }
        return approveOrder(o, p);
      }
      if ((st === 'refunded' || st === 'chargeback') && o.status === 'approved') return reverseOrder(o, st, p);
      if (o.status === 'approved' || o.status === 'refunded' || o.status === 'chargeback') return o;
      if (o.status !== st || o.status_detail !== (p.status_detail || '')) {
        var was = o.status;
        o = T('Orders').update(o.id, { status: st, status_detail: p.status_detail || '', mp_payment_id: String(p.id || o.mp_payment_id), method: methodOf(p, o.method) });
        // recusa que chega pelo aviso de quem cobra (página deles ou 3DS): o CRM também fica sabendo
        if (st === 'rejected' && was !== 'rejected') crmSend('recusado', Object.assign(crmOrder(o, idx().byId[o.course_id]), { motivo: cardMessage(p.status_detail) }));
      }
      return o;
    }

    /* ---------- InfinitePay (link de pagamento) ----------
       O checkout é uma página deles, com Pix e cartão. Não existe busca pelo número do pedido: a
       InfinitePay avisa a transação e a fatura (pelo aviso ao servidor e na volta do comprador), e a
       consulta (linkCheck) só responde com os dois. Por isso o par fica guardado no pedido antes de
       conferir, e nada é liberado sem a consulta confirmar. Qualquer pessoa pode criar um link barato
       no nome da nossa conta com o número de um pedido nosso, então o valor original tem de bater.
       O número do pedido leva "brasa-" porque a mesma conta recebe da Brasa Store, da Sibila e do CRM. */
    var IP_NSU = 'brasa-', IP_TX = /^[\w-]{4,80}$/, IP_SLUG = /^[\w.-]{2,80}$/, IP_MIN = 1, IP_LATE = 2 * 3600e3;
    function nsuOf(o) { return IP_NSU + String(o.id).replace(/^o_/, ''); }
    function orderByNsu(nsu) { var m = /^brasa-([a-z0-9]{6,40})$/.exec(trim(nsu)); return m ? T('Orders').get('o_' + m[1]) : null; }
    function ipNotices(o) { return J(o.pay_notices, []) || []; }
    /** Cria o link de um pedido e guarda o endereço. Lança erro se a InfinitePay recusar. */
    function payLink(o, desc, pix) {
      var exp = now() + clamp(Number(cfg().ip_link_hours) || 24, 1, 720) * 3600e3;
      var r = env.pay.link({ nsu: nsuOf(o), amount: o.amount, description: String(desc).slice(0, 120), name: o.name, email: o.email, phone: o.phone,
        redirect_url: areaPage(entryArea(areaOfCourse(idx().byId[o.course_id] || {})), 'obrigado.html'), notification_url: webhookUrl('ip'), expires_at: exp, pix: pix !== false });
      T('Orders').update(o.id, { provider: 'infinitepay', method: 'link', pay_url: r.url, pay_expires: exp, status_detail: 'link_criado' });
      return r.url;
    }
    /** Guarda o aviso (transação e fatura) e confere na hora. Aviso repetido não gasta outra consulta. */
    function ipNotice(o, tx, slug) {
      tx = trim(tx); slug = trim(slug);
      if (o.provider !== 'infinitepay' || !IP_TX.test(tx) || !IP_SLUG.test(slug)) return o;
      var list = ipNotices(o);
      if (list.some(function (n) { return n.t === tx && n.s === slug; })) return o.status === 'expired' ? ipConfirm(o) : refreshOrder(o);
      list.push({ t: tx, s: slug });
      return ipConfirm(T('Orders').update(o.id, { pay_notices: JSON.stringify(list.slice(-8)) }));
    }
    function ipConfirm(o) {
      if (o.status === 'approved' || o.status === 'refunded' || o.status === 'chargeback') return o;
      var list = ipNotices(o); if (!list.length) return o;
      if (env.cache) { var k = 'ip:' + o.id, n = Number(env.cache.get(k)) || 0; if (n >= 40) return o; env.cache.put(k, String(n + 1), 3600); }
      for (var i = list.length - 1; i >= 0; i--) {
        var tx = list[i].t, p = null;
        try { p = env.pay.linkCheck({ nsu: nsuOf(o), transaction_nsu: tx, slug: list[i].s }); }
        catch (e) { env.log('warn', 'pagamento', 'Falha ao consultar a InfinitePay: ' + (e && e.message || e), { order: o.id }); }
        if (!p) continue;
        // o comprador pode pagar mais que o pedido (juros das parcelas), nunca menos
        if (Math.abs(p.amount - o.amount) > 0.009 || p.paid_amount < o.amount - 0.011) { ipMismatch(o, tx, p); continue; }
        if (T('Orders').find(function (x) { return x.id !== o.id && x.provider === 'infinitepay' && x.mp_payment_id === tx; })) { env.log('warn', 'pagamento', 'Transação já usada em outro pedido', { order: o.id, transacao: tx }); continue; }
        T('Orders').update(o.id, { pay_slug: list[i].s });
        var pix = p.method === 'pix';
        return approveOrder(o, { id: tx, status_detail: 'accredited', payment_method_id: pix ? 'pix' : 'card', payment_type_id: pix ? 'bank_transfer' : 'credit_card', installments: p.installments || 1,
          fee_details: [{ amount: pix ? 0 : round2(o.amount * (Number(cfg().ip_card_fee) || 0) / 100) }] });
      }
      return T('Orders').get(o.id);
    }
    function ipMismatch(o, tx, p) {
      if (T('Orders').get(o.id).status_detail === 'valor_divergente') return;
      T('Orders').update(o.id, { status_detail: 'valor_divergente' });
      env.log('warn', 'pagamento', 'Valor pago diferente do pedido', { order: o.id, transacao: tx, link: p.amount, pago: p.paid_amount, pedido: o.amount });
      safe(function () {
        send(adminEmail(), 'Pagamento com valor diferente · ' + o.course_title, mailLayout('Confira este pagamento', '<p>Chegou um pagamento de ' + money(p.paid_amount) + ' para um pedido de ' + money(o.amount) + ' (' + esc(o.course_title) + ', ' + esc(o.name) + ', ' + esc(o.email) + ').</p><p>O acesso não foi liberado. Confira a transação ' + esc(tx) + ' na InfinitePay e, se estiver tudo certo, confirme o pagamento no painel.</p>', { url: siteUrl() + 'admin.html#/vendas', label: 'Abrir vendas' }), { key: 'admin_sale' });
      }, 'mail-admin');
    }
    /** Aviso da InfinitePay ao servidor (Code.gs, ?hook=ip). O corpo nunca vale como prova. */
    function payNotice(j) {
      j = j || {};
      var o = orderByNsu(j.order_nsu);
      if (!o) return { ok: false, ignored: true };
      if (/^https:\/\//.test(trim(j.receipt_url)) && !o.receipt_url) T('Orders').update(o.id, { receipt_url: trim(j.receipt_url).slice(0, 300) });
      o = ipNotice(T('Orders').get(o.id), j.transaction_nsu, j.invoice_slug || j.slug);
      crmFlushQueued();
      return { ok: true, status: o.status };
    }

    function refreshOrder(o, paymentId) {
      if (o.status !== 'pending' && !paymentId) return o;
      if (env.cache && !paymentId) {
        var k = 'chk:' + o.id;
        if (env.cache.get(k)) return o;
        env.cache.put(k, '1', 4);
      }
      if (o.provider === 'infinitepay') return ipConfirm(o);
      var p = null;
      try {
        if (paymentId) p = env.pay.get(paymentId);
        else if (o.mp_payment_id) p = env.pay.get(o.mp_payment_id);
        if ((!p || mapStatus(p.status) !== 'approved') && o.method === 'card') {
          var found = env.pay.search(o.id) || [];
          var appr = found.filter(function (x) { return x.status === 'approved'; })[0];
          p = appr || found[0] || p;
        }
      } catch (e) { env.log('warn', 'pagamento', 'Falha ao consultar o Mercado Pago: ' + e.message, { order: o.id }); return o; }
      return p ? applyPayment(o, p) : o;
    }

    /* ---------- LP estática (GitHub Pages) ---------- */
    function staticLP(land) {
      var c = land.course, lp = land.lp, site = siteUrl(), title = (lp.seo && lp.seo.title) || c.title, desc = (lp.seo && lp.seo.description) || c.short_desc || '';
      var img = c.banner || c.poster || '';
      var data = JSON.stringify(land).replace(/</g, '\\u003c');
      var assets = '../../assets/';
      return '<!doctype html>\n<html lang="pt-BR">\n<head>\n<meta charset="utf-8">\n<meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover">\n' +
        '<title>' + esc(title) + '</title>\n<meta name="description" content="' + esc(desc) + '">\n' +
        '<meta property="og:type" content="website">\n<meta property="og:title" content="' + esc(title) + '">\n<meta property="og:description" content="' + esc(desc) + '">\n' +
        (img ? '<meta property="og:image" content="' + esc(img) + '">\n' : '') + '<meta property="og:url" content="' + esc(site + 'c/' + c.slug + '/') + '">\n' +
        '<meta name="theme-color" content="#100b07">\n<link rel="preconnect" href="https://fonts.googleapis.com">\n<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>\n' +
        '<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Barlow:wght@400;500;600;700&family=Bebas+Neue&family=Chakra+Petch:wght@500;600;700&family=Noto+Sans+Runic&family=Sedgwick+Ave+Display&display=swap">\n' +
        '<link rel="stylesheet" href="' + assets + 'css/brasa.css">\n<link rel="stylesheet" href="' + assets + 'css/lp.css">\n</head>\n<body>\n<div id="lp"></div>\n' +
        '<script>window.__LANDING__ = ' + data + ';</script>\n' +
        '<script src="' + assets + 'js/config.js"></script>\n<script src="' + assets + 'js/core.js"></script>\n<script src="' + assets + 'js/checkout.js"></script>\n<script src="' + assets + 'js/lp.js"></script>\n</body>\n</html>\n';
    }

    /** Quem cobra, para as telas. A Public Key só vai quando o cartão é digitado aqui dentro (Mercado Pago). */
    function payPub() {
      var p = payProvider();
      return { pay_provider: p, pay_name: payName(p), pay_ready: payReady(), mp_public_key: p === 'mercadopago' ? cfg().mp_public_key : '', card_mode: cardMode() };
    }

    /* ---------- montagem da resposta da LP ---------- */
    function landingFor(c, ref) {
      var I = idx(), conf = cfg();
      var lp = J(c.lp, null) || lpTemplate(c, I);
      var out = {
        course: coursePub(c, I, { marketing: true }), lp: lp,
        pixel_ids: [c.pixel_id || conf.pixel_id].filter(Boolean), aff: null,
        checkout: Object.assign(payPub(), { methods: splitList(c.methods || 'pix,card'), max_installments: instMax(c), installment_rate: conf.installment_rate, checkout_cpf: conf.checkout_cpf, cookie_days: c.aff_cookie_days || conf.aff_default_cookie_days }),
        area: areaOfCourse(c), home_url: areaUrl(areaOfCourse(c)), product_url: productUrl(c),
        brand: { name: conf.brand_name, tagline: areaTagline(areaOfCourse(c)), support_whatsapp: conf.support_whatsapp, support_email: conf.support_email, terms_url: conf.terms_url, privacy_url: conf.privacy_url }
      };
      if (ref) {
        var a = resolveAffiliate(ref, c.id, '');
        if (a) { out.aff = { code: a.user.aff_code, name: firstName(a.user.name) }; if (a.affiliation.pixel_id) out.pixel_ids.push(a.affiliation.pixel_id); }
      }
      return out;
    }

    /* =================================================================
       AÇÕES
       ================================================================= */
    var A = {};

    /* ----- públicas ----- */
    A.bootstrap = function (req) {
      var c = cfg();
      var out = Object.assign(payPub(), {
        brand: { name: c.brand_name, tagline: areaTagline(curArea), logo: c.brand_logo, support_whatsapp: c.support_whatsapp, support_email: c.support_email, terms_url: c.terms_url, privacy_url: c.privacy_url },
        pixel_id: c.pixel_id, installment_rate: c.installment_rate, max_installments: c.max_installments, checkout_cpf: c.checkout_cpf,
        affiliate_program: c.affiliate_program, aff_default_commission: c.aff_default_commission, demo: !!env.isDemo, site_url: siteUrl()
      });
      var u = userFromToken(req.token);
      if (u) out.user = publicUser(u);
      return out;
    };

    A.catalog = function () {
      var I = idx();
      return {
        courses: I.courses.filter(function (c) { return VISIBLE[c.status] && areaOfCourse(c) === 'cursos'; })
          .sort(function (a, b) { return (b.featured - a.featured) || byOrder(a, b); })
          .map(function (c) { return coursePub(c, I); })
      };
    };

    A.landing = function (req) {
      var I = idx(), c = I.bySlug[trim(req.slug)] || I.byId[trim(req.course_id)];
      var preview = false;
      if (c && !VISIBLE[c.status] && req.preview) { var u = userFromToken(req.token); preview = !!(u && hasRole(u, 'admin')); }
      need(c && (VISIBLE[c.status] || preview), 'Esta página não existe ou o produto não está à venda.', 'NOT_FOUND');
      var ref = trim(req.ref).toUpperCase();
      if (!ref && !req.offer && env.cache && !preview) {
        var key = 'land:' + c.slug + ':' + (env.cache.get('catver') || '0');
        var hit = env.cache.get(key);
        if (hit) return J(hit, null);
        var fresh = landingFor(c, '');
        safe(function () { var s = JSON.stringify(fresh); if (s.length < 90000) env.cache.put(key, s, 600); });
        return fresh;
      }
      var land = landingFor(c, ref);
      if (req.offer) {
        var fo = findOffer(req.offer, c);
        if (fo.offer) { var sl = T('Users').get(fo.offer.seller_id); land.offer = { code: fo.offer.code, price: fo.offer.price, expires_at: fo.offer.expires_at, seller: sl ? firstName(sl.name) : '', email_locked: !!fo.offer.email }; }
        else land.offer_error = fo.error;
      }
      return land;
    };

    A.track = function (req) {
      var type = { view: 1, cta: 1, checkout: 1 }[req.type] ? req.type : '';
      if (!type) return { ok: false };
      var I = idx(), c = I.bySlug[trim(req.slug)] || I.byId[trim(req.course_id)];
      if (!c) return { ok: false };
      var sid = trim(req.sid).slice(0, 24);
      if (sid && env.cache) {
        var k = 'tk:' + type + ':' + c.id + ':' + sid;
        if (env.cache.get(k)) return { ok: true, dup: true };
        env.cache.put(k, '1', 1800);
      }
      T('Clicks').insert({ course_id: c.id, aff_code: trim(req.aff).toUpperCase().slice(0, 20), type: type, sid: sid, utm_source: trim(req.utm_source).slice(0, 80), utm_campaign: trim(req.utm_campaign).slice(0, 80), ref_url: trim(req.ref_url).slice(0, 200) });
      return { ok: true };
    };

    // checkout começado: vira lead se a pessoa sair sem gerar o pagamento
    A.checkoutIntent = function (req) {
      var I = idx(), c = I.byId[trim(req.course_id)];
      if (!c || c.status !== 'published') return { ok: false };
      var email = normEmail(req.email), phone = digits(req.phone);
      if (!validEmail(email)) email = '';
      if (!email && phone.length < 10) return { ok: false };
      if (env.cache) {
        var key = 'it:' + c.id + ':' + (email || phone); if (env.cache.get(key)) return { ok: true, dup: true }; env.cache.put(key, '1', 3600);
        // teto geral contra abuso: no máximo 300 registros a cada 10 minutos
        var win = 'it:n:' + Math.floor(now() / 600000), n = Number(env.cache.get(win)) || 0;
        if (n >= 300) return { ok: false }; env.cache.put(win, String(n + 1), 900);
      }
      var u = email ? findUserByEmail(email) : null;
      if (u && owns(u.id, c.id)) return { ok: false };
      T('Intents').insert({ course_id: c.id, name: trim(req.name).slice(0, 120), email: email, phone: phone, aff_code: trim(req.aff).toUpperCase().slice(0, 20), src: trim(req.src).slice(0, 20), done: false });
      return { ok: true };
    };

    A.coupon = function (req) {
      var c = idx().byId[trim(req.course_id)];
      need(c, 'Produto não encontrado.', 'NOT_FOUND');
      var r = findCoupon(c, req.code);
      need(r, 'Informe o cupom.');
      return { code: r.coupon.code, type: r.coupon.type, value: r.coupon.value, discount: r.discount, final: r.final };
    };

    A.checkout = function (req) {
      var conf = cfg(), I = idx(), c = I.byId[trim(req.course_id)] || I.bySlug[trim(req.slug)];
      need(c && c.status === 'published', 'Este ' + (c ? wordsOf(c).noun : 'produto') + ' não está à venda no momento.', 'NOT_FOUND');
      // sistema por assinatura não passa por aqui: começa no teste grátis e paga pela página da assinatura
      need(c.billing !== 'subscription', 'O ' + c.title + ' é por assinatura: comece o teste grátis na página dele.', 'SUBSCRIPTION');
      var ip = payProvider() === 'infinitepay', me = userFromToken(req.token);
      var cd = req.card && typeof req.card === 'object' ? req.card : null;
      var name = trim(req.name) || (me ? me.name : ''), email = me ? me.email : normEmail(req.email);
      var phone = digits(req.phone) || (me ? me.phone : '');
      var doc = digits(req.doc) || (cd && cd.identification ? digits(cd.identification.number) : '');
      need(name.length >= 2, 'Informe seu nome.');
      need(validEmail(email), 'Informe um e-mail válido.');
      if (conf.checkout_cpf === 'required') need(doc.length === 11 || doc.length === 14, 'Informe um CPF válido.');
      if (doc && doc.length !== 11 && doc.length !== 14) doc = '';
      var method = req.method === 'card' ? 'card' : 'pix';
      var existing = me || findUserByEmail(email);
      if (existing && owns(existing.id, c.id)) throw err('Este e-mail já tem este ' + wordsOf(c).noun + '. Entre na sua conta para ' + wordsOf(c).use + '.', 'OWNED');
      // preço: oferta pós-compra > condição do vendedor > cupom > preço normal
      var price = round2(c.price), cp = null, offer = null, parent = null, sellerId = '', affCode = '', aff = null;
      var src = { app: 1, page: 1, jogos: 1, apps: 1 }[req.src] ? req.src : 'lp';
      if (req.upsell_from) {
        parent = T('Orders').get(trim(req.upsell_from));
        need(parent && parent.status === 'approved' && parent.email === email, 'Esta oferta não está disponível para este e-mail.', 'NOT_FOUND');
        var pc = I.byId[parent.course_id], exp = Number(req.upsell_exp) || 0;
        need(pc && pc.upsell_enabled && pc.upsell_course_id === c.id && exp > now() && trim(req.upsell_sig) === upsellSig(parent.id, c.id, exp), 'Esta oferta única expirou.', 'EXPIRED');
        price = round2(pc.upsell_price > 0 ? pc.upsell_price : c.price);
        sellerId = parent.seller_id; affCode = parent.aff_code; src = 'upsell';
      } else if (req.offer) {
        var fo = findOffer(req.offer, c);
        need(fo.offer, fo.error, 'OFFER');
        offer = fo.offer;
        need(!offer.email || offer.email === email, 'Esta condição especial é exclusiva para outro e-mail.', 'OFFER');
        price = round2(offer.price); sellerId = offer.seller_id; src = 'seller';
      } else {
        cp = req.coupon ? findCoupon(c, req.coupon) : null;
        if (cp) price = cp.final;
        affCode = (cp && cp.coupon.aff_code) || trim(req.aff).toUpperCase();
      }
      if (affCode && !sellerId) aff = resolveAffiliate(affCode, c.id, email);
      var bump = null, bumpDropped = false;
      if (req.bump && !parent) {
        bump = bumpOf(c, I);
        if (bump && bump.type === 'course' && existing && owns(existing.id, bump.course_id)) { bump = null; bumpDropped = true; }
      }
      var amount = round2(price + (bump ? bump.price : 0));
      if (amount > 0) {
        if (!payReady()) { env.log('error', 'checkout', 'Venda parada: falta a chave da ' + payName() + ' em Configurações.', { product: c.slug }); throw err('As vendas estão em pausa por alguns instantes. Tente de novo mais tarde ou fale com o suporte.', 'PAYMENT'); }
        if (ip) need(amount >= IP_MIN, 'O menor valor que dá para pagar é ' + money(IP_MIN) + '. Tire o cupom ou fale com o suporte.', 'PAYMENT');
        else need(splitList(c.methods || 'pix,card').indexOf(method) > -1, 'Esta forma de pagamento não está disponível para este ' + wordsOf(c).noun + '.');
      }
      var utm = req.utm || {}, desc = c.title + (bump ? ' + ' + bump.title : '');
      // voltou e tocou em comprar de novo: mesmo pedido, mesmo link. Quem pede é o navegador que criou o pedido (req.retry):
      // procurar pelos dados entregaria o pedido de uma pessoa a quem soubesse o nome, o e-mail e o telefone dela
      if (ip && amount > 0 && req.retry) {
        var open = T('Orders').get(trim(req.retry));
        if (open && open.status === 'pending' && open.provider === 'infinitepay' && open.course_id === c.id && open.email === email && open.name === name.slice(0, 120) && open.phone === phone && open.amount === amount && open.pay_url &&
            open.pay_expires > now() + 30 * 60000 && !open.sub_id && (open.bump_title || '') === (bump ? bump.title : '') && (open.coupon || '') === (cp ? cp.coupon.code : '') && (open.aff_code || '') === (aff ? aff.user.aff_code : '') &&
            (open.seller_id || '') === (sellerId || '') && (open.offer_id || '') === (offer ? offer.id : '') && (open.parent_order_id || '') === (parent ? parent.id : '')) return { order_id: open.id, amount: amount, bump_dropped: bumpDropped, status: 'pending', method: 'link', pay_url: open.pay_url, card: { url: open.pay_url } };
      }
      var order = T('Orders').insert({
        status: 'pending', data_br: fmtDateTime(now()), course_id: c.id, course_title: c.title, user_id: existing ? existing.id : '',
        name: name.slice(0, 120), email: email, phone: phone, doc: doc, price: c.price, discount: round2(Math.max(0, c.price - price)), coupon: cp ? cp.coupon.code : '',
        amount: amount, method: amount > 0 ? (ip ? 'link' : method) : 'free', provider: amount > 0 ? payProvider() : '', installments: 1, aff_id: aff ? aff.user.id : '', aff_code: aff ? aff.user.aff_code : '',
        utm_source: trim(utm.source).slice(0, 120), utm_medium: trim(utm.medium).slice(0, 120), utm_campaign: trim(utm.campaign).slice(0, 120),
        utm_content: trim(utm.content).slice(0, 120), utm_term: trim(utm.term).slice(0, 120), src: src,
        fbp: trim(req.fbp).slice(0, 120), fbc: trim(req.fbc).slice(0, 200), ua: trim(req.ua).slice(0, 250),
        bump_type: bump ? bump.type : '', bump_ref: bump && bump.type === 'course' ? bump.course_id : '', bump_title: bump ? bump.title : '',
        bump_amount: bump ? bump.price : 0, bump_delivery: bump && bump.type === 'product' ? c.bump_delivery : '',
        parent_order_id: parent ? parent.id : '', offer_id: offer ? offer.id : '', seller_id: sellerId || '', banner_id: trim(req.banner_id).slice(0, 40)
      });
      var out = { order_id: order.id, amount: amount, bump_dropped: bumpDropped };
      if (amount <= 0) {
        approveOrder(order, { id: '', status: 'approved', status_detail: 'free', transaction_amount: 0, external_reference: order.id });
        return Object.assign(out, { status: 'approved', method: 'free', free: true });
      }
      var p = null;
      try {
        // InfinitePay: a pessoa escolhe Pix ou cartão na página deles ("card.url" atende também às páginas antigas em cache)
        if (ip) {
          var link = payLink(order, desc, splitList(c.methods || 'pix,card').indexOf('pix') > -1);
          return Object.assign(out, { status: 'pending', method: 'link', pay_url: link, card: { url: link } });
        }
        if (method === 'pix') {
          var expAt = now() + Math.max(30, conf.pix_expiration_min) * 60000;
          var px = env.pay.pix({ amount: amount, description: desc, email: email, name: name, doc: doc, order_id: order.id, notification_url: webhookUrl(), expires_at: expAt });
          T('Orders').update(order.id, { mp_payment_id: String(px.id), status_detail: px.status_detail || 'pending_waiting_transfer' });
          crmSend('pix_gerado', Object.assign(crmOrder(T('Orders').get(order.id), c), { pix_copia_cola: px.qr_code || '', expira_em: expAt }));
          return Object.assign(out, { status: 'pending', method: 'pix', pix: { qr_code: px.qr_code, qr_base64: px.qr_base64, ticket_url: px.ticket_url, expires_at: expAt } });
        }
        if (!(cd && cd.token)) {
          var pref = env.pay.preference({
            order_id: order.id, title: desc, amount: amount, email: email, name: name,
            max_installments: c.max_installments || conf.max_installments, notification_url: webhookUrl(),
            back_url: siteUrl() + 'obrigado.html?o=' + order.id, statement: conf.brand_name
          });
          T('Orders').update(order.id, { mp_preference_id: String(pref.id) });
          return Object.assign(out, { status: 'pending', method: 'card', card: { url: pref.init_point } });
        }
        p = env.pay.card({
          order_id: order.id, amount: amount, description: desc, email: email, name: name, doc: doc, token: String(cd.token),
          payment_method_id: trim(cd.payment_method_id), issuer_id: cd.issuer_id ? String(cd.issuer_id) : '',
          installments: clamp(cd.installments || 1, 1, c.max_installments || conf.max_installments), identification: cd.identification || null,
          notification_url: webhookUrl(), three_ds: conf.card_3ds, statement: conf.brand_name
        });
      } catch (e) {
        env.log('error', 'checkout', String(e.message || e), { order: order.id });
        T('Orders').update(order.id, { status: 'failed', status_detail: String(e.message || e).slice(0, 180) });
        throw err(!ip && cd && cd.token ? 'Não deu para processar o cartão. Confira os dados ou pague com Pix.' : 'Não conseguimos gerar o pagamento agora. Tente de novo em instantes ou fale com o suporte.', 'PAYMENT');
      }
      // cartão dentro da página: a cobrança já existe, então o resultado é tratado fora do try
      T('Orders').update(order.id, { mp_payment_id: String(p.id || ''), card_brand: trim(cd.payment_method_id).slice(0, 20), installments: Number(p.installments) || Number(cd.installments) || 1, status_detail: p.status_detail || '' });
      if (p.status === 'approved') {
        var ok = applyPayment(T('Orders').get(order.id), p);
        return Object.assign(out, { status: ok && ok.status === 'approved' ? 'approved' : 'pending', method: 'card' });
      }
      if (p.status_detail === 'pending_challenge' && p.three_ds_info) {
        return Object.assign(out, { status: 'challenge', method: 'card', payment_id: String(p.id), three_ds: { url: p.three_ds_info.external_resource_url, creq: p.three_ds_info.creq } });
      }
      if (mapStatus(p.status) === 'rejected') {
        T('Orders').update(order.id, { status: 'rejected', status_detail: p.status_detail || 'rejected' });
        crmSend('recusado', Object.assign(crmOrder(T('Orders').get(order.id), c), { motivo: cardMessage(p.status_detail) }));
        return Object.assign(out, { status: 'rejected', method: 'card', status_detail: p.status_detail, message: cardMessage(p.status_detail) });
      }
      return Object.assign(out, { status: 'pending', method: 'card', payment_id: String(p.id), status_detail: p.status_detail, message: cardMessage(p.status_detail) });
    };

    A.order = function (req) {
      var o = orderByNsu(req.order_id) || T('Orders').get(trim(req.order_id));
      need(o, 'Pedido não encontrado.', 'NOT_FOUND');
      // volta da InfinitePay: a página traz a transação e a fatura no endereço
      var tx = trim(req.transaction_nsu);
      if (tx && o.status !== 'approved' && !ipNotices(o).some(function (n) { return n.t === tx; })) o = ipNotice(o, tx, req.slug);
      // consulta quem cobra no máximo a cada 15 s por pedido (o aviso já aprova na hora)
      var fresh = true;
      if (!req.payment_id && env.cache) { var rk = 'rf:' + o.id; if (env.cache.get(rk)) fresh = false; else env.cache.put(rk, '1', 15); }
      if ((o.status === 'pending' && fresh) || req.payment_id) o = refreshOrder(o, trim(req.payment_id)) || o;
      var c = idx().byId[o.course_id];
      var out = {
        order: {
          id: o.id, status: o.status, amount: o.amount, method: o.method, course_id: o.course_id, course_slug: c ? c.slug : '', course_kind: c ? c.kind || '' : '', course_title: o.course_title,
          email_masked: maskEmail(o.email), created_at: o.created_at, paid_at: o.paid_at, aff_code: o.aff_code, status_detail: o.status_detail,
          message: o.method === 'card' && (o.status === 'rejected' || o.status === 'pending') && o.status_detail ? cardMessage(o.status_detail) : '',
          bump: o.bump_type ? { type: o.bump_type, title: o.bump_title, amount: o.bump_amount, delivery: o.status === 'approved' && o.bump_type === 'product' ? o.bump_delivery : '' } : null,
          parent_order_id: o.parent_order_id, pay_url: o.status === 'pending' && o.pay_url && o.pay_expires > now() ? o.pay_url : '', provider: o.provider || (o.amount > 0 ? 'mercadopago' : ''),
          subscription: !!o.sub_id, product_url: c ? (o.sub_id ? subPayLink(c) : productUrl(c, o.status === 'approved')) : ''
        },
        pixel_ids: c ? [c.pixel_id || cfg().pixel_id].filter(Boolean) : []
      };
      if (o.status === 'approved') {
        var u = T('Users').get(o.user_id);
        out.has_password = !!(u && u.pass_hash);
        if (u && !u.pass_hash && u.first_token && now() - o.paid_at < 2 * 3600e3) out.first_token = u.first_token;
        var up = upsellFor(o);
        if (up) out.upsell = up;
      }
      return out;
    };

    A.register = function (req) {
      var conf = cfg();
      var name = trim(req.name), email = normEmail(req.email), pw = String(req.password || '');
      need(name.length >= 2, 'Informe seu nome.');
      need(validEmail(email), 'Informe um e-mail válido.');
      need(pw.length >= 6, 'A senha precisa ter pelo menos 6 caracteres.');
      rateLimit('reg:' + email, 5, 900);
      var ex = findUserByEmail(email);
      // a conta é uma só para todas as áreas; a mensagem não diz em qual área ela nasceu
      if (ex) throw err(ex.pass_hash ? 'Este e-mail já tem uma conta BRASA. Entre com a mesma senha.' : 'Este e-mail já tem uma conta BRASA, ainda sem senha. Use "Esqueci minha senha" para criar a sua.', 'EXISTS');
      var asAff = req.as === 'affiliate' && conf.affiliate_program;
      var salt = rand(16);
      var u = T('Users').insert({
        name: name.slice(0, 120), email: email, phone: digits(req.phone), salt: salt, pass_hash: hashPw(pw, salt),
        roles: asAff ? 'student,affiliate' : 'student', status: 'active', xp: 0, last_seen: now(),
        areas: areaKey(req.area) || 'cursos',
        aff_code: asAff ? uniqueAffCode(name) : '', pix_key: asAff ? trim(req.pix_key).slice(0, 120) : '', instagram: asAff ? trim(req.instagram).slice(0, 60) : ''
      });
      return { token: makeToken(u), user: publicUser(u) };
    };

    A.login = function (req) {
      var email = normEmail(req.email), pw = String(req.password || '');
      need(validEmail(email) && pw, 'Informe e-mail e senha.');
      rateLimit('rl:' + email, 8, 900);
      var u = findUserByEmail(email);
      if (u && !u.pass_hash) throw err('Você ainda não criou sua senha. Toque em "Esqueci minha senha" para receber um código por e-mail.', 'NO_PASSWORD');
      need(u && u.pass_hash === hashPw(pw, u.salt), 'E-mail ou senha incorretos.', 'BAD_LOGIN');
      need(u.status !== 'blocked', 'Esta conta está bloqueada. Fale com o suporte.', 'FORBIDDEN');
      if (req.as === 'admin') need(hasRole(u, 'admin'), 'Esta conta não é de administrador.', 'FORBIDDEN');
      if (req.as === 'seller') need(isSeller(u) || hasRole(u, 'admin'), 'Esta conta não faz parte do time comercial.', 'FORBIDDEN');
      if (env.cache) safe(function () { env.cache.del('rl:' + email); });
      var joined = !req.as && markArea(u, req.area);
      u = T('Users').update(u.id, { last_seen: now() });
      var out = { token: makeToken(u, req.as === 'admin' ? 7 : 30), user: publicUser(u) };
      if (joined) out.joined_area = areaBrand(req.area);
      return out;
    };

    A.forgot = function (req) {
      var email = normEmail(req.email);
      need(validEmail(email), 'Informe um e-mail válido.');
      rateLimit('fg:' + email, 4, 1800);
      var u = findUserByEmail(email), out = { sent: true };
      if (u && u.status !== 'blocked') {
        var code = rand(6, '0123456789');
        T('Users').update(u.id, { reset_code: env.sha256(code + u.salt), reset_exp: now() + 30 * 60000 });
        var pc = trim(req.product) ? idx().bySlug[trim(req.product)] : null;
        var back = pc && pc.billing === 'subscription' && pc.game_url ? safe(function () { return appLink(u, pc, 'senha'); }, 'app-link') : '';
        sendTpl('code', u.email, { nome: u.name, primeiro_nome: firstName(u.name), codigo: code, codigo_html: codeHtml(code) }, back || '', u.id);
        if (env.isDemo) out.demo_code = code;
      }
      return out;
    };

    A.reset = function (req) {
      var email = normEmail(req.email), code = digits(req.code), pw = String(req.password || '');
      need(pw.length >= 6, 'A nova senha precisa ter pelo menos 6 caracteres.');
      rateLimit('rs:' + email, 6, 1800);
      var u = findUserByEmail(email);
      need(u && u.reset_code && u.reset_exp > now() && u.reset_code === env.sha256(code + u.salt), 'Código inválido ou expirado. Peça um novo.');
      var salt = rand(16);
      u = T('Users').update(u.id, { salt: salt, pass_hash: hashPw(pw, salt), reset_code: '', reset_exp: 0, first_token: '', last_seen: now() });
      return { token: makeToken(u), user: publicUser(u) };
    };

    A.firstAccess = function (req) {
      var tok = trim(req.first), pw = String(req.password || '');
      need(tok.length >= 20, 'Link de primeiro acesso inválido.');
      need(pw.length >= 6, 'A senha precisa ter pelo menos 6 caracteres.');
      var u = T('Users').find(function (x) { return x.first_token === tok; });
      need(u, 'Este link já foi usado ou expirou. Use "Esqueci minha senha".', 'NOT_FOUND');
      var salt = rand(16), patch = { salt: salt, pass_hash: hashPw(pw, salt), first_token: '', last_seen: now() };
      if (trim(req.name).length >= 2) patch.name = trim(req.name).slice(0, 120);
      u = T('Users').update(u.id, patch);
      markArea(u, req.area);
      return { token: makeToken(u), user: publicUser(u) };
    };

    A.firstInfo = function (req) {
      var tok = trim(req.first);
      var u = tok.length >= 20 ? T('Users').find(function (x) { return x.first_token === tok; }) : null;
      need(u, 'Este link já foi usado ou expirou. Use "Esqueci minha senha".', 'NOT_FOUND');
      return { name: u.name, email_masked: maskEmail(u.email) };
    };

    A.certificate = function (req) {
      var code = trim(req.code).toUpperCase();
      var x = T('Certificates').find(function (r) { return r.code === code; });
      need(x, 'Certificado não encontrado. Confira o código.', 'NOT_FOUND');
      var c = idx().byId[x.course_id];
      return { code: x.code, name: x.name, course_title: x.course_title, hours: x.hours, issued_at: x.created_at, course_slug: c ? c.slug : '', instructor: c ? c.instructor_name : '', brand: cfg().brand_name };
    };

    /* ----- aluno ----- */
    A.me = function (req) {
      var u = auth(req), I = idx(), rows = progressRows(u.id);
      var have = badgesOf(u);
      var certs = T('Certificates').where(function (x) { return x.user_id === u.id; });
      return {
        user: publicUser(u),
        badges: BADGES.map(function (b) { return Object.assign({ unlocked: have.indexOf(b.id) > -1 }, b); }),
        ranks: RANKS,
        stats: {
          lessons_done: rows.filter(function (p) { return p.status === 'done'; }).length,
          courses: Object.keys(enrollMap(u.id)).length,
          certificates: certs.length,
          minutes: rows.filter(function (p) { return p.status === 'done'; }).reduce(function (s, p) { var l = I.lessonById[p.lesson_id]; return s + (l ? l.duration_min : 0); }, 0)
        },
        certificates: certs.map(function (x) { return { code: x.code, course_title: x.course_title, hours: x.hours, issued_at: x.created_at, course_id: x.course_id }; })
      };
    };

    A.home = function (req) {
      var u = auth(req), I = idx(), ens = enrollMap(u.id), rows = progressRows(u.id), mine = list(u), t = now();
      var courses = I.courses.filter(function (c) { return VISIBLE[c.status] && areaOfCourse(c) === 'cursos'; })
        .sort(function (a, b) { return (b.featured - a.featured) || byOrder(a, b); })
        .map(function (c) {
          var o = coursePub(c, I);
          o.owned = !!ens[c.id];
          o.in_list = mine.indexOf(c.id) > -1;
          o.is_new = t - (c.released_at || c.created_at) < 14 * DAY;
          o.progress = o.owned ? courseProgress(c, I, rows) : null;
          o.new_lessons = o.owned ? (I.seq[c.id] || []).filter(function (l) { return t - l.created_at < 7 * DAY && l.created_at > ens[c.id].created_at; }).length : 0;
          o.expires_at = o.owned ? ens[c.id].expires_at : 0;
          return o;
        });
      var cont = courses.filter(function (c) { return c.owned && c.progress && c.progress.last_at && c.progress.pct < 100; })
        .sort(function (a, b) { return b.progress.last_at - a.progress.last_at; })
        .map(function (c) {
          var l = I.lessonById[c.progress.next_lesson_id] || {};
          return { course_id: c.id, slug: c.slug, title: c.title, banner: c.banner, poster: c.poster, color: c.color, show_title: c.show_title, lesson_id: l.id || '', lesson_title: l.title || '', label: l.label || '', lesson_pct: l.id === c.progress.last_lesson_id ? c.progress.last_pct : 0, course_pct: c.progress.pct, at: c.progress.last_at };
        });
      var notes = [];
      courses.forEach(function (c) {
        if (!c.owned) return;
        (I.seq[c.id] || []).forEach(function (l) { if (t - l.created_at < 14 * DAY && l.created_at > ens[c.id].created_at) notes.push({ course_id: c.id, slug: c.slug, course_title: c.title, lesson_id: l.id, lesson_title: l.title, label: l.label, at: l.created_at }); });
      });
      courses.forEach(function (c) {
        var raw = I.byId[c.id], at = raw && raw.released_at;
        if (c.status === 'published' && !c.owned && c.in_list && at && t - at < 14 * DAY) notes.push({ kind: 'launch', course_id: c.id, slug: c.slug, course_title: c.title, at: at });
      });
      notes.sort(function (a, b) { return b.at - a.at; });
      return { user: publicUser(u), courses: courses, continue: cont, notifications: notes.slice(0, 20), banners: safe(function () { return bannersFor(u, I, ens); }, 'banners') || [] };
    };

    A.course = function (req) {
      var u = auth(req), I = idx(), c = I.bySlug[trim(req.slug)] || I.byId[trim(req.id)];
      need(c && VISIBLE[c.status], 'Curso não encontrado.', 'NOT_FOUND');
      var en = owns(u.id, c.id), rows = progressRows(u.id), pm = {};
      rows.forEach(function (p) { if (p.course_id === c.id) pm[p.lesson_id] = p; });
      var o = coursePub(c, I, { marketing: true }), t = now();
      o.seasons.forEach(function (s) {
        var opens = seasonOpensAt(I.seasonById[s.id], en);
        s.opens_at = opens;
        s.locked = !en ? 'not_owned' : (opens > t ? 'drip' : '');
        s.lessons.forEach(function (l) {
          var p = pm[l.id];
          l.done = !!(p && p.status === 'done');
          l.position = p ? p.position : 0;
          l.pct = l.done ? 100 : (p && l.duration_min ? Math.min(99, Math.round(p.position / (l.duration_min * 60) * 100)) : 0);
          l.locked = l.free_preview ? '' : s.locked;
          l.is_new = !!(en && t - l.created_at < 7 * DAY && l.created_at > en.created_at);
        });
      });
      var cert = en ? T('Certificates').find(function (x) { return x.user_id === u.id && x.course_id === c.id; }) : null;
      return {
        course: o, owned: !!en, in_list: list(u).indexOf(c.id) > -1,
        enrollment: en ? { created_at: en.created_at, expires_at: en.expires_at, source: en.source } : null,
        progress: courseProgress(c, I, rows), certificate: cert ? cert.code : ''
      };
    };

    A.lesson = function (req) {
      var u = auth(req), I = idx(), l = I.lessonById[trim(req.lesson_id)];
      need(l, 'Aula não encontrada.', 'NOT_FOUND');
      var c = I.byId[l.course_id], s = I.seasonById[l.season_id];
      need(c && VISIBLE[c.status], 'Curso indisponível.', 'NOT_FOUND');
      var en = owns(u.id, c.id);
      if (!l.free_preview) {
        need(en, 'Desbloqueie o curso para assistir a esta aula.', 'LOCKED');
        var opens = seasonOpensAt(s, en);
        need(opens <= now(), 'Esta temporada libera em ' + fmtDate(opens) + '.', 'LOCKED');
      }
      var seq = I.seq[c.id], i = seq.indexOf(l);
      var p = T('Progress').find(function (x) { return x.user_id === u.id && x.lesson_id === l.id; });
      if (!p && en) p = T('Progress').insert({ user_id: u.id, course_id: c.id, lesson_id: l.id, status: 'started', position: 0 });
      else if (p && en) T('Progress').update(p.id, {});
      var rows = progressRows(u.id), pm = {};
      rows.forEach(function (r) { if (r.course_id === c.id) pm[r.lesson_id] = r; });
      function isLocked(x) {
        if (x.free_preview) return false;
        if (!en) return true;
        return seasonOpensAt(I.seasonById[x.season_id], en) > now();
      }
      function brief(x) { return x ? { id: x.id, title: x.title, label: x.label, duration_min: x.duration_min, locked: isLocked(x), done: !!(pm[x.id] && pm[x.id].status === 'done'), thumb: x.thumb } : null; }
      return {
        lesson: {
          id: l.id, title: l.title, description: l.description, video_url: l.video_url, duration_min: l.duration_min, materials: J(l.materials, []),
          free_preview: l.free_preview, thumb: l.thumb, label: l.label, season_id: l.season_id, course_id: c.id,
          done: !!(p && p.status === 'done'), position: p ? p.position : 0, note: p ? p.note : '', liked: !!(p && p.liked)
        },
        course: { id: c.id, slug: c.slug, title: c.title, banner: c.banner, poster: c.poster, color: c.color === '' ? '' : Number(c.color), show_title: c.show_title, price: c.price, anchor_price: c.anchor_price },
        owned: !!en,
        season: s ? { id: s.id, title: s.title, n: l.season_n } : null,
        prev: brief(seq[i - 1]), next: brief(seq[i + 1]),
        playlist: (I.seasonsOf[c.id] || []).map(function (ss, si) {
          return { id: ss.id, n: si + 1, title: ss.title, lessons: (I.lessonsOf[ss.id] || []).map(brief) };
        })
      };
    };

    A.progress = function (req) {
      var u = auth(req), I = idx(), l = I.lessonById[trim(req.lesson_id)];
      need(l, 'Aula não encontrada.', 'NOT_FOUND');
      var c = I.byId[l.course_id], en = owns(u.id, c.id);
      if (!en) return { xp_gained: 0, saved: false };
      var p = T('Progress').find(function (x) { return x.user_id === u.id && x.lesson_id === l.id; });
      if (!p) p = T('Progress').insert({ user_id: u.id, course_id: c.id, lesson_id: l.id, status: 'started', position: 0 });
      var patch = {};
      if (req.position != null && !isNaN(Number(req.position))) patch.position = Math.max(0, Math.round(Number(req.position)));
      var res = { xp_gained: 0, level_up: false, badges_new: [], course_done: false, saved: true };
      if (req.done === false && p.status === 'done') { patch.status = 'started'; patch.completed_at = 0; }
      if (req.done && p.status !== 'done') {
        patch.status = 'done'; patch.completed_at = now();
        var gain = l.xp || 50, up = {}, today = dayKey(now());
        if (u.streak_day !== today) {
          var st = u.streak_day === dayKey(now() - DAY) ? (u.streak || 0) + 1 : 1;
          up.streak = st; up.streak_day = today; gain += Math.min(10 * st, 100);
        }
        T('Progress').update(p.id, patch);
        var rows = progressRows(u.id), prog = courseProgress(c, I, rows), curso = areaOfCourse(c) === 'cursos';
        // chegou na metade do curso: o Sucesso do Cliente do CRM pergunta como está indo
        if (curso && prog.total >= 4 && prog.done * 2 >= prog.total && (prog.done - 1) * 2 < prog.total) crmSend('progresso_metade', Object.assign(crmCourse(c), { nome: u.name, email: u.email, telefone: u.phone, detalhe: prog.done + ' de ' + prog.total + ' aulas' }));
        // certificado é de curso: terminar as aulas de um sistema não gera certificado
        if (curso && prog.total && prog.done === prog.total) {
          var cert = T('Certificates').find(function (x) { return x.user_id === u.id && x.course_id === c.id; });
          if (!cert) { gain += 500; cert = certificateFor(u, c, I); res.course_done = true; }
          res.certificate_code = cert.code;
          if (res.course_done && !hasRole(u, 'affiliate') && cfg().affiliate_program && c.aff_enabled) res.aff_invite = { course_id: c.id, course_title: c.title, commission: c.aff_commission };
        }
        var lvBefore = levelOf(u.xp || 0), xp = (u.xp || 0) + gain, lvAfter = levelOf(xp);
        up.xp = xp;
        var b = evalBadges(u, { rows: rows, justCompleted: true, streak: up.streak });
        if (b.fresh.length) up.badges = b.all.join(',');
        u = T('Users').update(u.id, up);
        res.xp_gained = gain; res.level_up = lvAfter > lvBefore; res.level = lvAfter; res.rank = rankOf(lvAfter);
        res.badges_new = badgeObjs(b.fresh); res.progress = prog; res.user = publicUser(u);
        return res;
      }
      if (Object.keys(patch).length) T('Progress').update(p.id, patch);
      return res;
    };

    A.note = function (req) {
      var u = auth(req), l = idx().lessonById[trim(req.lesson_id)];
      need(l, 'Aula não encontrada.', 'NOT_FOUND');
      need(owns(u.id, l.course_id) || l.free_preview, 'Desbloqueie o curso para fazer anotações.', 'LOCKED');
      var p = T('Progress').find(function (x) { return x.user_id === u.id && x.lesson_id === l.id; });
      var text = String(req.text || '').slice(0, 5000);
      if (p) T('Progress').update(p.id, { note: text }); else T('Progress').insert({ user_id: u.id, course_id: l.course_id, lesson_id: l.id, status: 'started', note: text });
      var b = evalBadges(u, {});
      if (b.fresh.length) T('Users').update(u.id, { badges: b.all.join(',') });
      return { saved: true, badges_new: badgeObjs(b.fresh) };
    };

    A.like = function (req) {
      var u = auth(req), l = idx().lessonById[trim(req.lesson_id)];
      need(l, 'Aula não encontrada.', 'NOT_FOUND');
      var p = T('Progress').find(function (x) { return x.user_id === u.id && x.lesson_id === l.id; });
      var v = !!req.value;
      if (p) T('Progress').update(p.id, { liked: v }); else T('Progress').insert({ user_id: u.id, course_id: l.course_id, lesson_id: l.id, status: 'started', liked: v });
      return { liked: v };
    };

    A.mylist = function (req) {
      var u = auth(req), id = trim(req.course_id), l = list(u);
      need(idx().byId[id], 'Produto não encontrado.', 'NOT_FOUND');
      var i = l.indexOf(id);
      if (i > -1) l.splice(i, 1); else l.unshift(id);
      T('Users').update(u.id, { my_list: l.join(',') });
      return { in_list: i < 0, my_list: l };
    };

    A.profile = function (req) {
      var u = auth(req), patch = {}, out = {};
      if (req.name != null) { need(trim(req.name).length >= 2, 'Informe seu nome.'); patch.name = trim(req.name).slice(0, 120); }
      if (req.phone != null) patch.phone = digits(req.phone).slice(0, 13);
      if (req.avatar != null) patch.avatar = trim(req.avatar).slice(0, 400);
      if (req.avatar_color != null) patch.avatar_color = req.avatar_color === '' ? '' : clamp(req.avatar_color, 0, 5);
      if (req.password) {
        need(String(req.password).length >= 6, 'A nova senha precisa ter pelo menos 6 caracteres.');
        if (u.pass_hash) need(hashPw(String(req.current_password || ''), u.salt) === u.pass_hash, 'A senha atual não confere.');
        var salt = rand(16); patch.salt = salt; patch.pass_hash = hashPw(String(req.password), salt); patch.first_token = '';
      }
      u = T('Users').update(u.id, patch);
      if (req.password) out.token = makeToken(u);
      out.user = publicUser(u);
      return out;
    };

    /* ----- suporte (aluno e afiliado) ----- */
    A.chat = function (req) {
      var u = auth(req);
      var msgs = T('Messages').where(function (m) { return m.thread === u.id; }).sort(function (a, b) { return a.ts - b.ts; });
      msgs.forEach(function (m) { if (m.from === 'admin' && !m.read_user) T('Messages').update(m.id, { read_user: true }); });
      return { messages: msgs.slice(-200).map(function (m) { return { id: m.id, ts: m.ts, from: m.from === 'admin' ? 'admin' : 'me', text: m.text }; }) };
    };
    A.chatUnread = function (req) {
      var u = auth(req);
      return { unread: T('Messages').where(function (m) { return m.thread === u.id && m.from === 'admin' && !m.read_user; }).length };
    };
    A.chatSend = function (req) {
      var u = auth(req), text = trim(req.text).slice(0, 2000);
      need(text, 'Escreva sua mensagem.');
      rateLimit('msg:' + u.id, 20, 300);
      var m = T('Messages').insert({ thread: u.id, from: 'user', text: text, read_admin: false, read_user: true });
      crmSend('chat_aluno', { nome: u.name, email: u.email, telefone: u.phone, texto: text, msg_id: m.id, afiliado: hasRole(u, 'affiliate') });
      return { message: { id: m.id, ts: m.ts, from: 'me', text: m.text } };
    };

    /* ----- afiliado ----- */
    A.affJoin = function (req) {
      var u = auth(req), conf = cfg();
      need(conf.affiliate_program, 'O programa de afiliados está fechado no momento.');
      var patch = { roles: withRole(u, 'affiliate') };
      if (!u.aff_code) patch.aff_code = uniqueAffCode(u.name);
      if (req.pix_key != null) patch.pix_key = trim(req.pix_key).slice(0, 120);
      if (req.instagram != null) patch.instagram = trim(req.instagram).replace(/^@/, '').slice(0, 60);
      u = T('Users').update(u.id, patch);
      return { user: publicUser(u) };
    };

    function affLinks(c, code) {
      var base = siteUrl() + 'lp.html?c=' + encodeURIComponent(c.slug) + '&ref=' + encodeURIComponent(code);
      return { lp: base, checkout: siteUrl() + 'checkout.html?c=' + encodeURIComponent(c.slug) + '&ref=' + encodeURIComponent(code), static: c.lp_static_url ? c.lp_static_url + '?ref=' + encodeURIComponent(code) : '' };
    }

    A.affHome = function (req) {
      var u = auth(req, 'affiliate'), I = idx(), days = clamp(req.days || 30, 7, 365), t = now(), since = t - days * DAY;
      var affs = T('Affiliations').where(function (a) { return a.user_id === u.id; });
      var clicks = T('Clicks').where(function (k) { return k.aff_code === u.aff_code && k.ts >= since && k.type === 'view'; });
      var orders = T('Orders').where(function (o) { return o.aff_id === u.id; });
      var comms = T('Commissions').where(function (m) { return m.aff_id === u.id && m.kind !== 'seller'; });
      var commByOrder = {}; comms.forEach(function (m) { commByOrder[m.order_id] = m; });
      var sold = orders.filter(function (o) { return o.status === 'approved' && o.paid_at >= since; });
      var k = { clicks: clicks.length, sales: sold.length, revenue: 0, commission: 0, pending: 0, available: 0, paid: 0 };
      sold.forEach(function (o) { k.revenue += o.amount; k.commission += commByOrder[o.id] ? commByOrder[o.id].amount : 0; });
      comms.forEach(function (m) { var st = commStatus(m); if (st === 'pending') k.pending += m.amount; else if (st === 'available') k.available += m.amount; else if (st === 'paid') k.paid += m.amount; });
      ['revenue', 'commission', 'pending', 'available', 'paid'].forEach(function (x) { k[x] = round2(k[x]); });
      k.conv = k.clicks ? Math.round(k.sales / k.clicks * 1000) / 10 : 0;
      var series = [], map = {};
      for (var i = days - 1; i >= 0; i--) { var key = dayKey(t - i * DAY); map[key] = { d: key, label: dayLabel(key), clicks: 0, sales: 0, commission: 0 }; series.push(map[key]); }
      clicks.forEach(function (c) { var s = map[dayKey(c.ts)]; if (s) s.clicks++; });
      sold.forEach(function (o) { var s = map[dayKey(o.paid_at)]; if (s) { s.sales++; s.commission = round2(s.commission + (commByOrder[o.id] ? commByOrder[o.id].amount : 0)); } });
      // ranking do mês (vendas aprovadas)
      var mk = dayKey(t).slice(0, 7), counts = {};
      T('Orders').where(function (o) { return o.status === 'approved' && o.aff_id && dayKey(o.paid_at).slice(0, 7) === mk; }).forEach(function (o) { counts[o.aff_id] = (counts[o.aff_id] || 0) + 1; });
      var ranking = Object.keys(counts).map(function (id) { var x = T('Users').get(id); return { id: id, name: x ? maskName(x.name) : 'Afiliado', sales: counts[id], me: id === u.id }; })
        .sort(function (a, b) { return b.sales - a.sales; });
      var myPos = 0; ranking.forEach(function (r, ix) { r.pos = ix + 1; if (r.me) myPos = r.pos; });
      return {
        profile: { name: u.name, email: u.email, aff_code: u.aff_code, pix_key: u.pix_key, instagram: u.instagram },
        days: days, kpis: k, series: series,
        ranking: ranking.slice(0, 10).map(function (r) { return { pos: r.pos, name: r.name, sales: r.sales, me: r.me }; }), my_pos: myPos, my_sales_month: counts[u.id] || 0,
        affiliations: affs.map(function (a) {
          var c = I.byId[a.course_id]; if (!c) return null;
          var pct = a.commission > 0 ? a.commission : c.aff_commission;
          var cl = clicks.filter(function (x) { return x.course_id === c.id; }).length;
          var so = sold.filter(function (o) { return o.course_id === c.id; });
          return {
            id: a.id, status: a.status, created_at: a.created_at, pixel_id: a.pixel_id, commission_pct: pct,
            est_commission: round2(c.price * pct / 100),
            course: { id: c.id, slug: c.slug, title: c.title, banner: c.banner, poster: c.poster, color: c.color === '' ? '' : Number(c.color), show_title: c.show_title, price: c.price, status: c.status },
            links: a.status === 'approved' ? affLinks(c, u.aff_code) : null,
            materials: a.status === 'approved' ? c.aff_materials : '',
            clicks: cl, sales: so.length, commission: round2(so.reduce(function (s, o) { return s + (commByOrder[o.id] ? commByOrder[o.id].amount : 0); }, 0))
          };
        }).filter(Boolean),
        recent: orders.filter(function (o) { return o.status === 'approved' || o.status === 'refunded' || o.status === 'chargeback'; })
          .sort(function (a, b) { return (b.paid_at || b.created_at) - (a.paid_at || a.created_at); }).slice(0, 10)
          .map(function (o) { var m = commByOrder[o.id]; return { id: o.id, at: o.paid_at || o.created_at, course_title: o.course_title, buyer: maskName(o.name), amount: o.amount, commission: m ? m.amount : 0, status: o.status, commission_status: m ? commStatus(m) : '' }; })
      };
    };

    A.affMarket = function (req) {
      var u = auth(req, 'affiliate'), I = idx(), conf = cfg();
      var mine = {}; T('Affiliations').where(function (a) { return a.user_id === u.id; }).forEach(function (a) { mine[a.course_id] = a; });
      return {
        courses: I.courses.filter(function (c) { return c.status === 'published' && c.aff_enabled; }).sort(byOrder).map(function (c) {
          var a = mine[c.id], pct = a && a.commission > 0 ? a.commission : c.aff_commission;
          var o = coursePub(c, I, { seasons: false });
          o.commission_pct = pct; o.est_commission = round2(c.price * pct / 100);
          o.cookie_days = c.aff_cookie_days || conf.aff_default_cookie_days; o.auto_approve = c.aff_auto;
          o.aff_status = a ? a.status : 'none'; o.affiliation_id = a ? a.id : '';
          o.materials = a && a.status === 'approved' ? c.aff_materials : '';
          o.links = a && a.status === 'approved' ? affLinks(c, u.aff_code) : null;
          return o;
        })
      };
    };

    A.affRequest = function (req) {
      var u = auth(req, 'affiliate'), c = idx().byId[trim(req.course_id)];
      need(c && c.status === 'published' && c.aff_enabled, 'Este ' + (c ? wordsOf(c).noun : 'produto') + ' não aceita afiliados no momento.');
      var a = T('Affiliations').find(function (x) { return x.user_id === u.id && x.course_id === c.id; });
      if (a) {
        need(a.status !== 'blocked', 'Sua afiliação a este ' + wordsOf(c).noun + ' foi bloqueada. Fale com o suporte.');
        if (a.status === 'rejected') a = T('Affiliations').update(a.id, { status: c.aff_auto ? 'approved' : 'pending' });
      } else {
        a = T('Affiliations').insert({ user_id: u.id, course_id: c.id, status: c.aff_auto ? 'approved' : 'pending', commission: 0 });
      }
      return { status: a.status, affiliation_id: a.id, links: a.status === 'approved' ? affLinks(c, u.aff_code) : null };
    };

    A.affSales = function (req) {
      var u = auth(req, 'affiliate'), from = Number(req.from) || 0, to = Number(req.to) || now() + DAY;
      var comms = {}; T('Commissions').where(function (m) { return m.aff_id === u.id && m.kind !== 'seller'; }).forEach(function (m) { comms[m.order_id] = m; });
      var rows = T('Orders').where(function (o) {
        var at = o.paid_at || o.created_at;
        return o.aff_id === u.id && at >= from && at <= to && (!req.course_id || o.course_id === req.course_id) && (o.status === 'approved' || o.status === 'refunded' || o.status === 'chargeback');
      }).sort(function (a, b) { return (b.paid_at || b.created_at) - (a.paid_at || a.created_at); });
      var tot = { count: 0, revenue: 0, commission: 0 };
      var out = rows.map(function (o) {
        var m = comms[o.id];
        if (o.status === 'approved') { tot.count++; tot.revenue += o.amount; tot.commission += m ? m.amount : 0; }
        return { id: o.id, at: o.paid_at || o.created_at, course_title: o.course_title, buyer: maskName(o.name), buyer_email: maskEmail(o.email), amount: o.amount, method: o.method, status: o.status, commission: m ? m.amount : 0, commission_status: m ? commStatus(m) : '', release_at: m ? m.release_at : 0 };
      });
      tot.revenue = round2(tot.revenue); tot.commission = round2(tot.commission);
      var pays = T('Payouts').where(function (p) { return p.aff_id === u.id; }).sort(function (a, b) { return b.created_at - a.created_at; });
      return { sales: out, totals: tot, payouts: pays.map(function (p) { return { id: p.id, at: p.created_at, amount: p.amount, count: p.count, note: p.note }; }) };
    };

    A.affSettings = function (req) {
      var u = auth(req, 'affiliate'), patch = {};
      if (req.pix_key != null) patch.pix_key = trim(req.pix_key).slice(0, 120);
      if (req.instagram != null) patch.instagram = trim(req.instagram).replace(/^@/, '').slice(0, 60);
      if (req.name != null && trim(req.name).length >= 2) patch.name = trim(req.name).slice(0, 120);
      u = T('Users').update(u.id, patch);
      return { profile: { name: u.name, email: u.email, aff_code: u.aff_code, pix_key: u.pix_key, instagram: u.instagram } };
    };

    A.affPixel = function (req) {
      var u = auth(req, 'affiliate'), a = T('Affiliations').get(trim(req.affiliation_id));
      need(a && a.user_id === u.id, 'Afiliação não encontrada.', 'NOT_FOUND');
      var px = digits(req.pixel_id);
      need(!px || (px.length >= 10 && px.length <= 20), 'O ID do Pixel tem entre 10 e 20 números.');
      T('Affiliations').update(a.id, { pixel_id: px });
      return { pixel_id: px };
    };

    /* ----- administrador ----- */
    function adminCourseView(c, I) {
      var o = Object.assign({}, c);
      o.faq = J(c.faq, []); o.testimonials = J(c.testimonials, []); o.lp = J(c.lp, null); o.ads = J(c.ads, null);
      o.bump_preview = bumpOf(c, I);
      o.color = c.color === '' ? '' : Number(c.color);
      o.methods = splitList(c.methods || 'pix,card');
      o.stats = statsOf(c, I);
      o.seasons = (I.seasonsOf[c.id] || []).map(function (s, si) {
        return Object.assign({ n: si + 1 }, s, { lessons: (I.lessonsOf[s.id] || []).map(function (l) { return Object.assign({}, l, { materials: J(l.materials, []) }); }) });
      });
      var site = siteUrl();
      o.links = { lp: site + 'lp.html?c=' + encodeURIComponent(c.slug), checkout: site + 'checkout.html?c=' + encodeURIComponent(c.slug), app: productUrl(c), static: c.lp_static_url };
      return o;
    }

    /* ----- anúncios: números da Meta cruzados com as vendas reais (UTM) ----- */
    // Na Meta, em "Parâmetros de URL" do anúncio, use: utm_source=meta&utm_medium=paid&utm_campaign={{campaign.name}}&utm_content={{ad.name}}&utm_term={{adset.name}}
    var ADS_UTM = 'utm_source=meta&utm_medium=paid&utm_campaign={{campaign.name}}&utm_content={{ad.name}}&utm_term={{adset.name}}';
    function isAdsOrder(o) { return /^(meta|facebook|fb|instagram|ig|an|messenger|threads)$/i.test(trim(o.utm_source)) && !/organic|bio|org/i.test(trim(o.utm_medium)) || /^(paid|cpc|ads|pago|paid_social|cpm)$/i.test(trim(o.utm_medium)); }
    function nkey(s) { return String(s || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9]+/g, ''); }
    function actionVal(list, types) {
      var v = 0;
      (list || []).some(function (a) { if (types.indexOf(a.action_type) > -1) { v = Number(a.value) || 0; return true; } return false; });
      return v;
    }
    var BUY = ['purchase', 'omni_purchase', 'offsite_conversion.fb_pixel_purchase'];
    var CHK = ['initiate_checkout', 'omni_initiated_checkout', 'offsite_conversion.fb_pixel_initiate_checkout'];
    function upsertAd(row) {
      var ex = T('AdStats').find(function (x) { return x.date === row.date && (row.ad_id ? x.ad_id === row.ad_id : nkey(x.campaign) === nkey(row.campaign) && nkey(x.ad) === nkey(row.ad) && nkey(x.adset) === nkey(row.adset)); });
      if (ex) T('AdStats').update(ex.id, row); else T('AdStats').insert(row);
    }
    /** Puxa da API de anúncios da Meta o desempenho diário por anúncio dos últimos N dias. */
    function adsSync(days) {
      var conf = cfg(), token = env.secret('META_ADS_TOKEN'), acc = digits(conf.meta_ad_account);
      if (!token || !acc || !env.metaGet) return { skipped: true };
      var until = dayKey(now()), since = dayKey(now() - (Math.max(1, Math.min(90, days || 30)) - 1) * DAY);
      var path = 'act_' + acc + '/insights', n = 0, pages = 0;
      var params = { level: 'ad', time_increment: 1, time_range: JSON.stringify({ since: since, until: until }), limit: 500,
        fields: 'campaign_id,campaign_name,adset_id,adset_name,ad_id,ad_name,spend,impressions,reach,clicks,inline_link_clicks,actions,action_values' };
      var r = env.metaGet(conf.meta_api_version || 'v24.0', path, params, token);
      while (r) {
        if (r.error) { env.setConfig({ ads_last_error: String(r.error.message || 'erro').slice(0, 300), ads_last_sync: now() }); cfgCache = null; throw err('A Meta recusou: ' + (r.error.message || 'erro'), 'ADS'); }
        (r.data || []).forEach(function (x) {
          upsertAd({ date: x.date_start, campaign_id: x.campaign_id, campaign: x.campaign_name, adset_id: x.adset_id, adset: x.adset_name, ad_id: x.ad_id, ad: x.ad_name,
            spend: round2(Number(x.spend) || 0), impressions: Number(x.impressions) || 0, reach: Number(x.reach) || 0, clicks: Number(x.clicks) || 0, link_clicks: Number(x.inline_link_clicks) || 0,
            lp_views: actionVal(x.actions, ['landing_page_view', 'omni_landing_page_view']), checkouts: actionVal(x.actions, CHK), purchases: actionVal(x.actions, BUY),
            purchase_value: round2(actionVal(x.action_values, BUY)), source: 'api' });
          n++;
        });
        pages++;
        var next = r.paging && r.paging.next;
        r = next && pages < 30 ? env.metaGet('', next, null, token) : null;
      }
      env.setConfig({ ads_last_sync: now(), ads_last_error: '' }); cfgCache = null;
      return { rows: n, since: since, until: until };
    }
    // CSV exportado do Gerenciador de Anúncios (alternativa sem token)
    function parseCsv(txt) {
      var rows = [], row = [], cell = '', q = false, s = String(txt || '').replace(/^\ufeff/, '');
      var sep = (s.split('\n')[0].match(/;/g) || []).length > (s.split('\n')[0].match(/,/g) || []).length ? ';' : ',';
      for (var i = 0; i < s.length; i++) {
        var ch = s[i];
        if (q) { if (ch === '"') { if (s[i + 1] === '"') { cell += '"'; i++; } else q = false; } else cell += ch; }
        else if (ch === '"') q = true;
        else if (ch === sep) { row.push(cell); cell = ''; }
        else if (ch === '\n' || ch === '\r') { if (ch === '\r' && s[i + 1] === '\n') i++; row.push(cell); rows.push(row); row = []; cell = ''; }
        else cell += ch;
      }
      if (cell || row.length) { row.push(cell); rows.push(row); }
      return rows.filter(function (r) { return r.some(function (c) { return trim(c); }); });
    }
    function numBr(v) { var s = trim(v).replace(/[^\d,.-]/g, ''); if (!s) return 0; if (/^-?\d{1,3}(\.\d{3})+$/.test(s)) s = s.replace(/\./g, ''); if (s.indexOf(',') > -1 && s.lastIndexOf(',') > s.lastIndexOf('.')) s = s.replace(/\./g, '').replace(',', '.'); else s = s.replace(/,/g, ''); return Number(s) || 0; }
    var CSV_COLS = {
      date: ['dia', 'day', 'inicio dos relatorios', 'reporting starts', 'data'], campaign: ['nome da campanha', 'campaign name'], adset: ['nome do conjunto de anuncios', 'ad set name'], ad: ['nome do anuncio', 'ad name'],
      spend: ['valor usado', 'amount spent'], impressions: ['impressoes', 'impressions'], reach: ['alcance', 'reach'], clicks: ['cliques todos', 'clicks all'], link_clicks: ['cliques no link', 'link clicks'],
      lp_views: ['visualizacoes da pagina de destino', 'landing page views'], checkouts: ['finalizacoes de compra iniciadas', 'checkouts initiated'], purchases: ['compras', 'purchases'], purchase_value: ['valor de conversao de compras', 'purchases conversion value']
    };
    A.adminAdsImport = function (req) {
      auth(req, 'admin');
      var rows = parseCsv(req.csv);
      need(rows.length > 1, 'O arquivo está vazio.');
      var head = rows[0].map(function (h) { return String(h).toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/\(.*?\)/g, '').replace(/[^a-z0-9 ]+/g, ' ').replace(/\s+/g, ' ').trim(); });
      var col = {};
      Object.keys(CSV_COLS).forEach(function (k) { col[k] = -1; CSV_COLS[k].some(function (n) { var i = head.findIndex(function (h) { return h === n || h.indexOf(n) === 0; }); if (i > -1) { col[k] = i; return true; } return false; }); });
      need(col.spend > -1 && (col.campaign > -1 || col.ad > -1), 'Não achei as colunas de valor usado e campanha. Exporte o relatório do Gerenciador de Anúncios com "Dia" em Detalhamento.');
      var n = 0, hoje = dayKey(now());
      rows.slice(1).forEach(function (r) {
        var g = function (k) { return col[k] > -1 ? r[col[k]] : ''; };
        var camp = trim(g('campaign')), ad = trim(g('ad'));
        if (!camp && !ad) return;
        var d = trim(g('date')).slice(0, 10);
        if (/^\d{2}\/\d{2}\/\d{4}$/.test(d)) d = d.slice(6, 10) + '-' + d.slice(3, 5) + '-' + d.slice(0, 2);
        if (!/^\d{4}-\d{2}-\d{2}$/.test(d)) d = hoje;
        upsertAd({ date: d, campaign_id: '', campaign: camp, adset_id: '', adset: trim(g('adset')), ad_id: '', ad: ad, spend: round2(numBr(g('spend'))), impressions: numBr(g('impressions')), reach: numBr(g('reach')),
          clicks: numBr(g('clicks')), link_clicks: numBr(g('link_clicks')), lp_views: numBr(g('lp_views')), checkouts: numBr(g('checkouts')), purchases: numBr(g('purchases')), purchase_value: round2(numBr(g('purchase_value'))), source: 'csv' });
        n++;
      });
      return { imported: n };
    };
    A.adminAdsSync = function (req) {
      auth(req, 'admin');
      need(env.secret('META_ADS_TOKEN') && digits(cfg().meta_ad_account), 'Cole o token de anúncios e o ID da conta de anúncios em Configurações > Anúncios.');
      return adsSync(Number(req.days) || 30);
    };
    A.adminAds = function (req) {
      auth(req, 'admin');
      var t = now(), to = Number(req.to) || t, from = Number(req.from) || (to - 29 * DAY), conf = cfg();
      var d0 = dayKey(from), d1 = dayKey(to);
      var stats = T('AdStats').where(function (x) { return x.date >= d0 && x.date <= d1; });
      var orders = T('Orders').all();
      var paid = orders.filter(function (o) { return o.status === 'approved' && o.paid_at >= from && o.paid_at <= to; });
      var adsPaid = paid.filter(isAdsOrder);
      var refunds = orders.filter(function (o) { return (o.status === 'refunded' || o.status === 'chargeback') && o.updated_at >= from && o.updated_at <= to && isAdsOrder(o); });
      var netOf = function (o) { return (o.net || o.amount) - (o.commission || 0) - (o.seller_commission || 0); };
      var sum = function (l, k) { return l.reduce(function (s, x) { return s + (Number(x[k]) || 0); }, 0); };
      var spend = round2(sum(stats, 'spend')), imp = sum(stats, 'impressions'), lc = sum(stats, 'link_clicks');
      var revenue = round2(sum(adsPaid, 'amount')), net = round2(adsPaid.reduce(function (s, o) { return s + netOf(o); }, 0)), refundsVal = round2(sum(refunds, 'amount'));
      var views = T('Clicks').where(function (k) { return k.ts >= from && k.ts <= to && /^(meta|facebook|fb|instagram|ig)$/i.test(trim(k.utm_source)); });
      var div = function (a, b, m) { return b ? Math.round(a / b * (m || 1) * 100) / 100 : null; };
      var k = {
        spend: spend, impressions: imp, reach: sum(stats, 'reach'), clicks: sum(stats, 'clicks'), link_clicks: lc,
        ctr: div(lc, imp, 100), cpc: div(spend, lc), cpm: div(spend, imp, 1000),
        meta_lp_views: sum(stats, 'lp_views'), meta_checkouts: sum(stats, 'checkouts'), meta_purchases: sum(stats, 'purchases'), meta_value: round2(sum(stats, 'purchase_value')),
        lp_views: views.filter(function (v) { return v.type === 'view'; }).length, checkouts: views.filter(function (v) { return v.type === 'checkout'; }).length,
        sales: adsPaid.length, revenue: revenue, net: net, refunds: refunds.length, refunds_value: refundsVal,
        roas: div(revenue, spend), roi: spend ? Math.round((net - refundsVal - spend) / spend * 1000) / 10 : null, profit: round2(net - refundsVal - spend),
        cpa: div(spend, adsPaid.length), conv: div(adsPaid.length, lc, 100), ticket: div(revenue, adsPaid.length),
        meta_roas: div(sum(stats, 'purchase_value'), spend)
      };
      // por campanha e por anúncio (o nome da Meta encontra o utm_campaign / utm_content da venda)
      function grupo(keyMeta, keyUtm) {
        var g = {};
        var pick = function (key, label) { var x = g[key] = g[key] || { name: label, spend: 0, impressions: 0, link_clicks: 0, meta_purchases: 0, sales: 0, revenue: 0, net: 0 }; if (!x.name && label) x.name = label; return x; };
        stats.forEach(function (s) { var x = pick(nkey(s[keyMeta]) || '(sem nome)', s[keyMeta]); x.spend += Number(s.spend) || 0; x.impressions += Number(s.impressions) || 0; x.link_clicks += Number(s.link_clicks) || 0; x.meta_purchases += Number(s.purchases) || 0; if (keyMeta === 'ad') x.campaign = s.campaign; });
        adsPaid.forEach(function (o) { var x = pick(nkey(o[keyUtm]) || '(sem utm)', o[keyUtm] || '(venda sem utm_' + keyUtm.replace('utm_', '') + ')'); x.sales++; x.revenue += o.amount; x.net += netOf(o); });
        return Object.keys(g).map(function (key) {
          var x = g[key];
          x.spend = round2(x.spend); x.revenue = round2(x.revenue); x.net = round2(x.net);
          x.ctr = div(x.link_clicks, x.impressions, 100); x.cpc = div(x.spend, x.link_clicks); x.cpa = x.spend ? div(x.spend, x.sales) : null; x.roas = div(x.revenue, x.spend);
          x.roi = x.spend ? Math.round((x.net - x.spend) / x.spend * 1000) / 10 : null;
          return x;
        }).sort(function (a, b) { return b.spend - a.spend || b.revenue - a.revenue; });
      }
      var nd = Math.min(120, Math.max(1, Math.round((to - from) / DAY) + 1)), series = [], map = {};
      for (var i = nd - 1; i >= 0; i--) { var key = dayKey(to - i * DAY); if (!map[key]) { map[key] = { d: key, label: dayLabel(key), spend: 0, revenue: 0 }; series.push(map[key]); } }
      stats.forEach(function (s) { if (map[s.date]) map[s.date].spend = round2(map[s.date].spend + (Number(s.spend) || 0)); });
      adsPaid.forEach(function (o) { var s = map[dayKey(o.paid_at)]; if (s) s.revenue = round2(s.revenue + o.amount); });
      var src = {};
      paid.forEach(function (o) { var kk = isAdsOrder(o) ? 'Anúncios (Meta)' : o.aff_code ? 'Afiliados' : o.seller_id ? 'Vendedores' : trim(o.utm_source) ? trim(o.utm_source) + (trim(o.utm_medium) ? ' / ' + trim(o.utm_medium) : '') : 'Direto'; src[kk] = src[kk] || { name: kk, sales: 0, revenue: 0 }; src[kk].sales++; src[kk].revenue = round2(src[kk].revenue + o.amount); });
      var semUtm = adsPaid.filter(function (o) { return !trim(o.utm_campaign); }).length;
      return {
        from: from, to: to, kpis: k, series: series, campaigns: grupo('campaign', 'utm_campaign'), ads: grupo('ad', 'utm_content').slice(0, 40),
        sources: Object.keys(src).map(function (x) { return src[x]; }).sort(function (a, b) { return b.revenue - a.revenue; }),
        setup: { token: !!env.secret('META_ADS_TOKEN'), account: digits(conf.meta_ad_account), last_sync: conf.ads_last_sync || 0, last_error: conf.ads_last_error || '', rows: T('AdStats').all().length, utm: ADS_UTM, sales_without_utm: semUtm, pixel: !!conf.pixel_id }
      };
    };

    A.adminDash = function (req) {
      auth(req, 'admin');
      var t = now(), to = Number(req.to) || t, from = Number(req.from) || (to - 29 * DAY), I = idx();
      var orders = T('Orders').all();
      var paid = orders.filter(function (o) { return o.status === 'approved' && o.paid_at >= from && o.paid_at <= to; });
      var refunds = orders.filter(function (o) { return (o.status === 'refunded' || o.status === 'chargeback') && o.updated_at >= from && o.updated_at <= to; });
      var views = T('Clicks').where(function (k) { return k.type === 'view' && k.ts >= from && k.ts <= to; });
      var users = T('Users').all();
      var k = {
        revenue: round2(paid.reduce(function (s, o) { return s + o.amount; }, 0)),
        net: round2(paid.reduce(function (s, o) { return s + (o.net || o.amount) - (o.commission || 0) - (o.seller_commission || 0); }, 0)),
        sales: paid.length, refunds: refunds.length, refunds_value: round2(refunds.reduce(function (s, o) { return s + o.amount; }, 0)),
        students_new: users.filter(function (u) { return hasRole(u, 'student') && u.created_at >= from && u.created_at <= to; }).length,
        students_total: users.filter(function (u) { return hasRole(u, 'student'); }).length,
        active_7d: users.filter(function (u) { return u.last_seen > t - 7 * DAY; }).length,
        lp_views: views.length,
        commissions_open: round2(T('Commissions').where(function (m) { return m.status === 'pending'; }).reduce(function (s, m) { return s + m.amount; }, 0)),
        abandoned_24h: orders.filter(function (o) { return (o.status === 'pending' || o.status === 'expired') && o.created_at > t - DAY; }).length
      };
      k.ticket = k.sales ? round2(k.revenue / k.sales) : 0;
      k.conv = k.lp_views ? Math.round(paid.filter(function (o) { return o.src === 'lp' || o.src === 'page'; }).length / k.lp_views * 1000) / 10 : 0;
      var bumpBase = paid.filter(function (o) { var cc = I.byId[o.course_id]; return !o.parent_order_id && cc && cc.bump_enabled; });
      k.bumps = paid.filter(function (o) { return o.bump_type; }).length;
      k.bump_revenue = round2(paid.reduce(function (s, o) { return s + (o.bump_amount || 0); }, 0));
      k.bump_rate = bumpBase.length ? Math.round(bumpBase.filter(function (o) { return o.bump_type; }).length / bumpBase.length * 1000) / 10 : 0;
      k.upsells = paid.filter(function (o) { return o.parent_order_id; }).length;
      k.upsell_revenue = round2(paid.filter(function (o) { return o.parent_order_id; }).reduce(function (s, o) { return s + o.amount; }, 0));
      k.seller_sales = paid.filter(function (o) { return o.seller_id; }).length;
      k.seller_revenue = round2(paid.filter(function (o) { return o.seller_id; }).reduce(function (s, o) { return s + o.amount; }, 0));
      var nd = Math.min(120, Math.max(1, Math.round((to - from) / DAY) + 1)), series = [], map = {};
      for (var i = nd - 1; i >= 0; i--) { var key = dayKey(to - i * DAY); if (!map[key]) { map[key] = { d: key, label: dayLabel(key), revenue: 0, sales: 0 }; series.push(map[key]); } }
      paid.forEach(function (o) { var s = map[dayKey(o.paid_at)]; if (s) { s.revenue = round2(s.revenue + o.amount); s.sales++; } });
      var bc = {}; paid.forEach(function (o) { bc[o.course_id] = bc[o.course_id] || { course_id: o.course_id, title: o.course_title, revenue: 0, sales: 0 }; bc[o.course_id].revenue = round2(bc[o.course_id].revenue + o.amount); bc[o.course_id].sales++; });
      var ba = {}; paid.forEach(function (o) { if (!o.aff_id) return; ba[o.aff_id] = ba[o.aff_id] || { aff_id: o.aff_id, code: o.aff_code, revenue: 0, sales: 0, commission: 0 }; ba[o.aff_id].revenue = round2(ba[o.aff_id].revenue + o.amount); ba[o.aff_id].sales++; ba[o.aff_id].commission = round2(ba[o.aff_id].commission + (o.commission || 0)); });
      Object.keys(ba).forEach(function (id) { var x = T('Users').get(id); ba[id].name = x ? x.name : ba[id].code; });
      var methods = {}; paid.forEach(function (o) { methods[o.method] = (methods[o.method] || 0) + 1; });
      return {
        from: from, to: to, kpis: k, series: series,
        by_course: Object.keys(bc).map(function (x) { return bc[x]; }).sort(function (a, b) { return b.revenue - a.revenue; }),
        top_affiliates: Object.keys(ba).map(function (x) { return ba[x]; }).sort(function (a, b) { return b.revenue - a.revenue; }).slice(0, 8),
        methods: methods,
        recent: orders.sort(function (a, b) { return b.created_at - a.created_at; }).slice(0, 8).map(function (o) { return { id: o.id, created_at: o.created_at, paid_at: o.paid_at, name: o.name, email: o.email, course_title: o.course_title, amount: o.amount, method: o.method, status: o.status, aff_code: o.aff_code }; }),
        alerts: {
          pending_affiliations: T('Affiliations').where(function (a) { return a.status === 'pending'; }).length,
          unread_messages: T('Messages').where(function (m) { return m.from === 'user' && !m.read_admin; }).length,
          courses_without_lp: I.courses.filter(function (c) { return VISIBLE[c.status] && !c.lp; }).length,
          drafts: I.courses.filter(function (c) { return c.status === 'draft'; }).length,
          crm_failing: safe(function () { return T('CrmOutbox').where(function (r) { return !r.sent_at && r.last_error; }).length; }, 'dash') || 0,
          setup: { pay: payReady(), pay_name: payName(), ai: !!env.secret('AI_API_KEY'), site_url: !!cfg().site_url, api_url: !!apiUrl() }
        }
      };
    };

    A.adminCourses = function (req) {
      auth(req, 'admin');
      // cliente = quem tem o produto na conta ou uma assinatura valendo
      var ens = T('Enrollments').where(activeEnrollment).concat(T('Subscriptions').where(function (s) { return subState(s).access; }));
      var I = idx(), orders = T('Orders').where(function (o) { return o.status === 'approved'; }), views = T('Clicks').where(function (k) { return k.type === 'view'; });
      var wait = {}; T('Users').all().forEach(function (u) { list(u).forEach(function (id) { wait[id] = (wait[id] || 0) + 1; }); });
      return {
        courses: I.courses.slice().sort(function (a, b) { return (a.status === 'archived') - (b.status === 'archived') || byOrder(a, b); }).map(function (c) {
          var o = coursePub(c, I, { seasons: false });
          var so = orders.filter(function (x) { return x.course_id === c.id; });
          o.has_lp = !!c.lp; o.lp_status = c.lp_status; o.lp_updated_at = c.lp_updated_at;
          o.kpis = { students: ens.filter(function (e) { return e.course_id === c.id; }).length, sales: so.length, revenue: round2(so.reduce(function (s, x) { return s + x.amount; }, 0)), views: views.filter(function (k) { return k.course_id === c.id; }).length };
          var seq = I.seq[c.id] || [];
          o.waitlist = wait[c.id] || 0;
          o.videos = { ready: seq.filter(function (l) { return !!trim(l.video_url); }).length, total: seq.length };
          o.released_at = c.released_at || 0;
          return o;
        })
      };
    };

    A.adminCourse = function (req) {
      auth(req, 'admin');
      var I = idx(), c = I.byId[trim(req.id)] || I.bySlug[trim(req.slug)];
      need(c, 'Produto não encontrado.', 'NOT_FOUND');
      return { course: adminCourseView(c, I) };
    };

    var COURSE_EDITABLE = ['slug', 'status', 'order', 'featured', 'title', 'subtitle', 'category', 'tags', 'level', 'short_desc', 'description', 'banner', 'poster', 'logo', 'show_title', 'trailer', 'color', 'instructor_name', 'instructor_bio', 'instructor_photo', 'price', 'anchor_price', 'max_installments', 'methods', 'checkout_url', 'guarantee_days', 'access_days', 'pixel_id', 'promise', 'audience', 'pains', 'benefits', 'bonuses', 'faq', 'testimonials', 'cta_text', 'scarcity_until', 'support_url', 'aff_enabled', 'aff_commission', 'aff_auto', 'aff_cookie_days', 'aff_materials', 'seo_title', 'seo_desc', 'bump_enabled', 'bump_type', 'bump_course_id', 'bump_title', 'bump_text', 'bump_price', 'bump_image', 'bump_delivery', 'upsell_enabled', 'upsell_course_id', 'upsell_price', 'upsell_title', 'upsell_text', 'upsell_minutes', 'kind', 'bump_support_months', 'game_url', 'demo_url', 'gallery', 'developer', 'languages', 'billing', 'plans', 'trial_days'];
    A.adminCourseSave = function (req) {
      auth(req, 'admin');
      var d = req.course || {}, conf = cfg(), cur = d.id ? T('Courses').get(d.id) : null;
      need(!d.id || cur, 'Produto não encontrado.', 'NOT_FOUND');
      var patch = {};
      COURSE_EDITABLE.forEach(function (k) { if (d[k] !== undefined) patch[k] = d[k]; });
      if (patch.title !== undefined) need(trim(patch.title).length >= 2, 'Dê um título ao produto.');
      if (!cur) need(trim(d.title).length >= 2, 'Dê um título ao produto.');
      if (Array.isArray(patch.methods)) patch.methods = patch.methods.join(',');
      if (Array.isArray(patch.tags)) patch.tags = patch.tags.join(',');
      ['audience', 'pains', 'benefits'].forEach(function (k) { if (Array.isArray(patch[k])) patch[k] = patch[k].join('\n'); });
      if (Array.isArray(patch.faq)) patch.faq = JSON.stringify(patch.faq.filter(function (x) { return x && trim(x.q) && trim(x.a); }));
      if (Array.isArray(patch.testimonials)) patch.testimonials = JSON.stringify(patch.testimonials.filter(function (x) { return x && trim(x.text); }));
      if (patch.price !== undefined) { patch.price = round2(patch.price); need(patch.price >= 0, 'O preço não pode ser negativo.'); }
      if (patch.anchor_price !== undefined) patch.anchor_price = round2(Math.max(0, Number(patch.anchor_price) || 0));
      if (patch.aff_commission !== undefined) patch.aff_commission = clamp(patch.aff_commission, 0, 90);
      if (patch.max_installments !== undefined) patch.max_installments = clamp(patch.max_installments, 1, 12);
      if (patch.guarantee_days !== undefined) patch.guarantee_days = clamp(patch.guarantee_days, 0, 60);
      if (patch.access_days !== undefined) patch.access_days = clamp(patch.access_days, 0, 3650);
      if (patch.kind !== undefined) patch.kind = /^(system|game|app|book)$/.test(patch.kind) ? patch.kind : '';
      ['game_url', 'demo_url'].forEach(function (k) {
        if (patch[k] === undefined) return;
        patch[k] = trim(patch[k]);
        need(!patch[k] || /^https:\/\/[^\s"'<>]+$/i.test(patch[k]), (k === 'game_url' ? 'O endereço do jogo' : 'O endereço da demo') + ' precisa começar com https://.');
      });
      if (patch.gallery !== undefined) patch.gallery = (Array.isArray(patch.gallery) ? patch.gallery : String(patch.gallery || '').split(/\r?\n/)).map(trim).filter(function (x) { return /^https?:\/\/|^assets\//i.test(x); }).slice(0, 12).join('\n');
      if (patch.billing !== undefined) patch.billing = patch.billing === 'subscription' ? 'subscription' : '';
      if (patch.trial_days !== undefined) patch.trial_days = clamp(patch.trial_days, 0, 60);
      if (patch.plans !== undefined) patch.plans = JSON.stringify((Array.isArray(patch.plans) ? patch.plans : J(patch.plans, [])).filter(function (p) { return p && trim(p.id) && Number(p.monthly) > 0; }).map(function (p) { return { id: slugify(p.id), name: trim(p.name).slice(0, 40), desc: trim(p.desc).slice(0, 160), monthly: round2(p.monthly), yearly: round2(p.yearly || 0) }; }));
      if (patch.developer !== undefined) patch.developer = trim(patch.developer).slice(0, 80);
      if (patch.languages !== undefined) patch.languages = trim(patch.languages).slice(0, 160);
      if (patch.bump_support_months !== undefined) patch.bump_support_months = clamp(patch.bump_support_months, 0, 36);
      if (patch.pixel_id !== undefined) patch.pixel_id = digits(patch.pixel_id);
      if (patch.status !== undefined && !{ draft: 1, published: 1, coming_soon: 1, archived: 1 }[patch.status]) patch.status = 'draft';
      if (patch.slug !== undefined || !cur) {
        var base = slugify(patch.slug || d.title), slug = base, n = 1;
        while (T('Courses').find(function (x) { return x.slug === slug && (!cur || x.id !== cur.id); })) { n++; slug = base + '-' + n; }
        patch.slug = slug;
      }
      if (patch.bump_price !== undefined) patch.bump_price = round2(Math.max(0, Number(patch.bump_price) || 0));
      if (patch.upsell_price !== undefined) patch.upsell_price = round2(Math.max(0, Number(patch.upsell_price) || 0));
      if (patch.upsell_minutes !== undefined) patch.upsell_minutes = clamp(patch.upsell_minutes || 15, 5, 1440);
      if (patch.bump_type !== undefined) patch.bump_type = patch.bump_type === 'product' ? 'product' : 'course';
      var merged = Object.assign({}, cur || {}, patch);
      if (merged.bump_enabled === true || merged.bump_enabled === 'true') {
        if (merged.bump_type === 'product') { need(trim(merged.bump_title), 'Dê um nome ao produto do order bump.'); need(Number(merged.bump_price) > 0, 'Informe o preço do order bump.'); }
        else need(merged.bump_course_id && (!cur || merged.bump_course_id !== cur.id) && T('Courses').get(merged.bump_course_id), 'Escolha o produto oferecido no order bump (diferente deste).');
      }
      if (merged.upsell_enabled === true || merged.upsell_enabled === 'true') need(merged.upsell_course_id && (!cur || merged.upsell_course_id !== cur.id) && T('Courses').get(merged.upsell_course_id), 'Escolha o produto da oferta pós-compra (diferente deste).');
      // primeira vez publicado: marca a estreia (avisa quem pediu "Avise-me")
      if (patch.status === 'published' && (!cur || cur.status !== 'published') && !(cur && cur.released_at)) patch.released_at = now();
      var saved;
      if (cur) saved = T('Courses').update(cur.id, patch);
      else {
        var maxOrder = T('Courses').all().reduce(function (m, x) { return Math.max(m, x.order); }, 0);
        saved = T('Courses').insert(Object.assign({
          status: 'draft', order: maxOrder + 1, featured: false, show_title: true, color: Math.floor(Math.random() * 6),
          max_installments: conf.max_installments, methods: 'pix,card', guarantee_days: 7, access_days: 0,
          aff_enabled: false, aff_commission: conf.aff_default_commission, aff_auto: false, aff_cookie_days: conf.aff_default_cookie_days, lp_status: ''
        }, patch));
      }
      return { course: adminCourseView(saved, idx()) };
    };

    A.adminCourseDelete = function (req) {
      auth(req, 'admin');
      var c = T('Courses').get(trim(req.id)); need(c, 'Produto não encontrado.', 'NOT_FOUND');
      T('Courses').update(c.id, { status: 'archived', featured: false });
      return { archived: true };
    };

    A.adminSeasonSave = function (req) {
      auth(req, 'admin');
      var s = req.season || {}, c = T('Courses').get(trim(s.course_id));
      need(c, 'Produto não encontrado.', 'NOT_FOUND');
      need(trim(s.title), 'Dê um nome à temporada.');
      var patch = { course_id: c.id, title: trim(s.title).slice(0, 120), description: String(s.description || '').slice(0, 2000), release_mode: { now: 1, days: 1, date: 1 }[s.release_mode] ? s.release_mode : 'now', release_days: clamp(s.release_days || 0, 0, 3650), release_at: Number(s.release_at) || 0 };
      var saved;
      if (s.id) { need(T('Seasons').get(s.id), 'Temporada não encontrada.', 'NOT_FOUND'); saved = T('Seasons').update(s.id, patch); }
      else {
        var mx = T('Seasons').where(function (x) { return x.course_id === c.id; }).reduce(function (m, x) { return Math.max(m, x.order); }, 0);
        saved = T('Seasons').insert(Object.assign({ order: mx + 1 }, patch));
      }
      return { season: saved, course: adminCourseView(T('Courses').get(c.id), idx()) };
    };

    A.adminSeasonDelete = function (req) {
      auth(req, 'admin');
      var s = T('Seasons').get(trim(req.id)); need(s, 'Temporada não encontrada.', 'NOT_FOUND');
      T('Lessons').where(function (l) { return l.season_id === s.id; }).forEach(function (l) { T('Lessons').remove(l.id); });
      T('Seasons').remove(s.id);
      return { course: adminCourseView(T('Courses').get(s.course_id), idx()) };
    };

    A.adminLessonSave = function (req) {
      auth(req, 'admin');
      var l = req.lesson || {}, s = T('Seasons').get(trim(l.season_id));
      need(s, 'Escolha a temporada da aula.', 'NOT_FOUND');
      need(trim(l.title), 'Dê um título à aula.');
      var video = trim(l.video_url), thumb = trim(l.thumb);
      var yt = video.match(/(?:youtube\.com\/(?:watch\?(?:.*&)?v=|embed\/|shorts\/|live\/)|youtu\.be\/)([\w-]{6,})/);
      if (!thumb && yt) thumb = 'https://img.youtube.com/vi/' + yt[1] + '/hqdefault.jpg';
      var mats = Array.isArray(l.materials) ? l.materials.filter(function (m) { return m && trim(m.url); }).map(function (m) { return { name: trim(m.name) || 'Material', url: trim(m.url) }; }) : J(l.materials, []);
      var patch = { course_id: s.course_id, season_id: s.id, title: trim(l.title).slice(0, 160), description: String(l.description || '').slice(0, 4000), content: String(l.content || '').slice(0, 45000), video_url: video, duration_min: clamp(l.duration_min || 0, 0, 1000), thumb: thumb, materials: JSON.stringify(mats), free_preview: !!l.free_preview, xp: clamp(l.xp || 50, 0, 1000) };
      var saved;
      if (l.id) { need(T('Lessons').get(l.id), 'Aula não encontrada.', 'NOT_FOUND'); saved = T('Lessons').update(l.id, patch); }
      else {
        var mx = T('Lessons').where(function (x) { return x.season_id === s.id; }).reduce(function (m, x) { return Math.max(m, x.order); }, 0);
        saved = T('Lessons').insert(Object.assign({ order: mx + 1 }, patch));
      }
      return { lesson: Object.assign({}, saved, { materials: mats }), course: adminCourseView(T('Courses').get(s.course_id), idx()) };
    };

    A.adminLessonDelete = function (req) {
      auth(req, 'admin');
      var l = T('Lessons').get(trim(req.id)); need(l, 'Aula não encontrada.', 'NOT_FOUND');
      T('Lessons').remove(l.id);
      return { course: adminCourseView(T('Courses').get(l.course_id), idx()) };
    };

    A.adminReorder = function (req) {
      auth(req, 'admin');
      var tbl = { Seasons: 1, Lessons: 1, Courses: 1 }[req.table] ? req.table : '';
      need(tbl && Array.isArray(req.ids), 'Pedido inválido.');
      req.ids.forEach(function (id, i) { if (T(tbl).get(id)) T(tbl).update(id, { order: i + 1 }); });
      return { ok: true };
    };

    A.adminLPGenerate = function (req) {
      auth(req, 'admin');
      var I = idx(), c = I.byId[trim(req.course_id)];
      need(c, 'Produto não encontrado.', 'NOT_FOUND');
      var tpl = lpTemplate(c, I), cur = J(c.lp, null), section = trim(req.section), lp, source = 'ai', warning = '';
      need(!section || LP_SECTIONS.indexOf(section) > -1, 'Seção desconhecida.');
      try {
        if (section) {
          var g = aiCall(c, I, [section], req.instructions);
          lp = Object.assign({}, cur || tpl);
          lp = mergeLP(lp, g);
        } else {
          var g1 = aiCall(c, I, ['seo', 'hero', 'pain', 'promise', 'modules', 'audience'], req.instructions);
          var g2 = aiCall(c, I, ['instructor', 'bonuses', 'offer', 'guarantee', 'faq', 'final_cta'], req.instructions);
          lp = mergeLP(tpl, Object.assign({}, g1, g2));
        }
      } catch (e) {
        source = 'template';
        warning = /configur|chave|key/i.test(String(e.message)) ? 'A IA não está configurada. Usei o modelo padrão; adicione a chave em Configurações.' : 'A IA não respondeu (' + String(e.message).slice(0, 120) + '). Usei o modelo padrão.';
        env.log('warn', 'ia', String(e.message || e), { course: c.id });
        lp = section ? (cur || tpl) : tpl;
      }
      lp.meta = { source: source, model: source === 'ai' ? (env.isDemo ? 'demonstração' : cfg().ai_model) : '', generated_at: now() };
      T('Courses').update(c.id, { lp: JSON.stringify(lp), lp_status: 'generated', lp_updated_at: now() });
      return { lp: lp, source: source, warning: warning };
    };

    A.adminLPSave = function (req) {
      auth(req, 'admin');
      var c = T('Courses').get(trim(req.course_id)); need(c, 'Produto não encontrado.', 'NOT_FOUND');
      var lp = J(req.lp, null);
      need(lp && typeof lp === 'object' && lp.hero, 'Conteúdo da página inválido.');
      lp.meta = Object.assign({}, lp.meta || {}, { edited_at: now() });
      T('Courses').update(c.id, { lp: JSON.stringify(lp), lp_status: 'reviewed', lp_updated_at: now() });
      return { lp: lp };
    };

    A.adminLPReset = function (req) {
      auth(req, 'admin');
      var c = T('Courses').get(trim(req.course_id)); need(c, 'Produto não encontrado.', 'NOT_FOUND');
      T('Courses').update(c.id, { lp: '', lp_status: '', lp_updated_at: now() });
      return { lp: lpTemplate(T('Courses').get(c.id), idx()) };
    };

    A.adminLPPublish = function (req) {
      auth(req, 'admin');
      var I = idx(), c = I.byId[trim(req.course_id)]; need(c, 'Produto não encontrado.', 'NOT_FOUND');
      need(c.status === 'published' || c.status === 'coming_soon', 'Publique o produto antes de gerar a página estática.');
      need(cfg().github_repo && env.secret('GITHUB_TOKEN'), 'Configure o repositório e o token do GitHub em Configurações.');
      var html = staticLP(landingFor(c, ''));
      var url;
      try { url = env.github('c/' + c.slug + '/index.html', html, 'Página de vendas: ' + c.title); }
      catch (e) { throw err('O GitHub recusou a publicação: ' + String(e.message).slice(0, 160), 'GITHUB'); }
      url = url || siteUrl() + 'c/' + c.slug + '/';
      T('Courses').update(c.id, { lp_static_url: url });
      return { url: url };
    };

    A.adminAdsGenerate = function (req) {
      auth(req, 'admin');
      var I = idx(), c = I.byId[trim(req.course_id)];
      need(c, 'Produto não encontrado.', 'NOT_FOUND');
      var base = adsTemplate(c, I), ads = base, source = 'template', warning = '';
      try {
        var got = aiAds(c, I, base, req.instructions), used = 0;
        ads = base.map(function (b, i) {
          var g = got.filter(function (x) { return x && slugify(x.angle || '') === b.angle; })[0] || got[i];
          if (!g || !trim(g.hook)) return b;
          used++;
          var m = Object.assign({}, b);
          ['kicker', 'sub', 'cta', 'primary', 'headline', 'description'].forEach(function (k) { if (trim(g[k])) m[k] = g[k]; });
          if (b.layout !== 'quote') m.hook = g.hook; // depoimento é sempre o texto real
          if ((b.layout === 'list' || b.layout === 'versus') && Array.isArray(g.bullets) && g.bullets.length) m.bullets = g.bullets;
          if (b.layout === 'versus' && Array.isArray(g.before) && g.before.length) m.before = g.before;
          return cleanAd(m);
        });
        if (used) source = 'ai';
        else if (!env.isDemo) warning = 'A IA não devolveu anúncios utilizáveis. Usei o modelo padrão.';
      } catch (e) {
        warning = /configur|chave|key/i.test(String(e.message)) ? 'A IA não está configurada. Usei o modelo padrão; adicione a chave em Configurações.' : 'A IA não respondeu (' + String(e.message).slice(0, 120) + '). Usei o modelo padrão.';
        env.log('warn', 'ia-ads', String(e.message || e), { course: c.id });
      }
      var pack = { items: ads, meta: { source: source, model: source === 'ai' ? (env.isDemo ? 'demonstração' : cfg().ai_model) : '', generated_at: now() } };
      T('Courses').update(c.id, { ads: JSON.stringify(pack), ads_updated_at: now() });
      return { ads: pack, source: source, warning: warning };
    };

    A.adminAdsSave = function (req) {
      auth(req, 'admin');
      var c = T('Courses').get(trim(req.course_id)); need(c, 'Produto não encontrado.', 'NOT_FOUND');
      var items = J(req.items, null);
      need(Array.isArray(items) && items.length && items.length <= 12, 'Lista de anúncios inválida.');
      var cur = J(c.ads, {}) || {};
      var pack = { items: items.map(cleanAd), meta: Object.assign({}, cur.meta || {}, { edited_at: now() }) };
      T('Courses').update(c.id, { ads: JSON.stringify(pack), ads_updated_at: now() });
      return { ads: pack };
    };

    A.adminAdsReset = function (req) {
      auth(req, 'admin');
      var I = idx(), c = I.byId[trim(req.course_id)]; need(c, 'Produto não encontrado.', 'NOT_FOUND');
      var pack = { items: adsTemplate(c, I), meta: { source: 'template', generated_at: now() } };
      T('Courses').update(c.id, { ads: JSON.stringify(pack), ads_updated_at: now() });
      return { ads: pack };
    };

    A.adminSales = function (req) {
      auth(req, 'admin');
      var from = Number(req.from) || 0, to = Number(req.to) || now() + DAY, q = trim(req.q).toLowerCase(), st = trim(req.status), I = idx(), pm = peopleMap();
      var rows = T('Orders').where(function (o) {
        var at = o.status === 'approved' ? o.paid_at : o.created_at;
        if (at < from || at > to) return false;
        if (req.course_id && o.course_id !== req.course_id) return false;
        if (st === 'abandoned') { if (!(o.status === 'pending' || o.status === 'expired' || o.status === 'failed' || o.status === 'rejected')) return false; }
        else if (st && o.status !== st) return false;
        if (req.method && o.method !== req.method) return false;
        if (req.aff === '__direct') { if (o.aff_id) return false; }
        else if (req.aff && o.aff_code !== String(req.aff).toUpperCase()) return false;
        if (req.seller_id && o.seller_id !== req.seller_id) return false;
        if (req.kind === 'bump' && !o.bump_type) return false;
        if (req.kind === 'upsell' && !o.parent_order_id) return false;
        if (req.kind === 'seller' && !o.seller_id) return false;
        if (q && (o.name + ' ' + o.email + ' ' + o.phone + ' ' + o.id).toLowerCase().indexOf(q) < 0) return false;
        return true;
      }).sort(function (a, b) { return b.created_at - a.created_at; });
      var tot = { approved: 0, gross: 0, net: 0, fees: 0, commissions: 0, seller_commissions: 0, refunded: 0, refunded_value: 0, pending: 0, abandoned: 0, bumps: 0, bump_revenue: 0, upsells: 0, upsell_revenue: 0, seller_sales: 0, seller_revenue: 0 };
      var bumpBase = 0;
      rows.forEach(function (o) {
        if (o.status === 'approved') {
          tot.approved++; tot.gross += o.amount; tot.fees += o.fee; tot.commissions += o.commission; tot.seller_commissions += o.seller_commission || 0;
          tot.net += (o.net || o.amount) - o.commission - (o.seller_commission || 0);
          var cc = I.byId[o.course_id];
          if (!o.parent_order_id && cc && cc.bump_enabled) bumpBase++;
          if (o.bump_type) { tot.bumps++; tot.bump_revenue += o.bump_amount || 0; }
          if (o.parent_order_id) { tot.upsells++; tot.upsell_revenue += o.amount; }
          if (o.seller_id) { tot.seller_sales++; tot.seller_revenue += o.amount; }
        }
        if (o.status === 'refunded' || o.status === 'chargeback') { tot.refunded++; tot.refunded_value += o.amount; }
        if (o.status === 'pending') tot.pending++;
        if (o.status === 'expired' || o.status === 'failed' || o.status === 'rejected') tot.abandoned++;
      });
      Object.keys(tot).forEach(function (k) { tot[k] = round2(tot[k]); });
      tot.ticket = tot.approved ? round2(tot.gross / tot.approved) : 0;
      tot.bump_rate = bumpBase ? Math.round(rows.filter(function (o) { var cc = I.byId[o.course_id]; return o.status === 'approved' && o.bump_type && !o.parent_order_id && cc && cc.bump_enabled; }).length / bumpBase * 1000) / 10 : 0;
      return {
        totals: tot, count: rows.length,
        orders: rows.slice(0, 600).map(function (o) {
          return {
            id: o.id, created_at: o.created_at, paid_at: o.paid_at, status: o.status, status_detail: o.status_detail, course_id: o.course_id, course_title: o.course_title, user_id: o.user_id,
            name: o.name, email: o.email, phone: o.phone, price: o.price, discount: o.discount, coupon: o.coupon, amount: o.amount, method: o.method, installments: o.installments,
            fee: o.fee, net: o.net, aff_code: o.aff_code, commission: o.commission, utm_source: o.utm_source, utm_medium: o.utm_medium, utm_campaign: o.utm_campaign,
            utm_content: o.utm_content, src: o.src, mp_payment_id: o.mp_payment_id, recovery_sent: o.recovery_sent,
            bump_type: o.bump_type, bump_title: o.bump_title, bump_amount: o.bump_amount, parent_order_id: o.parent_order_id, offer_id: o.offer_id,
            seller_id: o.seller_id, seller_name: pm[o.seller_id] ? pm[o.seller_id].name : '', seller_commission: o.seller_commission, banner_id: o.banner_id, card_brand: o.card_brand,
            provider: o.amount > 0 ? o.provider || 'mercadopago' : '', pay_url: o.status === 'pending' && o.pay_expires > now() ? o.pay_url : '', receipt_url: o.receipt_url || '', sub_id: o.sub_id || '',
            status_message: o.method === 'card' && o.status === 'rejected' ? cardMessage(o.status_detail) : ''
          };
        })
      };
    };

    /** Devolve o dinheiro. A InfinitePay não tem estorno por aqui: a pessoa devolve no app ou na Conta Web e marca (manual). */
    function refundMoney(o, manual) {
      if (!(o.amount > 0)) return;
      if (o.provider === 'infinitepay') {
        need(manual === true, 'A InfinitePay não deixa devolver o dinheiro por aqui. Faça o estorno no app ou na Conta Web da InfinitePay' + (o.mp_payment_id ? ' (transação ' + o.mp_payment_id + ')' : '') + ' e depois marque o pedido como reembolsado.', 'REFUND_MANUAL');
        return;
      }
      if (!o.mp_payment_id) return;
      try { env.pay.refund(o.mp_payment_id); }
      catch (e) { throw err('O Mercado Pago recusou o reembolso: ' + String(e.message).slice(0, 160), 'PAYMENT'); }
    }
    A.adminRefund = function (req) {
      auth(req, 'admin');
      var o = T('Orders').get(trim(req.order_id)); need(o, 'Pedido não encontrado.', 'NOT_FOUND');
      need(o.status === 'approved', 'Só é possível reembolsar pedidos aprovados.');
      refundMoney(o, req.manual === true);
      return { order: reverseOrder(o, 'refunded', { status_detail: 'reembolso pelo painel' }) };
    };
    /** "Achei esse pagamento na InfinitePay": o ADM viu o dinheiro na conta, mas o aviso não chegou. */
    A.adminConfirmPayment = function (req) {
      var me = auth(req, 'admin'), o = T('Orders').get(trim(req.order_id));
      need(o, 'Pedido não encontrado.', 'NOT_FOUND');
      need(o.provider === 'infinitepay' && (o.status === 'pending' || o.status === 'expired'), 'Só dá para confirmar pedidos da InfinitePay que ainda não foram pagos.');
      var pix = req.method !== 'card';
      env.log('info', 'pagamento', 'Pagamento confirmado pelo painel', { order: o.id, por: me.email, valor: o.amount });
      return { order: approveOrder(o, { id: '', status_detail: 'confirmado no painel', payment_method_id: pix ? 'pix' : 'card', payment_type_id: pix ? 'bank_transfer' : 'credit_card', installments: 1,
        fee_details: [{ amount: pix ? 0 : round2(o.amount * (Number(cfg().ip_card_fee) || 0) / 100) }] }) };
    };

    A.adminStudents = function (req) {
      auth(req, 'admin');
      var I = idx(), q = trim(req.q).toLowerCase(), t = now(), inact = clamp(req.inactive_days || 0, 0, 365);
      var ens = T('Enrollments').all(), progAll = T('Progress').all(), orders = T('Orders').where(function (o) { return o.status === 'approved'; });
      var lastContact = {};
      T('Activities').all().forEach(function (a) { if (a.user_id && (a.type === 'wa' || a.type === 'email') && (!lastContact[a.user_id] || a.ts > lastContact[a.user_id].ts)) lastContact[a.user_id] = a; });
      var users = T('Users').where(function (u) {
        var mineE = ens.filter(function (e) { return e.user_id === u.id; });
        if (!hasRole(u, 'student') && !mineE.length) return false;
        if (q && (u.name + ' ' + u.email + ' ' + u.phone).toLowerCase().indexOf(q) < 0) return false;
        if (req.course_id && !mineE.some(function (e) { return e.course_id === req.course_id; })) return false;
        if (inact) { if (!mineE.some(activeEnrollment)) return false; if ((u.last_seen || u.created_at) > t - inact * DAY) return false; }
        return true;
      }).sort(function (a, b) { return inact ? ((a.last_seen || a.created_at) - (b.last_seen || b.created_at)) : (b.created_at - a.created_at); });
      return {
        count: users.length,
        students: users.slice(0, 800).map(function (u) {
          var mine = ens.filter(function (e) { return e.user_id === u.id; }), rows = progAll.filter(function (p) { return p.user_id === u.id; }), cur = null;
          var courses = mine.map(function (e) {
            var c = I.byId[e.course_id], pr = c ? courseProgress(c, I, rows) : { pct: 0, last_at: 0, next_label: '', next_title: '' };
            if (c && !KIND_WORD[c.kind] && activeEnrollment(e) && pr.pct < 100 && (!cur || pr.last_at > cur.last_at)) cur = { course_title: c.title, label: pr.next_label, lesson_title: pr.next_title, pct: pr.pct, last_at: pr.last_at };
            return { enrollment_id: e.id, course_id: e.course_id, kind: c ? c.kind || '' : '', title: c ? c.title : '(produto removido)', status: activeEnrollment(e) ? 'active' : (e.status === 'active' ? 'expired' : e.status), source: e.source, created_at: e.created_at, expires_at: e.expires_at, pct: pr.pct };
          });
          var lc = lastContact[u.id], lcd = lc ? (J(lc.data, {}) || {}) : null;
          return {
            id: u.id, name: u.name, email: u.email, phone: u.phone, created_at: u.created_at, last_seen: u.last_seen, status: u.status, roles: splitList(u.roles),
            xp: u.xp, level: levelOf(u.xp), has_password: !!u.pass_hash, aff_code: u.aff_code,
            spent: round2(orders.filter(function (o) { return o.email === u.email; }).reduce(function (s, o) { return s + o.amount; }, 0)),
            days_away: Math.max(0, Math.floor((t - (u.last_seen || u.created_at)) / DAY)),
            current: cur, last_contact: lc ? { ts: lc.ts, type: lc.type, title: lcd.title || '' } : null,
            courses: courses
          };
        })
      };
    };

    A.adminGrant = function (req) {
      auth(req, 'admin');
      var email = normEmail(req.email), c = T('Courses').get(trim(req.course_id));
      need(validEmail(email), 'Informe um e-mail válido.');
      need(c, 'Escolha o produto.', 'NOT_FOUND');
      var r = ensureUser({ email: email, name: trim(req.name) || email.split('@')[0], phone: digits(req.phone) });
      var en = grant(r.user, c, 'manual', '', Number(req.days) || 0);
      if (req.notify !== false) sendWelcome(T('Users').get(r.user.id), c, null);
      return { created: r.created, user: publicUser(T('Users').get(r.user.id)), enrollment: en };
    };

    A.adminRevoke = function (req) {
      auth(req, 'admin');
      var e = T('Enrollments').get(trim(req.enrollment_id)); need(e, 'Matrícula não encontrada.', 'NOT_FOUND');
      return { enrollment: T('Enrollments').update(e.id, { status: 'revoked' }) };
    };

    A.adminUser = function (req) {
      var me = auth(req, 'admin'), u = T('Users').get(trim(req.user_id));
      need(u, 'Pessoa não encontrada.', 'NOT_FOUND');
      var patch = {};
      if (req.status) { need(u.id !== me.id, 'Você não pode bloquear a própria conta.'); patch.status = req.status === 'blocked' ? 'blocked' : 'active'; }
      if (Array.isArray(req.roles)) {
        var roles = req.roles.filter(function (r) { return { student: 1, affiliate: 1, admin: 1, seller: 1 }[r]; });
        if (u.id === me.id && roles.indexOf('admin') < 0) roles.push('admin');
        patch.roles = roles.join(',');
        if (roles.indexOf('affiliate') > -1 && !u.aff_code) patch.aff_code = uniqueAffCode(u.name);
      }
      return { user: publicUser(T('Users').update(u.id, patch)) };
    };

    A.adminResend = function (req) {
      auth(req, 'admin');
      var u = T('Users').get(trim(req.user_id)); need(u, 'Pessoa não encontrada.', 'NOT_FOUND');
      if (!u.pass_hash) {
        var link = sendAccess(u);
        return { sent: true, kind: 'first_access', link: env.isDemo ? link : '' };
      }
      var code = rand(6, '0123456789');
      T('Users').update(u.id, { reset_code: env.sha256(code + u.salt), reset_exp: now() + 30 * 60000 });
      sendTpl('code', u.email, { nome: u.name, primeiro_nome: firstName(u.name), codigo: code, codigo_html: codeHtml(code) }, '', u.id);
      return { sent: true, kind: 'reset' };
    };

    A.adminAffiliates = function (req) {
      auth(req, 'admin');
      var I = idx(), affs = T('Affiliations').all(), comms = T('Commissions').where(function (m) { return m.kind !== 'seller'; }), orders = T('Orders').where(function (o) { return o.status === 'approved' && o.aff_id; });
      var clicks = T('Clicks').where(function (k) { return k.aff_code && k.type === 'view'; });
      var people = T('Users').where(function (u) { return hasRole(u, 'affiliate'); }).map(function (u) {
        var mine = comms.filter(function (m) { return m.aff_id === u.id; });
        var sum = function (st) { return round2(mine.filter(function (m) { return commStatus(m) === st; }).reduce(function (s, m) { return s + m.amount; }, 0)); };
        var so = orders.filter(function (o) { return o.aff_id === u.id; }), mk = dayKey(now()).slice(0, 7), sm = so.filter(function (o) { return dayKey(o.paid_at).slice(0, 7) === mk; });
        return {
          month_sales: sm.length, month_revenue: round2(sm.reduce(function (s, o) { return s + o.amount; }, 0)), month_commission: round2(sm.reduce(function (s, o) { return s + (o.commission || 0); }, 0)),
          id: u.id, name: u.name, email: u.email, phone: u.phone, aff_code: u.aff_code, pix_key: u.pix_key, instagram: u.instagram, status: u.status, created_at: u.created_at,
          clicks: clicks.filter(function (k) { return k.aff_code === u.aff_code; }).length, sales: so.length, revenue: round2(so.reduce(function (s, o) { return s + o.amount; }, 0)),
          pending: sum('pending'), available: sum('available'), paid: sum('paid'),
          affiliations: affs.filter(function (a) { return a.user_id === u.id; }).map(function (a) { var c = I.byId[a.course_id]; return { id: a.id, course_id: a.course_id, course_title: c ? c.title : '(removido)', status: a.status, commission: a.commission, default_commission: c ? c.aff_commission : 0, created_at: a.created_at }; })
        };
      }).sort(function (a, b) { return b.revenue - a.revenue || b.created_at - a.created_at; });
      var pending = affs.filter(function (a) { return a.status === 'pending'; }).map(function (a) {
        var u = T('Users').get(a.user_id), c = I.byId[a.course_id];
        return { id: a.id, created_at: a.created_at, user: u ? { id: u.id, name: u.name, email: u.email, instagram: u.instagram, aff_code: u.aff_code } : null, course: c ? { id: c.id, title: c.title, aff_commission: c.aff_commission } : null };
      });
      return { affiliates: people, pending: pending, payouts: T('Payouts').all().sort(function (a, b) { return b.created_at - a.created_at; }).slice(0, 50) };
    };

    A.adminAffiliation = function (req) {
      auth(req, 'admin');
      var a = T('Affiliations').get(trim(req.id)); need(a, 'Afiliação não encontrada.', 'NOT_FOUND');
      var patch = {};
      if (req.status) patch.status = { pending: 1, approved: 1, rejected: 1, blocked: 1 }[req.status] ? req.status : a.status;
      if (req.commission != null && req.commission !== '') patch.commission = clamp(req.commission, 0, 90);
      var saved = T('Affiliations').update(a.id, patch);
      if (patch.status && patch.status !== a.status && (patch.status === 'approved' || patch.status === 'rejected')) safe(function () {
        var u = T('Users').get(a.user_id), c = T('Courses').get(a.course_id);
        sendTpl(patch.status === 'approved' ? 'aff_approved' : 'aff_rejected', u.email, { nome: u.name, primeiro_nome: firstName(u.name), curso: c.title }, siteUrl() + 'afiliado.html', u.id);
      }, 'mail-aff-status');
      return { affiliation: saved };
    };

    A.adminPayout = function (req) {
      auth(req, 'admin');
      var u = T('Users').get(trim(req.aff_id)); need(u, 'Afiliado não encontrado.', 'NOT_FOUND');
      var open = T('Commissions').where(function (m) { return m.aff_id === u.id && commStatus(m) === 'available' && (!req.ids || req.ids.indexOf(m.id) > -1); });
      need(open.length, 'Não há comissões liberadas para pagar.');
      var amount = round2(open.reduce(function (s, m) { return s + m.amount; }, 0));
      var p = T('Payouts').insert({ aff_id: u.id, amount: amount, count: open.length, pix_key: u.pix_key, note: trim(req.note).slice(0, 300) });
      open.forEach(function (m) { T('Commissions').update(m.id, { status: 'paid', paid_at: now(), payout_id: p.id }); });
      sendTpl('payout', u.email, { nome: u.name, primeiro_nome: firstName(u.name), valor: money(amount), quantidade: String(open.length) }, siteUrl() + (hasRole(u, 'seller') && !hasRole(u, 'affiliate') ? 'crm/' : 'afiliado.html'), u.id);
      return { payout: p };
    };

    A.adminCoupons = function (req) {
      auth(req, 'admin');
      var I = idx();
      return { coupons: T('Coupons').all().sort(function (a, b) { return b.created_at - a.created_at; }).map(function (q) { var c = I.byId[q.course_id]; return Object.assign({ course_title: c ? c.title : 'Todos os produtos' }, q); }) };
    };
    A.adminCouponSave = function (req) {
      auth(req, 'admin');
      var q = req.coupon || {}, code = trim(q.code).toUpperCase().replace(/[^A-Z0-9_-]/g, '');
      need(code.length >= 3, 'O código precisa ter pelo menos 3 letras ou números.');
      need(!T('Coupons').find(function (x) { return x.code.toUpperCase() === code && x.id !== q.id; }), 'Já existe um cupom com este código.');
      var patch = { code: code, course_id: trim(q.course_id), type: q.type === 'fixed' ? 'fixed' : 'percent', value: Math.max(0, Number(q.value) || 0), max_uses: Math.max(0, Number(q.max_uses) || 0), expires_at: Number(q.expires_at) || 0, active: q.active !== false, aff_code: trim(q.aff_code).toUpperCase() };
      need(patch.value > 0, 'Informe o valor do desconto.');
      if (patch.type === 'percent') need(patch.value <= 100, 'O desconto em porcentagem vai até 100.');
      return { coupon: q.id ? T('Coupons').update(q.id, patch) : T('Coupons').insert(Object.assign({ uses: 0 }, patch)) };
    };
    A.adminCouponDelete = function (req) {
      auth(req, 'admin');
      need(T('Coupons').get(trim(req.id)), 'Cupom não encontrado.', 'NOT_FOUND');
      T('Coupons').remove(trim(req.id));
      return { ok: true };
    };

    A.adminInbox = function (req) {
      auth(req, 'admin');
      var threads = {};
      T('Messages').all().forEach(function (m) {
        var t = threads[m.thread] = threads[m.thread] || { user_id: m.thread, last: null, unread: 0, count: 0 };
        t.count++;
        if (!t.last || m.ts > t.last.ts) t.last = { text: m.text, ts: m.ts, from: m.from };
        if (m.from === 'user' && !m.read_admin) t.unread++;
      });
      return {
        threads: Object.keys(threads).map(function (id) {
          var u = T('Users').get(id), t = threads[id];
          t.user = u ? { id: u.id, name: u.name, email: u.email, roles: splitList(u.roles), aff_code: u.aff_code } : { id: id, name: 'Conta removida', roles: [] };
          return t;
        }).sort(function (a, b) { return b.last.ts - a.last.ts; })
      };
    };
    A.adminThread = function (req) {
      auth(req, 'admin');
      var u = T('Users').get(trim(req.user_id)); need(u, 'Conversa não encontrada.', 'NOT_FOUND');
      var msgs = T('Messages').where(function (m) { return m.thread === u.id; }).sort(function (a, b) { return a.ts - b.ts; });
      msgs.forEach(function (m) { if (m.from === 'user' && !m.read_admin) T('Messages').update(m.id, { read_admin: true }); });
      return { user: { id: u.id, name: u.name, email: u.email, phone: u.phone, roles: splitList(u.roles), aff_code: u.aff_code }, messages: msgs.map(function (m) { return { id: m.id, ts: m.ts, from: m.from === 'admin' ? 'admin' : 'user', text: m.text }; }) };
    };
    A.adminReply = function (req) {
      auth(req, 'admin');
      var u = T('Users').get(trim(req.user_id)); need(u, 'Conversa não encontrada.', 'NOT_FOUND');
      var text = trim(req.text).slice(0, 4000); need(text, 'Escreva a resposta.');
      var m = T('Messages').insert({ thread: u.id, from: 'admin', text: text, read_admin: true, read_user: false });
      crmSend('chat_equipe', { nome: u.name, email: u.email, telefone: u.phone, texto: text, msg_id: m.id });
      if (now() - (u.last_seen || 0) > 30 * 60000) sendTpl('support_reply', u.email, { nome: u.name, primeiro_nome: firstName(u.name), mensagem: text }, siteUrl() + (hasRole(u, 'affiliate') ? 'afiliado.html#/suporte' : 'index.html#/suporte'), u.id);
      return { message: { id: m.id, ts: m.ts, from: 'admin', text: m.text } };
    };

    A.adminSettings = function (req) {
      auth(req, 'admin');
      var sec = {}; SECRET_KEYS.forEach(function (k) { sec[k] = !!env.secret(k); });
      return { config: cfg(), secrets: sec, urls: { api: apiUrl(), webhook: webhookUrl(), webhook_ip: webhookUrl('ip'), site: siteUrl() }, pay: { provider: payProvider(), name: payName(), ready: payReady() }, demo: !!env.isDemo, defaults: DEFAULT_CONFIG };
    };
    A.adminSettingsSave = function (req) {
      auth(req, 'admin');
      var inc = req.config || {}, patch = {};
      Object.keys(DEFAULT_CONFIG).forEach(function (k) { if (inc[k] !== undefined) patch[k] = typeof inc[k] === 'object' ? JSON.stringify(inc[k]) : inc[k]; });
      if (patch.site_url) patch.site_url = String(patch.site_url).trim().replace(/\/?$/, '/');
      if (patch.pixel_id !== undefined) patch.pixel_id = digits(patch.pixel_id);
      if (patch.meta_ad_account !== undefined) patch.meta_ad_account = digits(patch.meta_ad_account);
      if (patch.pay_provider !== undefined) patch.pay_provider = patch.pay_provider === 'mercadopago' ? 'mercadopago' : 'infinitepay';
      if (patch.ip_handle !== undefined) patch.ip_handle = String(patch.ip_handle).trim().replace(/^[$@]+/, '').slice(0, 60);
      if (patch.ip_card_fee !== undefined) patch.ip_card_fee = clamp(Number(patch.ip_card_fee) || 0, 0, 30);
      if (patch.ip_link_hours !== undefined) patch.ip_link_hours = clamp(Number(patch.ip_link_hours) || 24, 1, 720);
      var s = req.secrets || {}, ipKey = trim(s.INFINITEPAY_API_KEY);
      need(!ipKey || ipKey === '__clear__' || /^inchk_[\w-]{8,}$/.test(ipKey), 'A chave da InfinitePay começa com inchk_. Copie de novo nas Configurações do Checkout, na InfinitePay.');
      if (Object.keys(patch).length) env.setConfig(patch);
      SECRET_KEYS.forEach(function (k) { if (s[k] !== undefined && s[k] !== null && String(s[k]).trim() !== '') env.setSecret(k, String(s[k]).trim()); if (s[k] === '__clear__') env.setSecret(k, ''); });
      cfgCache = null;
      if (env.cache) safe(function () { env.cache.put('catver', String(now()), 21600); });
      return A.adminSettings(req);
    };
    A.adminTest = function (req) {
      var me = auth(req, 'admin'), what = trim(req.what);
      try {
        if (what === 'mp') return { ok: true, info: env.pay.ping() };
        if (what === 'ip') return { ok: true, info: env.pay.linkPing() };
        if (what === 'ai') { var t = env.ai('Responda apenas com a palavra OK.', 'Teste de conexão.', 20); return { ok: /ok/i.test(t), info: 'Modelo ' + cfg().ai_model + ' respondeu: ' + String(t).slice(0, 40) }; }
        if (what === 'email') { env.mail(me.email, 'Teste de e-mail · ' + cfg().brand_name, mailLayout('Funcionou.', '<p>Os e-mails da plataforma estão saindo normalmente.</p>')); return { ok: true, info: 'Enviado para ' + me.email }; }
        if (what === 'github') { var url = env.github('c/.teste.txt', 'ok ' + new Date(now()).toISOString(), 'Teste de conexão'); return { ok: true, info: url || 'Repositório acessível.' }; }
      } catch (e) { return { ok: false, info: String(e.message || e).slice(0, 240) }; }
      throw err('Teste desconhecido.');
    };
    A.adminUpload = function (req) {
      auth(req, 'admin');
      var mime = trim(req.mime), data = String(req.data || '');
      need(/^image\/(png|jpe?g|webp|gif)$/.test(mime), 'Envie uma imagem PNG, JPG, WEBP ou GIF.');
      need(data.length > 100 && data.length < 7000000, 'A imagem precisa ter menos de 5 MB.');
      return { url: env.upload(trim(req.name).slice(0, 80) || 'imagem', mime, data) };
    };
    A.adminLogs = function (req) {
      auth(req, 'admin');
      return { logs: T('Logs').all().sort(function (a, b) { return b.ts - a.ts; }).slice(0, clamp(req.limit || 100, 1, 500)) };
    };

    /* =================================================================
       ORDER BUMP, OFERTA PÓS-COMPRA E CONDIÇÃO DO VENDEDOR
       ================================================================= */
    function bumpOf(c, I) {
      if (!c || !c.bump_enabled) return null;
      if (c.bump_type === 'product') {
        if (!trim(c.bump_title) || !(c.bump_price > 0)) return null;
        return { type: 'product', title: c.bump_title, text: c.bump_text, price: round2(c.bump_price), anchor: 0, image: c.bump_image, course: null };
      }
      var bc = I.byId[c.bump_course_id];
      if (!bc || bc.id === c.id || bc.status !== 'published') return null;
      return {
        type: 'course', course_id: bc.id, title: c.bump_title || bc.title, text: c.bump_text || bc.short_desc,
        price: round2(c.bump_price > 0 ? c.bump_price : bc.price), anchor: bc.price, image: c.bump_image || '',
        course: { id: bc.id, slug: bc.slug, title: bc.title, banner: bc.banner, poster: bc.poster, color: bc.color === '' ? '' : Number(bc.color), show_title: bc.show_title }
      };
    }
    function upsellSig(orderId, courseId, exp) { return env.hmac('up|' + orderId + '|' + courseId + '|' + exp, pepper()).slice(0, 32); }
    function upsellFor(o) {
      if (!o || o.status !== 'approved' || o.parent_order_id) return null;
      var I = idx(), c = I.byId[o.course_id];
      if (!c || !c.upsell_enabled) return null;
      var uc = I.byId[c.upsell_course_id];
      if (!uc || uc.status !== 'published' || uc.id === c.id) return null;
      var exp = o.paid_at + Math.max(5, c.upsell_minutes || 15) * 60000;
      if (exp <= now()) return null;
      var u = o.user_id ? T('Users').get(o.user_id) : null;
      if (u && owns(u.id, uc.id)) return null;
      if (T('Orders').find(function (x) { return x.parent_order_id === o.id && x.status === 'approved'; })) return null;
      return {
        from: o.id, sig: upsellSig(o.id, uc.id, exp), expires_at: exp,
        price: round2(c.upsell_price > 0 ? c.upsell_price : uc.price),
        title: c.upsell_title || 'Oferta única para quem acabou de entrar', text: c.upsell_text || uc.short_desc,
        course: coursePub(uc, I, { seasons: false }), email: o.email, name: o.name
      };
    }
    function offerLink(of, c) { return siteUrl() + 'checkout.html?c=' + encodeURIComponent(c.slug) + '&oferta=' + of.code; }
    function offerPub(of, I) {
      var c = I.byId[of.course_id];
      return {
        id: of.id, code: of.code, created_at: of.created_at, course_id: of.course_id, course_title: c ? c.title : '', lead_id: of.lead_id,
        price: of.price, normal_price: c ? c.price : 0, expires_at: of.expires_at, uses: of.uses, max_uses: of.max_uses, email: of.email,
        order_id: of.order_id, seller_id: of.seller_id, link: c ? offerLink(of, c) : '',
        status: of.order_id ? 'used' : (of.expires_at && of.expires_at <= now() ? 'expired' : 'active')
      };
    }
    function findOffer(code, course) {
      code = trim(code).toUpperCase();
      if (!code) return { error: 'Condição especial não encontrada.' };
      var of = T('Offers').find(function (x) { return x.code === code; });
      if (!of) return { error: 'Condição especial não encontrada. Confira o link.' };
      if (course && of.course_id !== course.id) return { error: 'Esta condição especial é de outro produto.' };
      if (of.order_id && of.max_uses && of.uses >= of.max_uses) return { error: 'Esta condição especial já foi usada.' };
      if (of.expires_at && of.expires_at <= now()) return { error: 'Esta condição especial expirou. Fale com quem te enviou o link.' };
      return { offer: of };
    }
    function cardMessage(d) {
      d = String(d || '');
      return CARD_MSG[d] || (d.indexOf('cc_rejected') === 0 || d.indexOf('rejected') > -1 ? 'O banco recusou o pagamento. Tente outro cartão ou o Pix.' : 'Pagamento em processamento.');
    }
    function recoveryLink(o) {
      var c = idx().byId[o.course_id];
      if (!c) return siteUrl();
      return siteUrl() + 'checkout.html?c=' + encodeURIComponent(c.slug) + '&email=' + encodeURIComponent(o.email) +
        (o.aff_code ? '&ref=' + encodeURIComponent(o.aff_code) : '') + (o.coupon ? '&cupom=' + encodeURIComponent(o.coupon) : '');
    }

    /* =================================================================
       MODELOS DE MENSAGEM (e-mail e WhatsApp)
       ================================================================= */
    function tplRows() { try { return T('Templates').all(); } catch (e) { return []; } }
    function tplGet(channel, key) {
      var def = null, i;
      for (i = 0; i < DEFAULT_TEMPLATES.length; i++) if (DEFAULT_TEMPLATES[i].channel === channel && DEFAULT_TEMPLATES[i].key === key) def = DEFAULT_TEMPLATES[i];
      var row = tplRows().filter(function (r) { return r.channel === channel && r.key === key; })[0];
      if (!row && !def) return null;
      var out = Object.assign({ active: true, order: 100 }, def || {});
      if (row) {
        ['title', 'subject', 'heading', 'body', 'cta', 'audience'].forEach(function (k) { if (row[k] !== '' || !def) out[k] = row[k]; });
        out.active = row.active; out.id = row.id; out.order = row.order || out.order; out.custom = true; out.updated_at = row.updated_at;
      }
      out.channel = channel; out.key = key; out.is_default = !!def;
      return out;
    }
    function tplList(channel, audience) {
      var keys = {}, out = [];
      DEFAULT_TEMPLATES.forEach(function (d) { if (d.channel === channel && (!audience || d.audience === audience)) keys[d.key] = 1; });
      tplRows().forEach(function (r) { if (r.channel === channel && (!audience || r.audience === audience)) keys[r.key] = 1; });
      Object.keys(keys).forEach(function (k) { var t = tplGet(channel, k); if (t) out.push(t); });
      return out.sort(function (a, b) { return (a.order || 0) - (b.order || 0) || String(a.title).localeCompare(String(b.title)); });
    }
    function fillPlain(text, vars) {
      return String(text == null ? '' : text).replace(/\{(\w+)\}/g, function (m, k) {
        return Object.prototype.hasOwnProperty.call(vars, k) ? String(vars[k] == null ? '' : vars[k]) : m;
      });
    }
    function mdHtml(text, vars) {
      var s = esc(String(text || '')).replace(/\{(\w+)\}/g, function (m, k) {
        if (!Object.prototype.hasOwnProperty.call(vars, k)) return m;
        return /_html$/.test(k) ? String(vars[k]) : esc(vars[k] == null ? '' : vars[k]);
      });
      s = s.replace(/\*\*([^*\n](?:[^*\n]|\*(?!\*))*?)\*\*/g, '<strong style="color:#f0e6d2">$1</strong>');
      return s.split(/\n{2,}/).map(function (p) { return p.trim() ? '<p style="margin:0 0 14px">' + p.replace(/\n/g, '<br>') + '</p>' : ''; }).join('');
    }
    function baseVars() {
      var c = cfg(), site = siteUrl();
      return { marca: curArea ? areaBrand(curArea) : c.brand_name, suporte_whatsapp: c.support_whatsapp, suporte_email: c.support_email, link_app: areaUrl(curArea || 'cursos'), link_afiliacao: site + 'afiliado.html' };
    }
    function sendTpl(key, to, vars, ctaUrl, userId) {
      var t = tplGet('email', key);
      if (!t || !t.active || !to) return false;
      vars = Object.assign(baseVars(), vars || {});
      var cta = ctaUrl && t.cta ? { url: ctaUrl, label: fillPlain(t.cta, vars) } : null;
      return send(to, fillPlain(t.subject, vars), mailLayout(fillPlain(t.heading, vars), mdHtml(t.body, vars), cta), { key: key, user_id: userId });
    }
    function linkAccess(u) {
      var site = siteUrl();
      var home = areaUrl(entryArea(homeArea(u)));
      if (!u.pass_hash) {
        if (!u.first_token) u = T('Users').update(u.id, { first_token: rand(32) });
        return home + '?primeiro=' + u.first_token;
      }
      return home;
    }
    // produtos que a pessoa tem hoje (matrículas, cortesias e assinaturas)
    function productsOf(u) {
      var I = idx(), seen = {}, out = [];
      Object.keys(enrollMap(u.id)).concat(T('Subscriptions').where(function (s) { return s.user_id === u.id && subState(s).access; }).map(function (s) { return s.course_id; }))
        .forEach(function (id) { if (I.byId[id] && !seen[id]) { seen[id] = 1; out.push(I.byId[id]); } });
      return out;
    }
    // quem só tem produtos de uma área volta para a casa dela; nos outros casos, cursos
    function homeArea(u) {
      var areas = {}; productsOf(u).forEach(function (c) { areas[areaOfCourse(c)] = 1; });
      var k = Object.keys(areas);
      if (!k.length) k = splitList(u.areas);
      return k.length === 1 ? k[0] : 'cursos';
    }
    // e-mail de acesso para quem ainda não tem senha: quem só tem um sistema cai direto nele
    function sendAccess(u) {
      var p = productsOf(u), c = p.length === 1 && p[0].billing === 'subscription' && p[0].game_url ? p[0] : null;
      if (c) {
        var l = appLink(u, c);
        withArea('apps', function () { sendTpl('app_link', u.email, { nome: u.name, primeiro_nome: firstName(u.name), produto: c.title, validade_link: linkLife(u), cta_acesso: 'Criar senha e abrir o ' + c.title }, l, u.id); });
        return l;
      }
      var link = linkAccess(u);
      withArea(p.length ? homeArea(u) : '', function () { sendTpl('access', u.email, { nome: u.name, primeiro_nome: firstName(u.name) }, link, u.id); });
      return link;
    }
    function ctxStudent(u) {
      var I = idx(), rows = progressRows(u.id), ens = enrollMap(u.id), v = baseVars();
      v.nome = u.name; v.primeiro_nome = firstName(u.name); v.email = u.email; v.telefone = u.phone;
      v.link_acesso = linkAccess(u);
      v.instrucao_senha = u.pass_hash ? 'Se esqueceu a senha, toque em "Esqueci minha senha" na tela de entrada.' : 'No primeiro acesso você cria a sua senha.';
      var owned = Object.keys(ens).map(function (id) { return I.byId[id]; }).filter(Boolean);
      v.cursos = owned.map(function (c) { return c.title; }).join(', ') || 'sua conta BRASA';
      // progresso só existe em curso; quem só tem jogo ou sistema recebe a frase do produto dele
      var best = null, courses = owned.filter(function (c) { return areaOfCourse(c) === 'cursos'; });
      courses.forEach(function (c) { var p = courseProgress(c, I, rows); if (p.pct < 100 && (!best || p.last_at > best.p.last_at)) best = { c: c, p: p }; });
      if (!best && courses.length) best = { c: courses[0], p: courseProgress(courses[0], I, rows) };
      if (best) {
        var nl = I.lessonById[best.p.next_lesson_id];
        v.curso_atual = best.c.title; v.episodio_atual = nl ? nl.label + ' · ' + nl.title : 'o primeiro episódio';
        v.progresso = best.p.pct + '%'; v.link_curso_atual = productUrl(best.c, true);
        v.onde_parou = best.p.pct >= 100 ? 'Você já concluiu ' + best.c.title + ', e ele continua na sua estante para rever quando quiser.'
          : 'Você parou em ' + v.episodio_atual + ', de ' + best.c.title + ' (' + v.progresso + ' concluído). Que tal 10 minutos hoje?';
      } else {
        var one = owned[0];
        v.curso_atual = ''; v.episodio_atual = ''; v.progresso = '0%'; v.link_curso_atual = one ? productUrl(one, true) : v.link_app;
        v.onde_parou = one ? one.title + ' continua ' + wordsOf(one).kept + ', pronto para você ' + wordsOf(one).use + '.' : 'Sua conta continua aqui, do jeito que você deixou.';
      }
      var away = u.last_seen ? Math.max(0, Math.floor((now() - u.last_seen) / DAY)) : 0;
      v.dias_sem_acessar = String(away); v.ultimo_acesso = u.last_seen ? fmtDate(u.last_seen) : 'ainda não acessou';
      return v;
    }
    function affRanking(mk) {
      var counts = {};
      T('Orders').where(function (o) { return o.status === 'approved' && o.aff_id && dayKey(o.paid_at).slice(0, 7) === mk; }).forEach(function (o) { counts[o.aff_id] = (counts[o.aff_id] || 0) + 1; });
      return Object.keys(counts).map(function (id) { return { id: id, sales: counts[id] }; }).sort(function (a, b) { return b.sales - a.sales; });
    }
    function ctxAffiliate(u) {
      var v = baseVars(), t = now(), mk = dayKey(t).slice(0, 7), I = idx();
      v.nome = u.name; v.primeiro_nome = firstName(u.name); v.email = u.email; v.telefone = u.phone;
      v.codigo = u.aff_code; v.chave_pix = u.pix_key || '(sem chave cadastrada)'; v.link_painel = siteUrl() + 'afiliado.html';
      v.mes = MONTHS_FULL[Number(mk.slice(5, 7)) - 1];
      var month = T('Orders').where(function (o) { return o.aff_id === u.id && o.status === 'approved' && dayKey(o.paid_at).slice(0, 7) === mk; });
      var comms = T('Commissions').where(function (m) { return m.aff_id === u.id && m.kind !== 'seller'; });
      var sum = function (st) { return comms.filter(function (m) { return commStatus(m) === st; }).reduce(function (a, m) { return a + m.amount; }, 0); };
      v.vendas_mes = String(month.length);
      v.valor_vendido_mes = money(month.reduce(function (a, o) { return a + o.amount; }, 0));
      v.comissao_mes = money(month.reduce(function (a, o) { return a + (o.commission || 0); }, 0));
      v.comissao_disponivel = money(sum('available')); v.comissao_a_liberar = money(sum('pending')); v.comissao_paga_total = money(sum('paid'));
      v.cliques_mes = String(T('Clicks').where(function (k) { return k.aff_code === u.aff_code && k.type === 'view' && dayKey(k.ts).slice(0, 7) === mk; }).length);
      var rk = affRanking(mk), pos = 0; rk.forEach(function (r, i) { if (r.id === u.id) pos = i + 1; });
      v.ranking_posicao = pos ? pos + 'º lugar' : 'fora do ranking';
      var affs = T('Affiliations').where(function (a) { return a.user_id === u.id && a.status === 'approved'; }).map(function (a) { return I.byId[a.course_id]; }).filter(Boolean);
      v.cursos_afiliados = affs.map(function (c) { return c.title; }).join(', ') || 'nenhum produto ainda';
      v.link_principal = affs[0] ? siteUrl() + 'lp.html?c=' + encodeURIComponent(affs[0].slug) + '&ref=' + encodeURIComponent(u.aff_code) : v.link_painel;
      return v;
    }
    function ctxOrder(o) {
      var v = baseVars(), u = findUserByEmail(o.email);
      v.nome = o.name; v.primeiro_nome = firstName(o.name); v.email = o.email; v.telefone = o.phone;
      v.curso = o.course_title; v.valor = money(o.amount);
      v.metodo = METHOD_LABEL[o.method] || o.method;
      v.link_recuperacao = recoveryLink(o);
      v.link_acesso = u ? linkAccess(u) : areaUrl(entryArea(areaOfCourse(idx().byId[o.course_id] || {})));
      return v;
    }
    function ctxLead(l, seller) {
      var I = idx(), c = I.byId[l.course_id], v = baseVars();
      v.nome = l.name; v.primeiro_nome = firstName(l.name); v.email = l.email; v.telefone = l.phone;
      v.curso = c ? c.title : ''; v.valor = c ? money(c.price) : '';
      v.link_curso = c ? siteUrl() + 'lp.html?c=' + encodeURIComponent(c.slug) : siteUrl();
      v.link_checkout = c ? siteUrl() + 'checkout.html?c=' + encodeURIComponent(c.slug) + (l.email ? '&email=' + encodeURIComponent(l.email) : '') : siteUrl();
      v.vendedor = seller ? firstName(seller.name) : cfg().brand_name;
      v.origem = SOURCE_LABEL[l.source] || '';
      var of = T('Offers').where(function (o) { return o.lead_id === l.id && !o.order_id && o.expires_at > now(); }).sort(function (a, b) { return b.created_at - a.created_at; })[0];
      var oc = of ? I.byId[of.course_id] : null;
      v.valor_oferta = of ? money(of.price) : v.valor;
      v.link_oferta = of && oc ? offerLink(of, oc) : v.link_checkout;
      v.validade = of ? fmtDateTime(of.expires_at) : '';
      v.curso_concluido = ''; v.episodio_atual = ''; v.curso_atual = ''; v.dias_sem_acessar = ''; v.link_acesso = areaUrl(entryArea(areaOfCourse(c || {})));
      var u = l.user_id ? T('Users').get(l.user_id) : (l.email ? findUserByEmail(l.email) : null);
      if (u) {
        var sv = ctxStudent(u);
        v.episodio_atual = sv.episodio_atual; v.curso_atual = sv.curso_atual; v.dias_sem_acessar = sv.dias_sem_acessar; v.link_acesso = sv.link_acesso;
        var cert = T('Certificates').where(function (x) { return x.user_id === u.id; }).sort(function (a, b) { return b.created_at - a.created_at; })[0];
        if (cert) v.curso_concluido = cert.course_title;
      }
      return v;
    }
    function waTemplates(audience) {
      return tplList('wa', audience).filter(function (t) { return t.active; }).map(function (t) { return { key: t.key, title: t.title, body: t.body }; });
    }

    /* =================================================================
       BANNERS DA ÁREA DO ALUNO
       ================================================================= */
    function bannerVars(b, u, I) {
      var conf = cfg(), c = I.byId[b.course_id] || I.byId[b.audience_course_id] || null, maxAff = 0;
      I.courses.forEach(function (x) { if (x.status === 'published' && x.aff_enabled) maxAff = Math.max(maxAff, x.aff_commission || 0); });
      var pct = b.action === 'affiliate' && c && c.aff_enabled ? c.aff_commission : (maxAff || conf.aff_default_commission);
      return { primeiro_nome: firstName(u.name), curso: c ? c.title : '', preco: c ? money(c.price) : '', comissao: pct + '%', marca: conf.brand_name };
    }
    function bannersFor(u, I, ens) {
      var t = now(), conf = cfg(), isAff = hasRole(u, 'affiliate'), certs = null;
      function done(cid) {
        if (!certs) certs = T('Certificates').where(function (x) { return x.user_id === u.id; });
        return cid ? certs.some(function (x) { return x.course_id === cid; }) : certs.length > 0;
      }
      var rows; try { rows = T('Banners').all(); } catch (e) { return []; }
      return rows.filter(function (b) {
        if (!b.active || (b.starts_at && b.starts_at > t) || (b.ends_at && b.ends_at <= t)) return false;
        var aud = b.audience || 'all', cid = b.audience_course_id;
        if (aud === 'not_affiliate' && (isAff || !conf.affiliate_program)) return false;
        if (aud === 'affiliate' && !isAff) return false;
        if (aud === 'owns' && !ens[cid]) return false;
        if (aud === 'not_owns' && (ens[cid] || !I.byId[cid])) return false;
        if (aud === 'completed' && !done(cid)) return false;
        if (b.action === 'affiliate' && !conf.affiliate_program) return false;
        if (b.action === 'course' || b.action === 'checkout') {
          var c = I.byId[b.course_id];
          if (!c || !VISIBLE[c.status]) return false;
          if (b.action === 'checkout' && (ens[c.id] || c.status !== 'published')) return false;
        }
        return true;
      }).sort(function (a, b) { return (b.priority - a.priority) || (b.created_at - a.created_at); }).map(function (b) {
        var v = bannerVars(b, u, I), c = I.byId[b.course_id];
        return {
          id: b.id, title: fillPlain(b.title, v), text: fillPlain(b.text, v), cta_label: fillPlain(b.cta_label || 'Saiba mais', v),
          action: b.action || 'link', url: b.url, course_id: b.course_id, course_slug: c ? c.slug : '', coupon: b.coupon, image: b.image,
          placement: b.placement || 'home_middle', is_affiliate: isAff
        };
      });
    }

    /* =================================================================
       COMERCIAL (leads, vendedores, condições especiais)
       ================================================================= */
    var OPEN = { 'new': 1, contact: 1, negotiating: 1 };
    function isSeller(u) { return !!(u && hasRole(u, 'seller') && u.status !== 'blocked'); }
    function authCrm(req) {
      var u = auth(req);
      if (!(isSeller(u) || hasRole(u, 'admin'))) throw err('Esta área é só para o time comercial.', 'FORBIDDEN');
      return u;
    }
    function canSee(u, l) { return hasRole(u, 'admin') || l.seller_id === u.id || !l.seller_id; }
    function activity(leadId, userId, actorId, type, text, data) {
      return T('Activities').insert({ lead_id: leadId || '', user_id: userId || '', actor_id: actorId || '', type: type, text: String(text || '').slice(0, 2000), data: data ? JSON.stringify(data) : '' });
    }
    function sellersAll() { return T('Users').where(function (x) { return hasRole(x, 'seller'); }); }
    function peopleMap() { var m = {}; T('Users').all().forEach(function (u) { if (hasRole(u, 'seller') || hasRole(u, 'admin')) m[u.id] = u; }); return m; }
    function nextCourseFor(c, I, ens) {
      if (c.upsell_enabled && c.upsell_course_id) {
        var u1 = I.byId[c.upsell_course_id];
        if (u1 && u1.status === 'published' && !ens[u1.id]) return u1;
      }
      var list = I.courses.filter(function (x) { return x.status === 'published' && x.price > 0 && !ens[x.id] && x.id !== c.id && areaOfCourse(x) === areaOfCourse(c); }).sort(byOrder);
      return list.filter(function (x) { return x.category && x.category === c.category; })[0] || list[0] || null;
    }
    function leadPub(l, I, pm) {
      var c = I.byId[l.course_id], s = pm[l.seller_id], t = now();
      return {
        id: l.id, created_at: l.created_at, updated_at: l.updated_at, user_id: l.user_id, name: l.name, email: l.email, phone: l.phone,
        source: l.source, source_label: SOURCE_LABEL[l.source] || l.source, course_id: l.course_id, course_title: c ? c.title : '', course_slug: c ? c.slug : '',
        status: l.status, status_label: STATUS_LABEL[l.status] || l.status, seller_id: l.seller_id, seller_name: s ? s.name : '',
        value: l.value, next_at: l.next_at, last_at: l.last_at, lost_reason: l.lost_reason, order_id: l.order_id, note: l.note,
        overdue: !!(OPEN[l.status] && l.next_at && l.next_at < t), due_today: !!(OPEN[l.status] && l.next_at && dayKey(l.next_at) === dayKey(t))
      };
    }
    /* ---------- BRASA CRM ----------
       A plataforma avisa o CRM (planilha própria) de tudo que vira oportunidade de venda:
       compra, cadastro grátis, Pix gerado e vencido, cartão recusado, carrinho abandonado,
       reembolso, aluno parado, curso concluído e estreia para a lista de espera.
       Cada aviso passa por CrmOutbox: se o CRM não responder, a rotina de hora em hora tenta de novo.
       No sentido contrário, o CRM pede a lista de cursos e cria condições especiais (bridgeOffer)
       usando a chave CRM_BRIDGE_KEY. */
    var CRM_EVENT = { abandoned: 'carrinho_abandonado', pix_expired: 'pix_expirado', upsell: 'curso_concluido', inactive: 'aluno_parado', waitlist: 'lista_espera' };
    function crmOn() { return !!(env.crm && env.secret('CRM_WEBHOOK_URL')); }
    function crmCourse(c) {
      if (!c) return {};
      var sub = c.billing === 'subscription', q = encodeURIComponent(c.slug);
      return { produto: c.title, curso_slug: c.slug, curso_preco: c.price, tipo_produto: KIND_WORD[c.kind] || 'curso', link_curso: sub ? productUrl(c) : siteUrl() + 'lp.html?c=' + q, link_checkout: sub ? productUrl(c) : siteUrl() + 'checkout.html?c=' + q };
    }
    function crmOrder(o, c) {
      var s = o.seller_id ? T('Users').get(o.seller_id) : null, of = o.offer_id ? T('Offers').get(o.offer_id) : null;
      return Object.assign(crmCourse(c), {
        nome: o.name, email: o.email, telefone: o.phone, documento: digits(o.doc), valor: o.amount, pedido_id: o.id, metodo: o.method === 'link' ? '' : o.method, parcelas: o.installments || 1,
        vendedor_email: s ? s.email : '', oferta: of ? of.code : '', afiliado: o.aff_code || '', cupom: o.coupon || '',
        utm_source: o.utm_source || '', utm_campaign: o.utm_campaign || '', utm_content: o.utm_content || '',
        bump: o.bump_title || '', pos_compra: !!o.parent_order_id,
        suporte_ate: o.support_until ? new Date(o.support_until).toISOString().slice(0, 10) : ''
      });
    }
    var crmQueued = false;
    function crmSend(evento, data) {
      if (!crmOn()) return;
      safe(function () {
        T('CrmOutbox').insert({ ts: now(), event: evento, payload: JSON.stringify(Object.assign({ plataforma: 'BRASA', evento: evento, marca: cfg().brand_name, em: now() }, data)), tries: 0, last_error: '', sent_at: 0 });
        // dentro da trava do servidor o envio espera o fim da ação (handle/webhook):
        // uma chamada lenta ao CRM não pode segurar outros pagamentos
        crmQueued = true;
        if (!(env.locked && env.locked())) crmFlushQueued();
      }, 'crm-out');
    }
    function crmFlushQueued() {
      if (!crmQueued) return;
      crmQueued = false;
      safe(function () { crmFlush(T('CrmOutbox').where(function (r) { return !r.sent_at && !r.tries; })); }, 'crm-out');
    }
    function crmFlush(rows) {
      var url = env.secret('CRM_WEBHOOK_URL'), sent = 0, failed = 0;
      if (!url || !env.crm) return { sent: 0, failed: 0 };
      rows = rows || T('CrmOutbox').where(function (r) { return !r.sent_at && (r.tries || 0) < 6; }).slice(0, 40);
      rows.forEach(function (r) {
        try {
          var res = env.crm(url, J(r.payload, {}));
          if (!res || res.code < 200 || res.code >= 300) throw new Error('HTTP ' + (res ? res.code : '?') + ' ' + String((res && res.text) || '').slice(0, 160));
          T('CrmOutbox').update(r.id, { sent_at: now(), tries: (r.tries || 0) + 1, last_error: '' }); sent++;
        } catch (e) {
          T('CrmOutbox').update(r.id, { tries: (r.tries || 0) + 1, last_error: String((e && e.message) || e).slice(0, 300) }); failed++;
        }
      });
      return { sent: sent, failed: failed };
    }
    function crmCleanup() {
      var limit = now() - 30 * DAY;
      T('CrmOutbox').where(function (r) { return (r.sent_at && r.sent_at < limit) || (!r.sent_at && r.tries >= 6 && r.ts < limit); }).forEach(function (r) { T('CrmOutbox').remove(r.id); });
    }
    function bridgeAuth(req) {
      var k = env.secret('CRM_BRIDGE_KEY'), got = String(req.key || '');
      var same = !!k && got.length === k.length;
      for (var i = 0; same && i < k.length; i++) if (k.charCodeAt(i) !== got.charCodeAt(i)) same = false;
      need(same, 'Chave da ponte com o CRM inválida. Confira a chave em Configurações > CRM, no BRASA.', 'FORBIDDEN');
    }
    A.bridgeCourses = function (req) {
      bridgeAuth(req);
      var I = idx(), conf = cfg();
      return {
        brand: conf.brand_name, site: siteUrl(), default_max_discount: conf.seller_default_max_discount,
        courses: I.courses.filter(function (c) { return c.status === 'published' && c.price > 0; }).sort(byOrder)
          .map(function (c) { return { slug: c.slug, title: c.title, price: c.price, anchor_price: c.anchor_price, category: c.category }; })
      };
    };
    // conhecimento para as vendedoras IA do CRM: tudo o que dá para falar de cada curso, sem inventar
    A.bridgeKnowledge = function (req) {
      bridgeAuth(req);
      var I = idx(), conf = cfg(), rate = Number(conf.installment_rate) || 0, ip = payProvider() === 'infinitepay';
      function parcela(price, n) { if (!(price > 0) || n < 2) return 0; return round2(rate ? price * rate / (1 - Math.pow(1 + rate, -n)) : price / n); }
      return {
        payment: ip ? 'Pix ou cartão, na página segura da InfinitePay. O valor de cada parcela aparece lá, antes de pagar.' : 'Pix ou cartão, pelo Mercado Pago.',
        brand: conf.brand_name, tagline: BRAND_ALL, site: siteUrl(),
        support_whatsapp: conf.support_whatsapp || '', support_email: conf.support_email || '',
        courses: I.courses.filter(function (c) { return c.status === 'published' || c.status === 'coming_soon'; }).sort(byOrder).map(function (c) {
          var st = statsOf(c, I), n = instMax(c), lp = J(c.lp, null) || {}, w = wordsOf(c), sub = c.billing === 'subscription', free = !sub && !(c.price > 0), tpl = lpTemplate(c, I);
          return {
            type: w.noun, slug: c.slug, title: c.title, subtitle: c.subtitle, category: c.category, level: c.level,
            status: c.status === 'published' ? 'à venda' : 'em breve (lista de espera)',
            price: c.price, anchor_price: c.anchor_price, installments: c.price > 0 && n > 1 ? (ip ? 'até ' + n + 'x no cartão' : n + 'x de ' + money(parcela(c.price, n))) : '',
            price_note: sub ? 'por assinatura, com ' + (Number(c.trial_days) || 14) + ' dias de teste grátis sem cartão: ' + plansOf(c).map(function (p) { return p.name + ' ' + money(p.monthly) + ' por mês ou ' + money(p.yearly) + ' por ano'; }).join('; ') : free ? 'grátis' : '',
            guarantee_days: c.price > 0 ? (c.guarantee_days || 7) : 0, access: sub ? 'enquanto a assinatura estiver em dia' : c.access_days ? c.access_days + ' dias' : 'vitalício',
            short_desc: c.short_desc, promise: c.promise, audience: lines(c.audience), pains: lines(c.pains), benefits: lines(c.benefits),
            bonuses: parseBonuses(c.bonuses).map(function (b) { return b.title + (b.value ? ' (vale ' + money(b.value) + ')' : ''); }),
            seasons: (I.seasonsOf[c.id] || []).map(function (s) { return s.title + ': ' + pl((I.lessonsOf[s.id] || []).length, 'aula', 'aulas'); }),
            totals: !st.lessons ? '' : (KIND_WORD[c.kind] ? '' : pl(st.seasons, 'temporada', 'temporadas') + ', ') + pl(st.lessons, 'aula', 'aulas') + (KIND_WORD[c.kind] ? ' de configuração e uso' : ', cerca de ' + Math.max(1, Math.round(st.minutes / 60)) + 'h'),
            faq: (lp.faq && lp.faq.length ? lp.faq : J(c.faq, []).length ? J(c.faq, []) : tpl.faq).slice(0, 8),
            testimonials: J(c.testimonials, []).filter(function (t) { return t && t.text; }).slice(0, 3).map(function (t) { return (t.name ? t.name + ': ' : '') + t.text; }),
            link_page: sub ? productUrl(c) : siteUrl() + 'lp.html?c=' + encodeURIComponent(c.slug), link_checkout: c.status === 'published' && c.price > 0 ? siteUrl() + 'checkout.html?c=' + encodeURIComponent(c.slug) : '',
            link_app: productUrl(c)
          };
        })
      };
    };
    /* ----- ponte para a equipe IA do CRM (suporte e consultores) ----- */
    function bridgeUser(req) {
      var email = normEmail(req.email), u = email ? findUserByEmail(email) : null;
      if (!u && digits(req.phone).length >= 10) { var tail = digits(req.phone).slice(-8); u = T('Users').find(function (x) { return digits(x.phone).slice(-8) === tail; }); }
      return u;
    }
    // situação do cliente: conta, cursos, progresso e pedidos (o CRM só pede para quem está verificado)
    A.bridgeCustomer = function (req) {
      bridgeAuth(req);
      var u = bridgeUser(req), I = idx();
      var email = u ? u.email : normEmail(req.email);
      var orders = T('Orders').where(function (o) { return (u && o.user_id === u.id) || (email && o.email === email); }).sort(function (a, b) { return b.created_at - a.created_at; }).slice(0, 15);
      if (!u && !orders.length) return { found: false };
      var enr = u ? T('Enrollments').where(function (e) { return e.user_id === u.id; }) : [];
      var prog = u ? T('Progress').where(function (p) { return p.user_id === u.id && p.status === 'done'; }) : [];
      var dt = function (ts) { return ts ? new Date(ts).toISOString().slice(0, 10) : ''; };
      return {
        found: true, name: u ? u.name : orders[0].name, email: email, status: u ? (u.status === 'blocked' ? 'bloqueada' : 'ativa') : 'sem conta (só pedido)',
        has_password: !!(u && u.pass_hash), created: u ? dt(u.created_at) : '', last_seen: u ? dt(u.last_seen) : '', affiliate: !!(u && hasRole(u, 'affiliate')),
        courses: enr.map(function (e) {
          var c = I.byId[e.course_id], total = c ? (I.seq[c.id] || []).length : 0;
          var feitas = prog.filter(function (p) { return p.course_id === e.course_id; }).length;
          return { course: c ? c.title : e.course_id, slug: c ? c.slug : '', since: dt(e.created_at), access_until: e.expires_at ? dt(e.expires_at) : 'vitalício', status: e.status || 'active', progress: total ? Math.round(feitas / total * 100) + '% (' + feitas + ' de ' + total + ' aulas)' : '' };
        }),
        orders: orders.map(function (o) {
          var c = I.byId[o.course_id], gd = c ? (c.guarantee_days || 7) : 7, dias = o.paid_at ? Math.floor((now() - o.paid_at) / DAY) : null;
          return { id: o.id, course: o.course_title || (c && c.title) || '', amount: o.amount, status: o.status, method: o.method, date: dt(o.created_at), paid: dt(o.paid_at),
            in_guarantee: o.status === 'approved' && dias !== null && dias <= gd, days_since_payment: dias, guarantee_days: gd,
            product_type: c && KIND_WORD[c.kind] || 'curso', provider: o.amount > 0 ? payName(o.provider || 'mercadopago') : '', support_until: o.support_until ? dt(o.support_until) : '', support_active: !!(o.status === 'approved' && o.support_until && o.support_until > now()) };
        })
      };
    };
    // reenvia o acesso (primeiro acesso ou código de nova senha) para o e-mail da conta: só o dono recebe
    A.bridgeResend = function (req) {
      bridgeAuth(req);
      var email = normEmail(req.email);
      need(validEmail(email), 'E-mail inválido.');
      rateLimit('br-rs:' + email, 3, 3600);
      var u = findUserByEmail(email);
      if (u && u.status !== 'blocked') {
        if (!u.pass_hash) sendAccess(u);
        else {
          var code = rand(6, '0123456789');
          T('Users').update(u.id, { reset_code: env.sha256(code + u.salt), reset_exp: now() + 30 * 60000 });
          sendTpl('code', u.email, { nome: u.name, primeiro_nome: firstName(u.name), codigo: code, codigo_html: codeHtml(code) }, '', u.id);
        }
      }
      return { sent: true }; // mesma resposta com ou sem conta: não revela quem tem cadastro
    };
    // reembolso aprovado por uma pessoa na Caixa de Aprovação do CRM
    A.bridgeRefund = function (req) {
      bridgeAuth(req);
      var o = T('Orders').get(trim(req.order_id)); need(o, 'Pedido não encontrado.', 'NOT_FOUND');
      need(normEmail(req.email) && o.email === normEmail(req.email), 'O pedido não é deste cliente.', 'FORBIDDEN');
      need(o.status === 'approved', 'Só é possível reembolsar pedidos aprovados (este está: ' + o.status + ').');
      refundMoney(o, req.manual === true);
      reverseOrder(o, 'refunded', { status_detail: 'reembolso aprovado no CRM' });
      return { ok: true, order_id: o.id, amount: o.amount, course: o.course_title };
    };
    // a equipe IA responde no chat da área do aluno
    A.bridgeChatReply = function (req) {
      bridgeAuth(req);
      var u = findUserByEmail(req.email); need(u, 'Conta não encontrada.', 'NOT_FOUND');
      var text = trim(req.text).slice(0, 4000); need(text, 'Mensagem vazia.');
      var m = T('Messages').insert({ thread: u.id, from: 'admin', text: text, read_admin: true, read_user: false });
      var avisar = env.cache && !env.cache.get('br-cr:' + u.id);
      if (avisar) env.cache.put('br-cr:' + u.id, '1', 1800);
      if (now() - (u.last_seen || 0) > 30 * 60000 && avisar) sendTpl('support_reply', u.email, { nome: u.name, primeiro_nome: firstName(u.name), mensagem: text }, siteUrl() + (hasRole(u, 'affiliate') ? 'afiliado.html#/suporte' : 'index.html#/suporte'), u.id);
      return { id: m.id };
    };
    // busca no conteúdo das aulas (título, descrição e texto da aula) para os consultores
    A.bridgeSearch = function (req) {
      bridgeAuth(req);
      var I = idx(), q = String(req.q || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');
      var termos = q.split(/[^a-z0-9]+/).filter(function (t) { return t.length > 2; });
      need(termos.length, 'Escreva o que procurar.');
      var so = trim(req.course) ? (I.bySlug[trim(req.course)] || I.courses.filter(function (c) { return c.title.toLowerCase() === trim(req.course).toLowerCase(); })[0]) : null;
      var norm = function (s) { return String(s || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, ''); };
      var achados = [];
      I.courses.forEach(function (c) {
        if (so && c.id !== so.id) return;
        if (c.status !== 'published' && c.status !== 'coming_soon') return;
        (I.seq[c.id] || []).forEach(function (l) {
          var txt = norm(l.title) + ' ' + norm(l.description) + ' ' + norm(l.content), pts = 0;
          termos.forEach(function (t) { var n = txt.split(t).length - 1; if (n) pts += 1 + Math.min(n, 5) * 0.2 + (norm(l.title).indexOf(t) > -1 ? 1 : 0); });
          if (pts) achados.push({ pts: pts, c: c, l: l });
        });
      });
      achados.sort(function (a, b) { return b.pts - a.pts; });
      return { results: achados.slice(0, 5).map(function (x) {
        var corpo = String(x.l.content || x.l.description || ''), i = norm(corpo).indexOf(termos[0]);
        var trecho = corpo.length > 1500 ? corpo.slice(Math.max(0, i - 400), Math.max(0, i - 400) + 1500) : corpo;
        return { course: x.c.title, lesson: x.l.label + ' ' + x.l.title, text: trecho, link: areaUrl('cursos') + '#/aula/' + encodeURIComponent(x.l.id) };
      }) };
    };
    /** Só aceita vídeo do YouTube (as aulas sobem como não listadas). */
    function ytVideo(u) {
      var m = String(u || '').trim().match(/^https:\/\/(?:www\.|m\.)?(?:youtube\.com\/(?:watch\?(?:.*&)?v=|shorts\/|live\/)|youtu\.be\/)([\w-]{6,20})/);
      return m ? { url: 'https://www.youtube.com/watch?v=' + m[1], thumb: 'https://img.youtube.com/vi/' + m[1] + '/hqdefault.jpg' } : null;
    }
    // aulas que o Claude Code subiu no YouTube: entram no curso certo (cria o rascunho se ele ainda não existe)
    A.bridgeLessonsImport = function (req) {
      bridgeAuth(req);
      var lessons = (Array.isArray(req.lessons) ? req.lessons : []).filter(function (l) { return l && trim(l.title) && ytVideo(l.video_url); }).slice(0, 60);
      need(lessons.length, 'Nenhuma aula com vídeo do YouTube.');
      var norm = function (s) { return trim(s).toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/\s+/g, ' '); };
      var c = req.course_id ? T('Courses').get(req.course_id) : null, created = false;
      if (!c && trim(req.course_title)) c = T('Courses').find(function (x) { return norm(x.title) === norm(req.course_title); });
      if (!c) {
        need(trim(req.course_title).length >= 3, 'Diga o nome do curso.');
        var r0 = A.bridgeCourseDraft({ key: req.key, course: { title: req.course_title } });
        c = T('Courses').get(r0.id); created = true;
      }
      var seas = T('Seasons').where(function (s) { return s.course_id === c.id; }).sort(function (a, b) { return a.order - b.order; });
      var sea = seas.find(function (s) { return norm(s.title) === norm(req.season_title || 'Aulas'); }) || seas[0];
      if (!sea) sea = T('Seasons').insert({ course_id: c.id, order: 1, title: trim(req.season_title || 'Aulas').slice(0, 120), description: '', release_mode: 'now', release_days: 0, release_at: 0 });
      var todas = T('Lessons').where(function (l) { return l.course_id === c.id; });
      var ordem = todas.filter(function (l) { return l.season_id === sea.id; }).reduce(function (m, l) { return Math.max(m, l.order); }, 0);
      var upd = 0, novas = 0;
      lessons.forEach(function (ld) {
        var yv = ytVideo(ld.video_url), ja = todas.find(function (l) { return norm(l.title) === norm(ld.title); });
        if (ja) { T('Lessons').update(ja.id, { video_url: yv.url, thumb: ja.thumb && !/img\.youtube\.com/.test(ja.thumb) ? ja.thumb : yv.thumb, duration_min: ld.duration_min ? clamp(ld.duration_min, 0, 1000) : ja.duration_min }); upd++; return; }
        ordem++;
        todas.push(T('Lessons').insert({ course_id: c.id, season_id: sea.id, order: ordem, title: trim(ld.title).slice(0, 160), description: String(ld.description || '').slice(0, 4000), video_url: yv.url, duration_min: clamp(ld.duration_min || 0, 0, 1000), thumb: yv.thumb, materials: '[]', free_preview: false, xp: 50 }));
        novas++;
      });
      memo = {};
      return { id: c.id, title: c.title, status: c.status, created: created, updated: upd, added: novas, admin_link: siteUrl() + 'admin.html#/curso/' + encodeURIComponent(c.id) };
    };
    /* ---------- acesso aos sistemas (apps como o Firmo) ----------
       O app manda o token do login Google do cliente. O BRASA pergunta ao próprio Google de quem é
       o token (e para qual app foi emitido) e só então responde se AQUELE e-mail comprou o sistema.
       Sem token válido não há resposta: ninguém consegue consultar o e-mail de outra pessoa.
       Devolve apenas: tem acesso (sim/não), até quando vai o suporte e o link de compra. */
    var SYSTEM_CLIENT_IDS = ['761056263266-s6e4ec7sgauerp0t42f2l76d3hvf9tkp.apps.googleusercontent.com'];
    A.systemAccess = function (req) {
      var slug = String(req.product || '').trim();
      need(slug && String(req.google_token || '').length > 20, 'Faça login com o Google para continuar.', 'AUTH');
      var I = idx(), c = I.bySlug[slug];
      need(c && c.kind === 'system', 'Sistema não encontrado.', 'NOT_FOUND');
      var info = env.googleEmail ? env.googleEmail(String(req.google_token)) : null;
      var ids = SYSTEM_CLIENT_IDS.concat(splitList(cfg().system_client_ids || ''));
      need(info && info.email && info.email_verified && ids.indexOf(info.aud) >= 0, 'Login do Google inválido ou vencido. Entre de novo.', 'AUTH');
      var email = normEmail(info.email), u = findUserByEmail(email);
      var buy = siteUrl() + 'checkout.html?c=' + encodeURIComponent(c.slug);
      var orders = T('Orders').where(function (o) { return o.status === 'approved' && o.course_id === c.id && normEmail(o.email) === email; });
      var acesso = !!(u && u.status !== 'blocked' && (owns(u.id, c.id) || hasRole(u, 'admin'))) || orders.length > 0;
      var sup = 0; orders.forEach(function (o) { if ((o.support_until || 0) > sup) sup = o.support_until; });
      return {
        access: acesso, email: email, product: c.slug, title: c.title,
        support_until: sup ? new Date(sup).toISOString().slice(0, 10) : '', support_active: sup > now(),
        buy_url: buy, page_url: siteUrl() + 'lp.html?c=' + encodeURIComponent(c.slug)
      };
    };
    /* ---------- assinaturas (sistemas por mensalidade) ----------
       O produto (kind system, billing subscription) guarda os planos em "plans" (JSON):
       [{ id, name, desc, monthly, yearly }]. Cada cliente tem uma linha em Subscriptions.
       Teste grátis sem cartão -> pagamento de um período por vez. Na InfinitePay, um link com Pix e
       cartão (eles não têm cobrança recorrente); no Mercado Pago, Pix avulso ou cartão recorrente.
       Atraso: SUB_GRACE dias de tolerância e depois o acesso fica suspenso; nada é apagado. */
    var SUB_GRACE = 5, SUB_FOUNDERS = 50;
    function subProduct(I, slug, id) {
      var c = I.bySlug[trim(slug)] || I.byId[trim(id)];
      return c && c.billing === 'subscription' ? c : null;
    }
    function plansOf(c) {
      return J(c.plans, []).filter(function (p) { return p && p.id && Number(p.monthly) > 0; }).map(function (p) {
        var m = round2(p.monthly), y = round2(p.yearly || m * 10);
        return { id: trim(p.id), name: trim(p.name) || trim(p.id), desc: trim(p.desc), monthly: m, yearly: y, yearly_month: round2(y / 12) };
      });
    }
    function planOf(c, id) { return plansOf(c).filter(function (p) { return p.id === id; })[0] || null; }
    function cycleDays(cy) { return cy === 'yearly' ? 365 : 30; }
    function subState(s) {
      var t = now();
      if (!s) return { status: 'none', access: false };
      if (s.status === 'trial') return t < s.trial_ends ? { status: 'trial', access: true, until: s.trial_ends } : { status: 'trial_over', access: false, until: s.trial_ends };
      if (s.status === 'canceled') return t < (s.period_end || 0) ? { status: 'canceled', access: true, until: s.period_end } : { status: 'ended', access: false, until: s.period_end };
      if (t < (s.period_end || 0)) return { status: 'active', access: true, until: s.period_end };
      if (t < (s.period_end || 0) + SUB_GRACE * DAY) return { status: 'past_due', access: true, until: s.period_end + SUB_GRACE * DAY };
      return { status: 'suspended', access: false, until: s.period_end };
    }
    function subOf(userId, courseId) {
      var l = T('Subscriptions').where(function (s) { return s.user_id === userId && s.course_id === courseId; });
      l.sort(function (a, b) { return b.created_at - a.created_at; });
      return l[0] || null;
    }
    function courtesyOut(en, c) {
      return { id: en.id, product: c.slug, title: c.title, plan: 'cortesia', plan_name: 'Cortesia', cycle: '', price: 0,
        status: 'courtesy', access: true, until: en.expires_at || 0, trial_ends: 0, period_end: en.expires_at || 0,
        method: '', card_auto: false, founder: false, created_at: en.created_at };
    }
    function subOut(s, c) {
      var st = subState(s), p = c ? planOf(c, s.plan) : null;
      return {
        id: s.id, product: c ? c.slug : '', title: c ? c.title : '', plan: s.plan, plan_name: p ? p.name : s.plan, cycle: s.cycle, price: s.price,
        status: st.status, access: st.access, until: st.until || 0, trial_ends: s.trial_ends || 0, period_end: s.period_end || 0,
        method: s.method || '', card_auto: !!s.mp_preapproval_id && s.status !== 'canceled', founder: !!s.founder, created_at: s.created_at
      };
    }
    function subPayLink(c) { return areaUrl('apps') + '#/assinatura/' + encodeURIComponent(c.slug); }
    function subMailVars(s, c, u) {
      var p = planOf(c, s.plan);
      return { nome: u.name, primeiro_nome: firstName(u.name), produto: c.title, plano: p ? p.name : s.plan, valor: money(s.price),
        data_limite: fmtDate(subState(s).until || s.period_end || s.trial_ends) };
    }
    function subNotify(s, key, tag, c, url) {
      if (splitList(s.notified).indexOf(tag) > -1) return false;
      var u = T('Users').get(s.user_id); if (!u) return false;
      safe(function () { withArea('apps', function () { sendTpl(key, u.email, subMailVars(s, c, u), url ? url(u, c) : subPayLink(c), u.id); }); }, 'mail-sub');
      T('Subscriptions').update(s.id, { notified: splitList(s.notified).concat([tag]).slice(-12).join(',') });
      return true;
    }
    // assinatura da pessoa; sem assinatura valendo, a cortesia do ADM aparece no lugar
    function mySub(u, c) {
      var s = subOf(u.id, c.id);
      if (s && subState(s).access) return subOut(s, c);
      var en = owns(u.id, c.id);
      if (en && en.source === 'manual') return courtesyOut(en, c);
      return s ? subOut(s, c) : null;
    }
    function foundersLeft(c) { return Math.max(0, SUB_FOUNDERS - T('Subscriptions').where(function (s) { return s.course_id === c.id; }).length); }
    A.subPlans = function (req) {
      var I = idx(), c = subProduct(I, req.slug, req.id);
      need(c && VISIBLE[c.status], 'Produto não encontrado.', 'NOT_FOUND');
      var u = userFromToken(req.token);
      return { product: c.slug, title: c.title, trial_days: Number(c.trial_days) || 14, plans: plansOf(c), status: c.status, mine: u ? mySub(u, c) : null, founders_total: SUB_FOUNDERS, founders_left: foundersLeft(c) };
    };
    A.subMine = function (req) {
      var u = auth(req), I = idx();
      return { subs: T('Subscriptions').where(function (s) { return s.user_id === u.id; }).map(function (s) { return subOut(s, I.byId[s.course_id]); }) };
    };
    A.subStart = function (req) { return startTrial(auth(req), req); };
    function startTrial(u, req) {
      var I = idx(), c = subProduct(I, req.slug, req.id);
      need(c && c.status === 'published', 'Este sistema ainda não está disponível.', 'NOT_FOUND');
      var p = planOf(c, trim(req.plan)) || plansOf(c)[0];
      need(p, 'Este sistema ainda não tem planos.', 'NOT_READY');
      var old = subOf(u.id, c.id);
      if (old) return { sub: subOut(old, c), existed: true };
      var days = Number(c.trial_days) || 14, founders = foundersLeft(c) > 0;
      var s = T('Subscriptions').insert({ user_id: u.id, email: u.email, name: u.name, course_id: c.id, plan: p.id, cycle: 'monthly', price: p.monthly,
        status: 'trial', trial_ends: now() + days * DAY, period_end: 0, method: '', founder: founders, notified: '' });
      safe(function () { markArea(T('Users').get(u.id), 'apps'); }, 'area');
      // o botão do e-mail abre o sistema de verdade (nunca a demonstração), já com a conta
      safe(function () { withArea('apps', function () { sendTpl('sub_trial', u.email, Object.assign(subMailVars(s, c, u), { dias: String(days), validade_link: linkLife(u) }), appLink(u, c), u.id); }); }, 'mail-sub');
      return { sub: subOut(s, c), existed: false };
    }
    // escolhe plano e ciclo e gera o pagamento: link da InfinitePay, Pix (um período) ou cartão recorrente
    A.subPay = function (req) {
      var u = auth(req), I = idx(), c = subProduct(I, req.slug, req.id);
      need(c && c.status === 'published', 'Este sistema ainda não está disponível.', 'NOT_FOUND');
      var p = planOf(c, trim(req.plan));
      need(p, 'Escolha um plano.');
      var cycle = req.cycle === 'yearly' ? 'yearly' : 'monthly', method = req.method === 'card' ? 'card' : 'pix', ip = payProvider() === 'infinitepay';
      if (!payReady()) { env.log('error', 'assinatura', 'Pagamento parado: falta a chave da ' + payName() + ' em Configurações.', { product: c.slug }); throw err('Os pagamentos estão em pausa por alguns instantes. Tente de novo mais tarde ou fale com o suporte.', 'PAYMENT'); }
      var s = subOf(u.id, c.id);
      var keep = s && s.founder && s.plan === p.id && s.cycle === cycle && s.price > 0;
      var price = keep ? s.price : (cycle === 'yearly' ? p.yearly : p.monthly);
      var patch = { plan: p.id, cycle: cycle, price: price };
      if (!s) s = T('Subscriptions').insert(Object.assign({ user_id: u.id, email: u.email, name: u.name, course_id: c.id, status: 'trial', trial_ends: now(), period_end: 0, founder: foundersLeft(c) > 0, notified: '' }, patch));
      else if (!ip) s = T('Subscriptions').update(s.id, patch); // no link, o plano só muda quando o pagamento cai
      var desc = c.title + ' · plano ' + p.name + (cycle === 'yearly' ? ' (anual)' : ' (mensal)');
      try {
        if (ip) {
          // link aberto do mesmo plano serve de novo, em vez de criar outro pedido
          var lo = T('Orders').find(function (x) { return x.sub_id === s.id && x.status === 'pending' && x.provider === 'infinitepay' && x.sub_plan === p.id && x.sub_cycle === cycle && x.amount === price && x.pay_url && x.pay_expires > now() + 30 * 60000; });
          var url = lo ? lo.pay_url : '';
          if (!lo) {
            lo = T('Orders').insert({ status: 'pending', data_br: fmtDateTime(now()), course_id: c.id, course_title: c.title, user_id: u.id, name: u.name, email: u.email, phone: u.phone,
              price: price, discount: 0, amount: price, method: 'link', provider: 'infinitepay', installments: 1, src: 'sub', sub_id: s.id, sub_plan: p.id, sub_cycle: cycle });
            try { url = payLink(lo, desc); } catch (e2) { T('Orders').update(lo.id, { status: 'failed', status_detail: String(e2.message || e2).slice(0, 180) }); throw e2; }
          }
          return { method: 'link', order_id: lo.id, amount: price, url: url, sub: subOut(s, c) };
        }
        if (method === 'card') {
          if (s.mp_preapproval_id) safe(function () { env.pay.preapprovalCancel(s.mp_preapproval_id); }, 'sub-card');
          var pa = env.pay.preapproval({ sub_id: s.id, reason: desc, amount: price, months: cycle === 'yearly' ? 12 : 1, email: u.email,
            back_url: subPayLink(c), notification_url: webhookUrl(), start: Math.max(now(), s.status === 'trial' ? s.trial_ends : (s.period_end || 0)) });
          T('Subscriptions').update(s.id, { mp_preapproval_id: String(pa.id), method: 'card' });
          return { method: 'card', url: pa.init_point, sub: subOut(T('Subscriptions').get(s.id), c) };
        }
        var conf = cfg(), expAt = now() + Math.max(30, conf.pix_expiration_min) * 60000;
        var o = T('Orders').insert({ status: 'pending', data_br: fmtDateTime(now()), course_id: c.id, course_title: c.title, user_id: u.id, name: u.name, email: u.email, phone: u.phone,
          price: price, discount: 0, amount: price, method: 'pix', provider: 'mercadopago', installments: 1, src: 'sub', sub_id: s.id, sub_plan: p.id, sub_cycle: cycle });
        var px = env.pay.pix({ amount: price, description: desc, email: u.email, name: u.name, doc: '', order_id: o.id, notification_url: webhookUrl(), expires_at: expAt });
        T('Orders').update(o.id, { mp_payment_id: String(px.id), status_detail: px.status_detail || 'pending_waiting_transfer' });
        return { method: 'pix', order_id: o.id, amount: price, pix: { qr_code: px.qr_code, qr_base64: px.qr_base64, ticket_url: px.ticket_url, expires_at: expAt }, sub: subOut(s, c) };
      } catch (e) {
        env.log('error', 'assinatura', String(e.message || e), { sub: s.id });
        throw err('Não conseguimos gerar o pagamento agora. Tente de novo em instantes.', 'PAYMENT');
      }
    };
    A.subCancel = function (req) {
      var u = auth(req), s = T('Subscriptions').get(trim(req.sub_id));
      need(s && s.user_id === u.id, 'Assinatura não encontrada.', 'NOT_FOUND');
      if (s.mp_preapproval_id) safe(function () { env.pay.preapprovalCancel(s.mp_preapproval_id); }, 'sub-card');
      var end = s.status === 'trial' ? s.trial_ends : (s.period_end || now());
      s = T('Subscriptions').update(s.id, { status: 'canceled', canceled_at: now(), period_end: end });
      var c = idx().byId[s.course_id];
      if (c) subNotify(s, 'sub_canceled', 'cancel:' + s.canceled_at, c);
      return { sub: subOut(s, c) };
    };
    // pagamento confirmado de um período: estende a assinatura (sem trava; quem chama já está no lock)
    function subPaid(s, amount) {
      var base = Math.max(now(), s.status === 'trial' ? Math.max(now(), s.trial_ends || 0) : (s.period_end || 0));
      return T('Subscriptions').update(s.id, { status: 'active', period_end: base + cycleDays(s.cycle) * DAY, last_paid_at: now(), canceled_at: 0 });
    }
    function approveSubOrder(cur, p) {
      var fee = 0; (p.fee_details || []).forEach(function (f) { fee += Number(f.amount) || 0; });
      var upd = T('Orders').update(cur.id, { status: 'approved', paid_at: now(), mp_payment_id: p.id ? String(p.id) : cur.mp_payment_id, status_detail: p.status_detail || 'accredited',
        method: methodOf(p, cur.method), installments: p.installments || 1, fee: round2(fee), net: round2(cur.amount - fee) });
      var s = T('Subscriptions').get(cur.sub_id), c = idx().byId[cur.course_id];
      if (!s || !c) return upd;
      // vale o plano e o período que foram pagos, não o último que a pessoa clicou
      if (cur.sub_cycle) s = T('Subscriptions').update(s.id, { plan: cur.sub_plan || s.plan, cycle: cur.sub_cycle, price: cur.amount });
      if (cur.provider === 'infinitepay' && s.mp_preapproval_id) { safe(function () { env.pay.preapprovalCancel(s.mp_preapproval_id); }, 'sub-card'); s = T('Subscriptions').update(s.id, { mp_preapproval_id: '' }); }
      s = subPaid(s, cur.amount);
      if (s.method !== methodOf(p, cur.method) && !s.mp_preapproval_id) s = T('Subscriptions').update(s.id, { method: methodOf(p, cur.method) });
      subNotify(s, 'sub_paid', 'paid:' + s.period_end, c, appLink);
      if (cfg().notify_sales) safe(function () {
        send(adminEmail(), 'Assinatura paga · ' + c.title + ' · ' + money(cur.amount), mailLayout('Assinatura paga', '<p><strong style="color:#f0e6d2">' + esc(c.title) + '</strong> · plano ' + esc(s.plan) + ' · ' + money(cur.amount) + '</p><p>' + esc(s.name) + ' · ' + esc(s.email) + '</p>', { url: siteUrl() + 'admin.html#/vendas', label: 'Abrir vendas' }), { key: 'admin_sale' });
      }, 'mail-admin');
      return T('Orders').get(cur.id);
    }
    // cobrança do cartão recorrente: o Mercado Pago cria o pagamento com a referência da assinatura
    function subCardPayment(p, sub) {
      var s = sub || T('Subscriptions').get(String(p.external_reference));
      if (!s) return { ok: true, ignored: true };
      var o = T('Orders').find(function (x) { return x.mp_payment_id === String(p.id); });
      if (o && o.status === 'approved') return { ok: true, status: 'approved' };
      var c = idx().byId[s.course_id];
      if (!o) o = T('Orders').insert({ status: 'pending', data_br: fmtDateTime(now()), course_id: s.course_id, course_title: c ? c.title : '', user_id: s.user_id, name: s.name, email: s.email,
        price: round2(p.transaction_amount), discount: 0, amount: round2(p.transaction_amount), method: 'card', provider: 'mercadopago', installments: 1, src: 'sub', sub_id: s.id, mp_payment_id: String(p.id) });
      var st = mapStatus(p.status);
      if (st === 'approved') return { ok: true, status: (env.lock(function () { memo = {}; return approveSubOrder(T('Orders').get(o.id), p); }) || {}).status };
      T('Orders').update(o.id, { status: st, status_detail: p.status_detail || st });
      return { ok: true, status: st };
    }
    // aviso de mudança na assinatura do cartão (autorizada, pausada, cancelada no Mercado Pago)
    function preapprovalHook(id) {
      var pa = env.pay.preapprovalGet(id);
      var s = pa && pa.external_reference ? T('Subscriptions').get(String(pa.external_reference)) : null;
      if (!s) return { ok: true, ignored: true };
      if (pa.status === 'cancelled' && s.status !== 'canceled' && String(s.mp_preapproval_id) === String(id)) T('Subscriptions').update(s.id, { status: 'canceled', canceled_at: now(), mp_preapproval_id: '' });
      if (pa.status === 'authorized') T('Subscriptions').update(s.id, { method: 'card', mp_preapproval_id: String(id) });
      return { ok: true, status: pa.status };
    }
    // rotina: avisos de fim de teste, vencimento e suspensão
    function subUpkeep() {
      var I = idx(), t = now(), r = { checked: 0, mails: 0 };
      T('Subscriptions').all().forEach(function (s) {
        var c = I.byId[s.course_id]; if (!c) return;
        r.checked++;
        var st = subState(s).status, sent = false;
        if (st === 'trial' && s.trial_ends - t < 3 * DAY) sent = subNotify(s, 'sub_trial_end', 'trial3', c);
        else if (st === 'trial_over') sent = subNotify(s, 'sub_trial_end', 'trialx', c);
        else if (st === 'active' && !s.mp_preapproval_id && s.period_end - t < 3 * DAY) sent = subNotify(s, 'sub_due', 'due:' + s.period_end, c);
        else if (st === 'past_due' && !s.mp_preapproval_id) sent = subNotify(s, 'sub_due', 'late:' + s.period_end, c);
        else if (st === 'suspended') sent = subNotify(s, 'sub_suspended', 'susp:' + s.period_end, c);
        if (sent) r.mails++;
        // cartão recorrente: confere as cobranças perto do vencimento (caso o aviso do Mercado Pago não chegue)
        if (s.mp_preapproval_id && s.status !== 'canceled' && env.pay.preapprovalPayments && (s.period_end || s.trial_ends || 0) - t < DAY) safe(function () {
          env.pay.preapprovalPayments(s.mp_preapproval_id).forEach(function (pid) { var p = env.pay.get(pid); if (p) subCardPayment(p, s); });
        }, 'sub-card');
      });
      return r;
    }

    /* ---------- conta única: passe para jogos e sistemas em outros endereços ----------
       O produto pede o passe com a sessão do BRASA (accountPass) e o seu servidor confere
       com accountCheck. O passe só vale para aquele produto e cai se a senha mudar. */
    var ACCOUNT_PASS_DAYS = 30;
    function makeAccountPass(u, slug) {
      var b = env.b64enc(JSON.stringify({ u: u.id, p: slug || '', k: tokenKey(u), e: now() + ACCOUNT_PASS_DAYS * DAY }));
      return b + '.' + env.hmac('acct:' + b, pepper()).slice(0, 40);
    }
    function readAccountPass(t) {
      var p = String(t || '').split('.');
      if (p.length !== 2 || p[0].length > 400 || env.hmac('acct:' + p[0], pepper()).slice(0, 40) !== p[1]) return null;
      var o = J(env.b64dec(p[0]), null);
      return o && o.u && o.e > now() ? o : null;
    }
    function productAccess(u, c) {
      if (!c) return { access: true };
      if (hasRole(u, 'admin')) return { access: true, admin: true };
      if (c.billing === 'subscription') {
        var s = subOf(u.id, c.id), st = subState(s);
        // Cortesia: acesso liberado pelo admin ("Liberar acesso") vale como assinatura sem cobrança.
        // Dias vazios ou zero = para sempre. Só entra quando não há assinatura dando acesso.
        if (!st.access) { var en = owns(u.id, c.id); if (en && en.source === 'manual') return { access: true, courtesy: true, sub: courtesyOut(en, c) }; }
        return { access: st.access, sub: s ? subOut(s, c) : null };
      }
      return { access: !!owns(u.id, c.id) };
    }
    A.accountPass = function (req) {
      var u = auth(req), slug = trim(req.product);
      if (slug) need(idx().bySlug[slug], 'Produto não encontrado.', 'NOT_FOUND');
      return { pass: makeAccountPass(u, slug), expires_at: now() + ACCOUNT_PASS_DAYS * DAY, user: { name: u.name, first_name: firstName(u.name), email: u.email } };
    };
    A.accountCheck = function (req) {
      var p = readAccountPass(req.pass), slug = trim(req.product) || (p && p.p) || '';
      var u = p ? T('Users').get(p.u) : null;
      if (!u || u.status === 'blocked' || tokenKey(u) !== p.k || (p.p && slug !== p.p)) return { valid: false, access: false };
      var c = slug ? idx().bySlug[slug] : null;
      var a = productAccess(u, c);
      return Object.assign({ valid: true, user: { id: u.id, name: u.name, first_name: firstName(u.name), email: u.email, phone: u.phone }, product: slug, expires_at: p.e }, a);
    };

    /* ---------- entrar no sistema por link ----------
       O link leva um código de uso único no # do endereço (não vai para servidor, histórico de rede nem
       Referer). Aqui só fica o hash. O código vale só para um sistema e para a senha atual da conta, e é
       trocado pelo passe do sistema, nunca pela sessão inteira do BRASA.
       Quem ainda não tem senha cria a senha antes de entrar. Link usado ou vencido: accountRelink manda
       outro para o e-mail da conta, sem mostrar o endereço. */
    var LINK_MIN = 60, LINK_NEW_MIN = 24 * 60, LINK_PASS_MIN = 30, LINK_JUMP_MIN = 2, LINK_KEEP_DAYS = 30;
    function codeHash(code) { return env.sha256('entrar:' + code + ':' + pepper()); }
    function linkLife(u) { return u.pass_hash ? '1 hora' : '24 horas'; }
    // kind: 'entrar' (link de e-mail), 'senha' (esqueci a senha), 'loja' (botão Abrir, com a pessoa já na conta)
    function issueCode(u, c, kind) {
      var code = rand(40), min = kind === 'loja' ? LINK_JUMP_MIN : kind === 'senha' ? LINK_PASS_MIN : u.pass_hash ? LINK_MIN : LINK_NEW_MIN;
      // a passagem da loja dura 2 minutos: fica só na memória do servidor, sem ocupar a planilha
      if (kind === 'loja' && env.cache) { env.cache.put('ent:' + codeHash(code), JSON.stringify({ user_id: u.id, product: c.slug, kind: kind, user_key: tokenKey(u), expires_at: now() + min * 60000 }), min * 60); return code; }
      T('AccessCodes').insert({ hash: codeHash(code), user_id: u.id, product: c.slug, kind: kind || 'entrar', user_key: tokenKey(u), expires_at: now() + min * 60000, used_at: 0 });
      return code;
    }
    // endereço que abre o sistema já na conta; sem sistema no ar, a biblioteca da loja de apps
    function appLink(u, c, kind) {
      if (!c.game_url) return areaUrl('apps') + '#/biblioteca/' + encodeURIComponent(c.slug);
      return c.game_url.split('#')[0] + '#entrar=' + issueCode(u, c, kind);
    }
    function codeRow(code) {
      code = trim(code);
      if (!/^[a-z0-9]{40}$/.test(code)) return null;
      var h = codeHash(code), quick = env.cache ? J(env.cache.get('ent:' + h), null) : null;
      if (quick && quick.user_id) return Object.assign({ id: '', quick: 'ent:' + h, used_at: 0 }, quick);
      return T('AccessCodes').find(function (x) { return x.hash === h; });
    }
    A.accountEnter = function (req) {
      var slug = trim(req.product), pw = String(req.password || '');
      return env.lock(function () {
        memo = {}; // relê as linhas dentro da trava: dois toques no mesmo link não entram duas vezes
        var row = codeRow(req.code), u = row ? T('Users').get(row.user_id) : null;
        need(row && u && u.status !== 'blocked' && row.product === slug, 'Este link não é válido. Entre com o seu e-mail e a sua senha.', 'LINK_BAD');
        if (row.used_at || row.expires_at < now() || row.user_key !== tokenKey(u)) {
          var e = err(row.used_at ? 'Este link já foi usado.' : 'Este link venceu.', 'LINK_OLD');
          e.data = { email_masked: maskEmail(u.email), can_relink: row.kind !== 'loja' };
          throw e;
        }
        var must = !u.pass_hash || row.kind === 'senha';
        if (must && !pw) return { need_password: true, first: !u.pass_hash, first_name: firstName(u.name), email_masked: maskEmail(u.email) };
        if (must) {
          need(pw.length >= 6, 'A senha precisa ter pelo menos 6 caracteres.');
          var salt = rand(16);
          u = T('Users').update(u.id, { salt: salt, pass_hash: hashPw(pw, salt), first_token: '', reset_code: '', reset_exp: 0 });
        }
        if (row.quick) env.cache.del(row.quick); else T('AccessCodes').update(row.id, { used_at: now() });
        u = T('Users').update(u.id, { last_seen: now() });
        safe(function () { markArea(u, 'apps'); }, 'area');
        var c = idx().bySlug[slug], pass = makeAccountPass(u, slug);
        return Object.assign({ pass: pass }, A.accountCheck({ pass: pass, product: c ? c.slug : slug }));
      });
    };
    A.accountRelink = function (req) {
      var row = codeRow(req.code), u = row && row.kind !== 'loja' ? T('Users').get(row.user_id) : null, c = row ? idx().bySlug[row.product] : null;
      need(u && c && u.status !== 'blocked' && row.product === trim(req.product), 'Não dá para renovar este link. Entre com o seu e-mail e a sua senha.', 'LINK_BAD');
      rateLimit('lk:' + u.id, 3, 1800);
      withArea('apps', function () {
        sendTpl('app_link', u.email, { nome: u.name, primeiro_nome: firstName(u.name), produto: c.title, validade_link: row.kind === 'senha' ? '30 minutos' : linkLife(u),
          cta_acesso: (row.kind === 'senha' || !u.pass_hash ? 'Criar a senha e abrir o ' : 'Abrir o ') + c.title }, appLink(u, c, row.kind), u.id);
      });
      return { sent: true, email_masked: maskEmail(u.email) };
    };
    // botão Abrir da loja: a pessoa já entrou aqui, então o sistema abre sem pedir a senha de novo
    A.accountTicket = function (req) {
      var u = auth(req), c = idx().bySlug[trim(req.product)];
      need(c && areaOfCourse(c) === 'apps', 'Produto não encontrado.', 'NOT_FOUND');
      need(c.game_url, 'Este sistema ainda não está disponível.', 'NOT_READY');
      if (c.billing !== 'subscription') return { url: c.game_url };
      need(productAccess(u, c).access, 'A sua assinatura não está ativa.', 'NOT_OWNED');
      return { url: appLink(u, c, 'loja') };
    };
    // teste grátis começado de dentro do sistema, com o passe dele (sem voltar para a loja)
    A.accountTrial = function (req) {
      var p = readAccountPass(req.pass), slug = trim(req.product), u = p ? T('Users').get(p.u) : null;
      need(u && u.status !== 'blocked' && tokenKey(u) === p.k && p.p && p.p === slug, 'Sua sessão terminou. Entre de novo.', 'AUTH');
      return startTrial(u, { slug: slug, plan: req.plan });
    };
    function cleanCodes() {
      var lim = now() - LINK_KEEP_DAYS * DAY, n = 0;
      T('AccessCodes').where(function (x) { return x.created_at < lim || (x.kind === 'loja' && x.expires_at < now() - DAY); }).slice(0, 60).forEach(function (x) { T('AccessCodes').remove(x.id); n++; });
      return n;
    }

    /* ---------- motor dos sistemas: o servidor do produto pergunta se o dono está em dia ----------
       A chave nasce aqui e o servidor do Brasa grava num arquivo do Drive do dono (env.shareMotorKey);
       os motores dos sistemas, na mesma conta Google, leem de lá. Ninguém precisa copiar a chave. */
    function motorKey() {
      var k = env.secret('MOTOR_KEY');
      if (!k) { k = rand(48); env.setSecret('MOTOR_KEY', k); env.setSecret('MOTOR_KEY_SHARED', ''); }
      if (env.shareMotorKey && env.secret('MOTOR_KEY_SHARED') !== k.slice(0, 6)) {
        try { env.shareMotorKey(k); env.setSecret('MOTOR_KEY_SHARED', k.slice(0, 6)); } catch (e) { /* tenta de novo na próxima */ }
      }
      return k;
    }
    A.accountAccess = function (req) {
      var k = motorKey(), got = String(req.key || '');
      var same = got.length === k.length;
      for (var i = 0; same && i < k.length; i++) if (k.charCodeAt(i) !== got.charCodeAt(i)) same = false;
      need(same, 'Chave do motor inválida.', 'FORBIDDEN');
      var c = idx().bySlug[trim(req.product)];
      need(c, 'Produto não encontrado.', 'NOT_FOUND');
      var u = T('Users').get(trim(req.user_id));
      if (!u || u.status === 'blocked') return { access: false, sub: null };
      var a = productAccess(u, c);
      return { access: !!a.access, admin: !!a.admin, sub: a.sub || null };
    };

    /* ---------- jogos: loja, biblioteca e passe de acesso ----------
       A loja (jogos.html) é pública. "Jogar" pede um passe: um texto assinado com o segredo do BRASA
       que diz "este cliente tem este jogo até tal dia". O jogo (em outro endereço) manda o passe para
       gameAccess e só abre se o BRASA confirmar. Trocar a senha, bloquear o cliente ou reembolsar
       a compra derruba o passe na próxima conferência. */
    var GAME_PASS_DAYS = 90;
    function gameStoreUrl(slug) { return areaUrl('jogos') + (slug ? '#/jogo/' + encodeURIComponent(slug) : ''); }
    function makeGamePass(u, c) {
      var b = env.b64enc(JSON.stringify({ u: u.id, g: c.id, k: tokenKey(u), e: now() + GAME_PASS_DAYS * DAY }));
      return b + '.' + env.hmac('game:' + b, pepper()).slice(0, 40);
    }
    function readGamePass(t) {
      var p = String(t || '').split('.');
      if (p.length !== 2 || p[0].length > 400 || env.hmac('game:' + p[0], pepper()).slice(0, 40) !== p[1]) return null;
      var o = J(env.b64dec(p[0]), null);
      return o && o.u && o.g && o.e > now() ? o : null;
    }
    function canPlay(u, c) { return !!(u && u.status !== 'blocked' && (owns(u.id, c.id) || hasRole(u, 'admin'))); }
    function gameOut(c, I, u, ens, t) {
      var o = coursePub(c, I, { marketing: true, seasons: false });
      o.owned = !!(u && ens[c.id]);
      o.can_play = o.owned || !!(u && hasRole(u, 'admin'));
      o.in_list = !!(u && list(u).indexOf(c.id) > -1);
      o.is_new = t - (c.released_at || c.created_at) < 30 * DAY;
      if (c.billing === 'subscription' && u) { var sb = mySub(u, c); if (sb) { o.sub = sb; o.owned = true; } }
      return o;
    }
    A.games = function (req) {
      var I = idx(), u = userFromToken(req.token), ens = u ? enrollMap(u.id) : {}, t = now();
      var preview = !!(u && hasRole(u, 'admin') && req.preview);
      var area = areaKey(req.area) === 'apps' ? 'apps' : 'jogos';
      var games = I.courses.filter(function (c) { return areaOfCourse(c) === area && (VISIBLE[c.status] || (preview && c.status === 'draft')); })
        .sort(function (a, b) { return (b.featured - a.featured) || byOrder(a, b); })
        .map(function (c) { return gameOut(c, I, u, ens, t); });
      return { games: games, user: u ? publicUser(u) : null };
    };
    A.gamePlay = function (req) {
      var u = auth(req), I = idx(), c = I.bySlug[trim(req.slug)] || I.byId[trim(req.id)];
      need(c && c.kind === 'game', 'Jogo não encontrado.', 'NOT_FOUND');
      need(canPlay(u, c), 'Você ainda não tem este jogo.', 'NOT_OWNED');
      need(c.game_url, 'Este jogo ainda não está disponível para jogar.', 'NOT_READY');
      var pass = makeGamePass(u, c), url = c.game_url;
      return { url: url + (url.indexOf('#') < 0 ? '#' : '&') + 'brasa=' + encodeURIComponent(pass), title: c.title };
    };
    A.gameAccess = function (req) {
      var I = idx(), slug = trim(req.product), c = I.bySlug[slug];
      need(c && c.kind === 'game', 'Jogo não encontrado.', 'NOT_FOUND');
      var base = { product: c.slug, title: c.title, store_url: gameStoreUrl(c.slug), library_url: areaUrl('jogos') + '#/biblioteca', demo_url: c.demo_url || '' };
      var p = readGamePass(req.pass);
      var u = p && p.g === c.id ? T('Users').get(p.u) : null;
      if (!u || tokenKey(u) !== p.k || !canPlay(u, c)) return Object.assign(base, { access: false });
      return Object.assign(base, { access: true, name: firstName(u.name), expires_at: p.e });
    };
    /* ---------- jogos grátis: progresso salvo na conta e ranking ----------
       O jogo manda o passe da conta única (accountPass, com o slug do jogo). O progresso é um texto
       do próprio jogo (até 45 mil caracteres, o limite de uma célula). O ranking guarda o melhor
       resultado de cada conta em cada quadro (ex.: solo, equipe) e é público. */
    function gameUser(req) {
      var p = readAccountPass(req.pass), slug = trim(req.product);
      var u = p ? T('Users').get(p.u) : null;
      need(u && u.status !== 'blocked' && tokenKey(u) === p.k && p.p === slug, 'Entre de novo na sua conta Brasa.', 'AUTH');
      var c = idx().bySlug[slug];
      need(c && c.kind === 'game', 'Jogo não encontrado.', 'NOT_FOUND');
      return u;
    }
    A.gameSave = function (req) {
      var u = gameUser(req), slug = trim(req.product), data = typeof req.data === 'string' ? req.data : JSON.stringify(req.data || null);
      need(data.length <= 45000, 'O progresso ficou grande demais para salvar.');
      rateLimit('gsave:' + u.id, 20, 60);
      var cur = T('GameSaves').find(function (x) { return x.user_id === u.id && x.product === slug; });
      if (cur) T('GameSaves').update(cur.id, { data: data, updated_at: now() });
      else T('GameSaves').insert({ user_id: u.id, product: slug, data: data });
      return { saved_at: now() };
    };
    A.gameLoad = function (req) {
      var u = gameUser(req), slug = trim(req.product);
      var cur = T('GameSaves').find(function (x) { return x.user_id === u.id && x.product === slug; });
      return cur ? { data: cur.data, saved_at: cur.updated_at || cur.created_at } : { data: null };
    };
    function boardOf(req) { var b = trim(req.board).toLowerCase(); need(/^[a-z0-9-]{1,20}$/.test(b), 'Quadro do ranking inválido.'); return b; }
    function cleanTxt(v, n) { return trim(v).replace(/[<>\u0000-\u001f]/g, '').slice(0, n); }
    function rankingOf(slug, board) {
      return T('GameScores').where(function (x) { return x.product === slug && x.board === board; })
        .sort(function (a, b) { return b.score - a.score || a.updated_at - b.updated_at; });
    }
    A.gameScore = function (req) {
      var u = gameUser(req), slug = trim(req.product), board = boardOf(req), score = Math.floor(Number(req.score));
      need(isFinite(score) && score >= 0 && score <= 1e6, 'Pontuação inválida.');
      rateLimit('gscore:' + u.id, 30, 60);
      var row = { name: cleanTxt(req.name, 24) || maskName(u.name), detail: cleanTxt(req.detail, 60), team: cleanTxt(req.team, 120) };
      var cur = T('GameScores').find(function (x) { return x.user_id === u.id && x.product === slug && x.board === board; });
      var melhor = !cur || score > cur.score;
      if (!cur) T('GameScores').insert(Object.assign({ user_id: u.id, product: slug, board: board, score: score }, row));
      else if (melhor) T('GameScores').update(cur.id, Object.assign({ score: score, updated_at: now() }, row));
      var lista = rankingOf(slug, board), pos = 0;
      lista.forEach(function (x, i) { if (x.user_id === u.id) pos = i + 1; });
      return { best: melhor ? score : cur.score, record: melhor, pos: pos, total: lista.length };
    };
    A.gameRanking = function (req) {
      var slug = trim(req.product), board = boardOf(req), c = idx().bySlug[slug];
      need(c && c.kind === 'game', 'Jogo não encontrado.', 'NOT_FOUND');
      var eu = null;
      if (req.pass) { var p = readAccountPass(req.pass); if (p && p.p === slug) eu = p.u; }
      var lista = rankingOf(slug, board), me = null;
      var top = lista.slice(0, 20).map(function (x, i) { return { pos: i + 1, name: x.name, score: x.score, detail: x.detail, team: x.team, me: x.user_id === eu }; });
      lista.forEach(function (x, i) { if (eu && x.user_id === eu) me = { pos: i + 1, name: x.name, score: x.score, detail: x.detail, team: x.team }; });
      return { board: board, top: top, me: me, total: lista.length };
    };
    // o CRM confere o que falta ligar no BRASA (só diz sim ou não, nunca devolve chave)
    A.bridgeStatus = function (req) {
      bridgeAuth(req);
      var c = cfg();
      // "mp" e "mp_public_key" ficaram com o nome antigo: dizem se dá para receber, com quem estiver ligado
      return { pay_provider: payProvider(), pay_name: payName(), pay_ready: payReady(), mp: payReady(), mp_public_key: payProvider() === 'mercadopago' ? !!trim(c.mp_public_key) : payReady(), ai: !!env.secret('AI_API_KEY'), capi: !!env.secret('META_CAPI_TOKEN'), ads: !!env.secret('META_ADS_TOKEN'),
        ads_account: !!digits(c.meta_ad_account), pixel: !!c.pixel_id, support: !!(trim(c.support_whatsapp) || trim(c.support_email)), email_from: !!trim(c.email_from), admin: siteUrl() + 'admin.html#/config',
        published: T('Courses').where(function (x) { return x.status === 'published'; }).length };
    };
    // equipe de Produto do CRM: cria o rascunho de um curso novo (sempre como rascunho, o ADM revisa e publica)
    A.bridgeCourseDraft = function (req) {
      bridgeAuth(req);
      var d = req.course || {}, conf = cfg();
      need(trim(d.title).length >= 3, 'O curso precisa de um título.');
      var base = slugify(d.title), slug = base, n = 1;
      while (T('Courses').find(function (x) { return x.slug === slug; })) { n++; slug = base + '-' + n; }
      var lst = function (v) { return (Array.isArray(v) ? v : String(v || '').split('\n')).map(trim).filter(Boolean).slice(0, 12).join('\n'); };
      var maxOrder = T('Courses').all().reduce(function (m, x) { return Math.max(m, x.order); }, 0);
      var c = T('Courses').insert({
        slug: slug, status: 'draft', order: maxOrder + 1, featured: false, show_title: true, color: Math.floor(Math.random() * 6),
        title: trim(d.title).slice(0, 120), subtitle: trim(d.subtitle).slice(0, 200), category: trim(d.category).slice(0, 60), level: trim(d.level).slice(0, 40),
        short_desc: trim(d.short_desc).slice(0, 400), description: String(d.description || '').slice(0, 6000), promise: trim(d.promise).slice(0, 300),
        audience: lst(d.audience), pains: lst(d.pains), benefits: lst(d.benefits),
        price: round2(Math.max(0, Number(d.price) || 0)), anchor_price: round2(Math.max(0, Number(d.anchor_price) || 0)),
        max_installments: conf.max_installments, methods: 'pix,card', guarantee_days: 7, access_days: 0,
        aff_enabled: false, aff_commission: conf.aff_default_commission, aff_auto: false, aff_cookie_days: conf.aff_default_cookie_days, lp_status: '',
        instructor_name: conf.brand_name || ''
      });
      var aulas = 0;
      (Array.isArray(d.seasons) ? d.seasons : []).slice(0, 12).forEach(function (sd, si) {
        if (!trim(sd.title)) return;
        var sea = T('Seasons').insert({ course_id: c.id, order: si + 1, title: trim(sd.title).slice(0, 120), description: String(sd.description || '').slice(0, 2000), release_mode: 'now', release_days: 0, release_at: 0 });
        (Array.isArray(sd.lessons) ? sd.lessons : []).slice(0, 30).forEach(function (ld, li) {
          if (!trim(ld.title)) return;
          var yv = ytVideo(ld.video_url);
          T('Lessons').insert({ course_id: c.id, season_id: sea.id, order: li + 1, title: trim(ld.title).slice(0, 160), description: String(ld.description || '').slice(0, 4000), video_url: yv ? yv.url : '', duration_min: clamp(ld.duration_min || 0, 0, 1000), thumb: yv ? yv.thumb : '', materials: '[]', free_preview: false, xp: 50 });
          aulas++;
        });
      });
      return { id: c.id, slug: c.slug, title: c.title, lessons: aulas, admin_link: siteUrl() + 'admin.html#/curso/' + encodeURIComponent(c.id) };
    };
    A.bridgeOffer = function (req) {
      bridgeAuth(req);
      var I = idx(), conf = cfg(), c = I.bySlug[trim(req.course)] || I.byId[trim(req.course)];
      need(c && c.status === 'published' && c.price > 0, 'Produto não encontrado ou ainda não publicado no BRASA.');
      var em = normEmail(req.seller_email);
      need(validEmail(em), 'O e-mail do vendedor no CRM é inválido.');
      var s = findUserByEmail(em);
      if (!s) s = T('Users').insert({ name: trim(req.seller_name).slice(0, 120) || em.split('@')[0], email: em, phone: digits(req.seller_phone), roles: 'seller', status: 'active', salt: rand(16), xp: 0, seller_commission: conf.seller_default_commission, seller_max_discount: conf.seller_default_max_discount });
      else if (!hasRole(s, 'seller')) s = T('Users').update(s.id, { roles: withRole(s, 'seller'), seller_commission: s.seller_commission || conf.seller_default_commission, seller_max_discount: s.seller_max_discount || conf.seller_default_max_discount });
      need(s.status !== 'blocked', 'Este vendedor está desativado no BRASA (Vendedores).');
      var price = round2(Number(String(req.price).replace(',', '.')));
      need(price > 0, 'Informe o valor da condição.');
      need(price <= c.price, 'A condição não pode passar do preço normal (' + money(c.price) + ').');
      var disc = (c.price - price) / c.price * 100, maxD = req.manager ? 100 : (s.seller_max_discount || 0);
      need(disc <= maxD + 0.01, 'O limite de desconto de ' + firstName(s.name) + ' é ' + maxD + '%: o menor valor permitido é ' + money(Math.ceil(c.price * (1 - maxD / 100) * 100) / 100) + '.');
      var hours = clamp(req.hours || 48, 1, 720), lockTo = req.lock_email && validEmail(req.email) ? normEmail(req.email) : '';
      var code = env.isDemo && /^[A-Z2-9]{6,12}$/.test(String(req.code || '')) ? String(req.code) : rand(8, 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789');
      need(!T('Offers').find(function (x) { return x.code === code; }), 'Código de condição repetido. Tente de novo.');
      var of = T('Offers').insert({ code: code, seller_id: s.id, lead_id: '', course_id: c.id, email: lockTo, price: price, expires_at: now() + hours * 3600e3, max_uses: 1, uses: 0, order_id: '', note: ('CRM: ' + trim(req.note)).slice(0, 200) });
      var link = offerLink(of, c);
      if (req.email) link += (link.indexOf('?') > -1 ? '&' : '?') + 'email=' + encodeURIComponent(normEmail(req.email));
      if (req.name) link += '&nome=' + encodeURIComponent(trim(req.name).slice(0, 80));
      return { code: of.code, link: link, price: price, normal_price: c.price, course_title: c.title, expires_at: of.expires_at, seller_commission: s.seller_commission || 0 };
    };
    // ADM: status da ligação e reenvio do que ficou para trás
    A.adminCrmStatus = function (req) {
      auth(req, 'admin');
      var rows = T('CrmOutbox').all(), pend = rows.filter(function (r) { return !r.sent_at; });
      var last = rows.filter(function (r) { return r.sent_at; }).sort(function (a, b) { return b.sent_at - a.sent_at; })[0];
      var fail = pend.filter(function (r) { return r.last_error; }).sort(function (a, b) { return b.ts - a.ts; })[0];
      return { connected: crmOn(), bridge_key: !!env.secret('CRM_BRIDGE_KEY'), pending: pend.length, last_sent_at: last ? last.sent_at : 0, last_error: fail ? fail.last_error : '', last_event: last ? last.event : '' };
    };
    A.adminCrmFlush = function (req) {
      auth(req, 'admin');
      need(crmOn(), 'Cole o endereço de vendas do CRM antes de enviar.');
      T('CrmOutbox').where(function (r) { return !r.sent_at && r.tries >= 6; }).forEach(function (r) { T('CrmOutbox').update(r.id, { tries: 0 }); });
      return crmFlush();
    };
    A.adminCrmTest = function (req) {
      var u = auth(req, 'admin');
      need(crmOn(), 'Cole o endereço de vendas do CRM antes de testar.');
      var res = env.crm(env.secret('CRM_WEBHOOK_URL'), { plataforma: 'BRASA', evento: 'teste', marca: cfg().brand_name, nome: u.name, email: u.email, telefone: u.phone, em: now() });
      need(res && res.code >= 200 && res.code < 300, 'O CRM não aceitou o teste (' + (res ? res.code : 'sem resposta') + '). Confira o endereço: ele precisa ser o de vendas, com src=vendas.');
      var body = J(res.text, null);
      need(!body || body.ok !== false, 'O CRM respondeu: ' + String((body && (body.erro || body.error)) || 'erro').slice(0, 160));
      return { ok: true };
    };
    A.adminCrmKey = function (req) {
      auth(req, 'admin');
      var k = rand(40);
      env.setSecret('CRM_BRIDGE_KEY', k);
      return { key: k };
    };

    function syncLeads() {
      var conf = cfg(), t = now(), I = idx(), res = { created: 0, reopened: 0, won: 0 };
      var leads = T('Leads').all(), byRef = {};
      leads.forEach(function (l) { byRef[l.ref] = l; });
      var orders = T('Orders').all(), paid = {};
      orders.forEach(function (o) { if (o.status === 'approved') paid[o.email + '|' + o.course_id] = o; });
      // os leads ficam só como registro (evita avisar o CRM duas vezes); quem trabalha o lead é o time no BRASA CRM
      function crmLead(l, data) {
        var c = I.byId[data.course_id], ev = CRM_EVENT[data.source];
        if (!ev) return;
        crmSend(ev, Object.assign(crmCourse(c), { nome: data.name, email: data.email, telefone: data.phone, valor: data.value || (c ? c.price : 0), detalhe: data.note || '', lead_ref: l.ref }));
      }
      function upsert(ref, data, eventAt) {
        var l = byRef[ref];
        if (!l) {
          data.ref = ref; data.status = 'new'; data.last_at = t; data.seller_id = '';
          l = T('Leads').insert(data); leads.push(l); byRef[ref] = l;
          activity(l.id, l.user_id, '', 'created', SOURCE_LABEL[data.source] || 'Lead novo');
          crmLead(l, data);
          res.created++;
        } else if (l.status === 'lost' && eventAt && eventAt > l.updated_at) {
          crmLead(l, data);
          l = T('Leads').update(l.id, { status: 'new', last_at: t, value: data.value || l.value });
          byRef[ref] = l;
          activity(l.id, l.user_id, '', 'status', 'Reaberto: tentou comprar de novo');
          res.reopened++;
        }
        return l;
      }
      // 1. carrinhos abandonados e Pix não pagos
      orders.forEach(function (o) {
        if (!(o.amount > 0) || o.parent_order_id || o.sub_id || t - o.created_at > 15 * DAY) return;
        var stale = (o.status === 'pending' && t - o.created_at > conf.recovery_delay_min * 60000) || o.status === 'expired' || o.status === 'failed' || o.status === 'rejected';
        if (!stale || paid[o.email + '|' + o.course_id]) return;
        var u = findUserByEmail(o.email);
        if (u && owns(u.id, o.course_id)) return;
        upsert('cart:' + o.email + ':' + o.course_id, {
          user_id: u ? u.id : '', name: o.name, email: o.email, phone: o.phone, course_id: o.course_id, value: o.amount, note: '',
          source: o.method === 'pix' && o.status !== 'rejected' ? 'pix_expired' : 'abandoned'
        }, o.created_at);
      });
      // 1b. preencheu o checkout e saiu sem gerar o pagamento
      safe(function () {
        T('Intents').where(function (it) { return !it.done && t - it.ts > conf.recovery_delay_min * 60000; }).forEach(function (it) {
          T('Intents').update(it.id, { done: true });
          if (t - it.ts > 7 * DAY) return;
          var hasOrder = orders.some(function (o) { return o.course_id === it.course_id && ((it.email && o.email === it.email) || (it.phone && o.phone === it.phone)) && o.created_at >= it.ts - 3600e3; });
          if (hasOrder) return;
          var u = it.email ? findUserByEmail(it.email) : null;
          if (u && owns(u.id, it.course_id)) return;
          upsert('cart:' + (it.email || it.phone) + ':' + it.course_id, { user_id: u ? u.id : '', name: it.name || 'Sem nome', email: it.email, phone: it.phone, source: 'abandoned', course_id: it.course_id, value: (I.byId[it.course_id] || {}).price || 0, note: 'Preencheu o checkout e saiu sem gerar o pagamento' }, it.ts);
        });
      }, 'intents');
      // 2. concluiu um curso e ainda não tem o próximo
      T('Certificates').all().forEach(function (x) {
        if (t - x.created_at > 60 * DAY) return;
        var u = T('Users').get(x.user_id), c = I.byId[x.course_id];
        if (!u || !c || areaOfCourse(c) !== 'cursos' || u.status === 'blocked') return;
        var target = nextCourseFor(c, I, enrollMap(u.id));
        if (!target) return;
        upsert('upsell:' + u.id + ':' + target.id, { user_id: u.id, name: u.name, email: u.email, phone: u.phone, source: 'upsell', course_id: target.id, value: target.price, note: 'Concluiu ' + c.title });
      });
      // 3. alunos pagantes que pararam no meio (só cursos: jogo e sistema não têm aula para parar)
      if (conf.crm_inactive_days > 0) {
        var limit = t - conf.crm_inactive_days * DAY;
        T('Users').where(function (u) { return u.status !== 'blocked' && hasRole(u, 'student') && u.last_seen && u.last_seen < limit && t - u.last_seen < 120 * DAY; }).forEach(function (u) {
          var ens = enrollMap(u.id), paidIds = Object.keys(ens).filter(function (id) { return ens[id].source === 'purchase'; });
          if (!paidIds.length) return;
          var rows = progressRows(u.id), cur = null;
          paidIds.forEach(function (id) { var c = I.byId[id]; if (!c || areaOfCourse(c) !== 'cursos') return; var p = courseProgress(c, I, rows); if (p.pct < 100 && (!cur || p.last_at > cur.p.last_at)) cur = { c: c, p: p }; });
          if (!cur) return;
          upsert('inactive:' + u.id + ':' + dayKey(u.last_seen), { user_id: u.id, name: u.name, email: u.email, phone: u.phone, source: 'inactive', course_id: cur.c.id, value: 0, note: 'Parou em ' + cur.p.pct + '% de ' + cur.c.title });
        });
      }
      // 3b. estreias: quem pediu "Avise-me" recebe o e-mail e vira lead (até 40 por rodada, por causa da cota de e-mail)
      var sentLaunch = 0;
      I.courses.filter(function (c) { return c.status === 'published' && c.released_at && t - c.released_at < 14 * DAY; }).forEach(function (c) {
        T('Users').where(function (u) { return u.status !== 'blocked' && list(u).indexOf(c.id) > -1; }).forEach(function (u) {
          if (sentLaunch >= 40 || byRef['wait:' + u.id + ':' + c.id] || owns(u.id, c.id)) return;
          upsert('wait:' + u.id + ':' + c.id, { user_id: u.id, name: u.name, email: u.email, phone: u.phone, source: 'waitlist', course_id: c.id, value: c.price, note: 'Pediu para ser avisado da estreia' });
          sentLaunch++;
          safe(function () { withArea(areaOfCourse(c), function () { sendTpl('launch', u.email, { primeiro_nome: firstName(u.name), nome: u.name, curso: c.title, valor: money(c.price), estreia: LAUNCH_LINE[KIND_WORD[c.kind] || 'curso'], ver_produto: wordsOf(c).page }, productUrl(c), u.id); }); }, 'launch mail');
        });
      });
      // 4. fecha o que já se resolveu sozinho
      leads.forEach(function (l) {
        if (!OPEN[l.status]) return;
        if (l.source === 'inactive') {
          var u = T('Users').get(l.user_id);
          if (u && u.last_seen > l.created_at + 3600e3) { T('Leads').update(l.id, { status: 'won', last_at: t }); activity(l.id, l.user_id, '', 'status', 'Voltou a assistir'); res.won++; }
          return;
        }
        var o = paid[l.email + '|' + l.course_id];
        if (o && o.paid_at >= l.created_at - DAY) {
          T('Leads').update(l.id, { status: 'won', order_id: o.id, value: o.amount, last_at: t });
          activity(l.id, l.user_id, o.seller_id || '', 'sale', 'Comprou ' + o.course_title + ' por ' + money(o.amount), { order_id: o.id });
          res.won++;
        }
      });
      return res;
    }
    function resolveLeadsFor(o) {
      var t = now(), done = {};
      if (o.offer_id) {
        var of = T('Offers').get(o.offer_id);
        if (of) {
          T('Offers').update(of.id, { uses: (of.uses || 0) + 1, order_id: o.id });
          var lo = of.lead_id ? T('Leads').get(of.lead_id) : null;
          if (lo && OPEN[lo.status]) {
            T('Leads').update(lo.id, { status: 'won', order_id: o.id, value: o.amount, last_at: t });
            activity(lo.id, lo.user_id, of.seller_id, 'sale', 'Fechou com a condição especial: ' + o.course_title + ' por ' + money(o.amount), { order_id: o.id });
            done[lo.id] = 1;
          }
        }
      }
      T('Leads').where(function (l) { return OPEN[l.status] && !done[l.id] && l.email && l.email === o.email && l.course_id === o.course_id; }).forEach(function (l) {
        T('Leads').update(l.id, { status: 'won', order_id: o.id, value: o.amount, last_at: t });
        activity(l.id, l.user_id, o.seller_id || '', 'sale', 'Comprou ' + o.course_title + ' por ' + money(o.amount), { order_id: o.id });
      });
    }
    function sellerPub(s) {
      return { id: s.id, name: s.name, email: s.email, phone: s.phone, status: s.status, pix_key: s.pix_key, seller_commission: s.seller_commission, seller_max_discount: s.seller_max_discount, last_seen: s.last_seen, created_at: s.created_at, has_password: !!s.pass_hash, is_seller: hasRole(s, 'seller') };
    }

    /* ----- ações: modelos de mensagem ----- */
    A.adminTemplates = function (req) {
      auth(req, 'admin');
      return { wa: tplList('wa'), email: tplList('email'), audience_vars: AUDIENCE_VARS, email_vars: EMAIL_VARS, email_labels: EMAIL_LABELS, var_docs: VAR_DOCS };
    };
    A.adminTemplateSave = function (req) {
      auth(req, 'admin');
      var t = req.template || {}, channel = t.channel === 'email' ? 'email' : 'wa', key = trim(t.key);
      need(trim(t.body), 'Escreva o texto da mensagem.');
      if (channel === 'email') { need(EMAIL_LABELS[key], 'Modelo de e-mail desconhecido.'); need(trim(t.subject), 'Informe o assunto do e-mail.'); }
      else {
        need(trim(t.title), 'Dê um nome ao modelo.');
        need({ student: 1, affiliate: 1, lead: 1, order: 1 }[t.audience], 'Escolha para quem é o modelo.');
        if (!key) key = 'custom_' + rand(6);
      }
      var row = T('Templates').find(function (r) { return r.channel === channel && r.key === key; });
      var def = tplGet(channel, key);
      var patch = {
        channel: channel, key: key, audience: channel === 'email' ? 'system' : t.audience,
        title: trim(t.title || (def && def.title)).slice(0, 80), subject: trim(t.subject).slice(0, 200), heading: trim(t.heading).slice(0, 200),
        body: String(t.body).slice(0, 6000), cta: trim(t.cta).slice(0, 60), active: t.active !== false,
        order: Number(t.order) || (row ? row.order : (def ? def.order : 100))
      };
      if (row) T('Templates').update(row.id, patch); else T('Templates').insert(patch);
      return { template: tplGet(channel, key) };
    };
    A.adminTemplateReset = function (req) {
      auth(req, 'admin');
      var channel = req.channel === 'email' ? 'email' : 'wa', key = trim(req.key);
      var row = T('Templates').find(function (r) { return r.channel === channel && r.key === key; });
      if (row) T('Templates').remove(row.id);
      return { template: tplGet(channel, key) };
    };
    A.adminEmailPreview = function (req) {
      auth(req, 'admin');
      var t = req.template || {}, vars = Object.assign(baseVars(), SAMPLE_VARS);
      return { subject: fillPlain(t.subject, vars), html: mailLayout(fillPlain(t.heading, vars), mdHtml(t.body, vars), t.cta ? { url: siteUrl() || 'https://seusite.github.io/', label: fillPlain(t.cta, vars) } : null) };
    };
    A.adminContext = function (req) {
      auth(req, 'admin');
      var kind = trim(req.kind), id = trim(req.id);
      if (kind === 'order') {
        var o = T('Orders').get(id); need(o, 'Pedido não encontrado.', 'NOT_FOUND');
        return { name: o.name, phone: o.phone, email: o.email, user_id: o.user_id, vars: ctxOrder(o), templates: waTemplates('order') };
      }
      var u = T('Users').get(id); need(u, 'Pessoa não encontrada.', 'NOT_FOUND');
      return { name: u.name, phone: u.phone, email: u.email, user_id: u.id, vars: kind === 'affiliate' ? ctxAffiliate(u) : ctxStudent(u), templates: waTemplates(kind === 'affiliate' ? 'affiliate' : 'student') };
    };
    A.adminLogContact = function (req) {
      var me = auth(req, 'admin');
      activity(trim(req.lead_id), trim(req.user_id), me.id, req.channel === 'email' ? 'email' : 'wa', trim(req.text).slice(0, 2000), { template: trim(req.template), title: trim(req.title) });
      return { ok: true };
    };
    A.adminEmailUser = function (req) {
      var me = auth(req, 'admin'), u = T('Users').get(trim(req.user_id));
      need(u, 'Pessoa não encontrada.', 'NOT_FOUND');
      var key = trim(req.key);
      if (key === 'access') return A.adminResend(req);
      need(key === 'inactive', 'Este e-mail não pode ser enviado manualmente.');
      var v = ctxStudent(u), ok = sendTpl('inactive', u.email, v, v.link_curso_atual || v.link_app, u.id);
      activity('', u.id, me.id, 'email', 'Lembrete de inatividade por e-mail', { template: 'inactive' });
      return { sent: ok };
    };
    A.adminUserEmails = function (req) {
      auth(req, 'admin');
      var u = T('Users').get(trim(req.user_id)); need(u, 'Pessoa não encontrada.', 'NOT_FOUND');
      var pm = peopleMap(), emails = [];
      try { emails = T('Emails').where(function (m) { return m.user_id === u.id || m.to === u.email; }).sort(function (a, b) { return b.ts - a.ts; }).slice(0, 50); } catch (e) {}
      return {
        emails: emails.map(function (m) { return { id: m.id, ts: m.ts, key: m.key, label: EMAIL_LABELS[m.key] || m.key, subject: m.subject, status: m.status, error: m.error }; }),
        contacts: T('Activities').where(function (a) { return a.user_id === u.id && (a.type === 'wa' || a.type === 'email'); }).sort(function (a, b) { return b.ts - a.ts; }).slice(0, 30)
          .map(function (a) { var d = J(a.data, {}) || {}; return { ts: a.ts, type: a.type, title: d.title || '', text: a.text, by: pm[a.actor_id] ? firstName(pm[a.actor_id].name) : '' }; })
      };
    };

    /* ----- ações: banners ----- */
    A.adminBanners = function (req) {
      auth(req, 'admin');
      var I = idx(), orders = T('Orders').where(function (o) { return o.status === 'approved' && o.banner_id; });
      return {
        banners: T('Banners').all().sort(function (a, b) { return (b.priority - a.priority) || (b.created_at - a.created_at); }).map(function (b) {
          var so = orders.filter(function (o) { return o.banner_id === b.id; }), c = I.byId[b.course_id], ac = I.byId[b.audience_course_id];
          return Object.assign({}, b, { course_title: c ? c.title : '', audience_course_title: ac ? ac.title : '', sales: so.length, revenue: round2(so.reduce(function (s, o) { return s + o.amount; }, 0)) });
        })
      };
    };
    A.adminBannerSave = function (req) {
      auth(req, 'admin');
      var b = req.banner || {}, I = idx();
      need(trim(b.title), 'Dê um título ao banner.');
      var action = { link: 1, affiliate: 1, course: 1, checkout: 1 }[b.action] ? b.action : 'link';
      if (action === 'link') need(/^https?:\/\//.test(trim(b.url)), 'Informe o link do botão, começando com https://.');
      if (action === 'course' || action === 'checkout') need(I.byId[trim(b.course_id)], 'Escolha o produto do banner.');
      var aud = { all: 1, not_affiliate: 1, affiliate: 1, owns: 1, not_owns: 1, completed: 1 }[b.audience] ? b.audience : 'all';
      if (aud === 'owns' || aud === 'not_owns') need(I.byId[trim(b.audience_course_id)], 'Escolha o produto que define o público.');
      if (b.coupon) need(T('Coupons').find(function (q) { return q.code.toUpperCase() === trim(b.coupon).toUpperCase(); }), 'Cupom não encontrado. Crie o cupom antes em Cupons.');
      var patch = {
        active: b.active !== false, title: trim(b.title).slice(0, 120), text: String(b.text || '').slice(0, 400), cta_label: trim(b.cta_label).slice(0, 40) || 'Saiba mais',
        action: action, url: trim(b.url), course_id: trim(b.course_id), coupon: trim(b.coupon).toUpperCase(), image: trim(b.image),
        placement: { home_top: 1, home_middle: 1, lesson: 1 }[b.placement] ? b.placement : 'home_middle', audience: aud, audience_course_id: trim(b.audience_course_id),
        starts_at: Number(b.starts_at) || 0, ends_at: Number(b.ends_at) || 0, priority: clamp(b.priority || 0, 0, 100)
      };
      var saved;
      if (b.id) { need(T('Banners').get(b.id), 'Banner não encontrado.', 'NOT_FOUND'); saved = T('Banners').update(b.id, patch); }
      else saved = T('Banners').insert(Object.assign({ clicks: 0 }, patch));
      return { banner: saved };
    };
    A.adminBannerDelete = function (req) {
      auth(req, 'admin');
      need(T('Banners').get(trim(req.id)), 'Banner não encontrado.', 'NOT_FOUND');
      T('Banners').remove(trim(req.id));
      return { ok: true };
    };
    A.bannerClick = function (req) {
      var u = auth(req), b = T('Banners').get(trim(req.id));
      if (!b) return { ok: false };
      if (env.cache) { var k = 'bc:' + b.id + ':' + u.id; if (env.cache.get(k)) return { ok: true, dup: true }; env.cache.put(k, '1', 3600); }
      T('Banners').update(b.id, { clicks: (b.clicks || 0) + 1 });
      return { ok: true };
    };

    /* ----- ações: vendedores (ADM) ----- */
    A.adminSellers = function (req) {
      auth(req, 'admin');
      var t = now(), mk = dayKey(t).slice(0, 7);
      var orders = T('Orders').where(function (o) { return o.status === 'approved' && o.seller_id; });
      var comms = T('Commissions').where(function (m) { return m.kind === 'seller'; }), offers = T('Offers').all(), m0 = t - 30 * DAY;
      return {
        sellers: sellersAll().map(function (s) {
          var so = orders.filter(function (o) { return o.seller_id === s.id; }), sm = so.filter(function (o) { return dayKey(o.paid_at).slice(0, 7) === mk; });
          var mc = comms.filter(function (m) { return m.aff_id === s.id; }), so30 = offers.filter(function (x) { return x.seller_id === s.id && x.created_at >= m0; });
          var sum = function (st) { return round2(mc.filter(function (m) { return commStatus(m) === st; }).reduce(function (a, m) { return a + m.amount; }, 0)); };
          return Object.assign(sellerPub(s), {
            offers_30d: so30.length, offers_used_30d: so30.filter(function (x) { return x.order_id; }).length,
            won_month: sm.length, revenue_month: round2(sm.reduce(function (a, o) { return a + o.amount; }, 0)),
            revenue_total: round2(so.reduce(function (a, o) { return a + o.amount; }, 0)),
            pending: sum('pending'), available: sum('available'), paid: sum('paid')
          });
        }).sort(function (a, b) { return (b.status === 'active') - (a.status === 'active') || b.revenue_month - a.revenue_month; }),
        defaults: { commission: cfg().seller_default_commission, max_discount: cfg().seller_default_max_discount }
      };
    };
    A.adminSellerSave = function (req) {
      auth(req, 'admin');
      var s = req.seller || {}, conf = cfg(), created = false, u, isNew = !s.id;
      if (s.id) { u = T('Users').get(s.id); need(u, 'Vendedor não encontrado.', 'NOT_FOUND'); }
      else {
        var email = normEmail(s.email);
        need(trim(s.name).length >= 2, 'Informe o nome do vendedor.');
        need(validEmail(email), 'Informe um e-mail válido.');
        u = findUserByEmail(email);
        if (!u) { u = T('Users').insert({ name: trim(s.name).slice(0, 120), email: email, phone: digits(s.phone), roles: 'seller', status: 'active', salt: rand(16), xp: 0 }); created = true; }
      }
      var has = function (v) { return v != null && v !== ''; };
      var patch = {
        roles: withRole(u, 'seller'),
        seller_commission: clamp(has(s.seller_commission) ? s.seller_commission : (has(u.seller_commission) && !isNew ? u.seller_commission : conf.seller_default_commission), 0, 90),
        seller_max_discount: clamp(has(s.seller_max_discount) ? s.seller_max_discount : (!isNew ? u.seller_max_discount : conf.seller_default_max_discount), 0, 100)
      };
      if (trim(s.name).length >= 2) patch.name = trim(s.name).slice(0, 120);
      if (s.phone != null) patch.phone = digits(s.phone);
      if (s.pix_key != null) patch.pix_key = trim(s.pix_key).slice(0, 120);
      if (s.status) patch.status = s.status === 'blocked' ? 'blocked' : 'active';
      u = T('Users').update(u.id, patch);
      return { seller: sellerPub(u), created: created };
    };

    function seedBanners() {
      if (T('Banners').all().length) return 0;
      T('Banners').insert({ active: true, title: 'Indique e ganhe até {comissao} por venda', text: 'Você já conhece os cursos por dentro. Indique para os amigos e receba comissão por cada venda, direto no Pix.', cta_label: 'Quero ser afiliado', action: 'affiliate', placement: 'home_middle', audience: 'not_affiliate', priority: 10, clicks: 0 });
      return 1;
    }

    /* =================================================================
       entrada
       ================================================================= */
    function handle(req) {
      var res = handleRun(req);
      crmFlushQueued();
      return res;
    }
    function handleRun(req) {
      req = req || {};
      var name = String(req.action || ''), fn = A[name];
      curArea = areaKey(req.area);
      if (!fn || !Object.prototype.hasOwnProperty.call(A, name)) return { ok: false, error: 'Ação desconhecida.', code: 'NOT_FOUND' };
      try { return { ok: true, data: fn(req) }; }
      catch (e) {
        if (e && e.isPublic) return { ok: false, error: e.message, code: e.code, data: e.data };
        env.log('error', name, String((e && e.message) || e), { stack: e && e.stack ? String(e.stack).slice(0, 900) : '' });
        return { ok: false, error: env.isDemo ? 'Erro interno: ' + ((e && e.message) || e) : 'Erro interno. Tente de novo em instantes.', code: 'INTERNAL' };
      }
    }

    function webhook(paymentId) {
      if (!paymentId) return { ok: false };
      var p = env.pay.get(paymentId);
      if (p && /^r_/.test(String(p.external_reference || ''))) { var rs = subCardPayment(p); crmFlushQueued(); return rs; }
      var o = p && p.external_reference ? T('Orders').get(String(p.external_reference)) : null;
      if (!o) { env.log('info', 'webhook', 'Pagamento sem pedido correspondente', { payment: paymentId }); return { ok: true, ignored: true }; }
      var r = applyPayment(o, p);
      crmFlushQueued();
      return { ok: true, status: r ? r.status : o.status };
    }

    function hourly() {
      try { motorKey(); } catch (e) { /* sem Drive agora */ }
      var conf = cfg(), t = now(), res = { checked: 0, approved: 0, recovery: 0 };
      T('Orders').where(function (o) { return (o.status === 'pending' || o.status === 'expired') && t - o.created_at < 3 * DAY; }).forEach(function (o) {
        try {
          // InfinitePay: confere de novo os avisos guardados e vence o link sozinho (não há busca pelo número do pedido)
          var ip = o.provider === 'infinitepay', o2 = ip ? ipConfirm(o) : o.status === 'pending' ? refreshOrder(o) : o;
          res.checked++;
          if (o2.status === 'approved') { res.approved++; return; }
          if (ip && o2.status === 'pending' && o2.pay_expires && o2.pay_expires + IP_LATE < t) o2 = T('Orders').update(o2.id, { status: 'expired', status_detail: o2.status_detail === 'valor_divergente' ? 'valor_divergente' : 'link_vencido' });
          if (o2.sub_id) return; // assinatura tem os próprios avisos (subUpkeep)
          if (conf.recovery_emails && !o2.recovery_sent && t - o2.created_at > conf.recovery_delay_min * 60000 && (o2.status === 'pending' || o2.status === 'expired')) {
            var bought = T('Orders').find(function (x) { return x.email === o2.email && x.course_id === o2.course_id && x.status === 'approved'; });
            var c = idx().byId[o2.course_id];
            if (!bought && c && c.status === 'published' && !o2.parent_order_id) {
              withArea(areaOfCourse(c), function () { sendTpl('recovery', o2.email, { nome: o2.name, primeiro_nome: firstName(o2.name), curso: c.title, motivo: ip ? ' (o link de pagamento vence por segurança)' : o2.method === 'pix' ? ' (o código Pix expira por segurança)' : '' }, recoveryLink(o2), o2.user_id); });
              T('Orders').update(o2.id, { recovery_sent: true });
              res.recovery++;
            }
          }
        } catch (e) { env.log('error', 'rotina', String(e.message || e), { order: o.id }); }
      });
      res.crm = safe(syncLeads, 'crm') || {};
      // anúncios: puxa os números da Meta a cada 6 horas (últimos 3 dias, que a Meta ainda ajusta)
      if (env.cache && !env.cache.get('ads:auto')) { env.cache.put('ads:auto', '1', 21600); res.ads = safe(function () { return adsSync(3); }, 'ads') || {}; }
      res.subs = safe(subUpkeep, 'assinaturas') || {};
      res.codes = safe(cleanCodes, 'codigos') || 0;
      res.crm_out = safe(function () { var r = crmFlush(); crmCleanup(); return r; }, 'crm-out') || {};
      return res;
    }

    // cria (ou promove) o administrador — usado pelo setup() da planilha
    function bootstrapAdmin(email, name, password) {
      email = normEmail(email);
      need(validEmail(email), 'E-mail do administrador inválido.');
      var u = findUserByEmail(email), salt = rand(16);
      var patch = { roles: u ? withRole(withRole(u, 'admin'), 'student') : 'admin,student', status: 'active' };
      if (password) { patch.salt = salt; patch.pass_hash = hashPw(password, salt); }
      if (u) u = T('Users').update(u.id, patch);
      else u = T('Users').insert(Object.assign({ name: name || email.split('@')[0], email: email, xp: 0 }, patch));
      return publicUser(u);
    }

    // curso de exemplo (rascunho) para ver a estrutura na planilha
    /* ---------- catálogo inicial: cria cursos, temporadas e aulas (pula slugs que já existem) ---------- */
    function seedCatalog(cat, opts) {
      opts = opts || {};
      var src = (cat && cat.courses) || cat || [], ins = (cat && cat.instructor) || {}, conf = cfg(), I = idx();
      var have = {}, maxOrder = 0;
      I.courses.forEach(function (c) { have[c.slug] = 1; maxOrder = Math.max(maxOrder, c.order || 0); });
      var courses = [], seasons = [], lessons = [], skipped = [];
      function lines(v) { return Array.isArray(v) ? v.map(trim).filter(Boolean).join('\n') : trim(v); }
      src.forEach(function (k, i) {
        var slug = slugify(k.slug || k.title);
        if (!slug || have[slug]) { skipped.push(slug); return; }
        have[slug] = 1;
        var cid = 'c_' + rand(12), price = round2(Math.max(0, Number(k.price) || 0));
        courses.push(Object.assign({
          id: cid, slug: slug, status: opts.status || 'coming_soon', order: maxOrder + i + 1, featured: !!k.featured,
          title: trim(k.title), subtitle: trim(k.subtitle), category: trim(k.category), tags: Array.isArray(k.tags) ? k.tags.join(', ') : trim(k.tags), level: trim(k.level),
          short_desc: trim(k.short_desc), description: trim(k.description), banner: '', poster: '', logo: '', show_title: true, trailer: '',
          color: k.color === '' || k.color == null ? Math.floor(Math.random() * 6) : clamp(k.color, 0, 5),
          instructor_name: trim(ins.name), instructor_bio: trim(ins.bio), instructor_photo: trim(ins.photo),
          price: price, anchor_price: round2(Math.max(0, Number(k.anchor_price) || 0)), max_installments: conf.max_installments, methods: 'pix,card', checkout_url: '',
          guarantee_days: price > 0 ? 7 : 0, access_days: 0, pixel_id: '', promise: trim(k.promise), audience: lines(k.audience), pains: lines(k.pains), benefits: lines(k.benefits),
          bonuses: (k.bonuses || []).map(function (b) { return trim(b.title) + ' | ' + trim(b.text) + ' | ' + (Number(b.value) || 0); }).join('\n'),
          faq: JSON.stringify(k.faq || []), testimonials: '[]', cta_text: trim(k.cta_text), scarcity_until: 0, support_url: '',
          aff_enabled: !!k.aff_enabled && price > 0, aff_commission: k.aff_commission != null ? clamp(k.aff_commission, 0, 90) : conf.aff_default_commission, aff_auto: false,
          aff_cookie_days: conf.aff_default_cookie_days, aff_materials: '', lp: '', lp_status: '', lp_updated_at: 0, lp_static_url: '', seo_title: '', seo_desc: '', released_at: 0
        }, opts.patch && opts.patch[slug] || {}));
        (k.seasons || []).forEach(function (s, si) {
          var sid = 's_' + rand(12);
          seasons.push({ id: sid, course_id: cid, order: si + 1, title: trim(s.title), description: trim(s.description), release_mode: 'now', release_days: 0, release_at: 0 });
          (s.lessons || []).forEach(function (l, li) {
            lessons.push({ course_id: cid, season_id: sid, order: li + 1, title: trim(l.title), description: trim(l.description), video_url: '', duration_min: Math.max(0, Number(l.duration_min) || 0), thumb: '', materials: '[]', free_preview: false, xp: 50 });
          });
        });
      });
      T('Courses').insertMany(courses);
      T('Seasons').insertMany(seasons);
      T('Lessons').insertMany(lessons);
      return { courses: courses.length, seasons: seasons.length, lessons: lessons.length, skipped: skipped };
    }

    function seedExample() {
      var c = T('Courses').insert({
        slug: 'curso-de-exemplo-' + rand(4), status: 'draft', order: 99, featured: false, title: 'Curso de Exemplo', subtitle: 'Apague ou edite à vontade',
        category: 'Exemplo', level: 'Iniciante', short_desc: 'Um curso de exemplo para você ver como temporadas e aulas aparecem na plataforma.',
        description: 'Edite este curso no painel ADM ou apague-o quando criar o seu.', show_title: true, color: 0, price: 97, anchor_price: 197,
        max_installments: 12, methods: 'pix,card', guarantee_days: 7, access_days: 0, promise: 'Entender a estrutura da plataforma em 5 minutos',
        pains: 'Não sabe por onde começar\nTem medo de errar a configuração', benefits: 'Clareza: ver tudo funcionando\nConfiança: testar antes de vender',
        aff_enabled: false, aff_commission: cfg().aff_default_commission, aff_auto: false, aff_cookie_days: cfg().aff_default_cookie_days
      });
      [['Temporada 1', ['Boas-vindas', 'Como funciona']], ['Temporada 2', ['Primeiro passo', 'Próximo nível']]].forEach(function (s, si) {
        var season = T('Seasons').insert({ course_id: c.id, order: si + 1, title: s[0], description: '', release_mode: 'now' });
        s[1].forEach(function (t, li) { T('Lessons').insert({ course_id: c.id, season_id: season.id, order: li + 1, title: t, description: 'Descrição da aula.', video_url: '', duration_min: 10, materials: '[]', free_preview: si === 0 && li === 0, xp: 50 }); });
      });
      return c;
    }

    return { handle: handle, webhook: webhook, payNotice: payNotice, preapprovalHook: preapprovalHook, hourly: hourly, bootstrapAdmin: bootstrapAdmin, seedExample: seedExample, seedCatalog: seedCatalog, syncLeads: syncLeads, seedBanners: seedBanners, lpTemplate: function (c) { return lpTemplate(c, idx()); }, actions: A };
  }

  factory.SCHEMA = SCHEMA;
  factory.DEFAULT_CONFIG = DEFAULT_CONFIG;
  factory.SECRET_KEYS = SECRET_KEYS;
  factory.BADGES = BADGES;
  factory.RANKS = RANKS;
  factory.TEMPLATES = DEFAULT_TEMPLATES;
  factory.SOURCE_LABEL = SOURCE_LABEL;
  return factory;
})();

if (typeof module !== 'undefined' && module.exports) module.exports = BrasaLogic;
