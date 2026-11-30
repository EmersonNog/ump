"""Modela o emblema da UMP em 3D no Blender e exporta `public/marca/emblema-ump.glb` (usado no login).

Parte do contorno traçado da arte oficial (`scripts/emblema-contorno.json`, 10 unidades de altura) e monta uma
insígnia esmaltada: base branca com borda prateada, traços azuis em relevo nas duas faces e chamas vermelhas.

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


def peca(nome, contornos, meia_espessura, chanfro, z, face, lateral):
    """Curva 2D preenchida (contorno + furos) → extrusão com chanfro arredondado → malha."""
    curva = bpy.data.curves.new(nome, "CURVE")
    curva.dimensions = "2D"
    curva.fill_mode = "BOTH"
    curva.extrude = meia_espessura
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
    obj.location.z = z
    bpy.context.view_layer.objects.active = obj
    obj.select_set(True)
    bpy.ops.object.convert(target="MESH")
    obj = bpy.context.active_object
    obj.select_set(False)

    # Material: face (frente/verso) e lateral (paredes e chanfro).
    obj.data.materials.append(face)
    obj.data.materials.append(lateral)
    bm = bmesh.new()
    bm.from_mesh(obj.data)
    bmesh.ops.remove_doubles(bm, verts=bm.verts, dist=1e-5)
    for f in bm.faces:
        f.material_index = 0 if abs(f.normal.z) > 0.92 else 1
        f.smooth = abs(f.normal.z) <= 0.92
    bm.to_mesh(obj.data)
    bm.free()
    mod = obj.modifiers.new("normais", "WEIGHTED_NORMAL")
    mod.keep_sharp = True
    return obj


def montar():
    dados = json.loads(CONTORNO.read_text(encoding="utf-8"))
    branco = material("esmalte-branco", srgb("#f6f7fc"), aspereza=0.32, verniz=1)
    azul = material("esmalte-azul", srgb("#0052a0"), aspereza=0.28, verniz=1)
    vermelho = material("esmalte-vermelho", srgb("#e0000d"), aspereza=0.28, verniz=1)
    vermelho_lado = material("vermelho-lateral", srgb("#b4000b"), aspereza=0.35)
    prata = material("prata", srgb("#dfe3ee"), metal=1, aspereza=0.22)

    pecas = [
        peca("base", dados["base"], 0.1, 0.035, 0, branco, prata),
        peca("tracos-frente", dados["azul"], 0.03, 0.03, 0.15, azul, prata),
        peca("tracos-verso", dados["azul"], 0.03, 0.03, -0.15, azul, prata),
        peca("chamas", dados["vermelho"], 0.14, 0.045, 0, vermelho, vermelho_lado),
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
    """Render rápido (Eevee) para conferir o modelo."""
    cena = bpy.context.scene
    cam = bpy.data.objects.new("camera", bpy.data.cameras.new("camera"))
    cena.collection.objects.link(cam)
    cam.location = (3.5, -16, 1.5)
    cam.rotation_euler = (math.radians(85), 0, math.radians(12))
    cena.camera = cam
    for nome, pos, forca in [("chave", (-6, -8, 8), 900), ("recorte", (6, 4, -2), 500)]:
        luz = bpy.data.objects.new(nome, bpy.data.lights.new(nome, "AREA"))
        luz.data.energy = forca
        luz.data.size = 6
        luz.location = pos
        luz.rotation_euler = (Vector((0, 0, 0)) - Vector(pos)).to_track_quat("-Z", "Y").to_euler()
        cena.collection.objects.link(luz)
    mundo = bpy.data.worlds.new("mundo")
    mundo.use_nodes = True
    mundo.node_tree.nodes["Background"].inputs["Color"].default_value = (0.0, 0.03, 0.35, 1)
    cena.world = mundo
    cena.render.engine = "BLENDER_EEVEE_NEXT" if "BLENDER_EEVEE_NEXT" in {e.identifier for e in bpy.types.RenderSettings.bl_rna.properties["engine"].enum_items} else "BLENDER_EEVEE"
    cena.render.resolution_x, cena.render.resolution_y = 600, 900
    cena.render.filepath = str(caminho)
    bpy.ops.render.render(write_still=True)


limpar_cena()
montar()
exportar()
if PREVIA:
    previa(PREVIA)
