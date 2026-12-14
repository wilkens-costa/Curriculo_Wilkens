const raiz = document.documentElement;
const en = raiz.lang === 'en';
const limitar = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
const calmo = matchMedia('(prefers-reduced-motion: reduce)');
const fone = matchMedia('(max-width: 820px), (max-height: 500px)');
const T = en
  ? { min: 'Minimize', max: 'Maximize', fechar: 'Close', voltar: 'Back' }
  : { min: 'Minimizar', max: 'Maximizar', fechar: 'Fechar', voltar: 'Voltar' };

// Tempo no emprego atual, contado a partir do mês de entrada
document.querySelectorAll('[data-desde]').forEach((el) => {
  const [ano, mes] = el.dataset.desde.split('-').map(Number);
  const hoje = new Date();
  const meses = (hoje.getFullYear() - ano) * 12 + hoje.getMonth() + 1 - mes;
  if (meses < 1) return;
  const anos = Math.floor(meses / 12);
  const resto = meses % 12;
  const nome = (n, um, varios) => `${n} ${n > 1 ? varios : um}`;
  const partes = [anos && (en ? nome(anos, 'year', 'years') : nome(anos, 'ano', 'anos')), resto && (en ? nome(resto, 'month', 'months') : nome(resto, 'mês', 'meses'))].filter(Boolean);
  // o ponto fica num <b> para sumir quando o tempo de casa desce para a linha de baixo
  el.innerHTML = `<b> · </b>${partes.join(en ? ' and ' : ' e ')}`;
});

// Tema: segue o aparelho até a pessoa escolher
function trocarTema(origem) {
  const trocar = () => {
    const escuro = raiz.dataset.tema ? raiz.dataset.tema === 'escuro' : matchMedia('(prefers-color-scheme: dark)').matches;
    raiz.dataset.tema = escuro ? 'claro' : 'escuro';
    try { localStorage.setItem('tema', raiz.dataset.tema); } catch { /* navegação privada */ }
  };
  if (!document.startViewTransition || calmo.matches) return trocar();
  // o tema novo abre em círculo a partir do botão
  const b = origem.getBoundingClientRect();
  const [x, y] = [b.left + b.width / 2, b.top + b.height / 2];
  raiz.style.setProperty('--vx', `${x}px`);
  raiz.style.setProperty('--vy', `${y}px`);
  raiz.style.setProperty('--vr', `${Math.hypot(Math.max(x, innerWidth - x), Math.max(y, innerHeight - y))}px`);
  raiz.classList.add('trocando');
  const fim = () => raiz.classList.remove('trocando');
  document.startViewTransition(trocar).finished.finally(fim);
  setTimeout(fim, 1200);
}
const botaoTema = document.querySelector('.tema');
botaoTema.addEventListener('click', () => { som.tocar('tema'); trocarTema(botaoTema); });

// ===== Sons: tudo gerado na hora pelo navegador, sem nenhum arquivo de áudio =====
// O navegador só deixa tocar depois do primeiro clique ou tecla, então antes disso fica tudo em silêncio.
const som = (() => {
  let ctx, saida, ruido;
  let gesto = false;
  let ligado = true;
  try { ligado = localStorage.getItem('som') !== '0'; } catch { /* navegação privada */ }
  const acordar = () => { gesto = true; };
  addEventListener('pointerdown', acordar, { capture: true, once: true });
  addEventListener('keydown', acordar, { capture: true, once: true });
  const nota = (m) => 440 * 2 ** ((m - 69) / 12);
  function motor() {
    if (!gesto) return null;
    if (!ctx) {
      const Classe = window.AudioContext || window.webkitAudioContext;
      if (!Classe) return null;
      ctx = new Classe();
      saida = ctx.createGain();
      saida.gain.value = ligado ? 1 : 0;
      saida.connect(ctx.destination);
      ruido = ctx.createBuffer(1, ctx.sampleRate / 2, ctx.sampleRate);
      const d = ruido.getChannelData(0);
      for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    }
    // 'suspended' ou 'interrupted' (aba que ficou em segundo plano, ligação no celular): acorda de novo
    if (ctx.state !== 'running') ctx.resume();
    return ctx;
  }
  // uma nota: sobe rápido e some aos poucos; "ate" faz a nota escorregar para outra altura
  function tom(destino, m, quando, dura, tipo, volume, ate) {
    const o = ctx.createOscillator();
    const g = ctx.createGain();
    o.type = tipo;
    o.frequency.setValueAtTime(nota(m), quando);
    if (ate) o.frequency.exponentialRampToValueAtTime(nota(ate), quando + dura);
    g.gain.setValueAtTime(0.0001, quando);
    g.gain.linearRampToValueAtTime(volume, quando + 0.008);
    g.gain.exponentialRampToValueAtTime(0.0001, quando + dura);
    o.connect(g).connect(destino);
    o.start(quando);
    o.stop(quando + dura + 0.03);
  }
  function chiado(destino, quando, dura, volume, corte) {
    const f = ctx.createBufferSource();
    const filtro = ctx.createBiquadFilter();
    const g = ctx.createGain();
    f.buffer = ruido;
    filtro.type = 'highpass';
    filtro.frequency.value = corte;
    g.gain.setValueAtTime(volume, quando);
    g.gain.exponentialRampToValueAtTime(0.0001, quando + dura);
    f.connect(filtro).connect(g).connect(destino);
    f.start(quando, Math.random() * 0.3, dura + 0.02);
  }
  // cada efeito é uma listinha de [nota, quando começa, duração, onda, volume, nota final]
  const EFEITOS = {
    abrir: [[72, 0, 0.07, 'square', 0.05], [79, 0.06, 0.1, 'square', 0.05]],
    fechar: [[76, 0, 0.07, 'square', 0.05], [69, 0.06, 0.1, 'square', 0.05]],
    minimizar: [[79, 0, 0.14, 'triangle', 0.09, 67]],
    maximizar: [[67, 0, 0.14, 'triangle', 0.09, 79]],
    clique: [[84, 0, 0.04, 'square', 0.035]],
    menu: [[76, 0, 0.05, 'square', 0.04], [81, 0.045, 0.07, 'square', 0.04]],
    tema: [[72, 0, 0.07, 'triangle', 0.1], [76, 0.06, 0.07, 'triangle', 0.1], [79, 0.12, 0.12, 'triangle', 0.1]],
    entrar: [[60, 0, 0.16, 'triangle', 0.11], [64, 0.11, 0.16, 'triangle', 0.11], [67, 0.22, 0.16, 'triangle', 0.11], [72, 0.33, 0.5, 'triangle', 0.12], [84, 0.33, 0.4, 'square', 0.025]],
    desligar: [[72, 0, 0.16, 'triangle', 0.11], [67, 0.12, 0.16, 'triangle', 0.11], [64, 0.24, 0.16, 'triangle', 0.11], [60, 0.36, 0.5, 'triangle', 0.12]],
    miau: [[81, 0, 0.09, 'square', 0.045, 88], [88, 0.09, 0.24, 'square', 0.045, 79], [69, 0, 0.09, 'triangle', 0.06, 76], [76, 0.09, 0.24, 'triangle', 0.06, 67]],
    carinho: [[84, 0, 0.06, 'triangle', 0.08], [88, 0.07, 0.06, 'triangle', 0.08], [91, 0.14, 0.14, 'triangle', 0.08]],
    tecla: [[96, 0, 0.018, 'square', 0.012]],
    enter: [[72, 0, 0.05, 'square', 0.035]],
    erro: [[45, 0, 0.16, 'square', 0.05, 41]],
    certo: [[76, 0, 0.06, 'square', 0.04], [79, 0.06, 0.06, 'square', 0.04], [84, 0.12, 0.14, 'square', 0.04]],
    passo: [[67, 0, 0.05, 'square', 0.035]],
    cafe: [[60, 0, 0.3, 'triangle', 0.1, 72]],
    soltar: [[62, 0, 0.06, 'triangle', 0.09, 55]],
  };
  let calado = false;
  return {
    nota, tom, chiado, motor,
    get saida() { return saida; },
    get ligado() { return ligado; },
    tocar(nome) {
      if (calado || !ligado || !motor()) return;
      const agora = ctx.currentTime + 0.005;
      for (const [m, t, d, tipo, v, ate] of EFEITOS[nome]) tom(saida, m, agora + t, d, tipo, v, ate);
      if (nome === 'cafe') chiado(saida, agora, 0.32, 0.03, 3000);
    },
    // faz uma coisa sem os sons que ela dispararia (para não empilhar dois efeitos)
    semSom(fazer) { calado = true; try { fazer(); } finally { calado = false; } },
    trocar() {
      ligado = !ligado;
      try { localStorage.setItem('som', ligado ? '1' : '0'); } catch { /* navegação privada */ }
      if (motor()) saida.gain.setTargetAtTime(ligado ? 1 : 0, ctx.currentTime, 0.02);
      return ligado;
    },
  };
})();
const botaoSom = document.querySelector('.som');
botaoSom.setAttribute('aria-pressed', som.ligado);
botaoSom.addEventListener('click', () => {
  botaoSom.setAttribute('aria-pressed', som.trocar());
  som.tocar('menu');
});
// botões e links que não abrem janela ganham um clique discreto
document.addEventListener('click', (e) => { if (e.target.closest('.botao, .fora a, .idioma, .elo')) som.tocar('clique'); });

