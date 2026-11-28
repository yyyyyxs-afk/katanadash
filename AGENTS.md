# AGENTS.md — 《一闪 · KATANADASH》项目开发铁律（Codex 执行必读）

本项目是一个零构建依赖、手机横屏优先的 HTML5 Canvas 2D 俯视角武士动作肉鸽（纯 HTML + CSS + 原生 JS，通过 `window.Katana` 命名空间组织，双击 `index.html` 即可运行）。
所有任务由总指挥以明确工单形式下发，你负责**精准编码实现与轻量验收**。必须严格遵守以下硬规则：

## 1. 架构与依赖红线
- **零构建 / 零新依赖**：严禁创建或引入 `package.json`、`npm`、`node_modules`、TypeScript、打包工具或任何第三方库。
- 使用普通 `<script src="js/...">` 按顺序加载，保证 `file:///` 双击打开与 HTTP 服务均零 CORS 报错。
- 清晰模块分工：`index.html`、`style.css`、`js/audio.js`、`js/config.js`、`js/arena.js`、`js/engine.js`、`js/main.js`。

## 2. 严禁过度防御性编程（Fail-Fast 原则）
- 只在外部边界（DOM 获取、用户输入事件、浏览器 `AudioContext` / `localStorage` / `roundRect` 兼容）做最简检查。
- **60FPS 主循环、实体更新、碰撞和渲染热路径直接信任内部数据结构**：
  - **禁止**堆砌无意义的 `typeof`、`Number.isFinite`、`Number.isNaN`、多层 `?.` 链式判空或静默吞错的 `try { ... } catch {}`。
  - **禁止**提前造抽象基类、工厂模式、事件总线、策略注册表；保持扁平、直白、易改。

## 3. 严禁测试泛滥（轻量验收原则）
- **严禁**新建 `tests/`、`*.test.js`、`*.spec.js`、Mock Canvas 测试或任何单元测试套件。
- **严禁**在仓库内残留临时验证脚本或日志垃圾文件。
- 验收只做轻量静态语法检查与关键链路核对。

## 4. 最小改动与简报规范
- 严格遵守工单文件白名单，禁止顺手重构无关代码。
- 每次完成工单后，最终汇报控制在 **8 行以内**，只写核心改动、静态验收结果、以及需总指挥决策的事项（无则写“无”）。
