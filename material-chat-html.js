export const HTML = `<!doctype html>
<html lang="zh-CN">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1" />
  <title>研究二｜温暖水平材料生成</title>
  <style>
    :root { --navy:#12345a; --blue:#246ec8; --line:#d9e3f0; --bg:#f4f7fb; --muted:#66768c; }
    * { box-sizing:border-box; } body { margin:0; color:#13263f; background:var(--bg); font:14px/1.55 -apple-system,BlinkMacSystemFont,"Microsoft YaHei",sans-serif; }
    header { height:62px; display:flex; align-items:center; padding:0 30px; background:#fff; border-bottom:1px solid var(--line); }
    header h1 { margin:0; font-size:19px; } header span { color:var(--muted); margin-left:12px; }
    .shell { display:grid; grid-template-columns:300px minmax(0,1fr); height:calc(100vh - 62px); gap:18px; padding:18px; }
    .panel { background:#fff; border:1px solid var(--line); border-radius:14px; overflow:hidden; box-shadow:0 6px 18px rgba(24,50,88,.04); }
    aside { display:flex; flex-direction:column; min-height:0; } .aside-head { padding:16px; border-bottom:1px solid var(--line); }
    .aside-head strong { display:block; font-size:16px; margin-bottom:10px; } label { display:block; margin:9px 0 4px; font-weight:600; }
    input, select, textarea { width:100%; border:1px solid #b9cbe1; border-radius:8px; padding:9px 10px; font:inherit; color:#152d4b; background:#fff; }
    textarea { resize:vertical; min-height:74px; } button { border:0; border-radius:8px; padding:9px 12px; color:#fff; background:var(--blue); cursor:pointer; font:600 14px inherit; }
    button:hover { background:#175da9; } button:disabled { cursor:not-allowed; background:#9abce4; } .secondary { background:#fff; color:var(--blue); border:1px solid #a9c8eb; } .secondary:hover { background:#edf5ff; }
    .actions { display:flex; gap:8px; margin-top:11px; } .actions button { flex:1; } .conversation-list { overflow:auto; padding:8px; flex:1; }
    .conversation { border:1px solid transparent; border-radius:10px; padding:10px; margin:5px 0; cursor:pointer; } .conversation:hover { background:#f4f8fd; }
    .conversation.active { background:#edf5ff; border-color:#9fc4ee; } .conversation b { display:block; white-space:nowrap; overflow:hidden; text-overflow:ellipsis; } .conversation small { display:block; color:var(--muted); margin-top:3px; }
    main { display:flex; flex-direction:column; min-width:0; min-height:0; } .toolbar { padding:13px 18px; border-bottom:1px solid var(--line); display:flex; align-items:center; gap:10px; }
    .toolbar .title { font-size:16px; font-weight:700; flex:1; overflow:hidden; text-overflow:ellipsis; white-space:nowrap; } .badge { padding:3px 9px; border-radius:999px; background:#edf4fc; color:#24588f; font-weight:600; }
    .messages { flex:1; overflow:auto; padding:20px 8%; background:linear-gradient(180deg,#fff,#fbfdff); } .empty { color:var(--muted); padding:42px 10px; text-align:center; }
    .message { max-width:76%; padding:12px 14px; border-radius:12px; margin:0 0 14px; white-space:pre-wrap; word-break:break-word; } .message.user { margin-left:auto; background:#216ac3; color:#fff; border-bottom-right-radius:3px; } .message.assistant { background:#eef3f8; color:#17314f; border-bottom-left-radius:3px; }
    .meta { margin:0 0 4px; color:#738297; font-size:12px; } .message.user .meta { color:#deebfa; }
    .composer { border-top:1px solid var(--line); padding:13px; display:flex; gap:10px; align-items:stretch; } .composer textarea { min-height:74px; max-height:180px; } .composer button { width:84px; }
    .hint { padding:0 16px 12px; color:var(--muted); font-size:12px; } .notice { margin:18px auto; max-width:540px; padding:18px; text-align:center; }
    .hidden { display:none!important; } #login { max-width:420px; margin:12vh auto; padding:26px; } #login h2 { margin-top:0; color:var(--navy); } #login p { color:var(--muted); }
    @media (max-width:760px) { .shell { display:block; padding:10px; height:auto; } aside { height:290px; margin-bottom:10px; } main { height:calc(100vh - 382px); min-height:500px; } header { padding:0 16px; } .messages { padding:16px; } .message { max-width:90%; } }
  </style>
</head>
<body>
  <header><h1>研究二｜温暖水平材料生成</h1><span>研究者专用 · 会话自动保存</span></header>
  <section id="login" class="panel">
    <h2>进入材料生成端</h2>
    <p>输入研究者口令后，可新建不同温暖水平的独立对话，并随时下载记录。</p>
    <label for="keyInput">研究者口令</label><input id="keyInput" type="password" autocomplete="current-password" placeholder="RESEARCHER_EXPORT_KEY" />
    <div class="actions"><button id="loginButton">进入</button></div><p id="loginError" class="hidden" style="color:#c52828"></p>
  </section>
  <div id="app" class="shell hidden">
    <aside class="panel">
      <div class="aside-head">
        <strong>新建材料会话</strong>
        <label for="level">AI 温暖水平</label>
        <select id="level"><option value="L1">Level 1：极低温暖</option><option value="L2">Level 2：较低温暖</option><option value="L3" selected>Level 3：中等温暖</option><option value="L4">Level 4：较高温暖</option><option value="L5">Level 5：极高温暖</option></select>
        <label for="title">会话名称（可选）</label><input id="title" maxlength="80" placeholder="例如：情境 A｜第一版" />
        <div class="actions"><button id="createButton">新建会话</button><button id="allExportButton" class="secondary">全部 CSV</button></div>
      </div>
      <div id="conversationList" class="conversation-list"><div class="empty">尚未载入会话。</div></div>
    </aside>
    <main class="panel">
      <div class="toolbar"><span id="conversationTitle" class="title">请选择或新建一个会话</span><span id="levelBadge" class="badge hidden"></span><button id="downloadButton" class="secondary" disabled>下载当前 TXT</button></div>
      <div id="messages" class="messages"><div class="empty">每个新会话都是一段独立上下文；不同会话之间不会共享记忆。</div></div>
      <div id="composer" class="hidden"><textarea id="messageInput" placeholder="输入要让 AI 回应的话。Enter 发送，Shift + Enter 换行。"></textarea><button id="sendButton">发送</button></div>
      <div id="hint" class="hint hidden">温暖水平在创建后锁定；AI 不带任何预设任务背景或知识库。</div>
    </main>
  </div>
  <script>
    const state = { key:'', conversations:[], conversation:null, messages:[], sending:false };
    const $ = id => document.getElementById(id);
    const api = async (path, payload, raw=false) => {
      const response = await fetch(path, { method:'POST', headers:{'content-type':'application/json'}, body:JSON.stringify(Object.assign({key:state.key}, payload || {})) });
      if (raw) { if (!response.ok) { const data=await response.json().catch(()=>({})); throw Error(data.error || '请求失败。'); } return response; }
      const data = await response.json().catch(()=>({})); if (!response.ok) throw Error(data.error || '请求失败。'); return data;
    };
    const escapeName = value => value || '未命名会话';
    const time = value => new Date(value).toLocaleString('zh-CN',{hour12:false});
    const uid = () => (crypto.randomUUID ? crypto.randomUUID() : String(Date.now()) + Math.random());
    function renderList() {
      const box = $('conversationList'); box.innerHTML = '';
      if (!state.conversations.length) { box.innerHTML='<div class="empty">还没有保存的会话。</div>'; return; }
      state.conversations.forEach(item => { const el=document.createElement('div'); el.className='conversation' + (state.conversation && item.id===state.conversation.id ? ' active':''); el.onclick=()=>loadConversation(item.id); const b=document.createElement('b'); b.textContent=escapeName(item.title); const small=document.createElement('small'); small.textContent=item.warmth_level+' · '+time(item.updated_at); el.append(b,small); box.appendChild(el); });
    }
    function renderMessages() {
      const box=$('messages'); box.innerHTML='';
      if (!state.messages.length) { box.innerHTML='<div class="empty">会话已创建。现在发送第一条消息来生成材料。</div>'; return; }
      state.messages.forEach(message => { const wrap=document.createElement('div'); wrap.className='message '+message.role; const meta=document.createElement('div'); meta.className='meta'; meta.textContent=(message.role==='user'?'研究者':'AI')+' · '+time(message.created_at); const content=document.createElement('div'); content.textContent=message.content; wrap.append(meta,content); box.appendChild(wrap); }); box.scrollTop=box.scrollHeight;
    }
    function setConversation(conversation, messages) {
      state.conversation=conversation; state.messages=messages || []; $('conversationTitle').textContent=conversation.title; $('levelBadge').textContent=conversation.warmth_level; $('levelBadge').classList.remove('hidden'); $('downloadButton').disabled=false; $('composer').classList.remove('hidden'); $('hint').classList.remove('hidden'); renderMessages(); renderList(); $('messageInput').focus();
    }
    async function refreshList() { const data=await api('/api/r2/conversations/list'); state.conversations=data.conversations; renderList(); }
    async function loadConversation(id) { try { const data=await api('/api/r2/conversations/load',{conversationId:id}); setConversation(data.conversation,data.messages); } catch(error) { alert(error.message); } }
    async function createConversation() { const button=$('createButton'); button.disabled=true; try { const data=await api('/api/r2/conversations/create',{level:$('level').value,title:$('title').value}); $('title').value=''; await refreshList(); setConversation(data.conversation,data.messages); } catch(error) { alert(error.message); } finally { button.disabled=false; } }
    async function send() { const text=$('messageInput').value.trim(); if (!text || !state.conversation || state.sending) return; state.sending=true; $('sendButton').disabled=true; $('messageInput').disabled=true; try { const data=await api('/api/r2/chat',{conversationId:state.conversation.id,text,requestId:uid()}); $('messageInput').value=''; state.messages=data.messages; state.conversation.updated_at=Date.now(); renderMessages(); await refreshList(); } catch(error) { alert(error.message); } finally { state.sending=false; $('sendButton').disabled=false; $('messageInput').disabled=false; $('messageInput').focus(); } }
    function downloadCurrent() { if (!state.conversation) return; const head='研究二材料对话记录\\n会话：'+state.conversation.title+'\\n温暖水平：'+state.conversation.warmth_level+'\\n创建时间：'+time(state.conversation.created_at)+'\\n\\n'; const body=state.messages.map((m,i)=>'['+(i+1)+'｜'+time(m.created_at)+'｜'+(m.role==='user'?'研究者':'AI')+']\\n'+m.content).join('\\n\\n'); saveFile(head+body, safeName(state.conversation.title||'research2-material')+'.txt','text/plain;charset=utf-8'); }
    function safeName(value) { return value.replace(/[\\\\/:*?"<>|]/g,'_').slice(0,60); }
    function saveFile(content,name,type) { const a=document.createElement('a'); a.href=URL.createObjectURL(new Blob([content],{type})); a.download=name; a.click(); setTimeout(()=>URL.revokeObjectURL(a.href),500); }
    async function exportAll() { try { const response=await api('/api/r2/export',{},true); const blob=await response.blob(); const a=document.createElement('a'); a.href=URL.createObjectURL(blob); a.download='research2-material-chat-records.csv'; a.click(); setTimeout(()=>URL.revokeObjectURL(a.href),500); } catch(error) { alert(error.message); } }
    async function login() { state.key=$('keyInput').value; const error=$('loginError'); error.classList.add('hidden'); try { await refreshList(); localStorage.setItem('r2_material_chat_key',state.key); $('login').classList.add('hidden'); $('app').classList.remove('hidden'); } catch(e) { error.textContent=e.message; error.classList.remove('hidden'); } }
    $('loginButton').onclick=login; $('keyInput').addEventListener('keydown',e=>{if(e.key==='Enter')login();}); $('createButton').onclick=createConversation; $('sendButton').onclick=send; $('downloadButton').onclick=downloadCurrent; $('allExportButton').onclick=exportAll; $('messageInput').addEventListener('keydown',e=>{if(e.key==='Enter'&&!e.shiftKey){e.preventDefault();send();}});
    const remembered=localStorage.getItem('r2_material_chat_key'); if (remembered) $('keyInput').value=remembered;
  </script>
</body></html>`;
