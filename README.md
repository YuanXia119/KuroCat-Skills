# KuroCat Skills（官方开源技能库）

> **官方网站**：[https://kurocat.org/skills/](https://kurocat.org/skills/)（谨防仿冒站 `kurocat.net`）
> **客户端主仓库**：[https://github.com/qianyiai/KuroCat](https://github.com/qianyiai/KuroCat) · 国内镜像 [https://cnb.cool/kurocat/KuroCat](https://cnb.cool/kurocat/KuroCat)
> **国内独立技能库（腾讯云 CNB）**：[https://cnb.cool/kurocat/KuroCat-Skills](https://cnb.cool/kurocat/KuroCat-Skills)

这里是 **KuroCat 桌面小黑猫** 的官方开放技能仓库。所有上架技能均 **100% 源码公开、可审计、默认纯离线沙箱运行**。

## 安全与隐私承诺

1. **强沙箱隔离**：技能运行在独立 `<iframe sandbox="allow-scripts">`（无 `allow-same-origin`）中，无法访问主程序上下文、Tauri IPC 或用户磁盘。
2. **默认零外网**：宿主强制注入 `connect-src 'none'` CSP，且 CI 自动扫描拦截 `fetch`、`XMLHttpRequest`、`WebSocket`、`eval`、`new Function` 等危险调用。
3. **零按键内容记录**：统计类技能只能读取 Rust 内核脱敏后的每小时数字聚合，**绝不接触任何按键字符、密码框或窗口标题**。
4. **SHA-256 强校验 + 多源加速**：客户端安装技能码（如 `KCS-DAILY-STATS`）时自动按 `kurocat.org → 腾讯云 CNB 国内镜像 → GitHub Raw` 容灾拉取，并校验 `registry.json` 中的 SHA-256 哈希。

## 已收录技能（共 55 款）

| 技能 | 技能码 | 版本 / API | 说明 | 作者 | 源码 |
| --- | --- | --- | --- | --- | --- |
| ⚫ 双猫五子棋 (`dual-gomoku`) | `KCS-DUAL-GOMOKU` | v1.0.6 · API v3 | 社区 YuanXia 共创：保留 540×540 经典双栏 + 支持缩至 220×248 纯棋盘模式（一键返回）、真实 2D/3D 猫爪落子、快捷隐藏、全键位自定义与窗口/偏好持久化 | YuanXia | [skills/dual-gomoku](skills/dual-gomoku) |
| 🎨 双猫你画我猜 (`dual-sketch`) | `KCS-DUAL-SKETCH` | v2.0.2 · API v3 | 社区 @lvboy1 & 阿洋共创：3 回合双猫画册，词库 180 词 12 选 1 + 好友自由画双模式一键切换，真猫爪握笔同步、支持盲盒直匹与单人 24 幅简笔画 | lvboy & 阿洋 | [skills/dual-sketch](skills/dual-sketch) |
| 📊 今日打字战绩 (`daily-typing-report`) | `KCS-DAILY-STATS` | v1.0.6 · API v1 | 24 小时效率曲线 + 你的专属猫咪战绩图，支持个人榜与下班打卡 | 谦一 | [skills/daily-typing-report](skills/daily-typing-report) |
| ☕ 猫猫咖啡厅 (`cat-cafe`) | `KCS-CAT-CAFE` | v1.0.1 · API v1 | 无缝切入 3D 透明木质吧台挂机手冲，5 款招牌拉花可放大亲手画，右侧 3 杯点哪杯喝哪杯 | 谦一 | [skills/cat-cafe](skills/cat-cafe) |
| 💰 今日工资 (`salary-report`) | `KCS-SALARY` | v2.6.1 · API v2 | 金额按秒滚动，顺手看看今天赚到了什么 | mizyukuatu | [skills/salary-report](skills/salary-report) |
| 💧 猫猫催水 (`water-reminder`) | `KCS-WATER-REMIND` | v1.2.0 · API v2 | 猫咪守着你今天的水杯：记进度、算杯数，喝不够就隔一会儿来催一口 | 玉帅 | [skills/water-reminder](skills/water-reminder) |
| ⏰ 下班倒计时 (`work-countdown`) | `KCS-WORK-COUNTDOWN` | v1.2.1 · API v1 | 距离下班还有多久，一眼看清，支持多皮肤、节奏指标、滚轮选时与久坐喝水提醒 | 老吴 (Hxc0815) | [skills/work-countdown](skills/work-countdown) |
| 🏅 敲键成就徽章墙 (`key-badges`) | `KCS-KEY-BADGES` | v2.2.0 · API v2 | 铁铜银金传说，三十二枚徽章等你挂满整面墙 | 半夏 | [skills/key-badges](skills/key-badges) |
| 🍅 猫咪番茄钟 (`tomato-clock`) | `KCS-TOMATO-CLOCK` | v1.2.0 · API v2 | 专注 25 分钟，关窗照常贴猫倒数；一轮结束猫猫欢呼冒泡，自动衔接 5 分钟休息 | 半夏 | [skills/tomato-clock](skills/tomato-clock) |
| 🐟 摸鱼倒计时 (`slack-countdown`) | `KCS-SLACK-COUNTDOWN` | v1.2.0 · API v1 | 距离下班还有多久？顺手算出今天已挣多少钱，精确到分 | 半夏 | [skills/slack-countdown](skills/slack-countdown) |
| 🥤 喝水久坐提醒 (`hydration-reminder`) | `KCS-HYDRATE` | v1.1.0 · API v1 | 20 种饮品 + 喝水量记录 + 喝水久坐提醒，支持深色主题，猫猫陪你打卡 | Yus. | [skills/hydration-reminder](skills/hydration-reminder) |
| 🎯 星轨弹珠台 2.0 (`starlight-pinball`) | `KCS-STARLIGHT-PINBALL` | v1.1.0 · API v1 | 键鼠活跃实时充能起珠 · 4大星盘 × 8件肉鸽遗物 × 实拍桌宠星环进化与战绩卡导出 | NanamiAshimato (nix18) | [skills/starlight-pinball](skills/starlight-pinball) |
| 🧳 猫猫旅行记 (`travel-cat`) | `KCS-TRAVEL-CAT` | v2.0.0 · API v2 | 放它出去走一趟，34 城地图墙、明信片合辑、年度回顾、途中来信与存档导入导出，出门前目的地与天气保密 | 半夏 | [skills/travel-cat](skills/travel-cat) |
| 🫀 猫猫数值面板 (`cat-vitals`) | `KCS-CAT-VITALS` | v1.1.0 · API v2 | 饱食、心情、精力三条命，打字会饿，歇一会就回血 | 半夏 | [skills/cat-vitals](skills/cat-vitals) |
| 🎸 猫咪乐队 (`cat-band`) | `KCS-CAT-BAND` | v1.0.0 · API v2 | 点鼓垫、扫吉他和弦，16 步鼓机自动伴奏，猫在旁边跟着节奏欢呼 | 无限进化 | [skills/cat-band](skills/cat-band) |
| 🔔 猫咪编钟 · 听岚 (`cat-bianzhong`) | `KCS-CAT-BIANZHONG` | v2.2.0 · API v2 | 跟着小乐官听岚敲响十二口钟，打字成曲或双手联弹。 | 窗边栗子 | [skills/cat-bianzhong](skills/cat-bianzhong) |
| 📋 猫猫备忘清单 (`cat-memo`) | `KCS-CAT-MEMO` | v1.0.0 · API v2 | 浅色备忘卡 + 你在养的猫：到点头顶冒泡、猫旁 Dock 倒数，关窗照常提醒 | 珊迪 | [skills/cat-memo](skills/cat-memo) |
| 🪪 喵格鉴定 (`cat-profile-card`) | `KCS-CAT-PROFILE` | v1.1.0 · API v2 | 4 题测出你家猫的专属喵格 · 16 款图鉴 · 陪伴档案卡导出 | 温小水 | [skills/cat-profile-card](skills/cat-profile-card) |
| ⚡ 实时手速仪表盘 (`live-typing-speed`) | `KCS-LIVE-SPEED` | v1.0.0 · API v2 | 猫旁实时手速表盘：指针随你的敲键飞转，破纪录时猫头顶冒泡祝贺 | 温小水 | [skills/live-typing-speed](skills/live-typing-speed) |
| 🐾 猫猫签筒 (`lucky-paw`) | `KCS-LUCKY-PAW` | v1.1.0 · API v2 | 摇一摇猫爪，抽今天这一签，把每天的运气收进小相册 | 半夏 | [skills/lucky-paw](skills/lucky-paw) |
| 💵 猫猫工资条 (`pay-ticker`) | `KCS-PAY-TICKER` | v1.0.0 · API v2 | 上班到下班，金额逐位滚动；2 位小数实时跳动，猫旁铭牌常驻同步 | 栗子 | [skills/pay-ticker](skills/pay-ticker) |
| 🚽 猫猫蹲坑搭子 (`potty-buddy`) | `KCS-POTTY-BUDDY` | v1.1.0 · API v2 | 猫陪你蹲，每趟打印一张小票：时长、产量、带薪和腿麻指数全记着 | 玉帅 | [skills/potty-buddy](skills/potty-buddy) |
| 🏝️ 浮空筑梦岛 (`skyweave-isles`) | `KCS-SKYWEAVE-ISLES` | v1.0.0 · API v2 | 键鼠×专注×小憩三元共筑 2.5D 六角浮空岛 · 6 大奇观合成 × 里程碑铭牌与编年史导出 | NanamiAshimato (nix18) | [skills/skyweave-isles](skills/skyweave-isles) |
| 🚬 抽烟记录 (`smoke-log`) | `KCS-SMOKE-LOG` | v1.0.0 · API v2 | 一张浅色小卡：猫守着烟灰缸，记下今天第几根、抽的什么烟 | 情歌 | [skills/smoke-log](skills/smoke-log) |
| 🏰 猫猫守家 (`word-tower`) | `KCS-WORD-TOWER` | v1.0.0 · API v2 | 猫坐在正中，四面爬来的虫子身上写着单词，打字就是拍它们 | 半夏 | [skills/word-tower](skills/word-tower) |
| 📅 每日工作便签 (`daily-work-note`) | `KCS-DAILY-NOTE` | v1.1.0 · API v2 | 按日期记下今天要做的项目，小猫陪你勾完成，下班前替你念一遍 | 老吴 (Hxc0815) | [skills/daily-work-note](skills/daily-work-note) |
| 🧮 猫猫计算器 (`kuro-calc`) | `KCS-KURO-CALC` | v1.0.0 · API v2 | 亮绿深色 / 米白黄两套配色，四则运算 + 科学小键，键盘盲打也能算 | 老吴 (Hxc0815) | [skills/kuro-calc](skills/kuro-calc) |
| 🗓️ 大小周计算器 (`biweekly-calendar`) | `KCS-BI-WEEK-CALC` | v1.0.0 · API v1 | 设定一周，轻松查出任意日期是大周还是小周 | 颖少 | [skills/biweekly-calendar](skills/biweekly-calendar) |
| 🐠 猫咪养鱼 (`cat-aquarium`) | `KCS-CAT-AQUARIUM` | v1.0.0 · API v1 | 15 种 1–5 星小鱼、2D/3D 鱼缸，控量投喂、换水、卖鱼与猫咪陪伴 | CJP | [skills/cat-aquarium](skills/cat-aquarium) |
| 🎱 猫咪台球厅 (`cat-billiards`) | `KCS-CAT-BILLIARDS` | v1.0.0 · API v1 | 九球一桌，猫在旁边看你怎么打 | 野渡 | [skills/cat-billiards](skills/cat-billiards) |
| 🃏 猫猫抽卡 (`cat-card-gacha`) | `KCS-CAT-GACHA` | v1.2.0 · API v1 | 桌面小挂件：打字赚猫爪币，抽卡收集 24 张猫咪卡牌，让加成反哺产出 | Big Cat Meow | [skills/cat-card-gacha](skills/cat-card-gacha) |
| 🐤 猫咪抓鸭子 (`cat-catch-duck`) | `KCS-CATCH-DUCK` | v1.0.0 · API v1 | 30 秒点中池塘里的鸭子，用你此刻正在养的猫生成分享图 | 缥缈 | [skills/cat-catch-duck](skills/cat-catch-duck) |
| 🎄 猫咪圣诞树 (`cat-christmas-tree`) | `KCS-CAT-XMAS-TREE` | v1.2.0 · API v1 | 3D 雪压圣诞树挂件，点树开关 46 颗彩灯，关灯还能攒礼物 | 小白 | [skills/cat-christmas-tree](skills/cat-christmas-tree) |
| 🍲 猫猫小厨神 (`cat-cook-pot`) | `KCS-CAT-COOK` | v1.1.0 · API v1 | 钓鱼抓鸡腿龙虾，2-3 样下锅选对火候，喂猫成功它会开心，糊锅了它会生气 | 鸽鸽 | [skills/cat-cook-pot](skills/cat-cook-pot) |
| 🔮 猫咪占卜 (`cat-divination`) | `KCS-CAT-DIVINATION` | v1.0.0 · API v1 | 掷一对筊杯，或从签筒抽一支签 | Codex | [skills/cat-divination](skills/cat-divination) |
| 🌾 猫咪种田 (`cat-farm`) | `KCS-CAT-FARM` | v1.0.2 · API v1 | 6 块田、18 种作物，按键即生长；小猫在田埂巡逻，成熟一键卖出换金币 | IOoOI | [skills/cat-farm](skills/cat-farm) |
| ⚫ 猫咪五子棋 (`cat-gomoku`) | `KCS-CAT-GOMOKU` | v1.0.0 · API v1 | 你养的这只猫，执白跟你下五子棋 | 野渡 | [skills/cat-gomoku](skills/cat-gomoku) |
| 🏋️ 猫猫健身房 (`cat-gym`) | `KCS-CAT-GYM` | v1.0.0 · API v1 | 六项猫系运动随便点，猫咪练完自己加练，练完出一张汗津津的战报图 | MM | [skills/cat-gym](skills/cat-gym) |
| 🏎️ 猫眯赛车 (`cat-racing`) | `KCS-CAT-RACING` | v2.2.0 · API v2 | 四赛道大奖赛、甩尾双喷/氮气漂移、三车道道具赛与回放抓拍，支持 2D/3D 桌宠实时联动 | Thehsy | [skills/cat-racing](skills/cat-racing) |
| ✊ 猫猫猜拳 (`cat-rock-paper-scissors`) | `KCS-CAT-RPS` | v1.0.0 · API v1 | 自定几局几胜，和猫猫猜一场拳 | Codex | [skills/cat-rock-paper-scissors](skills/cat-rock-paper-scissors) |
| 📝 猫咪便签 (`cat-sticky-notes`) | `KCS-CAT-NOTES` | v1.0.0 · API v1 | 三色便签纸记下琐事，到点你家猫应激式催叫，头顶冒泡提醒你 | 此间无六耳 | [skills/cat-sticky-notes](skills/cat-sticky-notes) |
| 🌙 收工仪式 (`clock-out-ritual`) | `KCS-CLOCK-OUT` | v1.0.1 · API v1 | 三步像素打烊：盖章、写明日三件事、猫猫盖被子熄灯，支持每秒原生铭牌倒计时与跨天沿用 | 伟大的Vinkt | [skills/clock-out-ritual](skills/clock-out-ritual) |
| 🧘 赛博木鱼·键鼠版 (`cyber-wooden-fish`) | `KCS-CYBER-WOODEN-FISH` | v1.0.0 · API v1 | 键鼠都记功德；下班倒计时、午休工资、功德日记与炼气到道祖的累计修为，一页看完。 | 小蛤蟆 | [skills/cyber-wooden-fish](skills/cyber-wooden-fish) |
| 🦆 抓鸭子抓几只 (`duck-ask-catch`) | `KCS-DUCK-ASK` | v1.0.0 · API v1 | 鸭子围着你家猫转一圈，问“抓几只”，猫随口答 1–5，你只有 2 秒抓全 | 缥缈 | [skills/duck-ask-catch](skills/duck-ask-catch) |
| 🌀 指尖陀螺 (`fidget-spinner`) | `KCS-FIDGET-SPINNER` | v1.1.0 · API v1 | 拖动物理转速与三档摩擦、78 枚成就徽章、每日挑战、过热熔毁与三种战绩分享图 | 桃子 | [skills/fidget-spinner](skills/fidget-spinner) |
| 🐟 猫鱼池塘 (`fish-pond`) | `KCS-FISH-POND` | v1.0.0 · API v1 | 画一尾小鱼在水面游，猫咪蹲守扑鱼，抓到赚金币、金币再兑换画鱼次数 | 桃桃 | [skills/fish-pond](skills/fish-pond) |
| ⚔️ 猫猫同频远征 (`idle-cat-quest`) | `KCS-IDLE-CAT-QUEST` | v1.0.0 · API v1 | 晴空草地，你打字，猫出爪：手速变成攻速，点击占比变成暴击率 | Loran | [skills/idle-cat-quest](skills/idle-cat-quest) |
| ⏳ 进度猫 (`kitty-memo`) | `KCS-KITTY-MEMO` | v1.0.0 · API v1 | 遥遥有期——把未来要做的事排成一条进度条，最近的排最上面，点开就看细节 | 狼人 | [skills/kitty-memo](skills/kitty-memo) |
| 🎋 上上签 (`luck-draw-poetry`) | `KCS-LUCK-DRAW` | v1.0.0 · API v1 | 每日三支古风上上签，随机抽签并导出签卡 PNG | 你好 | [skills/luck-draw-poetry](skills/luck-draw-poetry) |
| 🌷 咪咪菜园 (`mimi-garden`) | `KCS-MIMI-GARDEN` | v1.0.0 · API v1 | 猫咪掏出花盆帮你种菜，一轮 1~3 分钟，12 种蔬菜 + 超大/发光稀有版 | 长弓玄 | [skills/mimi-garden](skills/mimi-garden) |
| 👾 像素消方块 (`pixel-ball-breaker`) | `KCS-PIXEL-BREAKER` | v1.4.0 · API v1 | 8-bit 像素弹球消块 · 无关卡循环下降 + 经验升级三选一词条 + 6 种特殊方块 + 6 种球属性 + 6 种分数解锁发射器，炮台旁一只像素小黑猫替你按爪子 | bbbbbbo | [skills/pixel-ball-breaker](skills/pixel-ball-breaker) |
| ⏱️ 工资到账计时器 (`salary-ticker`) | `KCS-SALARY-TICKER` | v1.0.0 · API v1 | 每一秒都在到账，你的猫陪你数钱 | 牛马 | [skills/salary-ticker](skills/salary-ticker) |
| 🧻 摸鱼bot · 带薪马桶 (`toilet-slack-bot`) | `KCS-TOILET-SLACK` | v1.2.0 · API v1 | 白瓷马桶上蹲着你的猫，低头刷手机 + 随机摸鱼状态牌 + 挂墙卷纸 + 本地合成冲水音效 | 不喝百事 | [skills/toilet-slack-bot](skills/toilet-slack-bot) |
| 🐭 码字抓鼠 (`typing-mouse-hunt`) | `KCS-TYPING-MOUSE` | v1.0.0 · API v1 | 你敲的每个字都变成爪力，看小猫在院子里抓住小老鼠 | 佳佳 | [skills/typing-mouse-hunt](skills/typing-mouse-hunt) |
| 🪵 小猫敲木鱼 (`wooden-fish`) | `KCS-WOODEN-FISH` | v1.1.0 · API v2 | 短柄木槌 45° 挥击 + 真实桌猫挥爪音效 · 打字攒功德 | lex | [skills/wooden-fish](skills/wooden-fish) |

## 如何使用

1. 将 KuroCat 更新至 **`v5.2.3+`**；
2. 打开 [kurocat.org/skills](https://kurocat.org/skills/) 复制任意技能码（例如 `KCS-DAILY-STATS`）；
3. 右键桌面小猫 → 切换到 **「互动」** 标签 → 点击 **`+ 添加技能`** → 粘贴技能码一键安装；
4. 打开技能开关即可持续运行，随时点击查看或生成高清战绩图。

## 技能投稿指南（GitHub / 腾讯云 CNB 均可）

支持通过以下任意一种渠道投稿，审核合入后会双向同步至官网 `kurocat.org/skills/`、腾讯云 CNB 镜像与 GitHub：

- **GitHub 投稿（国际主仓）**：Fork 本仓库，在 `skills/<skill-id>/` 下新增文件并发起 [Pull Request](https://github.com/qianyiai/KuroCat-Skills/pulls)；若只有创意或源码压缩包，也可以直接提 [Issue](https://github.com/qianyiai/KuroCat-Skills/issues)。
- **腾讯云 CNB 投稿（国内直连免梯子）**：Fork 独立技能库 [`cnb.cool/kurocat/KuroCat-Skills`](https://cnb.cool/kurocat/KuroCat-Skills) 并提交 [Pull Request](https://cnb.cool/kurocat/KuroCat-Skills/-/pulls)，或在 [CNB Issues](https://cnb.cool/kurocat/KuroCat-Skills/-/issues) 附上技能源码与说明。

### 投稿须遵循的规则与红线

1. **开源与安全红线（一票否决）**：
   - 采用 MIT 等开源协议，禁止提交混淆、加密或压缩后的不可读代码，须包含清晰的 `README.md` 隐私说明；
   - 严格纯离线零外网沙箱（`connect-src 'none'`），禁止 `fetch`、`XMLHttpRequest`、`WebSocket`、`EventSource`、`sendBeacon`、外链 `<script|link|iframe>`、`eval`、`new Function`、`__TAURI__`、`document.cookie`、`localStorage` / `sessionStorage`；
   - `icon.svg` 禁止包含 `<script>` 或 `on*` 事件属性；严禁记录按键内容、夹带广告或诱导打赏/付费。
2. **目录结构、命名与体积限制**：
   - 目录 `skills/<skill-id>/` 必须与 `manifest.id` 一致（`^[a-z0-9][a-z0-9-]{2,48}$`），包含 `manifest.json`、`icon.svg`、`index.html`、`style.css`、`skill.js`、`README.md`（并支持在 `index.html` 内联同目录额外 `./*.js` 与 `./*.css` 模块）；
   - 技能码 `code` 全局唯一，须符合 `^KCS-[A-Z0-9-]{3,32}$`（如 `KCS-DAILY-STATS`）；
   - `schemaVersion: 1`，`apiVersion: 1`、`2` 或 `3`（使用桌面互动玩具 / 透明实景舞台 / 4K-6K 音游 / 双猫联机权限须设为 `apiVersion: 3` 且 `minClientVersion: "5.2.7"`，完整手册见 **[docs/API-V3.md](docs/API-V3.md)**），标准 SemVer `version` 与 `minClientVersion`；
   - `index.html` 须显式引用 `./style.css` 与 `./skill.js`；单个打包产物上限 **2 MB**，单技能隔离存储上限 **512 KB**，支持 `media-src data: blob:` 离线 WebAudio/Canvas/WebGL；支持全部 **3 种窗口形态（`manifest.window.mode`）**：
     - `"panel"`（默认标准窗口，`240..960 × 110..960`）；
     - `"interactive"`（API v3 悬浮迷你胶囊，固定 `340×46` 带不可伪造 `Esc` 退出，iframe 隐藏 `1×1`）；
     - `"stage-overlay"`（API v3 + 需 `pet.stage`，`220..1280 × 160..900` 透明无边框置顶画布，支持动态贴合桌宠位置与按需鼠标透传，右上角带不可伪造 `Esc` 退出胶囊）。
3. **最小权限白名单（共 16 项）与桌面联动桥接 API（`KuroSkill v3.1`）**：
   - **v3 开放生态权限（6 项，需要 KuroCat `v5.2.7+`，详见 [API v3.1 完整开发指南](docs/API-V3.md)）**：
     - `pet.stage`（v3）：独占桌面舞台、查询鼠标/窗口/屏幕坐标并平滑移动桌宠窗口；在 `stage-overlay` 模式下支持 `setOverlayBounds` 与 `setClickThrough` 动态透传（`Esc`/输密码自动强退归位）；
     - `pet.pose`（v3）：驱动 **3D 34 通道骨骼** 与 **2D 猫咪身体位移/滚转/缩放/挤压/拉伸/开心眯眼/双爪伸出**，支持眼神注视、朝向、10 种预设动作及连续程序化姿态（520ms 看门狗自动淡出复位）；
     - `pet.overlay`（v3）：宿主 60fps 透明安全层光标道具（内置 `laser`/`feather`/`butterfly`/`yarn`/`fish` + `style: 'custom'` 自定义贴图 `<= 64KB`、支持绳索 `physics: 'rope'` 与逗猫杆 `rod`，**绝不隐藏系统光标**）与 8 种漫画特效；
     - `pet.events`（v3）：订阅脱敏敲键脉冲（仅左右手分区，零字符）、摸猫/喂零食事件与密码隐私状态变化；
     - `pet.rhythm`（v3）：脱敏 4K（`dfjk` / `arrows`）与 6K（`sdfjkl`）音游轨道输入（`{ lane: 0..5, down, ts }`），零原始键码/字符、失焦照常响应、密码框聚焦自动静音；
     - `visit.coop`（v3）：复用宿主串门长连接实现双人实时联机游戏（单包 `<= 4KB`、`<= 20/s`，陌生人房间防夹带私聊，对方未装支持一键 SHA-256 安装入局），内置 `getPresets`/`sendBubble` 社交气泡、`requestFriend`/`acceptFriend`/`declineFriend` 加好友流转；配合 `pet.pose` 可直接用 `setPeerPose`/`playPeerMotion` 驱动本机桌面来访 Guest 猫咪（560ms 看门狗）。
   - **基础与 v2 权限（10 项）**：
     - `activity.daily_stats`：每日键鼠统计 + 实时脱敏手速/专注时长 `KuroSkill.activity.getLiveState()`（`keysLast10s / keysLast60s / cpm / activeSessionSecs / idleSecs`，绝不暴露按键内容）；
     - `pet.meta` / `pet.snapshot` / `pet.memory`：读取桌宠信息（2D & 3D 均提供真实 `avatarDataUrl` 头像与 `pawDataUrl` 猫爪手臂贴图）、实拍猫咪与只读陪伴里程碑 `KuroSkill.pet.getMemory()`；
     - `pet.react`（v2）：逗猫互动 `KuroSkill.pet.react(action, { durationMs? })`（`happy / cheer / wave / curious / doze / yawn / stretch / groom / knead / slow_blink / chin_scratch / tail_pat / purr / wake`）与内置提示音 `KuroSkill.pet.playSfx('chime'|'notice'|'alert'|'sneeze'|'meow'|'purr'|'land'|'click')`（带限流并遵守静音）；
     - `pet.reminder`：宿主托管后台提醒 `KuroSkill.reminder.set / list / remove / clear`（支持 `interval` 间隔、`daily` 每日定时、`focus_streak` 连续专注久坐、`idle` 发呆提醒与免打扰时段，**关闭窗口照常运行**，每技能最多 8 条）；
     - `system.status`（v2）：脱敏系统状态 `KuroSkill.system.getStatus()`（是否打游戏/数位板/手柄、发呆秒数、笔记本电量/充电状态、本地时分与星期）；
     - `storage.local`：512 KB 隔离存储 `KuroSkill.storage.get / set / remove / listKeys`；
     - `image.export`：导出/复制 PNG 图片；
     - `file.local`（v2）：用户亲手选择文件的导入/导出 `KuroSkill.file.pickText / saveText`（系统原生文件框，仅限 `txt/md/json/csv/tsv/yaml/yml/lrc`，上限 2 MB，不暴露磁盘完整路径）。
   - **免额外权限的桌面 HUD 联动 API**：
     - **猫头顶气泡**：`KuroSkill.bubble.show({ title, sub?, icon?, actionLabel?, accent?, ttlMs? })` / `KuroSkill.bubble.dismiss()`；
     - **贴猫 Skill Dock 实时挂件**：`KuroSkill.dock.set({ value, unit?, badge?, tooltip?, accent?, progress?, countdownTo?, quickAction? })` / `KuroSkill.dock.clear()`（支持底部发光进度条 `progress: 0..1` 与一键快捷操作按钮 `quickAction`——绑定 `counter` 托管计数器后**关掉大窗口也能直接在猫旁点一下 +1 并逗猫庆祝**，窗口开启时同步派发 `KuroSkill.on('dock-action', ...)`）。
4. **提交前本地调试与自检**：
   ```bash
   # 浏览器本地双开联机 / 虚拟桌面舞台 / 4K-6K 音游调试
   npm run dev -- <skill-id>
   # 安全扫描与打包校验
   node scripts/build-skills.mjs --check
   npm run build
   ```
   确认零报错后，在 PR / Issue 中附上功能简介、截图及权限说明即可（完整联调教程与实战范例见 [docs/API-V3.md](docs/API-V3.md)）。

## 🤝 社区贡献者 (Contributors)

感谢以下社区开发者为 KuroCat 开放技能生态贡献开源技能与创意！

- **[@mizyukuatu](https://github.com/mizyukuatu)** — **💰 今日工资 (`KCS-SALARY`)**（[#1](https://github.com/qianyiai/KuroCat-Skills/issues/1) · [#11](https://github.com/qianyiai/KuroCat-Skills/pull/11) · [#30](https://github.com/qianyiai/KuroCat-Skills/pull/30) · [mizyukuatu/kurocat-salary](https://github.com/mizyukuatu/kurocat-salary)）
- **[@yushuaige](https://github.com/yushuaige)（玉帅）** — **💧 猫猫催水 (`KCS-WATER-REMIND`)**、**🚽 猫猫蹲坑搭子 (`KCS-POTTY-BUDDY`)**（[#2](https://github.com/qianyiai/KuroCat-Skills/pull/2) · [#10](https://github.com/qianyiai/KuroCat-Skills/pull/10) · [#13](https://github.com/qianyiai/KuroCat-Skills/pull/13) · [#14](https://github.com/qianyiai/KuroCat-Skills/pull/14)）
- **[@Hxc0815](https://github.com/Hxc0815)（老吴）** — **⏰ 下班倒计时 (`KCS-WORK-COUNTDOWN`)**、**📅 每日工作便签 (`KCS-DAILY-NOTE`)**、**🧮 猫猫计算器 (`KCS-KURO-CALC`)**（[#3](https://github.com/qianyiai/KuroCat-Skills/pull/3) · [#29](https://github.com/qianyiai/KuroCat-Skills/pull/29) · [#31](https://github.com/qianyiai/KuroCat-Skills/pull/31) · [#32](https://github.com/qianyiai/KuroCat-Skills/pull/32)）
- **[半夏](https://cnb.cool/banxia.abc)（白先生）** — **🏅 敲键成就徽章墙 (`KCS-KEY-BADGES`)**、**🍅 猫咪番茄钟 (`KCS-TOMATO-CLOCK`)**、**🐟 摸鱼倒计时 (`KCS-SLACK-COUNTDOWN`)**、**🧳 猫猫旅行记 (`KCS-TRAVEL-CAT`)**、**🫀 猫猫数值面板 (`KCS-CAT-VITALS`)**、**🏰 猫猫守家·单词炮塔 (`KCS-WORD-TOWER`)**、**🐾 撸猫抽签 (`KCS-LUCKY-PAW`)**（[CNB PR #1](https://cnb.cool/kurocat/KuroCat-Skills/-/pulls/1) · [CNB PR #38](https://cnb.cool/kurocat/KuroCat-Skills/-/pulls/38)）
- **YuS.** — **🥤 喝水久坐提醒 (`KCS-HYDRATE`)**（[CNB Issue #7](https://cnb.cool/kurocat/KuroCat-Skills/-/issues/7)）
- **[@nix18](https://github.com/nix18)（NanamiAshimato / 康宇佳）** — **🎯 星轨弹珠台 2.0 (`KCS-STARLIGHT-PINBALL`)**、**🏝️ 浮空筑梦岛 (`KCS-SKYWEAVE-ISLES`)**（[#6](https://github.com/qianyiai/KuroCat-Skills/pull/6) · [#9](https://github.com/qianyiai/KuroCat-Skills/pull/9) · [#17](https://github.com/qianyiai/KuroCat-Skills/pull/17)）
- **[@creamJelly](https://github.com/creamJelly)** — **🔮 猫咪占卜 (`KCS-CAT-DIVINATION`)**、**✊ 猫猫猜拳 (`KCS-CAT-RPS`)**（[#4](https://github.com/qianyiai/KuroCat-Skills/pull/4) · [#5](https://github.com/qianyiai/KuroCat-Skills/pull/5)）
- **[@IIIDreamer](https://github.com/IIIDreamer)（Big Cat Meow）** — **🃏 猫猫抽卡 (`KCS-CAT-GACHA`)**（[#7](https://github.com/qianyiai/KuroCat-Skills/pull/7)）
- **[@6htymnkz78-del](https://github.com/6htymnkz78-del)（lex）** — **🪵 小猫敲木鱼 (`KCS-WOODEN-FISH`)**（[#8](https://github.com/qianyiai/KuroCat-Skills/pull/8) · [#21](https://github.com/qianyiai/KuroCat-Skills/pull/21)）
- **[@THEHSY1](https://github.com/THEHSY1)（Thehsy）** — **🏎️ 猫眯赛车 (`KCS-CAT-RACING`)**（[#12](https://github.com/qianyiai/KuroCat-Skills/pull/12) · [#20](https://github.com/qianyiai/KuroCat-Skills/pull/20)）
- **[@zhuaibai](https://github.com/zhuaibai)（小白）** — **🎄 猫咪圣诞树 (`KCS-CAT-XMAS-TREE`)**（[#15](https://github.com/qianyiai/KuroCat-Skills/pull/15) · [#25](https://github.com/qianyiai/KuroCat-Skills/pull/25)）
- **[@weisss](https://github.com/weisss)（栗子）** — **💵 猫猫工资条 (`KCS-PAY-TICKER`)**（[#16](https://github.com/qianyiai/KuroCat-Skills/pull/16)）
- **[@mawenshui](https://github.com/mawenshui)（温小水）** — **⚡ 实时手速仪表盘 (`KCS-LIVE-SPEED`)**、**🪪 喵格鉴定 (`KCS-CAT-PROFILE`)**（[#18](https://github.com/qianyiai/KuroCat-Skills/pull/18) · [#19](https://github.com/qianyiai/KuroCat-Skills/pull/19)）
- **缥缈** — **🐤 猫咪抓鸭子 (`KCS-CATCH-DUCK`)**、**🦆 抓鸭子抓几只 (`KCS-DUCK-ASK`)**（[CNB PR #8](https://cnb.cool/kurocat/KuroCat-Skills/-/pulls/8) · [CNB PR #10](https://cnb.cool/kurocat/KuroCat-Skills/-/pulls/10)）
- **MM** — **🏋️ 猫猫健身房 (`KCS-CAT-GYM`)**（[CNB PR #23](https://cnb.cool/kurocat/KuroCat-Skills/-/pulls/23)）
- **佳佳** — **🐭 码字抓鼠 (`KCS-TYPING-MOUSE`)**（[CNB PR #24](https://cnb.cool/kurocat/KuroCat-Skills/-/pulls/24)）
- **伟大的Vinkt** — **🌙 收工仪式 (`KCS-CLOCK-OUT`)**（[CNB PR #29](https://cnb.cool/kurocat/KuroCat-Skills/-/pulls/29)）
- **桃子** — **🌀 指尖陀螺 (`KCS-FIDGET-SPINNER`)**（[CNB PR #33](https://cnb.cool/kurocat/KuroCat-Skills/-/pulls/33)）
- **CJP（Mi ManChi）** — **🐠 猫咪养鱼 (`KCS-CAT-AQUARIUM`)**（[CNB PR #34](https://cnb.cool/kurocat/KuroCat-Skills/-/pulls/34)）
- **珊迪** — **📋 猫猫备忘清单 (`KCS-CAT-MEMO`)**（[CNB PR #39](https://cnb.cool/kurocat/KuroCat-Skills/-/pulls/39)）
- **不喝百事** — **🧻 摸鱼bot · 带薪马桶 (`KCS-TOILET-SLACK`)**（[CNB PR #41](https://cnb.cool/kurocat/KuroCat-Skills/-/pulls/41)）
- **鸽鸽（淡淡思念）** — **🍲 猫猫小厨神 (`KCS-CAT-COOK`)**（[CNB Issue #2](https://cnb.cool/kurocat/KuroCat-Skills/-/issues/2)）
- **长弓玄（zhy）** — **🌷 咪咪菜园 (`KCS-MIMI-GARDEN`)**（[CNB Issue #4](https://cnb.cool/kurocat/KuroCat-Skills/-/issues/4)）
- **IOoOI（杨鑫滨）** — **🌾 猫咪种田 (`KCS-CAT-FARM`)**（[CNB Issue #5](https://cnb.cool/kurocat/KuroCat-Skills/-/issues/5)）
- **你好** — **🎋 上上签 (`KCS-LUCK-DRAW`)**（[CNB Issue #11](https://cnb.cool/kurocat/KuroCat-Skills/-/issues/11)）
- **Loran** — **⚔️ 猫猫同频远征 (`KCS-IDLE-CAT-QUEST`)**（[CNB Issue #15](https://cnb.cool/kurocat/KuroCat-Skills/-/issues/15)）
- **桃桃（黑白之花）** — **🐟 猫鱼池塘 (`KCS-FISH-POND`)**（[CNB Issue #16](https://cnb.cool/kurocat/KuroCat-Skills/-/issues/16)）
- **野渡** — **🎱 猫咪台球厅 (`KCS-CAT-BILLIARDS`)**、**⚫ 猫咪五子棋 (`KCS-CAT-GOMOKU`)**（[CNB Issue #25](https://cnb.cool/kurocat/KuroCat-Skills/-/issues/25) · [CNB Issue #26](https://cnb.cool/kurocat/KuroCat-Skills/-/issues/26)）
- **此间无六耳** — **📝 猫咪便签 (`KCS-CAT-NOTES`)**（[CNB Issue #28](https://cnb.cool/kurocat/KuroCat-Skills/-/issues/28)）
- **bbbbbbo** — **👾 像素消方块 (`KCS-PIXEL-BREAKER`)**（[CNB Issue #30](https://cnb.cool/kurocat/KuroCat-Skills/-/issues/30)）
- **情歌** — **🚬 抽烟记录 (`KCS-SMOKE-LOG`)**（[CNB Issue #36](https://cnb.cool/kurocat/KuroCat-Skills/-/issues/36)）
- **窗边栗子（Vito）** — **🔔 猫咪编钟·听岚 (`KCS-CAT-BIANZHONG`)**（[CNB Issue #40](https://cnb.cool/kurocat/KuroCat-Skills/-/issues/40)）
- **狼人（伊利王）** — **⏳ 进度猫 (`KCS-KITTY-MEMO`)**（[CNB Issue #45](https://cnb.cool/kurocat/KuroCat-Skills/-/issues/45)）
- **无限进化** — **🎸 猫咪乐队 (`KCS-CAT-BAND`)**（[CNB Issue #46](https://cnb.cool/kurocat/KuroCat-Skills/-/issues/46)）
- **牛马（自渡）** — **⏱️ 工资到账计时器 (`KCS-SALARY-TICKER`)**（[CNB KuroCat #2](https://cnb.cool/kurocat/KuroCat/-/issues/2)）
- **[@851682852](https://github.com/851682852)（颖少）** — **🗓️ 大小周计算器 (`KCS-BI-WEEK-CALC`)**（[#33](https://github.com/qianyiai/KuroCat-Skills/pull/33)）
- **小蛤蟆（HAMA）** — **🧘 赛博木鱼·键鼠版 (`KCS-CYBER-WOODEN-FISH`)**（[CNB KuroCat #4](https://cnb.cool/kurocat/KuroCat/-/issues/4)）
- **[@lvboy1](https://github.com/lvboy1)（lvboy）** & **阿洋（CNB @一吨（刘钧沛））** — **🎨 双猫你画我猜 (`KCS-DUAL-SKETCH`)**（[#36](https://github.com/qianyiai/KuroCat-Skills/issues/36) · [CNB Issue #67](https://cnb.cool/kurocat/KuroCat-Skills/-/issues/67)）
