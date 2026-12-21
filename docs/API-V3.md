# KuroCat Skills API v3 开发者指南（v3.1 完整能力集）

> **适用客户端版本**：**KuroCat `v5.2.7+`**（`apiVersion: 3`）
> **官方与社区开源参考实现**：
> - 双猫联机共玩：[`skills/dual-gomoku`](../skills/dual-gomoku)（`KCS-DUAL-GOMOKU` · 双猫五子棋 · `panel`，社区 YuanXia 共创，含真实猫爪与头像联机对弈）

---

## 目录

1. [沙箱安全架构与硬性上限](#1-沙箱安全架构与硬性上限)
2. [完整 16 项权限矩阵与隐私边界](#2-完整-16-项权限矩阵与隐私边界)
3. [三种窗口形态（`manifest.window.mode`）](#3-三种窗口形态manifestwindowmode)
4. [`window.KuroSkill` JS SDK 完整参考](#4-windowkuroskill-js-sdk-完整参考)
5. [五大实战架构范例（可直接复用代码）](#5-五大实战架构范例可直接复用代码)
6. [三层本地开发与联机自测工具链](#6-三层本地开发与联机自测工具链)
7. [PR 投稿自检清单](#7-pr-投稿自检清单)

---

## 1. 沙箱安全架构与硬性上限

所有 KuroCat 技能均运行在强隔离的 `<iframe sandbox="allow-scripts">`（**无 `allow-same-origin`**）中，宿主强制注入离线安全策略（CSP）与随机 `nonce` 通信桥接：

```http
default-src 'none';
script-src 'unsafe-inline';
style-src 'unsafe-inline';
img-src data: blob:;
media-src data: blob:;
font-src data:;
connect-src 'none';
form-action 'none';
base-uri 'none';
```

| 约束维度 | 上限 / 规则 | 说明 |
| --- | --- | --- |
| **单技能包体上限** | **2 MB**（`2 * 1024 * 1024` B） | 含 `manifest`、`icon.svg` 及内联后的完整 HTML/CSS/JS |
| **本地隔离存储** | **512 KB**（`storage.local`） | 每个技能独立 JSON 文件，互不可见 |
| **允许的浏览器能力** | WebAudio、Canvas 2D、WebGL、内联 JS/CSS、`data:` / `blob:` 图片与音频 | 可零依赖合成乐器音效、绘制 60fps 动画或 3D 场景 |
| **严格禁止的调用** | `fetch`、`XMLHttpRequest`、`WebSocket`、`EventSource`、`sendBeacon`、`eval`、`new Function`、`__TAURI__`、`document.cookie`、`localStorage`、`sessionStorage`、任何 `http(s)` 外链 | CI 构建脚本与客户端加载器双重静态扫描拦截 |
| **隐私铁律** | 零按键内容、零窗口标题、输密码自动静音/强退 | 任何权限均不可读取真实键盘字符或用户磁盘任意路径 |

---

## 2. 完整 16 项权限矩阵与隐私边界

在 `manifest.json` 的 `permissions` 数组中按**最小权限原则**声明所需权限。未声明的接口调用会直接抛出 `Error("Permission denied: <perm>")`。

### 2.1 v3 开放生态权限（6 项，需 `apiVersion: 3` & `minClientVersion: "5.2.7"`）

| 权限名 | 主要 SDK 接口 | 核心能力 | 隐私与安全边界 |
| --- | --- | --- | --- |
| `pet.stage` | `KuroSkill.stage.*` | 申请独占桌面舞台、查询鼠标/窗口/屏幕工作区坐标、平滑移动小猫窗口、控制 `stage-overlay` 透明画布坐标尺寸与鼠标透传 | 坐标强制裁剪在屏幕工作区内；按 `Esc`、触发密码框隐私、切模式或关窗时宿主秒退并恢复桌宠原位 |
| `pet.pose` | `KuroSkill.pet.setLookAt / setFacing / setPose / playMotion / clearPose`（联机时配合 `visit.coop` 可控 `visit.*PeerPose`） | 驱动 **3D 34 通道骨骼** 与 **2D 猫咪身体倾斜/跳跃/滚转/缩放/挤压/拉伸/开心眯眼/双爪伸出** 及 10 种内置预设动作 | 所有通道数值宿主侧强制裁剪；本地姿态 **520ms**、访客姿态 **560ms** 无新帧自动触发看门狗淡出复位 |
| `pet.overlay` | `KuroSkill.overlay.*` | 在系统原生 60fps 透明安全层投射光标挂件（5 种内置 + `custom` 自定义贴图 + 绳索/逗猫杆物理）与 8 种漫画特效 | **绝不隐藏或篡改系统光标**；`custom` 贴图 `<= 64 KB` 并在宿主光栅化至 `<= 96×96`；SVG 强制安全清洗；关窗/输密码 Rust 内核秒撤 |
| `pet.events` | `KuroSkill.pet.on('keyPulse' \| 'interact' \| 'privacyChanged')` | 订阅脱敏敲键节奏脉冲（仅左右手分区）、摸猫/喂零食互动、密码框隐私状态切换 | **零按键字符、零键码**，50ms 最小节流；密码框聚焦时停止派发 `keyPulse` |
| `pet.rhythm` | `KuroSkill.rhythm.*` | 订阅 4K（`dfjk` / `arrows`）或 6K（`sdfjkl`）固定音游轨道按下/松开事件（`{ lane: 0..5, down, ts }`） | **零原始键码与字符**；桌面失焦也能玩；自动去系统长按连发；密码框聚焦时自动静默 |
| `visit.coop` | `KuroSkill.visit.*` | 复用宿主串门安全中继进行双人实时联机、一键邀请安装、预设/好友气泡、加好友流程；配合 `pet.pose` 可直接驱动本机桌面来访 Guest 猫动作 | 沙箱仍禁直连外网；单包 `<= 4096 B`、`<= 20 msg/s`（突发 40）；`pluginId` 由宿主锁死防冒充；陌生人房严禁夹带自由文本 |

### 2.2 v1 / v2 基础与进阶权限（10 项）

| 权限名 | 最低 `apiVersion` | 主要 SDK 接口 | 核心能力与安全边界 |
| --- | --- | --- | --- |
| `activity.daily_stats` | `1` | `KuroSkill.activity.*` | 读取每日/历史键鼠数字统计、实时脱敏手速与专注时长（`getLiveState`）、下班打卡与工作日配置 |
| `pet.snapshot` | `1` | `KuroSkill.pet.captureSnapshot` | 实拍当前 2D/3D/社区皮肤猫咪透明背景 PNG（含穿戴配饰），适合生成战绩海报 |
| `pet.meta` | `1` | `KuroSkill.pet.getMeta` + `pet-changed` 事件 | 读取猫咪品种、昵称、2D/3D 渲染模式、语言，以及 2D & 3D 通用的 **`avatarDataUrl` 头像** 与 **`pawDataUrl` 猫爪手臂贴图** |
| `pet.memory` | `1` | `KuroSkill.pet.getMemory` | 只读陪伴里程碑档案（陪伴天数、累计敲键、成长等级等） |
| `storage.local` | `1` | `KuroSkill.storage.*` | 512 KB 隔离键值持久化存储 |
| `image.export` | `1` | `KuroSkill.image.*` | 弹出原生保存框导出 PNG 或复制到系统剪贴板 |
| `pet.reminder` | `1` | `KuroSkill.reminder.*` | 宿主托管后台提醒（`interval` / `daily` / `focus_streak` / `idle`），每技能最多 8 条，**关窗照常触发** |
| `pet.react` | `2` | `KuroSkill.pet.react` / `playSfx` | 触发 14 种猫咪反应动画（1200ms 节流）与 8 种内置音效（800ms 节流，遵守全局静音） |
| `system.status` | `2` | `KuroSkill.system.getStatus` | 脱敏系统状态：是否游戏/数位板/手柄、发呆秒数、电量/充电状态、本地时分与星期 |
| `file.local` | `2` | `KuroSkill.file.pickText` / `saveText` | 原生文件框读写用户亲手选择的纯文本文件（仅 `txt/md/json/csv/tsv/yaml/yml/lrc`，`<= 2 MB`，**不泄露完整磁盘路径**） |

### 2.3 免额外权限的宿主桌面 HUD 能力

任何技能无需申请权限即可直接调用：
- **`KuroSkill.dock`**：在桌面小猫身旁常驻显示实时数值、发光进度条 `progress`、倒计时 `countdownTo`、按秒跳动 `liveRate` 与一键快捷按钮 `quickAction`（关闭大窗口照常联动）。
- **`KuroSkill.bubble`**：在桌面小猫头顶弹出带图标、副标题与按钮的轻量气泡。
- **`KuroSkill.window`**：打开源码仓库（`openSource()`）或安全关闭当前技能窗口（`close()`）。

---

## 3. 三种窗口形态（`manifest.window.mode`）

| 模式值 | 最低 `apiVersion` | 额外权限要求 | 窗口尺寸范围 | 视觉形态与典型场景 |
| --- | --- | --- | --- | --- |
| `"panel"`（默认） | `1` | 无 | `240..960` × `110..960` | 带原生标题栏的标准工具/游戏面板。适合棋牌对弈、数据看板、备忘录、面板音游。 |
| `"interactive"` | `3` | 建议 `pet.stage` | 固定 `340×46` | 置顶透明迷你胶囊，iframe 隐藏为 `1×1` 仅作逻辑循环，自带不可伪造的 **`Esc 退出`** 按钮。适合激光笔、逗猫棒、满屏追逐玩具。 |
| `"stage-overlay"` | `3` | **必须声明 `pet.stage`** | `220..1280` × `160..900` | 透明无边框置顶画布，直接贴合在活体桌宠附近，支持 `stage.setOverlayBounds` 动态跟随与 `stage.setClickThrough` 动态鼠标穿透，右上角内置宿主不可伪造 **`Esc 退出`** 胶囊。适合桌面实景钓鱼、猫咖吧台、透明瀑布流音游。 |

### 3.1 `"panel"` 清单示例

```json
{
  "schemaVersion": 1,
  "id": "my-coop-chess",
  "code": "KCS-COOP-CHESS",
  "version": "1.0.0",
  "apiVersion": 3,
  "minClientVersion": "5.2.7",
  "permissions": ["visit.coop", "pet.meta", "pet.react", "storage.local"],
  "window": {
    "mode": "panel",
    "width": 520,
    "height": 680,
    "resizable": true,
    "minWidth": 420,
    "minHeight": 540
  }
}
```

### 3.2 `"interactive"` 清单示例

```json
{
  "schemaVersion": 1,
  "id": "feather-wand-toy",
  "code": "KCS-FEATHER-WAND",
  "version": "1.0.0",
  "apiVersion": 3,
  "minClientVersion": "5.2.7",
  "permissions": ["pet.stage", "pet.pose", "pet.overlay", "pet.events", "pet.react"],
  "window": {
    "mode": "interactive",
    "width": 340,
    "height": 46,
    "resizable": false
  }
}
```

### 3.3 `"stage-overlay"` 清单示例

> **透明画布样式提示**：`stage-overlay` 模式下请务必在 `style.css` 设置 `html, body { margin: 0; background: transparent; overflow: hidden; }`，透明区域才会透出用户真实桌面与小猫！

```json
{
  "schemaVersion": 1,
  "id": "desktop-fishing-pond",
  "code": "KCS-DESK-FISHING",
  "version": "1.0.0",
  "apiVersion": 3,
  "minClientVersion": "5.2.7",
  "permissions": ["pet.stage", "pet.pose", "pet.overlay", "pet.events", "pet.react", "storage.local"],
  "window": {
    "mode": "stage-overlay",
    "width": 560,
    "height": 340,
    "resizable": false
  }
}
```

---

## 4. `window.KuroSkill` JS SDK 完整参考

所有异步方法均返回 `Promise`；所有 `.on(...)` 事件订阅均返回一个 `unsubscribe()` 函数。

### 4.1 生命周期与全局事件

```js
KuroSkill.apiVersion; // 3

const init = await KuroSkill.ready();
/*
{
  apiVersion: 3,
  locale: 'zh-CN',
  mode: 'panel' | 'interactive' | 'stage-overlay',
  loopbackRole: null | 'host' | 'guest', // 同进程双开回环调试时非空
  skill: { id, code, version, permissions: string[] } | null,
  petMeta: { breed, name, renderMode: '2d' | '3d', locale, avatarDataUrl?, pawDataUrl? },
  room: VisitRoomSnapshot | null // 声明 visit.coop 且在串门房间内时有值
}
*/

// 订阅全局事件（如 stageReleased / pet-changed / activity-tick / dock-action）
const offRelease = KuroSkill.on('stageReleased', ({ reason }) => {
  // reason: 'escape' | 'privacy' | 'window_closed' | 'replaced_by_other_skill' | ...
});
```

---

### 4.2 `KuroSkill.stage` — 桌面舞台与透明画布（权限：`pet.stage`）

| 方法 | 参数 | 返回值 | 说明 |
| --- | --- | --- | --- |
| `stage.acquire(opts?)` | `{ restoreOnRelease?: boolean, hidePeripherals?: boolean }` | `{ ok: true }` | 申请独占桌面舞台，自动记录小猫原坐标并在释放时归位（默认 `restoreOnRelease: true`）；`hidePeripherals: true` 可暂时隐藏键鼠外设 |
| `stage.release()` | 无 | `{ ok: true }` | 主动释放舞台，同步清理姿态 override 与光标挂件并恢复原位 |
| `stage.getScreenState()` | 无 | `{ cursorX, cursorY, winX, winY, winW, winH, monitorLeft, monitorTop, monitorRight, monitorBottom, scaleFactor }` | 查询当前鼠标与桌宠窗口在屏幕工作区的逻辑坐标与 DPI 缩放比 |
| `stage.moveTo(x, y)` | `x: number, y: number` | `{ ok: true }` | 平滑移动桌宠窗口（**必须先调用 `stage.acquire()`**，否则抛错）；坐标由内核裁剪在工作区内 |
| `stage.setOverlayBounds(bounds)` | `{ x: number, y: number, width: number, height: number }` | `{ ok: true }` | **仅 `stage-overlay` 模式可用**。动态定位与调整透明画布尺寸（宽裁剪 `200..1280`，高裁剪 `140..900`，且限制在当前显示器工作区内） |
| `stage.setClickThrough(ignore)` | `ignore: boolean` | `{ ok: true }` | **仅 `stage-overlay` 模式可用**。`true` 时透明画布整体鼠标透传（用户可直接操作底层桌面窗口），`false` 时恢复接收鼠标点击；关窗或 `Esc` 强退时宿主强制重置为 `false` |

---

### 4.3 `KuroSkill.pet` — 猫咪资料、实拍、姿态与事件

| 方法 | 所需权限 | 参数与返回值 |
| --- | --- | --- |
| `pet.getMeta()` | `pet.meta` | 返回 `{ breed, name, renderMode: '2d' \| '3d', locale, avatarDataUrl?, pawDataUrl? }`。**2D 与 3D 模式（含皮肤广场角色）均会自动提供 `avatarDataUrl` 头像与 `pawDataUrl` 猫爪/手臂贴图**。 |
| `pet.getMemory()` | `pet.memory` | 返回只读陪伴里程碑快照对象。 |
| `pet.captureSnapshot(opts?)` | `pet.snapshot` | `opts?: { pose?: string, width?: number, height?: number }` -> `{ dataUrl, mode, breed }`。 |
| `pet.react(action, opts?)` | `pet.react` | `action` 支持 14 种：`'happy' \| 'cheer' \| 'wave' \| 'curious' \| 'doze' \| 'yawn' \| 'stretch' \| 'groom' \| 'knead' \| 'slow_blink' \| 'chin_scratch' \| 'tail_pat' \| 'purr' \| 'wake'`；`opts?: { durationMs?: 800..6000 }`。1200ms 限流，超频返回 `{ ok: false, throttled: true }`。 |
| `pet.playSfx(sound)` | `pet.react` | `sound` 支持 8 种：`'chime' \| 'notice' \| 'alert' \| 'sneeze' \| 'meow' \| 'purr' \| 'land' \| 'click'`。800ms 限流，遵守全局静音设置。 |
| `pet.setLookAt(nx, ny)` | `pet.pose` | 眼球/头部注视归一化向量 `nx, ny ∈ [-1, 1]`（右正左负，上正下负）。触发 520ms 看门狗。 |
| `pet.setFacing(dir)` | `pet.pose` | 水平朝向：`-1` 朝左 / `1` 朝右。触发 520ms 看门狗。 |
| `pet.playMotion(preset, opts?)` | `pet.pose` | 10 种内置行为预设：`'watch' \| 'stalk' \| 'creep' \| 'pounce' \| 'chase' \| 'skid' \| 'bonk' \| 'catch' \| 'celebrate' \| 'idle'`；`opts?: { facing?: -1\|1, progress?: 0..1, velX?: -1..1, velY?: -1..1, gazeX?: -1..1, gazeYUp?: -1..1, intensity?: 0.1..1.5 }`。2D/3D 通用，520ms 看门狗。 |
| `pet.setPose(channels)` | `pet.pose` | 连续程序化骨骼姿态通道（见下表）。**同时驱动 3D 34 通道骨骼 与 2D 猫咪身体位移/滚转/缩放/挤压/拉伸/开心眯眼/双爪伸出**！须持续按帧发送（间隔 `< 520ms`），断帧自动淡出复位。 |
| `pet.clearPose()` | `pet.pose` | 立即清除所有姿态与预设动作覆盖。 |
| `pet.on(event, fn)` | `pet.events`（`pet-changed` 仅需 `pet.meta` 或 `pet.snapshot`） | 支持事件：<br>• `'keyPulse'` -> `{ hand: 'L' \| 'R', zone: 0 \| 1 \| 2 \| 3, ts }`<br>• `'interact'` -> `{ zone: 'head' \| 'chin' \| 'nose' \| 'tail' \| 'treat', extra?, ts }`<br>• `'privacyChanged'` -> `{ active: boolean, ts }`<br>• `'pet-changed'` -> 最新 `petMeta` |

#### `pet.setPose(channels)` 与 `visit.setPeerPose(channels)` 完整通道表

| 通道分组 | 通道键名与安全裁剪区间 | 2D 模式联动映射 |
| --- | --- | --- |
| 混合权重 | `weight: [0, 1]`（默认 `1`） | 整体姿态平滑权重 |
| 根节点位移/旋转/缩放 | `rootOffsetX: [-0.45, 0.45]`、`rootOffsetY: [-0.42, 0.65]`、`rootScale: [0.85, 1.18]`、`rootPitch: [-1.1, 1.25]`、`rootYaw: [-1.2, 1.2]`、`rootRoll: [-0.7, 0.7]` | `rootOffsetX/Y` 映射为横向倾斜/纵跳，`rootRoll` 映射旋转，`rootScale` 映射缩放 |
| 躯干与臀部形变 | `bendX: [-0.6, 0.6]`、`bendZ: [-0.6, 0.6]`、`squash: [-0.45, 0.45]`、`bellySwell: [-0.3, 0.4]`、`torsoStretchY: [-0.42, 0.52]`、`torsoRumpLift: [-0.2, 0.72]`、`torsoSlim: [-0.2, 0.3]`、`rumpWiggleX: [-0.45, 0.45]` | `squash`、`torsoStretchY` 实时驱动 2D 弹性挤压/拉伸 |
| 头部、耳朵与情绪 | `headPitch: [-1.15, 0.9]`、`airplaneEars: [0, 1]`、`earPerk: [-0.35, 0.45]`、`catchHappy: [0, 1]` | `catchHappy > 0.35` 自动触发 2D 开心眯眼 |
| 尾巴姿态 | `tailX: [-0.75, 0.75]`、`tailY: [-0.55, 0.75]`、`tailZ: [-0.6, 0.6]`、`tailUpright: [0, 1]`、`tailMirror: [0, 1]` | 3D 尾巴骨骼实时摆动 |
| 前爪与后腿 | `pawActive: boolean`、`forearmFlat: [0, 1]`、`pawLX: [-0.7, 0.5]`、`pawLY: [-0.2, 0.85]`、`pawLZ: [0.1, 0.95]`、`pawRX: [-0.5, 0.7]`、`pawRY: [-0.2, 0.85]`、`pawRZ: [0.1, 0.95]`、`hindLiftL/R: [0, 0.45]`、`hindStrideL/R: [-0.35, 0.35]` | `pawActive === true` 时驱动 2D 左右猫爪伸向 `(pawLX/Y, pawRX/Y)` 目标坐标 |

---

### 4.4 `KuroSkill.overlay` — 桌面安全光标挂件与漫画特效（权限：`pet.overlay`）

```js
// 1. 投射光标挂件（绝不隐藏系统光标，60fps 系统原生透明层渲染）
await KuroSkill.overlay.setCursorProp({
  style: 'custom',            // 'laser' | 'feather' | 'butterfly' | 'yarn' | 'fish' | 'custom'
  color: '#ff2e63',           // '#RRGGBB'，内置道具主色
  size: 1.1,                  // 缩放倍数（内置 0.5..2.0 / custom 0.4..2.2；也兼容像素值 >4 自动折算）
  physics: 'rope',            // 'rope'（弹性绳索垂坠物理）| 'fixed'（紧贴光标）
  rod: true,                  // 是否渲染手持逗猫杆
  tetherColor: '#fde68a',     // '#RRGGBB'，绳索连线颜色
  imageDataUrl: 'data:image/svg+xml;utf8,...' // 仅 style:'custom' 必填：PNG/WebP/SVG <= 64KB，宿主自动安全清洗并光栅化 <= 96x96
});

// 2. 清除光标挂件
await KuroSkill.overlay.clearCursorProp();

// 3. 在桌宠身上迸发漫画特效（80ms 限流）
await KuroSkill.overlay.spawnVfx({
  kind: 'heart',              // 'spark' | 'sweat' | 'exclamation' | 'question' | 'dust' | 'bonk' | 'heart' | 'star'
  x: 0.5,                     // 归一化 0.05..0.95
  y: 0.35,                    // 归一化 0.05..0.95
  color: '#fb7185'            // '#RRGGBB'
});
```

---

### 4.5 `KuroSkill.rhythm` — 脱敏 4K / 6K 音游轨道输入（权限：`pet.rhythm`）

专为桌面音游、节奏乐器打造的隐私安全键位接口：**即使技能窗口未聚焦也能以超低延迟响应按键**，不暴露任何键码或字符，系统输入密码框聚焦时自动静音暂停。

```js
// 启动 4K（layout: 'dfjk' 或 'arrows'）或 6K（自动绑定 'sdfjkl'）
const started = await KuroSkill.rhythm.start({
  lanes: 4,         // 4 | 6
  layout: 'dfjk'    // 4K 支持 'dfjk' (D/F/J/K) | 'arrows' (←/↓/↑/→)；6K 固定 'sdfjkl' (S/D/F/J/K/L)
});
// 返回: { ok: true, lanes: 4, layout: 'dfjk' }

// 订阅轨道按下/抬起（已自动去除操作系统长按连发）
const offLane = KuroSkill.rhythm.onLane(({ lane, down, ts }) => {
  // lane: 0..3 (4K) 或 0..5 (6K)
  // down: true 按下 | false 松开
  // ts: 毫秒时间戳
});

// 结束演奏或切出音游界面时及时停止
await KuroSkill.rhythm.stop();
offLane();
```

---

### 4.6 `KuroSkill.visit` — 双猫串门联机与社交（权限：`visit.coop`；访客猫姿态另需 `pet.pose`）

#### 房间快照对象 `VisitRoomSnapshot`

```ts
type VisitFriendState = 'none' | 'sent' | 'received' | 'friends' | 'declined';

interface VisitParticipant {
  uid: string;
  nick: string;
  breed: string;
  avatarDataUrl?: string; // 2D/3D/社区皮肤真实头像 PNG data URL
  pawDataUrl?: string;    // 2D/3D/社区皮肤真实猫爪/手臂贴图 PNG data URL
}

interface VisitRoomSnapshot {
  roomId: string;
  role: 'host' | 'guest';
  self?: VisitParticipant;
  peer: VisitParticipant;
  freeChatUnlocked: boolean;  // true=互加好友（开放自由气泡/文字通信）；false=陌生人房（严格防私聊校验）
  anonymous: boolean;
  friendState?: VisitFriendState;
  autoJoined?: boolean;       // 通过对方邀请自动入局时为 true
  inviting?: boolean;
  loopback?: boolean;         // 本地双开回环调试时为 true
}
```

#### 全部 `KuroSkill.visit` 方法一览

| 方法 | 额外权限 | 参数与返回值 | 关键规则 |
| --- | --- | --- | --- |
| `visit.getRoom()` | 无 | 返回 `VisitRoomSnapshot \| null` | 不在串门房间时返回 `null`，推荐提供单人兜底模式 |
| `visit.invite(meta?)` | 无 | `meta?: object` (`<= 2048 B`) -> `{ ok: true }` | 若对方未安装本技能，宿主自动弹出 **SHA-256 校验一键安全安装并入局卡片** |
| `visit.acceptInvite()` | 无 | `{ ok: true }` | 接受对方技能联机邀请 |
| `visit.declineInvite()` | 无 | `{ ok: true }` | 拒绝对方技能联机邀请 |
| `visit.cancelInvite()` | 无 | `{ ok: true }` | 取消自己发出的待处理邀请 |
| `visit.send(payload)` | 无 | `payload: JSON` -> `{ ok: true, bytes }` | 单包 `<= 4096 B`；令牌桶 `<= 20 msg/s`（突发 40）；`freeChatUnlocked === false` 时禁止自由文本 |
| `visit.exit(reason?)` | 无 | `reason?: string`（短 ASCII 标识 `<= 32`）-> `{ ok: true }` | 通知对方本端已离开当前联机技能对局 |
| `visit.getPresets()` | 无 | 返回 6 条官方合规预设数组：`[{ id, emoji, shortLabel, text }]` | 预设 ID：`hi` / `focus` / `cute` / `coffee` / `piano` / `bye` |
| `visit.sendBubble(opts)` | 无 | `{ presetId: string } \| { text: string }` -> `{ ok: true }` 或 `{ ok: false, throttled: true }` | 1200ms 节流；陌生人房仅允许 `presetId`；自定义 `text`（`<= 80` 字）**严格校验 `freeChatUnlocked === true`**，否则抛 `PLUGIN_STRANGER_TEXT_BLOCKED` |
| `visit.requestFriend()` | 无 | `{ ok: true }` | 在陌生人串门房向对方发起好友申请（推动 `friendState` 变为 `'sent'` / 对方 `'received'`） |
| `visit.acceptFriend()` | 无 | `{ ok: true }` | 同意对方好友申请，双方成为好友并解锁 `freeChatUnlocked = true` |
| `visit.declineFriend()` | 无 | `{ ok: true }` | 拒绝对方好友申请 |
| `visit.setPeerPose(channels \| null)` | **`pet.pose`** | `channels`: 同 `pet.setPose` 34 通道对象（传 `null` 清除）-> `{ ok: true }` 或 `{ ok: false, reason: 'NOT_IN_ROOM' }` | 直接驱动**本机桌面上来访 Guest 猫咪**的 2D/3D 骨骼姿态，带 **560ms 看门狗**，需按帧刷新 |
| `visit.playPeerMotion(preset, opts?)` | **`pet.pose`** | `preset`: 10 种内置预设；`opts`: `{ facing?, progress?, velX?, velY?, gazeX?, gazeYUp? }` | 驱动本机桌面来访 Guest 猫播放预设动作（560ms 看门狗） |
| `visit.clearPeerPose()` | **`pet.pose`** | `{ ok: true }` | 立即清除来访 Guest 猫姿态覆盖 |
| `visit.on(event, fn)` | 无 | 事件名：`'roomChanged' \| 'invite' \| 'inviteReply' \| 'inviteCancel' \| 'msg' \| 'exit' \| 'error'` | 返回取消订阅函数 |

> **陌生人房间防私聊校验细则（`freeChatUnlocked === false`）**
> 宿主与中继服务器会递归检查 `visit.invite(meta)` 和 `visit.send(payload)` 中的每一个字符串值及对象键名：
> - 仅允许长度 `<= 32` 的纯 ASCII 枚举标识（字母、数字及 `_ - : .`），且连续/累计数字必须 `< 6` 位；
> - 禁止出现中文/非 ASCII 自由句子、`http`、`://`、`www.`、`@`、数组长度 `> 256`、对象键数量 `> 64` 或嵌套深度 `> 8`。
> - 违规时立刻抛出 `PLUGIN_STRANGER_TEXT_BLOCKED`。请在陌生人房间只传输数字、布尔值、坐标数组和短英文枚举（如 `{ t: 'emote', id: 'nice' }`），需要文字互动时优先调用 `visit.sendBubble({ presetId })`，或在 `room.freeChatUnlocked === true` 时再显示文字输入框。

---

### 4.7 其他基础与 HUD 命名空间速查

```js
// 键鼠统计（activity.daily_stats）
await KuroSkill.activity.getDay('2026-05-01');
await KuroSkill.activity.getHistory(30);
await KuroSkill.activity.getLiveState(); // { keysLast10s, keysLast60s, cpm, activeSessionSecs, idleSecs }

// 系统状态（system.status）
await KuroSkill.system.getStatus(); // { gaming, tablet, gamepad, idleSecs, batteryPct, charging, hour, minute, weekday }

// 后台托管提醒（pet.reminder，最多 8 条）
await KuroSkill.reminder.set({ id: 'water', kind: 'interval', intervalMins: 45, title: '喝口水喵~' });
await KuroSkill.reminder.list();
await KuroSkill.reminder.remove('water');
await KuroSkill.reminder.clear();

// 隔离存储（storage.local，512 KB）
await KuroSkill.storage.set('best_score', { score: 9800 });
const saved = await KuroSkill.storage.get('best_score');
await KuroSkill.storage.remove('best_score');
await KuroSkill.storage.listKeys();

// 用户自选文本文件（file.local，仅 txt/md/json/csv/tsv/yaml/yml/lrc，<= 2 MB）
const picked = await KuroSkill.file.pickText({ title: '导入谱面 JSON', extensions: ['json'] });
// { cancelled: false, name: 'song.json', content: '...', bytes: 4210 }
await KuroSkill.file.saveText({ title: '导出谱面', defaultName: 'my-chart.json', extensions: ['json'], content: '{}' });

// PNG 图片导出（image.export）
await KuroSkill.image.savePng(dataUrl, 'KuroCat-Card.png');
await KuroSkill.image.copyPng(dataUrl);

// 免权限桌面贴猫 Dock & 头顶气泡
await KuroSkill.dock.set({ value: '24:59', badge: '专注', accent: 'violet', progress: 0.35, countdownTo: Date.now() + 1500000 });
await KuroSkill.dock.clear();
await KuroSkill.bubble.show({ icon: '🎣', title: '钓到锦鲤啦！', sub: '重量 3.2 kg', accent: 'amber', ttlMs: 6000 });
await KuroSkill.bubble.dismiss();
await KuroSkill.window.close();
```

---

### 4.8 常见错误码与异常处理表

| 错误消息 / 错误码 | 触发原因 | 正确处理方式 |
| --- | --- | --- |
| `Permission denied: <perm>` | 调用了未在 `manifest.json` 中声明的权限接口 | 补全最小必要权限，或对可选能力做降级兜底 |
| `NOT_IN_ROOM` | 未处于串门房间时调用 `visit.invite / send / sendBubble / requestFriend` | 监听 `visit.on('roomChanged')`，`room === null` 时切换为单人练手/待机态 |
| `PLUGIN_RATE_LIMIT` | `visit.send` / `visit.invite` 超过 20 msg/s（突发 40） | 对高频坐标/状态做节流合并（建议 `<= 15 Hz`） |
| `PLUGIN_PAYLOAD_TOO_LARGE` | `visit.send` 超过 `4096 B` 或 `visit.invite(meta)` 超过 `2048 B` | 压缩为紧凑数组或增量 Delta，禁止在消息内夹带 base64 图片 |
| `PLUGIN_STRANGER_TEXT_BLOCKED` | 陌生人房内 `visit.send` / `invite` 含自由文本，或调用 `visit.sendBubble({ text })` | 陌生人房仅发结构化枚举或 `sendBubble({ presetId })`；仅当 `room.freeChatUnlocked` 为 `true` 时开放文本 |
| `Stage not acquired. Call KuroSkill.stage.acquire() first.` | 未先 `stage.acquire()` 就调用 `stage.moveTo()` | 启动舞台交互前先 `await KuroSkill.stage.acquire(...)` |
| `stage.setOverlayBounds is only available in window.mode="stage-overlay".` | 非 `stage-overlay` 窗口调用了 `setOverlayBounds` / `setClickThrough` | 在 `manifest.json` 声明 `"window": { "mode": "stage-overlay" }` 并申请 `pet.stage` |
| `custom 光标挂件 imageDataUrl 超过 64KB 限制` / `包含不安全元素或外链` | `overlay.setCursorProp({ style: 'custom' })` 贴图超限或 SVG 含脚本/外链 | 压缩 PNG/WebP/纯矢量 SVG 至 `<= 64 KB`（建议 `<= 96×96`） |

---

## 5. 五大实战架构范例（可直接复用代码）

> **动画稳定性黄金法则**：涉及动态变频动画（如追光加速、鱼竿震颤、音游呼吸），**严禁**写 `Math.sin(elapsed * dynamicFreq)`（长时间运行切频会剧烈抽搐），必须使用逐帧增量相位累加：`phase = (phase + dt * freq) % (Math.PI * 2)`！

### 范例 A：自定义物理逗猫棒 / 桌面玩具（`interactive` + `custom` 绳索挂件）

所需权限：`["pet.stage", "pet.pose", "pet.overlay", "pet.events", "pet.react"]`，窗口模式：`"interactive"`。

```js
(async function () {
  await KuroSkill.ready();
  await KuroSkill.stage.acquire({ restoreOnRelease: true, hidePeripherals: true });

  // 自定义纯矢量小鱼干挂件（零外链、<= 64KB），开启物理绳索 + 手持逗猫杆
  const fishSvg =
    '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64">' +
    '<ellipse cx="30" cy="32" rx="20" ry="12" fill="#f59e0b" stroke="#78350f" stroke-width="3"/>' +
    '<polygon points="48,32 62,20 62,44" fill="#fbbf24" stroke="#78350f" stroke-width="3"/>' +
    '<circle cx="20" cy="29" r="3" fill="#1e1b4b"/></svg>';

  await KuroSkill.overlay.setCursorProp({
    style: 'custom',
    imageDataUrl: 'data:image/svg+xml;utf8,' + encodeURIComponent(fishSvg),
    size: 1.15,
    physics: 'rope',
    rod: true,
    tetherColor: '#fde68a',
  });

  let running = true;
  let lastTs = 0;
  let wigglePhase = 0;

  // Esc / 密码框强退时自动停止循环
  KuroSkill.on('stageReleased', () => { running = false; });
  KuroSkill.pet.on('privacyChanged', ({ active }) => { if (active) running = false; });

  async function loop(ts) {
    if (!running) return;
    const dt = lastTs ? Math.min(0.05, (ts - lastTs) / 1000) : 0.016;
    lastTs = ts;
    const st = await KuroSkill.stage.getScreenState();
    const dx = st.cursorX - (st.winX + st.winW * 0.5);
    const dy = st.cursorY - (st.winY + st.winH * 0.5);
    const dist = Math.hypot(dx, dy);
    const facing = dx >= 0 ? 1 : -1;

    // 相位累加摆臀（绝不使用 elapsed * dynamicFreq）
    const freq = dist < 240 ? 11.0 : 5.5;
    wigglePhase = (wigglePhase + dt * freq) % (Math.PI * 2);

    if (dist > 280) {
      await KuroSkill.pet.playMotion('stalk', {
        facing,
        progress: 0.65,
        gazeX: Math.max(-1, Math.min(1, dx / 260)),
        gazeYUp: Math.max(-1, Math.min(1, -dy / 220)),
      });
    } else if (dist > 85) {
      // 平滑移动小猫扑向小鱼干，同时叠加自定义骨骼通道（2D/3D 通用）
      await KuroSkill.stage.moveTo(st.winX + dx * 0.12, st.winY + dy * 0.12);
      await KuroSkill.pet.setPose({
        weight: 1,
        rootOffsetY: 0.18 + Math.sin(wigglePhase) * 0.08,
        torsoRumpLift: 0.35,
        rumpWiggleX: Math.sin(wigglePhase) * 0.25,
        pawActive: true,
        pawLX: facing * 0.32,
        pawLY: 0.55,
        pawRX: facing * 0.38,
        pawRY: 0.45,
      });
    } else {
      await KuroSkill.pet.playMotion('catch', { facing, progress: 1 });
      await KuroSkill.overlay.spawnVfx({ kind: 'heart', x: 0.5, y: 0.3, color: '#fb7185' });
      await KuroSkill.pet.playSfx('meow');
    }
    requestAnimationFrame(loop);
  }
  requestAnimationFrame(loop);
})();
```

---

### 范例 B：桌面透明实景钓鱼 / 桌宠场景（`stage-overlay` + 动态鼠标透传）

所需权限：`["pet.stage", "pet.pose", "pet.overlay", "pet.events", "pet.react"]`，窗口模式：`"stage-overlay"`。

```js
(async function () {
  await KuroSkill.ready();
  await KuroSkill.stage.acquire({ restoreOnRelease: true, hidePeripherals: true });

  const canvas = document.getElementById('pond');
  const ctx = canvas.getContext('2d');
  const btnCast = document.getElementById('btn-cast');

  // 1. 将透明舞台精准贴合在桌面小猫身旁（不挡桌面其他区域）
  const st = await KuroSkill.stage.getScreenState();
  const overlayW = 480, overlayH = 260;
  await KuroSkill.stage.setOverlayBounds({
    x: Math.round(st.winX - 150),
    y: Math.round(st.winY + st.winH - 130),
    width: overlayW,
    height: overlayH,
  });

  let biting = false;
  let wavePhase = 0;
  let lastTs = 0;

  // 2. 鱼没咬钩时开启点击透传，让用户照常点击透明画布下的文档；咬钩时取消透传方便拉竿！
  await KuroSkill.stage.setClickThrough(true);

  setInterval(async () => {
    biting = !biting;
    await KuroSkill.stage.setClickThrough(!biting);
    if (biting) {
      await KuroSkill.overlay.spawnVfx({ kind: 'exclamation', x: 0.5, y: 0.22, color: '#fbbf24' });
      await KuroSkill.pet.playSfx('notice');
    }
  }, 5500);

  btnCast.addEventListener('click', async () => {
    if (!biting) return;
    biting = false;
    await KuroSkill.pet.setPose({
      weight: 1,
      rootRoll: -0.28,
      torsoStretchY: 0.36,
      catchHappy: 0.95,
      pawActive: true,
      pawLX: 0.1, pawLY: 0.72, pawRX: 0.35, pawRY: 0.78,
    });
    await KuroSkill.overlay.spawnVfx({ kind: 'star', x: 0.5, y: 0.25, color: '#38bdf8' });
    await KuroSkill.bubble.show({ icon: '🐟', title: '钓起胖头鱼啦！', accent: 'amber', ttlMs: 4000 });
    await KuroSkill.stage.setClickThrough(true);
  });

  function renderPond(ts) {
    const dt = lastTs ? Math.min(0.05, (ts - lastTs) / 1000) : 0.016;
    lastTs = ts;
    wavePhase = (wavePhase + dt * (biting ? 9.0 : 2.6)) % (Math.PI * 2);
    ctx.clearRect(0, 0, canvas.width, canvas.height);

    // 半透明水塘椭圆（其余像素完全透明，透出用户桌面）
    ctx.fillStyle = 'rgba(14, 165, 233, 0.28)';
    ctx.beginPath();
    ctx.ellipse(240, 185, 190, 52, 0, 0, Math.PI * 2);
    ctx.fill();

    // 浮漂随咬钩频率跳动
    const bobY = 178 + Math.sin(wavePhase) * (biting ? 12 : 3);
    ctx.fillStyle = biting ? '#fb7185' : '#f8fafc';
    ctx.beginPath(); ctx.arc(240, bobY, 7, 0, Math.PI * 2); ctx.fill();
    requestAnimationFrame(renderPond);
  }
  requestAnimationFrame(renderPond);
})();
```

---

### 范例 C：4K / 6K 钢琴音游（`pet.rhythm` + WebAudio 合成 + `file.local` 谱面导入）

所需权限：`["pet.rhythm", "pet.pose", "file.local", "storage.local"]`，窗口模式：`"panel"` 或 `"stage-overlay"`。

```js
(async function () {
  await KuroSkill.ready();
  const audioCtx = new (window.AudioContext || window.webkitAudioContext)();
  const FREQS_6K = [261.63, 293.66, 329.63, 392.0, 440.0, 523.25]; // C4 D4 E4 G4 A4 C5

  let chart = { title: '内置小星星', bpm: 120, lanes: 4, notes: [{ t: 1000, lane: 0 }, { t: 1500, lane: 1 }] };
  let startTime = performance.now();

  // 1. 支持用户通过原生文件框导入本地 .json 自定义谱面（绝不暴露磁盘完整路径）
  document.getElementById('btn-import').addEventListener('click', async () => {
    const res = await KuroSkill.file.pickText({ title: '选择谱面 JSON', extensions: ['json'] });
    if (res && !res.cancelled && res.content) {
      const parsed = JSON.parse(res.content);
      if (Array.isArray(parsed.notes)) chart = parsed;
    }
  });

  // 2. 零外网离线 WebAudio 钢琴音色合成
  function playNote(lane) {
    if (audioCtx.state === 'suspended') void audioCtx.resume();
    const now = audioCtx.currentTime;
    const osc = audioCtx.createOscillator();
    const gain = audioCtx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(FREQS_6K[lane % FREQS_6K.length], now);
    gain.gain.setValueAtTime(0.001, now);
    gain.gain.linearRampToValueAtTime(0.24, now + 0.012);
    gain.gain.exponentialRampToValueAtTime(0.0008, now + 0.45);
    osc.connect(gain).connect(audioCtx.destination);
    osc.start(now);
    osc.stop(now + 0.46);
  }

  // 3. 启动 4K(dfjk/arrows) 或 6K(sdfjkl) 全局脱敏轨道监听（失焦也能弹，输密码自动静音）
  await KuroSkill.rhythm.start({ lanes: chart.lanes === 6 ? 6 : 4, layout: 'dfjk' });

  const offLane = KuroSkill.rhythm.onLane(({ lane, down, ts }) => {
    if (!down) return;
    playNote(lane);
    const elapsed = ts - startTime;
    // 判定窗口：±90ms Perfect，同步驱动桌面小猫拍爪律动（2D & 3D 通用）
    const isLeft = lane < (chart.lanes === 6 ? 3 : 2);
    void KuroSkill.pet.setPose({
      weight: 1,
      rootRoll: isLeft ? -0.14 : 0.14,
      squash: 0.18,
      pawActive: true,
      pawLX: isLeft ? -0.35 : -0.15,
      pawLY: isLeft ? 0.58 : 0.12,
      pawRX: isLeft ? 0.15 : 0.35,
      pawRY: isLeft ? 0.12 : 0.58,
      catchHappy: 0.6,
    });
  });

  window.addEventListener('beforeunload', () => {
    offLane();
    void KuroSkill.rhythm.stop();
  });
})();
```

---

### 范例 D：双猫钓鱼 / 双猫咖啡厅（`visit.coop` + `visit.setPeerPose` + 社交气泡与加好友）

所需权限：`["visit.coop", "pet.pose", "pet.react", "pet.meta"]`（如需透明桌面实景可追加 `"pet.stage"` + `window.mode: "stage-overlay"`）。

```js
(async function () {
  const init = await KuroSkill.ready();
  let room = init.room || (await KuroSkill.visit.getRoom());
  const presets = await KuroSkill.visit.getPresets(); // 6 条陌生人安全预设气泡

  // 1. 维护双猫协同状态（例如：一起拉大鱼 / 一起手冲拉花）
  let peerAction = 'idle'; // 'idle' | 'pull' | 'cheer'
  let selfAction = 'idle';

  // 2. 持续以 15Hz 驱动本机桌面上两只猫的动作（满足本地 520ms / 访客 560ms 看门狗心跳）
  setInterval(() => {
    if (selfAction === 'pull') {
      void KuroSkill.pet.setPose({ weight: 1, rootRoll: -0.25, torsoStretchY: 0.3, pawActive: true, pawLX: 0.1, pawLY: 0.65, pawRX: 0.3, pawRY: 0.65 });
    }
    if (room && peerAction === 'pull') {
      // 直接控制本机桌面上来访 Guest 猫咪做出同步拉竿动作！
      void KuroSkill.visit.setPeerPose({ weight: 1, rootRoll: 0.25, torsoStretchY: 0.3, catchHappy: 0.5, pawActive: true, pawLX: -0.3, pawLY: 0.65, pawRX: -0.1, pawRY: 0.65 });
    } else if (room && peerAction === 'cheer') {
      void KuroSkill.visit.playPeerMotion('celebrate', { facing: -1, progress: 1 });
    }
  }, 120);

  // 3. 接收对手结构化动作包（严格符合陌生人零自由文本协议）
  KuroSkill.visit.on('msg', (msg) => {
    if (msg.t === 'act' && (msg.s === 'idle' || msg.s === 'pull' || msg.s === 'cheer')) {
      peerAction = msg.s;
    }
  });

  // 4. 监听房间与好友状态变化（none -> sent/received -> friends 解锁自由气泡）
  KuroSkill.visit.on('roomChanged', (nextRoom) => {
    room = nextRoom;
    const friendBtn = document.getElementById('btn-friend');
    if (!room) {
      peerAction = 'idle';
      void KuroSkill.visit.clearPeerPose();
      return;
    }
    if (room.friendState === 'received') {
      friendBtn.textContent = '同意对方好友申请';
      friendBtn.onclick = () => KuroSkill.visit.acceptFriend();
    } else if (room.friendState === 'none') {
      friendBtn.textContent = '加为好友解锁自由聊天';
      friendBtn.onclick = () => KuroSkill.visit.requestFriend();
    } else if (room.friendState === 'friends') {
      friendBtn.textContent = '已互为好友 💬';
    }
  });

  // 5. 发送预设气泡（陌生人房 100% 合规）；好友解锁后才允许发自定义气泡
  document.getElementById('btn-preset-hi').addEventListener('click', () => {
    void KuroSkill.visit.sendBubble({ presetId: presets[0].id }); // 'hi'
  });
  document.getElementById('btn-custom-say').addEventListener('click', async () => {
    if (!room || !room.freeChatUnlocked) return;
    await KuroSkill.visit.sendBubble({ text: '这杯拉花太香啦！' });
  });
})();
```

---

### 范例 E：双猫棋牌对弈（真实双方头像/猫爪手臂贴图 + 陌生人合规校验）

所需权限：`["visit.coop", "pet.meta", "pet.react", "storage.local"]`，窗口模式：`"panel"`。

```js
(async function () {
  const init = await KuroSkill.ready();
  let selfMeta = init.petMeta || (await KuroSkill.pet.getMeta());
  let room = init.room || (await KuroSkill.visit.getRoom());

  const pawCache = new Map();
  function loadSprite(dataUrl) {
    if (!dataUrl || !dataUrl.startsWith('data:image/')) return null;
    if (!pawCache.has(dataUrl)) {
      const img = new Image();
      img.src = dataUrl;
      pawCache.set(dataUrl, img);
    }
    const img = pawCache.get(dataUrl);
    return img.complete && img.naturalWidth > 0 ? img : null;
  }

  // 1. 渲染双方真实头像（支持 2D / 3D / 社区皮肤，缺失时回退 SVG）
  function renderPlayerCards() {
    const selfAvatar = room?.self?.avatarDataUrl || selfMeta?.avatarDataUrl;
    const peerAvatar = room?.peer?.avatarDataUrl;
    if (selfAvatar) document.getElementById('self-avatar').src = selfAvatar;
    if (peerAvatar) document.getElementById('peer-avatar').src = peerAvatar;
    // 预加载双方真实猫爪/手臂贴图，用于落子伸爪动画
    loadSprite(room?.self?.pawDataUrl || selfMeta?.pawDataUrl);
    loadSprite(room?.peer?.pawDataUrl);
    // 陌生人房隐藏自由打字栏，仅展示快捷预设按钮
    document.getElementById('friend-chat-bar').hidden = !(room && room.freeChatUnlocked);
  }

  // 2. 落子时在棋盘 Canvas 上绘制真实猫爪伸出放子动画
  function drawRealPawAtCell(ctx, isSelf, x, y) {
    const url = isSelf
      ? (room?.self?.pawDataUrl || selfMeta?.pawDataUrl)
      : room?.peer?.pawDataUrl;
    const sprite = loadSprite(url);
    if (!sprite) return;
    ctx.save();
    ctx.translate(x, y);
    if (!isSelf) ctx.rotate(Math.PI); // 对手猫爪从上方伸下
    ctx.drawImage(sprite, -28, -12, 56, 84);
    ctx.restore();
  }

  // 3. 陌生人合规通信：绝不发送中文句子或长字符串，全部用纯数字 + 短 ASCII 枚举
  async function sendMove(row, col, seq) {
    await KuroSkill.visit.send({ t: 'mv', r: row, c: col, s: seq });
  }
  async function sendEmote(emoteId) {
    // emoteId 仅限短英文枚举: 'nice' | 'think' | 'wow' | 'gg'
    await KuroSkill.visit.send({ t: 'em', id: emoteId });
  }

  // 4. 用户中途换肤/换配饰时自动刷新头像与手臂贴图
  KuroSkill.pet.on('pet-changed', (nextMeta) => {
    selfMeta = nextMeta;
    renderPlayerCards();
  });
  KuroSkill.visit.on('roomChanged', (nextRoom) => {
    room = nextRoom;
    renderPlayerCards();
  });

  renderPlayerCards();
})();
```

---

## 6. 三层本地开发与联机自测工具链

开发者**不需要两台电脑、不需要自建中继服务器、不需要先发 PR 上线**，即可在本地跑通全部 API v3.1 能力：

### Tier 1 · 浏览器双开与虚拟桌面舞台模拟器（秒开热重载）

```bash
# 启动并自动加载指定技能（默认端口 4177）
npm run dev -- dual-gomoku
npm run dev -- daily-typing-report --port=4177
```

内置能力：
- **双开联机模拟器**：Host + Guest 双窗实时互发，1:1 复刻 4 KB 上限、20 Hz 令牌桶、陌生人防私聊拦截、`friendState` 加好友流转、`sendBubble` 气泡、`avatarDataUrl`/`pawDataUrl` 实景模拟、延迟（`0 / 80 / 250 ms`）与模拟断线；
- **虚拟桌面舞台**：实时可视化 2D/3D 猫咪姿态、访客 Guest 猫双猫姿态（含 520ms / 560ms 看门狗）、`stage-overlay` 透明画布定位与鼠标穿透开关、自定义 `style: 'custom'` 贴图与绳索/逗猫杆物理；
- **真实键盘 4K / 6K 音游输入**：直接敲击 `D/F/J/K`、方向键或 `S/D/F/J/K/L` 驱动 `KuroSkill.rhythm.onLane` 并点亮顶部实时轨道 HUD；
- **实时协议抓包栏**：逐条记录每次 API 调用、数据包字节数与拦截告警。

### Tier 2 · 桌面端真实目录侧载 + 同进程双开回环

1. **命令行直接加载本地目录**：
   ```powershell
   KuroCat.exe --dev-skill D:\path\to\KuroCat-Skills\skills\my-skill
   ```
   或在右键菜单 **「互动 → `+ 添加技能`」** 输入框直接粘贴本地技能文件夹路径，宿主会赋予 `dev:<id>` 标识并显示顶栏 **「热重载」** 按钮。
2. **同进程双开测试（`visit.coop` 专属）**：
   点击开发者顶栏或抽屉里的 **「双开测试」**，KuroCat 会在本机同进程弹出 `Host` + `Guest` 双窗口并通过内存回环直连，并支持一键切换「陌生人模式 / 好友模式」实测合规校验。

### Tier 3 · 好友间 `dev:*` 跨机真实中继联调

两位已在 KuroCat 中**互加好友**的开发者，在各自电脑上加载同一个本地技能目录（相同 `manifest.id`，宿主自动加上 `dev:<id>` 前缀），进入彼此串门房间即可直接通过真实公网中继跨机联调！（中继服务器出于安全仅对互加好友房间放行 `dev:*` 调试插件。）

---

## 7. PR 投稿自检清单

提交到 [GitHub (`qianyiai/KuroCat-Skills`)](https://github.com/qianyiai/KuroCat-Skills/pulls) 或 [腾讯云 CNB (`cnb.cool/kurocat/KuroCat-Skills`)](https://cnb.cool/kurocat/KuroCat-Skills/-/pulls) 前，请逐项确认：

- [ ] **目录与命名**：位于 `skills/<skill-id>/`，`manifest.id` 与目录名完全一致（`^[a-z0-9][a-z0-9-]{2,48}$`），技能码全局唯一（`^KCS-[A-Z0-9-]{3,32}$`），具备 `manifest.json`、`icon.svg`、`index.html`、`style.css`、`skill.js`、`README.md`。
- [ ] **版本与窗口声明**：使用任意 v3 权限或 `interactive` / `stage-overlay` 时，`apiVersion: 3`、`minClientVersion: "5.2.7"`；使用 `stage-overlay` 时已同时声明 `"pet.stage"` 权限。
- [ ] **最小权限原则**：未申请多余权限；`README.md` 与 `manifest.privacyNote` 清楚说明每项权限的用途。
- [ ] **安全与隐私零红线**：无任何混淆/压缩不可读代码，无 `fetch/XHR/WebSocket/eval/localStorage` 与外链资源，`icon.svg` 无 `<script>` 或 `on*` 属性；陌生人房间无自由文本传输；监听 `stageReleased` / `privacyChanged` 时及时停止动画并释放资源。
- [ ] **编码与体积**：全部文本文件为 **UTF-8（无 BOM）**；最终打包体 `<= 2 MB`，本地存储 `<= 512 KB`。
- [ ] **自动化校验通过**：
  ```bash
  node scripts/build-skills.mjs --check
  npm run build
  ```
  两项命令均以退出码 `0` 零报错通过，并在 PR 描述中附上玩法简介、截图或录屏以及权限说明。
