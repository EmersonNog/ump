"use client";

import { useEffect, useRef, useState } from "react";
import * as THREE from "three";
import { RoomEnvironment } from "three/examples/jsm/environments/RoomEnvironment.js";
import { RoundedBoxGeometry } from "three/examples/jsm/geometries/RoundedBoxGeometry.js";

/**
 * Cena 3D do login (three.js): o emblema da União de Mocidade Presbiteriana em volume — estrela,
 * medalhão "UMP", tocha com chama viva e brasas subindo — com o anel "ump·jóquei" girando em volta,
 * placas de vidro ao fundo e paralaxe com o mouse.
 * Só roda no computador (o painel não aparece no celular); respeita "reduzir movimento".
 * É carregado sob demanda por `painel-3d.tsx`, para o three.js não pesar no celular.
 */

const FONTE = '-apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, Arial, sans-serif';

/** Estrela de 5 pontas (contorno vazado, como no emblema). */
function formaEstrela(raio: number, miolo: number) {
  const pontos = (r: number, ri: number) =>
    Array.from({ length: 10 }, (_, i) => {
      const a = Math.PI / 2 + (i * Math.PI) / 5;
      const rr = i % 2 === 0 ? r : ri;
      return new THREE.Vector2(Math.cos(a) * rr, Math.sin(a) * rr);
    });
  const forma = new THREE.Shape(pontos(raio, raio * 0.46));
  forma.holes.push(new THREE.Path(pontos(raio * miolo, raio * miolo * 0.46).reverse()));
  return forma;
}

/** Labareda: perfil em gota girado em torno do eixo (LatheGeometry). */
function geometriaChama(altura: number, largura: number) {
  const perfil = Array.from({ length: 24 }, (_, i) => {
    const t = i / 23;
    const r = largura * Math.pow(Math.sin(Math.PI * Math.min(1, t * 1.15)), 0.9) * (1 - t * 0.55);
    return new THREE.Vector2(Math.max(0.0001, r), t * altura);
  });
  return new THREE.LatheGeometry(perfil, 32);
}

