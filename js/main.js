const raiz = document.documentElement;
const limitar = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));

// Tempo no emprego atual, contado a partir do mês de entrada
document.querySelectorAll('[data-desde]').forEach((el) => {
  const [ano, mes] = el.dataset.desde.split('-').map(Number);
  const hoje = new Date();
  const meses = (hoje.getFullYear() - ano) * 12 + hoje.getMonth() + 1 - mes;
  if (meses < 1) return;
  const anos = Math.floor(meses / 12);
  const resto = meses % 12;
  const en = raiz.lang === 'en';
  const nome = (n, um, varios) => `${n} ${n > 1 ? varios : um}`;
  const partes = [anos && (en ? nome(anos, 'year', 'years') : nome(anos, 'ano', 'anos')), resto && (en ? nome(resto, 'month', 'months') : nome(resto, 'mês', 'meses'))].filter(Boolean);
  // o ponto fica num <b> para sumir no celular, onde o tempo de casa desce para a linha de baixo
  el.innerHTML = `<b> · </b>${partes.join(en ? ' and ' : ' e ')}`;
});

// Tema: segue o aparelho até a pessoa escolher
const calmo = matchMedia('(prefers-reduced-motion: reduce)');
document.querySelector('.tema').addEventListener('click', (e) => {
  const trocar = () => {
    const escuro = raiz.dataset.tema ? raiz.dataset.tema === 'escuro' : matchMedia('(prefers-color-scheme: dark)').matches;
    raiz.dataset.tema = escuro ? 'claro' : 'escuro';
    try { localStorage.setItem('tema', raiz.dataset.tema); } catch { /* navegação privada */ }
  };
  if (!document.startViewTransition || calmo.matches) return trocar();
  // o tema novo abre em círculo a partir do botão
  const b = e.currentTarget.getBoundingClientRect();
  const [x, y] = [b.left + b.width / 2, b.top + b.height / 2];
  raiz.style.setProperty('--vx', `${x}px`);
  raiz.style.setProperty('--vy', `${y}px`);
  raiz.style.setProperty('--vr', `${Math.hypot(Math.max(x, innerWidth - x), Math.max(y, innerHeight - y))}px`);
  raiz.classList.add('trocando');
  const fim = () => raiz.classList.remove('trocando');
  document.startViewTransition(trocar).finished.finally(fim);
  setTimeout(fim, 1200);
});

// Rolagem: o café da caneca vai acabando e o fluxo da experiência acende empresa por empresa
const fluxo = document.querySelector('.fluxo');
const passos = [...document.querySelectorAll('.passo')];
const links = [...document.querySelectorAll('.topo nav a')];
const secoes = links.map((a) => document.querySelector(a.hash));
let pedido = false;

function aoRolar() {
  pedido = false;
  const altura = innerHeight;
  raiz.style.setProperty('--lido', limitar(scrollY / (raiz.scrollHeight - altura)).toFixed(3));
  raiz.classList.toggle('rolou', scrollY > altura * 0.25);

  const meioNo = passos[0].querySelector('.no').offsetHeight / 2;
  const inicio = fluxo.getBoundingClientRect().top + meioNo;
  const fim = passos.at(-1).getBoundingClientRect().top + meioNo;
  const leitura = altura * 0.62;
  fluxo.style.setProperty('--fim', `${fluxo.getBoundingClientRect().bottom - fim}px`);
  fluxo.style.setProperty('--fio', limitar((leitura - inicio) / (fim - inicio)).toFixed(3));
  passos.forEach((p) => p.classList.toggle('on', p.getBoundingClientRect().top + meioNo <= leitura));

  const noFim = scrollY + altura >= raiz.scrollHeight - 4;
  const atual = noFim ? secoes.length - 1 : secoes.findLastIndex((s) => s.getBoundingClientRect().top < altura * 0.45);
  links.forEach((a, i) => a.classList.toggle('aqui', i === atual));
}
const agendar = () => { if (!pedido) { pedido = true; requestAnimationFrame(aoRolar); } };
addEventListener('scroll', agendar, { passive: true });
addEventListener('resize', agendar);
aoRolar();

// Os blocos da automação podem ser arrastados, e os fios acompanham
const liga = ([x1, y1], [x2, y2]) => {
  const k = Math.max(26, Math.abs(x2 - x1) * 0.5);
  return `M${x1} ${y1}C${x1 + k} ${y1} ${x2 - k} ${y2} ${x2} ${y2}`;
};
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
      pos[i] = [Math.round(limitar(p.x - pega[0], r + 8, largura - r - 40)), Math.round(limitar(p.y - pega[1], r + 4, altura - r - 26))];
      redesenhar();
    });
    const solta = () => { pega = null; };
    bloco.addEventListener('pointerup', () => { if (pega && !moveu && i === 0) rodar(); solta(); });
    bloco.addEventListener('pointercancel', solta);
  });
}

// Carinho no gato
const carinho = document.querySelector('.carinho');
carinho.addEventListener('click', (e) => {
  const c = carinho.getBoundingClientRect();
  const doTeclado = !e.clientX && !e.clientY;
  const x = doTeclado ? c.width / 2 : e.clientX - c.left;
  const y = doTeclado ? c.height * 0.2 : e.clientY - c.top;
  for (let i = 0; i < 3; i++) {
    const amor = document.createElement('i');
    amor.className = 'amor';
    amor.style.cssText = `left:${carinho.offsetLeft + x + (i - 1) * 26}px;top:${carinho.offsetTop + y}px;--dx:${(i - 1) * 34}px;animation-delay:${i * 90}ms`;
    amor.addEventListener('animationend', () => amor.remove());
    carinho.after(amor);
    setTimeout(() => amor.remove(), 2000);
  }
});
