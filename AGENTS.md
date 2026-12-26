# dashu-web-prototype 开发约束

公共治理权威源：[需求授权与最小充分设计](../AshareDashuStrategy/docs/00-governance/change-control.md#requirement-authorization) · 全局状态：[project-status.md](../AshareDashuStrategy/plans/project-status.md) · 项目集全景：[system-panorama.md](../AshareDashuStrategy/docs/00-overview/system-panorama.md)。

- **定位**：DashuWeb 唯一高保真原型权威源（`https://dashu-strategy.github.io/dashu-web-prototype/`）；前端页面、交互或视觉变更必须先在本仓更新并确认 GitHub Pages 上线。
- **强弱模型分工**：中大型/跨模块变更遵循“强模型规划 → 用户确认 → 弱模型执行”；遇计划外分歧或阻塞立即停下交回强模型。
- **分支规范（C1）**：`main` 为稳定主干；使用语义化短分支（`feat/`、`fix/`、`ops/`、`docs/`），PR 合并后删除。
- **本地门禁**：运行 `interaction-smoke.py` 验证全站链接与核心交互。
- **105 主机访问红线**：未经用户明确指令，不得对 `192.168.10.105`（UAT/PRD）执行任何操作（含只读 SSH）。
