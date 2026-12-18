const $ = (selector) => document.querySelector(selector);
const conversationEl = $('#conversation');
const welcomeEl = $('#welcome');
const messageList = $('#message-list');
const input = $('#message-input');
const sendButton = $('#send-button');
const form = $('#chat-form');
const historyList = $('#history-list');
const STORE_KEY = 'nex.ai.conversations.v1';
let conversations = loadConversations();
let activeId = null;
let busy = false;

function loadConversations() {
  try {
    const value = JSON.parse(localStorage.getItem(STORE_KEY) || '[]');
    return Array.isArray(value) ? value.slice(0, 60) : [];
  } catch { return []; }
}
function persist() {
  try { localStorage.setItem(STORE_KEY, JSON.stringify(conversations.slice(0, 60))); }
  catch { toast('مساحة التخزين في المتصفح ممتلئة.'); }
}
function makeId() { return `c_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`; }
function currentConversation() { return conversations.find((item) => item.id === activeId); }
function toast(message) {
  const box = $('#toast');
  box.textContent = message;
  box.hidden = false;
  clearTimeout(toast.timer);
  toast.timer = setTimeout(() => { box.hidden = true; }, 3200);
}
function escapeHtml(value) {
  return String(value ?? '').replace(/[&<>"']/g, (char) => ({
    '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;',
  })[char]);
}
function formatAnswer(value) {
  const safe = escapeHtml(value);
  const chunks = safe.split(/```/);
  return chunks.map((chunk, index) => {
    if (index % 2 === 1) {
      const firstBreak = chunk.indexOf('\n');
      const code = firstBreak >= 0 ? chunk.slice(firstBreak + 1) : chunk;
      return `<pre><code>${code.trim()}</code></pre>`;
    }
    return chunk.split(/\n{2,}/).map((paragraph) => {
      const inline = paragraph.replace(/`([^`]+)`/g, '<code>$1</code>').replace(/\n/g, '<br>');
      return inline.trim() ? `<p>${inline}</p>` : '';
    }).join('');
  }).join('');
}
function renderHistory() {
  historyList.innerHTML = conversations.map((item) => `
    <button class="history-item ${item.id === activeId ? 'selected' : ''}" data-id="${escapeHtml(item.id)}" title="${escapeHtml(item.title)}">${escapeHtml(item.title)}</button>
  `).join('');
  historyList.querySelectorAll('[data-id]').forEach((button) => {
    button.addEventListener('click', () => openConversation(button.dataset.id));
  });
}
function renderMessages() {
  const conversation = currentConversation();
  const messages = conversation?.messages || [];
  welcomeEl.hidden = messages.length > 0;
  messageList.innerHTML = messages.map((message) => message.role === 'user'
    ? `<article class="message user"><div class="message-avatar">أنت</div><div class="message-content">${escapeHtml(message.content)}</div></article>`
    : `<article class="message assistant"><div class="message-avatar">✳</div><div class="message-content">${formatAnswer(message.content)}<div class="message-meta">NEX AI</div></div></article>`
  ).join('');
  $('#current-title').textContent = conversation?.title || 'محادثة جديدة';
  renderHistory();
  conversationEl.scrollTop = conversationEl.scrollHeight;
}
function newConversation() {
  activeId = null;
  messageList.innerHTML = '';
  welcomeEl.hidden = false;
  $('#current-title').textContent = 'محادثة جديدة';
  renderHistory();
  input.focus();
  closeSidebar();
}
function openConversation(id) {
  if (!conversations.some((item) => item.id === id)) return;
  activeId = id;
  renderMessages();
  closeSidebar();
}
function ensureConversation(firstMessage) {
  let conversation = currentConversation();
  if (!conversation) {
    conversation = { id: makeId(), title: firstMessage.slice(0, 42), messages: [], updatedAt: Date.now() };
    conversations.unshift(conversation);
    activeId = conversation.id;
  }
  return conversation;
}
function addTyping() {
  const node = document.createElement('article');
  node.className = 'message assistant';
  node.id = 'typing-indicator';
  node.innerHTML = '<div class="message-avatar">✳</div><div class="message-content"><div class="typing"><span></span><span></span><span></span></div></div>';
  messageList.append(node);
  conversationEl.scrollTop = conversationEl.scrollHeight;
}
async function sendMessage(text) {
  const content = text.trim();
  if (!content || busy) return;
  const conversation = ensureConversation(content);
  conversation.messages.push({ role: 'user', content });
  conversation.updatedAt = Date.now();
  if (conversation.messages.length === 1) conversation.title = content.slice(0, 42);
  input.value = '';
  input.style.height = 'auto';
  busy = true;
  sendButton.disabled = true;
  renderMessages();
  addTyping();
  persist();
  try {
    const response = await fetch('/api/ai/chat', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ messages: conversation.messages.slice(-24).map(({ role, content: text }) => ({ role, content: text })) }),
    });
    const data = await response.json().catch(() => ({}));
    if (!response.ok) throw new Error(data.error?.message || 'تعذر إرسال الرسالة.');
    conversation.messages.push(data.message);
    conversation.updatedAt = Date.now();
    persist();
  } catch (error) {
    conversation.messages.push({ role: 'assistant', content: `تعذر إكمال الطلب: ${error.message}` });
    toast(error.message);
  } finally {
    busy = false;
    sendButton.disabled = false;
    renderMessages();
    input.focus();
  }
}
function openSidebar() {
  $('#sidebar').classList.add('open');
  $('#sidebar-scrim').classList.add('show');
}
function closeSidebar() {
  $('#sidebar').classList.remove('open');
  $('#sidebar-scrim').classList.remove('show');
}
async function checkStatus() {
  const pill = $('.status-pill');
  try {
    const response = await fetch('/api/ai/status');
    const data = await response.json();
    if (data.configured) {
      pill.classList.add('ready');
      $('#service-status').textContent = 'الخدمة متصلة';
    } else {
      pill.classList.add('error');
      $('#service-status').textContent = 'بانتظار الإعداد';
    }
  } catch {
    pill.classList.add('error');
    $('#service-status').textContent = 'غير متاح';
  }
}

