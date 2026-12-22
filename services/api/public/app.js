const app = document.querySelector('#app');
const accountArea = document.querySelector('#account-area');
const unreadBadge = document.querySelector('#unread');
let me = null;
let categories = ['عام'];
let maxUploadBytes = 100 * 1024 * 1024;

const esc = (value) => String(value ?? '').replace(/[&<>"']/g, (c) => ({
  '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;',
}[c]));

function toast(message) {
  const box = document.querySelector('#toast');
  box.textContent = message;
  box.hidden = false;
  setTimeout(() => { box.hidden = true; }, 3600);
}

async function api(path, options = {}) {
  const response = await fetch(path, {
    credentials: 'same-origin',
    headers: options.body ? { 'Content-Type': 'application/json' } : undefined,
    ...options,
    body: options.body ? JSON.stringify(options.body) : undefined,
  });
  const data = await response.json().catch(() => ({}));
  if (!response.ok) throw new Error(data.error?.message || 'حصلت مشكلة، جرب تاني.');
  return data;
}

const initial = (name) => esc(String(name || 'N').trim().charAt(0).toUpperCase() || 'N');
const dateText = (value) => new Intl.DateTimeFormat('ar-EG', { dateStyle: 'medium' }).format(new Date(value));
const durationText = (seconds) => {
  if (!seconds) return '';
  const m = Math.floor(seconds / 60);
  const s = String(seconds % 60).padStart(2, '0');
  return `${m}:${s}`;
};

function videoCard(video) {
  return `<article class="card">
    <a class="thumb" href="#/watch/${video.id}">
      ${video.thumbnailUrl ? `<img src="${video.thumbnailUrl}" alt="">` : '<span class="play">▶</span>'}
      ${video.durationSeconds ? `<span class="duration">${durationText(video.durationSeconds)}</span>` : ''}
    </a>
    <div class="card-body">
      <a class="avatar" href="#/channel/${encodeURIComponent(video.channel?.username || '')}">${initial(video.channel?.displayName)}</a>
      <div>
        <h3><a href="#/watch/${video.id}">${esc(video.title)}</a></h3>
        <div class="muted small">
          <a href="#/channel/${encodeURIComponent(video.channel?.username || '')}">${esc(video.channel?.displayName || '')}</a><br>
          ${video.views} مشاهدة · ${dateText(video.createdAt)} · ${esc(video.category)}
        </div>
      </div>
    </div>
  </article>`;
}

const grid = (videos, emptyText) => videos.length
  ? `<section class="grid">${videos.map(videoCard).join('')}</section>`
  : `<div class="empty"><h2>لسه فاضي هنا</h2><p>${esc(emptyText)}</p><a class="btn accent" href="#/upload">ارفع أول فيديو</a></div>`;

async function refreshMe() {
  const data = await api('/api/web/auth/me');
  me = data.user;
  categories = data.categories || categories;
  maxUploadBytes = data.maxUploadBytes || maxUploadBytes;
  accountArea.innerHTML = me
    ? `<a class="avatar" title="${esc(me.displayName)}" href="#/channel/${encodeURIComponent(me.username)}">${initial(me.displayName)}</a>`
    : '<a class="btn primary" href="#/login">دخول</a>';
  if (me) {
    const notes = await api('/api/web/notifications').catch(() => ({ unread: 0 }));
    unreadBadge.hidden = !notes.unread;
    unreadBadge.textContent = notes.unread;
  } else {
    unreadBadge.hidden = true;
  }
}

function requireLogin() {
  if (me) return true;
  location.hash = '#/login';
  toast('سجل دخولك الأول.');
  return false;
}

