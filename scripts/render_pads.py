#!/usr/bin/env python3
"""Офлайн-рендер превью геймпадов для XPadFourge (Blender headless, Cycles/CPU).

Скрипт детерминированный: одинаковый вход -> одинаковый выход.
Запуск:
    python3 scripts/render_pads.py
    python3 scripts/render_pads.py --only series-x --colors carbon-black,robot-white
    python3 scripts/render_pads.py --blender ~/.local/opt/blender-4.2.23-linux-x64/blender

Если запущен не из Blender, скрипт сам перезапускает себя через найденный
blender. Картинки складываются в assets/pads/<model>/<color>/pad@2x.png
(1120x700) и pad@3x.png (1680x1050) с прозрачным фоном.
"""

import argparse
import os
import subprocess
import sys

HERE = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))

MODELS = {
    "series-x": {
        "gltf": "models/xbox-series-x-white/xbox-controller.gltf",
        "colors": {
            "carbon-black": "#0f1012",
            "robot-white": "#e8eaed",
            "shock-blue": "#2f7ce0",
            "pulse-red": "#c92b2b",
            "velocity-green": "#2fbf3f",
        },
        # В этой модели корпус в текстуре — светло-серый (171/205),
        # остальные детали чёрные/цветные. Перекрашиваем только светлые
        # нейтральные пиксели, сохраняя буквы ABXY и тёмные детали.
        "recolor": {"threshold": 0.25, "normalize": 0.41},
        # View/Menu в модели окрашены в цвет корпуса; делаем их тёмными,
        # чтобы они не сливались со светлым корпусом.
        "dark_small_buttons": True,
    },
    "elite-2": {
        "gltf": "models/xbox-elite/scene.gltf",
        "colors": {
            "carbon-black": None,  # оригинальная текстура
        },
        "recolor": None,
    },
}

SIZES = [(1120, 700, "@2x"), (1680, 1050, "@3x")]

# Ракурс «сверху-спереди», как в Xbox Accessories.
CAM_DIR = (0.0, -0.62, 0.78)


def parse_args():
    parser = argparse.ArgumentParser()
    parser.add_argument("--blender", default=os.environ.get("BLENDER"))
    parser.add_argument("--out", default=os.path.join(HERE, "assets", "pads"))
    parser.add_argument("--only", default="")
    parser.add_argument("--colors", default="")
    parser.add_argument("--samples", type=int, default=48)
    parser.add_argument("--skip-existing", action="store_true")
    argv = sys.argv[1:]
    if "--" in argv:
        argv = argv[argv.index("--") + 1 :]
    return parser.parse_args(argv)


def find_blender(explicit):
    candidates = [
        explicit,
        os.environ.get("BLENDER"),
        os.path.expanduser("~/.local/opt/blender-4.2.23-linux-x64/blender"),
        "blender",
    ]
    for c in candidates:
        if not c:
            continue
        if os.path.isfile(c) and os.access(c, os.X_OK):
            return c
        if c == "blender":
            which = subprocess.run(
                ["bash", "-lc", "command -v blender"],
                capture_output=True,
                text=True,
            )
            if which.returncode == 0 and which.stdout.strip():
                return which.stdout.strip()
    return None


def srgb_to_linear(c):
    return c / 12.92 if c <= 0.04045 else ((c + 0.055) / 1.055) ** 2.4


def hex_to_linear(h):
    h = h.lstrip("#")
    return tuple(srgb_to_linear(int(h[i : i + 2], 16) / 255.0) for i in (0, 2, 4))


