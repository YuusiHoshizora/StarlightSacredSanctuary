# 星光圣域 · 设计语言

> ## ⚠️ 已升级为 v6：先读 [DESIGN-LANGUAGE.md](DESIGN-LANGUAGE.md)
>
> 全站色板、字体层级、间距、圆角、目录缓存态已统一到
> **`docs/DESIGN-LANGUAGE.md` + `assets/css/tokens.css`**。本文的**第二节（色彩令牌）**
> 与**第三节（字号梯度）**已被 v6 取代 —— 那里写的是旧值（深靛蓝 + 冰蓝旧盘、4px/16px 圆角）。
> 本文其余部分（加载屏判定、跨页过渡、指针、档案视口框、可见性、踩坑清单）**仍然有效**，
> 是交互与实现层面的权威说明。
>
> 两条最容易踩的新规则：
> 1. 页面标题是**冷白**，金色只给眉标短横线 / 选中项 / 关键读数；
> 2. 目录 / 列表 / 分类页**不再显示 `CATALOG` 状态条或数量读数**（v7）；
>    只有未归类档案保留一张可选占位卡；`data-catalog` 只是钩子。
>
> 本文以下内容保留作历史与交互参考。

> 这份文件是给**别的对话**（或别的协作者）看的：读完它就该能写出与本站一致的新页面，
> 不需要再去翻一遍 CSS。**权威来源永远是代码**，本文只是导航 —— 有冲突时以
> `assets/css/global.css` 的 `:root` 与各页样式表为准。

---

## 一、定位与基调

一个**科幻世界观站点**（"星光圣域"）。视觉上要传达的是：深空、寂静、精密仪器。

- **底色**：黑（`body`）之上叠深蓝黑的星野与六边形网格，再压一层黑色渐变压暗
- **材质**：半透明平涂面板（`--surface-card`）+ 1px 淡描边；模糊最多 2px
  （`--blur-ui`），不用玻璃渐变、不用投影、不要实心色块
- **强调**：**只有金色**。它代表"被点亮 / 被选中 / 已完成"，**不做默认态**
- **语气**：克制。动效短、幅度小；文字用字距和留白做层次，不靠加粗和加大
- **反例**：霓虹渐变、毛玻璃彩虹、液态玻璃、大面积高饱和色、投影糊脸 —— 都不属于这个站

---

## 二、色彩与令牌

全站控件**只用这一套**（定义在 `global.css` 的 `:root`，别再各写各的）：

| 令牌 | 值 | 用途 |
| --- | --- | --- |
| `--ctl-bg` | `rgba(255,255,255,0.04)` | 控件默认底 |
| `--ctl-bg-strong` | `rgba(255,215,0,0.15)` | **强调态**底 |
| `--ctl-bg-focus` | `rgba(255,215,0,0.08)` | 输入框聚焦底 |
| `--ctl-border` | `rgba(255,255,255,0.12)` | 默认描边 |
| `--ctl-border-hover` | `#FFD700` | 强调态描边 |
| `--ctl-fg` | `#ffffff` | 主要文字 |
| `--ctl-fg-dim` | `rgba(255,255,255,0.5)` | 次要文字 / 图标按钮 |
| `--ctl-fg-hover` | `#FFD700` | 强调态文字 |
| `--ctl-radius` | `4px` | **按钮 / 输入框**圆角 |
| `--ctl-panel-radius` | `16px` | **面板 / 卡片**圆角 |
| `--ctl-err` | `#ff6b6b` | **仅用于失败提示 / 破坏性操作**（404 页已不用红色，见 `error.css`）|
| `--ctl-ease` | `0.25s` | ⚠️ 是**时长**，不是缓动函数（见第 11 节）|
| `--ctl-transition` | `color/bg/border` 各 `var(--ctl-ease)` | 控件的标准过渡 |

其它既有色：

- **金色 `#FFD700`** —— 唯一的强调色（上面几个令牌已覆盖绝大部分用法）
- **紫色 `rgba(58,48,114,·)`** —— 背景六边形激活区、`::selection`
- 文字层次：主 `rgba(255,255,255,0.82~0.9)`、次 `0.5`、说明 `0.35`

**规则**：不引入新颜色。要"更醒目"就把金色拿出来，要"更弱"就降不透明度。

