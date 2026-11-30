"""Modela o emblema da UMP em 3D no Blender e exporta `public/marca/emblema-ump.glb` (usado no login).

Parte do contorno traçado da arte oficial (`scripts/emblema-contorno.json`, 10 unidades de altura, com os anéis
dos frisos já calculados) e monta uma insígnia de esmalte duro: chapa de prata, esmalte branco, azul e vermelho,
e frisos de prata em relevo contornando cada cor.

Uso:  blender -b -P scripts/emblema-blender.py [-- --previa caminho.png]
"""

import json
import math
import sys
from pathlib import Path

import bmesh
import bpy
from mathutils import Vector

RAIZ = Path(__file__).resolve().parent.parent
CONTORNO = RAIZ / "scripts" / "emblema-contorno.json"
SAIDA = RAIZ / "public" / "marca" / "emblema-ump.glb"

argv = sys.argv[sys.argv.index("--") + 1 :] if "--" in sys.argv else []
PREVIA = Path(argv[argv.index("--previa") + 1]) if "--previa" in argv else None


def limpar_cena():
    bpy.ops.wm.read_factory_settings(use_empty=True)


def material(nome, cor, metal=0.0, aspereza=0.35, verniz=0.0):
    m = bpy.data.materials.new(nome)
    m.use_nodes = True
    p = m.node_tree.nodes["Principled BSDF"]
    p.inputs["Base Color"].default_value = (*cor, 1)
    p.inputs["Metallic"].default_value = metal
    p.inputs["Roughness"].default_value = aspereza
    if "Coat Weight" in p.inputs:
        p.inputs["Coat Weight"].default_value = verniz
        p.inputs["Coat Roughness"].default_value = 0.06
    return m


def srgb(h):
    """#rrggbb → cor linear (o glTF/Blender trabalham em linear)."""
    def canal(c):
        c /= 255
        return c / 12.92 if c <= 0.04045 else ((c + 0.055) / 1.055) ** 2.4
    return tuple(canal(int(h[i : i + 2], 16)) for i in (1, 3, 5))


def peca(nome, contornos, z_de, z_ate, chanfro, mat):
    """Curva 2D preenchida (contorno + furos) extrudada de `z_de` a `z_ate`, com chanfro arredondado → malha."""
    curva = bpy.data.curves.new(nome, "CURVE")
    curva.dimensions = "2D"
    curva.fill_mode = "BOTH"
    curva.extrude = max(0.0, (z_ate - z_de) / 2 - chanfro)
    curva.bevel_depth = chanfro
    curva.bevel_resolution = 4
    for forma in contornos:
        for anel in [forma["c"], *forma["f"]]:
            s = curva.splines.new("POLY")
            s.points.add(len(anel) - 1)
            for ponto, (x, y) in zip(s.points, anel):
                ponto.co = (x, y, 0, 1)
            s.use_cyclic_u = True
    obj = bpy.data.objects.new(nome, curva)
    bpy.context.collection.objects.link(obj)
    obj.location.z = (z_de + z_ate) / 2
    bpy.context.view_layer.objects.active = obj
    obj.select_set(True)
    bpy.ops.object.convert(target="MESH")
    obj = bpy.context.active_object
    obj.select_set(False)
    obj.data.materials.append(mat)

    bm = bmesh.new()
    bm.from_mesh(obj.data)
    bmesh.ops.remove_doubles(bm, verts=bm.verts, dist=1e-5)
    for f in bm.faces:
        f.smooth = abs(f.normal.z) <= 0.92  # faces planas retas; paredes e chanfros suaves
    bm.to_mesh(obj.data)
    bm.free()
    mod = obj.modifiers.new("normais", "WEIGHTED_NORMAL")
    mod.keep_sharp = True
    return obj


