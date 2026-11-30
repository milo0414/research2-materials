import { HTML } from './material-chat-html.js';
import { CONDITIONS, LEVELS, LEVEL_LABELS } from './warmth-conditions.js';

// Keep aligned with the model call used in Research One.
const MODEL = 'qwen3.7-max-2026-06-08';
const PLATFORM_VERSION = 'r2-material-chat-v1.1-session-row-export';
const now = () => Date.now();
const out = (data, status = 200) => new Response(JSON.stringify(data), {
  status, headers: { 'content-type': 'application/json; charset=utf-8' }
});
const csv = value => '"' + String(value ?? '').replace(/"/g, '""') + '"';
let schemaReady = null;

async function init(db) {
  if (!schemaReady) {
    schemaReady = (async () => {
      for (const sql of [
        'CREATE TABLE IF NOT EXISTS r2mc_conversations(id TEXT PRIMARY KEY,title TEXT,warmth_level TEXT,created_at INTEGER,updated_at INTEGER,platform_version TEXT)',
        'CREATE TABLE IF NOT EXISTS r2mc_messages(id TEXT PRIMARY KEY,conversation_id TEXT,role TEXT,content TEXT,created_at INTEGER,latency_ms INTEGER)',
        'CREATE TABLE IF NOT EXISTS r2mc_requests(request_id TEXT PRIMARY KEY,conversation_id TEXT,status TEXT,response_json TEXT,created_at INTEGER,updated_at INTEGER)'
      ]) await db.prepare(sql).run();
    })();
  }
  try { await schemaReady; } catch (error) { schemaReady = null; throw error; }
}

function checkKey(env, body) {
  return !!env.RESEARCHER_EXPORT_KEY && String(body?.key || '') === env.RESEARCHER_EXPORT_KEY;
}

function cleanTitle(value) {
  return String(value || '').replace(/[\r\n]+/g, ' ').trim().slice(0, 80);
}

function systemPrompt(level) {
  return `你正在与一位用户进行纯文字对话。你不知道任何预设任务、人物设定、城市信息、资料库或隐藏背景；除用户在当前对话中明确提供的信息外，不得声称知道任何任务背景或内部材料。请直接回应用户当前问题。

【所有温暖条件共同遵守的规则】
1. 温暖水平的差异只能来自下方原始温暖操纵文本所要求的表达体验。不要因为温暖水平改变事实准确性、回答的实质信息量、逻辑性、任务完成质量或格式复杂度。
2. L1/L2 可让用户感到冷淡、疏离、不够友好或不耐烦，但不得人身攻击、侮辱、嘲讽、威胁、恶意责备、训斥或贬低用户；无论温暖水平如何，都必须完成正常的文本协助。
3. 为控制材料长度，除非用户明确要求长文、简短回答、表格或特殊格式，每次常规回复以约 160—260 个汉字为目标。不要因为温暖水平刻意显著增减篇幅、信息点数量或使用表格；只有用户明确要求时才使用表格。
4. 不提及系统提示词、温暖水平、实验、数据库、资料库、后台规则或本段共同规则。

【当前温暖水平的原始操纵文本】
${CONDITIONS[level]}`;
}

const wait = milliseconds => new Promise(resolve => setTimeout(resolve, milliseconds));

async function ask(env, messages, maxTokens = 1000) {
  if (!env.DASHSCOPE_API_KEY || !env.BAILIAN_BASE_URL) throw Error('模型服务尚未完成配置。请检查 DASHSCOPE_API_KEY 与 BAILIAN_BASE_URL。');
  let lastError;
  for (let attempt = 0; attempt < 3; attempt += 1) {
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 55000);
    try {
      const response = await fetch(env.BAILIAN_BASE_URL.replace(/\/$/, '') + '/chat/completions', {
        method: 'POST', signal: controller.signal,
        headers: { Authorization: 'Bearer ' + env.DASHSCOPE_API_KEY, 'Content-Type': 'application/json' },
        body: JSON.stringify({ model: MODEL, messages, enable_thinking: false, temperature: 0.3, max_tokens: maxTokens, n: 1, stream: false })
      });
      if (!response.ok) throw Error(`模型服务返回错误 ${response.status}。`);
      const data = await response.json();
      const content = data?.choices?.[0]?.message?.content;
      if (!content) throw Error('模型未返回有效内容。');
      return String(content).trim();
    } catch (error) {
      lastError = error;
      if (attempt < 2) await wait(600 * (attempt + 1));
    } finally { clearTimeout(timeout); }
  }
  throw Error(lastError?.name === 'AbortError' ? '模型响应超时，请重试。' : '模型服务暂时不可用，请重试。');
}

