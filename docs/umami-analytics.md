# 白箱官网（`shirohako-site`）Umami 埋点规范与事件字典

本文档说明白箱独立产品官网的 Umami 统计脚本构建注入配置、字体子集协同约束、全量自定义事件字典（4 项）以及获客转化漏斗口径。

所有新增与变更的官网埋点均须与 [src/analytics.ts](../src/analytics.ts) 中的 `SiteAnalyticsEventMap` 保持一致。

---

## 一、站点隔离与构建期注入

官网面向公网未登录访客，必须使用**独立的 Umami Website ID**（与白箱业务前端 `longlian-oa-frontend` 的测试服/正式服站点 ID 分开），避免官网浏览流量稀释业务端已入驻社团的活跃与留存指标。

统计脚本由 [vite.config.ts](../vite.config.ts) 中的 `umamiAnalytics()` 插件调用 [tools/umami.ts](../tools/umami.ts) 在构建期按需注入至 [index.html](../index.html) 的 `</head>` 前。

### 1.1 构建环境变量

| 环境变量 | 是否必填 | 校验规则 | 行为说明 |
| :--- | :---: | :--- | :--- |
| `VITE_UMAMI_WEBSITE_ID` | 否 | 标准 UUID 格式（`8-4-4-4-12` 十六进制），格式非法时直接中断构建 | 未配置或为空时不注入 `<script>` 标签，本地开发与离线预览零外部请求 |
| `VITE_UMAMI_DOMAINS` | 否 | 逗号分隔的域名白名单，自动转小写并剔除空白；包含非法字符时中断构建 | 配置后生成 `data-domains="..."`，限制仅在正式官网域名下触发上报 |

### 1.2 注入脚本标签

```html
<script
  defer
  src="https://umami.longlian.online/script.js"
  data-website-id="<UUID>"
  data-exclude-search="true"
  data-domains="shirohako.online,www.shirohako.online"
></script>
```

- 默认携带 `data-exclude-search="true"`，自动剥离广告投放或分享链接附带的 URL 查询参数，确保单页落地页在 Umami Pages 报表中聚合为 `/` 单一路径。
- [src/analytics.ts](../src/analytics.ts) 中的 `trackSiteEvent` 内置存在性判断与 `try / catch` 静默降级：即使访客浏览器开启了广告拦截插件屏蔽 `script.js`，也不会影响复制 QQ 号或互动接力体验板的正常交互。

---

## 二、全量自定义事件字典（4 项）

| 事件名 | 触发时机 | 属性与枚举取值 | 触发源码位置 | 业务分析价值 |
| :--- | :--- | :--- | :--- | :--- |
| `site_qq_copy` | 点击带有 `[data-copy-qq]` 的按钮将联系 QQ 号写入剪贴板 | `source`: `"ticket_button" \| "closing_cta"`（区分底部票据卡「复制 QQ 号」小按钮与底部主按钮「联系接入」） | [src/main.ts](../src/main.ts) `mountQqCopy` | **官网核心获客转化指标**：衡量访客申领建组邀请码的真实意向 |
| `site_contact_click` | 点击页面各处指向 `#contact` 的「联系接入」锚点按钮 | `position`: `"nav" \| "hero" \| "footer"` | [src/main.ts](../src/main.ts) `mountCtaAnalytics` | 对比顶部导航、首屏主按钮与页脚收尾区的行动号召点击效率 |
| `site_github_click` | 点击跳转白箱 GitHub 开源仓库链接 | `position`: `"nav" \| "hero" \| "footer"` | [src/main.ts](../src/main.ts) `mountCtaAnalytics` | 衡量开源社区关注与自托管开发者的引流转化 |
| `site_sandbox_action` | 在 `#sandbox` 交互式流程接力体验板中切换模板或操作工序小格 | `preset`: `"manga" \| "novel" \| "sub"`<br>`action`: `"switch_tab" \| "claim" \| "submit" \| "abandon" \| "reject" \| "copy_roster" \| "reset"` | [src/main.ts](../src/main.ts) `mountRelayBoard` | 验证访客是否实际动手体验并行工序解锁机制，以及漫画、轻小说、字幕三类社团场景的关注分布 |

> 说明：页脚底部的 `<a href="#contact" data-copy-qq>联系接入</a>` 同时承担锚点定位与一键复制 QQ 号职责，点击时会依序触发 `site_qq_copy (source = closing_cta)` 与 `site_contact_click (position = footer)`。

---

## 三、官网获客转化漏斗配置建议

在 Umami 官网站点下建议建立以下两个核心观测漏斗：

1. **建组线索主转化漏斗**
   - `Pageview (/)` → `site_contact_click`（任意位置） → `site_qq_copy`
   - 用于监控从首屏到达、滑至底部联系区到实际复制联系 QQ 号的整体线索转化率。
2. **互动沙盒助攻转化漏斗**
   - `Pageview (/)` → `site_sandbox_action (action = claim / submit)` → `site_qq_copy`
   - 对比「试玩过互动接力板的访客」与「未试玩访客」的 QQ 复制转化率，量化互动体验板对获客的提升效果。

---

## 四、研发扩展与字体子集约束

1. **强类型声明优先**：新增官网埋点须先在 [src/analytics.ts](../src/analytics.ts) 的 `SiteAnalyticsEventMap` 中声明事件名（`site_<object>_<verb>`）与低基数枚举属性，再通过 `trackSiteEvent` 调用。
2. **字体子集哈希保护**：[tools/subset-fonts.py](../tools/subset-fonts.py) 会扫描 `index.html`、`src/**/*.ts` 与 `src/**/*.css` 中的全部非空白字符计算 `src/fonts/.chars-hash`。**纯埋点逻辑文件（如 `src/analytics.ts`）应保持纯 ASCII 标识符与英文注释**，避免因引入无关中文字符触发全站 `.woff2` 字体子集重新拉取与二进制产物变更（`docs/*.md` 与 `tools/*.ts` 不在字体扫描范围内，可正常使用中文编写文档与构建脚本说明）。
3. **测试校验**：修改构建注入或 `trackSiteEvent` 逻辑后，须运行 `node --test tools/umami.test.mts` 与 `tsc -b` 确认通过。
