/* gerado por identidade-jogos/gerar.mjs */
(function(){const C = { gema: '#FFC60A', fogo: '#FF4A17', carvao: '#17110D', osso: '#FFF3DC' };
const CHAMA = 'M52 198 L26 166 C12 136 18 106 38 82 C41 93 47 100 56 103 C50 68 66 36 104 10 C101 36 109 50 124 60 C131 52 133 43 130 30 C160 50 181 84 183 122 C185 146 180 164 172 170 L148 198 Z';
const CASCA = 'M20 150 L42 157 L57 146 L80 158 L101 148 L124 159 L146 147 L181 153 C178 172 170 186 154 198 L128 210 L74 210 L48 198 C32 186 23 170 20 150 Z';
const mais = (x, y, s, c) => { const a = s / 2, b = s * .18; return `<path fill="${c}" d="M${x - b} ${y - a}h${2 * b}v${a - b}h${a - b}v${2 * b}h${b - a}v${a - b}h${-2 * b}v${b - a}h${b - a}v${-2 * b}h${a - b}z"/>`; };
const bola = (x, y, r, c, d) => `<circle cx="${x}" cy="${y}" r="${r}" fill="${c}"/>` + (d ? `<circle cx="${x + r * .34}" cy="${y - r * .34}" r="${r * .3}" fill="${d}"/>` : '');
const gira = (g, x, y, a) => `<g transform="rotate(${a} ${x} ${y})">${g}</g>`;
const naipe = { espada: 'M0 -19 C5 -9 17 -4 17 6 C17 14 8 16 4 11 L8 20 L-8 20 L-4 11 C-8 16 -17 14 -17 6 C-17 -4 -5 -9 0 -19Z', ouro: 'M0 -21 L15 0 L0 21 L-15 0Z', coracao: 'M0 18 L-18 -1 C-23 -13 -7 -21 0 -8 C7 -21 23 -13 18 -1Z', estrela: 'M0 -20 L6 -7 L20 -5 L9 5 L12 19 L0 12 L-12 19 L-9 5 L-20 -5 L-6 -7Z', nota: 'M-3 -20 L15 -14 L15 -3 L4 -7 L4 11 C4 21 -14 21 -13 11 C-12 4 -6 4 -3 6Z', chama: 'M-2 20 C-17 14 -15 -2 -5 -9 C-4 -4 -2 -3 1 -2 C0 -11 4 -17 9 -21 C8 -10 17 -4 15 7 C14 15 8 20 -2 20Z' };
const forma = (n, x, y, c, s = 1) => `<path transform="translate(${x} ${y}) scale(${s})" fill="${c}" d="${naipe[n]}"/>`;
const L = [77, 121], R = [133, 121];
const traco = (x, y, w, c, a = 0) => gira(`<rect x="${x - w / 2}" y="${y - 5.5}" width="${w}" height="11" fill="${c}"/>`, x, y, a);
const BOCAS = {
sorriso: 'M66 171 L88 172 L95 184 L102 172 L145 167 L134 188 L112 198 L88 197 L74 187 Z',
risada: 'M66 169 L143 168 L134 194 L112 203 L88 202 L73 192 Z',
reta: 'M78 178 L98 182 L118 177 L136 181 L135 189 L117 186 L98 191 L79 187 Z',
susto: 'M92 172 L116 171 L124 184 L114 198 L95 198 L85 185 Z',
dentes: 'M66 170 L78 178 L88 170 L99 180 L110 170 L121 179 L132 169 L144 170 L134 194 L123 186 L112 197 L100 188 L89 197 L78 187 L72 191 Z'
};
const CARAS = {
normal: k => mais(...L, 40, k) + bola(...R, 18, k, 'F') + '|sorriso',
pisca: k => mais(...L, 40, k) + traco(...R, 38, k, -6) + '|risada',
bravo: k => `<path fill="${k}" d="M54 104 L99 124 C96 142 62 142 54 104Z M156 104 L111 124 C114 142 148 142 156 104Z"/>|dentes`,
terror: k => gira(mais(...L, 44, k), ...L, 45) + gira(mais(...R, 44, k), ...R, 45) + '|susto',
cartas: k => forma('espada', ...L, k, 1.05) + forma('ouro', ...R, k, 1.05) + '|sorriso',
coracao: k => forma('coracao', ...L, k, 1.1) + forma('coracao', ...R, k, 1.1) + '|risada',
estrela: k => forma('estrela', ...L, k, 1.1) + forma('estrela', ...R, k, 1.1) + '|risada',
musica: k => forma('nota', ...L, k, 1.05) + traco(...R, 36, k, 8) + '|risada',
fogo: k => forma('chama', ...L, k, 1.05) + forma('chama', ...R, k, 1.05) + '|dentes',
dormindo: k => traco(...L, 38, k, 6) + traco(...R, 38, k, -6) + '|reta',
pensando: k => `<path fill="${k}" fill-rule="evenodd" d="M77 99a22 22 0 1 0 .1 0Z M77 109a12 12 0 1 1 -.1 0Z"/>` + traco(133, 114, 36, k, -14) + '|reta',
blocos: k => `<path fill="${k}" d="M60 104h17v17h17v17H60z M116 104h34v17h-17v17h-17z"/>|sorriso`,
mira: k => `<path fill="${k}" fill-rule="evenodd" d="M133 97a24 24 0 1 0 .1 0Z M133 107a14 14 0 1 1 -.1 0Z"/>` + bola(133, 121, 5, k) + traco(...L, 38, k, 14) + '|reta',
susto: k => bola(...L, 20, k, 'F') + bola(...R, 14, k, 'F') + '|susto'
};
function faisca(o = {}) {
const corpo = o.corpo || C.fogo, casca = o.casca || C.carvao, k = o.traco || C.carvao, boca = o.boca || C.gema;
const [olhos, b] = CARAS[o.cara || 'normal'](k).split('|');
const cont = o.contorno ? `<g fill="${o.contorno}" stroke="${o.contorno}" stroke-width="${o.larg || 18}" stroke-linejoin="round"><path d="${CHAMA}"/><path d="${CASCA}"/></g>` : '';
const pix = o.faiscas === false ? '' : `<path class="fx-pix" fill="${corpo}" d="M150 14h13v13h-13z M171 40h9v9h-9z M74 6h9v9h-9z"/>`;
return cont + pix + `<path fill="${corpo}" d="${CHAMA}"/><path fill="${casca}" d="${CASCA}"/><g class="fx-olhos">${olhos.replace(/"F"/g, `"${corpo}"`)}</g><path class="fx-boca" fill="${boca}" d="${BOCAS[b]}"/>`;
}
window.FAISCA=faisca;window.FAISCA_CORES=C;})();