# --------------------------------------------------------------------------
# Код ниже выполняется только внутри Blender.
# --------------------------------------------------------------------------
def main_blender(args):
    import bpy
    import mathutils

    out_dir = args.out
    only = [m.strip() for m in args.only.split(",") if m.strip()]
    colors_filter = [c.strip() for c in args.colors.split(",") if c.strip()]

    for model_id, model in MODELS.items():
        if only and model_id not in only:
            continue
        gltf = os.path.join(HERE, model["gltf"])
        if not os.path.isfile(gltf):
            print(f"[skip] нет модели: {gltf}")
            continue

        for color_id, color_hex in model["colors"].items():
            if colors_filter and color_id not in colors_filter:
                continue
            target_dir = os.path.join(out_dir, model_id, color_id)
            os.makedirs(target_dir, exist_ok=True)
            if args.skip_existing and all(
                os.path.isfile(os.path.join(target_dir, f"pad{suf}.png"))
                for _, _, suf in SIZES
            ):
                print(f"[skip] уже есть: {model_id}/{color_id}")
                continue

            build_scene(gltf, model, color_hex, args.samples)
            for width, height, suf in SIZES:
                scene = bpy.context.scene
                scene.render.resolution_x = width
                scene.render.resolution_y = height
                scene.render.filepath = os.path.join(target_dir, f"pad{suf}.png")
                bpy.ops.render.render(write_still=True)
                print(f"[ok] {scene.render.filepath}")


def build_scene(gltf, model, color_hex, samples):
    import bpy
    import mathutils

    bpy.ops.wm.read_factory_settings(use_empty=True)
    bpy.ops.import_scene.gltf(filepath=gltf)

    if model.get("dark_small_buttons"):
        darken_small_buttons()

    meshes = [o for o in bpy.data.objects if o.type == "MESH"]
    mn = mathutils.Vector((1e9,) * 3)
    mx = mathutils.Vector((-1e9,) * 3)
    for obj in meshes:
        for corner in obj.bound_box:
            w = obj.matrix_world @ mathutils.Vector(corner)
            for i in range(3):
                mn[i] = min(mn[i], w[i])
                mx[i] = max(mx[i], w[i])
    center = (mn + mx) / 2
    size = max(mx - mn)

    # Центрируем и нормируем модель через общий пустой-родитель.
    root = bpy.data.objects.new("RenderRoot", None)
    bpy.context.scene.collection.objects.link(root)
    for obj in list(bpy.data.objects):
        if obj.parent is None and obj is not root:
            obj.parent = root
    root.scale = (1.0 / size,) * 3
    root.location = -center / size
    bpy.context.view_layer.update()

    recolor_materials(model, color_hex)

    # Камера.
    cam_data = bpy.data.cameras.new("XPadFourgeCam")
    cam = bpy.data.objects.new("XPadFourgeCam", cam_data)
    bpy.context.scene.collection.objects.link(cam)
    bpy.context.scene.camera = cam
    cam_data.lens = 58.0
    direction = mathutils.Vector(CAM_DIR).normalized()
    cam.location = direction * 2.45
    cam.rotation_euler = (-cam.location).to_track_quat("-Z", "Y").to_euler()

    # Свет: 3-point + нейтральное окружение (фон прозрачный).
    def add_area(name, loc, energy, size_):
        data = bpy.data.lights.new(name, "AREA")
        data.energy = energy
        data.size = size_
        obj = bpy.data.objects.new(name, data)
        bpy.context.scene.collection.objects.link(obj)
        obj.location = loc
        obj.rotation_euler = (
            mathutils.Vector((0, 0, 0)) - mathutils.Vector(loc)
        ).to_track_quat("-Z", "Y").to_euler()
        return obj

    add_area("Key", (-1.4, -2.0, 2.4), 220.0, 2.0)
    add_area("Fill", (2.0, -1.0, 1.2), 70.0, 2.5)
    add_area("Rim", (0.0, 2.2, 2.0), 120.0, 2.0)

    world = bpy.data.worlds.new("StudioWorld")
    world.use_nodes = True
    bg = world.node_tree.nodes["Background"]
    bg.inputs[0].default_value = (0.02, 0.02, 0.022, 1.0)
    bg.inputs[1].default_value = 1.0
    bpy.context.scene.world = world

    scene = bpy.context.scene
    scene.render.engine = "CYCLES"
    scene.cycles.device = "CPU"
    scene.cycles.samples = samples
    scene.cycles.use_denoising = True
    scene.cycles.seed = 0
    scene.render.film_transparent = True
    scene.render.image_settings.file_format = "PNG"
    scene.render.image_settings.color_mode = "RGBA"
    scene.render.image_settings.color_depth = "8"
    scene.render.resolution_percentage = 100
    scene.view_settings.view_transform = "Khronos PBR Neutral"
    try:
        scene.view_settings.look = "None"
    except TypeError:
        pass