// ===== Janelas =====
const mesa = document.querySelector('.mesa');
const icones = document.querySelector('.icones');
const barraDeTarefas = document.querySelector('.abertas');
const janelas = [...document.querySelectorAll('.janela')];
const porId = (id) => janelas.find((j) => j.id === id);
const visitadas = new Set();
let pilha = 10;
let abertasAgora = 0;
let musica;                      // o tocador, montado mais abaixo

const visivel = (j) => j.classList.contains('aberta') && !j.classList.contains('min');
const ativa = () => janelas.filter(visivel).sort((a, b) => b.style.zIndex - a.style.zIndex)[0];

function desenharBarra() {
  const atual = document.querySelector('.janela.ativa');
  barraDeTarefas.replaceChildren(...janelas.filter((j) => j.classList.contains('aberta')).sort((a, b) => a.dataset.ordem - b.dataset.ordem).map((j) => {
    const b = document.createElement('button');
    b.type = 'button';
    b.className = j === atual ? 'ativa' : j.classList.contains('min') ? 'min' : '';
    b.setAttribute('aria-pressed', String(j === atual));
    const img = j.querySelector('.barra img').cloneNode();
    const nome = document.createElement('span');
    nome.textContent = j.querySelector('h2').textContent;
    b.append(img, nome);
    b.addEventListener('click', () => (j === document.querySelector('.janela.ativa') ? minimizar(j) : abrir(j.id)));
    return b;
  }));
}

function focar(j, comTeclado = true) {
  j.style.zIndex = ++pilha;
  janelas.forEach((x) => x.classList.toggle('ativa', x === j));
  if (comTeclado && !j.contains(document.activeElement)) j.focus({ preventScroll: true });
  desenharBarra();
}

function encaixar(j) {
  // nenhuma janela pode ficar com a barra de título fora de alcance
  if (fone.matches || j.classList.contains('max')) return;
  const [L, A] = [mesa.clientWidth, mesa.clientHeight];
  const w = Math.min(j.offsetWidth, L);
  const h = Math.min(j.offsetHeight, A);
  j.style.width = `${w}px`;
  j.style.height = `${h}px`;
  j.style.left = `${limitar(j.offsetLeft, 120 - w, L - 120)}px`;
  j.style.top = `${limitar(j.offsetTop, 0, A - 44)}px`;
}

function posicionar(j) {
  const [L, A] = [mesa.clientWidth, mesa.clientHeight];
  // de preferência ao lado dos ícones; se não couber, no meio da tela
  const borda = icones.getBoundingClientRect().right + 18;
  const livre = L - borda - 14;
  const w = Math.min(Number(j.dataset.l), livre >= 820 ? livre : L - 20);
  let h = Number(j.dataset.a);
  if (!h) {
    // altura "auto": a janela fica do tamanho do que tem dentro
    Object.assign(j.style, { width: `${w}px`, height: 'auto' });
    j.classList.add('medindo');
    h = j.offsetHeight + 1;
    j.classList.remove('medindo');
  }
  h = Math.min(h, A - 20);
  const passo = (abertasAgora % 5) * 30;
  let x = w <= livre ? borda + (livre - w) / 2 : (L - w) / 2;
  let y = (A - h) / 2.4;
  x = limitar(x + passo - 30, 8, Math.max(8, L - w - 14));
  y = limitar(y + passo, 6, Math.max(6, A - h - 14));
  Object.assign(j.style, { left: `${Math.round(x)}px`, top: `${Math.round(y)}px`, width: `${w}px`, height: `${h}px` });
}

function abrir(id, foco = true) {
  const j = porId(id);
  if (!j) return;
  const nova = !j.classList.contains('aberta');
  if (nova || j.classList.contains('min')) som.tocar('abrir');
  if (nova) {
    if (!fone.matches && !j.style.left) posicionar(j);
    j.dataset.ordem = ++abertasAgora;
    j.classList.add('aberta', 'abrindo');
    j.addEventListener('animationend', () => j.classList.remove('abrindo'), { once: true });
    setTimeout(() => j.classList.remove('abrindo'), 400);
  }
  j.classList.remove('min', 'saindo');
  visitadas.add(id);
  raiz.style.setProperty('--lido', (limitar((visitadas.size - 1) / (janelas.length - 1)) * 0.9).toFixed(2));
  focar(j, foco);
  j.dispatchEvent(new CustomEvent('abriu', { detail: { nova } }));
}

function sair(j, classe) {
  const depois = () => {
    j.classList.remove('saindo', 'ativa');
    j.classList.add(...classe.add);
    j.classList.remove(...classe.remove);
    const proxima = ativa();
    if (proxima) focar(proxima, !fone.matches);
    else desenharBarra();
  };
  if (calmo.matches || fone.matches) return depois();
  j.classList.add('saindo');
  setTimeout(depois, 130);
}
const fechar = (j) => { if (fone.matches && j.id === 'sobre') return; som.tocar('fechar'); sair(j, { add: [], remove: ['aberta', 'max', 'min'] }); };
const minimizar = (j) => { som.tocar('minimizar'); sair(j, { add: ['min'], remove: [] }); };
const maximizar = (j) => { som.tocar(j.classList.toggle('max') ? 'maximizar' : 'minimizar'); focar(j); };

// sombra que mostra onde a janela vai encaixar quando é arrastada até uma borda
const fantasma = document.createElement('div');
fantasma.className = 'fantasma';
fantasma.hidden = true;
mesa.append(fantasma);

