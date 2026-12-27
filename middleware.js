// Porta de entrada do site: nada é servido sem senha.
// As senhas ficam só na Vercel, nas variáveis de ambiente do projeto:
//   SENHAS   lista separada por vírgula
//   SEGREDO  texto longo e aleatório, assina o cookie
export const config = { matcher: '/(.*)' };

const DIAS = 30;
const enc = new TextEncoder();

async function hmac(segredo, texto) {
  const k = await crypto.subtle.importKey('raw', enc.encode(segredo), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']);
  const b = await crypto.subtle.sign('HMAC', k, enc.encode(texto));
  return [...new Uint8Array(b)].map((x) => x.toString(16).padStart(2, '0')).join('');
}
function igual(a, b) {
  let d = a.length ^ b.length;
  for (let i = 0; i < a.length; i++) d |= a.charCodeAt(i) ^ (b.charCodeAt(i) || 0);
  return d === 0;
}
const lista = () => (process.env.SENHAS || '').split(',').map((s) => s.trim()).filter(Boolean);

async function valido(cookie, segredo) {
  const m = /(?:^|;\s*)gb_sessao=(\d+)\.([0-9a-f]{16})\.([0-9a-f]{64})/.exec(cookie || '');
  if (!m || +m[1] < Date.now()) return false;
  if (!igual(m[3], await hmac(segredo, `${m[1]}.${m[2]}`))) return false;
  // trocar ou tirar uma senha derruba quem entrou com ela
  for (const s of lista()) if (igual(m[2], (await hmac(segredo, `senha:${s}`)).slice(0, 16))) return true;
  return false;
}

function tela(erro, status) {
  return new Response(`<!DOCTYPE html><html lang="pt-BR"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="robots" content="noindex"><title>GB Calculator</title><style>
*{box-sizing:border-box}body{margin:0;min-height:100dvh;display:grid;place-items:center;padding:20px;background:radial-gradient(circle at 20% 0,#101b33,#070b14 60%) #070b14;color:#f1f5f9;font:16px/1.5 system-ui,sans-serif}
form{width:min(100%,340px)}h1{margin:0 0 20px;font-size:30px;line-height:1.1;color:#fcd34d}label{display:block;font-weight:700;margin-bottom:6px}
input,button{width:100%;min-height:48px;border-radius:8px;font:inherit}input{background:#0a101d;color:#f1f5f9;border:1px solid #334e7d;padding:0 12px}button{margin-top:12px;border:0;font-weight:800;color:#1a0d00;background:linear-gradient(135deg,#f59e0b,#ea580c);cursor:pointer}
input:focus-visible,button:focus-visible{outline:3px solid #38bdf8;outline-offset:2px}p{margin:10px 0 0;color:#fca5a5}</style></head><body><form method="post" action="/entrar"><h1>GB Calculator</h1><label for="s">Senha</label><input id="s" name="senha" type="password" autocomplete="current-password" required autofocus><button>Entrar</button>${erro ? `<p role="alert">${erro}</p>` : ''}</form></body></html>`, {
    status,
    headers: { 'content-type': 'text/html; charset=utf-8', 'cache-control': 'no-store', 'x-robots-tag': 'noindex' },
  });
}
function vai(cookies) {
  const h = new Headers({ location: '/', 'cache-control': 'no-store' });
  for (const c of cookies) h.append('set-cookie', c);
  return new Response(null, { status: 303, headers: h });
}

export default async function middleware(req) {
  const segredo = process.env.SEGREDO, url = new URL(req.url);
  if (!segredo || !lista().length) return tela('O site ainda não foi configurado.', 503);
  if (url.pathname === '/sair') return vai(['gb_sessao=; Path=/; Max-Age=0; HttpOnly; Secure; SameSite=Lax', 'gb_on=; Path=/; Max-Age=0; Secure; SameSite=Lax']);
  if (url.pathname === '/entrar' && req.method === 'POST') {
    let dada = '';
    try { dada = String((await req.formData()).get('senha') || '').trim(); } catch {}
    let ok = '';
    for (const s of lista()) if (igual(await hmac(segredo, dada), await hmac(segredo, s))) ok = s;
    if (!ok) {
      await new Promise((r) => setTimeout(r, 1200)); // atrasa quem tenta adivinhar
      return tela('Senha incorreta.', 401);
    }
    const ate = Date.now() + DIAS * 864e5, id = (await hmac(segredo, `senha:${ok}`)).slice(0, 16), max = DIAS * 86400;
    return vai([`gb_sessao=${ate}.${id}.${await hmac(segredo, `${ate}.${id}`)}; Path=/; Max-Age=${max}; HttpOnly; Secure; SameSite=Lax`, `gb_on=1; Path=/; Max-Age=${max}; Secure; SameSite=Lax`]);
  }
  if (await valido(req.headers.get('cookie'), segredo)) {
    if (url.pathname === '/entrar') return vai([]);
    return new Response(null, { headers: { 'x-middleware-next': '1' } }); // segue para o arquivo
  }
  return url.pathname === '/' || url.pathname === '/entrar' || url.pathname === '/index.html' ? tela('', 401) : new Response('Entre com a senha primeiro.', { status: 401, headers: { 'cache-control': 'no-store' } });
}
