# 双猫五子棋 · Dual-Cat Gomoku (`dual-gomoku` · `KCS-DUAL-GOMOKU`)

> 社区开发者 **[YuanXia](https://github.com/YuanXia119)** 贡献（原始 PR：[qianyiai/KuroCat#323](https://github.com/qianyiai/KuroCat/pull/323)），已完整适配 **KuroCat Skills API v3.1**（`KuroCat v5.2.7+`）。

## 特色亮点

- **经典大窗 + 纯棋盘迷你模式（摸鱼友好）**：
  - 默认保留经典 **`540 × 540`** 完整双栏大窗体验；
  - 点击顶栏 **「▦ 纯棋盘」** 或直接拖拽缩小窗口（最低可缩至 **`220 × 248`**），立即隐藏侧栏与头像进入**纯棋盘模式**，仅留极简顶部微条与一键 **「↩ 返回正常」** 按钮；
  - 缩小时自动隐藏外圈坐标留白并启用**精准十字瞄准辅助线**，15×15 交叉点照样指哪打哪；
  - 内置 **🕶️ 低调浅灰纸感配色**、**🙈 老板键工作便签伪装**（默认 `Esc`，伪装期间自动静音并保持联机不断线）与 **▼ 快捷隐藏窗口**（默认 `Alt+H`，立即收起棋盘窗口并自动保存单人进度，点击桌宠身旁低调 Dock 挂件可一键续盘）；
  - **全键位自定义 + 窗口大小与偏好永久记忆（⚙️）**：支持自由录制单键或 `Ctrl/Alt/Shift` 组合键（快捷隐藏、老板键伪装、纯棋盘切换、低调配色、悔棋、音效静音 6 项全可自定义与恢复默认）；支持在 **「📐 窗口与偏好」** 切换尺寸预设（自适应 / 迷你 `240×272` / 紧凑 `340×390` / 经典 `540×540`）并自动记忆上次拖拽窗口尺寸、纯棋盘状态、配色、音效、坐标 `XY`、手数 `#` 与黑方禁手默认开关，**每次打开延续上次设置直到再次修改**；
  - **免额外权限联动桌面 HUD**：通过 `KuroSkill.dock` 在桌宠旁常驻显示实时轮次与比分，后台未聚焦时对方落子触发轻量 `KuroSkill.bubble` 提醒。
- **真实 2D/3D 头像与手臂 1:1 落子**：自动读取双方当前 2D/3D 猫咪与自定义皮肤/GLB 角色的 `avatarDataUrl` 头像与 `pawDataUrl` 猫爪/手臂贴图，随棋盘尺寸等比缩放伸手放子（缺失时平滑回退动态 SVG 猫头像与毛绒猫爪）。
- **15×15 棋盘与完整规则**：支持坐标 / 手数编号切换、可选黑方连珠禁手（三三 / 四四 / 长连）校验、90ms 实时对手瞄准环与 Web Audio 离线清脆落子音效，中英双语自动适配。
- **安全加固的实时联机与单人 AI 陪练**：
  - 严格遵守陌生人/盲盒房间防私聊协议（仅传输整数坐标、回合号与短 ASCII 表情 ID，零自由文本）；
  - 防伪造落子/认输、逐手合法回放的状态重同步（中途重开窗自动恢复）、无死锁悔棋与换先重开协商；
  - 未在串门房间时自动切换为单人 AI 陪练，联机中也可随时切回单人模式。

## 最小权限与隐私声明

本技能严格遵循最小权限原则，仅申请 4 项白名单权限：

| 权限 | 用途 | 隐私边界 |
| :--- | :--- | :--- |
| `visit.coop` | 通过 KuroCat 宿主安全中继同步落子、悬停坐标、快捷表情 ID 与悔棋/重开协商 | 零直连外网；陌生人房间全程零自由文本；单包 ≤ 4 KB、≤ 20 Hz |
| `pet.meta` | 读取当前猫咪昵称、品种、语言与 2D/3D 真实头像/猫爪贴图 | 仅用于界面渲染与落子动画，不上传、不持久化图片数据 |
| `pet.react` | 胜负或开局时触发本地猫咪反应与内置提示音（遵守静音与老板键伪装） | 仅本地视觉/听觉反馈 |
| `storage.local` | 本地保存累计胜/负/和战绩、窗口/棋盘尺寸、视图模式、配色/音效/坐标/手数/禁手偏好、自定义快捷键与快捷隐藏续盘快照（`dual_gomoku_stats_v1`） | 隔离 JSON 存储，常规不足 1 KB |

- **隐私保障**：沙箱强制 `connect-src 'none'` 零外网直连；不申请 `pet.events`、`pet.rhythm`、`activity.daily_stats` 或剪贴板权限，不接触任何全局按键字符、窗口标题或磁盘文件；`KuroSkill.dock` / `KuroSkill.bubble` 仅用于本地桌面轮次提示并在关窗时自动清理。

## 本地调试与构建校验

```bash
# 浏览器双开联机沙盒（支持自由拖拽测试 220×248 ~ 540×540 全尺寸适配）
npm run dev -- dual-gomoku

# 安全审计与打包校验
node scripts/build-skills.mjs --check
npm run build
```

## 开源协议与署名

- MIT License
- Core 15×15 Gomoku engine, Renju forbidden-move checker, compact stealth UX, SVG/real-paw renderer, Web Audio clacks, and hardened real-time sync protocol by **[YuanXia](https://github.com/YuanXia119)** ([KuroCat PR #323](https://github.com/qianyiai/KuroCat/pull/323)).
- Packaged & bridged to **KuroCat Skills API v3.1** (`KCS-DUAL-GOMOKU`).
