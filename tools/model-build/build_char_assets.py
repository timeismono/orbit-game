# ORBIT 3.0 · 角色资产构建（v3）
# 目标：把用户新提供的"无骨骼"角色 GLB 接入既有骨骼/动画体系。
#   1) 归一化：人高 1.75、脚底 z=0、x/y 居中（与既有资产同口径）
#   2) 权重搬运：最近邻（4 邻居，距离平方反比）从 donor(2.1.0 已绑骨资产) 搬到新网格
#   3) 复用 donor 的骨架对象与 5 段程序化动画动作（Idle/Walk/Run/Jump/Wave）
#   4) 三档 LOD：LOD0 原网格 / LOD1 24k 面 / LOD2 12k 面（Decimate 后再搬权重）
#   5) 贴图分档降采样：2048 / 1024 / 512（JPEG 保持）
#   6) 每档单独导出 GLB（mesh + armature + 动画 + 材质）
# 用法：blender --background --python _build_char_assets.py -- \
#        --new <user.glb> --donor <donor.glb> --outdir <dir> --prefix char-boy-v3
import bpy, sys, os, math
from mathutils import Vector, Matrix, kdtree

argv = sys.argv[sys.argv.index("--") + 1:] if "--" in sys.argv else []
opt = {}
i = 0
while i < len(argv):
    opt[argv[i].lstrip("-")] = argv[i + 1]
    i += 2
NEW = opt["new"]; DONOR = opt["donor"]; OUTDIR = opt["outdir"]; PREFIX = opt["prefix"]
TARGET_H = float(opt.get("height", "1.75"))
LOD_FACES = [int(x) for x in opt.get("lodfaces", "0,24000,12000").split(",")]
TEX_SIZES = [int(x) for x in opt.get("tex", "2048,1024,512").split(",")]
LOD_NAMES = ["", "-lod1", "-lod2"]

def clear():
    bpy.ops.wm.read_factory_settings(use_empty=True)

def import_glb(path):
    before = set(bpy.data.objects)
    bpy.ops.import_scene.gltf(filepath=path)
    return [o for o in bpy.data.objects if o not in before]

def meshes_of(objs):
    return sorted([o for o in objs if o.type == "MESH"], key=lambda o: -len(o.data.vertices))

def normalize_mesh(obj, target_h):
    mw = obj.matrix_world
    pts = [mw @ Vector(c) for c in obj.bound_box]
    mn = Vector((min(p.x for p in pts), min(p.y for p in pts), min(p.z for p in pts)))
    mx = Vector((max(p.x for p in pts), max(p.y for p in pts), max(p.z for p in pts)))
    h = mx.z - mn.z
    s = target_h / h
    cx, cy = (mn.x + mx.x) / 2.0, (mn.y + mx.y) / 2.0
    obj.data.transform(Matrix.Diagonal((s, s, s, 1.0)) @ Matrix.Translation(Vector((-cx / s, -cy / s, -mn.z / s))))
    obj.data.update()
    return s

def weight_table(mesh):
    names = {vg.index: vg.name for vg in mesh.vertex_groups}
    table = []
    for v in mesh.data.vertices:
        d = {}
        for g in v.groups:
            if g.weight > 1e-4:
                d[names[g.group]] = g.weight
        if d:
            t = sum(d.values())
            d = {k: w / t for k, w in d.items()}
        table.append(d)
    return table

def transfer(dst_mesh, src_mesh, table, label):
    src_co = [v.co.copy() for v in src_mesh.data.vertices]
    tree = kdtree.KDTree(len(src_co))
    for i, co in enumerate(src_co):
        tree.insert(co, i)
    tree.balance()
    for vg in src_mesh.vertex_groups:
        if vg.name not in dst_mesh.vertex_groups:
            dst_mesh.vertex_groups.new(name=vg.name)
    vg_index = {vg.name: vg.index for vg in dst_mesh.vertex_groups}
    K = 4
    unweighted = 0
    for v in dst_mesh.data.vertices:
        acc = {}
        for (_c, di, dd) in tree.find_n(v.co, K):
            w = table[di] if di < len(table) else {}
            if not w:
                continue
            inv = 1.0 / max(dd, 1e-6) ** 2
            for b, wv in w.items():
                acc[b] = acc.get(b, 0.0) + wv * inv
        if not acc:
            unweighted += 1
            continue
        tot = sum(acc.values())
        for b, wv in acc.items():
            dst_mesh.vertex_groups[vg_index[b]].add([v.index], wv / tot, "REPLACE")
    print(f"   [{label}] verts={len(dst_mesh.data.vertices)} unweighted={unweighted}")
    return unweighted

