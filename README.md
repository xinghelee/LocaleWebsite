# Locale Website

一个 Chrome 扩展（Manifest V3），用来给指定网站单独设置显示语言，其他网站继续跟随系统或浏览器语言。

## 安装

1. 打开 `chrome://extensions`，打开右上角的「开发者模式」
2. 点「加载已解压的扩展程序」，选择本目录

## 使用

点工具栏图标：

- **当前网站**：选一种语言，页面会自动刷新。选「跟随浏览器默认」就是取消设置。
- **手动添加**：输入域名（如 `github.com`），再选语言。
- 设置 `example.com` 后，`*.example.com` 也会生效。如果又给某个子域名单独设置了语言，子域名用它自己的设置。

## 原理

| 手段 | 作用对象 |
| --- | --- |
| `declarativeNetRequest` 改写 `Accept-Language` 请求头 | 由服务端判断语言的网站（大多数网站） |
| 在 `document_start` 往页面里注入脚本，改写 `navigator.language` / `navigator.languages` 和 `Intl.*` 的默认语言 | 由前端 JS 判断语言的网站（SPA） |
| 检测到 Next.js 内置 i18n（`__NEXT_DATA__` 里有 `locales`）时，跳转到对应语言的路径，如 `/` → `/zh` | 用 URL 路径区分语言的 Next.js 网站 |
| 页面 `<head>` 里有 `<link rel="alternate" hreflang="…">` 且当前页面不是所选语言时，跳转到对应语言的同源页面 | 每种语言一个独立页面的静态站、CMS |

## 限制

- 如果网站把语言存在 Cookie、localStorage 或账号设置里，那些设置优先，需要在网站里手动切换一次，或者清掉该站点的数据。
- 只能选 `src/languages.js` 里列出的语言。要加语言，先编辑这个列表，再运行 `node scripts/gen-langs.mjs`，然后在扩展页点刷新。
- Web Worker 里的 `navigator.language` 不会被改写。