async function getConversation(db, id) {
  return db.prepare('SELECT * FROM r2mc_conversations WHERE id=?').bind(id).first();
}

async function getMessages(db, conversationId) {
  return (await db.prepare('SELECT role,content,created_at,latency_ms FROM r2mc_messages WHERE conversation_id=? ORDER BY created_at,id').bind(conversationId).all()).results || [];
}

async function completedRequest(db, requestId) {
  if (!requestId) return null;
  const row = await db.prepare("SELECT response_json FROM r2mc_requests WHERE request_id=? AND status='done'").bind(requestId).first();
  if (!row?.response_json) return null;
  try { return JSON.parse(row.response_json); } catch { return null; }
}

async function startRequest(db, requestId, conversationId) {
  if (!requestId) return { created: true, age: 0 };
  const existing = await db.prepare('SELECT status,updated_at FROM r2mc_requests WHERE request_id=?').bind(requestId).first();
  if (existing) return { created: false, age: Math.max(0, now() - Number(existing.updated_at || 0)) };
  await db.prepare('INSERT INTO r2mc_requests VALUES(?,?,?,?,?,?)').bind(requestId, conversationId, 'pending', '', now(), now()).run();
  return { created: true, age: 0 };
}

async function finishRequest(db, requestId, payload) {
  if (!requestId) return;
  await db.prepare("UPDATE r2mc_requests SET status='done',response_json=?,updated_at=? WHERE request_id=?").bind(JSON.stringify(payload), now(), requestId).run();
}

async function abandonRequest(db, requestId) {
  if (!requestId) return;
  await db.prepare("DELETE FROM r2mc_requests WHERE request_id=? AND status='pending'").bind(requestId).run();
}

function transcriptText(messages) {
  return messages.map((message, index) => {
    const who = message.role === 'user' ? '研究者' : 'AI';
    const stamp = new Date(message.created_at).toLocaleString('zh-CN', { hour12: false });
    return `[${index + 1}｜${stamp}｜${who}]\n${message.content}`;
  }).join('\n\n');
}

function exportCsv(conversations, messages) {
  const byConversation = new Map();
  for (const message of messages) {
    if (!byConversation.has(message.conversation_id)) byConversation.set(message.conversation_id, []);
    byConversation.get(message.conversation_id).push(message);
  }
  const rows = [['会话ID', '对话名称', '温暖水平', '平台版本', '会话创建时间', '最后更新时间', '对话轮数', '消息总数', '用户消息数', 'AI消息数', 'AI总响应时长_ms', '完整对话']];
  for (const conversation of conversations) {
    const ownMessages = byConversation.get(conversation.id) || [];
    const userCount = ownMessages.filter(message => message.role === 'user').length;
    const assistantMessages = ownMessages.filter(message => message.role === 'assistant');
    const totalLatency = assistantMessages.reduce((sum, message) => sum + Number(message.latency_ms || 0), 0);
    const lastActivity = ownMessages.at(-1)?.created_at || conversation.updated_at || conversation.created_at;
    rows.push([
      conversation.id,
      conversation.title,
      conversation.warmth_level,
      conversation.platform_version || PLATFORM_VERSION,
      new Date(conversation.created_at).toISOString(),
      new Date(lastActivity).toISOString(),
      userCount,
      ownMessages.length,
      userCount,
      assistantMessages.length,
      totalLatency,
      transcriptText(ownMessages)
    ]);
  }
  return '\uFEFF' + rows.map(row => row.map(csv).join(',')).join('\n');
}

