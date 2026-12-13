const raiz = document.documentElement;
const limitar = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));

// Tema: segue o aparelho até a pessoa escolher
document.querySelector('.tema').addEventListener('click', () => {
  const escuro = raiz.dataset.tema ? raiz.dataset.tema === 'escuro' : matchMedia('(prefers-color-scheme: dark)').matches;
  raiz.dataset.tema = escuro ? 'claro' : 'escuro';
  try { localStorage.setItem('tema', raiz.dataset.tema); } catch { /* navegação privada */ }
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
  blocos.forEach((bloco, i) => {
    let pega = null;
    const ponto = (e) => new DOMPoint(e.clientX, e.clientY).matrixTransform(svg.getScreenCTM().inverse());
    bloco.addEventListener('pointerdown', (e) => {
      const p = ponto(e);
      pega = [p.x - pos[i][0], p.y - pos[i][1]];
      bloco.setPointerCapture(e.pointerId);
      e.preventDefault();
    });
    bloco.addEventListener('pointermove', (e) => {
      if (!pega) return;
      const p = ponto(e);
      pos[i] = [Math.round(limitar(p.x - pega[0], r + 8, largura - r - 40)), Math.round(limitar(p.y - pega[1], r + 4, altura - r - 26))];
      redesenhar();
    });
    const solta = () => { pega = null; };
    bloco.addEventListener('pointerup', solta);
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