/** Textura com texto em faixa (anel "ump·jóquei" ou "UMP" do medalhão). */
function texturaTexto(texto: string, larg: number, alt: number, cor: string, fundo: string | null, tamanho: number, peso = 800) {
  const tela = document.createElement("canvas");
  tela.width = larg;
  tela.height = alt;
  const c = tela.getContext("2d")!;
  if (fundo) {
    c.fillStyle = fundo;
    c.fillRect(0, 0, larg, alt);
  }
  c.fillStyle = cor;
  c.font = `${peso} ${tamanho}px ${FONTE}`;
  c.textAlign = "center";
  c.textBaseline = "middle";
  c.fillText(texto, larg / 2, alt / 2 + tamanho * 0.04);
  const t = new THREE.CanvasTexture(tela);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

/** Brilho radial (sprite) atrás da chama. */
function texturaBrilho() {
  const tela = document.createElement("canvas");
  tela.width = tela.height = 256;
  const c = tela.getContext("2d")!;
  const g = c.createRadialGradient(128, 128, 0, 128, 128, 128);
  g.addColorStop(0, "rgba(255,170,90,0.9)");
  g.addColorStop(0.35, "rgba(255,90,40,0.35)");
  g.addColorStop(1, "rgba(255,60,20,0)");
  c.fillStyle = g;
  c.fillRect(0, 0, 256, 256);
  return new THREE.CanvasTexture(tela);
}

export function CenaLogin() {
  const caixa = useRef<HTMLDivElement>(null);
  const [pronta, setPronta] = useState(false);

  useEffect(() => {
    const el = caixa.current;
    if (!el) return;

    const reduzir = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, powerPreference: "low-power" });
    } catch {
      return; // sem WebGL: fica só o painel azul com o texto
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
    camera.position.set(0, 0, 15);
    const luz = new THREE.DirectionalLight(0xffffff, 1.3);
    luz.position.set(-4, 6, 8);
    const luzChama = new THREE.PointLight(0xff6a2a, 6, 7, 1.6);
    cena.add(luz, luzChama, new THREE.AmbientLight(0xc9ccff, 0.55));

    const mundo = new THREE.Group();
    cena.add(mundo);

    // Placas de vidro ao fundo.
    const matVidro = new THREE.MeshPhysicalMaterial({ color: 0xffffff, transparent: true, opacity: 0.07, roughness: 0.05, clearcoat: 1, depthWrite: false });
    const matBorda = new THREE.LineBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.2 });
    const vidros = [
      { p: [-3.3, 3.6, -3], s: [2.2, 1.6], r: -0.06, f: 0 },
      { p: [3.1, 4.2, -3.5], s: [2.6, 1.5], r: 0.04, f: 1.3 },
      { p: [3.0, -1.9, -2.5], s: [1.9, 1.9], r: 0.12, f: 2.1 },
      { p: [-3.4, -2.6, -2.2], s: [2.0, 1.4], r: -0.1, f: 3.4 },
    ].map(({ p, s, r, f }) => {
      const g = new RoundedBoxGeometry(s[0], s[1], 0.06, 4, 0.18);
      const m = new THREE.Mesh(g, matVidro);
      m.add(new THREE.LineSegments(new THREE.EdgesGeometry(g, 30), matBorda));
      m.position.set(p[0], p[1], p[2]);
      m.rotation.z = r;
      mundo.add(m);
      return { m, y: p[1], f };
    });

    // Emblema: estrela, medalhão "UMP", copo e haste da tocha.
    const emblema = new THREE.Group();
    const metal = new THREE.MeshPhysicalMaterial({ color: 0xf2f4fa, metalness: 0.85, roughness: 0.22, clearcoat: 1, clearcoatRoughness: 0.15 });
    const RAIO = 1.55;
    const estrela = new THREE.Mesh(
      new THREE.ExtrudeGeometry(formaEstrela(RAIO, 0.78), { depth: 0.22, bevelEnabled: true, bevelThickness: 0.05, bevelSize: 0.04, bevelSegments: 3, curveSegments: 4 }),
      metal,
    );
    estrela.position.z = -0.11;
    emblema.add(estrela);

    const medalhao = new THREE.Group();
    const aro = new THREE.Mesh(new THREE.TorusGeometry(0.66, 0.07, 18, 64), metal);
    const disco = new THREE.Mesh(
      new THREE.CircleGeometry(0.62, 64),
      new THREE.MeshStandardMaterial({ map: texturaTexto("UMP", 512, 512, "#0b3fa6", "#ffffff", 250, 900), roughness: 0.4, toneMapped: false }),
    );
    disco.position.z = 0.02;
    medalhao.add(aro, disco);
    medalhao.position.set(0, -0.12, 0.16);
    emblema.add(medalhao);

    const copo = new THREE.Mesh(new THREE.CylinderGeometry(0.62, 0.42, 0.34, 40), metal);
    copo.position.y = RAIO + 0.02;
    const borda = new THREE.Mesh(new THREE.TorusGeometry(0.62, 0.05, 12, 48), metal);
    borda.rotation.x = Math.PI / 2;
    borda.position.y = RAIO + 0.19;
    const haste = new THREE.Mesh(new THREE.CylinderGeometry(0.17, 0.035, 2.3, 24), metal);
    haste.position.y = -RAIO - 0.75;
    emblema.add(copo, borda, haste);

    // Chama: labaredas vermelhas por fora, laranja e amarela por dentro (brilhando, sem sombra).
    const chama = new THREE.Group();
    chama.position.y = RAIO + 0.2;
    const camadas = [
      { cor: 0xdf0a16, alt: 1.75, larg: 0.5, x: 0, rz: 0, f: 0, op: 0.95 },
      { cor: 0xe11d2a, alt: 1.2, larg: 0.32, x: -0.36, rz: 0.32, f: 1.7, op: 0.95 },
      { cor: 0xe11d2a, alt: 1.3, larg: 0.32, x: 0.36, rz: -0.3, f: 3.1, op: 0.95 },
      { cor: 0xff6600, alt: 1.15, larg: 0.32, x: 0, rz: 0, f: 0.8, op: 0.9 },
      { cor: 0xffc34d, alt: 0.6, larg: 0.17, x: 0, rz: 0, f: 2.4, op: 0.95 },
    ].map(({ cor, alt, larg, x, rz, f, op }, i) => {
      const m = new THREE.Mesh(
        geometriaChama(alt, larg),
        new THREE.MeshBasicMaterial({ color: cor, transparent: true, opacity: op, depthWrite: false, toneMapped: false }),
      );
      m.position.set(x, 0, 0.02 * i);
      m.rotation.z = rz;
      chama.add(m);
      return { m, rz, f };
    });
    const brilho = new THREE.Sprite(
      new THREE.SpriteMaterial({ map: texturaBrilho(), transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false }),
    );
    brilho.scale.set(3.4, 3.4, 1);
    brilho.position.y = 0.7;
    chama.add(brilho);
    emblema.add(chama);
    luzChama.position.set(0, RAIO + 1, 1.2);

    // Brasas subindo.
    const N = 70;
    const posicoes = new Float32Array(N * 3);
    const brasas = Array.from({ length: N }, () => ({ x: 0, y: 0, z: 0, v: 0, vida: 0, desvio: 0 }));
    const nascer = (b: (typeof brasas)[number], inicio = false) => {
      b.x = (Math.random() - 0.5) * 0.6;
      b.y = RAIO + 0.6 + (inicio ? Math.random() * 2.4 : Math.random() * 0.4);
      b.z = (Math.random() - 0.5) * 0.4;
      b.v = 0.5 + Math.random() * 0.8;
      b.desvio = Math.random() * Math.PI * 2;
    };
    brasas.forEach((b) => nascer(b, true));
    const geoBrasas = new THREE.BufferGeometry();
    geoBrasas.setAttribute("position", new THREE.BufferAttribute(posicoes, 3));
    const pontos = new THREE.Points(
      geoBrasas,
      new THREE.PointsMaterial({ color: 0xffa04a, size: 0.07, transparent: true, opacity: 0.85, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false }),
    );
    emblema.add(pontos);

    // Anel "ump·jóquei" girando em volta da tocha (frente nítida, verso apagado).
    const texAnel = texturaTexto("ump·jóquei · ump·jóquei · ump·jóquei · ", 4096, 160, "#ffffff", null, 110, 700);
    texAnel.wrapS = THREE.RepeatWrapping;
    const geoAnel = new THREE.CylinderGeometry(2.7, 2.7, 0.3, 128, 1, true);
    const anelFrente = new THREE.Mesh(geoAnel, new THREE.MeshBasicMaterial({ map: texAnel, transparent: true, side: THREE.FrontSide, depthWrite: false, opacity: 0.85, toneMapped: false }));
    const anelVerso = new THREE.Mesh(geoAnel, new THREE.MeshBasicMaterial({ map: texAnel, transparent: true, side: THREE.BackSide, depthWrite: false, opacity: 0.18, toneMapped: false }));
    const anel = new THREE.Group();
    anel.add(anelVerso, anelFrente);
    anel.rotation.set(0.42, 0, -0.14);
    anel.position.y = 0.05;
    emblema.add(anel);

    emblema.position.set(-0.1, 0.35, 0.4);
    // Em painéis baixos o texto ocupa mais espaço: o emblema diminui e sobe.
    let yBase = 0.35;
    mundo.add(emblema);

    // Paralaxe com o mouse.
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
      camera.position.z = 15 / Math.min(1, camera.aspect * 1.25);
      camera.updateProjectionMatrix();
      const k = Math.min(1, Math.max(0.6, h / 860));
      emblema.scale.setScalar(0.7 * k);
      yBase = 0.35 + (1 - k) * 2.2;
    }
    const observador = new ResizeObserver(ajustar);
    observador.observe(el);
    ajustar();

    const relogio = new THREE.Clock();
    let quadro = 0;
    let anterior = 0;
    function render() {
      const t = relogio.getElapsedTime();
      const dt = Math.min(0.05, t - anterior);
      anterior = t;
      const mov = reduzir ? 0 : 1;

      // Chama tremulando (cada labareda no seu ritmo).
      camadas.forEach(({ m, rz, f }, i) => {
        const tremor = Math.sin(t * 9 + f) * 0.06 + Math.sin(t * 15.3 + f * 2) * 0.04;
        m.scale.set(1 - tremor * 0.4 * mov, 1 + tremor * mov + (i === 0 ? Math.sin(t * 2.3) * 0.05 * mov : 0), 1);
        m.rotation.z = rz + Math.sin(t * 3.1 + f) * 0.06 * mov;
      });
      brilho.material.opacity = 0.8 + Math.sin(t * 11) * 0.08 * mov;
      luzChama.intensity = 6 + Math.sin(t * 13) * 1.2 * mov;

      // Brasas.
      brasas.forEach((b, i) => {
        if (mov) {
          b.y += b.v * dt;
          b.x += Math.sin(t * 2 + b.desvio) * 0.15 * dt;
          if (b.y > RAIO + 3.4) nascer(b);
        }
        posicoes[i * 3] = b.x;
        posicoes[i * 3 + 1] = b.y;
        posicoes[i * 3 + 2] = b.z;
      });
      geoBrasas.attributes.position.needsUpdate = true;

      // Anel gira; emblema balança suave; tudo acompanha o mouse.
      texAnel.offset.x = (t * 0.03 * mov) % 1;
      anel.rotation.y = t * 0.25 * mov;
      atual.x += (alvo.x - atual.x) * 0.05;
      atual.y += (alvo.y - atual.y) * 0.05;
      mundo.rotation.y = atual.x * 0.12;
      mundo.rotation.x = atual.y * 0.08;
      emblema.rotation.y = Math.sin(t * 0.45) * 0.35 * mov + atual.x * 0.25;
      emblema.rotation.x = atual.y * 0.08;
      emblema.position.y = yBase + Math.sin(t * 0.9) * 0.08 * mov;
      vidros.forEach(({ m, y, f }) => {
        m.position.y = y + Math.sin(t * 0.6 + f) * 0.18 * mov;
        m.rotation.y = Math.sin(t * 0.4 + f) * 0.12 * mov;
      });

      renderer.render(cena, camera);
      if (quadro++ === 1) setPronta(true);
      if (!reduzir || quadro < 3) id = requestAnimationFrame(render);
    }
    let id = requestAnimationFrame(render);

    function visibilidade() {
      cancelAnimationFrame(id);
      if (document.visibilityState === "visible") id = requestAnimationFrame(render);
    }
    document.addEventListener("visibilitychange", visibilidade);

    return () => {
      cancelAnimationFrame(id);
      observador.disconnect();
      window.removeEventListener("pointermove", aoMover);
      document.removeEventListener("visibilitychange", visibilidade);
      cena.traverse((o) => {
        const m = o as THREE.Mesh;
        m.geometry?.dispose();
        const mats = Array.isArray(m.material) ? m.material : m.material ? [m.material] : [];
        mats.forEach((mat) => {
          (mat as THREE.MeshBasicMaterial).map?.dispose();
          mat.dispose();
        });
      });
      cena.environment?.dispose();
      pmrem.dispose();
      renderer.dispose();
      renderer.domElement.remove();
    };
  }, []);

  return (
    <div ref={caixa} aria-hidden className="absolute inset-0">
      {/* Enquanto o 3D carrega, um brilho suave no lugar do emblema. */}
      {!pronta && <div className="absolute top-[22%] left-[30%] size-56 rounded-full bg-white/10 blur-2xl" />}
    </div>
  );
}
