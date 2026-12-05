# 白箱 ShiroHako 官网 (`shirohako-site`)

基于 [`taste-skill`](https://www.tasteskill.dev/) 构建的白箱（ShiroHako）轻松风独立静态产品介绍页，围绕白箱吉祥物原画与一屏一节（One Section per Screen）版式设计。

## 字体与按需裁剪

构建时由 `tools/subset-fonts.py` 自动提取全站源码用到的全部字符并生成 `.woff2` 子集（位于 `public/fonts/`）：

- **主标题（中文手绘快乐风）**：站酷快乐体（`kuaile-sub.woff2`）+ Outfit（`outfit-sub.woff2`）
- **正文与界面**：霞鹜文楷（`wenkai-400-sub.woff2` / `wenkai-700-sub.woff2`）
- **等宽与号码**：DM Mono（`dmmono-sub.woff2`）

## 联系方式配置

在 `src/siteConfig.ts` 中修改 `qqNumber` 即可替换为正式联系 QQ 号。

## 命令

```bash
pnpm install
pnpm subset:fonts # 单独裁剪全站字体子集
pnpm dev          # 本地开发
pnpm build        # 自动裁剪字体 + TypeScript 校验 + 生成纯静态 dist/
pnpm preview      # 本地预览 dist/
```