for (const j of janelas) {
  const barra = j.querySelector('.barra');
  j.setAttribute('role', 'dialog');
  const controles = document.createElement('span');
  controles.className = 'controles';
  for (const [classe, rotulo, acao] of [['c-min', T.min, minimizar], ['c-max', T.max, maximizar], ['c-x', T.fechar, fechar]]) {
    const b = document.createElement('button');
    b.type = 'button';
    b.className = classe;
    b.setAttribute('aria-label', `${rotulo}: ${j.querySelector('h2').textContent}`);
    b.addEventListener('click', (e) => { e.stopPropagation(); acao(j); });
    controles.append(b);
  }
  barra.append(controles);
  const alca = document.createElement('i');
  alca.className = 'alca';
  j.append(alca);

  j.addEventListener('pointerdown', () => { if (!j.classList.contains('ativa')) focar(j, false); }, true);
  barra.addEventListener('dblclick', (e) => { if (!e.target.closest('button') && !fone.matches) maximizar(j); });

  // arrastar pela barra de título e redimensionar pela alça do canto
  const arrastar = (alvo, mover, aoSoltar) => {
    let inicio = null;
    alvo.addEventListener('pointerdown', (e) => {
      if (e.target.closest('button') || fone.matches || j.classList.contains('max') || e.button) return;
      inicio = { x: e.clientX, y: e.clientY, l: j.offsetLeft, t: j.offsetTop, w: j.offsetWidth, h: j.offsetHeight };
      alvo.setPointerCapture(e.pointerId);
      e.preventDefault();
    });
    alvo.addEventListener('pointermove', (e) => { if (inicio) mover(inicio, e.clientX - inicio.x, e.clientY - inicio.y, e); });
    const solta = () => { if (inicio) aoSoltar?.(inicio); inicio = null; };
    alvo.addEventListener('pointerup', solta);
    alvo.addEventListener('pointercancel', solta);
  };
  arrastar(barra, (i, dx, dy, e) => {
    if (!i.mexeu && Math.hypot(dx, dy) < 4) return;
    i.mexeu = true;
    if (j.dataset.antes) {
      // janela encaixada volta ao tamanho que tinha, presa ao ponteiro
      const [w, h] = j.dataset.antes.split(',').map(Number);
      delete j.dataset.antes;
      Object.assign(j.style, { width: `${w}px`, height: `${h}px` });
      Object.assign(i, { w, h, l: e.clientX - w / 2 - dx, t: 0 - dy + Math.max(0, e.clientY - 20) });
    }
    j.style.left = `${limitar(i.l + dx, 120 - i.w, mesa.clientWidth - 120)}px`;
    j.style.top = `${limitar(i.t + dy, 0, mesa.clientHeight - 44)}px`;
    // encostar o ponteiro numa borda mostra onde a janela vai encaixar
    i.lado = e.clientX <= 6 ? 'esq' : e.clientX >= innerWidth - 7 ? 'dir' : e.clientY <= 4 ? 'cima' : '';
    fantasma.dataset.lado = i.lado;
    fantasma.hidden = !i.lado;
    fantasma.style.zIndex = pilha + 1;
  }, (i) => {
    fantasma.hidden = true;
    if (!i.lado) return;
    if (i.lado === 'cima') return maximizar(j);
    j.dataset.antes = `${i.w},${i.h}`;
    const meio = Math.round(mesa.clientWidth / 2);
    Object.assign(j.style, { left: `${i.lado === 'esq' ? 0 : meio}px`, top: '0px', width: `${meio}px`, height: `${mesa.clientHeight}px` });
    som.tocar('maximizar');
  });
  arrastar(alca, (i, dx, dy) => {
    j.style.width = `${limitar(i.w + dx, 320, mesa.clientWidth - i.l)}px`;
    j.style.height = `${limitar(i.h + dy, 220, mesa.clientHeight - i.t)}px`;
  });
}

// qualquer link para uma janela (ícone, menu, terminal) abre a janela em vez de rolar a página
document.addEventListener('click', (e) => {
  const a = e.target.closest('a[href^="#"]');
  if (!a || !porId(a.hash.slice(1))) return;
  e.preventDefault();
  abrir(a.hash.slice(1));
  fecharMenu();
});
addEventListener('resize', () => janelas.filter((j) => j.classList.contains('aberta')).forEach(encaixar));
addEventListener('hashchange', () => { if (porId(location.hash.slice(1))) abrir(location.hash.slice(1)); });
addEventListener('keydown', (e) => {
  if (e.key !== 'Escape' || raiz.classList.contains('partindo')) return;
  if (fecharFlutuantes()) return;
  if (menu.classList.contains('on')) return fecharMenu(true);
  const j = document.querySelector('.janela.ativa');
  if (j && visivel(j)) fechar(j);
});

// ===== Menu =====
const menu = document.querySelector('.menu');
const inicio = document.querySelector('.inicio');
menu.querySelector('.apps').append(...[...icones.querySelectorAll('.icone')].map((a) => {
  const li = document.createElement('li');
  const link = document.createElement('a');
  link.href = a.getAttribute('href');
  const img = a.querySelector('img').cloneNode();
  img.width = 28; img.height = 22; img.className = '';
  link.append(img, a.querySelector('span').textContent);
  li.append(link);
  return li;
}));
function fecharMenu(devolverFoco = false) {
  menu.classList.remove('on');
  inicio.setAttribute('aria-expanded', 'false');
  if (devolverFoco) inicio.focus();
}
inicio.addEventListener('click', () => {
  const abre = !menu.classList.contains('on');
  som.tocar('menu');
  menu.classList.toggle('on', abre);
  inicio.setAttribute('aria-expanded', String(abre));
  if (abre) menu.querySelector('a').focus({ preventScroll: true });
});
document.addEventListener('pointerdown', (e) => { if (!e.target.closest('.menu, .inicio')) fecharMenu(); });

// ===== Relógio =====
const relogio = document.querySelector('.relogio');
const lingua = en ? 'en-US' : 'pt-BR';
function horas() {
  const agora = new Date();
  relogio.dateTime = agora.toISOString();
  relogio.innerHTML = `<span>${agora.toLocaleTimeString(lingua, { hour: '2-digit', minute: '2-digit' })}</span><span>${agora.toLocaleDateString(lingua, { day: '2-digit', month: '2-digit', year: 'numeric' })}</span>`;
}
horas();
setInterval(horas, 15000);

// ===== Ligar e desligar =====
const ligado = () => { try { sessionStorage.setItem('ligado', '1'); } catch { /* navegação privada */ } };
let relogioDaPartida;
function entrar() {
  clearTimeout(relogioDaPartida);
  raiz.classList.remove('partindo', 'login', 'espera');
  ligado();
  som.semSom(() => { if (!fone.matches && !ativa()) abrir('sobre'); });
  som.tocar('entrar');
}
function telaDeEntrada(esperar) {
  raiz.classList.add('partindo', 'login');
  raiz.classList.toggle('espera', esperar);
  if (esperar) document.querySelector('.entrar').focus();
  else relogioDaPartida = setTimeout(entrar, 1500);
}
document.querySelector('.entrar').addEventListener('click', (e) => { e.stopPropagation(); entrar(); });
document.querySelector('.ligando').addEventListener('click', () => {
  if (!raiz.classList.contains('login')) { clearTimeout(relogioDaPartida); telaDeEntrada(false); } else if (!raiz.classList.contains('espera')) entrar();
});
addEventListener('keydown', (e) => {
  if (!raiz.classList.contains('partindo') || !['Enter', ' ', 'Escape'].includes(e.key)) return;
  e.preventDefault();
  if (raiz.classList.contains('login')) entrar(); else { clearTimeout(relogioDaPartida); telaDeEntrada(false); }
});
document.querySelector('.desligar').addEventListener('click', () => {
  som.semSom(() => fecharMenu());
  som.tocar('desligar');
  musica.parar();
  fecharFlutuantes();
  janelas.forEach((j) => { j.classList.remove('aberta', 'min', 'max', 'ativa'); j.removeAttribute('style'); delete j.dataset.antes; });
  abertasAgora = 0;
  desenharBarra();
  telaDeEntrada(true);
});