def montar():
    """Insígnia de esmalte duro: chapa de prata, esmalte branco/azul/vermelho e frisos de prata em relevo
    contornando cada cor (os anéis dos frisos já vêm traçados em `emblema-contorno.json`)."""
    d = json.loads(CONTORNO.read_text(encoding="utf-8"))
    branco = material("esmalte-branco", srgb("#f6f7fc"), aspereza=0.18, verniz=1)
    azul = material("esmalte-azul", srgb("#0052a0"), aspereza=0.18, verniz=1)
    vermelho = material("esmalte-vermelho", srgb("#e0000d"), aspereza=0.18, verniz=1)
    prata = material("prata", srgb("#e4e7ef"), metal=1, aspereza=0.16)

    pecas = [
        # Chapa de prata (verso liso) e chapa das chamas.
        peca("chapa", d["base"], -0.16, 0.04, 0.03, prata),
        peca("chapa-chamas", d["chama_cheia"], -0.16, 0.04, 0.03, prata),
        # Esmalte depositado (um pouco abaixo dos frisos).
        peca("esmalte-branco", d["branco"], 0.0, 0.09, 0, branco),
        peca("esmalte-azul", d["azul"], 0.0, 0.11, 0, azul),
        peca("esmalte-vermelho", d["vermelho"], 0.0, 0.11, 0, vermelho),
        # Frisos de prata em relevo.
        peca("borda", d["borda"], 0.0, 0.13, 0.02, prata),
        peca("friso-azul", d["friso_azul"], 0.0, 0.14, 0.012, prata),
        peca("friso-vermelho", d["friso_vermelho"], 0.0, 0.14, 0.012, prata),
    ]
    raiz = bpy.data.objects.new("emblema-ump", None)
    bpy.context.collection.objects.link(raiz)
    for p in pecas:
        p.parent = raiz
    # Em pé, de frente para -Y (vista frontal do Blender → +Z do three.js depois do glTF).
    raiz.rotation_euler.x = math.radians(90)
    return raiz


def exportar():
    SAIDA.parent.mkdir(parents=True, exist_ok=True)
    bpy.ops.export_scene.gltf(
        filepath=str(SAIDA),
        export_format="GLB",
        export_apply=True,
        export_yup=True,
        export_draco_mesh_compression_enable=True,
        export_draco_mesh_compression_level=7,
    )
    print(f"exportado: {SAIDA} ({SAIDA.stat().st_size // 1024} KB)")


def previa(caminho):
    """Render fotográfico (Cycles) em três quartos, com luz de estúdio, para conferir o modelo."""
    cena = bpy.context.scene
    cam = bpy.data.objects.new("camera", bpy.data.cameras.new("camera"))
    cena.collection.objects.link(cam)
    cam.location = (5.5, -15, 2.5)
    cam.rotation_euler = (Vector((0, 0, 0.3)) - cam.location).to_track_quat("-Z", "Y").to_euler()
    cam.data.lens = 45
    cena.camera = cam
    for nome, pos, forca, tam in [("chave", (-7, -9, 9), 1400, 5), ("recorte", (7, 6, 3), 900, 4), ("preenche", (8, -8, -3), 250, 8)]:
        luz = bpy.data.objects.new(nome, bpy.data.lights.new(nome, "AREA"))
        luz.data.energy = forca
        luz.data.size = tam
        luz.location = pos
        luz.rotation_euler = (Vector((0, 0, 0)) - Vector(pos)).to_track_quat("-Z", "Y").to_euler()
        cena.collection.objects.link(luz)
    mundo = bpy.data.worlds.new("mundo")
    mundo.use_nodes = True
    mundo.node_tree.nodes["Background"].inputs["Color"].default_value = (0.0, 0.025, 0.3, 1)
    mundo.node_tree.nodes["Background"].inputs["Strength"].default_value = 0.6
    cena.world = mundo
    cena.render.engine = "CYCLES"
    cena.cycles.samples = 96
    cena.cycles.use_denoising = True
    cena.view_settings.view_transform = "AgX"
    cena.render.resolution_x, cena.render.resolution_y = 700, 1000
    cena.render.filepath = str(caminho)
    bpy.ops.render.render(write_still=True)


limpar_cena()
montar()
exportar()
if PREVIA:
    previa(PREVIA)
