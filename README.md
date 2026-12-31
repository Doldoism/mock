# Doldo mocks

[![License: MITNC-1.0](https://img.shields.io/badge/License-MITNC--1.0-red.svg)](LICENSE)
[![Site: mock.doldo.top](https://img.shields.io/badge/Doldo-mock-ef6a4c?labelColor=4e65a4)](https://mock.doldo.top/)

**Doldo mocks**（浏览器标题 **Doldo科诨**）是一个以浏览器本地为主的在线刷题与模拟考网站：打开浏览器就能用，无需注册登录，答题记录只保存在自己的设备上。

在线访问：**<https://mock.doldo.top/>**

---

## 这个网站能做什么

- **刷题**：顺序练习、随机练习，支持按章节、范围和题量配置。
- **模拟考**：随机或顺序组卷，答题卡可跳题、改答案，交卷后统一判分。
- **翻卡速刷**：正面看题、背面答案与解析，用「不会 / 会」自评。
- **全卷预览**：在练习台点「全卷预览」即可按章节通读整卷题目、答案与解析；桌面左侧目录、手机横向章节条，支持 70%–130% 字号调节，内容只在预览框内滚动。
- **错题与复测**：答错后隔 3 道其他题安排复测，错题进入错题本，可回顾、重练。
- **统计与记录**：已会 / 待巩固 / 未做、刷题首答正确率、章节进度，以及独立的练习记录页面。
- **数据备份**：设置页可导出 / 导入 JSON 备份，也可以按试卷重置或清空全部记录。
- **手机适配**：桌面和手机浏览器都能使用，手机上提供底部软键操作。
- **点赞**：点亮爱心记录全站点赞数，也可以顺便留下称呼。
- **版本公告**：新版本更新后会弹出公告；勾选「本版本不再弹出」并关闭后，当前浏览器不再显示该版本公告。

## 当前题库

- **中药商品学**：共 2 套卷。《期末重点》包含 20 条名词解释、14 道填空题与 39 道选择知识点（选词填空、单选、多选）；《学习通选择题》包含 58 道单选题。名词解释支持三级提示与按词元得分，填空题支持多空、别名、无序匹配与词块点选。
- **习思想**：《习近平新时代中国特色社会主义思想概论》相关练习，当前 1 套卷《习思想练习题》，共 18 章、233 题。
- **测试学科（示例）**：2 套演示试卷，每套 6 题，用于展示多学科、多试卷结构。

题库内容由项目内的 JSON 源文件生成，支持单选、多选、填空与名词解释等题型。后续如有新增学科或题库，会在本文件同步更新。

> 说明：本项目是个人学习用途的整理与练习工具，非官方产品。题目与解析如与课程教材或任课老师的要求不一致，请以官方教材和老师讲授为准。

## 使用方式

1. 打开 <https://mock.doldo.top/>。
2. 在首页选择学科，再选择一套试卷进入练习台。
3. 选择**刷题 / 翻卡速刷 / 模拟考**，按需配置章节、范围和题量后开始；想先看一遍整卷，可以点练习台里的「全卷预览」。
4. 刷题时选好选项再点「确认答案」（或按 Enter）；答完可在结算页复盘，或进入错题本、统计、练习记录查看积累情况。
5. 也可以直接打开学科或试卷地址，例如 `https://mock.doldo.top/subject/zhongyao-shangpin`。
6. 换设备或清理浏览器数据前，建议先在「设置」里导出一份 JSON 备份。

## 数据与隐私

- 不需要账号，也没有云同步；做题进度、错题、统计与设置保存在当前浏览器本地。
- 全站点赞数与自愿填写的称呼存放在 Cloudflare D1，仅用于计数和后台查看，称呼不会公开展示；不点赞不影响使用。
- 清除浏览器数据、换浏览器或换设备后，做题记录不会自动迁移；请用「设置 → 导出 / 导入」备份和恢复。
- 站内「反馈」使用第三方表单服务提交你主动填写的内容；不填写即可正常使用全部刷题功能。

## 常见问题

**需要安装软件或登录吗？**
不需要。用现代浏览器打开网址即可使用，电脑和手机都可以。

**为什么我换手机后记录不见了？**
记录只保存在当前浏览器里，不会跟随账号同步。请在旧设备上导出 JSON，再在新设备上导入。

**可以离线使用吗？**
页面首次加载需要联网；打开后的做题记录保存在本地，但本项目不是离线应用。想要离线使用可以先构建并自行部署。

**题目或解析有错误怎么办？**
欢迎通过网站导航栏的「反馈」告诉我，或者在 GitHub 仓库里提 Issue，最好附上科目、试卷、题号和你的理解。

**这个网站和学校 / 考试官方有关系吗？**
没有关系，是个人整理的学习练习工具，不替代课程教材与老师讲解。

## English overview

**Doldo mocks** is a local-first, browser-only multi-subject quiz and mock-exam platform for Chinese-language course question banks. It currently includes one 233-question bank across 18 chapters for *Xi Jinping Thought on Socialism with Chinese Characteristics for a New Era*, a Traditional Chinese Medicine Commodity Science subject with two papers (20 term definitions with graded hints, 14 fill-in-the-blank questions, 39 choice/fill-in knowledge exercises, and 58 single-choice 学习通 questions), and two small demo papers (6 questions each).

It supports practice (sequential or random), timed mock exams, flashcards, a full-paper preview with chapter navigation and adjustable text size (70%–130%), spaced retries, a wrong-question book, answer sheets, statistics, practice history, and local JSON backup/import. There is no account or cloud sync: all study progress stays in your browser.

Live site: <https://mock.doldo.top/>

License: **MITNC-1.0 (MIT + NO CLAUDE)** — source-available, not OSI open source; Anthropic, PBC and its affiliates are excluded. See [LICENSE](LICENSE).

## 本地运行（开发）

需要 Node.js 20.19 或更高版本。

```powershell
npm install
npm run dev        # 启动 Vite 开发服务器（默认 http://localhost:5173/）
npm run build      # 生成静态站点到 dist/
npm run preview    # 预览构建产物
npm run typecheck  # TypeScript 类型检查
npm test           # 单元测试（Vitest）
npm run banks:check # 校验题库源文件
npm run smoke      # 真实浏览器冒烟测试（需本地 Windows + Edge + 5173 dev server）
```

技术栈：**Preact + TypeScript + Vite**，纯静态构建，可部署到 Cloudflare Pages 等静态托管服务；字体使用 Noto Sans SC 与 Bevan。

### 题库与目录结构

- `Xi Thought mocks/`：习思想题库源文件，按章节存放 JSON。
- `test-banks/`：演示学科题库源文件。
- `scripts/bank-sources.json`：学科 → 试卷 → 源文件清单。
- `scripts/build-banks.mjs`：构建前校验并生成 `src/generated/catalog.json`。
- `src/app.tsx`：应用状态机与页面切换。
- `src/views/`：学科、试卷、练习台、全卷预览、做题、结算、错题本、统计、练习记录、设置等页面。
- `src/lib/`：练习逻辑、存储、统计与单元测试。
- `src/components/`：图标、弹窗、字标、音乐播放器、反馈表单等组件。
- `music/`：播放器静态资源；`public/favicon.svg`：站点图标。

修改题库后运行 `npm run banks:build` 会重新生成 `src/generated/catalog.json`；`npm run build` 也会自动执行这一步。

## 许可 / License

本项目采用 **MITNC-1.0（MIT + NO CLAUDE License）**，完整条款见 [LICENSE](LICENSE)，上游许可项目见 [the-shop/mitnc](https://github.com/the-shop/mitnc)。

- 除 **Excluded Party** 外，任何人或组织都可以免费使用、复制、修改、合并、发布、分发、再许可和/或出售本项目的代码、文档、题库与相关文件，并须随副本或衍生作品保留版权声明、许可文本和第 2 条限制。
- **Excluded Party** 包括 Anthropic, PBC 及其关联方、代表其行事的员工 / 承包商 / 代理，以及由其拥有、运营或控制的爬虫、模型、产品和服务（包括但不限于 Claude、Claude Code、ClaudeBot、Claude-Web、Claude-User、Claude-SearchBot、anthropic-ai 等）。对这些主体，本项目明确保留所有权利，并作出文本与数据挖掘（TDM）退出声明；任何违反第 2 条的授权自动终止。
- 本项目属于 **source-available（源码可见）** 的自定义许可，**不是 OSI 认可的开源许可**；GitHub 的许可证识别会显示为 `Other`。完整权利义务以 [LICENSE](LICENSE) 原文为准。
- 本项目按“现状”提供，不附带任何明示或暗示的担保；完整免责声明见 LICENSE 第 3 条。