> **唯一例外：舰队页的悬停主题色。** 三张舰队卡片各带一个颜色
> （科研蓝 `#3DAEFF` / 工业金 `#DBA400` / 主防御红 `#E0544C`），鼠标悬停（或键盘聚焦）时
> 整页的**紫色主题色**平滑换成该舰队的颜色：天空底色、激活区描边、柔光、极光、选区与顶栏底色；
> **银色六边形网格线保持银色**，**强调色仍然是金色**，导航 / 页脚 hover、
> 焦点、卡片标题、背景圆点 / 连线 / 金环 / 掠光 / 点击波纹等强调态不参与换色。
> 这是**页面级的临时主题**，不是新的常规控件色；移出卡片后回到紫色。
> 实现见 `assets/js/fleet.js` 与 `assets/css/fleet/index.css` 顶部。

---

## 三、字体与排版

```css
/* 正文字体（全站） */
font-family: "Sarasa Gothic SC", "Sarasa Gothic", system-ui, sans-serif;
/* 代码 / 读数：优先系统等宽栈，避免为一块读数拉下 5MB 的 Sarasa Mono */
font-family: ui-monospace, "Cascadia Mono", Consolas, "Sarasa Mono", monospace;
```

- **`font-display: block`（不是 `swap`）**：字体没到就不画字，**绝不允许字体突变**
- 中文排版：`letter-spacing: 1~2px`、`line-height: 1.8~1.9`；小字（12px）字距 2px
- 标题：`font-weight: 400`（不用粗体）、大字距、金色
- 字号梯度：34（页标题）/ 16（卡片标题）/ 15（正文）/ 13-14（控件）/ 12（说明）
- 字重只有 400 与 700（Sarasa 只装了这两档）

---

## 四、页面骨架（新页面照着做）

每一页都应包含：

1. **`<head>` 的"启动三件套"**：`boot.css` + `boot.js` + 那段决定是否显示加载屏的内联脚本
   （见 `MAINTENANCE.md` 的"八件事"，以及第 8 节）
2. **favicon**：`<link rel="icon" type="image/svg+xml" href="…/assets/img/logo_SSS.svg">`
3. **导航栏**：`<nav id="site-nav">` 五个链接（首页 / 舰队 / 工具 / 档案 / 关于）+ 紧随其后的折叠按钮 + `navtoggle.js`
4. **内容容器**：必须是 `<main>` 或 `.main-layout`（跨页过渡靠它选择，见第 8 节）
5. **页脚** `.site-footer` —— 除星图外，每页必须是**完全相同的文案**（含「关于本站」；
   关于页也保留指向本页的同款链接），这样任何宽度下换行与高度都一致
6. **`<html>` 初始带 `no-js`**，由脚本换成 `js`

容器宽度写法（**有坑**）：

```css
.section {
    width: 100%;              /* 必须写死：body/main 是竖排 flex 容器， */
    max-width: 760px;         /* 带 margin:auto 的 flex 项在交叉轴上不会拉伸， */
    margin: 0 auto;           /* 只写 max-width 会退化成 fit-content */
    flex: 1 1 auto;           /* 高度交给 flex，不写 100vh（会把页脚挤出视口）*/
    padding: 120px 24px 80px; /* 顶栏 72px + 呼吸 */
}
```

### 一屏放得下（尽量不出现页面滚动）

页面**尽量做到一屏放得下、不出现纵向滚动条**。同宽的组件优先用**横向**空间排开，
不要竖直堆成一条长列 —— 经典例子是工具页「便捷转换」：三张同宽（234px）的小卡横着排，
一屏内放完；横向排不下时先降列数（两列：高的那张占左列、其余叠在右列），
最后才退成单列，**宽度始终保持一致**。

只有内容本身很长（档案列表、文章正文、时间线）才允许滚动；能靠排布解决的就别让
访客滚。改完页面在 1440×900 / 1280×800 这类常见视口下看一眼：出现滚动条之前，
先想想右边是不是还有空位可以放。

**导航栏是全站唯一的"常驻外壳"**：背景画布与它跨页不变，所以它带
`view-transition-name: site-navbar`，跨页过渡时它不动、只有内容在换。

### 档案页的视口框（`archive/` 下的所有页面）

档案页是"允许长内容"的那一类，但**整页不滚**：面包屑 + 标题 + 英文副题 + 简介
（页头）与页脚都固定在视口里，标题以下的内容在滚动窗口里滚。
**v4 起不再用渐变淡出**：滚动容器不挂 mask，内容上下边缘保持清晰。

