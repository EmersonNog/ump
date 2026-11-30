"use client";

import { useEffect, useRef, useState } from "react";
import * as THREE from "three";
import { RoomEnvironment } from "three/examples/jsm/environments/RoomEnvironment.js";
import { RoundedBoxGeometry } from "three/examples/jsm/geometries/RoundedBoxGeometry.js";

/**
 * Cena 3D do login (three.js), no padrão do Patrial: uma plaqueta metálica de "comprovante conferido" que
 * troca de item com o número rolando e um leitor de código de barras passando, placas de vidro flutuando,
 * barras de gráfico ao fundo e paralaxe com o mouse. Sem dados de membros (itens fictícios).
 * Só roda no computador (o painel não aparece no celular); respeita "reduzir movimento".
 * É carregado sob demanda por `painel-3d.tsx`, para o three.js não pesar no celular.
 */

type ItemPlaqueta = { numero: string; titulo: string; detalhe: string };

const ITENS: ItemPlaqueta[] = [
  { numero: "012.905", titulo: "Mensalidade de novembro", detalhe: "Pago via Pix · R$ 20,00" },
  { numero: "020.611", titulo: "Acampamento de Carnaval", detalhe: "Pago via Pix · R$ 180,00" },
  { numero: "004.218", titulo: "Camisa da UMP 2026", detalhe: "Pago via Pix · R$ 45,00" },
  { numero: "031.077", titulo: "Mensalidade de dezembro", detalhe: "Comprovante em análise" },
];

const LARGURA_TEX = 1024;
const ALTURA_TEX = 640;
const FONTE = '-apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, Arial, sans-serif';

/** Barras do código (larguras fixas, estilo Code 128). */
const BARRAS = Array.from({ length: 46 }, (_, i) => ((i * 7 + 3) % 5) + 1);

function caminhoArredondado(c: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number) {
  c.beginPath();
  c.moveTo(x + r, y);
  c.arcTo(x + w, y, x + w, y + h, r);
  c.arcTo(x + w, y + h, x, y + h, r);
  c.arcTo(x, y + h, x, y, r);
  c.arcTo(x, y, x + w, y, r);
  c.closePath();
}

/**
 * Desenha a face da plaqueta. `rolagem` (0→1) faz cada dígito rolar do número anterior para o novo;
 * `varredura` (0→1) é a posição do feixe vermelho no código de barras.
 */
