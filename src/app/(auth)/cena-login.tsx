"use client";

import { useEffect, useRef, useState } from "react";
import * as THREE from "three";
import { RoomEnvironment } from "three/examples/jsm/environments/RoomEnvironment.js";
import { RoundedBoxGeometry } from "three/examples/jsm/geometries/RoundedBoxGeometry.js";
import { DRACOLoader } from "three/examples/jsm/loaders/DRACOLoader.js";
import { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader.js";

/**
 * Cena 3D do login (three.js): o emblema oficial da UMP como insígnia esmaltada, modelado no Blender
 * (`scripts/emblema-blender.py` → `public/marca/emblema-ump.glb`, comprimido com Draco). Placas de vidro ao
 * fundo, brilho da chama, reflexo passeando e paralaxe com o mouse. Dá para arrastar o emblema (gira com inércia)
 * e clicar nele (giro completo).
 * Só roda no computador (o painel não aparece no celular); respeita "reduzir movimento".
 * É carregado sob demanda por `painel-3d.tsx`, para o three.js não pesar no celular.
 */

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
    renderer.toneMapping = THREE.NeutralToneMapping; // preserva o azul e o vermelho oficiais
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.domElement.style.cssText = "position:absolute;inset:0;width:100%;height:100%";
    el.appendChild(renderer.domElement);

    const cena = new THREE.Scene();
    const pmrem = new THREE.PMREMGenerator(renderer);
    cena.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;

    const camera = new THREE.PerspectiveCamera(32, 1, 0.1, 100);
    camera.position.set(0, 0, 15);
    const luz = new THREE.DirectionalLight(0xffffff, 0.95);
    luz.position.set(-4, 6, 8);
    const luzChama = new THREE.PointLight(0xff6a2a, 1.2, 8, 1.6);
    const luzRecorte = new THREE.DirectionalLight(0x9fb0ff, 1.1);
    luzRecorte.position.set(5, -2, -4);
    cena.add(luz, luzRecorte, new THREE.AmbientLight(0xc9ccff, 0.15));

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

    // Emblema modelado no Blender; aparece quando o arquivo chega (a cena já roda com o fundo).
    const emblema = new THREE.Group();
    let modelo: THREE.Object3D | null = null;
    const draco = new DRACOLoader().setDecoderPath("/draco/").setDecoderConfig({ type: "wasm" });
    let desmontado = false;
    new GLTFLoader().setDRACOLoader(draco).load("/marca/emblema-ump.glb", (gltf) => {
      draco.dispose();
      if (desmontado) return;
      gltf.scene.traverse((o) => {
        // Esmalte com reflexo contido, para o azul e o vermelho oficiais não lavarem sob a luz.
        const m = (o as THREE.Mesh).material as THREE.MeshPhysicalMaterial | undefined;
        if (!m) return;
        m.envMapIntensity = m.metalness > 0.5 ? 0.8 : 0.12;
        if (m.metalness < 0.5) {
          m.roughness = Math.max(m.roughness, 0.5);
          m.clearcoat = 0.15;
          m.specularIntensity = 0.25;
        }
      });
      emblema.add(gltf.scene);
      modelo = gltf.scene;
      acordar();
    });

    // Brilho quente atrás das chamas e luz que tremula no esmalte.
    const brilho = new THREE.Sprite(
      new THREE.SpriteMaterial({ map: texturaBrilho(), transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false }),
    );
    brilho.scale.set(6, 6, 1);
    brilho.position.set(0, 2.6, -0.6);
    emblema.add(brilho);
    luzChama.position.set(0, 2, 3);
    emblema.add(luzChama);

    emblema.position.set(-0.1, 0.35, 0.4);
    // Em painéis baixos o texto ocupa mais espaço: o emblema diminui e sobe.
    let yBase = 0.35;
    let escala = 0.5;
    mundo.add(emblema);

    // Interação: o mouse inclina a cena (paralaxe); sobre o emblema ele cresce e a chama aviva; arrastar gira
    // (com inércia, voltando de frente ao parar) e um clique dá um giro completo.
    const VOLTA = Math.PI * 2;
    const alvo = { x: 0, y: 0 };
    const atual = { x: 0, y: 0 };
    const raio = new THREE.Raycaster();
    const ponteiro = new THREE.Vector2(9, 9); // fora da tela até o mouse entrar
    let sobre = false;
    let arrastando = false;
    let deslocou = 0;
    let ultimoX = 0;
    let ultimoY = 0;
    let giro = 0;
    let velGiro = 0;
    let inclina = 0;
    let realce = 0;
    let pulso = 0;

    function aoMover(e: PointerEvent) {
      const r = el!.getBoundingClientRect();
      const nx = (e.clientX - r.left) / r.width;
      const ny = (e.clientY - r.top) / r.height;
      alvo.x = (nx - 0.5) * 2;
      alvo.y = (ny - 0.5) * 2;
      ponteiro.set(nx * 2 - 1, -(ny * 2 - 1));
      if (arrastando) {
        const dx = e.clientX - ultimoX;
        const dy = e.clientY - ultimoY;
        ultimoX = e.clientX;
        ultimoY = e.clientY;
        deslocou += Math.abs(dx) + Math.abs(dy);
        giro += dx * 0.012;
        velGiro = velGiro * 0.5 + dx * 0.006;
        inclina = Math.max(-0.6, Math.min(0.6, inclina + dy * 0.006));
      }
      acordar();
    }
    function aoApertar(e: PointerEvent) {
      if (!sobre || e.button !== 0) return;
      e.preventDefault();
      arrastando = true;
      deslocou = 0;
      velGiro = 0;
      ultimoX = e.clientX;
      ultimoY = e.clientY;
      el!.setPointerCapture(e.pointerId);
      acordar();
    }
    function aoSoltar(e: PointerEvent) {
      if (!arrastando) return;
      arrastando = false;
      if (el!.hasPointerCapture(e.pointerId)) el!.releasePointerCapture(e.pointerId);
      if (deslocou < 5) {
        // Clique: giro completo e a chama aviva (sem o giro para quem pediu menos movimento).
        if (!reduzir) velGiro = 0.34;
        pulso = 1;
      }
      acordar();
    }
    function aoSair() {
      ponteiro.set(9, 9);
      acordar();
    }
    window.addEventListener("pointermove", aoMover);
    el.addEventListener("pointerdown", aoApertar);
    el.addEventListener("pointerup", aoSoltar);
    el.addEventListener("pointercancel", aoSoltar);
    el.addEventListener("pointerleave", aoSair);

    function ajustar() {
      const w = el!.clientWidth;
      const h = el!.clientHeight;
      renderer.setSize(w, h, false);
      camera.aspect = w / h;
      camera.position.z = 15 / Math.min(1, camera.aspect * 1.25);
      camera.updateProjectionMatrix();
      // Sem texto embaixo: o emblema ocupa o painel, centralizado um pouco abaixo do logo do topo.
      const k = Math.min(1, Math.max(0.75, h / 860));
      escala = 0.62 * k;
      yBase = -0.25;
    }
    const observador = new ResizeObserver(ajustar);
    observador.observe(el);
    ajustar();

    const relogio = new THREE.Clock();
    let anterior = performance.now();
    let quadro = 0;
    let id = 0;
    function render() {
      const t = relogio.getElapsedTime();
      const agora = performance.now();
      const passos = Math.min(3, (agora - anterior) / (1000 / 60)); // quadros de 60 Hz desde o último
      anterior = agora;
      const mov = reduzir ? 0 : 1;
      const suave = (k: number) => 1 - Math.pow(1 - k, passos);

      // Mouse sobre o emblema?
      if (modelo && !arrastando) {
        raio.setFromCamera(ponteiro, camera);
        sobre = raio.intersectObject(modelo, true).length > 0;
      }
      el!.style.cursor = arrastando ? "grabbing" : sobre ? "grab" : "";
      realce += ((sobre || arrastando ? 1 : 0) - realce) * suave(0.12);

      // Giro do usuário: inércia, depois volta de frente para a volta inteira mais próxima.
      if (!arrastando) {
        giro += velGiro * passos;
        velGiro *= Math.pow(0.955, passos);
        if (Math.abs(velGiro) < 0.004) giro += (Math.round(giro / VOLTA) * VOLTA - giro) * suave(0.07);
        inclina -= inclina * suave(0.08);
      }
      pulso *= Math.pow(0.94, passos);

      brilho.material.opacity = 0.55 + realce * 0.2 + pulso * 0.4 + (Math.sin(t * 7) * 0.06 + Math.sin(t * 12.7) * 0.04) * mov;
      brilho.scale.setScalar(6 * (1 + pulso * 0.35));
      luzChama.intensity = 1.2 + realce * 0.6 + pulso * 2 + Math.sin(t * 13) * 0.3 * mov;
      luz.position.x = -4 + Math.sin(t * 0.35) * 3 * mov; // reflexo passeando pelo esmalte

      // Balanço automático some enquanto a pessoa interage; a cena acompanha o mouse.
      atual.x += (alvo.x - atual.x) * suave(0.05);
      atual.y += (alvo.y - atual.y) * suave(0.05);
      const livre = 1 - realce;
      mundo.rotation.y = atual.x * 0.12;
      mundo.rotation.x = atual.y * 0.08;
      emblema.rotation.y = Math.sin(t * 0.4) * 0.42 * mov * livre + atual.x * (0.25 + realce * 0.2) + giro;
      emblema.rotation.x = atual.y * (0.08 + realce * 0.12) + inclina;
      emblema.scale.setScalar(escala * (1 + realce * 0.05 + pulso * 0.04));
      emblema.position.y = yBase + Math.sin(t * 0.9) * 0.08 * mov;
      vidros.forEach(({ m, y, f }) => {
        m.position.y = y + Math.sin(t * 0.6 + f) * 0.18 * mov;
        m.rotation.y = Math.sin(t * 0.4 + f) * 0.12 * mov;
      });

      renderer.render(cena, camera);
      if (quadro++ === 1) setPronta(true);

      // Com "reduzir movimento" só desenha enquanto há algo mudando (interação, inércia, volta).
      const ocupado =
        arrastando ||
        Math.abs(velGiro) > 1e-4 ||
        Math.abs(giro - Math.round(giro / VOLTA) * VOLTA) > 1e-3 ||
        Math.abs(inclina) > 1e-3 ||
        pulso > 0.01 ||
        Math.abs(realce - (sobre ? 1 : 0)) > 0.01 ||
        Math.abs(alvo.x - atual.x) + Math.abs(alvo.y - atual.y) > 1e-3;
      id = !reduzir || ocupado || quadro < 3 ? requestAnimationFrame(render) : 0;
    }
    function acordar() {
      if (id === 0 && document.visibilityState === "visible") {
        anterior = performance.now();
        id = requestAnimationFrame(render);
      }
    }
    acordar();

    function visibilidade() {
      cancelAnimationFrame(id);
      id = 0;
      acordar();
    }
    document.addEventListener("visibilitychange", visibilidade);

    return () => {
      desmontado = true;
      cancelAnimationFrame(id);
      observador.disconnect();
      window.removeEventListener("pointermove", aoMover);
      el.removeEventListener("pointerdown", aoApertar);
      el.removeEventListener("pointerup", aoSoltar);
      el.removeEventListener("pointercancel", aoSoltar);
      el.removeEventListener("pointerleave", aoSair);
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
    <div ref={caixa} aria-hidden className="absolute inset-0 touch-none select-none">
      {/* Enquanto o 3D carrega, um brilho suave no lugar do emblema. */}
      {!pronta && <div className="absolute top-[22%] left-[30%] size-56 rounded-full bg-white/10 blur-2xl" />}
    </div>
  );
}