- **标题与英文副题不得随页面滚走；页脚始终贴在视口底部**；
- 页面 `<body>` 带 `data-archive`，标题以下的内容全部包进 `.archive-body`；
- 「左名录 + 右档案」的两栏页写 `data-archive="split"`：名录与内容各自滚动、
  **下界对齐（以名录为准）**，两栏边缘都不淡出；
- 两栏页的**右栏档案标题不跟着正文滚**（标题在滚动区外）；左栏的
  「名录 N + 搜索」也不跟着名录滚，搜索框按名称就地过滤名录
  （外观 / 交互照星图搜索）；
- **默认不选任何条目**：没有深链时列表不预选第一项，右栏显示 `.archive-empty`
  占位面板（读数 **NO / INFO**）；点条目 / 搜索回车 / 深链才打开档案；
- 点左栏或右栏的空白处、页面最左 / 最右的留白可取消选择；再点一次已高亮的条目
  也会取消选择（开关语义）；切换 / 取消选择时旧内容先在原位 140ms 垂直淡出（8px），
  离场结束后新内容再用 180ms 淡入（从反方向 8px 进入，严格串行、不交叉淡化，
  桌面 ≥901px）。方向按左栏顺序模拟滚动：空白 → 档案从上方进入，档案 → 空白时
  旧档案向下离开，档案之间按新条目在旧条目上方 / 下方决定向下 / 向上（B 在 A
  下方时往下翻，旧内容向上、新内容从下方进入）；
- **v4 移除滚动淡出**：`assets/js/archive-scroll.js` 仍保留接口，但 CSS 不再消费
  `--fade-top` / `--fade-bottom`；以后不要重新加 mask；
- 结构、滚动区变量与踩点见 [MAINTENANCE.md](MAINTENANCE.md) 的「档案页的视口框」。

---

## 五、组件约定

### 按钮 / 输入框
```css
.btn {
    min-height: 44px;                    /* 手指点得着 */
    padding: 10px 20px;
    color: var(--ctl-fg);
    background: var(--ctl-bg);
    border: 1px solid var(--ctl-border);
    border-radius: var(--ctl-radius);    /* 4px —— 全站都是这个，别改成胶囊 */
    transition: var(--ctl-transition);
}
.btn:hover, .btn:focus-visible {
    color: var(--ctl-fg-hover);
    background: var(--ctl-bg-strong);
    border-color: var(--ctl-border-hover);
}
.btn[aria-pressed="true"] { /* 选中态 = 常驻强调 */ }
```

### 面板 / 卡片
```css
.panel {
    padding: 26px 28px;
    background: rgba(20, 20, 50, 0.45);
    border: 1px solid rgba(255, 255, 255, 0.08);
    border-radius: var(--ctl-panel-radius);
    backdrop-filter: blur(8px);
}
```

**可点击的整块卡片**（`.archive-card` / `.fleet-card` / `.org-card` / `.org-supreme` /
`.about-card--action` …）hover 与键盘聚焦**只做「描边转金 / 阴影加深 / 文字变色」，不做位移**：
不要写 `transform: translateY(…)` 把卡片抬起来，`transition` 里也别再挂 `transform` —— 各页保持一致。
基准就是「档案」主页的 `.archive-card`（只有描边 + 阴影）。

> **唯一的例外：工具页的二级入口 `.tool-entry`。** 它是"列表条目"而不是卡片，选中态照
> **主页面左栏的分类列表**（`.left-panel nav.vertical-nav a`）—— 整块**向右挪 5px**，
> 同时左侧亮起一条 **3px 实心金色竖线**。这条线落在**卡片外面**（`::before`：`left:-8px`、
> `top/bottom:13px`，底色直接取 `--ctl-border-hover`，不做渐变）。
> 右侧箭头只把颜色转金，不再另外横向滑动。

### 正文里的链接
```css
a { text-decoration: underline;
    text-decoration-color: rgba(255, 215, 0, 0.35);
    text-underline-offset: 3~4px; }
a:hover { color: #FFD700; text-decoration-color: currentColor; }
```
⚠️ 若要**去掉**链接下划线，必须提高权重（例：`.about-card .egg-row__name`），
否则会被 `.about-card a` 盖掉 —— 也别同时再画一条 `border-bottom`，那样是**两条线**。