async function home(params) {
  const category = params.get('category') || 'الكل';
  const q = params.get('q') || '';
  const query = new URLSearchParams();
  if (q) query.set('q', q);
  if (category !== 'الكل') query.set('category', category);
  const { items } = await api(`/api/web/videos?${query}`);
  app.innerHTML = `
    ${q ? `<h1>نتائج البحث عن «${esc(q)}»</h1>` : `
      <section class="banner">
        <h1>NEX</h1>
        <p class="muted">فيديوهاتنا إحنا، من غير زحمة ملايين. ارفع، اتفرج، وشارك صحابك.</p>
        <a class="btn accent" href="#/upload">ارفع فيديو</a>
        <a class="btn" href="#/shorts">اتفرج على Shorts</a>
      </section>`}
    <nav class="chips">${['الكل', ...categories].map((c) =>
      `<button class="chip ${c === category ? 'active' : ''}" data-category="${esc(c)}">${esc(c)}</button>`).join('')}
    </nav>
    ${grid(items, q ? 'مفيش فيديو مطابق للبحث ده.' : 'أول فيديو هيظهر هنا.')}
  `;
  app.querySelectorAll('[data-category]').forEach((button) => {
    button.onclick = () => {
      location.hash = `#/?category=${encodeURIComponent(button.dataset.category)}`;
    };
  });
}

async function watch(videoId) {
  const { item, comments, related } = await api(`/api/web/videos/${videoId}`);
  const mine = me && item.channel?.id === me.id;
  app.innerHTML = `<section class="watch-layout">
    <div>
      <video class="player ${item.isShort ? 'short' : ''}" src="${item.playbackUrl}"
        ${item.thumbnailUrl ? `poster="${item.thumbnailUrl}"` : ''} controls autoplay playsinline></video>
      <h1>${esc(item.title)}</h1>
      <div class="channel-row">
        <a class="avatar" href="#/channel/${encodeURIComponent(item.channel.username)}">${initial(item.channel.displayName)}</a>
        <div class="grow">
          <strong><a href="#/channel/${encodeURIComponent(item.channel.username)}">${esc(item.channel.displayName)}</a></strong>
          <div class="muted small">${item.subscriberCount} مشترك</div>
        </div>
        ${mine ? '<a class="btn" href="#/studio">استوديو قناتي</a>' : `
          <button id="subscribe" class="btn ${item.subscribed ? '' : 'primary'}">
            ${item.subscribed ? 'مشترك ✓' : 'اشترك'}
          </button>`}
      </div>
      <div class="actions">
        <button id="like" class="btn">${item.liked ? '♥' : '♡'} <span>${item.likeCount}</span></button>
        <button id="save" class="btn">${item.saved ? 'محفوظ ✓' : 'مشاهدة لاحقاً'}</button>
        <button id="playlist" class="btn">أضف لقائمة</button>
        <button id="share" class="btn">مشاركة</button>
        ${mine ? '<button id="delete" class="btn danger">حذف الفيديو</button>' : '<button id="report" class="btn">بلاغ</button>'}
      </div>
      <section class="panel">
        <strong>${item.views} مشاهدة · ${dateText(item.createdAt)} · ${esc(item.category)}</strong>
        <p>${esc(item.description || 'من غير وصف.').replaceAll('\n', '<br>')}</p>
      </section>
      <h2>${comments.length} تعليق</h2>
      ${me ? `<form id="comment-form" class="form">
        <label>اكتب تعليق<textarea name="body" maxlength="2000" required placeholder="قول رأيك..."></textarea></label>
        <button class="btn primary">انشر التعليق</button>
      </form>` : '<p><a class="btn primary" href="#/login">سجل دخولك عشان تعلق</a></p>'}
      <section>${comments.map((comment) => `
        <article class="comment">
          <span class="avatar">${initial(comment.author?.displayName)}</span>
          <div><strong>${esc(comment.author?.displayName || 'مستخدم')}</strong>
          <span class="muted small"> · ${dateText(comment.createdAt)}</span>
          <p>${esc(comment.body)}</p></div>
        </article>`).join('') || '<p class="muted">لسه مفيش تعليقات.</p>'}
      </section>
    </div>
    <aside><h2>فيديوهات تانية</h2>${related.length
      ? related.map(videoCard).join('')
      : '<p class="muted">لسه مفيش فيديوهات تانية.</p>'}</aside>
  </section>`;

  const reload = () => watch(videoId);
  const like = app.querySelector('#like');
  like.onclick = async () => {
    if (!requireLogin()) return;
    const result = await api(`/api/web/videos/${videoId}/like`, { method: 'POST' });
    like.innerHTML = `${result.liked ? '♥' : '♡'} <span>${result.likeCount}</span>`;
  };
  app.querySelector('#save').onclick = async (event) => {
    if (!requireLogin()) return;
    const result = await api(`/api/web/videos/${videoId}/watch-later`, { method: 'POST' });
    event.currentTarget.textContent = result.saved ? 'محفوظ ✓' : 'مشاهدة لاحقاً';
  };
  app.querySelector('#share').onclick = async () => {
    const shareData = { title: item.title, text: `اتفرج على «${item.title}» على NEX`, url: location.href };
    if (navigator.share) await navigator.share(shareData).catch(() => {});
    else {
      await navigator.clipboard.writeText(location.href);
      toast('الرابط اتنسخ.');
    }
  };
  app.querySelector('#playlist').onclick = async () => {
    if (!requireLogin()) return;
    const library = await api('/api/web/library');
    let playlist = library.playlists[0];
    if (!playlist) {
      const title = prompt('اسم قائمة التشغيل الجديدة');
      if (!title) return;
      playlist = (await api('/api/web/playlists', { method: 'POST', body: { title } })).playlist;
    }
    const result = await api(`/api/web/playlists/${playlist.id}/videos`, {
      method: 'POST', body: { videoId },
    });
    toast(result.added ? `اتضاف لقائمة «${playlist.title}».` : 'اتشال من القائمة.');
  };
  const subscribe = app.querySelector('#subscribe');
  if (subscribe) subscribe.onclick = async () => {
    if (!requireLogin()) return;
    await api(`/api/web/channels/${item.channel.id}/subscribe`, { method: 'POST' });
    reload();
  };
  const report = app.querySelector('#report');
  if (report) report.onclick = async () => {
    if (!requireLogin()) return;
    const reason = prompt('سبب البلاغ؟');
    if (!reason) return;
    await api(`/api/web/videos/${videoId}/report`, { method: 'POST', body: { reason } });
    toast('البلاغ وصل، شكراً.');
  };
  const remove = app.querySelector('#delete');
  if (remove) remove.onclick = async () => {
    if (!confirm('تحذف الفيديو ده نهائياً؟')) return;
    await api(`/api/web/videos/${videoId}`, { method: 'DELETE' });
    toast('الفيديو اتحذف.');
    location.hash = '#/studio';
  };
  const form = app.querySelector('#comment-form');
  if (form) form.onsubmit = async (event) => {
    event.preventDefault();
    await api(`/api/web/videos/${videoId}/comments`, {
      method: 'POST', body: { body: new FormData(form).get('body') },
    });
    reload();
  };
}

