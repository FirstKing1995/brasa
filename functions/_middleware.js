/* BRASA · roteamento por endereço (Cloudflare Pages Functions)
   Quatro áreas independentes no mesmo site, cada uma no seu subdomínio:
     jogos.obrasa.com.br   -> loja de jogos (jogos.html)
     cursos.obrasa.com.br  -> cursos (index.html)
     apps.obrasa.com.br    -> sistemas e apps (apps.html)
     livros.obrasa.com.br  -> livros (livros.html)
   Cada área tem o próprio blog em /blog/ (arquivos em /blog/<área>/) e o próprio sitemap.
   obrasa.com.br mostra só a página da empresa (inicio.html), sem ligar uma área à outra.
   Só passam por aqui os caminhos listados em _routes.json; o resto é arquivo estático. */
const DOMAIN = 'obrasa.com.br';
const ENTRY = { cursos: '/', jogos: '/jogos', apps: '/apps', livros: '/livros' };
const PAGE_AREA = {
  '/index.html': 'cursos', '/index': 'cursos',
  '/jogos.html': 'jogos', '/jogos': 'jogos',
  '/apps.html': 'apps', '/apps': 'apps',
  '/livros.html': 'livros', '/livros': 'livros'
};
const PRIVATE = ['/admin.html', '/admin', '/crm/', '/lab/', '/checkout.html', '/obrigado.html', '/afiliado.html', '/certificado.html', '/comercial.html', '/lp.html'];

function areaUrl(area, rest) { return 'https://' + area + '.' + DOMAIN + (rest || '/'); }
function moved(to, code) { return new Response(null, { status: code || 301, headers: { Location: to, 'Cache-Control': 'public, max-age=3600' } }); }
function serve(ctx, path, url) {
  const u = new URL(path, url);
  u.search = '';
  return ctx.env.ASSETS.fetch(new Request(u.toString(), { method: 'GET', headers: ctx.request.headers }));
}
function robots(host, area) {
  const lines = ['User-agent: *', 'Allow: /'];
  PRIVATE.forEach(p => lines.push('Disallow: ' + p));
  if (area) lines.push('', 'Sitemap: https://' + host + '/sitemap.xml');
  return new Response(lines.join('\n') + '\n', { headers: { 'Content-Type': 'text/plain; charset=utf-8', 'Cache-Control': 'public, max-age=3600' } });
}

// o arquivo _headers não vale para respostas que passam por aqui, então repetimos os cabeçalhos
const SEGURANCA = {
  'X-Content-Type-Options': 'nosniff',
  'Referrer-Policy': 'strict-origin-when-cross-origin',
  'Permissions-Policy': 'camera=(), microphone=(), geolocation=()',
  'X-Frame-Options': 'SAMEORIGIN',
  'Content-Security-Policy': "frame-ancestors 'self'; base-uri 'self'; object-src 'none'"
};
export async function onRequest(ctx) {
  const r = await rotear(ctx);
  const out = new Response(r.body, r);
  Object.keys(SEGURANCA).forEach(k => out.headers.set(k, SEGURANCA[k]));
  return out;
}

async function rotear(ctx) {
  const url = new URL(ctx.request.url);
  const host = url.hostname.toLowerCase();
  const path = url.pathname;

  if (host === 'www.' + DOMAIN) return moved('https://' + DOMAIN + path + url.search);

  const m = host.match(/^(jogos|cursos|apps|livros)\.obrasa\.com\.br$/);
  if (m) {
    const area = m[1];
    if (path === '/robots.txt') return robots(host, area);
    if (path === '/sitemap.xml') return serve(ctx, '/blog/' + area + '/sitemap.xml', url);
    if (path === '/blog') return moved('/blog/' + url.search);
    if (path.startsWith('/blog/')) return serve(ctx, '/blog/' + area + path.slice(5), url);
    if (path.startsWith('/lab')) return moved('/', 302);
    if (path === '/') {
      const r = await serve(ctx, ENTRY[area], url);
      return r;
    }
    // o BRASA Jogos fala só de jogos: Sobre e Contato próprios
    if (area === 'jogos' && /^\/(sobre|contato)(\.html)?$/.test(path)) return serve(ctx, '/jogos-' + path.slice(1).replace('.html', ''), url);
    const pa = PAGE_AREA[path];
    // a página de outra área vai para o endereço dela; a da própria área volta para a raiz
    if (pa) return moved(pa === area ? '/' + url.search : areaUrl(pa, '/' + url.search), 302);
    return ctx.next();
  }

  if (host === DOMAIN) {
    if (path === '/robots.txt') return robots(host, '');
    if (path === '/sitemap.xml') return serve(ctx, '/blog/sitemap-raiz.xml', url);
    if (path === '/') return serve(ctx, '/inicio', url);
    // a página BRASA Lab é antiga (sistemas de venda única, jogos "em breve"): quem tem o link cai na página da empresa
    if (path.startsWith('/lab')) return moved('/', 302);
    const pa = PAGE_AREA[path];
    if (pa) return moved(areaUrl(pa, '/' + url.search));
    const b = path.match(/^\/blog\/(jogos|cursos|apps|livros)(\/.*)?$/);
    if (b) return moved(areaUrl(b[1], '/blog' + (b[2] || '/')));
    return ctx.next();
  }

  // endereço de teste do Pages (*.pages.dev): segue sem mudanças
  return ctx.next();
}