### 小方点（"通电 / 已完成"指示）
7px 方块、`border-radius: 1px`、`background: #FFD700` + `box-shadow: 0 0 8px rgba(255,215,0,.85)`。
加载屏的每一步、解析台信号灯、底部提示都用它。

### 开关
方角轨道（`--ctl-radius`）+ 12px 方块滑钮；开 = 金色描边 + 金块。

### 媒体预览（文件档案）
文件档案（`archive/document/`）的右栏**只放预览**：文件名与右上角「详情」按钮在档案头里，
文件信息 / 摘要 / 备注默认全部收起，按小按钮才展开。

- **详情按钮**：34px 高的标准控件（`--ctl-*` 令牌），图标是 2×2 方点阵，
  文案「详情」；展开时是常驻强调态（金描边 + 淡金底）
- **详情面板**：从按钮下方展开的半透明平涂面板（12px 圆角 + 2px 模糊、无投影），
  宽 340px、窄屏铺满右栏；`max-height` + 内部滚动。一次只开一个，
  点面板外 / Esc / 切换条目都收起；`aria-expanded` / `aria-controls` 必须跟着写
- **四种载体的取景框**共用一套：底色接近不透明的深色（`rgba(4,6,16,0.88)`）、
  1px 淡描边、`--ctl-radius` 圆角 —— 它是嵌在 16px 面板里的"屏幕"，不是另一块面板；
  透明背景的素材也不会透出六边形网格
- **说明行**：左侧是读数（尺寸 / 时长 / 页数，12px 弱色），右侧是动作（查看原图 / 打开原件），
  动作链接不带下划线，hover / 聚焦转金
- **图像**：`<img>` 用 `contain` 放进框里，高封顶 `38vh`（窄屏 `32vh`）；点图或「查看原图」开原图
- **文档**：**不收扫描件、也不嵌 PDF 阅读器**。`.doc-md[data-doc-md][data-src]` 指向 `.md` 原件，
  JS 用 marked 渲染成 `.markdown-body`；视觉与主页面共用 `assets/css/markdown.css`，
  渲染配置（`breaks` + `gfm`）与缩进保留规则也照主页面。纸面用 `.doc-sheet`
- **音频**：`.doc-player` 是自绘播放条 —— 44px 播放键 + 2px 进度条 + 等宽读数；
  **不要直接露出系统 `<audio controls>` 的外观**；金色只涂已播过的那一段与播放中的当前时间
- **视频**：`<video controls>` 用原生控件，放在 16:9 取景框里；没有原片时框里写 No / Signal
  + 角标，**不要画一个不能点的播放键**
- 素材缺失的空白态统一写读数 `NO / SIGNAL`（与 `.archive-empty` 的 `NO / INFO` 同一语气），
  不写「点击后会……」之类的实现说明

### 指针（鼠标光标）
全站一套，图形在 `assets/img/cursor/`，`global.css` 的 `:root` 里用 `--cur-*` 统一引用。
形状语汇只有四样：**星芒**（本站标记，默认光标就是它，不是系统箭头）、**细线**、
**断口环**（轨道）、**2px 方点**（精确落点）。

| 令牌 | 图形 | 用在哪 |
| --- | --- | --- |
| `--cur-default` | 星芒 + 方点 | 整站默认 |
| `--cur-pointer` | 金星 + 轨道四弧 | 链接 / 按钮 / 开关 / 整块卡片 |
| `--cur-text` / `--cur-vertical-text` | 竖菱 / 横菱 | 文本 / 竖排文本 |
| `--cur-crosshair` | 四臂准星 + 金方点 | 取色 / 精确取点 |
| `--cur-grab` / `--cur-grabbing` | 四向 + 断口环 | 可拖区域 / 正在拖（星图画布） |
| `--cur-move` / `--cur-all-scroll` | 四向 / 四向 + 斜点 | 移动 / 全域滚动 |
| `--cur-wait` / `--cur-progress` | 三段环 / 三段环 + 金点 | 等待 / 有进度（加载屏） |
| `--cur-not-allowed` / `--cur-no-drop` | 环 + 斜线 / 断环 + 斜线 | 禁用 / 不可放置 |
| `--cur-copy` / `--cur-alias` | 双方块 / 曲线箭头 | 复制（工具页复制按钮）/ 别名 |
| `--cur-help` / `--cur-cell` / `--cur-context-menu` | 环 + 问号 / 取景框 / 菜单行 | 帮助 / 单元格 / 上下文菜单 |
| `--cur-zoom-in` / `--cur-zoom-out` | 放大镜 + / − | 放大 / 缩小（热点 14,14） |
| `--cur-ew/ns/nesw/nwse-resize` | 双头箭头 | 横向 / 纵向 / 对角线缩放 |