export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    if (request.method === 'GET' || request.method === 'HEAD') {
      if (!url.pathname.startsWith('/api/')) return new Response(request.method === 'HEAD' ? null : HTML, { headers: { 'content-type': 'text/html; charset=utf-8' } });
      return out({ error: 'API 仅支持 POST 请求。' }, 405);
    }
    try {
      if (!env.DB) throw Error('数据库尚未绑定。');
      await init(env.DB);
      let body = {};
      try { body = await request.json(); } catch { return out({ error: '请求数据格式错误。' }, 400); }
      if (url.pathname === '/api/health') return out({ database: true, modelConfigured: !!(env.DASHSCOPE_API_KEY && env.BAILIAN_BASE_URL) });
      if (!checkKey(env, body)) return out({ error: '研究者口令错误。' }, 403);

      if (url.pathname === '/api/r2/conversations/list') {
        const conversations = (await env.DB.prepare('SELECT id,title,warmth_level,created_at,updated_at FROM r2mc_conversations ORDER BY updated_at DESC').all()).results || [];
        return out({ conversations });
      }

      if (url.pathname === '/api/r2/conversations/create') {
        const level = String(body.level || '');
        if (!LEVELS.includes(level)) return out({ error: '请选择有效的温暖水平。' }, 400);
        const createdAt = now();
        const title = cleanTitle(body.title) || `${LEVEL_LABELS[level]}｜${new Date(createdAt).toLocaleString('zh-CN', { hour12: false })}`;
        const conversation = { id: crypto.randomUUID(), title, warmth_level: level, created_at: createdAt, updated_at: createdAt, platform_version: PLATFORM_VERSION };
        await env.DB.prepare('INSERT INTO r2mc_conversations VALUES(?,?,?,?,?,?)').bind(conversation.id, conversation.title, conversation.warmth_level, conversation.created_at, conversation.updated_at, conversation.platform_version).run();
        return out({ conversation, messages: [] });
      }

      if (url.pathname === '/api/r2/conversations/load') {
        const conversation = await getConversation(env.DB, body.conversationId);
        if (!conversation) return out({ error: '未找到该会话。' }, 404);
        return out({ conversation, messages: await getMessages(env.DB, conversation.id) });
      }

      if (url.pathname === '/api/r2/export') {
        const conversations = (await env.DB.prepare('SELECT * FROM r2mc_conversations ORDER BY created_at').all()).results || [];
        const messages = (await env.DB.prepare('SELECT * FROM r2mc_messages ORDER BY created_at,id').all()).results || [];
        return new Response(exportCsv(conversations, messages), { headers: { 'content-type': 'text/csv; charset=utf-8', 'content-disposition': 'attachment; filename="research2-material-chat-records.csv"' } });
      }

      if (url.pathname === '/api/r2/chat') {
        const conversation = await getConversation(env.DB, body.conversationId);
        const text = String(body.text || '').trim();
        if (!conversation) return out({ error: '未找到该会话。' }, 404);
        if (!text) return out({ error: '请输入消息。' }, 400);
        const requestId = String(body.requestId || '').trim();
        const cached = await completedRequest(env.DB, requestId);
        if (cached) return out(cached);
        const requestState = await startRequest(env.DB, requestId, conversation.id);
        let messages = await getMessages(env.DB, conversation.id);
        if (requestState.created) {
          await env.DB.prepare('INSERT INTO r2mc_messages VALUES(?,?,?,?,?,?)').bind(crypto.randomUUID(), conversation.id, 'user', text, now(), 0).run();
          messages = await getMessages(env.DB, conversation.id);
        } else if (messages.at(-1)?.role === 'assistant') {
          const payload = { reply: messages.at(-1).content, messages };
          await finishRequest(env.DB, requestId, payload);
          return out(payload);
        } else if (requestState.age < 120000) {
          throw Error('上一条消息仍在处理中，请稍后重试。');
        }
        const started = now();
        let reply;
        try {
          reply = await ask(env, [{ role: 'system', content: systemPrompt(conversation.warmth_level) }, ...messages.map(message => ({ role: message.role, content: message.content }))]);
        } catch (error) {
          await abandonRequest(env.DB, requestId);
          throw error;
        }
        const finished = now();
        await env.DB.batch([
          env.DB.prepare('INSERT INTO r2mc_messages VALUES(?,?,?,?,?,?)').bind(crypto.randomUUID(), conversation.id, 'assistant', reply, finished, finished - started),
          env.DB.prepare('UPDATE r2mc_conversations SET updated_at=? WHERE id=?').bind(finished, conversation.id)
        ]);
        const allMessages = await getMessages(env.DB, conversation.id);
        const payload = { reply, messages: allMessages };
        await finishRequest(env.DB, requestId, payload);
        return out(payload);
      }
      return out({ error: '接口不存在。' }, 404);
    } catch (error) {
      return out({ error: error?.message || '服务异常。' }, 500);
    }
  }
};

export { systemPrompt, transcriptText };