def darken_small_buttons():
    """Красит кнопки View/Menu (маленькие компоненты у Guide) в тёмный материал."""
    import bpy
    import bmesh
    import mathutils

    for obj in [o for o in bpy.data.objects if o.type == "MESH"]:
        mesh = obj.data
        bm = bmesh.new()
        bm.from_mesh(mesh)
        bm.verts.ensure_lookup_table()
        seen = set()
        target_faces = set()
        for v in bm.verts:
            if v.index in seen:
                continue
            stack = [v]
            seen.add(v.index)
            verts = []
            while stack:
                cur = stack.pop()
                verts.append(cur)
                for edge in cur.link_edges:
                    other = edge.other_vert(cur)
                    if other.index not in seen:
                        seen.add(other.index)
                        stack.append(other)
            if len(verts) < 20:
                continue
            mn = mathutils.Vector((1e9,) * 3)
            mx = mathutils.Vector((-1e9,) * 3)
            for vv in verts:
                w = obj.matrix_world @ vv.co
                for i in range(3):
                    mn[i] = min(mn[i], w[i])
                    mx[i] = max(mx[i], w[i])
            c = (mn + mx) / 2
            dims = mx - mn
            # Компоненты кнопок View/Menu (проверено по геометрии модели).
            if (
                abs(abs(c.x) - 0.059) < 0.012
                and -0.455 < c.y < -0.425
                and 0.155 < c.z < 0.200
                and max(dims) < 0.060
            ):
                for vv in verts:
                    for face in vv.link_faces:
                        target_faces.add(face)
        if target_faces:
            mat = bpy.data.materials.get("SmallButtons")
            if mat is None:
                mat = bpy.data.materials.new("SmallButtons")
                mat.use_nodes = True
                bsdf = mat.node_tree.nodes.get("Principled BSDF")
                bsdf.inputs["Base Color"].default_value = (0.009, 0.009, 0.010, 1.0)
                bsdf.inputs["Roughness"].default_value = 0.32
            if mat.name not in [m.name for m in mesh.materials]:
                mesh.materials.append(mat)
            idx = [m.name for m in mesh.materials].index(mat.name)
            for face in target_faces:
                face.material_index = idx
            bm.to_mesh(mesh)
            mesh.update()
        bm.free()