def find_armature(objs):
    for o in objs:
        if o.type == "ARMATURE":
            return o
    for o in objs:
        for m in getattr(o, "modifiers", []):
            if m.type == "ARMATURE" and m.object:
                return m.object
    return None

def duplicate_mesh(src, name):
    new = src.copy()
    new.data = src.data.copy()
    new.name = name
    bpy.context.scene.collection.objects.link(new)
    new.parent = None
    new.matrix_world = src.matrix_world.copy()
    return new

def decimate_to(mesh_obj, target_faces):
    cur = len(mesh_obj.data.polygons)
    if target_faces <= 0 or cur <= target_faces:
        return cur
    mod = mesh_obj.modifiers.new("Decimate", "DECIMATE")
    mod.decimate_type = "COLLAPSE"
    mod.ratio = target_faces / cur
    mod.use_collapse_triangulate = True
    bpy.context.view_layer.objects.active = mesh_obj
    bpy.ops.object.modifier_apply(modifier=mod.name)
    return len(mesh_obj.data.polygons)

def resize_materials_for_lod(mesh_obj, size):
    """把材质里的贴图复制一份并降采样到 size，保持 JPEG 编码"""
    for slot in mesh_obj.material_slots:
        mat = slot.material
        if mat is None:
            continue
        new_mat = mat.copy()
        new_mat.name = mat.name + f"_{size}"
        for node in new_mat.node_tree.nodes:
            if node.type == "TEX_IMAGE" and node.image:
                ni = node.image.copy()
                ni.name = node.image.name + f"_{size}"
                ni.scale(size, size)
                node.image = ni
        slot.material = new_mat

def bind(mesh_obj, armature):
    mesh_obj.parent = armature
    mesh_obj.matrix_parent_inverse = armature.matrix_world.inverted()
    mod = mesh_obj.modifiers.new("Armature", "ARMATURE")
    mod.object = armature
    mod.use_vertex_groups = True

def export_glb(mesh_obj, armature, path):
    bpy.ops.object.select_all(action="DESELECT")
    mesh_obj.select_set(True)
    armature.select_set(True)
    bpy.context.view_layer.objects.active = mesh_obj
    bpy.ops.export_scene.gltf(
        filepath=path, export_format="GLB", use_selection=True,
        export_animations=True, export_skins=True, export_apply=False,
        export_yup=True, export_image_format="AUTO",
    )

os.makedirs(OUTDIR, exist_ok=True)

clear()
donor_objs = import_glb(DONOR)
armature = find_armature(donor_objs)
donor_mesh = meshes_of(donor_objs)[0]
print(f"donor: armature={armature.name} bones={len(armature.data.bones)} actions={[a.name for a in bpy.data.actions]}")
donor_table = weight_table(donor_mesh)

clear()
new_objs = import_glb(NEW)
base = meshes_of(new_objs)[0]
s = normalize_mesh(base, TARGET_H)
print(f"new mesh '{base.name}' normalized scale={s:.6f}")

lod_meshes = [base]
lod_meshes.append(duplicate_mesh(base, PREFIX + "_L1"))
lod_meshes.append(duplicate_mesh(base, PREFIX + "_L2"))

# donor 的骨架与动作要在同一场景里：重新导入 donor 只取骨架/动作（保留在场景）
donor_objs2 = import_glb(DONOR)
armature = find_armature(donor_objs2)
donor_mesh2 = meshes_of(donor_objs2)[0]
donor_table2 = weight_table(donor_mesh2)
print(f"donor2: bones={len(armature.data.bones)} actions={[a.name for a in bpy.data.actions]}")

# LOD 面数
faces = []
for i, m in enumerate(lod_meshes):
    tgt = LOD_FACES[i] if i < len(LOD_FACES) else 0
    f = decimate_to(m, tgt)
    faces.append(f)
    print(f"   LOD{i} faces={f}")

# 权重：donor -> LOD0，LOD0 -> LOD1/LOD2
transfer(lod_meshes[0], donor_mesh2, donor_table2, "LOD0<-donor")
l0_table = weight_table(lod_meshes[0])
transfer(lod_meshes[1], lod_meshes[0], l0_table, "LOD1<-LOD0")
transfer(lod_meshes[2], lod_meshes[0], l0_table, "LOD2<-LOD0")

# 导出
for i, m in enumerate(lod_meshes):
    resize_materials_for_lod(m, TEX_SIZES[i])
    bind(m, armature)
    out = os.path.join(OUTDIR, f"{PREFIX}{LOD_NAMES[i]}.glb")
    export_glb(m, armature, out)
    print(f"EXPORTED {out} {os.path.getsize(out)} bytes")
