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
botaoTema.addEventListener('click', () => trocarTema(botaoTema));

// ===== Janelas =====
const mesa = document.querySelector('.mesa');
const icones = document.querySelector('.icones');
const barraDeTarefas = document.querySelector('.abertas');
const janelas = [...document.querySelectorAll('.janela')];
const porId = (id) => janelas.find((j) => j.id === id);
const visitadas = new Set();
let pilha = 10;
let abertasAgora = 0;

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
const fechar = (j) => { if (!(fone.matches && j.id === 'sobre')) sair(j, { add: [], remove: ['aberta', 'max', 'min'] }); };
const minimizar = (j) => sair(j, { add: ['min'], remove: [] });
const maximizar = (j) => { j.classList.toggle('max'); focar(j); };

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
  const arrastar = (alvo, mover) => {
    let inicio = null;
    alvo.addEventListener('pointerdown', (e) => {
      if (e.target.closest('button') || fone.matches || j.classList.contains('max') || e.button) return;
      inicio = { x: e.clientX, y: e.clientY, l: j.offsetLeft, t: j.offsetTop, w: j.offsetWidth, h: j.offsetHeight };
      alvo.setPointerCapture(e.pointerId);
      e.preventDefault();
    });
    alvo.addEventListener('pointermove', (e) => { if (inicio) mover(inicio, e.clientX - inicio.x, e.clientY - inicio.y); });
    const solta = () => { inicio = null; };
    alvo.addEventListener('pointerup', solta);
    alvo.addEventListener('pointercancel', solta);
  };
  arrastar(barra, (i, dx, dy) => {
    j.style.left = `${limitar(i.l + dx, 120 - i.w, mesa.clientWidth - 120)}px`;
    j.style.top = `${limitar(i.t + dy, 0, mesa.clientHeight - 44)}px`;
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
  if (!fone.matches && !ativa()) abrir('sobre');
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
  fecharMenu();
  janelas.forEach((j) => { j.classList.remove('aberta', 'min', 'max', 'ativa'); j.removeAttribute('style'); });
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
  gato.classList.add('feliz');
  gato.querySelector('.balao')?.remove();
  const balao = document.createElement('b');
  balao.className = 'balao';
  balao.textContent = falas[carinhos++ % falas.length];
  gato.append(balao);
  clearTimeout(depoisDoCarinho);
  depoisDoCarinho = setTimeout(() => { balao.remove(); gato.classList.remove('feliz'); }, 2400);
}
gato.addEventListener('click', (e) => fazerCarinho(e.clientX, e.clientY));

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
    ajuda: 'Commands:\n  about        who I am, in a few lines\n  experience   open my work history\n  projects     open the websites I built\n  skills       open what I work with\n  education    open degrees and courses\n  contact      open the ways to reach me\n  resume       download the PDF\n  run          fire the automation\n  coffee       brew a fresh one\n  cat          call the cat\n  theme        switch light and dark\n  clear        clean the screen\n  exit         close the terminal',
    ficha: [['Role', 'IT Analyst at Fama Soluções'], ['Where', 'Ceará, Brazil'], ['Focus', 'infrastructure, networks, security and automation'], ['Stack', 'Windows Server, Linux, Sophos, Zabbix, Python, n8n'], ['Since', '2023 in IT, building websites since 2022']],
    abrindo: (n) => `Opening ${n}…`, baixando: 'Downloading the resume in PDF…', tema: 'Theme switched.',
    cafe: '   ( (\n    ) )\n  ........\n  |      |]\n  \\      /\n   `----\'\nFresh coffee. Back to work.', gato: 'Meow. (the cat is the one walking along the taskbar, click it)',
    rodar: ['[trigger] fired', '[script]  running…', '[routine] done. Look at the laptop in "About me".'], nada: (c) => `command not found: ${c}. Type "help".`, tchau: 'See you.',
  } : {
    ola: ['gatOS 1.0, terminal do Wilkens.', 'Digite "ajuda" e aperte Enter.'],
    ajuda: 'Comandos:\n  sobre        quem sou eu, em poucas linhas\n  experiencia  abre por onde passei\n  projetos     abre os sites que fiz\n  habilidades  abre com o que trabalho\n  formacao     abre cursos e certificados\n  contato      abre as formas de falar comigo\n  curriculo    baixa o PDF\n  rodar        dispara a automação\n  cafe         passa um café novo\n  gato         chama o gato\n  tema         troca claro e escuro\n  limpar       limpa a tela\n  sair         fecha o terminal',
    ficha: [['Cargo', 'Analista de TI na Fama Soluções'], ['Onde', 'Ceará, Brasil'], ['Foco', 'infraestrutura, redes, segurança e automação'], ['Usa', 'Windows Server, Linux, Sophos, Zabbix, Python, n8n'], ['Desde', '2023 na TI, fazendo sites desde 2022']],
    abrindo: (n) => `Abrindo ${n}…`, baixando: 'Baixando o currículo em PDF…', tema: 'Tema trocado.',
    cafe: '   ( (\n    ) )\n  ........\n  |      |]\n  \\      /\n   `----\'\nCafé passado. De volta ao trabalho.', gato: 'Miau. (o gato é aquele passeando em cima da barra de tarefas, clique nele)',
    rodar: ['[gatilho] disparou', '[script]  executando…', '[rotina]  feito. Olhe o notebook em "Sobre mim".'], nada: (c) => `comando não encontrado: ${c}. Digite "ajuda".`, tchau: 'Até mais.',
  };
  const janelaDe = { sobre: 'sobre', about: 'sobre', experiencia: 'experiencia', experience: 'experiencia', projetos: 'projetos', projects: 'projetos', habilidades: 'habilidades', skills: 'habilidades', formacao: 'formacao', education: 'formacao', contato: 'contato', contact: 'contato' };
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
    else if (janelaDe[c]) { dizer(M.abrindo(porId(janelaDe[c]).querySelector('h2').textContent), 'ok'); setTimeout(() => abrir(janelaDe[c]), 350); }
    else if (['curriculo', 'resume', 'cv', 'pdf'].includes(c)) { dizer(M.baixando, 'ok'); porId('curriculo').querySelector('a[download]').click(); }
    else if (['rodar', 'run'].includes(c)) {
      M.rodar.forEach((linha, i) => setTimeout(() => dizer(linha, i === 2 ? 'ok' : ''), i * 700));
      // a sala aparece atrás, e o terminal continua na frente para mostrar o resultado
      if (!fone.matches) { abrir('sobre', false); focar(janela, false); }
      setTimeout(() => disparos.forEach((f) => f()), 300);
    }
    else if (['cafe', 'coffee'].includes(c)) { dizer(M.cafe, 'cor'); raiz.style.setProperty('--lido', '0'); visitadas.clear(); }
    else if (['gato', 'cat', 'miau', 'meow'].includes(c)) { dizer(M.gato); fazerCarinho(); }
    else if (['tema', 'theme'].includes(c)) { trocarTema(botaoTema); dizer(M.tema, 'ok'); }
    else if (['limpar', 'clear', 'cls'].includes(c)) tela.replaceChildren();
    else if (['sair', 'exit', 'quit'].includes(c)) { dizer(M.tchau); setTimeout(() => fechar(janela), 400); }
    else dizer(M.nada(c), 'ops');
  }
  form.addEventListener('submit', (e) => {
    e.preventDefault();
    const texto = campo.value;
    campo.value = '';
    if (texto.trim()) { historia.push(texto); lugar = historia.length; }
    executar(texto);
  });
  campo.addEventListener('keydown', (e) => {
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