def recolor_materials(model, color_hex):
    """Вставляет в материалы узел перекраски светлых нейтральных участков."""
    import bpy

    recolor = model.get("recolor")
    if not recolor or not color_hex:
        return
    theme = hex_to_linear(color_hex)
    threshold = recolor["threshold"]
    normalize = recolor["normalize"]

    for mat in bpy.data.materials:
        if not mat.use_nodes:
            continue
        nodes = mat.node_tree.nodes
        links = mat.node_tree.links
        # Ищем изображение диффузной текстуры, подключённое к Base Color.
        base_socket = None
        for node in nodes:
            if node.type == "BSDF_PRINCIPLED":
                base_socket = node.inputs.get("Base Color")
                break
        if base_socket is None or not base_socket.is_linked:
            continue
        src = base_socket.links[0].from_node
        if src.type != "TEX_IMAGE":
            continue

        bw = nodes.new("ShaderNodeRGBToBW")
        bw.location = (-700, -200)
        links.new(src.outputs["Color"], bw.inputs["Color"])

        # Яркость/нормировка: body=1.0, затем умножаем на цвет темы.
        div = nodes.new("ShaderNodeMath")
        div.operation = "MULTIPLY"
        div.inputs[1].default_value = 1.0 / normalize
        div.location = (-500, -200)
        links.new(bw.outputs["Val"], div.inputs[0])

        clamp = nodes.new("ShaderNodeMath")
        clamp.operation = "MINIMUM"
        clamp.inputs[1].default_value = 1.15
        clamp.location = (-350, -200)
        links.new(div.outputs[0], clamp.inputs[0])

        scale = nodes.new("ShaderNodeMixRGB")
        scale.blend_type = "MULTIPLY"
        scale.inputs["Fac"].default_value = 1.0
        scale.inputs["Color1"].default_value = (*theme, 1.0)
        scale.inputs["Color2"].default_value = (1.0, 1.0, 1.0, 1.0)
        scale.location = (-350, -400)
        links.new(clamp.outputs[0], scale.inputs["Color2"])

        step = nodes.new("ShaderNodeMath")
        step.operation = "GREATER_THAN"
        step.inputs[1].default_value = threshold
        step.location = (-350, 50)
        links.new(bw.outputs["Val"], step.inputs[0])

        # Перекрашиваем только нейтральные (серые) пиксели, чтобы не
        # затронуть цветные буквы ABXY.
        sep = nodes.new("ShaderNodeSeparateColor")
        sep.mode = "RGB"
        sep.location = (-700, 200)
        links.new(src.outputs["Color"], sep.inputs["Color"])

        max_rg = nodes.new("ShaderNodeMath")
        max_rg.operation = "MAXIMUM"
        max_rg.location = (-520, 280)
        links.new(sep.outputs["Red"], max_rg.inputs[0])
        links.new(sep.outputs["Green"], max_rg.inputs[1])
        max_c = nodes.new("ShaderNodeMath")
        max_c.operation = "MAXIMUM"
        max_c.location = (-360, 280)
        links.new(max_rg.outputs[0], max_c.inputs[0])
        links.new(sep.outputs["Blue"], max_c.inputs[1])

        min_rg = nodes.new("ShaderNodeMath")
        min_rg.operation = "MINIMUM"
        min_rg.location = (-520, 420)
        links.new(sep.outputs["Red"], min_rg.inputs[0])
        links.new(sep.outputs["Green"], min_rg.inputs[1])
        min_c = nodes.new("ShaderNodeMath")
        min_c.operation = "MINIMUM"
        min_c.location = (-360, 420)
        links.new(min_rg.outputs[0], min_c.inputs[0])
        links.new(sep.outputs["Blue"], min_c.inputs[1])

        chroma = nodes.new("ShaderNodeMath")
        chroma.operation = "SUBTRACT"
        chroma.location = (-200, 340)
        links.new(max_c.outputs[0], chroma.inputs[0])
        links.new(min_c.outputs[0], chroma.inputs[1])

        neutral = nodes.new("ShaderNodeMath")
        neutral.operation = "LESS_THAN"
        neutral.inputs[1].default_value = 0.06
        neutral.location = (-50, 340)
        links.new(chroma.outputs[0], neutral.inputs[0])

        fac = nodes.new("ShaderNodeMath")
        fac.operation = "MULTIPLY"
        fac.location = (50, 120)
        links.new(step.outputs[0], fac.inputs[0])
        links.new(neutral.outputs[0], fac.inputs[1])

        mix = nodes.new("ShaderNodeMixRGB")
        mix.blend_type = "MIX"
        mix.location = (220, -150)
        links.new(fac.outputs[0], mix.inputs["Fac"])
        links.new(src.outputs["Color"], mix.inputs["Color1"])
        links.new(scale.outputs["Color"], mix.inputs["Color2"])
        links.new(mix.outputs["Color"], base_socket)

        # Матовая фактура корпуса.
        for node in nodes:
            if node.type == "BSDF_PRINCIPLED":
                rough = node.inputs.get("Roughness")
                if rough is not None and not rough.is_linked:
                    rough.default_value = 0.55


if __name__ == "__main__":
    args = parse_args()
    try:
        import bpy  # noqa: F401
    except ImportError:
        blender = find_blender(args.blender)
        if not blender:
            print(
                "Blender не найден. Установите Blender 4.2 LTS и передайте "
                "--blender /путь/к/blender",
                file=sys.stderr,
            )
            sys.exit(2)
        os.execvp(
            blender,
            [blender, "-b", "--factory-startup", "--python", os.path.abspath(__file__), "--", *sys.argv[1:]],
        )
    else:
        main_blender(args)
