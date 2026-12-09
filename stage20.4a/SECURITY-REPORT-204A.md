# ORBIT 3.0 · SECURITY-REPORT-204A.md

> 第 20.4A 阶段 —— 安全、权限与信任边界报告。
> **本报告如实声明已实现、已测试与未覆盖的部分。不夸大防作弊能力。**

---

## 1. 威胁模型

| 攻击者 | 能力 | 目标 |
|---|---|---|
| 游客（未登录） | 任意构造 HTTP 请求 | 读取或修改正式情侣世界 |
| 已登录用户 A | 合法会话 | 读取/修改**不属于自己**的正式世界（跨情侣、伪造 worldId） |
| 已登录用户 A（解绑后） | 旧会话仍有效 | 继续访问已解绑的旧世界 |
| 恶意客户端 | 自造命令体 | 伪造身份、距离、拆除耗时、位置、世界归属 |
| 恶意客户端（重放） | 重放旧请求 | 重复执行放置/拆除（重复掉落） |
| 恶意客户端（并发） | 同时发多个请求 | 覆盖他人修改、破坏世界状态 |
| 恶意客户端（超大） | 超大请求体 / 超多条命令 | 打垮 Worker 或 D1 |

---

## 2. 身份与认证

### 2.1 服务端可完全校验的部分

`currentAuth(request, env)`（`src/session.js:115-133`）：

```
cookie "wm_sid" → sha256 → SELECT * FROM sessions WHERE token_hash = ?
  → 校验 revoked_at IS NULL 且 expires_at > now
  → SELECT * FROM users WHERE id = session.user_id AND status = 'active'
  → 返回 { user, session }
```

- 会话是**服务端状态**（`sessions` 表），客户端无法伪造。
- TTL 30 天，滑动续期 60 分钟；Cookie `HttpOnly` + `SameSite=Lax`。
- 用户被禁用（`users.status != 'active'`）→ 立即失效。

**结论**：**世界归属可以且必须由服务端基于该会话判定**。客户端传入的 `userId` / `coupleId` 一律不采信。

### 2.2 ⚠️ 残留信任边界（必须如实说明）

- 本仓库中**唯一**写入 `sessions` 表的是本地认证路径（`src/local-auth.js` → `createSession`）。
- 生产登录由 `src/index.js:117-136` **代理上游** `https://waimai-web.pages.dev` 并透传 `Set-Cookie`；**上游源码不在本仓库**。
- 因此「**生产环境写入的会话是否能被本 Worker 校验**」在本仓库内**无法自证**。

**影响**：如果上游使用的 cookie 名不是 `wm_sid`、或 token 不以同一算法哈希入库，则正式世界接口会**一律 401**（安全但功能不可用），而不会**误放行**。

**处置**：
1. 20.4A 阶段：正式世界接口**必须**走 `currentAuth`，未通过即 `AUTH` 拒绝 —— 失败模式是「拒绝」而非「放行」。
2. 部署前**必须**人工确认上游会话与本 Worker 的 `sessions` 表兼容性（在授权部署时验证一次真实登录 + `GET /api/orbit3/world`）。
3. 长期方案：把会话写入收回本 Worker，或与上游约定统一的会话校验契约。

> **本报告不宣称生产登录链路已被本仓库验证。**

---

## 3. 情侣归属与越权

### 3.1 已修复的越权洞（20.3B 审计发现）

`src/orbit3-api.mjs:120-122`（旧代码）：

```js
if (loaded.ok && loaded.world.coupleId && loaded.world.coupleId !== coupleId) return NOT_MEMBER;
```

- `couple_id` 为 **NULL/空** 时条件短路 → **完全跳过校验** → 任意情侣成员可读写任何无主世界。
- `worldId` 完全由客户端指定。

**修复（20.4A-2）**：

1. 世界归属在服务端解析：会话 → `userId` → `activeMember(userId)` → `coupleId` → 期望的世界（`couple-<coupleId>` 或 personal）。
2. 客户端指定的 `worldId` 只是**引用**，必须与期望归属**一致**，否则 `NOT_MEMBER`。
3. **无主世界（`couple_id` 为空且非本人 personal）一律拒绝**。
4. 失败响应**不区分**「世界不存在」与「无权访问」→ 避免世界 ID 枚举。

### 3.2 解绑后的访问撤销