function desenharFace(
  c: CanvasRenderingContext2D,
  logo: HTMLImageElement | null,
  anterior: ItemPlaqueta,
  atual: ItemPlaqueta,
  rolagem: number,
  varredura: number,
) {
  const W = LARGURA_TEX;
  const H = ALTURA_TEX;
  c.clearRect(0, 0, W, H);

  // Metal escovado claro.
  const g = c.createLinearGradient(0, 0, W, H);
  g.addColorStop(0, "#ffffff");
  g.addColorStop(0.38, "#e6e8f0");
  g.addColorStop(0.52, "#fafbfd");
  g.addColorStop(1, "#d3d7e2");
  caminhoArredondado(c, 0, 0, W, H, 56);
  c.fillStyle = g;
  c.fill();
  c.save();
  c.clip();
  c.globalAlpha = 0.05;
  for (let y = 0; y < H; y += 3) {
    c.fillStyle = y % 6 ? "#000" : "#fff";
    c.fillRect(0, y, W, 1);
  }
  c.restore();

  // Cabeçalho com o emblema.
  if (logo?.complete && logo.naturalWidth) c.drawImage(logo, 64, 44, 34, 61);
  c.fillStyle = "#2a2f4c";
  c.font = `600 30px ${FONTE}`;
  c.textBaseline = "middle";
  c.fillText("Comprovante conferido · UMP Jóquei", 112, 76);

  // "Nº" + número com dígitos rolando.
  c.fillStyle = "#565c7a";
  c.font = `500 34px ${FONTE}`;
  c.fillText("Nº", 64, 218);
  c.font = `800 128px ${FONTE}`;
  c.textBaseline = "alphabetic";
  let x = 116;
  const base = 260;
  const alturaLinha = 132;
  for (let i = 0; i < atual.numero.length; i++) {
    const ch = atual.numero[i];
    const larg = c.measureText(ch).width;
    const antes = anterior.numero[i] ?? ch;
    // Cada coluna começa um pouco depois da anterior (efeito "odômetro").
    const p = Math.min(1, Math.max(0, rolagem * 1.6 - i * 0.09));
    const e = 1 - Math.pow(1 - p, 3);
    c.save();
    c.beginPath();
    c.rect(x - 4, base - alturaLinha + 18, larg + 8, alturaLinha);
    c.clip();
    c.fillStyle = "#161a33";
    if (antes === ch || p >= 1) {
      c.fillText(ch, x, base);
    } else {
      c.fillText(antes, x, base - e * alturaLinha);
      c.fillText(ch, x, base + (1 - e) * alturaLinha);
    }
    c.restore();
    x += larg;
  }

  // Título e detalhe (trocam com um leve fade durante a rolagem).
  const fade = rolagem < 1 ? Math.abs(rolagem * 2 - 1) : 1;
  const texto = rolagem < 0.5 ? anterior : atual;
  c.globalAlpha = fade;
  c.fillStyle = "#161a33";
  c.font = `600 40px ${FONTE}`;
  c.fillText(texto.titulo, 64, 334);
  c.fillStyle = "#454b6b";
  c.font = `500 32px ${FONTE}`;
  c.fillText(texto.detalhe, 64, 384);
  c.globalAlpha = 1;

  // Código de barras.
  const topo = 448;
  const altura = 104;
  let bx = 64;
  c.fillStyle = "#161a33";
  BARRAS.forEach((w, i) => {
    if (i % 2 === 0) c.fillRect(bx, topo, w * 4, altura);
    bx += w * 4 + 4;
  });
  const fim = bx;

  // Feixe do leitor passando.
  const fx = 64 + (fim - 64) * varredura;
  const brilho = c.createLinearGradient(fx - 26, 0, fx + 26, 0);
  brilho.addColorStop(0, "rgba(255,40,40,0)");
  brilho.addColorStop(0.5, "rgba(255,40,40,0.55)");
  brilho.addColorStop(1, "rgba(255,40,40,0)");
  c.fillStyle = brilho;
  c.fillRect(fx - 26, topo - 10, 52, altura + 20);
  c.fillStyle = "#ff2a2a";
  c.fillRect(fx - 2, topo - 10, 4, altura + 20);
}

