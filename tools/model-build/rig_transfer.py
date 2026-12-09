# Blender 批量脚本：把"已绑骨的 2.1.0 资产"的骨架 + 权重 + 动画迁移到"用户新模型"上。
# 原理：新旧是同一造型的不同导出（三角面数完全一致 48166/48366，比例一致），
# 归一化到人高 1.75 后几何重合，因此可用最近邻把 donor 的骨骼权重搬到新网格，
# 再挂上 donor 的骨架对象与动画动作，导出即得带骨骼动画的 GLB。
# 用法：blender --background --python _rig_transfer.py -- <new.glb> <donor.glb> <out.glb> [height]
import bpy, sys, math, os
from mathutils import Vector, kdtree

argv = sys.argv[sys.argv.index("--") + 1:] if "--" in sys.argv else []
new_path, donor_path, out_path = argv[0], argv[1], argv[2]
TARGET_H = float(argv[3]) if len(argv) > 3 else 1.75

def reset_scene():
    bpy.ops.object.select_all(action="SELECT")
    bpy.ops.object.delete()
    for coll in (bpy.data.meshes, bpy.data.armatures, bpy.data.actions, bpy.data.images):
        for item in list(coll):
            if item.users == 0:
                coll.remove(item)

def import_glb(path):
    before = set(bpy.data.objects)
    bpy.ops.import_scene.gltf(filepath=path)
    return [o for o in bpy.data.objects if o not in before]

def mesh_objects(objs):
    out = []
    for o in objs:
        if o.type == "MESH":
            out.append(o)
        elif o.type == "EMPTY":
            for c in o.children:
                if c.type == "MESH":
                    out.append(c)
    return out

def world_bbox(obj):
    mw = obj.matrix_world
    pts = [mw @ Vector(c) for c in obj.bound_box]
    mn = Vector((min(p.x for p in pts), min(p.y for p in pts), min(p.z for p in pts)))
    mx = Vector((max(p.x for p in pts), max(p.y for p in pts), max(p.z for p in pts)))
    return mn, mx

def normalize_mesh(obj, target_h):
    """把网格数据本身归一化：人高 target_h、脚底 z=0、x/y 居中。
    注意：Blender 导入 glTF 后是 Z-up（glTF 的 Y-up 被转换），故高度轴是 Z。"""
    mn, mx = world_bbox(obj)
    h = mx.z - mn.z
    s = target_h / h
    cx = (mn.x + mx.x) / 2.0
    cy = (mn.y + mx.y) / 2.0
    obj.data.transform(
        Matrix_scale(s) @ Matrix_translate(Vector((-cx / s, -cy / s, -mn.z / s)))
    )
    obj.data.update()
    return s

def Matrix_scale(s):
    from mathutils import Matrix
    return Matrix.Diagonal((s, s, s, 1.0))

def Matrix_translate(v):
    from mathutils import Matrix
    m = Matrix.Identity(4)
    m.translation = v
    return m

def donor_weight_table(donor_mesh):
    """donor 顶点 -> {bone: weight}（权重归一化）"""
    vgs = donor_mesh.vertex_groups
    names = {vg.index: vg.name for vg in vgs}
    table = []
    for v in donor_mesh.data.vertices:
        d = {}
        for g in v.groups:
            if g.weight > 1e-4:
                d[names[g.group]] = g.weight
        if d:
            tot = sum(d.values())
            d = {k: w / tot for k, w in d.items()}
        table.append(d)
    return table

def transfer_weights(new_mesh, donor_mesh, table):
    """最近邻（4 邻居，距离平方反比）搬运权重"""
    donor_verts = [v.co.copy() for v in donor_mesh.data.vertices]
    tree = kdtree.KDTree(len(donor_verts))
    for i, co in enumerate(donor_verts):
        tree.insert(co, i)
    tree.balance()

    donor_groups = {vg.name for vg in donor_mesh.vertex_groups}
    for name in donor_groups:
        if name not in new_mesh.vertex_groups:
            new_mesh.vertex_groups.new(name=name)
    vg_index = {vg.name: vg.index for vg in new_mesh.vertex_groups}

    K = 4
    for v in new_mesh.data.vertices:
        hits = tree.find_n(v.co, K)
        acc = {}
        for (_co, di, dd) in hits:
            w = table[di] if di < len(table) else {}
            if not w:
                continue
            inv = 1.0 / max(dd, 1e-6) ** 2
            for b, wv in w.items():
                acc[b] = acc.get(b, 0.0) + wv * inv
        tot = sum(acc.values())
        if tot <= 0:
            continue
        for b, wv in acc.items():
            new_mesh.vertex_groups[vg_index[b]].add([v.index], wv / tot, "REPLACE")

def bind(new_mesh, armature):
    new_mesh.parent = armature
    new_mesh.matrix_parent_inverse = armature.matrix_world.inverted()
    mod = new_mesh.modifiers.new("Armature", "ARMATURE")
    mod.object = armature
    mod.use_vertex_groups = True

reset_scene()

new_objs = import_glb(new_path)
donor_objs = import_glb(donor_path)

new_meshes = mesh_objects(new_objs)
donor_meshes = mesh_objects(donor_objs)
armatures = [o for o in donor_objs if o.type == "ARMATURE"]
if not armatures:
    # 骨架可能是 GLB 里的空物体 + 蒙皮网格结构，尝试找 armature modifier 的对象
    for o in donor_objs:
        for m in getattr(o, "modifiers", []):
            if m.type == "ARMATURE" and m.object:
                armatures.append(m.object)
if not new_meshes or not donor_meshes or not armatures:
    print("FATAL: import failed", len(new_meshes), len(donor_meshes), len(armatures))
    sys.exit(2)

armature = armatures[0]
donor_mesh = donor_meshes[0]
print(f"donor armature={armature.name} bones={len(armature.data.bones)} actions={[a.name for a in bpy.data.actions]}")

for nm in new_meshes:
    mn, mx = world_bbox(nm)
    print(f"new mesh '{nm.name}' bbox before: {tuple(round(v,4) for v in mn)} -> {tuple(round(v,4) for v in mx)}")
    s = normalize_mesh(nm, TARGET_H)
    mn2, mx2 = world_bbox(nm)
    print(f"   normalized by scale={s:.6f}: {tuple(round(v,4) for v in mn2)} -> {tuple(round(v,4) for v in mx2)}")

table = donor_weight_table(donor_mesh)
for nm in new_meshes:
    transfer_weights(nm, donor_mesh, table)
    # 统计权重覆盖
    unweighted = sum(1 for v in nm.data.vertices if len(v.groups) == 0)
    print(f"   weights on '{nm.name}': unweighted_verts={unweighted}/{len(nm.data.vertices)}")

# 删除 donor 网格（保留骨架与动作）
for dm in donor_meshes:
    bpy.data.meshes.remove(dm.data)

for nm in new_meshes:
    bind(nm, armature)

os.makedirs(os.path.dirname(out_path), exist_ok=True)
bpy.ops.export_scene.gltf(
    filepath=out_path,
    export_format="GLB",
    export_animations=True,
    export_skins=True,
    export_apply=False,
    export_yup=True,
)
print("EXPORTED:", out_path, os.path.getsize(out_path))
