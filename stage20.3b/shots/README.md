# 20.3B 视觉证据

采集时间：本地 wrangler dev（127.0.0.1:8787），Playwright + Edge，SwiftShader 软件渲染口径。

| 文件 | 内容 |
| --- | --- |
| 203b-01-third-person.png | 第三人称跟随视角（角色 + 猫 + 地形） |
| 203b-02-build-preview-valid.png | 建造模式：合法放置目标显示**淡绿半透明**预览 + 建造网格 + HUD 模式徽标 |
| 203b-03-build-preview-invalid.png | 非法目标（超出 5 格距离）显示**淡红**预览，并给出「太远」提示 |
| 203b-04-demolition-progress.png | 拆除模式：长按过程中的环形进度 + 破损反馈 |
| 203b-05-first-person.png | 第一人称视角：中心准星 + 眼高相机 |
| 203b-06-mobile-landscape.png | 手机横屏（844×390）下的 HUD 与建造模式 |

断言：9 通过 / 0 失败。