// ===== Corações: carinho no gato da sala e no gato que passeia =====
function coracoes(onde, x, y) {
  for (let i = 0; i < 3; i++) {
    const amor = document.createElement('i');
    amor.className = 'amor';
    amor.style.cssText = `left:${x + (i - 1) * 26}px;top:${y}px;--dx:${(i - 1) * 34}px;animation-delay:${i * 90}ms`;
    amor.addEventListener('animationend', () => amor.remove());
    onde.append(amor);
    setTimeout(() => amor.remove(), 2000);
  }
}
const carinho = document.querySelector('.carinho');
carinho.addEventListener('click', (e) => {
  const c = carinho.getBoundingClientRect();
  const doTeclado = !e.clientX && !e.clientY;
  som.tocar('carinho');
  coracoes(carinho.parentElement, carinho.offsetLeft + (doTeclado ? c.width / 2 : e.clientX - c.left), carinho.offsetTop + (doTeclado ? c.height * 0.2 : e.clientY - c.top));
});
const passeio = document.querySelector('.passeio');
const gato = passeio.querySelector('.gato');
const falas = en ? ['meow!', 'purrr…', 'more, please', 'best visitor today', 'purrr… purrr…'] : ['miau!', 'prrr…', 'mais um pouco', 'melhor visita do dia', 'prrr… prrr…'];
let carinhos = 0;
let depoisDoCarinho;
// Carinho no gato que passeia: ele para, fecha os olhos, balança o rabo e responde
function fazerCarinho(x, y) {
  const p = passeio.getBoundingClientRect();
  const g = gato.getBoundingClientRect();
  coracoes(passeio, (x ?? g.left + g.width * 0.7) - p.left, (y ?? g.top + g.height * 0.3) - p.top);
  const dormia = gato.classList.contains('dormindo');
  acordar();
  gato.classList.add('feliz');
  som.tocar('miau');
  gato.querySelector('.balao')?.remove();
  const balao = document.createElement('b');
  balao.className = 'balao';
  balao.textContent = dormia ? (en ? 'huh? meow…' : 'hã? miau…') : falas[carinhos++ % falas.length];
  gato.append(balao);
  clearTimeout(depoisDoCarinho);
  depoisDoCarinho = setTimeout(() => { balao.remove(); gato.classList.remove('feliz'); }, 2400);
}
gato.addEventListener('click', (e) => fazerCarinho(e.clientX, e.clientY));
// Sem ninguém mexer em nada por um tempo, o gato para e cochila; um clique nele acorda
const zzz = document.createElement('b');
zzz.className = 'zzz';
zzz.innerHTML = '<i>z</i><i>z</i><i>z</i>';
let sono, soneca;
let ultimoSinal = 0;
function acordar() {
  clearTimeout(soneca);
  gato.classList.remove('dormindo');
  zzz.remove();
  vigiar();
}
function vigiar() {
  clearTimeout(sono);
  if (calmo.matches) return;
  sono = setTimeout(() => {
    if (document.hidden || gato.classList.contains('feliz') || raiz.classList.contains('partindo')) return vigiar();
    gato.classList.add('dormindo');
    gato.append(zzz);
    soneca = setTimeout(acordar, 40000);
  }, 45000);
}
for (const tipo of ['pointerdown', 'keydown', 'pointermove', 'wheel']) {
  addEventListener(tipo, () => {
    // mexer no site adia o cochilo, mas não acorda o gato que já dormiu
    if (Date.now() - ultimoSinal < 2000) return;
    ultimoSinal = Date.now();
    if (!gato.classList.contains('dormindo')) vigiar();
  }, { passive: true });
}
vigiar();

// ===== Os blocos da automação podem ser arrastados, e os fios acompanham =====
const liga = ([x1, y1], [x2, y2]) => {
  const k = Math.max(26, Math.abs(x2 - x1) * 0.5);
  return `M${x1} ${y1}C${x1 + k} ${y1} ${x2 - k} ${y2} ${x2} ${y2}`;
};
const disparos = [];
for (const svg of document.querySelectorAll('.ligacao')) {
  const { comeco, saida, raio } = svg.dataset;
  const r = Number(raio);
  const fimDoFio = saida.split(' ').map(Number);
  const desce = svg.classList.contains('estreita');
  const [, , largura, altura] = svg.getAttribute('viewBox').split(' ').map(Number);
  const blocos = [...svg.querySelectorAll('.bloco')];
  const pos = blocos.map((b) => b.getAttribute('transform').match(/-?[\d.]+/g).map(Number));

  const redesenhar = () => {
    blocos.forEach((b, i) => b.setAttribute('transform', `translate(${pos[i].join(' ')})`));
    const [x0, y0] = pos[0];
    const trechos = [`${comeco} ${x0 - r - 60} ${y0} ${x0 - r} ${y0}`];
    for (let i = 0; i < blocos.length; i++) {
      const [x, y] = [pos[i][0] + r, pos[i][1]];
      if (pos[i + 1]) trechos.push(liga([x, y], [pos[i + 1][0] - r, pos[i + 1][1]]));
      else if (desce) trechos.push(`M${x} ${y}C${x + 24} ${y} ${fimDoFio[0]} ${y + 20} ${fimDoFio.join(' ')}`);
      else trechos.push(liga([x, y], fimDoFio));
    }
    trechos.forEach((d, i) => svg.querySelectorAll(`.b${i}`).forEach((p) => p.setAttribute('d', d)));
  };
  // Clicar no gatilho dispara a automação na hora: o pulso corre os fios e o notebook responde
  let volta;
  const rodar = () => {
    const pulsos = svg.getAnimations({ subtree: true }).filter((a) => /^[pnk]\d$/.test(a.animationName));
    pulsos.forEach((a) => { a.currentTime = 150; a.playbackRate = 2.6; });
    clearTimeout(volta);
    volta = setTimeout(() => {
      pulsos.forEach((a) => { a.playbackRate = 1; });
      const feito = document.createElement('i');
      feito.className = 'feito';
      feito.addEventListener('animationend', () => feito.remove());
      document.querySelector('.sala').append(feito);
      setTimeout(() => feito.remove(), 2600);
    }, pulsos.length ? 2200 : 0);
  };
  disparos.push(() => { if (svg.getClientRects().length) rodar(); });
  blocos.forEach((bloco, i) => {
    let pega = null;
    let moveu = false;
    const ponto = (e) => new DOMPoint(e.clientX, e.clientY).matrixTransform(svg.getScreenCTM().inverse());
    bloco.addEventListener('pointerdown', (e) => {
      const p = ponto(e);
      pega = [p.x - pos[i][0], p.y - pos[i][1]];
      moveu = false;
      bloco.setPointerCapture(e.pointerId);
      e.preventDefault();
    });
    bloco.addEventListener('pointermove', (e) => {
      if (!pega) return;
      const p = ponto(e);
      const novo = [Math.round(limitar(p.x - pega[0], r + 8, largura - r - 40)), Math.round(limitar(p.y - pega[1], r + 4, altura - r - 26))];
      if (!moveu && Math.hypot(novo[0] - pos[i][0], novo[1] - pos[i][1]) < 4) return;
      moveu = true;
      pos[i] = novo;
      redesenhar();
    });
    const solta = () => { pega = null; };
    bloco.addEventListener('pointerup', () => { if (pega && !moveu && i === 0) rodar(); solta(); });
    bloco.addEventListener('pointercancel', solta);
  });
}