async function channel(username) {
  const { channel: info, videos } = await api(`/api/web/channels/${encodeURIComponent(username)}`);
  app.innerHTML = `
    <section class="banner">
      <span class="avatar" style="width:84px;height:84px;font-size:38px">${initial(info.displayName)}</span>
      <h1>${esc(info.displayName)}</h1>
      <p class="muted">@${esc(info.username)} · ${info.subscriberCount} مشترك · ${videos.length} فيديو</p>
      <p>${esc(info.bio || '')}</p>
      ${info.isMine
        ? '<a class="btn accent" href="#/upload">ارفع فيديو</a> <a class="btn" href="#/studio">الاستوديو</a>'
        : `<button id="subscribe" class="btn ${info.subscribed ? '' : 'primary'}">${info.subscribed ? 'مشترك ✓' : 'اشترك'}</button>`}
    </section>
    <h2>فيديوهات القناة</h2>
    ${grid(videos, 'القناة دي لسه ما رفعتش فيديوهات.')}
  `;
  const button = app.querySelector('#subscribe');
  if (button) button.onclick = async () => {
    if (!requireLogin()) return;
    await api(`/api/web/channels/${info.id}/subscribe`, { method: 'POST' });
    channel(username);
  };
}

async function shorts() {
  const { items } = await api('/api/web/videos?shorts=1');
  if (!items.length) {
    app.innerHTML = `<h1>Shorts</h1>${grid([], 'ارفع فيديو عمودي قصير وهيظهر هنا بتمرير عمودي.')}`;
    return;
  }
  app.innerHTML = `<section class="shorts">${items.map((video) => `
    <article class="short-item">
      <video src="${video.playbackUrl}" ${video.thumbnailUrl ? `poster="${video.thumbnailUrl}"` : ''}
        controls loop playsinline preload="metadata"></video>
      <div class="short-meta">
        <strong>@${esc(video.channel.username)}</strong>
        <h3><a href="#/watch/${video.id}">${esc(video.title)}</a></h3>
        <span>${video.views} مشاهدة · ♥ ${video.likeCount}</span>
      </div>
    </article>`).join('')}</section>`;
  const observer = new IntersectionObserver((entries) => {
    for (const entry of entries) {
      const video = entry.target.querySelector('video');
      if (entry.isIntersecting) video.play().catch(() => {});
      else video.pause();
    }
  }, { threshold: 0.65 });
  app.querySelectorAll('.short-item').forEach((item) => observer.observe(item));
}