export function CenaLogin() {
  const caixa = useRef<HTMLDivElement>(null);
  const [pronta, setPronta] = useState(false);

  useEffect(() => {
    const el = caixa.current;
    if (!el) return;
    let parar = () => {};

    (() => {
      const reduzir = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
      let renderer: THREE.WebGLRenderer;
      try {
        renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, powerPreference: "low-power" });
      } catch {
        return; // sem WebGL: fica a versão em CSS
      }
      renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
      renderer.toneMapping = THREE.ACESFilmicToneMapping;
      renderer.outputColorSpace = THREE.SRGBColorSpace;
      renderer.domElement.style.cssText = "position:absolute;inset:0;width:100%;height:100%";
      el.appendChild(renderer.domElement);

      const cena = new THREE.Scene();
      const pmrem = new THREE.PMREMGenerator(renderer);
      cena.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;

      const camera = new THREE.PerspectiveCamera(32, 1, 0.1, 100);
      camera.position.set(0, 0, 14);

      const luz = new THREE.DirectionalLight(0xffffff, 1.4);
      luz.position.set(-4, 6, 8);
      cena.add(luz, new THREE.AmbientLight(0xc9ccff, 0.6));

      const mundo = new THREE.Group();
      cena.add(mundo);

      // Barras de gráfico ao fundo (vidro azulado) e "chão" inclinado.
      const matBarra = new THREE.MeshPhysicalMaterial({
        color: 0x8ea2ff,
        transparent: true,
        opacity: 0.16,
        roughness: 0.2,
        metalness: 0,
        clearcoat: 1,
        side: THREE.DoubleSide,
        depthWrite: false,
      });
      const barras = [1.9, 2.7, 3.6, 4.6].map((h, i) => {
        const b = new THREE.Mesh(new RoundedBoxGeometry(0.95, h, 0.45, 3, 0.12), matBarra);
        b.position.set(0.1 + i * 1.35, -4.6 + h / 2, -3.5);
        mundo.add(b);
        return b;
      });
      const faixa = new THREE.Mesh(
        new THREE.PlaneGeometry(26, 2.6),
        new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.05, depthWrite: false }),
      );
      faixa.position.set(0, -3.6, -2.5);
      faixa.rotation.z = 0.16;
      mundo.add(faixa);

      // Placas de vidro flutuando.
      const matVidro = new THREE.MeshPhysicalMaterial({
        color: 0xffffff,
        transparent: true,
        opacity: 0.07,
        roughness: 0.05,
        clearcoat: 1,
        depthWrite: false,
      });
      const matBorda = new THREE.LineBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.22 });
      const vidros = [
        { p: [0.4, 3.9, -2.5], s: [2.2, 1.6], r: -0.05, f: 0 },
        { p: [2.9, 4.5, -3.5], s: [2.6, 1.5], r: 0.02, f: 1.3 },
        { p: [2.6, -1.4, -1.5], s: [1.8, 1.8], r: 0.12, f: 2.1 },
        { p: [-3.4, -3.3, -2], s: [2, 1.4], r: -0.08, f: 3.4 },
      ].map(({ p, s, r, f }) => {
        const g = new RoundedBoxGeometry(s[0], s[1], 0.06, 4, 0.18);
        const m = new THREE.Mesh(g, matVidro);
        m.add(new THREE.LineSegments(new THREE.EdgesGeometry(g, 30), matBorda));
        m.position.set(p[0], p[1], p[2]);
        m.rotation.z = r;
        mundo.add(m);
        return { m, y: p[1], f };
      });

      // Plaqueta metálica.
      const plaqueta = new THREE.Group();
      const largura = 3.9;
      const altura = largura * (ALTURA_TEX / LARGURA_TEX);
      const corpo = new THREE.Mesh(
        new RoundedBoxGeometry(largura, altura, 0.16, 6, 0.24),
        new THREE.MeshPhysicalMaterial({ color: 0xdfe2ea, metalness: 0.9, roughness: 0.28, clearcoat: 1, clearcoatRoughness: 0.2 }),
      );
      plaqueta.add(corpo);

      const tela = document.createElement("canvas");
      tela.width = LARGURA_TEX;
      tela.height = ALTURA_TEX;
      const ctx = tela.getContext("2d")!;
      const textura = new THREE.CanvasTexture(tela);
      textura.colorSpace = THREE.SRGBColorSpace;
      textura.anisotropy = renderer.capabilities.getMaxAnisotropy();
      const face = new THREE.Mesh(
        new THREE.PlaneGeometry(largura - 0.04, altura - 0.04),
        // Sem tone mapping na face: o texto sai com as cores reais (o ACES clareia o escuro).
        new THREE.MeshPhysicalMaterial({ map: textura, transparent: true, metalness: 0.12, roughness: 0.42, clearcoat: 0.35, clearcoatRoughness: 0.3, toneMapped: false }),
      );
      face.position.z = 0.081;
      plaqueta.add(face);

      // Parafusos.
      const matParafuso = new THREE.MeshStandardMaterial({ color: 0xc4c8d4, metalness: 1, roughness: 0.25 });
      for (const [px, py] of [
        [largura / 2 - 0.26, altura / 2 - 0.26],
        [largura / 2 - 0.26, -altura / 2 + 0.26],
      ]) {
        const s = new THREE.Mesh(new THREE.SphereGeometry(0.075, 20, 12), matParafuso);
        s.scale.z = 0.5;
        s.position.set(px, py, 0.1);
        plaqueta.add(s);
      }
      plaqueta.position.set(-0.35, 0.7, 0.6);
      mundo.add(plaqueta);

      const logo = new Image();
      logo.src = "/marca/ump-emblema.png";

      // Estado da animação.
      let indice = 0;
      let inicioTroca = performance.now() + 1200;
      const DURACAO_TROCA = 1100;
      const INTERVALO = 4200;
      const alvo = { x: 0, y: 0 };
      const atual = { x: 0, y: 0 };

      function aoMover(e: PointerEvent) {
        const r = el!.getBoundingClientRect();
        alvo.x = ((e.clientX - r.left) / r.width - 0.5) * 2;
        alvo.y = ((e.clientY - r.top) / r.height - 0.5) * 2;
      }
      window.addEventListener("pointermove", aoMover);

      function ajustar() {
        const w = el!.clientWidth;
        const h = el!.clientHeight;
        renderer.setSize(w, h, false);
        camera.aspect = w / h;
        // Em painéis estreitos, afasta a câmera para a plaqueta caber.
        camera.position.z = 15 / Math.min(1, camera.aspect * 1.25);
        camera.updateProjectionMatrix();
      }
      const observador = new ResizeObserver(ajustar);
      observador.observe(el);
      ajustar();

      let quadro = 0;
      const relogio = new THREE.Clock();
      function render(agora: number) {
        const t = relogio.getElapsedTime();
        // Troca de item: número rola, título faz fade.
        if (!reduzir && agora - inicioTroca > INTERVALO) {
          indice = (indice + 1) % ITENS.length;
          inicioTroca = agora;
        }
        const rolagem = reduzir ? 1 : Math.min(1, Math.max(0, (agora - inicioTroca) / DURACAO_TROCA));
        const anterior = ITENS[(indice + ITENS.length - 1) % ITENS.length];
        const varredura = reduzir ? 0.35 : (t * 0.45) % 1;
        desenharFace(ctx, logo, anterior, ITENS[indice], rolagem, varredura);
        textura.needsUpdate = true;

        // Paralaxe suave com o mouse + balanço da plaqueta.
        atual.x += (alvo.x - atual.x) * 0.05;
        atual.y += (alvo.y - atual.y) * 0.05;
        mundo.rotation.y = atual.x * 0.12;
        mundo.rotation.x = atual.y * 0.08;
        const balanco = reduzir ? 0 : 1;
        plaqueta.rotation.set(
          0.2 + Math.sin(t * 0.7) * 0.04 * balanco + atual.y * 0.1,
          -0.42 + Math.sin(t * 0.5) * 0.06 * balanco + atual.x * 0.2,
          0.1 + Math.sin(t * 0.6) * 0.015 * balanco,
        );
        plaqueta.position.y = 0.7 + Math.sin(t * 0.9) * 0.1 * balanco;
        vidros.forEach(({ m, y, f }) => {
          m.position.y = y + Math.sin(t * 0.6 + f) * 0.18 * balanco;
          m.rotation.y = Math.sin(t * 0.4 + f) * 0.12 * balanco;
        });
        barras.forEach((b, i) => (b.rotation.y = -0.35 + Math.sin(t * 0.3 + i) * 0.03 * balanco));

        renderer.render(cena, camera);
        if (quadro++ === 1) setPronta(true);
        if (!reduzir || quadro < 3) id = requestAnimationFrame(render);
      }
      let id = requestAnimationFrame(render);

      // Pausa quando a aba fica oculta.
      function visibilidade() {
        cancelAnimationFrame(id);
        if (document.visibilityState === "visible") id = requestAnimationFrame(render);
      }
      document.addEventListener("visibilitychange", visibilidade);

      parar = () => {
        cancelAnimationFrame(id);
        observador.disconnect();
        window.removeEventListener("pointermove", aoMover);
        document.removeEventListener("visibilitychange", visibilidade);
        cena.traverse((o) => {
          const m = o as THREE.Mesh;
          m.geometry?.dispose();
          const mats = Array.isArray(m.material) ? m.material : m.material ? [m.material] : [];
          mats.forEach((mat) => mat.dispose());
        });
        textura.dispose();
        cena.environment?.dispose();
        pmrem.dispose();
        renderer.dispose();
        renderer.domElement.remove();
      };
    })();

    return () => parar();
  }, []);

  return (
    <div ref={caixa} aria-hidden className="absolute inset-0">
      {/* Enquanto o 3D carrega (ou sem WebGL), um brilho suave no lugar da plaqueta. */}
      {!pronta && <div className="absolute top-[30%] left-[18%] h-48 w-80 -rotate-6 rounded-2xl bg-white/10 blur-sm" />}
    </div>
  );
}