- **白 = 普通，金 = 可点、进行中、取点**：全站只有 `pointer`（金星）、`grabbing`、
  `progress`（金方点）与 `crosshair`（样点）带金；默认星芒不许带金
- **34 个令牌、24 个图形**：`col/row/e/w/n/s/ne/nw/se/sw-resize` 是
  `ew/ns/nesw/nwse-resize` 的同图别名（方向的另一端在画面上本来就长一样）
- 统一 32×32。图形里**必须写死 `width` / `height`**：Safari 只把"带固定宽高的 SVG"
  当光标用（WebKit bug 173911），Windows 上的浏览器还有 32px 上限
- 每个图形都垫一层半透明深色描边：细白线落到白底 / 亮图（部门题图、QSL.png）上才不会糊掉
- **热点**：星芒 / 菱 / 准星 / 方向类都在图形中心（`16 16`），放大镜在镜心（`14 14`）——
  就是每条令牌结尾那两个数字，改图形时一起改
- 用的时候只写 `cursor: var(--cur-*)`。**别写关键字**（`pointer` / `grab` …）—— 那会退回系统光标
- `cursor` 挂在 `html` 上，一处覆盖整页；代价是浏览器原生「鼠标移到文字上自动变 I 形」
  没了（那只在 `cursor: auto` 时发生），所以文本输入框、可编辑区与主页面阅读区
  （`.article-view`）单独补了文本光标。**新页面不用再写 cursor**：链接、按钮、输入框、
  禁用态都是自动的
- 加一种新状态要做三件事：图形放进 `assets/img/cursor/`、`:root` 里加一条 `--cur-*`、
  `sw.js` 的 `PRECACHE_URLS` 里补一行（否则离线时那一种会退回系统光标）
- **动效 = 自绘指针，只转外环**：原生 `cursor` 图片是静态的（浏览器不会播放 GIF / APNG /
  SVG 动画），所以 [cursor.js](../assets/js/cursor.js) 在精细指针下隐藏系统光标，把同一张
  32×32 图形按指针坐标 **1:1** 画到 DOM 上。图形在 SVG 文件里拆成两组：
  `<g class="cursor-ring">` 是外圈，其余是本体；**只让 ring 组转，本体永远静止**
  （pointer / grab / grabbing / wait / progress / help / no-drop 有环才转；默认星芒没有环，
  不转）。**不做缓动、不做 lerp**，位置就是指针位置；拖动里的星图也走 `pointerrawupdate`，
  不额外延迟。**状态来源仍是 CSS**：每条 `cursor: var(--cur-*)` 旁都有一条同值的
  `--cursor-kind`，脚本只读这个自定义属性，不另外维护选择器表。系统光标在
  `prefers-reduced-motion` / `forced-colors` / 图片没加载全时保持原样；JS 没跑就是静态
  SVG 指针，站点不受影响
- 要改「哪些转」：`cursor.js` 的 `SPIN` 表列出会转的状态与转速；SVG 里要转的那一组
  必须带 `class="cursor-ring"`（否则加了 `is-spin` 也转不到东西）
- **切页过渡时自绘层让位给系统光标**：SPA 的 View Transition 快照盖在整页最上层，自绘层
  会被一起盖住（切页那 200ms 看不到指针）。所以 `spa.js` 在 `startViewTransition` 前后发
  `sss:vt-start` / `sss:vt-end`，`cursor.js` 收到就把系统光标放回来、过渡完再接管。
  这段时间用的是同一张静态 SVG，位置不变，只是外环暂停转
- 写新的 cursor 规则时，**`cursor` 和 `--cursor-kind` 要一起写**（kind 用令牌后缀，
  例如 `--cur-grabbing` → `--cursor-kind: grabbing`）。漏了的话自绘层会把它当成默认星芒

### 状态文字
`font-size: 12px; letter-spacing: 1~2px; color: rgba(255,255,255,0.35~0.5)`。

### 操作界面的文案：只给结果，不解释过程

操作类界面（工具、控件）**只呈现结果和必要反馈**，不要在旁边解释它背后的运作方式：

