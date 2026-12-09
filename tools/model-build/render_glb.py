# 渲染对比：把 GLB 在 Blender 里摆正（脚底 z=0、居中、正面朝 -Y），用 Workbench 贴图模式
# 渲一张正面 PNG，用于核对"贴图方向/比例/接缝"是否与原模型一致。
# 用法：blender --background --python _render_glb.py -- <in.glb> <out.png> [front|three-quarter]
import bpy, sys, os, math
from mathutils import Vector

argv = sys.argv[sys.argv.index("--") + 1:]
IN = argv[0]; OUT = argv[1]; MODE = argv[2] if len(argv) > 2 else "front"

bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.ops.import_scene.gltf(filepath=IN)
objs = [o for o in bpy.data.objects]
meshes = sorted([o for o in objs if o.type == "MESH"], key=lambda o: -len(o.data.vertices))
target = meshes[0]

# 计算包围盒并把角色摆正：脚底 z=0，x/y 居中
pts = [target.matrix_world @ Vector(c) for c in target.bound_box]
mn = Vector((min(p.x for p in pts), min(p.y for p in pts), min(p.z for p in pts)))
mx = Vector((max(p.x for p in pts), max(p.y for p in pts), max(p.z for p in pts)))
h = mx.z - mn.z
scale = 1.75 / h
for o in objs:
    if o.type in ("MESH", "ARMATURE"):
        o.location = (o.location.x * scale - (mn.x + mx.x) / 2 * scale,
                      o.location.y * scale - (mn.y + mx.y) / 2 * scale,
                      o.location.z * scale - mn.z * scale)
        o.scale = (o.scale.x * scale, o.scale.y * scale, o.scale.z * scale)

bpy.context.view_layer.update()
pts = [target.matrix_world @ Vector(c) for c in target.bound_box]
mn = Vector((min(p.x for p in pts), min(p.y for p in pts), min(p.z for p in pts)))
mx = Vector((max(p.x for p in pts), max(p.y for p in pts), max(p.z for p in pts)))
print("render bbox:", tuple(round(v, 3) for v in mn), tuple(round(v, 3) for v in mx))

# 相机
cam_data = bpy.data.cameras.new("Cam")
cam = bpy.data.objects.new("Cam", cam_data)
bpy.context.scene.collection.objects.link(cam)
bpy.context.scene.camera = cam
cx, cy = (mn.x + mx.x) / 2, (mn.y + mx.y) / 2
cz = (mn.z + mx.z) / 2
if MODE == "front":
    cam.location = (cx, cy - 3.2, cz + 0.05)
    cam.rotation_euler = (math.radians(90), 0, 0)
else:
    cam.location = (cx + 1.9, cy - 2.4, cz + 1.15)
    cam.rotation_euler = (math.radians(72), 0, math.radians(38))
cam_data.lens = 60

# 灯光
ld = bpy.data.lights.new("L", "SUN")
ld.energy = 4.0
lo = bpy.data.objects.new("L", ld)
bpy.context.scene.collection.objects.link(lo)
lo.rotation_euler = (math.radians(55), 0, math.radians(30))

scene = bpy.context.scene
scene.render.engine = "BLENDER_WORKBENCH"
scene.display.shading.light = "STUDIO"
scene.display.shading.color_type = "TEXTURE"
scene.display.shading.show_shadows = True
scene.display.shading.show_cavity = True
scene.render.resolution_x = 420
scene.render.resolution_y = 700
scene.render.film_transparent = False
scene.render.filepath = OUT
scene.render.image_settings.file_format = "PNG"
bpy.ops.render.render(write_still=True)
print("RENDERED", OUT, os.path.getsize(OUT))
