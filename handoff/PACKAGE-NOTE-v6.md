# 交接包 v6 说明（ORBIT 3.0 第 20.2C 阶段）

构建日期：2026-12-08。对应分支 orbit-3.0，提交至 20.2C-3
（含本说明的提交为 20.2C-4）。生产仍为 20.2B
（5c878ffa），本包**未部署**。

## 包内构成

- `src/`：Worker + 3D 引擎全部源码，含角色 GLB：V2 九件
  （char-boy-v2 / char-girl-v2 / pet-cat-v2 × LOD0/1/2，
  合计约 13.4MB）与 V1 三件归档（回退资源）、软陶材质包。
- `test/`、`docs/`、`db/`、`tools/`：测试（20 套件）、
  文档（含 20.2C 补充）、迁移与构建工具。
- `stage20.1/`、`stage20.2a/`、`stage20.2b/`、`stage20.2c/`：
  四阶段验收证据（截图、报告、e2e 脚本、perf 数据、
  高模 vs LOD0 对比渲染）。
- `handoff/DEPLOY-RUNBOOK.md`、`handoff/PACKAGE-NOTE-v6.md`、
  根目录 README 与 wrangler.toml。

## 大文件与源文件处理（重要）

- **原始高模 GLB 不在包内**：三件源模型（约 200 万面/件）
  只读归档在构建机 `~/workspace/orbit-model-v2/originals/glb/`
  （仓库外），按项目规则不进 git、不进部署包、不进交接包：
  - `boy-M01-original.glb` 68,374,244 B
    SHA-256 `4a611cd2c6f23f8d3043962b52c2834ec43e1e13d6f91fac62320ee34aaeaf29`
  - `girl-M02-original.glb` 67,059,632 B
    SHA-256 `04ef4e204a5849f144dd56bb7bc9b29493f475a67958edb22f3b29647b403989`
  - `cat-M03-original.glb` 62,356,580 B
    SHA-256 `9067a2e8994436621fc1b9e614a070d8f2fe03f0aa3edcc13b12ca9f0e5b4988`
- **加工中间物不在包内**：Blender .blend、加工脚本与渲染
  在 `~/workspace/orbit-model-v2/work/{boy,girl,cat}/`；男孩
  45k LOD0 候选 B 在 `~/workspace/orbit-model-v2/out/`。
  检验与加工结论见 `stage20.2c/MODEL-REPORT-V2.md`。
- **运行 GLB 为可分发资产**：包内 `src/assets3d/*.glb` 是
  引擎实际加载的优化副本，无需源文件即可运行与部署。
- 未包含：`.git/`、本地 D1 状态（`.wrangler/`）、生产
  数据库备份（`~/workspace/orbit-backups/`，真实用户数据，
  严禁打包/分享）、历史交接包 zip 本身、任何 API 令牌/
  凭据（部署令牌走 Secure Vault）。

## 敏感扫描

构建后对包内全部文本文件做关键词扫描（token/secret/
password/生产库文件名/用户邮箱与 QQ），结果应为零命中
（占位示例与测试假数据除外，逐项人工确认）。
