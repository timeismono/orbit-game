# 交接包 v5 说明（ORBIT 3.0 第 20.2B 阶段）

构建日期：2026-12-07。对应分支 orbit-3.0，提交至 20.2B-4
（含本说明的提交）。生产仍为 20.2A（3c4c037d），本包
**未部署**。

## 包内构成

- `src/`：Worker + 3D 引擎全部源码，含正式模型
  `src/assets3d/*.glb`（char-boy-v1 11.0MB / char-girl-v1
  6.2MB / pet-cat-v1 7.7MB）与软陶材质包 terrain-v2。
- `test/`、`docs/`、`db/`、`tools/`：测试、文档、迁移与
  构建工具。
- `stage20.1/`、`stage20.2a/`、`stage20.2b/`：三阶段验收
  证据（截图、报告、e2e 脚本、perf 数据）。
- `handoff/DEPLOY-RUNBOOK.md`、根目录 README 与 wrangler.toml。

## 大文件与源文件处理（重要）

- **.blend 源文件不在包内**：三份模型源文件（chibi_girl.blend /
  蓝羽.blend / 蓝羽_已绑定.blend / bell_kitten_fur.blend）存放在
  构建机 `~/workspace/orbit-model-src/`（仓库外），按项目规则
  不进 git、不进部署包、不进交接包。哈希与检验结论见
  `stage20.2b/MODEL-REPORT.md`；原始上传包在用户侧
  `~/workspace/user/files/`（Blender.zip 等）。
- **GLB 为可分发运行时资产**：已包含在 `src/assets3d/`，
  是引擎实际加载的成品，无需 .blend 即可运行与部署。
  男孩 GLB 已经过头发网格 0.5 Decimate 烘焙（18.5→11.0MB，
  渲染对比无可见差异，细节见 MODEL-REPORT §2）。
- 未包含：`.git/`、本地 D1 状态（`.wrangler/`）、生产数据库
  备份（`~/workspace/orbit-backups/`，真实用户数据，严禁
  打包/分享）、历史交接包 zip 本身、任何 API 令牌/凭据
  （部署令牌走 Secure Vault，包内仅有占位与说明）。

## 敏感扫描

构建后对包内全部文本文件做关键词扫描（token/secret/
password/生产库文件名/用户邮箱与 QQ），结果应为零命中
（占位示例与测试假数据除外，逐项人工确认）。