// ===== Terminal =====
{
  const janela = porId('terminal');
  const tela = janela.querySelector('.term');
  const form = janela.querySelector('.linha');
  const campo = form.querySelector('input');
  const historia = [];
  let lugar = 0;
  const dizer = (texto, classe = '') => {
    const p = document.createElement('p');
    p.className = classe;
    p.textContent = texto;
    tela.append(p);
    tela.scrollTop = tela.scrollHeight;
  };
  const M = en ? {
    ola: ['gatOS 1.0, Wilkens\'s terminal.', 'Type "help" and press Enter.'],
    ajuda: 'Commands:\n  about        who I am, in a few lines\n  experience   open my work history\n  projects     open the websites I built\n  skills       open what I work with\n  education    open degrees and courses\n  contact      open the ways to reach me\n  resume       download the PDF\n  run          fire the automation\n  music        play the playlist (stop to pause)\n  game         open Bug Hunt\n  date         what day is it\n  coffee       brew a fresh one\n  cat          call the cat\n  theme        switch light and dark\n  clear        clean the screen\n  exit         close the terminal',
    ficha: [['Role', 'IT Analyst at Fama Soluções'], ['Where', 'Ceará, Brazil'], ['Focus', 'infrastructure, networks, security and automation'], ['Stack', 'Windows Server, Linux, Sophos, Zabbix, Python, n8n'], ['Since', '2023 in IT, building websites since 2022']],
    abrindo: (n) => `Opening ${n}…`, musica: 'Playing the playlist. Type "stop" to pause.', parou: 'Music paused.', baixando: 'Downloading the resume in PDF…', tema: 'Theme switched.',
    cafe: '   ( (\n    ) )\n  ........\n  |      |]\n  \\      /\n   `----\'\nFresh coffee. Back to work.', gato: 'Meow. (the cat is the one walking along the taskbar, click it)',
    rodar: ['[trigger] fired', '[script]  running…', '[routine] done. Look at the laptop in "About me".'], nada: (c) => `command not found: ${c}. Type "help".`, tchau: 'See you.',
  } : {
    ola: ['gatOS 1.0, terminal do Wilkens.', 'Digite "ajuda" e aperte Enter.'],
    ajuda: 'Comandos:\n  sobre        quem sou eu, em poucas linhas\n  experiencia  abre por onde passei\n  projetos     abre os sites que fiz\n  habilidades  abre com o que trabalho\n  formacao     abre cursos e certificados\n  contato      abre as formas de falar comigo\n  curriculo    baixa o PDF\n  rodar        dispara a automação\n  musica       toca a playlist (parar para pausar)\n  jogo         abre o Caça-bugs\n  data         que dia é hoje\n  cafe         passa um café novo\n  gato         chama o gato\n  tema         troca claro e escuro\n  limpar       limpa a tela\n  sair         fecha o terminal',
    ficha: [['Cargo', 'Analista de TI na Fama Soluções'], ['Onde', 'Ceará, Brasil'], ['Foco', 'infraestrutura, redes, segurança e automação'], ['Usa', 'Windows Server, Linux, Sophos, Zabbix, Python, n8n'], ['Desde', '2023 na TI, fazendo sites desde 2022']],
    abrindo: (n) => `Abrindo ${n}…`, musica: 'Tocando a playlist. Digite "parar" para pausar.', parou: 'Música pausada.', baixando: 'Baixando o currículo em PDF…', tema: 'Tema trocado.',
    cafe: '   ( (\n    ) )\n  ........\n  |      |]\n  \\      /\n   `----\'\nCafé passado. De volta ao trabalho.', gato: 'Miau. (o gato é aquele passeando em cima da barra de tarefas, clique nele)',
    rodar: ['[gatilho] disparou', '[script]  executando…', '[rotina]  feito. Olhe o notebook em "Sobre mim".'], nada: (c) => `comando não encontrado: ${c}. Digite "ajuda".`, tchau: 'Até mais.',
  };
  const janelaDe = { sobre: 'sobre', about: 'sobre', experiencia: 'experiencia', experience: 'experiencia', projetos: 'projetos', projects: 'projetos', habilidades: 'habilidades', skills: 'habilidades', formacao: 'formacao', education: 'formacao', contato: 'contato', contact: 'contato', jogo: 'jogo', jogar: 'jogo', game: 'jogo' };  // música tem comando próprio, porque já sai tocando
  const gatinho = [' /\\_/\\', '( o.o )', ' > ^ <'];
  const sobreMim = () => {
    if (tela.clientWidth < 620) return [...gatinho, 'wilkens@gatos', '', ...M.ficha.map(([k, v]) => `${k}: ${v}`)].join('\n');
    return [['', 'wilkens@gatos'], ['', '-------------'], ...M.ficha].map(([k, v], i) => `${(gatinho[i] ?? '').padEnd(10)}${k ? `${k}:`.padEnd(8) : ''}${v}`).join('\n');
  };
  const semAcento = (s) => s.normalize('NFD').replace(/[̀-ͯ]/g, '');
  function executar(bruto) {
    const c = semAcento(bruto.trim().toLowerCase()).replace(/^(abrir|open|cd|\.\/)\s*/, '');
    dizer(`wilkens@gatos:~$ ${bruto}`, 'eco');
    if (!c) return;
    if (['ajuda', 'help', '?', 'ls'].includes(c)) dizer(M.ajuda);
    else if (c === 'sobre' || c === 'about' || c === 'whoami' || c === 'neofetch') dizer(sobreMim(), 'cor');
    else if (['musica', 'music', 'tocar', 'play'].includes(c)) { dizer(M.musica, 'ok'); abrir('musica', false); focar(janela, false); musica.tocar(); }
    else if (['data', 'date', 'hoje', 'today', 'calendario', 'calendar'].includes(c)) dizer(new Date().toLocaleDateString(lingua, { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' }), 'cor');
    else if (['parar', 'stop', 'pause'].includes(c)) { musica.parar(); dizer(M.parou); }
    else if (janelaDe[c]) { dizer(M.abrindo(porId(janelaDe[c]).querySelector('h2').textContent), 'ok'); setTimeout(() => abrir(janelaDe[c]), 350); }
    else if (['curriculo', 'resume', 'cv', 'pdf'].includes(c)) { dizer(M.baixando, 'ok'); porId('curriculo').querySelector('a[download]').click(); }
    else if (['rodar', 'run'].includes(c)) {
      M.rodar.forEach((linha, i) => setTimeout(() => { dizer(linha, i === 2 ? 'ok' : ''); som.tocar(i === 2 ? 'certo' : 'passo'); }, i * 700));
      // a sala aparece atrás, e o terminal continua na frente para mostrar o resultado
      if (!fone.matches) { abrir('sobre', false); focar(janela, false); }
      setTimeout(() => disparos.forEach((f) => f()), 300);
    }
    else if (['cafe', 'coffee'].includes(c)) { dizer(M.cafe, 'cor'); som.tocar('cafe'); raiz.style.setProperty('--lido', '0'); visitadas.clear(); }
    else if (['gato', 'cat', 'miau', 'meow'].includes(c)) { dizer(M.gato); fazerCarinho(); }
    else if (['tema', 'theme'].includes(c)) { trocarTema(botaoTema); dizer(M.tema, 'ok'); }
    else if (['limpar', 'clear', 'cls'].includes(c)) tela.replaceChildren();
    else if (['sair', 'exit', 'quit'].includes(c)) { dizer(M.tchau); setTimeout(() => fechar(janela), 400); }
    else { dizer(M.nada(c), 'ops'); som.tocar('erro'); }
  }
  form.addEventListener('submit', (e) => {
    e.preventDefault();
    const texto = campo.value;
    campo.value = '';
    som.tocar('enter');
    if (texto.trim()) { historia.push(texto); lugar = historia.length; }
    executar(texto);
  });
  campo.addEventListener('keydown', (e) => {
    if (e.key.length === 1) som.tocar('tecla');
    if (e.key !== 'ArrowUp' && e.key !== 'ArrowDown') return;
    e.preventDefault();
    lugar = limitar(lugar + (e.key === 'ArrowUp' ? -1 : 1), 0, historia.length);
    campo.value = historia[lugar] ?? '';
  });
  janela.querySelector('.corpo').addEventListener('click', () => { if (!String(getSelection())) campo.focus({ preventScroll: true }); });
  janela.addEventListener('abriu', (e) => {
    if (e.detail.nova && !tela.childElementCount) { M.ola.forEach((l) => dizer(l)); executar(en ? 'about' : 'sobre'); }
    if (!fone.matches) setTimeout(() => campo.focus({ preventScroll: true }), 60);
  });
}

// ===== Música: três faixas em 8 bits, tocadas nota a nota pelo próprio site =====
{
  const janela = porId('musica');
  const botoes = [...janela.querySelectorAll('.faixas button')];
  const tocar = janela.querySelector('.tocar');
  const nome = janela.querySelector('.nome-faixa');
  const volume = janela.querySelector('.volume input');
  const visor = janela.querySelector('.barras');
  const aviso = document.querySelector('.ouvindo');
  for (let i = 0; i < 14; i++) visor.append(document.createElement('i'));
  const colunas = [...visor.children];
  // acordes: [nota do baixo, notas do acorde]; melodia: 8 notas por compasso (0 = silêncio)
  const FAIXAS = [
    { bpm: 84, acordes: [[48, [60, 64, 67, 71]], [45, [57, 60, 64, 67]], [41, [57, 60, 65, 69]], [43, [59, 62, 65, 67]]],
      arp: [0, -1, 1, -1, 2, -1, 3, -1, 2, -1, 1, -1, 2, -1, 1, -1], bumbo: [0, 8], prato: [4, 12], solo: 'triangle',
      melodia: [[76, 0, 79, 0, 76, 74, 72, 0], [69, 0, 72, 0, 76, 0, 74, 72], [69, 0, 72, 0, 77, 76, 72, 0], [74, 0, 71, 0, 74, 0, 79, 0],
        [79, 0, 76, 0, 72, 0, 76, 79], [81, 0, 79, 76, 0, 72, 0, 0], [77, 0, 81, 0, 79, 77, 76, 0], [74, 0, 76, 74, 71, 0, 0, 0]] },
    { bpm: 116, acordes: [[45, [57, 60, 64]], [41, [57, 60, 65]], [48, [60, 64, 67]], [43, [59, 62, 67]]],
      arp: [0, 1, 2, 1, 0, 1, 2, 1, 0, 1, 2, 1, 0, 1, 2, 1], bumbo: [0, 4, 8, 12], prato: [2, 6, 10, 14], solo: 'square',
      melodia: [[69, 72, 76, 0, 81, 0, 76, 0], [77, 0, 72, 0, 69, 72, 77, 0], [76, 0, 79, 0, 84, 0, 79, 76], [74, 0, 79, 0, 83, 81, 79, 0],
        [81, 0, 0, 76, 0, 72, 76, 0], [77, 81, 0, 84, 0, 81, 77, 0], [79, 0, 76, 0, 72, 0, 76, 79], [83, 0, 79, 0, 74, 0, 0, 0]] },
    { bpm: 68, acordes: [[50, [57, 60, 62, 65]], [46, [58, 62, 65, 69]], [43, [58, 62, 65, 67]], [45, [57, 61, 64, 67]]],
      arp: [0, -1, -1, 1, -1, -1, 2, -1, 3, -1, -1, 2, -1, -1, 1, -1], bumbo: [0], prato: [8], solo: 'triangle',
      melodia: [[77, 0, 0, 81, 0, 0, 76, 0], [74, 0, 0, 77, 0, 81, 0, 0], [70, 0, 74, 0, 79, 0, 77, 0], [76, 0, 0, 73, 0, 0, 69, 0],
        [81, 0, 0, 77, 0, 74, 0, 0], [82, 0, 81, 0, 77, 0, 74, 0], [79, 0, 0, 82, 0, 81, 79, 0], [76, 0, 0, 0, 73, 0, 0, 0]] },
    { bpm: 126, acordes: [[43, [59, 62, 67]], [40, [59, 64, 67]], [48, [60, 64, 67]], [50, [57, 62, 66]]],
      arp: [0, -1, 1, 2, -1, 1, 0, -1, 2, -1, 1, 2, -1, 1, 0, -1], bumbo: [0, 6, 8, 14], prato: [4, 12], solo: 'square',
      melodia: [[74, 0, 79, 0, 83, 0, 79, 74], [76, 0, 79, 0, 76, 0, 71, 0], [72, 76, 79, 0, 84, 0, 79, 0], [78, 0, 81, 0, 78, 74, 0, 0],
        [79, 0, 83, 79, 0, 74, 79, 0], [76, 0, 71, 0, 76, 79, 83, 0], [84, 0, 79, 0, 76, 0, 72, 76], [74, 0, 78, 0, 81, 0, 0, 0]] },
    { bpm: 76, acordes: [[41, [57, 60, 65]], [50, [57, 62, 65]], [46, [58, 62, 65]], [48, [55, 60, 64]]],
      arp: [0, -1, 1, -1, 2, -1, 1, -1, 0, -1, 1, -1, 2, -1, 1, -1], bumbo: [0, 10], prato: [4, 12], solo: 'triangle',
      melodia: [[72, 0, 77, 0, 81, 0, 77, 0], [74, 0, 0, 77, 0, 74, 0, 69], [70, 0, 74, 0, 77, 0, 74, 70], [72, 0, 76, 0, 79, 0, 0, 0],
        [81, 0, 79, 77, 0, 72, 0, 0], [77, 0, 74, 0, 69, 0, 74, 0], [74, 0, 77, 0, 82, 0, 81, 77], [76, 0, 0, 72, 0, 0, 0, 0]] },
    { bpm: 104, acordes: [[50, [57, 62, 66]], [47, [59, 62, 66]], [43, [59, 62, 67]], [45, [57, 61, 64]]],
      arp: [0, -1, 2, -1, 1, -1, 2, -1, 0, -1, 2, -1, 1, -1, 2, -1], bumbo: [0, 8, 10], prato: [4, 12, 14], solo: 'square',
      melodia: [[74, 78, 81, 0, 78, 74, 0, 69], [71, 74, 78, 0, 74, 71, 0, 0], [79, 0, 83, 79, 0, 74, 71, 0], [73, 76, 81, 0, 85, 0, 81, 0],
        [86, 0, 81, 78, 0, 74, 78, 0], [83, 0, 78, 0, 74, 0, 78, 83], [79, 83, 0, 79, 74, 0, 71, 74], [76, 0, 73, 0, 69, 0, 0, 0]] },
  ];
  const VOLTAS = 3;            // cada faixa dá três voltas (a primeira sem bateria, a última mais aguda) e passa para a próxima
  let atual = 0;
  let ligada = false;
  let grupo, medidor, relogio, proximo, passo, quadro;

  function agendar() {
    const ctx = som.motor();
    const f = FAIXAS[atual];
    const dura = 60 / f.bpm / 4;                       // um passo = um quarto de tempo
    // se o navegador travou por um instante, retoma daqui em vez de despejar as notas atrasadas de uma vez
    if (proximo < ctx.currentTime) proximo = ctx.currentTime + 0.05;
    while (proximo < ctx.currentTime + 1.4) {          // folga grande: continua tocando com a aba em segundo plano
      const total = f.melodia.length * 16;
      if (passo >= total * VOLTAS) { trocarFaixa(atual + 1, proximo); return; }
      const compasso = Math.floor(passo / 16) % f.melodia.length;
      const p = passo % 16;
      const volta = Math.floor(passo / total);
      const [baixo, acorde] = f.acordes[compasso % f.acordes.length];
      const t = proximo;
      if (p % 8 === 0) som.tom(grupo, baixo, t, dura * 7, 'triangle', 0.2);
      if (f.arp[p] >= 0) som.tom(grupo, acorde[f.arp[p] % acorde.length] + (volta === 2 ? 12 : 0), t, dura * 1.8, 'square', 0.028);
      const m = p % 2 === 0 ? f.melodia[compasso][p / 2] : 0;
      if (m) {
        let segura = 2;                                // a nota dura até a próxima nota da melodia
        while (p / 2 + segura / 2 < 8 && !f.melodia[compasso][p / 2 + segura / 2] && segura < 8) segura += 2;
        som.tom(grupo, m, t, dura * segura * 0.95, f.solo, f.solo === 'square' ? 0.05 : 0.13);
      }
      if (volta && f.bumbo.includes(p)) som.tom(grupo, 52, t, 0.13, 'sine', 0.26, 33);
      if (volta && f.prato.includes(p)) som.chiado(grupo, t, 0.05, 0.035, 6000);
      proximo += dura;
      passo++;
    }
  }
  function desenhar() {
    botoes.forEach((b, i) => { b.classList.toggle('atual', i === atual); b.classList.toggle('tocando-agora', ligada && i === atual); });
    nome.textContent = botoes[atual].textContent;
    tocar.setAttribute('aria-pressed', ligada);
    aviso.hidden = !ligada;
  }
  function mexerBarras() {
    quadro = requestAnimationFrame(mexerBarras);
    if (!medidor || !visivel(janela)) return;
    const dados = new Uint8Array(medidor.frequencyBinCount);
    medidor.getByteFrequencyData(dados);
    // cada coluna cobre uma fatia do grave ao agudo, mais larga conforme sobe
    colunas.forEach((c, i) => {
      const de = Math.round(44 ** (i / 14));
      const ate = Math.max(de + 1, Math.round(44 ** ((i + 1) / 14)));
      let pico = 0;
      for (let k = de; k < ate; k++) pico = Math.max(pico, dados[k]);
      c.style.height = `${4 + Math.round((pico / 255) ** 2 * 14) * 4}px`;
    });
  }
  function parar() {
    if (!ligada) return;
    ligada = false;
    clearInterval(relogio);
    cancelAnimationFrame(quadro);
    const ctx = som.motor();
    const velho = grupo;
    // as notas já agendadas morrem junto com o grupo antigo
    velho.gain.setTargetAtTime(0, ctx.currentTime, 0.03);
    setTimeout(() => velho.disconnect(), 300);
    colunas.forEach((c) => { c.style.height = ''; });
    desenhar();
  }
  function comecar() {
    const ctx = som.motor();
    if (!ctx) return;
    if (ligada) parar();
    grupo = ctx.createGain();
    grupo.gain.value = (volume.value / 100) ** 1.5;
    const filtro = ctx.createBiquadFilter();           // tira o brilho áspero das ondas quadradas
    filtro.type = 'lowpass';
    filtro.frequency.value = 3800;
    medidor = ctx.createAnalyser();
    medidor.fftSize = 512;
    medidor.smoothingTimeConstant = 0.55;
    grupo.connect(filtro).connect(medidor).connect(som.saida);
    ligada = true;
    passo = 0;
    proximo = ctx.currentTime + 0.08;
    agendar();
    relogio = setInterval(agendar, 200);
    if (!calmo.matches) mexerBarras();
    desenhar();
  }
  // troca de faixa; no fim de uma faixa a seguinte entra no tempo certo, sem buraco
  function trocarFaixa(i, emenda) {
    atual = (i + FAIXAS.length) % FAIXAS.length;
    if (emenda && ligada) {
      passo = 0;
      proximo = emenda + 0.4;
      // o nome só muda na tela quando a faixa nova começa a soar
      const esta = grupo;
      setTimeout(() => { if (ligada && grupo === esta) desenhar(); }, (proximo - som.motor().currentTime) * 1000);
      return;
    }
    if (ligada) comecar(); else desenhar();
  }
  tocar.addEventListener('click', () => { if (ligada) parar(); else comecar(); });
  janela.querySelector('.anterior').addEventListener('click', () => trocarFaixa(atual - 1));
  janela.querySelector('.proxima').addEventListener('click', () => trocarFaixa(atual + 1));
  botoes.forEach((b, i) => b.addEventListener('click', () => { atual = i; comecar(); }));
  volume.addEventListener('input', () => { if (ligada) grupo.gain.setTargetAtTime((volume.value / 100) ** 1.5, som.motor().currentTime, 0.02); });
  musica = { tocar: comecar, parar, ligada: () => ligada };
  desenhar();
}

// ===== Caça-bugs: um joguinho de 30 segundos =====
{
  const janela = porId('jogo');
  const campo = janela.querySelector('.campo');
  const [pontosEl, tempoEl, recordeEl] = ['.pontos', '.tempo', '.recorde'].map((s) => janela.querySelector(s));
  const recado = janela.querySelector('.recado');
  const botao = janela.querySelector('.jogar');
  const J = en
    ? { casa: 'Slot', regra: recado.textContent, valendo: 'Go! The bugs run away faster near the end.', gato: 'That was the cat! Minus 2 bugs.', denovo: 'Play again',
      fim: (n) => `Time is up. You fixed ${n} ${n === 1 ? 'bug' : 'bugs'}.`, novo: (n) => `New record: ${n} bugs fixed!` }
    : { casa: 'Casa', regra: recado.textContent, valendo: 'Valendo! Perto do fim os bugs fogem mais rápido.', gato: 'Era o gato! Menos 2 bugs.', denovo: 'Jogar de novo',
      fim: (n) => `Acabou o tempo. Você corrigiu ${n} ${n === 1 ? 'bug' : 'bugs'}.`, novo: (n) => `Recorde novo: ${n} bugs corrigidos!` };
  const casas = [];
  for (let i = 0; i < 12; i++) {
    const c = document.createElement('button');
    c.type = 'button';
    c.className = 'toca';
    c.setAttribute('aria-label', `${J.casa} ${i + 1}`);
    campo.append(c);
    casas.push(c);
  }
  let pontos = 0;
  let resta = 0;
  let recorde = 0;
  let relogio, proximoBicho;
  try { recorde = Number(localStorage.getItem('bugs')) || 0; } catch { /* navegação privada */ }
  recordeEl.textContent = recorde;
  const limpar = (c) => { clearTimeout(c.some); c.classList.remove('bug', 'amigo'); };
  const parar = () => {
    clearInterval(relogio);
    clearTimeout(proximoBicho);
    resta = 0;
    casas.forEach(limpar);
    botao.disabled = false;
    janela.classList.remove('jogando');
  };
  function soltar() {
    if (!resta) return;
    const livres = casas.filter((c) => !c.classList.contains('bug') && !c.classList.contains('amigo'));
    const c = livres[Math.floor(Math.random() * livres.length)];
    if (c) {
      const gato = Math.random() < 0.16;
      c.classList.add(gato ? 'amigo' : 'bug');
      // quanto mais perto do fim, menos tempo o bug fica na tela
      c.some = setTimeout(() => limpar(c), gato ? 1100 : 640 + resta * 14);
    }
    proximoBicho = setTimeout(soltar, 240 + Math.random() * 300 + resta * 9);
  }
  function fim() {
    parar();
    const novo = pontos > recorde;
    if (novo) {
      recorde = pontos;
      recordeEl.textContent = recorde;
      try { localStorage.setItem('bugs', String(recorde)); } catch { /* navegação privada */ }
    }
    recado.textContent = novo ? J.novo(pontos) : J.fim(pontos);
    som.tocar(novo ? 'entrar' : 'certo');
    botao.textContent = J.denovo;
  }
  botao.addEventListener('click', () => {
    pontos = 0;
    resta = 30;
    pontosEl.textContent = '0';
    tempoEl.textContent = '30';
    recado.textContent = J.valendo;
    botao.disabled = true;
    janela.classList.add('jogando');
    relogio = setInterval(() => {
      // fechar a janela ou desligar no meio da partida encerra o jogo sem alarde
      if (!janela.classList.contains('aberta')) { parar(); recado.textContent = J.regra; tempoEl.textContent = '30'; return; }
      resta--;
      tempoEl.textContent = String(resta);
      if (resta <= 0) fim();
    }, 1000);
    soltar();
  });
  campo.addEventListener('click', (e) => {
    const c = e.target.closest('.toca');
    if (!c || !resta) return;
    if (c.classList.contains('bug')) {
      limpar(c);
      c.classList.add('pego');
      setTimeout(() => c.classList.remove('pego'), 200);
      pontos++;
      som.tocar('passo');
    } else if (c.classList.contains('amigo')) {
      limpar(c);
      pontos = Math.max(0, pontos - 2);
      recado.textContent = J.gato;
      som.tocar('miau');
    } else return som.tocar('tecla');
    pontosEl.textContent = String(pontos);
  });
}

// ===== Calendário: abre ao clicar no relógio =====
const agenda = document.querySelector('.agenda');
const botaoHora = document.querySelector('.hora');
{
  let mes;
  const desenhar = () => {
    const hoje = new Date();
    const [ano, m] = [mes.getFullYear(), mes.getMonth()];
    const no = (tag, texto, classe) => { const el = document.createElement(tag); el.textContent = texto; if (classe) el.className = classe; return el; };
    const topo = document.createElement('header');
    const passo = (seta, rotulo, quanto) => {
      const b = no('button', seta);
      b.type = 'button';
      b.setAttribute('aria-label', rotulo);
      b.addEventListener('click', () => { mes = new Date(ano, m + quanto, 1); som.tocar('clique'); desenhar(); agenda.querySelectorAll('header button')[quanto < 0 ? 0 : 1].focus(); });
      return b;
    };
    topo.append(passo('<', en ? 'Previous month' : 'Mês anterior', -1), no('strong', mes.toLocaleDateString(lingua, { month: 'long', year: 'numeric' })), passo('>', en ? 'Next month' : 'Próximo mês', 1));
    const dias = no('div', '', 'dias');
    // 1º de janeiro de 2023 caiu num domingo: serve para tirar as iniciais dos dias da semana
    for (let d = 1; d <= 7; d++) dias.append(no('b', new Date(2023, 0, d).toLocaleDateString(lingua, { weekday: 'narrow' })));
    for (let v = new Date(ano, m, 1).getDay(); v > 0; v--) dias.append(no('span', ''));
    const ultimo = new Date(ano, m + 1, 0).getDate();
    for (let d = 1; d <= ultimo; d++) dias.append(no('span', d, ano === hoje.getFullYear() && m === hoje.getMonth() && d === hoje.getDate() ? 'hoje' : ''));
    agenda.replaceChildren(topo, dias, no('footer', hoje.toLocaleDateString(lingua, { weekday: 'long', day: 'numeric', month: 'long' })));
  };
  botaoHora.addEventListener('click', () => {
    const abre = agenda.hidden;
    som.tocar('menu');
    if (abre) { mes = new Date(); desenhar(); }
    agenda.hidden = !abre;
    botaoHora.setAttribute('aria-expanded', String(abre));
  });
}

// ===== Botão direito na área de trabalho =====
const contexto = document.querySelector('.contexto');
function organizar() {
  // janelas em escadinha, a da frente por último
  const borda = icones.getBoundingClientRect().right + 18;
  janelas.filter(visivel).sort((a, b) => a.style.zIndex - b.style.zIndex).forEach((j, k) => {
    j.classList.remove('max');
    delete j.dataset.antes;
    if (!j.dataset.a) { j.style.height = ''; }
    posicionar(j);
    j.style.left = `${borda + k * 36}px`;
    j.style.top = `${10 + k * 36}px`;
    encaixar(j);
  });
  som.tocar('maximizar');
}
{
  const fazer = {
    organizar,
    fechar: () => { som.tocar('fechar'); som.semSom(() => janelas.filter((j) => j.classList.contains('aberta')).forEach(fechar)); },
    tema: () => botaoTema.click(),
    som: () => botaoSom.click(),
    terminal: () => abrir('terminal'),
    gato: () => fazerCarinho(),
  };
  document.addEventListener('contextmenu', (e) => {
    if (fone.matches || raiz.classList.contains('partindo') || e.target.closest('.janela, .tarefas, .menu, .agenda, .contexto, a, input')) return;
    e.preventDefault();
    fecharFlutuantes();
    contexto.hidden = false;
    contexto.style.left = `${Math.max(4, Math.min(e.clientX, innerWidth - contexto.offsetWidth - 10))}px`;
    contexto.style.top = `${Math.max(4, Math.min(e.clientY, innerHeight - contexto.offsetHeight - 66))}px`;
    som.tocar('menu');
    contexto.querySelector('button').focus({ preventScroll: true });
  });
  contexto.addEventListener('click', (e) => {
    const b = e.target.closest('button');
    if (!b) return;
    contexto.hidden = true;
    fazer[b.dataset.fazer]();
  });
  contexto.addEventListener('keydown', (e) => {
    if (e.key !== 'ArrowDown' && e.key !== 'ArrowUp') return;
    e.preventDefault();
    const itens = [...contexto.querySelectorAll('button')];
    itens[(itens.indexOf(document.activeElement) + (e.key === 'ArrowDown' ? 1 : -1) + itens.length) % itens.length].focus();
  });
}
// fecha calendário e menu do botão direito; devolve se havia algum aberto
function fecharFlutuantes() {
  const havia = !agenda.hidden || !contexto.hidden;
  agenda.hidden = true;
  contexto.hidden = true;
  botaoHora.setAttribute('aria-expanded', 'false');
  return havia;
}
document.addEventListener('pointerdown', (e) => { if (!e.target.closest('.agenda, .hora, .contexto')) fecharFlutuantes(); });

// ===== Estado inicial: liga o computador, ou abre direto a janela pedida no endereço =====
const pedida = porId(location.hash.slice(1));
if (raiz.classList.contains('partindo')) relogioDaPartida = setTimeout(() => telaDeEntrada(false), 1700);
else {
  ligado();
  if (!fone.matches) abrir('sobre', !pedida);
}
if (pedida && pedida.id !== 'sobre') abrir(pedida.id);
// no celular o "Sobre mim" é o cartão fixo da tela inicial
if (fone.matches) visitadas.add('sobre');