- 解绑 = `POST /api/couple/dissolve`（`src/couple.js:362-395`，需当前密码）→ `couple_spaces.status='dissolved'`、`couple_members.status='left'`。
- `activeMember()` 要求**成员 active 且空间 active** → 解绑后旧会话**拿不到 active coupleId** → 正式世界接口返回 `NOT_MEMBER`。
- 世界 `status` 置 `frozen`/`archived`，**数据保留**，不自动转移归属。

### 3.3 跨情侣隔离

- 情侣 A 的世界 ID = `couple-<A's coupleSpaceId>`；情侣 B 的 = `couple-<B's coupleSpaceId>`。
- 请求 B 的 worldId → 与期望归属不符 → `NOT_MEMBER`。
- 数据库层：部分唯一索引保证一情侣一个 active 世界；`orbit3_operations` / `orbit3_targets` / `orbit3_chunks` / `orbit3_entities` 的主键**都含 `world_id`** → 跨世界读写在 SQL 层不可能。

---

## 4. 命令层反伪造

### 4.1 禁止自报字段

`ORBIT3_FORBIDDEN_FIELDS`（`src/orbit3-protocol.mjs`）：

```
coupleId, couple_id, userId, user_id, actorUserId, actor_user_id,
ownerUserId, owner_user_id, worldType, world_type,
seed, revision, worldRevision, dust, qty, balance, cost,
items, inventory, currency, price, reward, startedAt, durationMs
```

- **命令级**：`validateWorldCommandShape()` 检查。
- **请求体顶层**：`validateBatchEnvelope()` 检查 —— **补上 20.3B 审计发现的缺口**（旧实现只逐条校验 commands，顶层可夹带服务端字段）。

### 4.2 坐标与数值

- `normalizeTarget()`：**严格整数**。`NaN` / `Infinity` / 小数 / 非数字 → `INVALID_TARGET`。
- `blockId` 必须为非负整数；`rotation` ∈ [0,3]；`expectedTargetVersion` 必须为整数。
- `actorPosition` 分量必须 `Number.isFinite`。

### 4.3 未实现的命令明确拒绝

`placeEntity` / `removeEntity` / `moveEntity` / `collectResource` / `placeBlueprint` / `interactEntity`
→ `OPERATION_NOT_IMPLEMENTED`，**不返回虚假成功**。

---

## 5. 规则与距离（不靠关闭校验取胜）

服务端与客户端**共用** `src/orbit3-rules-core.mjs`（纯逻辑核心），服务端因此补齐了 20.3B 缺失的判定：

| 校验 | 服务端（20.4A 前） | 20.4A 后 |
|---|---|---|
| 六面吸附 / 支撑面 | ❌ 可空中放置 | ✅ 必须存在相邻支撑面（`NO_SUPPORT`） |
| 水不可拆 | ❌ remove 不拒水 | ✅ `LIQUID` 拒绝 |
| 角色身体占位 | ❌ | ✅ 禁止放置于角色所在空间 |
| 基岩不可破坏 | 部分 | ✅ 仅 `def.indestructible===true` 不可破坏（基岩 id 15） |
| 距离（含垂直） | ✅ | ✅ 放置 5 / 拆除 4 / 交互 2，**集中配置** |
| 视线遮挡 | ✅ | ✅ 沿用 20.3B-01 修复后的语义（眼高起点 + 忽略同列 + 最近可见点） |

**「不为了通过测试而关闭距离、碰撞、基岩保护或身份权限校验」** 是本阶段的硬约束，已写入所有 teammate 的协作契约。

---

## 6. 拆除安全

| 威胁 | 处置 |
|---|---|
| 一个 removeBlock 请求直接拆掉普通方块 | ❌ 不可能 —— 必须走服务端拆除会话 |
| 客户端伪造拆除耗时 | `durationMs` 属禁止字段；服务端按**方块类型**查最短耗时 |
| 反复提交完成请求绕过时间闸门 | 会话幂等 + 服务端时钟判定 |
| 基岩被当作可拆目标 | `BEDROCK_LOCKED` |
| 拆除期间目标被他人改动 | 完成时二次校验 `targetRevision` → `TARGET_CONFLICT` |
| 拆除会话无限期占用 | TTL 60 s（`DEMOLITION_SESSION_TTL_MS`），过期需重新开始 |

> **残留**：`orbit3_demolition_sessions` 的过期行需要回收。惰性清理 + 索引扫描，不新增常驻定时器（避免 §12「不新增大量常驻定时器」）。

---

## 7. 并发与幂等

