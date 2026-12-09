# 角色模型构建工具（20.3A rev3 补录）

20.2C 的 Blender 流水线脚本随工作区丢失，rev3 起把可复用的部分补录到
`tools/model-build/`，避免再次出现「脚本只存在于某台机器的临时目录」。

> 约定：GLB 在 Blender 中是 **Z-up**（高度轴为 Z），归一化 = 缩放到目标
> 身高 + x/y 居中 + 脚底 z = 0。渲染/校验脚本一律先归一化再量测。

## 脚本

| 脚本 | 用途 |
| --- | --- |
| `inspect-glb.mjs` | 纯 Node（无依赖）解析 GLB 的 JSON chunk：mesh/prim、顶点与三角面数、包围盒、skins/joints、动画片段、材质与贴图槽、attributes。 |
| `inspect-tex.mjs` | 列出 GLB 内嵌贴图的 MIME、字节数与像素尺寸，并标出每张图挂在材质的哪个槽（base/normal/rough）。 |
| `render_glb.py` | Blender Workbench 贴图模式渲染正面 PNG，用于核对贴图方向、比例与破面。`blender --background --python render_glb.py -- in.glb out.png [front\|three-quarter]` |
| `build_char_assets.py` | 完整构建流水线：归一化 → 三档 LOD（Decimate）→ 权重搬运（donor→LOD0，LOD0→LOD1/LOD2）→ 每档材质副本 + 贴图分档缩放 → 每档单独导出 GLB（mesh + armature + 动作 + skins）。 |
| `rig_transfer.py` | 只做权重搬运（最近邻 kdtree，4 邻居、距离平方反比）并挂 donor 骨架。 |
| `rig_verify.py` | 校验搬运后的蒙皮误差：逐顶点最近邻偏差（mean / p95 / max），并对 Idle/Walk/Run/Jump/Wave 各动作的起点/中点/终点逐帧复测。 |

## 已知坑

1. `mathutils.kdtree.find(co, n)` 不接受第二个参数，要用 `find_n(co, K)`。
2. Blender 的 glTF 导入是 Z-up，用 Y 轴归一化会得到「躺倒」的角色。
3. 校验脚本必须取**顶点最多的网格对象**（库里常驻 Icosphere 之类的小对象），
   否则会得出完全错误的偏差值。
4. `read_factory_settings(use_empty=True)` 之后旧对象引用全部失效，
   引用对象会抛 `ReferenceError: StructRNA of type Object has been removed`。
5. Bone Heat 权重在低模角色上会**静默失效**（返回成功但 100% 顶点无权重），
   必须自行校验 unweighted 顶点数为 0。

## 一次完整调用（示例）

```powershell
$blender = "C:\Program Files\Blender Foundation\Blender 4.5\blender.exe"
& $blender --background --python tools\model-build\build_char_assets.py -- `
  --new "D:\path\新男孩.glb" `
  --donor "src\assets3d\char-boy-v2.glb" `
  --outdir "D:\out" --prefix char-boy-v3 `
  --lodfaces 24000,12000 --tex 2048,1024,512 --height 1.75
```
