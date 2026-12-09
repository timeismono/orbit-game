// ============================================================
// ORBIT 3.0 · client/inspect —— GLB 模型检验工具
// 本地解析（GLTFLoader.parse，不上传、不走网络）：报告尺寸、
// 原点偏移、三角面数、网格/材质、骨骼、动画片段与碰撞体估算
// （AABB），并给出登记建议。场景带网格线、坐标轴、1×1×1 参考
// 方块与 1.8 高占位人形做比例比对；OrbitControls 360° 查看；
// 「拼接测试」可并置第二个模型检查相对比例与原点对齐。
// ============================================================
import * as THREE from "three";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import { OrbitControls } from "three/addons/controls/OrbitControls.js";

const $ = (id) => document.getElementById(id);

const canvas = $("inspectCanvas");
const wrap = $("wrap");
const renderer = new THREE.WebGLRenderer({ canvas, antialias: true });
renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
const scene = new THREE.Scene();
scene.background = new THREE.Color(0x1a261d);
const camera = new THREE.PerspectiveCamera(50, 1, 0.05, 200);
camera.position.set(3.2, 2.4, 4.2);
const controls = new OrbitControls(camera, canvas);
controls.target.set(0, 0.8, 0);
scene.add(new THREE.HemisphereLight(0xdff2ff, 0x55663f, 1.0));
const sun = new THREE.DirectionalLight(0xfff2d8, 1.8);
sun.position.set(4, 7, 3);
scene.add(sun);

const grid = new THREE.GridHelper(10, 10, 0x88aa77, 0x3d5540);
scene.add(grid);
const axes = new THREE.AxesHelper(2.5);
scene.add(axes);

// 比例参考：1×1×1 方块（线框）+ 1.8 高占位人形（脚底在原点）
const refGroup = new THREE.Group();
{
  const cube = new THREE.LineSegments(
    new THREE.EdgesGeometry(new THREE.BoxGeometry(1, 1, 1)),
    new THREE.LineBasicMaterial({ color: 0xf0b85c })
  );
  cube.position.set(1.2, 0.5, 0);
  refGroup.add(cube);
  const human = new THREE.Group();
  const body = new THREE.Mesh(
    new THREE.CapsuleGeometry(0.3, 0.85, 4, 10),
    new THREE.MeshLambertMaterial({ color: 0x5b8dd9, transparent: true, opacity: 0.55 })
  );
  body.position.y = 0.95;
  const head = new THREE.Mesh(
    new THREE.SphereGeometry(0.24, 12, 10),
    new THREE.MeshLambertMaterial({ color: 0xf2c9a0, transparent: true, opacity: 0.55 })
  );
  head.position.y = 1.62;
  human.add(body, head);
  human.position.set(-1.2, 0, 0);
  refGroup.add(human);
}
scene.add(refGroup);

let current = null;      // {group, animations, name}
let spliced = null;
let mixer = null;
let playing = false;

function resize() {
  const w = wrap.clientWidth, h = wrap.clientHeight;
  renderer.setSize(w, h, false);
  camera.aspect = w / h;
  camera.updateProjectionMatrix();
}
new ResizeObserver(resize).observe(wrap);
resize();

function fmt(n) { return Math.round(n * 1000) / 1000; }

function analyze(group, animations, fileName, sizeBytes) {
  const box = new THREE.Box3().setFromObject(group);
  const size = box.getSize(new THREE.Vector3());
  const center = box.getCenter(new THREE.Vector3());
  let triangles = 0;
  const meshes = [];
  const materials = new Set();
  const bones = [];
  group.traverse((obj) => {
    if (obj.isMesh) {
      const geo = obj.geometry;
      const pos = geo ? geo.attributes.position : null;
      if (pos) triangles += (geo.index ? geo.index.count : pos.count) / 3;
      const mats = Array.isArray(obj.material) ? obj.material : [obj.material];
      for (const m of mats) if (m) materials.add(m.name || m.type);
      meshes.push(obj.name || "(未命名网格)");
    }
    if (obj.isBone) bones.push(obj.name);
    if (obj.isSkinnedMesh && obj.skeleton) {
      for (const b of obj.skeleton.bones) if (!bones.includes(b.name)) bones.push(b.name);
    }
  });
  triangles = Math.round(triangles);
  $("rFile").textContent = `${fileName}（${(sizeBytes / 1024).toFixed(1)} KB）`;
  $("rSize").textContent = `宽 ${fmt(size.x)} × 高 ${fmt(size.y)} × 深 ${fmt(size.z)}（世界单位，1 单位 = 1 体素）`;
  $("rOrigin").textContent =
    `包围盒最小角 (${fmt(box.min.x)}, ${fmt(box.min.y)}, ${fmt(box.min.z)})，中心 (${fmt(center.x)}, ${fmt(center.y)}, ${fmt(center.z)})。` +
    (Math.abs(box.min.y) < 0.02
      ? "底面已落在 y=0 平面，符合「原点在脚底/底面」约定。"
      : `注意：底面不在 y=0（偏移 ${fmt(box.min.y)}），接入角色/建筑时需在登记表里用原点修正或回炉调整。`);
  $("rTriangles").textContent = `${triangles.toLocaleString()}（网格 ${meshes.length} 个）`;
  $("rMaterials").textContent = materials.size ? [...materials].join("、") : "（无材质信息）";
  $("rBones").textContent = bones.length ? `${bones.length} 根：${bones.slice(0, 12).join("、")}${bones.length > 12 ? "…" : ""}` : "无骨骼（静态模型）";
  $("rAnimations").textContent = animations.length
    ? animations.map((c) => `${c.name}（${c.duration.toFixed(2)}s）`).join("、")
    : "无动画片段";
  $("rCollider").textContent =
    `AABB 半宽 x ${fmt(size.x / 2)} / z ${fmt(size.z / 2)}，高 ${fmt(size.y)}（按包围盒估算，登记时填入注册表 collider）`;
  const advice = [];
  if (size.y > 3) advice.push("高度超过 3 单位，作为角色偏大，请确认缩放（scale）");
  if (triangles > 60000) advice.push("三角面偏多，移动端建议提供 LOD 或减面");
  if (!animations.length) advice.push("无动画：角色类资产接入后将使用占位程序化动作，动作表现受限");
  if (Math.abs(box.min.y) >= 0.02) advice.push("原点未落在脚底/底面，优先回炉修正原点再登记");
  $("rAdvice").textContent = advice.length ? advice.join("；") + "。" : "未发现明显问题，可按规范登记接入。";
  return { size, box };
}