function authPage(mode) {
  const register = mode === 'register';
  app.innerHTML = `<section class="panel" style="max-width:560px;margin:auto">
    <h1>${register ? 'اعمل حسابك على NEX' : 'أهلاً بيك تاني'}</h1>
    <form id="auth-form" class="form">
      ${register ? '<label>اسم المستخدم<input name="username" required minlength="3" maxlength="30" autocomplete="username"></label>' : ''}
      <label>البريد الإلكتروني<input name="email" type="email" required autocomplete="email"></label>
      <label>كلمة السر<input name="password" type="password" required minlength="8" autocomplete="${register ? 'new-password' : 'current-password'}"></label>
      <button class="btn accent">${register ? 'اعمل الحساب' : 'سجل الدخول'}</button>
    </form>
    <p class="muted">${register
      ? 'عندك حساب؟ <a href="#/login"><strong>سجل دخولك</strong></a>'
      : 'لسه جديد؟ <a href="#/register"><strong>اعمل حساب</strong></a>'}</p>
  </section>`;
  app.querySelector('#auth-form').onsubmit = async (event) => {
    event.preventDefault();
    const body = Object.fromEntries(new FormData(event.currentTarget));
    try {
      await api(`/api/web/auth/${register ? 'register' : 'login'}`, { method: 'POST', body });
      await refreshMe();
      toast(register ? 'حسابك اتعمل، أهلاً بيك في NEX.' : 'تم تسجيل الدخول.');
      location.hash = '#/';
    } catch (error) { toast(error.message); }
  };
}

function videoMeta(file) {
  return new Promise((resolve) => {
    const video = document.createElement('video');
    video.preload = 'metadata';
    video.muted = true;
    video.playsInline = true;
    video.src = URL.createObjectURL(file);
    video.onloadedmetadata = () => {
      const meta = {
        duration: Math.round(video.duration || 0),
        vertical: video.videoHeight > video.videoWidth,
      };
      video.currentTime = Math.min(1, Math.max(0, (video.duration || 2) / 2));
      video.onseeked = () => {
        try {
          const canvas = document.createElement('canvas');
          canvas.width = Math.min(640, video.videoWidth || 640);
          canvas.height = Math.round(canvas.width * (video.videoHeight / video.videoWidth || 9 / 16));
          canvas.getContext('2d').drawImage(video, 0, 0, canvas.width, canvas.height);
          canvas.toBlob((blob) => resolve({ ...meta, thumbnail: blob }), 'image/jpeg', 0.82);
        } catch { resolve({ ...meta, thumbnail: null }); }
      };
      setTimeout(() => resolve({ ...meta, thumbnail: null }), 2500);
    };
    video.onerror = () => resolve({ duration: 0, vertical: false, thumbnail: null });
  });
}