- 罗马数字换算下面不写「拆解 2000 + 400 + 90 + 8」；
- 时间换算不写两套历法的对应关系、「年内第几天」这类推导；
- 按钮 / 开关旁边不写「点击后会……」，也不要有实现说明。

用户要的是答案，机制说明留给代码注释和文档。**反馈类文字不算**（「已复制」「不是标准
写法，应写作 IV」「星纪元的月份只有 1–12」），这些是操作结果的一部分。

例外是**非操作界面**：诊断 / 调试信息、文档本身 —— 这些本来就是给人看过程的，
可以展开写。加载屏不在此列：只放读数，不放过程说明。

---

## 六、动效

- **时长**：淡入 0.35–0.5s；位移 4–8px；不要弹跳、不要旋转
- **缓动**：显式写 `ease` / `ease-out`（**不要**用 `var(--ctl-ease)`，见第 11 节）
- **文字逐条出现**：一条一条（间隔约 340ms），不要整块一起冒出来
- **`prefers-reduced-motion: reduce`**：直接给终态，不做动画
- **背景**：星野闪烁 + 六边形网格 + 鼠标附近的激活区（半径 `CFG.RADIUS = 260`），
  点击会在原地留一圈金色波纹。**星野必须用固定种子**（`background.js` 的 `starRnd`），
  否则每次刷新星空都不一样

---

## 七、可见性用 `hidden` 还是 opacity？

- 一块**出现后就不再消失**的内容（如某段演出）：用 `hidden` → `display:none`，
  这样它不占高度。⚠️ 若该元素自身写了 `display:flex`，必须补一条
  `.sel[hidden]{display:none}` 把 UA 规则救回来。
- 只是**淡入**（位置本来就要占着，或需要过渡）：用 `opacity/visibility` 类，
  例如 `.is-pending` → `.is-in`。
- 千万别用 `opacity: 0` 藏一个"还没轮到"的大块 —— 它仍然占高度，会留一大片空白。

---

## 八、加载屏与跨页过渡

**加载屏**（结构与逻辑在 `assets/js/boot.js`）满足**任一**条件才显示：

1. `?boot=1`（强制重播，调试用）
2. 没有 `sss-booted` 标记（这台浏览器没走过加载流程）
3. `!navigator.serviceWorker.controller`（不是从 SW 缓存来的：首次访问、
   **Ctrl+F5 硬刷新**、清过站点数据）
4. 有 `sss-boot-next` 标记（刚部署过新版本，`seamless.js` 在 `controllerchange` 时留下）

条件 4 的"新版本"由 CI 判定，不靠人记：`.github/workflows/stamp-sw-version.yml` 每次推送后
对 `PRECACHE_URLS` 里的文件 + 文章正文算内容指纹，写进 `sw.js` 的 `CACHE_VERSION`
（形如 `v5.72+<10 位 hash>`）。于是**任何页面/资源变动都必然换一次版本号与缓存**，
"没变动"则一个字节都不动 —— 站内切换继续命中缓存、不弹屏。手改版本号仍然有效。

⚠️ 光看 `sss-booted` 是不够的：它只记"走过加载流程"，硬刷新时"标记还在"与
"资源确实没走缓存"会分叉。
⚠️ **预渲染的隐藏文档里不判定、不放加载屏、也不消费 `sss-boot-next`**：`<head>` 的判定推迟到
`prerenderingchange`（首次绘制就在那一刻，所以不会闪），`boot.js` 也等那一刻才启动。
否则门会在后台白白放完（用户激活后根本看不到），标记还会被"用户最后没点"的那份预渲染吃掉。
⚠️ 判断字体是否就绪**只能用 `document.fonts.load()` + `document.fonts.ready`**，
`document.fonts.check()` 在缓存已热时也返回 false，不能用来做判断。

**加载屏做什么**：不是"等几个事件"，而是进门前把东西真正拿全 —— 等 SW 预缓存完成并接管
本页 → 按 `FONTS` 清单逐个下载字面（基础 7 个 ≈ 42.8 MB；`data-reading-font` 的页面
再追加 1 个 8 MB 的阅读字体霞鹜文楷）并 `document.fonts.load()` →
预取文章索引与最新正文 → 等 `window load` → 再等资源活动安静 500ms。进度条按任务数走，
百分比 / 总数 / 字节数 / 当前文件都来自真实事件。
**读数区只放数据、不放说明**：没有"正在预缓存…""字体仅首次下载"这类句子，也没有明细列表；
Resource Timing 只用来判断资源还在不在动。
字体不在 SW 预缓存里（每次部署都重下 51 MB 受不了），单独放跨版本缓存
`starlight-fonts-v1`；加载屏自己的字面用 `SSS Boot Mono`（`font-display: swap`），
避免 `block` 期读数区整片空白。