form.addEventListener('submit', (event) => {
  event.preventDefault();
  sendMessage(input.value);
});
input.addEventListener('input', () => {
  input.style.height = 'auto';
  input.style.height = `${Math.min(input.scrollHeight, 180)}px`;
});
input.addEventListener('keydown', (event) => {
  if (event.key === 'Enter' && !event.shiftKey) {
    event.preventDefault();
    form.requestSubmit();
  }
});
$('#new-chat').addEventListener('click', newConversation);
$('#clear-history').addEventListener('click', () => {
  if (!conversations.length) return;
  if (!confirm('هل تريد مسح كل المحادثات المحفوظة على هذا الجهاز؟')) return;
  conversations = [];
  activeId = null;
  persist();
  newConversation();
});
$('#open-sidebar').addEventListener('click', openSidebar);
$('#close-sidebar').addEventListener('click', closeSidebar);
$('#sidebar-scrim').addEventListener('click', closeSidebar);
$('#nav-chat').addEventListener('click', newConversation);
$('#nav-explore').addEventListener('click', () => toast('مساحة الاستكشاف قيد التطوير.'));
$('#about-button').addEventListener('click', () => toast('NEX — مساعد ذكي قيد التطوير.'));
$('#theme-button').addEventListener('click', () => {
  document.body.classList.toggle('dark');
  try { localStorage.setItem('nex.ai.theme', document.body.classList.contains('dark') ? 'dark' : 'light'); } catch {}
});
try {
  if (localStorage.getItem('nex.ai.theme') === 'dark') document.body.classList.add('dark');
} catch {}
document.querySelectorAll('[data-prompt]').forEach((button) => {
  button.addEventListener('click', () => {
    input.value = button.dataset.prompt;
    input.focus();
    input.style.height = 'auto';
    input.style.height = `${Math.min(input.scrollHeight, 180)}px`;
  });
});
renderHistory();
renderMessages();
checkStatus();