async function loadGlb(file, asSplice) {
  const buffer = await file.arrayBuffer();
  const loader = new GLTFLoader();
  const gltf = await loader.parseAsync(buffer, "");
  const group = gltf.scene;
  if (asSplice) {
    if (spliced) { scene.remove(spliced); }
    spliced = group;
    spliced.position.x = 2.6;
    scene.add(spliced);
    $("btnSplice").textContent = "拼接测试：已并置（再次导入替换）";
    return;
  }
  if (current) { scene.remove(current.group); mixer = null; playing = false; }
  current = { group, animations: gltf.animations || [], name: file.name };
  scene.add(group);
  analyze(group, current.animations, file.name, file.size);
  // 相机框住模型
  const box = new THREE.Box3().setFromObject(group);
  const size = box.getSize(new THREE.Vector3());
  const center = box.getCenter(new THREE.Vector3());
  const radius = Math.max(size.x, size.y, size.z, 0.6);
  controls.target.copy(center);
  camera.position.set(center.x + radius * 1.4, center.y + radius * 0.9, center.z + radius * 1.7);
}

const dropZone = $("dropZone");
const fileInput = $("fileInput");
dropZone.addEventListener("click", () => fileInput.click());
fileInput.addEventListener("change", () => {
  if (fileInput.files[0]) loadGlb(fileInput.files[0], false).catch(reportError);
});
for (const evt of ["dragover", "dragenter"]) dropZone.addEventListener(evt, (e) => { e.preventDefault(); dropZone.classList.add("over"); });
for (const evt of ["dragleave", "drop"]) dropZone.addEventListener(evt, (e) => { e.preventDefault(); dropZone.classList.remove("over"); });
dropZone.addEventListener("drop", (e) => {
  const file = e.dataTransfer.files && e.dataTransfer.files[0];
  if (file) loadGlb(file, false).catch(reportError);
});
$("btnSplice").addEventListener("click", () => {
  const input = document.createElement("input");
  input.type = "file";
  input.accept = ".glb,model/gltf-binary";
  input.addEventListener("change", () => {
    if (input.files[0]) loadGlb(input.files[0], true).catch(reportError);
  });
  input.click();
});
$("btnGrid").addEventListener("click", (e) => { grid.visible = !grid.visible; e.target.classList.toggle("on", grid.visible); });
$("btnAxes").addEventListener("click", (e) => { axes.visible = !axes.visible; e.target.classList.toggle("on", axes.visible); });
$("btnRef").addEventListener("click", (e) => { refGroup.visible = !refGroup.visible; e.target.classList.toggle("on", refGroup.visible); });
$("btnPlayAnim").addEventListener("click", (e) => {
  if (!current || !current.animations.length) {
    $("rAnimations").textContent = "当前模型无动画片段可播放";
    return;
  }
  if (!mixer) {
    mixer = new THREE.AnimationMixer(current.group);
    const action = mixer.clipAction(current.animations[0]);
    action.play();
    playing = true;
    e.target.classList.add("on");
    e.target.textContent = "停止动画";
  } else {
    mixer.stopAllAction();
    mixer = null;
    playing = false;
    e.target.classList.remove("on");
    e.target.textContent = "播放动画";
  }
});

function reportError(err) {
  $("rFile").textContent = `解析失败：${err && err.message || err}`;
}

const clock = new THREE.Clock();
renderer.setAnimationLoop(() => {
  const dt = clock.getDelta();
  if (mixer && playing) mixer.update(dt);
  controls.update();
  renderer.render(scene, camera);
});
