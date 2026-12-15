const $ = (s, el = document) => el.querySelector(s);
const $$ = (s, el = document) => [...el.querySelectorAll(s)];
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const num = n => n == null || n === '' ? '—' : Number(n).toLocaleString('ja-JP');
const man = n => n >= 10000 ? (n / 10000).toFixed(n >= 100000 ? 0 : 1).replace(/\.0$/, '') + '万' : num(n);
const state = { items: [], stages: {}, campaigns: [], missing: {}, prefs: [], vars: [], summary: {}, status: {},
  stage: 'all', current: null, camp: null, config: null };

async function api(path, body) {
  const res = await fetch(path, body === undefined ? {} : { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
  const data = await res.json();
  if (!res.ok || data.error) throw new Error(data.error || res.statusText);
  return data;
}

function toast(msg, err = false) {
  const t = $('#toast');
  t.textContent = msg;
  t.className = 'toast' + (err ? ' err' : '');
  t.hidden = false;
  clearTimeout(toast.timer);
  toast.timer = setTimeout(() => (t.hidden = true), err ? 6000 : 2600);
}

async function guard(fn) {
  try { return await fn(); } catch (e) { toast(e.message, true); }
}

/* ---------- タブ ---------- */
function showTab(name) {
  $$('#tabs button').forEach(x => x.classList.toggle('on', x.dataset.tab === name));
  $$('.tab').forEach(t => t.classList.toggle('on', t.id === 'tab-' + name));
  if (name === 'settings') loadSettings();
  if (name === 'campaign') renderCampaigns();
}
$$('#tabs button').forEach(b => b.onclick = () => showTab(b.dataset.tab));

/* ---------- 読み込み ---------- */
async function load() {
  const d = await api('/api/list');
  Object.assign(state, { items: d.influencers, stages: d.stages, campaigns: d.campaigns, missing: d.missing,
    prefs: d.prefs, vars: d.vars, summary: d.summary, status: d.status });
  if (!state.camp || !state.campaigns.some(c => c.id === state.camp)) state.camp = state.campaigns[0]?.id;
  renderStatus();
  renderFunnel();
  fillSelects();
  renderChips();
  renderRows();
  if (state.current && !$('#drawer').hidden && !$('#drawer').contains(document.activeElement)) {
    const cur = state.items.find(x => x.id === state.current);
    if (cur) renderDetail(cur);
  }
}

function renderStatus() {
  const s = state.status;
  const over = s.sent_today >= s.daily_limit;
  $('#status').innerHTML = [
    `今日のDM <b class="${over ? 'ng' : ''}">${s.sent_today}/${s.daily_limit}</b>`,
    s.ready ? `API <b>@${esc(s.ig_username || '接続済み')}</b>` : `<span class="ng">API未設定（設定タブ）</span>`,
    s.token_expires ? `トークン期限 <b>${esc(s.token_expires)}</b>` : '',
    s.unread ? `新着メッセージ <b>${s.unread}</b>` : '',
    s.inbox_error ? `<span class="ng" title="${esc(s.inbox_error)}">受信箱を読めません（設定タブ）</span>`
      : s.inbox_at ? `受信箱 <b>${esc(s.inbox_at.slice(11))}</b>` : '',
    `<span id="jobState"></span>`,
  ].filter(Boolean).join('');
  $('#thPosts').textContent = `${s.period_days}日の投稿`;
}

function renderFunnel() {
  const c = state.summary.count || {};
  const cells = [['候補', c.candidate], ['DMを送った（累計）', state.summary.sent], ['返信をもらった（累計）', state.summary.replied],
    ['条件調整中', c.negotiating], ['依頼決定（累計）', (c.decided || 0) + (c.posted || 0)], ['投稿済み', c.posted]];
  $('#funnel').innerHTML = cells.map(([k, v]) => `<div><small>${k}</small><b>${num(v || 0)}</b></div>`).join('') +
    `<div class="rate"><small>返信率</small><b>${state.summary.reply_rate == null ? '—' : state.summary.reply_rate + '%'}</b></div>`;
}

function fillSelects() {
  const areas = [...new Set(state.items.map(x => x.area_view).filter(Boolean))].sort((a, b) => state.prefs.indexOf(a) - state.prefs.indexOf(b));
  keepSelect('#fArea', '<option value="">地域すべて</option>' + areas.map(a => `<option>${esc(a)}</option>`).join('') + '<option value="-">地域不明</option>');
  const campOpts = state.campaigns.map(c => `<option value="${c.id}">${esc(c.name)}</option>`).join('');
  keepSelect('#fCamp', '<option value="">案件すべて</option>' + campOpts);
  keepSelect('#addCamp', campOpts);
  if ($('#addArea').options.length <= 1) {
    $('#addArea').innerHTML += state.prefs.map(p => `<option>${p}</option>`).join('');
    $('#findPref').innerHTML = '<option value="">都道府県を選ぶ</option>' + state.prefs.map(p => `<option>${p}</option>`).join('');
  }
}

function keepSelect(sel, html) {
  const el = $(sel), v = el.value;
  el.innerHTML = html;
  if ([...el.options].some(o => o.value === v)) el.value = v;
}

/* ---------- 候補リスト ---------- */
function renderChips() {
  const tabs = [['all', 'すべて'], ['unread', '新着メッセージ'], ...Object.entries(state.stages), ['due', '再送の目安']];
  const count = k => k === 'all' ? state.items.length : k === 'due' ? state.items.filter(x => x.followup_due).length
    : k === 'unread' ? state.items.filter(x => x.unread).length : state.items.filter(x => x.stage === k).length;
  $('#stageChips').innerHTML = tabs.map(([k, label]) =>
    `<button class="chip ${state.stage === k ? 'on' : ''}" data-k="${k}">${label}<span>${count(k)}</span></button>`).join('');
  $$('#stageChips .chip').forEach(c => c.onclick = () => { state.stage = c.dataset.k; renderChips(); renderRows(); });
}

const followersOf = x => x.metrics?.followers ?? x.profile?.followers ?? x.ref?.followers;
const isRef = x => !x.metrics?.followers && !x.profile?.followers && x.ref?.followers != null;

function filtered() {
  const q = $('#q').value.trim().toLowerCase(), area = $('#fArea').value, camp = $('#fCamp').value;
  const minF = +$('#fFollowers').value, sort = $('#fSort').value;
  const m = x => x.metrics || {};
  const key = {
    views: x => m(x).views_avg ?? -1, followers: x => followersOf(x) ?? -1,
    eng: x => m(x).eng_rate ?? x.ref?.er ?? -1, added: x => x.added_at,
  }[sort];
  return state.items.filter(x =>
    (state.stage === 'all' || (state.stage === 'due' ? x.followup_due : state.stage === 'unread' ? x.unread : x.stage === state.stage)) &&
    (!area || (area === '-' ? !x.area_view : x.area_view === area)) &&
    (!camp || x.campaign_id === camp) &&
    (!minF || (followersOf(x) || 0) >= minF) &&
    (!q || [x.username, x.call_name, x.profile?.name, x.memo, x.area_view].join(' ').toLowerCase().includes(q))
  ).sort((a, b) => key(a) < key(b) ? 1 : key(a) > key(b) ? -1 : 0);
}

const daysSince = s => s ? Math.max(0, Math.floor((Date.now() - new Date(s.replace(' ', 'T'))) / 864e5)) : null;
function noReply(x) {
  if (x.stage !== 'sent' || !x.sent_at) return '';
  const d = daysSince(x.sent_at);
  return `<div class="sub">返信なし・${d === 0 ? '今日送信' : d + '日'}</div>`;
}

function sentHtml(x) {
  const sent = x.sent_texts || [];
  if (!sent.length || x.messages?.length) return '';
  return `<div class="sec"><h3>送ったDM（${sent.length}通）</h3>${sent.slice().reverse().map(s => `<div class="sent">
      <small>${esc(s.at)}　${x.stage === 'sent' ? `返信なし（${daysSince(s.at)}日）` : esc(state.stages[x.stage] || '')}</small>
      <pre class="preview">${esc(s.text)}</pre></div>`).join('')}</div>`;
}

function avatar(x, cls = 'avatar') {
  return x.profile?.picture ? `<img class="${cls}" src="${esc(x.profile.picture)}" alt="" loading="lazy" onerror="this.replaceWith(Object.assign(document.createElement('span'),{className:'${cls}'}))">`
    : `<span class="${cls}"></span>`;
}

function renderRows() {
  const list = filtered();
  $('#empty').hidden = list.length > 0;
  $('#rows').innerHTML = list.map(x => {
    const m = x.metrics || {};
    const name = x.profile?.name || x.call_name || '';
    return `<tr class="row-i" data-id="${x.id}">
      <td><div class="acct">${avatar(x)}<div><b>@${esc(x.username)}</b><small>${esc(name)}</small>
        ${x.fetch_error ? `<div class="err">${esc(x.fetch_error)}</div>` : ''}</div></div></td>
      <td>${esc(x.area_view) || '<span class="sub">不明</span>'}${!x.area && x.area_auto ? '<div class="sub">推測</div>' : ''}</td>
      <td class="num" data-l="フォロワー"><span class="big">${followersOf(x) == null ? '—' : man(followersOf(x))}</span>${isRef(x) ? '<div class="sub">外部データ</div>' : ''}</td>
      <td class="num">${m.posts ?? '—'}<div class="sub">リール ${m.reels ?? '—'}</div></td>
      <td class="num" data-l="リール平均再生"><span class="big">${num(m.views_avg)}</span><div class="sub">中央値 ${num(m.views_median)}</div></td>
      <td class="num">${m.likes_hidden ? '非公開' : num(m.likes_avg)}<div class="sub">ER ${m.eng_rate != null ? m.eng_rate + '%' : x.ref?.er != null ? x.ref.er + '%（外部）' : '—'}</div></td>
      <td data-l="状態"><span class="stage ${x.stage}">${esc(state.stages[x.stage])}</span>${noReply(x)}${x.followup_due ? '<div class="due">再送の目安</div>' : ''}${x.unread ? '<div class="new">新着メッセージ</div>' : ''}</td>
    </tr>`;
  }).join('');
  $$('#rows tr').forEach(tr => tr.onclick = () => openDetail(tr.dataset.id));
}

['#q', '#fArea', '#fCamp', '#fFollowers', '#fSort'].forEach(s => $(s).addEventListener('input', renderRows));

$('#syncInbox').onclick = () => guard(async () => {
  const btn = $('#syncInbox');
  btn.disabled = true;
  try {
    const { result: r } = await api('/api/inbox/sync', {});
    toast(`受信箱を読みました：新しいメッセージ ${r.new_messages}件` + (r.replied.length ? `・返信あり ${r.replied.length}件` : '')
      + (r.sent.length ? `・Instagramで送ったDM ${r.sent.length}件` : ''));
    await load();
  } finally { btn.disabled = false; }
});

$('#fetchStale').onclick = () => guard(async () => {
  const d = await api('/api/fetch', { mode: 'stale' });
  toast(`${d.count}件の数値を取りに行きます（「追加・探す」タブに記録）`);
  pollJobs();
});

/* ---------- 詳細 ---------- */
function openDetail(id) {
  state.current = id;
  $('#drawer').hidden = false;
  const x = state.items.find(y => y.id === id);
  renderDetail(x);
  if (x?.unread) guard(async () => { replaceItem(await api(`/api/inf/${id}/seen`, {})); state.status.unread--; renderStatus(); });
}

function messagesHtml(x) {
  const msgs = x.messages || [], w = x.reply_window || {};
  const thread = msgs.length ? `<div class="thread" id="mThread">${msgs.map(m => `<div class="msg ${m.from_me ? 'me' : 'them'}">
      <p>${esc(m.text)}</p><small>${m.from_me ? '自分' : '@' + esc(x.username)}・${esc(m.at)}${m.via === 'tool' ? '・ツールから' : ''}</small></div>`).join('')}</div>`
    : `<p class="hint">${state.status.ready ? 'まだやり取りはありません。相手から返信が来ると、ここに出ます（受信箱は自動で読みます）。'
      : '設定タブでAPIをつなぐと、受け取ったDMがここに出て、ツールから返信できます。'}</p>`;
  const form = w.kind === 'free' || w.kind === 'agent' ? `
      <textarea id="mText" rows="4" placeholder="返信を書く"></textarea>
      <div class="actions"><button class="btn primary" id="mSend">返信を送る</button></div>
      <p class="hint">${w.kind === 'free' ? `${esc(w.until)}まで返信できます。` : `24時間を過ぎたので「担当者の返信」として送ります（${esc(w.until)}まで）。`}長い文（およそ330字以上）は分けて送ります。</p>`
    : w.kind === 'closed' ? '<p class="notice">相手の最後のメッセージから7日を過ぎたので、ツールからは送れません。Instagramのアプリから送ってください。</p>' : '';
  return `<div class="sec"><h3>メッセージ</h3>${thread}${form}</div>`;
}

function closeDetail() {
  $('#drawer').hidden = true;
  state.current = null;
}
document.addEventListener('keydown', e => { if (e.key === 'Escape') closeDetail(); });

function metricsHtml(x) {
  const m = x.metrics || {};
  if (!x.metrics || !Object.keys(m).length) {
    const r = x.ref;
    return `${r ? `<div class="metrics two">
        <div class="main"><small>フォロワー（外部データ）</small><b>${r.followers == null ? '—' : num(r.followers)}</b><em>${esc(r.as_of || '')}</em></div>
        <div><small>ER（外部データ）</small><b>${r.er == null ? '—' : r.er + '%'}</b></div>
      </div><p class="hint">出典：<a href="${esc(r.source)}" target="_blank" rel="noopener">${esc(r.source_name || r.source)}</a>。公開されているリサーチ用データで、いまの値とずれることがあります。</p>` : ''}
      <p class="notice">リール平均再生などはまだ取っていません。${state.status.ready ? '上の「数値を取り直す」で取得できます。' : '設定タブでAPIをつなぐと取得できます。'}</p>`;
  }
  const cell = (label, v, extra = '', cls = '') => `<div class="${cls}"><small>${label}</small><b>${v}</b>${extra ? `<em>${extra}</em>` : ''}</div>`;
  return `<div class="metrics">
    ${cell('フォロワー', num(m.followers), '', 'main')}
    ${cell(`リール平均再生（${m.period_days}日）`, num(m.views_avg), `中央値 ${num(m.views_median)}`, 'main')}
    ${cell('再生率', m.view_rate == null ? '—' : m.view_rate + '%', '平均再生÷フォロワー')}
    ${cell(`${m.period_days}日の投稿`, `${m.posts}件`, `うちリール ${m.reels}`)}
    ${cell('平均いいね', m.likes_hidden ? '非公開' : num(m.likes_avg), `コメント ${num(m.comments_avg)}`)}
    ${cell('エンゲージメント率', m.eng_rate == null ? '—' : m.eng_rate + '%')}
    ${cell('PRらしい投稿', `${m.pr_posts}件`, '#PR・提供など')}
    ${cell('最終投稿', esc(m.last_post || '—'))}
  </div>`;
}

function renderDetail(x) {
  if (!x) return closeDetail();
  const p = x.profile || {};
  const camp = state.campaigns.find(c => c.id === x.campaign_id) || state.campaigns[0];
  const miss = state.missing[camp?.id] || [];
  const s = state.status;
  const hist = (x.history || []).filter(h => h.followers);
  const maxF = Math.max(...hist.map(h => h.followers), 1), minF = Math.min(...hist.map(h => h.followers));
  const barH = f => maxF === minF ? 60 : 15 + (f - minF) / (maxF - minF) * 85;
  const stageOpts = Object.entries(state.stages).map(([k, v]) => `<option value="${k}" ${x.stage === k ? 'selected' : ''}>${v}</option>`).join('');
  $('#detail').innerHTML = `
    <div class="dhead">${avatar(x)}<div><h2>${esc(p.name || x.call_name || x.username)}</h2>
      <a href="https://www.instagram.com/${esc(x.username)}/" target="_blank" rel="noopener">@${esc(x.username)}</a></div>
      <button class="close" id="dClose" aria-label="閉じる">×</button></div>
    <div class="meta">
      <span>${x.fetched_at ? `取得 ${esc(x.fetched_at)}` : '未取得'}</span>
      <button class="link" id="dFetch">数値を取り直す</button>
      ${x.fetch_error ? `<span class="err">${esc(x.fetch_error)}</span>` : ''}
    </div>

    <div class="sec">${metricsHtml(x)}</div>

    <div class="sec"><h3>アカウントを見る</h3><div id="dView"></div></div>

    ${hist.length > 1 ? `<div class="sec"><h3>フォロワーの推移</h3><div class="spark">${hist.map(h =>
      `<i style="height:${barH(h.followers)}%" title="${h.date} ${num(h.followers)}"></i>`).join('')}</div>
      <p class="hint">${esc(hist[0].date)} ${num(hist[0].followers)} → ${esc(hist.at(-1).date)} ${num(hist.at(-1).followers)}</p></div>` : ''}

    ${p.biography ? `<div class="sec"><h3>プロフィール</h3><p class="bio">${esc(p.biography)}</p>
      ${p.website ? `<p class="hint"><a href="${esc(p.website)}" target="_blank" rel="noopener">${esc(p.website)}</a></p>` : ''}
      ${p.email ? `<p class="hint">プロフィールのメール：${esc(p.email)}（DMより先にこちらを案内している人もいます）</p>` : ''}</div>` : ''}

    ${messagesHtml(x)}
    ${sentHtml(x)}

    <div class="sec dm"><h3>${x.messages?.length ? '最初のDM（案件の文面）' : 'DMを送る'}</h3>
      <div class="kv">
        <label>案件</label><select id="dCamp">${state.campaigns.map(c => `<option value="${c.id}" ${c.id === camp?.id ? 'selected' : ''}>${esc(c.name)}</option>`).join('')}</select>
        <label>地域</label><select id="dArea"><option value="">${x.area_auto ? `自動（${esc(x.area_auto)}）` : '不明'}</option>${state.prefs.map(pf => `<option ${x.area === pf ? 'selected' : ''}>${pf}</option>`).join('')}</select>
        <label>呼び名</label><input id="dCall" type="text" value="${esc(x.call_name || '')}" placeholder="${esc(x.username)}">
        <label>ひとこと</label><input id="dNote" type="text" value="${esc(x.note_line || '')}" placeholder="例：先日の〇〇のリール、湯気まで伝わってきて思わず保存しました。">
      </div>
      <p class="hint">「ひとこと」は実際に投稿を見て1文で。ここがあると、一斉送信ではないことが伝わり返信率が上がります。</p>
      ${miss.length ? `<p class="warn">案件「${esc(camp.name)}」の ${miss.join('・')} が空です（「案件と文面」タブで入れてください）</p>` : ''}
      ${s.sent_today >= s.daily_limit ? `<p class="warn">今日はDMを ${s.sent_today}件送りました（上限 ${s.daily_limit}件）。続きは明日にすると、アカウントの制限を避けられます。</p>` : ''}
      <textarea id="dText">${esc(x.dm_text)}</textarea>
      <p class="hint">${x.dm_edited ? 'この文面は手で直したものです。案件や呼び名を変えても自動では変わりません。' : '案件・呼び名・ひとことを変えると、保存したときに文面も作り直します。'}</p>
      <div class="actions">
        <button class="btn primary" id="dOpen">${window.DEMO ? 'DMを送信' : 'コピーしてDMを開く'}</button>
        <button class="btn" id="dSent">${x.stage === 'sent' ? '再送した' : '送信した'}</button>
        <button class="btn" id="dSave">保存</button>
        ${x.dm_edited ? '<button class="btn" id="dReset">テンプレートに戻す</button>' : ''}
      </div>
      <p class="hint">「コピーしてDMを開く」で文面がコピーされ、Instagramのメッセージ画面が開きます。貼り付けて送ったら「${x.stage === 'sent' ? '再送した' : '送信した'}」を押してください。</p>
    </div>

    <div class="sec"><h3>状態・条件</h3>
      <div class="kv">
        <label>状態</label><select id="dStage">${stageOpts}</select>
        <label>謝礼（決まったら）</label><input id="dFee" type="text" value="${esc(x.fee || '')}" placeholder="例：商品提供＋1万円">
        <label>PR投稿のURL</label><input id="dPost" type="url" value="${esc(x.pr_post_url || '')}" placeholder="投稿されたら貼る">
        <label>メモ</label><input id="dMemo" type="text" value="${esc(x.memo || '')}">
      </div>
      <div class="actions"><button class="btn primary" id="dSave2">保存</button></div>
    </div>

    <div class="sec"><h3>記録</h3><ul class="history">${(x.events || []).slice().reverse().map(e =>
      `<li>${esc(e.at)}　${esc({ add: '追加', stage: '状態', dm: 'DM送信', followup: '再送', message: 'ツールから返信' }[e.kind] || e.kind)}${e.note ? '：' + esc(e.note) : ''}</li>`).join('')}</ul></div>

    <div class="actions" style="margin-top:28px"><button class="btn danger" id="dDel">このアカウントを消す</button></div>`;

  renderView(x);
  if ($('#mThread')) $('#mThread').scrollTop = 1e9;
  if ($('#mSend')) $('#mSend').onclick = () => guard(async () => {
    const text = $('#mText').value.trim();
    if (!text) return toast('返信を書いてください', true);
    $('#mSend').disabled = true;
    try {
      const d = await api(`/api/inf/${x.id}/message`, { text });
      replaceItem(d);
      toast(d.sent_parts > 1 ? `${d.sent_parts}通に分けて送りました` : '送りました');
    } finally { if ($('#mSend')) $('#mSend').disabled = false; }
  });
  $('#dClose').onclick = closeDetail;
  $('#dFetch').onclick = () => guard(async () => {
    toast('取得しています…');
    replaceItem(await api(`/api/inf/${x.id}/fetch`, {}));
  });
  const fields = () => {
    const b = { campaign_id: $('#dCamp').value, area: $('#dArea').value, call_name: $('#dCall').value, note_line: $('#dNote').value,
      stage: $('#dStage').value, fee: $('#dFee').value, pr_post_url: $('#dPost').value, memo: $('#dMemo').value };
    if ($('#dText').value !== x.dm_text) b.dm_text = $('#dText').value;
    return b;
  };
  const save = () => guard(async () => { replaceItem(await api(`/api/inf/${x.id}`, fields())); toast('保存しました'); });
  $('#dSave').onclick = save;
  $('#dSave2').onclick = save;
  if ($('#dReset')) $('#dReset').onclick = () => guard(async () => replaceItem(await api(`/api/inf/${x.id}`, { reset_dm: true })));
  $('#dOpen').onclick = async () => {
    const text = $('#dText').value;
    if (window.DEMO) return guard(async () => {
      await api(`/api/inf/${x.id}`, fields());
      replaceItem(await api(`/api/inf/${x.id}/sent`, { text }));
      toast(`@${x.username} にDMを送信しました`);
      load();
    });
    try { await navigator.clipboard.writeText(text); toast('文面をコピーしました。メッセージ画面に貼り付けてください'); }
    catch { $('#dText').select(); document.execCommand('copy'); toast('文面をコピーしました'); }
    window.open(`https://ig.me/m/${encodeURIComponent(x.username)}`, '_blank', 'noopener');
  };
  $('#dSent').onclick = () => guard(async () => {
    await api(`/api/inf/${x.id}`, fields());
    replaceItem(await api(`/api/inf/${x.id}/sent`, { text: $('#dText').value }));
    toast('送信済みにしました');
    load();
  });
  $('#dDel').onclick = () => guard(async () => {
    if (!confirm(`@${x.username} を一覧から消しますか？`)) return;
    await api(`/api/inf/${x.id}/delete`, {});
    closeDetail();
    load();
  });
}

/* ---------- アカウント・投稿を見る ---------- */
const profileEmbed = u => `https://www.instagram.com/${encodeURIComponent(u)}/embed/`;
const postEmbed = link => link.replace(/\?.*$/, '').replace(/\/?$/, '/') + 'embed/captioned/';
const postStat = p => p.views != null ? `再生 ${man(p.views)}` : p.likes != null ? `いいね ${man(p.likes)}` : '';
const TYPE = { REELS: 'リール', CAROUSEL_ALBUM: '複数枚', IMAGE: '写真', VIDEO: '動画' };

function renderView(x) {
  const posts = x.posts || [];
  const tab = posts.length ? (state.viewTab || 'posts') : 'profile';
  const days = x.metrics?.period_days || state.status.period_days;
  $('#dView').innerHTML = `
    <div class="dtabs">
      <button data-v="posts" class="${tab === 'posts' ? 'on' : ''}" ${posts.length ? '' : 'disabled'}>投稿と数値${posts.length ? `（${posts.length}件）` : ''}</button>
      <button data-v="profile" class="${tab === 'profile' ? 'on' : ''}">プロフィール（Instagramの表示）</button>
    </div>
    ${tab === 'posts' ? `<div class="grid">${posts.map((p, i) => `
      <button class="tile ${p.in_period ? '' : 'old'}" data-i="${i}" title="${esc(p.caption.slice(0, 80))}">
        ${p.thumb ? `<img src="${esc(p.thumb)}" alt="" loading="lazy">` : `<span class="noimg">${TYPE[p.type] || '投稿'}</span>`}
        <span class="cap"><b>${postStat(p)}</b><small>${esc(p.date.slice(5).replace('-', '/'))}${p.pr ? '・PR' : ''}${p.in_period ? '' : '・期間外'}</small></span>
      </button>`).join('')}</div>
      <p class="hint">押すとツール内で投稿を開きます。薄いものは${days}日より前の投稿（平均には入っていません）。</p>`
    : `<iframe class="embed-profile" src="${profileEmbed(x.username)}" loading="lazy" title="@${esc(x.username)} のプロフィール"></iframe>
      <p class="hint">Instagramの埋め込み表示です。投稿を押すとInstagramが開きます。${posts.length ? '' : '数値を取得すると、投稿ごとの再生数・いいねもここで見られます。'}</p>`}`;
  $$('#dView .dtabs button').forEach(b => b.onclick = () => { state.viewTab = b.dataset.v; renderView(x); });
  $$('#dView .tile').forEach(t => t.onclick = () => openViewer({ posts, index: +t.dataset.i, username: x.username }));
}

function openViewer(v) {
  state.viewer = v;
  $('#viewer').hidden = false;
  document.body.classList.add('noscroll');
  renderViewer();
}

function closeViewer() {
  $('#viewer').hidden = true;
  $('#viewerIn').innerHTML = '';
  state.viewer = null;
  document.body.classList.remove('noscroll');
}

function renderViewer() {
  const v = state.viewer;
  if (!v.posts) {
    const exists = state.items.find(x => x.username === v.username);
    $('#viewerIn').innerHTML = `
      <div class="vhead"><b>@${esc(v.username)}</b><span class="spacer"></span>
        ${exists ? '<span class="hint">登録済み</span>' : '<button class="btn primary" id="vAdd">このアカウントを追加</button>'}
        <a class="btn" href="https://www.instagram.com/${esc(v.username)}/" target="_blank" rel="noopener">Instagramで開く</a>
        <button class="close" id="vClose" aria-label="閉じる">×</button></div>
      <iframe class="embed-profile tall" src="${profileEmbed(v.username)}" title="@${esc(v.username)} のプロフィール"></iframe>`;
    if ($('#vAdd')) $('#vAdd').onclick = () => guard(async () => {
      const d = await api('/api/add', { text: v.username, area: $('#addArea').value, campaign_id: $('#addCamp').value, fetch: $('#addFetch').checked });
      toast(d.added ? `@${v.username} を追加しました` : '登録済みです');
      await load();
      pollJobs();
      renderViewer();
    });
  } else {
    const p = v.posts[v.index];
    $('#viewerIn').innerHTML = `
      <div class="vhead"><b>@${esc(v.username)}</b><span class="hint">${v.index + 1} / ${v.posts.length}</span><span class="spacer"></span>
        <button class="btn" id="vPrev" ${v.index ? '' : 'disabled'}>前へ</button>
        <button class="btn" id="vNext" ${v.index < v.posts.length - 1 ? '' : 'disabled'}>次へ</button>
        <button class="close" id="vClose" aria-label="閉じる">×</button></div>
      <div class="vbody">
        ${p.permalink ? `<iframe class="embed-post" src="${esc(postEmbed(p.permalink))}" title="投稿"></iframe>` : '<p class="notice">この投稿はURLが取れていません</p>'}
        <div class="vside">
          <div class="vstats">
            <div><small>再生</small><b>${num(p.views)}</b></div>
            <div><small>いいね</small><b>${p.likes == null ? '非公開' : num(p.likes)}</b></div>
            <div><small>コメント</small><b>${num(p.comments)}</b></div>
          </div>
          <p class="hint">${esc(p.date)}・${TYPE[p.type] || '投稿'}${p.pr ? '・PR表記あり' : ''}${p.in_period ? '' : '・平均の期間外'}</p>
          <p class="vcap">${esc(p.caption) || '（キャプションなし）'}</p>
          ${p.permalink ? `<a class="btn" href="${esc(p.permalink)}" target="_blank" rel="noopener">Instagramで開く</a>` : ''}
        </div>
      </div>`;
    $('#vPrev').onclick = () => { v.index--; renderViewer(); };
    $('#vNext').onclick = () => { v.index++; renderViewer(); };
  }
  $('#vClose').onclick = closeViewer;
}

$('#viewer').addEventListener('click', e => { if (e.target.id === 'viewer') closeViewer(); });
document.addEventListener('keydown', e => {
  const v = state.viewer;
  if (!v) return;
  if (e.key === 'Escape') { e.stopImmediatePropagation(); closeViewer(); }
  if (v.posts && e.key === 'ArrowLeft' && v.index > 0) { v.index--; renderViewer(); }
  if (v.posts && e.key === 'ArrowRight' && v.index < v.posts.length - 1) { v.index++; renderViewer(); }
}, true);

$('#peekBtn').onclick = () => {
  const u = ($('#peekName').value.match(/instagram\.com\/([A-Za-z0-9._]+)/)?.[1] || $('#peekName').value).trim().replace(/^@/, '').replace(/\/$/, '');
  if (!/^[A-Za-z0-9._]{1,30}$/.test(u)) return toast('ユーザー名かプロフィールのURLを入れてください', true);
  openViewer({ username: u.toLowerCase() });
};
$('#peekName').addEventListener('keydown', e => { if (e.key === 'Enter') $('#peekBtn').click(); });

function replaceItem(x) {
  const i = state.items.findIndex(y => y.id === x.id);
  if (i >= 0) state.items[i] = x;
  renderRows();
  renderChips();
  if (state.current === x.id) renderDetail(x);
}

/* ---------- 追加・探す ---------- */
$('#addBtn').onclick = () => guard(async () => {
  const d = await api('/api/add', { text: $('#addText').value, area: $('#addArea').value, memo: $('#addMemo').value,
    campaign_id: $('#addCamp').value, fetch: $('#addFetch').checked });
  let msg = `${d.added}件追加しました`;
  if (d.dup) msg += `（登録済み ${d.dup}件）`;
  if (d.bad.length) msg += `。読めなかった行：${d.bad.slice(0, 3).join('、')}`;
  toast(msg, d.added === 0);
  if (d.added) $('#addText').value = '';
  await load();
  pollJobs();
});

const CITY_HINT = { 北海道: ['札幌', '函館', '旭川'], 宮城県: ['仙台'], 神奈川県: ['横浜', '湘南'], 愛知県: ['名古屋'], 大阪府: ['梅田', '難波'],
  兵庫県: ['神戸', '姫路'], 福岡県: ['博多', '天神', '北九州'], 沖縄県: ['那覇'], 石川県: ['金沢'], 宮崎県: ['都城'], 東京都: ['渋谷', '新宿', '吉祥寺'] };

$('#findPref').onchange = () => {
  const pf = $('#findPref').value;
  if (!pf) return ($('#findLinks').innerHTML = '');
  const short = pf === '北海道' ? '北海道' : pf.replace(/[都府県]$/, '');
  const words = [short, ...(CITY_HINT[pf] || [])];
  const tags = words.flatMap(w => [`${w}グルメ`, `${w}ランチ`, `${w}カフェ`]);
  const ig = tags.map(t => `<a href="https://www.instagram.com/explore/tags/${encodeURIComponent(t)}/" target="_blank" rel="noopener">#${t}</a>`);
  const g = `<a href="https://www.google.com/search?q=${encodeURIComponent(`site:instagram.com ${short} グルメ フォロワー`)}" target="_blank" rel="noopener">Googleで「${short} グルメ」のアカウントを探す</a>`;
  $('#findLinks').innerHTML = ig.join('') + g;
  $('#addArea').value = pf;
  state.rPick = null;
  loadResearch();
};

/* ---------- リサーチ（tri-as） ---------- */
state.rFilter = 'recommended';

async function loadResearch() {
  const pf = $('#findPref').value;
  const d = await api('/api/research' + (pf ? `?pref=${encodeURIComponent(pf)}` : ''));
  const h = d.history[pf];
  $('#researchInfo').textContent = !pf ? '' : h ? `前回のリサーチ：${h.at}（${h.count}件・新しい候補 ${h.new}件）。押すと最新にします。` : 'まだリサーチしていません。';
  state.research = d.latest;
  if (state.research && !state.rPick) state.rPick = new Set(state.research.items.filter(r => r.recommended && !r.registered).map(r => r.username));
  renderResearch();
}

const R_FILTERS = [['recommended', 'おすすめ', r => r.recommended && !r.registered], ['all', 'すべて', () => true],
  ['registered', '登録済み', r => r.registered], ['other', '対象外', r => !r.recommended && !r.registered]];

function rLabels(r) {
  const out = [];
  if (r.registered) out.push(`<span class="tag info">登録済み${r.stage ? '・' + esc(state.stages[r.stage] || '') : ''}</span>`);
  else if (r.recommended) out.push('<span class="tag ok">おすすめ</span>');
  if (!r.food) out.push('<span class="tag">グルメ以外</span>');
  if (!r.area_ok) out.push(`<span class="tag">地域違い${r.area_guess ? '（' + esc(r.area_guess) + '）' : ''}</span>`);
  if (r.ng) out.push('<span class="tag ng">PRお断り</span>');
  if (r.shop) out.push('<span class="tag">店舗・公式</span>');
  return out.join('');
}

function renderResearch() {
  const d = state.research;
  $('#researchPanel').hidden = !d;
  if (!d) return;
  const pick = state.rPick || new Set();
  const f = R_FILTERS.find(x => x[0] === state.rFilter) || R_FILTERS[0];
  const list = d.items.filter(f[2]);
  $('#researchTitle').textContent = `${d.pref}のグルメアカウント（${d.items.length}件）`;
  $('#researchMeta').innerHTML = `${esc(d.at)} 作成・出典 <a href="${esc(d.source)}" target="_blank" rel="noopener">${esc(d.source_name)}</a>`;
  $('#researchChips').innerHTML = R_FILTERS.map(([k, label, fn]) =>
    `<button class="chip ${k === f[0] ? 'on' : ''}" data-k="${k}">${label}<span>${d.items.filter(fn).length}</span></button>`).join('');
  $$('#researchChips .chip').forEach(c => c.onclick = () => { state.rFilter = c.dataset.k; renderResearch(); });
  $('#researchRows').innerHTML = list.map(r => `<tr class="row-r">
      <td class="ck"><input type="checkbox" data-u="${esc(r.username)}" ${pick.has(r.username) ? 'checked' : ''} ${r.registered ? 'disabled' : ''} aria-label="@${esc(r.username)} を選ぶ"></td>
      <td><div class="acct">${r.picture ? `<img class="avatar" src="${esc(r.picture)}" alt="" loading="lazy" onerror="this.replaceWith(Object.assign(document.createElement('span'),{className:'avatar'}))">` : '<span class="avatar"></span>'}
        <div><button class="link" data-peek="${esc(r.username)}">@${esc(r.username)}</button><small>${esc(r.name)}</small></div></div></td>
      <td class="num" data-l="フォロワー"><span class="big">${r.followers == null ? '—' : man(r.followers)}</span></td>
      <td class="num" data-l="ER">${r.er == null ? '—' : r.er + '%'}</td>
      <td class="bio-s">${esc((r.bio || '').slice(0, 70))}</td>
      <td class="tags">${rLabels(r)}</td>
    </tr>`).join('') || `<tr><td colspan="6" class="empty">該当するアカウントはありません</td></tr>`;
  $$('#researchRows input[data-u]').forEach(cb => cb.onchange = () => { cb.checked ? pick.add(cb.dataset.u) : pick.delete(cb.dataset.u); rPicked(); });
  $$('#researchRows [data-peek]').forEach(b => b.onclick = () => openViewer({ username: b.dataset.peek }));
  const selectable = list.filter(r => !r.registered);
  $('#rAll').checked = selectable.length > 0 && selectable.every(r => pick.has(r.username));
  $('#rAll').onchange = () => { selectable.forEach(r => $('#rAll').checked ? pick.add(r.username) : pick.delete(r.username)); renderResearch(); };
  keepSelect('#rCamp', state.campaigns.map(c => `<option value="${c.id}">${esc(c.name)}</option>`).join(''));
  rPicked();
}

function rPicked() {
  const n = (state.rPick || new Set()).size;
  $('#rPicked').textContent = `${n}件を選んでいます`;
  $('#rAdd').disabled = !n;
}

$('#researchBtn').onclick = () => guard(async () => {
  const pf = $('#findPref').value;
  if (!pf) return toast('都道府県を選んでください', true);
  await api('/api/research', { pref: pf });
  state.rPick = null;
  state.researchPending = pf;
  toast(`${pf}のリサーチを始めました（下の「処理の記録」に経過が出ます）`);
  pollJobs();
});

$('#rAdd').onclick = () => guard(async () => {
  const d = state.research;
  const usernames = [...state.rPick];
  const r = await api('/api/research/add', { pref: d.pref, usernames, campaign_id: $('#rCamp').value, fetch: $('#rFetch').checked });
  toast(`${r.added}件を候補リストに追加しました${r.dup ? `（登録済み ${r.dup}件）` : ''}`);
  state.rPick = new Set();
  await load();
  await loadResearch();
  pollJobs();
});

let polling = null;
async function pollJobs() {
  const j = await api('/api/jobs');
  $('#log').textContent = j.lines.join('\n');
  $('#log').scrollTop = 1e9;
  $('#jobName').textContent = j.running ? `実行中：${j.name}` : (j.name ? `最後の処理：${j.name}` : '');
  const js = $('#jobState');
  if (js) js.innerHTML = j.running ? `<b>${esc(j.name)}</b>` : '';
  clearTimeout(polling);
  if (j.running) polling = setTimeout(async () => { await pollJobs(); }, 1500);
  else if (pollJobs.wasRunning) {
    load();
    if (state.researchPending) { state.researchPending = null; loadResearch(); }
  }
  pollJobs.wasRunning = j.running;
}
$('#jobStop').onclick = () => guard(() => api('/api/jobs/stop', {}));

/* ---------- 案件と文面 ---------- */
const CAMP_FIELDS = [
  ['name', '案件名（社内用）', 'text', '例：〇〇ショップ 新商品PR 2026年11月'],
  ['product', '商品名', 'text', '例：〇〇の生ドレッシング'],
  ['brand', 'ブランド・店名', 'text', '例：〇〇ショップ'],
  ['sender', '担当者名', 'text', '例：葛西'],
  ['ec_url', '商品ページのURL', 'url', 'https://'],
  ['deliverable', 'お願いしたい内容', 'text', '例：リール1本＋ストーリーズ1回'],
  ['offer', 'お礼', 'text', '例：商品のご提供＋謝礼1万円'],
  ['timing', '投稿の時期', 'text', '例：11月中'],
  ['memo', '社内メモ（DMには入りません）', 'text', '予算・候補の条件など'],
];

function renderCampaigns() {
  const camp = state.campaigns.find(c => c.id === state.camp) || state.campaigns[0];
  if (!camp) return;
  $('#campChips').innerHTML = state.campaigns.map(c =>
    `<button class="chip ${c.id === camp.id ? 'on' : ''}" data-id="${c.id}">${esc(c.name)}<span>${state.items.filter(x => x.campaign_id === c.id).length}</span></button>`).join('');
  $$('#campChips .chip').forEach(b => b.onclick = () => { state.camp = b.dataset.id; renderCampaigns(); });
  $('#campForm').innerHTML = `<h2>案件の内容</h2>
    ${CAMP_FIELDS.map(([k, label, type, ph]) => `<label>${label}</label><input type="${type}" data-k="${k}" value="${esc(camp[k] || '')}" placeholder="${esc(ph)}">`).join('')}
    <label>DMのテンプレート</label>
    <div class="vars">${state.vars.map(v => `<button type="button" data-v="${v}">{${v}}</button>`).join('')}</div>
    <textarea data-k="template" rows="16">${esc(camp.template || '')}</textarea>
    <p class="hint">ボタンを押すと、カーソルの位置に差し込み項目が入ります。地域が分からない相手は「{地域}の」ごと消えます。</p>
    <div class="actions"><button class="btn primary" id="campSave">保存</button><button class="btn danger" id="campDel">この案件を消す</button></div>`;
  const ta = $('#campForm textarea');
  $$('#campForm .vars button').forEach(b => b.onclick = () => {
    const s = ta.selectionStart, e = ta.selectionEnd, ins = `{${b.dataset.v}}`;
    ta.value = ta.value.slice(0, s) + ins + ta.value.slice(e);
    ta.focus();
    ta.selectionStart = ta.selectionEnd = s + ins.length;
    preview();
  });
  const body = () => Object.fromEntries([['id', camp.id], ...$$('#campForm [data-k]').map(el => [el.dataset.k, el.value])]);
  let timer;
  const preview = () => { clearTimeout(timer); timer = setTimeout(() => guard(async () => {
    const d = await api('/api/campaign/preview', body());
    $('#campPreview').textContent = d.text;
    $('#campMissing').innerHTML = d.missing.length ? `<p class="notice">まだ空の項目：${d.missing.join('・')}</p>` : '';
  }), 250); };
  $$('#campForm [data-k]').forEach(el => el.addEventListener('input', preview));
  preview();
  $('#campSave').onclick = () => guard(async () => { await api('/api/campaign', body()); toast('保存しました'); await load(); renderCampaigns(); });
  $('#campDel').onclick = () => guard(async () => {
    if (!confirm(`案件「${camp.name}」を消しますか？（アカウントは残ります）`)) return;
    await api('/api/campaign/delete', { id: camp.id });
    state.camp = null;
    await load();
    renderCampaigns();
  });
}
$('#campNew').onclick = () => guard(async () => {
  const c = await api('/api/campaign', {});
  state.camp = c.id;
  await load();
  renderCampaigns();
});

/* ---------- 設定 ---------- */
async function loadSettings() {
  const d = await api('/api/config');
  state.config = d.config;
  const m = d.config.meta, r = d.config.rules;
  $('#cToken').value = m.access_token; $('#cIgId').value = m.ig_user_id; $('#cIgName').value = m.ig_username;
  $('#cVer').value = m.api_version; $('#cAppId').value = m.app_id; $('#cAppSecret').value = m.app_secret;
  $('#tokenInfo').textContent = m.token_expires ? `長期トークンの期限：${m.token_expires}（切れる前に作り直してください）` : '';
  $('#rPeriod').value = r.period_days; $('#rLimit').value = r.daily_dm_limit; $('#rFollow').value = r.followup_days; $('#rWait').value = r.fetch_interval_sec;
  $('#rInbox').value = r.inbox_sync_min;
  const s = d.status;
  $('#inboxInfo').innerHTML = !s.ready ? '' : s.inbox_error ? `<span class="err">受信箱：${esc(s.inbox_error)}</span>`
    : s.inbox_at ? `受信箱：${esc(s.inbox_at)} に読みました${s.page_name ? `（Facebookページ「${esc(s.page_name)}」経由）` : ''}` : '受信箱：まだ読んでいません';
}

const metaBody = () => ({ meta: { access_token: $('#cToken').value.trim(), ig_user_id: $('#cIgId').value.trim(),
  ig_username: $('#cIgName').value.trim().replace(/^@/, ''), api_version: $('#cVer').value.trim(), app_id: $('#cAppId').value.trim(),
  app_secret: $('#cAppSecret').value.trim() } });

$('#saveConfig').onclick = () => guard(async () => { await api('/api/config', metaBody()); toast('保存しました'); loadSettings(); load(); });
$('#saveRules').onclick = () => guard(async () => {
  await api('/api/config', { rules: { period_days: $('#rPeriod').value, daily_dm_limit: $('#rLimit').value, followup_days: $('#rFollow').value,
    fetch_interval_sec: $('#rWait').value, inbox_sync_min: $('#rInbox').value } });
  toast('保存しました。期間を変えたら「数値を更新」で取り直してください');
  load();
});
$('#findIg').onclick = () => guard(async () => {
  const d = await api('/api/config/find_ig', { token: $('#cToken').value.trim() });
  if (!d.accounts.length) return toast('つながっているInstagramプロアカウントが見つかりません（Facebookページとの連携と権限を確認）', true);
  $('#igAccounts').innerHTML = `<div class="acc-pick">${d.accounts.map(a =>
    `<button class="btn" data-id="${a.ig_user_id}" data-name="${esc(a.ig_username)}">@${esc(a.ig_username)}（${esc(a.page)}）を使う</button>`).join('')}</div>`;
  $$('#igAccounts button').forEach(b => b.onclick = () => {
    $('#cIgId').value = b.dataset.id; $('#cIgName').value = b.dataset.name;
    $('#igAccounts').innerHTML = '';
    toast('入れました。「保存」を押してください');
  });
});
$('#exchange').onclick = () => guard(async () => {
  await api('/api/config', metaBody());
  await api('/api/config/exchange', {});
  toast('約60日使えるトークンに交換しました');
  loadSettings();
  load();
});

load().then(pollJobs);
setInterval(() => { if ($('#drawer').hidden) load(); }, 30000);
