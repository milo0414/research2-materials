# 研究二｜温暖水平材料生成端

这是一个仅供研究者使用的独立对话端，用于生成供研究二被试阅读的固定聊天记录。

## 设计边界

- 每个会话在创建时锁定 L1—L5 之一；五条温暖操纵原文位于 `warmth-conditions.js`，不得改写。
- 每个会话只把该会话已保存的消息传给模型，因此会话内有上下文记忆、会话之间完全不共享记忆。
- 不注入旅游任务、城市信息、人物设定或知识库。模型只收到共同规则、对应温暖操纵原文与当前会话消息。
- 共同规则要求五组常规回复均以约 160—260 个汉字为目标，避免温暖水平系统性改变篇幅、表格使用或信息量。
- L1/L2 保留冷淡、疏离、令人不快的互动体验，但共同安全边界禁止攻击、侮辱、威胁或服务失职。
- 所有消息在服务端自动保存；界面可下载当前会话 TXT，或下载全部会话 CSV。

## 模型调用（与研究一保持一致）

- 模型：`qwen3.7-max-2026-06-08`
- `enable_thinking: false`
- `temperature: 0.3`
- `max_tokens: 1000`
- `n: 1`，`stream: false`
- 单次请求 55 秒超时，失败后最多重试 3 次

## 部署

这是一项新的 Cloudflare Worker 服务，不覆盖研究一的 Worker。

1. 新建一个 GitHub 仓库或目录，并上传本文件夹中的全部文件。
2. 在 Cloudflare Workers 新建服务，名称保持 `research2-material-chat`；入口文件为 `material-chat-worker.js`。若从 GitHub 部署，使用本文件夹中的 `wrangler.toml`。
3. 在该**新 Worker**的 Production 环境中配置：
   - Secret：`DASHSCOPE_API_KEY`（沿用百炼 API Key）
   - Variable：`BAILIAN_BASE_URL`（沿用研究一的完整 Base URL）
   - Secret：`RESEARCHER_EXPORT_KEY`（研究者登录和导出所用口令；可沿用研究一，也可另设）
4. 为该 Worker 添加 D1 binding：名称必须为 `DB`，数据库选择已有的 `research1-data`。`wrangler.toml` 已包含对应 binding 信息。
5. 部署后访问 Cloudflare 显示的 `workers.dev` 地址，即为新的研究者材料生成链接。首次输入 `RESEARCHER_EXPORT_KEY` 后才能查看或生成会话。

## 数据位置

本服务仅新增以下 D1 表：`r2mc_conversations`、`r2mc_messages`、`r2mc_requests`。它们与研究一的 `r1ws_*` 表完全分离，不会改动研究一被试数据。