| 威胁 | 处置 |
|---|---|
| 同一个请求因超时重试 | `orbit3_operations` PK `(world_id, operation_id)` → 命中既有行 → 返回已记录结果，**不重复执行、不重复掉落** |
| 相同 operationId 不同内容 | `commandFingerprint` 比对不一致 → `OPERATION_MISMATCH` |
| 双方同时在同格放置不同方块 | 乐观锁：先到者成功，后到者 `TARGET_CONFLICT` |
| 双方同时拆同一块 | 同上 |
| 一方拆方块、另一方在同格放置 | 同上（目标格版本冲突） |
| 远处无关修改取消当前拆除 | 冲突判定只查**目标格** `targetRevision`，不查全局 `worldRevision` |
| 并发导致世界状态覆盖 | 唯一索引 + 幂等表 + 乐观锁三层；**不用进程内存锁当分布式锁** |

---

## 8. 请求规模与限流

| 限制 | 值 | 越限 |
|---|---|---|
| 请求体字节 | 64 KiB（`MAX_BODY_BYTES`） | `413 LARGE` |
| 单批命令数 | 64（`MAX_COMMANDS_PER_BATCH`） | `400 LARGE` |
| 每用户操作频率 | 实现期设定 | `429 RATE_LIMITED` |

**不产生写放大**：客户端每帧状态**不写服务端**；只有实际建造/拆除/位置上报才写。

---

## 9. 日志与敏感信息

- 服务端日志**不得**记录：密码、密码盐、`wm_sid` 原文、`token_hash`、Authorization 头。
- 允许记录：`userId`、`coupleId`、`worldId`、`operationId`、错误码、耗时。
- **生产服务器端日志必须自查**（本阶段无生产部署，部署时核对一次）。

---

## 10. 隐私与数据最小化

- 游客世界**不写服务端** → 无游客数据留存。
- 角色位置是**临时**数据（用于距离/视线校验），应设保留窗口，不做长期画像。
- 世界内不留存聊天、通讯录等非必要个人数据。

---

## 11. 本阶段**未覆盖**的安全项（如实声明）

| 项 | 状态 | 说明 |
|---|---|---|
| 完整的客户端反作弊（位置伪造、加速、飞行） | **部分** | 有速度约束 + 位置连续性 + 会话绑定；**不是**完整防作弊系统 |
| 实时位置同步的作弊面 | **未涉及** | 本阶段无实时同步 |
| 请求签名 / 重放防护（时间戳 + nonce） | **未实现** | 幂等靠 `operationId`；未做传输层签名 |
| 加密传输 | ✅ | Cloudflare 全链路 HTTPS |
| 数据库静态加密 | ✅ | Cloudflare D1 平台能力 |
| 备份加密与异地 | 待确认 | 备份文件当前落在 `C:\Temp\orbit-backups` |
| 依赖漏洞扫描 | 未执行 | 仓库无根 `package.json`，无锁定依赖树 |
| 渗透测试 | 未执行 | 本阶段为内部开发验收 |

---

## 12. 验收对应（规格 §18 的安全项）

| # | 验收场景 | 覆盖 |
|---|---|---|
| 2 | 未登录无法访问正式世界 | ✅ `AUTH` 401 |
| 5 | 情侣 A 不能读取或修改情侣 B 世界 | ✅ `NOT_MEMBER` |
| 15 | 提前提交拆除完成请求被拒绝 | ✅ `REMOVAL_NOT_READY` |
| 16 | 超远距离建造被拒绝 | ✅ `OUT_OF_REACH` |
| 17 | 基岩不可破坏 | ✅ `BEDROCK_LOCKED` |
| 18 | 网络超时重试后状态一致 | ✅ 幂等 |
| 19 | 持久化失败时不返回虚假成功 | ✅ 失败即失败 |
| 21 | 解绑后原有会话失去访问权限 | ✅ `NOT_MEMBER` |
| 22 | 游客存档不会污染正式世界 | ✅ 游客不落库 |

> 具体的真实断言与运行日志见 `E2E-REPORT-204A.md` 与 `stage20.4a/logs/`。

---

## 13. 结论

- 服务端权威模型把**身份、归属、权限、规则、版本**全部收归服务端，客户端不再持有真值。
- 20.3B 审计发现的**主要越权洞**（无主世界短路校验）已在 20.4A 修复方案中闭合。
- **残留信任边界**两处：①生产上游登录会话与本 Worker 的兼容性无法在仓库内自证；②客户端角色位置不具备完整防作弊能力。两者都已在 §11 明示，**不宣称已解决**。