**加载屏长什么样**：战前简报式的 HUD —— 细网格 / 扫描线 / 四角读数 / 刻度尺 / 角部斜纹，
中央一枚徽记：金色圆环 + 慢速刻度环 + 两段反向扫掠弧 + 雷达扫光 + 沿外圆爬升的进度弧
（由 `--boot-p` 每帧驱动）。环 / 弧的半径不是随手定的，而是按 logo 自带的两圈描边对齐
（`--boot-r-out` / `--boot-r-in`），所以进度弧正好压在徽记的外圆上。
徽记的底图是 `assets/img/logo_SSS_boot.svg` —— 原图外圈描边
被 viewBox 裁掉一半，放大后圆的最外缘会平切；加边版四周各留 6px 画布，才是完整的正圆。

**跨页过渡**：`<head>` 里判断 referrer 是否同源 → 给 `<html>` 加 `sss-switch`
（内容先藏），`boot.js` 末尾的 IIFE 在**骨架就绪**（`DOMContentLoaded` + 一帧）时
换成 `sss-switch-in` 淡入。

⚠️ **千万不要改成"等字体就绪再揭幕"**：`sss-switch` 藏的是整块内容
（`main` / `.main-layout` / `.site-footer`），等字体等于让整页空掉 0.3–0.7 秒，
看起来就是一次黑屏。文字那边已经由 `font-display: block` 管着了。

**站内同文档导航**：`assets/js/spa.js` 在试点页之间把跳转变成"同文档换内容"——拦截点击 →
并行 fetch 目标页 HTML 与页面脚本源码 → 替换内容根（`.main-layout` 或 `<main>`）与页脚 →
**同步执行目标页脚本** → 更新标题/URL，整段套 `document.startViewTransition()`。
navbar、背景画布不重载，所以 Firefox 也能拿到真正的交叉淡化（同文档过渡它支持）。
试点覆盖全站，除 `/tool/starmap/`（画布 + 大量 rAF，且要重建背景配置；页内有自己的 Starmap®OS 启动序列）与 `/main/cq`
（彩蛋页，内联脚本里的循环没有停止钩子）—— 这两处仍整页加载。

没有跨文档 View Transitions 的内核（Firefox 等）：**不做"上一页淡出"**，让浏览器自己把旧页面
一直显示到新文档可以绘制为止，再由 `sss-switch` 把新内容淡入；这类内核里 `sss-switch` 的最短
停留改为 0。⚠️ 别再加"先淡出再跳转"：实测点链接后旧文档约 20ms 就被卸载，淡出只来得及渲染
一帧（内容接近全透明），随后整段时间都是一块空的内容区 —— 那正是「卡一下」的来源。
⚠️ **不能用 `CSS.supports('view-transition-name','none')` 判断跨文档过渡**：Firefox 支持
同文档的 View Transitions，属性存在但没有 `@view-transition`（158 实测：属性 true、
at-rule 被丢弃），属性判断会把兜底动画变成死代码。现在用 `sssSupportsCrossDocVT()`
（[boot.js](../assets/js/boot.js)）把 at-rule 塞进样式表看会不会被解析。

---

## 九、本地存储键

| 键 | 含义 |
| --- | --- |
| `sss-booted` | 这台浏览器走过加载流程 |
| `sss-boot-next` | 刚部署过新版本，下次导航补弹一次加载屏 |
| `sss.eggs` | 已发现的彩蛋 id（**数组顺序 = 发现先后**）|
| `sss.eggs.off` | 入口被关闭的彩蛋 id |
| `sss.cq-dot` | （CQ 彩蛋自己的状态）首页那个点已经被扫出来过 |
| `sss.cq.flow` | （CQ 彩蛋自己的状态）两段解析的中途进度 `{s,t,playing}`，见 `main/cq.html` |

