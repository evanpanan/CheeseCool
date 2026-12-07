# CheeseCool 🧀

把好东西都存起来，让收藏长出新的灵感。

CheeseCool 是一个以芝士星群为浏览入口的个人收藏与资料整理应用。粘贴链接即可收藏，后台读取可获取的内容，再根据已配置的服务整理摘要、主题与关联；也可以保存笔记、日记、对话和文件原件。

**在线地址：[cheese-cool.vercel.app](https://cheese-cool.vercel.app)**

使用 Google 或 GitHub 登录，同一账号的收藏可在桌面和手机访问。原始资料与 AI 派生内容分别保存，用户数据按账号隔离。

## 当前体验

### 收藏、查找与阅读

- 首页输入框同时支持链接、带链接的分享文字和自然语言搜索。识别为链接时收藏，其余文字用于搜索。
- 点击输入框或按 **⌘ / Ctrl + K** 只聚焦输入，不展开列表；输入非链接的搜索文字后，实时显示按「芝士、主题、操作」分组的快捷建议，清空文字或输入链接时收起；支持上下键选择、Enter 打开和 Esc 收起。操作包括适应画布、恢复初始布局、切换明暗主题和进入内容管理。
- 快捷建议来自当前已加载的图谱；「搜索全部芝士」使用服务端检索。未配置向量服务时使用关键词检索，不把关键词结果标为语义匹配。
- 收藏通知按真实处理结果更新：保存、读取、整理、部分读取、等待或失败。通知可以收起，支持定位芝士和查看处理任务，不按固定倒计时宣称整理成功。
- 已确认的视频作品在详情和列表提供下载入口（图文、普通帖子及未确认类型的短链接不显示）：由 LightVid 解析可用视频或独立音频，准备后保存或系统分享；单文件限 200 MB，失败可重试或带链接前往 LightVid。平台登录、地区或风控限制仍可能导致读取失败。
- 视频下载面板及视频的「补充原文」支持通过 LightVid 提取可读取字幕，结果先进入本页草稿供核对，再保存以更新摘要和关联；部分字幕会明确提示。没有字幕时可前往轻影的语音转写工具。当前尚未接入轻影的跨站语音转写接口。
- 详情支持摘要或网站介绍、关联依据、原文入口及重新读取。摘要与依据采用连续滚动阅读，关联使用轻量列表；「补充原文、提取视频文案、重新读取」按适用情况收进底部「更多」菜单，支持键盘操作。手机默认半屏打开，拖动时面板高度跟随手指；拖到中间后放慢或停住保留半屏，持续快速下甩或拖至较低位置才关闭，短拉不会误关。手机版不显示关闭和展开/收起按钮，以拖动完成切换；补充原文在当前页面全屏编辑，保存按钮适应键盘与安全区。画布使用精简标题；原标题、原文检索和来源存档仍然保留。

### 分享星群、加入自己的库与复制给 AI

分享窗口顶部提供「分享给人」「复制给 AI」「分享管理」三个选项卡；已有链接在分享管理中查看、复制或停用，切换不改变已选范围及笔记设置。

- 顶部分享按钮支持分享整个芝士星群或某个组别，生成 CheeseCool 的只读链接；接收者无需登录即可浏览星群、正文、摘要和原文链接。
- 分享是一次快照。新收藏不会自动公开；分享者可以关闭旧链接。附加笔记默认不进入公开分享，创建时可主动包含；附件文件和历史版本不在分享范围内。
- 接收者登录后可点击「加入我的芝士库」，将本次分享变成自己的独立资料。分批显示进度，支持中断续传与幂等重试；已有同链接收藏保留自己的标题、原文与笔记。导入后双方的修改互不影响。
- 「复制给 AI」直接复制所选范围内完整的已保存文字资料，包括标题、原标题、正文、简介、AI 摘要、标签、附加笔记及关联线索；不再提供任务输入、用途切换或 AI 工作流。读取不完整的来源仍会注明状态。
- 整个星群与组别可在分享面板直接复制，单条可在详情或内容管理直接复制。单条网页的「复制原文链接」直接得到原站链接。
- 剪贴板受浏览器限制时才展示全文手动复制入口。整库读取采用分页，不按画布 2,000 条显示范围截断；极大资料量会明确提示改用组别，不会静默省略正文。

### 芝士星群与大星系

| 场景 | 当前行为 |
| --- | --- |
| 首次进入或刷新 | 从过渡动画的 🧀 位置柔和向外展开，随后显示标题和连线，再接上漂浮；开场不旋转。 |
| 左上角主题导航 | 首次默认收起；在当前浏览器中记住上次展开或收起的状态，刷新后恢复。 |
| 少量收藏 | 保留普通芝士节点，不提前聚合成大星系。 |
| 大量收藏 | 当前图谱总量达到 **200 条**，且单主题达到 **50 条**时，该主题在全局视图聚合为星系；小主题仍显示普通节点。 |
| 探索星系 | 点击或继续放大进入主题，节点从星系中心连续展开；缩小返回全局。星系错落分布，不沿规则椭圆排列。 |
| 缩放与拖动 | 支持鼠标、触摸拖动和双指缩放；适应画布完整显示内容，恢复初始布局还原拖动位置。缩小时减少标题并避让。 |
| 动态与偏好 | 输入和收藏不暂停漂浮；可手动暂停。系统「减少动态」设置跳过空间展开等动效。后台内容更新不重播入场动画。 |

画布节点显示经过主题统一处理的网站 Logo，获取失败使用 🧀；详情中保留原色网站图标。浅色与暗色共用文字层级、表面色、控件和规则点阵。

图谱分批读取，当前最多展示最近 **2,000 条**芝士及它们之间的关联，超过时明确提示。聚合按当前已加载图谱统计，只改变显示方式，不合并或删除收藏。图谱上限与备份、问答等操作的上限分别计算。

### 内容与采集范围

- 普通公开网页使用页面元数据、结构化内容和正文提取；质量不足时，后台可尝试受控的 Chromium 渲染。
- GitHub 公开仓库、README、Issue、PR 讨论及部分文本文件有专用读取路径；X 使用公开嵌入等可用来源。官网首页与单篇文章分别处理。
- 小红书、抖音、YouTube 等受登录、风控、公开接口和页面可见范围影响，可能只获得简介或元数据。视频简介不等于字幕或完整转写，不能保证任意链接都能读取完整内容。
- 支持 PDF、DOCX、TXT、MD、CSV、JSON 与音视频原件；ASR、OCR、向量和重排需要对应服务配置及真实检测。受限网页可通过桌面 Chrome 扩展，在用户确认后补充当前可读内容。
- `/manage` 提供标题/标签/笔记编辑、原文版本、重新采集、任务状态、回收站、备份与带引用问答。`/settings` 仅供指定管理员配置站点服务。

## 技术栈与代码入口

Next.js App Router、React、TypeScript、Canvas 2D、d3-force、Supabase（Postgres / Auth / 私有存储）与 Vercel。网页渲染使用 Chromium，媒体处理使用 FFmpeg。

| 入口 | 用途 |
| --- | --- |
| [`app/network/`](app/network) | 图谱容器、账号内收藏加载、父页面与隔离画布通信。 |
| [`lib/orbit-document.ts`](lib/orbit-document.ts) | 画布交互、绘制、主题导航与详情。 |
| [`lib/orbit-entry.ts`](lib/orbit-entry.ts)、[`lib/orbit-handoff.ts`](lib/orbit-handoff.ts) | 入场展开与品牌过渡位置衔接。 |
| [`lib/galaxy-policy.ts`](lib/galaxy-policy.ts)、[`lib/galaxy-runtime.ts`](lib/galaxy-runtime.ts) | 星系聚合阈值、聚散与分层缩放。 |
| [`lib/graph-collection.ts`](lib/graph-collection.ts) | 图谱分页读取和容量上限。 |
| [`lib/design-system.ts`](lib/design-system.ts)、[`app/product-system.css`](app/product-system.css) | 应用页面和图谱共用的视觉规范。 |
| [`lib/workspace-commands.ts`](lib/workspace-commands.ts)、[`app/capture-notifications.tsx`](app/capture-notifications.tsx) | 分组快捷入口与收藏状态通知。 |
| [`supabase/migrations/`](supabase/migrations) | 数据结构、RLS、队列、索引与后台能力迁移。 |

## 本地启动

需要 **Node.js 24.x**（与 `package.json` 一致）和 npm。

1. 创建 Supabase 项目，按文件名升序执行 [`supabase/migrations/`](supabase/migrations) 中全部迁移：先 `001`–`010`，再执行时间戳命名的迁移。已有数据库只补尚未执行的迁移，不停留在早期编号版本。
2. 将 [`.env.example`](.env.example) 复制为 `.env.local`，配置 Supabase URL 和公开密钥；旧项目也支持 anon key，公开密钥二选一。不要提交 `.env.local`。
3. 在 Supabase Auth 启用 Google 和 GitHub，配置下文的回调地址。本应用不提供邮箱密码、电话或匿名登录；保留全局新用户创建，允许首次 OAuth 授权建立账号。
4. 安装依赖并启动：

```sh
npm ci
npm run dev
```

打开 `http://localhost:3000`。未配置 Supabase 时显示公开介绍页，不会得到可保存真实收藏的本地账号环境。

## 配置与部署

### 环境变量

完整变量模板见 [`.env.example`](.env.example)。

| 变量 | 用途 |
| --- | --- |
| `NEXT_PUBLIC_SUPABASE_URL` | Supabase 项目 URL。 |
| `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` | 浏览器公开密钥；旧项目兼容 `NEXT_PUBLIC_SUPABASE_ANON_KEY`。 |
| `NEXT_PUBLIC_SITE_URL` | 当前环境完整站点地址，不含路径，用于回调及分享元数据。 |
| `AI_ADMIN_USER_IDS` | 可进入站点管理的账号 UID，多个用英文逗号分隔。 |
| `SUPABASE_SECRET_KEY` | 服务端管理与内部任务使用；旧版兼容 `SUPABASE_SERVICE_ROLE_KEY`。不可使用 `NEXT_PUBLIC_` 前缀。 |
| `AI_SETTINGS_ENCRYPTION_KEY` | 站点凭证加密密钥，使用 `openssl rand -hex 32` 生成，同一数据库持续保留同一密钥。 |
| `CRON_SECRET` | 内部定时工作接口认证。 |
| `BACKUP_ENCRYPTION_KEY` | 自动加密备份根密钥；需要稳定保留并离线备份，见运维文档。 |

管理员在 `/settings` 配置整理服务和「识别与检索服务」，普通用户直接使用站点配置。OpenAI、Kimi、DeepSeek 及百炼等能力按实际配置启用；识别、向量和重排分别检测，保存密钥不等于服务已开通。也可使用模板中对应的服务端环境变量配置服务商。

### OAuth 与 Vercel

1. 将完整 Next.js 源码导入 Vercel，使用 Node.js 24，配置当前环境变量。变量变更后重新部署，不使用静态导出的预览 HTML 代替正式应用。
2. Supabase **Authentication → URL Configuration** 的 Site URL 与 `NEXT_PUBLIC_SITE_URL` 保持一致。在 Redirect URLs 添加站点的 `/auth/callback`，本地另加 `http://localhost:3000/auth/callback`。Preview 环境使用独立的地址与回调白名单。
3. Google 创建 Web OAuth Client；JavaScript origins 填站点 origin，redirect URI 填 Supabase 提供的 `https://你的项目.supabase.co/auth/v1/callback`。GitHub OAuth App 的 callback 也填写该 Supabase 地址。将两家的 Client ID / Secret 填入 Supabase Provider 配置，Secret 不暴露给浏览器。
4. 保留全局新用户创建，关闭不用的 Email、Phone、Anonymous Provider。上线前分别测试 Google/GitHub 首次授权、再次登录、取消授权、刷新保持会话与退出。
5. 部署计划需支持 [`vercel.json`](vercel.json) 中的 Cron 频率与路由所需的函数时长；页面、采集、维护等路由分别声明 `maxDuration`，并非所有处理都是 60 秒。

当前定时任务：

| 接口 | 频率 | 工作 |
| --- | --- | --- |
| `/api/internal/knowledge-worker` | 每分钟 | 收藏提取、整理和索引队列。 |
| `/api/internal/source-worker` | 每分钟 | 来源检查与读取修复。 |
| `/api/internal/enrichment-worker` | 每分钟 | 自动发现与材料对照。 |
| `/api/internal/maintenance` | 每 5 分钟 | 维护、备份检查点和运行告警。 |

任务由数据库持久队列与租约恢复，`after()` 用于尽快启动，不替代 Cron。账号会话由 Supabase SSR 维护，数据由 RLS 和所有权校验隔离。

## 验证与辅助命令

```sh
npm run typecheck
npm test
npm run build
```

测试包含本地 PGlite / pgvector、采集与原文证据校验、账号隔离、队列恢复，以及图谱入场、聚合阈值、导航偏好、主题同步和快捷入口等回归。合成数据和固定向量测试不代表真实来源采集率、模型质量或生产并发能力；真实账号的 OAuth、采集、ASR/OCR 等仍需在目标环境验收。

```sh
npm run eval:retrieval       # 合成资料检索回归
npm run bench:knowledge      # 本地检索基线
npm run build:extension      # 桌面 Chrome 手动采集扩展
npm run eval:capture -- https://123.box/ https://bencho.dev/
```

最后一条命令访问真实公开来源；网站状态和执行环境网络会影响结果。它不导入用户登录状态，也不代表已取得受限正文。

## 运维与参考

- [后端详细说明](docs/backend-guide.md)：原件与版本、队列、能力配置、备份、恢复、来源生命周期及边界。
- [后端验收记录](docs/backend-acceptance.md)、[收尾记录](docs/backend-closeout.md)：带范围与时间的验收结果和待配置项目。
- [参考仓库研究](docs/reference-research.md)。

登录卡片的粒子变形参考 [Dissolve ThinkingOrb](https://dissolve.rselmi.com/components/thinking-orb/)，许可说明见 [docs/licenses/dissolve.txt](docs/licenses/dissolve.txt)。芝士形状和主题配色为本项目适配。

公开首页提供 canonical、结构化数据与分享图；站点地图只包含公开首页，认证、管理及原文页面不收录。正式域名以部署配置为准，未注册的候选域名不作为已上线地址。

### 轻影授权视频转写

服务端配置 `LIGHTVID_API_BASE_URL=https://www.lightvid.app/api/v1` 与 `LIGHTVID_API_KEY` 后，视频的“补充原文 → 提取视频文案”直接使用授权异步接口。每条作品复用稳定请求键；刷新、网络重试不会自动换键新建计费任务。界面每 3 秒查询真实进度，支持停止，完整/部分结果保存到服务端任务记录；现有维护任务每 5 分钟保留已提交任务的结果，不发起新转写。授权信息及外部任务编号不发送给浏览器。

提取结果追加到草稿，用户核对并保存后才更新原文与摘要，不自动覆盖资料或手动标题。失败/取消任务不会自动新建，超过安全重试窗口的未确认提交需人工核查。运行前应用 `lightvid_transcriptions` 数据库迁移。

后台每 5 分钟按下次轮询时间公平领取至多 10 个已有转写任务，两路并发，使用数据库租约避免重复领取；临时查询失败退避，连续 6 次失败或明确的不可恢复错误隔离出自动队列。先应用 `fair_transcription_polling` 迁移再部署对应代码。查询失败不会新建收费任务或清空部分文本；前台与后台通过同一原子保存函数保留结果，过期上游仍可返回已缓存的部分文案并明确提示不完整。修复授权或服务问题后可在原作品上继续查询原任务，成功读取会解除轮询隔离。上游可读期约为完成后一天，不按创建时间一刀切丢弃任务。

分享的单位是知识网络：详情页分享箭头默认选择当前节点及直接连线的节点，不递归带出二跳节点；顶部入口可分享整个星群或按组别分享系列资料。分享者可核对将发布的节点，附加笔记默认不公开。给人生成独立 CheeseCool 网页，给 AI 按同一范围复制完整资料；复制原文链接仅保留在更多操作中。

公开网页无需注册即可浏览星群或资料列表，登录后可加入自己的芝士库，保留既有同链接收藏的手动标题、笔记与原文。公开页面中的节点还可通过 `?node=<public-item-id>` 分享自己的关联星群；导入只加入当前页面包含的节点，重复导入和中断续传复用原分享的节点映射。关闭原分享会同时关闭其节点页面，已导入的独立副本不受影响。正文由服务端输出为可读 HTML，画布脚本只在浏览器挂载后加载。需要应用 `share_constellation_subset` 迁移。

侧栏分类提供独立分享按钮：桌面悬停或键盘聚焦时显示，触屏常驻。分类分享使用画布该分类的实际节点与内部连线，排除分类外的关系和仅有同标签的其他分类成员；顶部范围选择同步使用相同分类口径。分类名称、数量和预览与侧栏一致，分享给人和复制给 AI 复用相同范围。
