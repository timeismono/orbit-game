# 校验"权重迁移 + 骨架复用"：新模型 vs donor 在同一动作同一帧的蒙皮后顶点偏差。
# 用法：blender --background --python _rig_verify2.py -- <new.glb> <donor.glb>
import bpy, sys
from mathutils import Vector, kdtree

argv = sys.argv[sys.argv.index("--") + 1:]
new_path, donor_path = argv[0], argv[1]

def clear():
    bpy.ops.wm.read_factory_settings(use_empty=True)

def import_glb(path):
    before = set(bpy.data.objects)
    bpy.ops.import_scene.gltf(filepath=path)
    return [o for o in bpy.data.objects if o not in before]

def all_meshes(objs):
    return [o for o in objs if o.type == "MESH"]

def biggest_mesh(objs):
    ms = all_meshes(objs)
    if not ms:
        return None
    ms.sort(key=lambda o: len(o.data.vertices), reverse=True)
    return ms[0]

def posed_points(mesh_obj, frame, action_name):
    arm = None
    for o in bpy.data.objects:
        if o.type == "ARMATURE":
            arm = o
            break
    if arm is None:
        for o in bpy.data.objects:
            for m in getattr(o, "modifiers", []):
                if m.type == "ARMATURE" and m.object:
                    arm = m.object
    if arm is not None and arm.animation_data and arm.animation_data.action:
        act = bpy.data.actions.get(action_name)
        if act:
            arm.animation_data.action = act
    bpy.context.scene.frame_set(frame)
    dg = bpy.context.evaluated_depsgraph_get()
    ev = mesh_obj.evaluated_get(dg)
    me = ev.to_mesh()
    mw = mesh_obj.matrix_world
    pts = [mw @ v.co for v in me.vertices]
    ev.to_mesh_clear()
    return pts

def stats(a, b):
    tree = kdtree.KDTree(len(b))
    for i, p in enumerate(b):
        tree.insert(p, i)
    tree.balance()
    ds = []
    for p in a:
        _c, _i, d = tree.find(p)
        ds.append(d)
    ds.sort()
    return sum(ds) / len(ds), ds[int(len(ds) * 0.95)], ds[-1]

# ---- 休息姿态（无动作）比较：判断两个网格本身是否同形 ----
clear(); nobjs = import_glb(new_path)
nm = biggest_mesh(nobjs)
n_rest = [nm.matrix_world @ v.co for v in nm.data.vertices]
print(f"NEW meshes={[(o.name, len(o.data.vertices)) for o in all_meshes(nobjs)]}")
clear(); dobj = import_glb(donor_path)
dm = biggest_mesh(dobj)
d_rest = [dm.matrix_world @ v.co for v in dm.data.vertices]
print(f"DONOR meshes={[(o.name, len(o.data.vertices)) for o in all_meshes(dobj)]}")
m, p95, mx = stats(n_rest, d_rest)
print(f"REST dev: mean={m*1000:.1f}mm p95={p95*1000:.1f}mm max={mx*1000:.1f}mm")
mn = [min(p[i] for p in n_rest) for i in range(3)]
mxn = [max(p[i] for p in n_rest) for i in range(3)]
md = [min(p[i] for p in d_rest) for i in range(3)]
mxd = [max(p[i] for p in d_rest) for i in range(3)]
print(f"NEW  bbox min={tuple(round(v,4) for v in mn)} max={tuple(round(v,4) for v in mxn)}")
print(f"DONOR bbox min={tuple(round(v,4) for v in md)} max={tuple(round(v,4) for v in mxd)}")

def capture(path, action_name, frame):
    clear()
    objs = import_glb(path)
    m = biggest_mesh(objs)
    return posed_points(m, frame, action_name)

# ---- 动作姿态比较 ----
for action_name in ["Idle", "Walk", "Run", "Jump", "Wave"]:
    clear(); objs = import_glb(donor_path)
    act = bpy.data.actions.get(action_name)
    if not act:
        continue
    f0, f1 = int(act.frame_range[0]), int(act.frame_range[1])
    frames = sorted(set([f0, (f0 + f1) // 2, f1]))
    for frame in frames:
        d_pts = capture(donor_path, action_name, frame)
        n_pts = capture(new_path, action_name, frame)
        m, p95, mx = stats(n_pts, d_pts)
        print(f"POSED {action_name} f={frame}: mean={m*1000:.1f}mm p95={p95*1000:.1f}mm max={mx*1000:.1f}mm")