function uploadPage() {
  if (!requireLogin()) return;
  const maxMb = Math.round(maxUploadBytes / 1024 / 1024);
  app.innerHTML = `<h1>ارفع فيديو على NEX</h1>
    <p class="muted">MP4 أو WebM أو MOV، لحد ${maxMb} ميجا. الفيديو العمودي القصير هيظهر في Shorts تلقائياً.</p>
    <form id="upload-form" class="form">
      <label>ملف الفيديو<input name="file" type="file" accept="video/mp4,video/webm,video/quicktime" required></label>
      <label>العنوان<input name="title" required maxlength="120"></label>
      <label>الوصف<textarea name="description" maxlength="5000"></textarea></label>
      <label>التصنيف<select name="category">${categories.map((c) => `<option>${esc(c)}</option>`).join('')}</select></label>
      <progress id="progress" value="0" max="100" hidden></progress>
      <button class="btn accent">انشر الفيديو</button>
    </form>`;
  app.querySelector('#upload-form').onsubmit = async (event) => {
    event.preventDefault();
    const form = event.currentTarget;
    const data = new FormData(form);
    const file = data.get('file');
    if (file.size > maxUploadBytes) return toast(`الفيديو أكبر من ${maxMb} ميجا.`);
    const meta = await videoMeta(file);
    const query = new URLSearchParams({
      title: data.get('title'), description: data.get('description'),
      category: data.get('category'), duration: meta.duration,
      vertical: meta.vertical ? '1' : '0',
      isShort: meta.vertical && meta.duration <= 60 ? '1' : '0',
    });
    const progress = app.querySelector('#progress');
    const button = form.querySelector('button');
    progress.hidden = false;
    button.disabled = true;
    try {
      const item = await new Promise((resolve, reject) => {
        const xhr = new XMLHttpRequest();
        xhr.open('POST', `/api/web/videos?${query}`);
        xhr.setRequestHeader('Content-Type', file.type || 'application/octet-stream');
        xhr.upload.onprogress = (e) => {
          if (e.lengthComputable) progress.value = Math.round(e.loaded / e.total * 100);
        };
        xhr.onload = () => {
          const body = JSON.parse(xhr.responseText || '{}');
          if (xhr.status >= 200 && xhr.status < 300) resolve(body.item);
          else reject(new Error(body.error?.message || 'الرفع فشل.'));
        };
        xhr.onerror = () => reject(new Error('الرفع فشل، شوف اتصالك.'));
        xhr.send(file);
      });
      if (meta.thumbnail) {
        await fetch(`/api/web/videos/${item.id}/thumbnail`, {
          method: 'POST', credentials: 'same-origin',
          headers: { 'Content-Type': 'image/jpeg' }, body: meta.thumbnail,
        }).catch(() => {});
      }
      toast('الفيديو اتنشر.');
      location.hash = `#/watch/${item.id}`;
    } catch (error) {
      toast(error.message);
      button.disabled = false;
    }
  };
}

async function subscriptionsPage() {
  if (!requireLogin()) return;
  const { channels, videos } = await api('/api/web/subscriptions/feed');
  app.innerHTML = `<h1>الاشتراكات</h1>
    <nav class="chips">${channels.map((c) =>
      `<a class="chip" href="#/channel/${encodeURIComponent(c.username)}">${esc(c.displayName)}</a>`).join('') || '<span class="muted">لسه ما اشتركتش في قنوات.</span>'}
    </nav>
    ${grid(videos, 'اشترك في قناة صحابك وفيديوهاتهم هتظهر هنا.')}`;
}