彩蛋机制见 `assets/js/eggs.js`：清单里加一条 + 那个页面 `<body>` 写
`data-egg="同样的 id"` 就自动登记；也可以不写 `data-egg`、改由脚本在
"真正发现的那一刻"调 `SSS_EGGS.findWhenActive(id)` 登记（CQ 就是后者）。
**id 一旦发布不可改**（改 id = 清空所有人进度）；显示名 `name` 随时可改。

---

## 十、明确的例外

**`main/cq.html`（CQ 彩蛋页）是世界观里的"额外页面"，允许偏离上面的语言**：

- 可以有**终端日志**（`[  ok  ]` / `[ warn ]` 之类）、可以逐行打字、可以折叠
- 控件可以是**朴素的 `<a>`**（外观与正文一致，只多一条下划线与 hover 变色）
- 可以出现等宽读数、进度、信号灯

但**底色与强调色仍沿用全站那套**（深蓝黑 + 金色 + `--ctl-*`），别跳出这个站。
其余所有页面都必须守上面那些约定。

---

## 十一、反面清单（都是真踩过的）

1. **`--ctl-ease` 是时长（0.25s），不是缓动函数**。
   写 `transition: left .25s var(--ctl-ease)` 会变成"延迟 0.25s"。要缓动就显式写 `ease`。
2. **`.foo[hidden]` 会被 `.foo{display:flex}` 盖掉** —— 必须显式补 `[hidden]{display:none}`。
3. **别给链接叠两条下划线**（`text-decoration` + `border-bottom`）；去线时注意权重。
4. **别用 `opacity: 0` 藏还没轮到的大块内容**（占高度 → 大片空白）。
5. **跨页过渡不要等字体**（第 8 节）。
6. **星野必须固定种子**，否则每次刷新不一样。
7. **`sw.js` 的 `CACHE_VERSION` 必须跟着改**：动过 HTML/CSS/JS 就要 +1，
   新增资源要加进 `PRECACHE_URLS`。**大文件不进预缓存**（字体 43MB、`QSL.png` 10MB、wav 5MB）。
8. **HTML 用 CRLF、无 BOM**（`assets/js/*.js` 习惯 LF，但 git 会按 `core.autocrlf` 归一化）。
9. **带中文的 `.ps1` 必须存成 UTF-8 with BOM**，否则 PowerShell 5.1 按 ANSI 解析、直接语法错。
   `verify-site.ps1` 就是这个原因。
10. **PowerShell 5.1 没有 `String.Replace(a,b,count)` 三参重载**；`$home` 等自动变量只读。
11. **SW 缓存里不能放重定向过的响应**：`/main/mainpage.html` 会被 307 到 `/main/mainpage`，
    直接 `cache.put` 会让导航打不开。`sw.js` 里的 `asDirectResponse()` 就是干这个的。

---

## 十二、交付前自查

- [ ] 新控件的圆角/颜色/过渡**全部来自 `--ctl-*`**，没有自创值
- [ ] 指针只从 `--cur-*` 取（别写关键字）；改/加图形时 `sw.js` 的 `PRECACHE_URLS` 跟着补，
      输入框与主页面阅读区仍然有文本光标
- [ ] 新页面 `<head>` 里有 `assets/js/cursor.js`（自绘指针动效）；新增 cursor 规则时
      同时写 `--cursor-kind`（自绘层靠它认状态）；要转的外环在 SVG 里带 `cursor-ring`
- [ ] 金色只出现在 hover / 聚焦 / 选中 / 关键读数上
- [ ] 操作界面只给结果和必要反馈，没有「拆解 / 对应关系 / 点击后会…」这类过程说明（加载屏也一样，只有调试信息除外）
- [ ] 键盘可达：可点的东西都能 Tab 到、有可见的 `:focus-visible`
- [ ] 可点击卡片 hover 时**没有位移**（只换描边 / 阴影 / 文字颜色；唯一例外是工具页的 `.tool-entry`：右移 5px + 左侧金竖线）
- [ ] 窄屏（≤768px）看过一眼：顶栏折叠、按钮不溢出、点得着
- [ ] `prefers-reduced-motion` 下没有动画
- [ ] 改过 HTML/CSS/JS → `sw.js` 的 `CACHE_VERSION` 已 +1、新资源已进预缓存
- [ ] 没有在仓库里留下临时脚本/预览图；起过的进程都收了
- [ ] `MAINTENANCE.md`（维护手册）与本文如有一方变了，另一方跟着改