async function libraryPage() {
  if (!requireLogin()) return;
  const data = await api('/api/web/library');
  app.innerHTML = `<h1>المكتبة</h1>
    <form id="playlist-form" class="form">
      <label>قائمة تشغيل جديدة<input name="title" required maxlength="80"></label>
      <button class="btn primary">اعمل القائمة</button>
    </form>
    ${data.playlists.map((playlist) => `
      <h2>${esc(playlist.title)}
        <button class="btn danger" data-delete-playlist="${playlist.id}">حذف القائمة</button>
      </h2>
      ${grid(playlist.videos, 'القائمة فاضية، افتح فيديو ودوس «أضف لقائمة».')}`).join('')}
    <h2>مشاهدة لاحقاً</h2>${grid(data.watchLater, 'ما حفظتش فيديوهات لسه.')}
    <h2>الفيديوهات اللي عجبتك</h2>${grid(data.liked, 'اعمل لايك لفيديو وهيظهر هنا.')}
    <h2>سجل المشاهدة <button id="clear-history" class="btn">امسح السجل</button></h2>
    ${grid(data.history, 'سجل المشاهدة فاضي.')}`;
  app.querySelector('#playlist-form').onsubmit = async (event) => {
    event.preventDefault();
    await api('/api/web/playlists', {
      method: 'POST', body: { title: new FormData(event.currentTarget).get('title') },
    });
    libraryPage();
  };
  app.querySelectorAll('[data-delete-playlist]').forEach((button) => {
    button.onclick = async () => {
      await api(`/api/web/playlists/${button.dataset.deletePlaylist}`, { method: 'DELETE' });
      libraryPage();
    };
  });
  app.querySelector('#clear-history').onclick = async () => {
    await api('/api/web/library/history', { method: 'DELETE' });
    libraryPage();
  };
}

async function notificationsPage() {
  if (!requireLogin()) return;
  const { items } = await api('/api/web/notifications');
  app.innerHTML = `<h1>الإشعارات</h1>
    ${items.length ? items.map((item) => `
      <article class="list-row">
        <span class="avatar">${item.read ? '✓' : '🔔'}</span>
        <div>${item.videoId ? `<a href="#/watch/${item.videoId}">${esc(item.text)}</a>` : esc(item.text)}
        <div class="muted small">${dateText(item.createdAt)}</div></div>
      </article>`).join('') : '<div class="empty">مفيش إشعارات لسه.</div>'}`;
  await api('/api/web/notifications/read', { method: 'POST' });
  refreshMe();
}

async function studioPage() {
  if (!requireLogin()) return;
  const { stats, videos, reports } = await api('/api/web/studio');
  app.innerHTML = `<h1>استوديو قناتي</h1>
    <section class="stats">
      ${[['فيديو', stats.videos], ['مشاهدة', stats.views], ['لايك', stats.likes],
        ['تعليق', stats.comments], ['مشترك', stats.subscribers], ['بلاغ مفتوح', stats.openReports]]
        .map(([label, value]) => `<div class="stat"><strong>${value}</strong>${label}</div>`).join('')}
    </section>
    <div class="actions"><a class="btn accent" href="#/upload">ارفع فيديو جديد</a></div>
    <h2>فيديوهاتي</h2>
    ${videos.length ? videos.map((video) => `
      <article class="list-row">
        ${video.thumbnailUrl ? `<img src="${video.thumbnailUrl}" alt="">` : '<span class="avatar">▶</span>'}
        <div style="flex:1"><strong><a href="#/watch/${video.id}">${esc(video.title)}</a></strong>
          <div class="muted small">${video.views} مشاهدة · ♥ ${video.likeCount} · ${video.commentCount} تعليق</div>
        </div>
        <button class="btn" data-edit="${video.id}">عدّل</button>
        <button class="btn danger" data-delete="${video.id}">احذف</button>
      </article>`).join('') : grid([], 'ارفع أول فيديو لقناتك.')}
    ${reports.length ? `<h2>بلاغات على فيديوهاتي</h2>${reports.map((report) =>
      `<article class="panel"><strong>${esc(report.status)}</strong><p>${esc(report.reason)}</p></article>`).join('')}` : ''}`;
  app.querySelectorAll('[data-delete]').forEach((button) => {
    button.onclick = async () => {
      if (!confirm('تحذف الفيديو نهائياً؟')) return;
      await api(`/api/web/videos/${button.dataset.delete}`, { method: 'DELETE' });
      studioPage();
    };
  });
  app.querySelectorAll('[data-edit]').forEach((button) => {
    button.onclick = async () => {
      const video = videos.find((v) => v.id === button.dataset.edit);
      const title = prompt('عنوان الفيديو', video.title);
      if (!title) return;
      const description = prompt('وصف الفيديو', video.description || '') ?? video.description;
      await api(`/api/web/videos/${video.id}`, {
        method: 'PATCH', body: { title, description, category: video.category },
      });
      studioPage();
    };
  });
}

function settingsPage() {
  if (!requireLogin()) return;
  app.innerHTML = `<h1>الإعدادات</h1>
    <form id="profile-form" class="form">
      <label>اسم القناة<input name="displayName" required maxlength="50" value="${esc(me.displayName)}"></label>
      <label>وصف القناة<textarea name="bio" maxlength="500">${esc(me.bio || '')}</textarea></label>
      <button class="btn primary">احفظ</button>
    </form>
    <h2>تغيير كلمة السر</h2>
    <form id="password-form" class="form">
      <label>كلمة السر الحالية<input name="currentPassword" type="password" required></label>
      <label>كلمة السر الجديدة<input name="newPassword" type="password" required minlength="8"></label>
      <button class="btn">غيّر كلمة السر</button>
    </form>
    <h2>الحساب</h2>
    <p class="muted">@${esc(me.username)} · ${esc(me.email)}</p>
    <button id="logout" class="btn danger">تسجيل الخروج</button>`;
  app.querySelector('#profile-form').onsubmit = async (event) => {
    event.preventDefault();
    const body = Object.fromEntries(new FormData(event.currentTarget));
    const result = await api('/api/web/auth/me', { method: 'PATCH', body });
    me = result.user;
    await refreshMe();
    toast('الإعدادات اتحفظت.');
  };
  app.querySelector('#password-form').onsubmit = async (event) => {
    event.preventDefault();
    try {
      await api('/api/web/auth/change-password', {
        method: 'POST', body: Object.fromEntries(new FormData(event.currentTarget)),
      });
      toast('كلمة السر اتغيرت.');
      event.currentTarget.reset();
    } catch (error) { toast(error.message); }
  };
  app.querySelector('#logout').onclick = async () => {
    await api('/api/web/auth/logout', { method: 'POST' });
    await refreshMe();
    location.hash = '#/';
  };
}


async function agentPage() {
  if (!requireLogin()) return;
  const status = await api('/api/web/agent/status');
  const history = [];
  app.innerHTML = `
    <section class="agent-shell">
      <div class="agent-heading">
        <div><p class="muted small">NEX INTELLIGENCE</p><h1>وكيل NEX</h1>
          <p class="muted">مساعدك للعمل على GitHub وTermux.</p></div>
        <span class="agent-state">${status.aiConfigured ? 'الذكاء مُعدّ' : 'الذكاء يحتاج مفتاحًا وموديلًا'}</span>
      </div>
      <div class="agent-connections">
        <div class="agent-connection"><strong>GitHub</strong><span>${status.connections.github ? 'متصل — قراءة المستودعات فقط' : 'غير مربوط — أضف NEX_GITHUB_TOKEN للسيرفر'}</span>
          <button class="btn" id="agent-repos" ${status.connections.github ? '' : 'disabled'}>عرض مستودعاتي</button></div>
        <div class="agent-connection"><strong>Termux</strong><span>غير مربوط — يحتاج تثبيت عميل آمن على الهاتف</span></div>
      </div>
      <div id="agent-repo-list" class="agent-repo-list" hidden></div>
      <div id="agent-messages" class="agent-messages"><div class="agent-welcome"><strong>أهلًا، أنا NEX.</strong><p>اكتب المهمة التي تريد تنفيذها. سأوضح لك ما أستطيع فعله وما يحتاج ربطًا أو موافقة.</p></div></div>
      <form id="agent-form" class="agent-compose">
        <textarea id="agent-input" maxlength="12000" rows="2" placeholder="اكتب طلبك إلى NEX..." required></textarea>
        <button class="btn accent" type="submit">إرسال</button>
      </form>
      <p class="muted small" id="agent-note">GitHub: عرض المستودعات فقط حاليًا. تعديل الملفات وTermux غير مفعّلين بعد.</p>
    </section>`;
  const messages = app.querySelector('#agent-messages');
  const form = app.querySelector('#agent-form');
  const input = app.querySelector('#agent-input');
  app.querySelector('#agent-repos').onclick = async (event) => {
    const button = event.currentTarget;
    const target = app.querySelector('#agent-repo-list');
    button.disabled = true;
    button.textContent = 'بيحمّل...';
    try {
      const data = await api('/api/web/agent/github/repositories');
      target.hidden = false;
      target.innerHTML = data.repositories.length
        ? `<h3>مستودعات GitHub</h3><ul>${data.repositories.map((repo) => `<li><a href="${esc(repo.url)}" target="_blank" rel="noopener noreferrer">${esc(repo.name)}</a> <span class="muted small">${repo.private ? 'خاص' : 'عام'}</span></li>`).join('')}</ul>`
        : '<p class="muted">مفيش مستودعات ظاهرة للمفتاح ده.</p>';
    } catch (error) {
      target.hidden = false;
      target.textContent = error.message;
    } finally {
      button.disabled = false;
      button.textContent = 'عرض مستودعاتي';
    }
  };
  form.onsubmit = async (event) => {
    event.preventDefault();
    const message = input.value.trim();
    if (!message) return;
    history.push({ role: 'user', content: message });
    messages.insertAdjacentHTML('beforeend', `<div class="agent-message user"><strong>أنت</strong><p>${esc(message)}</p></div>`);
    input.value = '';
    const button = form.querySelector('button');
    button.disabled = true;
    button.textContent = 'يفكر...';
    try {
      const result = await api('/api/web/agent/chat', { method: 'POST', body: { message, history: history.slice(0, -1) } });
      history.push({ role: 'assistant', content: result.reply });
      messages.insertAdjacentHTML('beforeend', `<div class="agent-message"><strong>NEX</strong><p>${esc(result.reply)}</p></div>`);
    } catch (error) {
      messages.insertAdjacentHTML('beforeend', `<div class="agent-message error"><strong>تنبيه</strong><p>${esc(error.message)}</p></div>`);
    } finally {
      button.disabled = false;
      button.textContent = 'إرسال';
      messages.scrollTop = messages.scrollHeight;
      input.focus();
    }
  };
}

async function route() {
  const raw = location.hash.replace(/^#/, '') || '/';
  const [path, query = ''] = raw.split('?');
  const params = new URLSearchParams(query);
  app.innerHTML = '<p class="muted">بيحمّل...</p>';
  try {
    if (path === '/' || path === '') await home(params);
    else if (path.startsWith('/watch/')) await watch(decodeURIComponent(path.slice(7)));
    else if (path.startsWith('/channel/')) await channel(decodeURIComponent(path.slice(9)));
    else if (path === '/shorts') await shorts();
    else if (path === '/subscriptions') await subscriptionsPage();
    else if (path === '/library') await libraryPage();
    else if (path === '/notifications') await notificationsPage();
    else if (path === '/studio') await studioPage();
    else if (path === '/agent') await agentPage();
    else if (path === '/settings') settingsPage();
    else if (path === '/upload') uploadPage();
    else if (path === '/login') authPage('login');
    else if (path === '/register') authPage('register');
    else app.innerHTML = '<div class="empty"><h1>الصفحة دي مش موجودة</h1><a class="btn" href="#/">ارجع للرئيسية</a></div>';
  } catch (error) {
    app.innerHTML = `<div class="empty"><h1>حصلت مشكلة</h1><p>${esc(error.message)}</p>
      <button class="btn" onclick="location.reload()">حاول تاني</button></div>`;
  }
  window.scrollTo(0, 0);
}

document.querySelector('#search-form').onsubmit = (event) => {
  event.preventDefault();
  const q = document.querySelector('#search-input').value.trim();
  if (q) location.hash = `#/?q=${encodeURIComponent(q)}`;
};

window.addEventListener('hashchange', route);
refreshMe().then(route).catch(route);

document.querySelector('#search-toggle').onclick = () => {
  const form = document.querySelector('#search-form');
  form.classList.toggle('mobile-open');
  if (form.classList.contains('mobile-open')) document.querySelector('#search-input').focus();
};
