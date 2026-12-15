/* デモ用：サーバー（/api/…）の代わりに、ブラウザの中のサンプルデータで答える。アカウントはすべて架空。 */
window.DEMO = true;
(() => {
  const STAGES = { candidate: '候補', sent: 'DM送信済み', replied: '返信あり', negotiating: '条件調整中', decided: '依頼決定',
    posted: '投稿済み', declined: 'お断り', skipped: '見送り' };
  const VARS = ['呼び名', '地域', 'ひとこと', '商品名', 'ブランド', '担当者', '投稿内容', 'お礼', '時期', '商品URL'];
  const PREFS = ['北海道', '宮城県', '東京都', '神奈川県', '愛知県', '京都府', '大阪府', '兵庫県', '広島県', '福岡県', '熊本県', '宮崎県', '鹿児島県', '沖縄県'];
  const SLUG = { 北海道: 'sapporo', 宮城県: 'sendai', 東京都: 'tokyo', 神奈川県: 'yokohama', 愛知県: 'nagoya', 京都府: 'kyoto', 大阪府: 'osaka',
    兵庫県: 'kobe', 広島県: 'hiroshima', 福岡県: 'fukuoka', 熊本県: 'kumamoto', 宮崎県: 'miyazaki', 鹿児島県: 'kagoshima', 沖縄県: 'okinawa' };
  const TEMPLATE = `{呼び名}様

突然のご連絡失礼いたします。{ブランド}の{担当者}と申します。
{地域}のグルメ投稿をいつも拝見しています。{ひとこと}

このたび、当店のオンラインショップで販売している「{商品名}」のPR投稿をお願いできないかと思い、ご連絡いたしました。

・お願いしたい内容：{投稿内容}
・お礼：{お礼}
・投稿の時期：{時期}

商品の詳細はこちらです。
{商品URL}

※投稿には「#PR」など、広告であることが分かる表記をお願いしております。

ご興味があれば、このDMにお気軽にご返信ください。条件はご相談に応じます。
お忙しいところ恐れ入りますが、ご検討いただけますと幸いです。`;

  const pad = n => String(n).padStart(2, '0');
  const fmt = d => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())} ${pad(d.getHours())}:${pad(d.getMinutes())}`;
  const ago = (days, hours = 0) => new Date(Date.now() - days * 864e5 - hours * 36e5);
  const now = () => fmt(new Date());
  const iso = d => d.toISOString();
  const COLORS = ['#dde7ff', '#dff3e8', '#fff4d6', '#fdecea', '#eef1fb'];
  const pic = (name, i) => 'data:image/svg+xml,' + encodeURIComponent(
    `<svg xmlns="http://www.w3.org/2000/svg" width="80" height="80"><rect width="80" height="80" fill="${COLORS[i % COLORS.length]}"/>` +
    `<text x="40" y="52" font-size="34" text-anchor="middle" font-family="Hiragino Sans, sans-serif" fill="#0f1b3d">${name[0]}</text></svg>`);

  const camp = { id: 'c1', name: '博多あまおうジャム PR（2026年12月）', brand: 'La plus ショップ', sender: '葛西', product: '博多あまおうジャム',
    ec_url: 'https://example.com/shop/amaou-jam', deliverable: 'リール1本＋ストーリーズ1回', offer: '商品のご提供＋謝礼1万円',
    timing: '1月中', memo: '', template: TEMPLATE };
  const campaigns = [camp];

  function metrics(f, seed) {
    const views = Math.round(f * (0.4 + (seed % 7) / 5));
    const likes = Math.round(f * (0.015 + (seed % 5) / 300));
    const comments = Math.round(likes / 25);
    return { period_days: 30, followers: f, posts: 8 + seed % 9, reels: 5 + seed % 6, views_avg: views,
      views_median: Math.round(views * 0.7), views_max: views * 3, likes_avg: likes, likes_hidden: false, comments_avg: comments,
      eng_rate: +((likes + comments) / f * 100).toFixed(2), view_rate: +(views / f * 100).toFixed(1), pr_posts: seed % 4,
      last_post: fmt(ago(seed % 3)).slice(0, 10), top: [] };
  }
  const posts = (f, seed) => Array.from({ length: 8 }, (_, i) => ({ id: `p${seed}${i}`, permalink: '', date: fmt(ago(i * 3 + 1)).slice(0, 10),
    type: i % 3 ? 'REELS' : 'CAROUSEL_ALBUM', views: i % 3 ? Math.round(f * (0.3 + ((seed + i) % 6) / 4)) : null,
    likes: Math.round(f * 0.02 * (1 + (i % 4) / 3)), comments: 10 + i * 3, caption: '（デモ用の投稿です）', in_period: true, pr: i === 2, thumb: '' }));

  const PEOPLE = [
    ['hakata_gohan_mika', 'みか｜博多ごはん', 182000, '福岡県', 'candidate'],
    ['tenjin_lunch_ken', 'けん｜天神ランチ', 96400, '福岡県', 'candidate'],
    ['fukuoka_cafe_note', 'カフェノート福岡', 64200, '福岡県', 'candidate'],
    ['kyushu_sweets_aya', 'あや｜九州スイーツ', 51800, '福岡県', 'candidate'],
    ['itoshima_trip_yuu', 'ゆう｜糸島さんぽ', 38900, '福岡県', 'candidate'],
    ['kurume_ramen_daichi', 'だいち｜久留米ラーメン', 27300, '福岡県', 'sent', 1],
    ['fukuoka_mama_kitchen', 'まま台所｜福岡', 44100, '福岡県', 'sent', 3],
    ['kitakyushu_eats', '北九州たべある記', 22600, '福岡県', 'sent', 6],
    ['hakata_otoriyose', 'はかたお取り寄せ便', 71500, '福岡県', 'replied', 2],
    ['kumamoto_gourmet_rio', 'りお｜熊本グルメ', 58800, '熊本県', 'negotiating', 9],
    ['nagasaki_meshi_haru', 'はる｜長崎めし', 33200, '長崎県', 'decided', 15],
    ['saga_cafe_life', 'さがカフェ日和', 19800, '佐賀県', 'posted', 28],
  ];
  const NOTES = ['先日の明太子のリール、湯気まで伝わってきて思わず保存しました。', '朝ごはんの投稿がいつも丁寧で、見るたびにお腹が空きます。',
    'お取り寄せのまとめ投稿をいつも参考にしています。', '屋台の紹介リールがとても分かりやすかったです。'];
  const REPLIES = ['ご連絡ありがとうございます！ぜひお受けしたいです。商品の到着時期を教えていただけますか？',
    'はじめまして、ご丁寧にありがとうございます。リール1本でしたら1月中に投稿できます！', 'ありがとうございます。謝礼の条件について少しご相談させてください。'];

  let seq = 0;
  const items = PEOPLE.map(([u, name, f, area, stage, days], i) => {
    const x = { id: 'd' + (++seq), username: u, area, area_auto: '', memo: 'グルメ系リサーチ（デモ）', campaign_id: 'c1', stage,
      added_at: fmt(ago(30)), call_name: name.split('｜')[0], note_line: NOTES[i % NOTES.length],
      profile: { name, biography: `${area.replace(/[都府県]$/, '')}のおいしいものを発信中。お仕事のご依頼はDMへ。（デモ用の架空アカウント）`,
        website: '', picture: pic(name, i), followers: f, follows: 300 + i * 17, media_count: 400 + i * 23, email: '' },
      metrics: metrics(f, i + 3), posts: posts(f, i + 3), fetched_at: fmt(ago(0, 2)),
      history: Array.from({ length: 10 }, (_, k) => ({ date: fmt(ago(9 - k)).slice(0, 10), followers: Math.round(f * (0.97 + k * 0.004)) })),
      events: [{ at: fmt(ago(30)), kind: 'add', note: area }] };
    if (days) {
      x.sent_at = fmt(ago(days, 1));
      x.sent_texts = [{ at: x.sent_at, text: render(x) }];
      x.events.push({ at: x.sent_at, kind: 'dm', note: '初回' }, { at: x.sent_at, kind: 'stage', note: 'DM送信済み' });
      if (stage !== 'sent') {
        const inAt = ago(days - 1, 3);
        x.messages = [{ id: 'm' + seq + 'a', at: x.sent_at, from_me: true, text: x.sent_texts[0].text },
          { id: 'm' + seq + 'b', at: fmt(inAt), utc: iso(inAt), from_me: false, text: REPLIES[i % REPLIES.length] }];
        x.last_in_utc = iso(inAt);
        x.igsid = 'demo' + seq;
        x.replied_at = fmt(inAt);
        x.events.push({ at: fmt(inAt), kind: 'stage', note: '返信あり：DMの返信を受信箱で確認' });
        if (stage === 'replied') x.unread = true;
        if (stage === 'decided' || stage === 'posted') x.fee = '商品提供＋1万円';
        if (stage === 'posted') x.pr_post_url = 'https://www.instagram.com/p/demo/';
      }
    }
    return x;
  });
  const hakata = items.find(x => x.username === 'hakata_otoriyose');
  const recent = ago(0, 3);
  hakata.messages[1] = { ...hakata.messages[1], at: fmt(recent), utc: iso(recent) };
  hakata.last_in_utc = iso(recent);
  if (window.DEMO_EMPTY) items.length = 0;
  const REAL = window.DEMO_DATA;
  if (REAL) {
    items.length = 0;
    REAL.influencers.forEach(x => items.push({ ...x, campaign_id: 'c1', events: x.events || [], history: x.history || [] }));
    PREFS.splice(0, PREFS.length, ...REAL.prefs);
  }

  function render(x, c = camp) {
    const area = x.area || x.area_auto || '';
    const v = { 呼び名: x.call_name || x.username, 地域: area === '北海道' ? area : area.replace(/[都府県]$/, ''), ひとこと: x.note_line || '',
      商品名: c.product || c.name, ブランド: c.brand, 担当者: c.sender, 投稿内容: c.deliverable, お礼: c.offer, 時期: c.timing, 商品URL: c.ec_url };
    let t = c.template || TEMPLATE;
    if (!v.地域) t = t.replaceAll('{地域}の', '');
    for (const [k, val] of Object.entries(v)) t = t.replaceAll(`{${k}}`, val || '');
    return t.replace(/[ \t]+\n/g, '\n').replace(/\n{3,}/g, '\n\n').trim();
  }
  const missing = c => [['商品名', 'product'], ['ブランド', 'brand'], ['担当者', 'sender'], ['投稿内容', 'deliverable'], ['お礼', 'offer'],
    ['時期', 'timing'], ['商品URL', 'ec_url']].filter(([k, f]) => (c.template || '').includes(`{${k}}`) && !c[f]).map(([k]) => k);

  function window_(x) {
    if (!x.igsid || !x.last_in_utc) return { kind: 'none', until: '' };
    const last = new Date(x.last_in_utc).getTime();
    if (Date.now() < last + 864e5) return { kind: 'free', until: fmt(new Date(last + 864e5)) };
    if (Date.now() < last + 7 * 864e5) return { kind: 'agent', until: fmt(new Date(last + 7 * 864e5)) };
    return { kind: 'closed', until: fmt(new Date(last + 7 * 864e5)) };
  }
  function enrich(x) {
    const out = { ...x, area_view: x.area || x.area_auto || '' };
    out.dm_text = x.dm?.edited ? x.dm.text : render(x, campaigns.find(c => c.id === x.campaign_id) || camp);
    out.dm_edited = !!x.dm?.edited;
    out.followup_due = x.stage === 'sent' && !!x.sent_at && Date.now() - new Date(x.sent_at.replace(' ', 'T')) > 5 * 864e5;
    out.reply_window = window_(x);
    return out;
  }
  const AFTER = ['sent', 'replied', 'negotiating', 'decided', 'posted', 'declined'];
  const REPLIED = ['replied', 'negotiating', 'decided', 'posted', 'declined'];
  function summary() {
    const count = Object.fromEntries(Object.keys(STAGES).map(k => [k, items.filter(x => x.stage === k).length]));
    const sent = AFTER.reduce((a, k) => a + count[k], 0), replied = REPLIED.reduce((a, k) => a + count[k], 0);
    return { count, total: items.length, sent, replied, reply_rate: sent ? +(replied / sent * 100).toFixed(1) : null, fetched: items.length };
  }
  const inbox = { at: now() };
  const status = () => ({ ready: true, ig_username: 'laplus_shop', token_expires: '2027-02-12',
    sent_today: items.reduce((a, x) => a + (x.events || []).filter(e => ['dm', 'followup'].includes(e.kind) && e.at.startsWith(now().slice(0, 10))).length, 0),
    daily_limit: 20, period_days: 30, page_name: 'La plus', inbox_at: inbox.at, inbox_error: '', inbox_sync_min: 5,
    unread: items.filter(x => x.unread).length });
  const setStage = (x, s, note = '') => {
    if (x.stage === s) return;
    x.stage = s;
    if (s === 'sent' && !x.sent_at) x.sent_at = now();
    x.events.push({ at: now(), kind: 'stage', note: STAGES[s] + (note ? '：' + note : '') });
  };

  /* ---- 処理の記録（ジョブ） ---- */
  const job = { name: '', running: false, lines: [] };
  const log = m => { job.lines = [...job.lines, `${now().slice(11)}:${pad(new Date().getSeconds())} ${m}`].slice(-300); };
  function runJob(name, steps, gap = 700) {
    if (job.running) throw new Error(`「${job.name}」を実行中です`);
    Object.assign(job, { name, running: true });
    log(`―― ${name} 開始`);
    steps.forEach((fn, i) => setTimeout(() => {
      fn();
      if (i === steps.length - 1) { job.running = false; log(`―― ${name} 終了`); }
    }, gap * (i + 1)));
  }

  /* ---- 返信が届く演出 ---- */
  function replyLater(x, text, ms = 7000) {
    setTimeout(() => {
      const t = new Date();
      x.messages = [...(x.messages || []), { id: 'r' + Date.now(), at: fmt(t), utc: iso(t), from_me: false, text }];
      x.last_in_utc = iso(t);
      x.igsid = x.igsid || 'demo' + x.id;
      x.unread = true;
      if (['candidate', 'sent'].includes(x.stage)) { setStage(x, 'replied', 'DMの返信を受信箱で確認'); x.replied_at = fmt(t); }
      inbox.at = now();
      if (typeof window.toast === 'function') window.toast(`@${x.username} から返信が届きました（受信箱を自動で読み込み）`);
      if (typeof window.load === 'function') window.load();
    }, ms);
  }

  /* ---- リサーチ ---- */
  const research = {};
  const R_NAMES = [['gourmet_diary', 'グルメ日記', 1], ['lunch_navi', 'ランチナビ', 1], ['cafe_meguri', 'カフェめぐり', 1], ['sweets_log', 'スイーツログ', 1],
    ['ramen_club', 'ラーメン部', 1], ['mama_gohan', 'ママごはん', 1], ['tabearuki', '食べ歩き', 1], ['otoriyose_lab', 'お取り寄せ研究所', 1],
    ['yakiniku_note', '焼肉ノート', 1], ['pan_sanpo', 'パンさんぽ', 1], ['izakaya_hashigo', '居酒屋はしご', 1], ['morning_plate', '朝ごはん', 1],
    ['fashion_daily', 'ファッション', 0], ['hair_salon_official', 'ヘアサロン公式', 0], ['travel_photo', '旅の写真', 0], ['shop_official', '公式ショップ', 2],
    ['no_pr_gourmet', 'グルメ記録', 3], ['tokyo_eats', '東京グルメ', 4]];
  function makeResearch(pref) {
    if (REAL) {
      const d = REAL.research[pref];
      if (!d) throw new Error(`${pref}はtri-asに地域別の特集ページがないため、このページではリサーチできません（ツール本体ではキーワード検索で探します）`);
      return JSON.parse(JSON.stringify(d));
    }
    const s = SLUG[pref] || 'local', short = pref === '北海道' ? pref : pref.replace(/[都府県]$/, '');
    const list = R_NAMES.map(([u, label, kind], i) => {
      const username = `${s}_${u}`;
      const f = Math.round(160000 / (1 + i * 0.55));
      const food = kind !== 0, ng = kind === 3, shop = kind === 2, areaOk = kind !== 4;
      const registered = items.some(x => x.username === username);
      return { username, name: `${short}${label}`, bio: `${areaOk ? short : '東京'}の${label}を毎日発信。${ng ? 'PR案件はお受けしておりません。' : 'お仕事はDMへ。'}（デモ用の架空アカウント）`,
        followers: f, er: +(1 + (i % 6) * 0.7).toFixed(2), picture: pic(label, i), queries: [`特集（グルメ）：${s}-gourmet`, `ランキング：${s}`],
        food, area_ok: areaOk, area_guess: areaOk ? pref : '東京都', ng, shop, registered, stage: '',
        recommended: food && areaOk && !ng && !shop && !registered };
    });
    if (pref === '福岡県') items.slice(0, 3).forEach((x, i) => list.push({ username: x.username, name: x.profile.name, bio: x.profile.biography,
      followers: x.metrics.followers, er: x.metrics.eng_rate, picture: x.profile.picture, queries: [`ランキング：${s}`], food: true, area_ok: true,
      area_guess: pref, ng: false, shop: false, registered: true, stage: x.stage, recommended: false }));
    list.sort((a, b) => (b.recommended - a.recommended) || (b.followers - a.followers));
    return { pref, at: now(), queries: [`特集：${s}`, `特集（グルメ）：${s}-gourmet`, `特集（カフェ）：${s}-cafe`, `ランキング：${s}`],
      source: 'https://influencer.tri-as.co.jp/', source_name: 'インフルエンサーサーチ（tri-as）', items: list };
  }
  const latest = pref => {
    const d = research[pref];
    if (!d) return null;
    d.items.forEach(r => { const x = items.find(y => y.username === r.username); r.registered = !!x; r.stage = x?.stage || ''; });
    return d;
  };

  /* ---- ルーティング ---- */
  function route(method, url, b) {
    const u = new URL(url, location.href), p = u.pathname.replace(/^.*?\/api\//, '/api/');
    if (method === 'GET') {
      if (p === '/api/list') return { influencers: items.map(enrich), stages: STAGES, campaigns, missing: Object.fromEntries(campaigns.map(c => [c.id, missing(c)])),
        prefs: PREFS, vars: VARS, summary: summary(), status: status() };
      if (p === '/api/jobs') return { ...job, lines: job.lines.slice(-150) };
      if (p === '/api/config') return { config: { meta: { access_token: '●●●●demo', ig_user_id: '17841400000000000', ig_username: 'laplus_shop',
        api_version: 'v24.0', app_id: '1234567890', app_secret: '●●●●demo', token_expires: '2027-02-12' },
        rules: { period_days: 30, daily_dm_limit: 20, followup_days: 5, fetch_interval_sec: 2, inbox_sync_min: 5 } }, status: status() };
      if (p === '/api/research') {
        const pref = u.searchParams.get('pref');
        return { latest: pref ? latest(pref) : null, history: Object.fromEntries(Object.values(research).map(d =>
          [d.pref, { at: d.at, count: d.items.length, new: d.items.filter(r => r.recommended).length }])) };
      }
    }
    if (p === '/api/research') {
      const pref = b.pref;
      if (!pref) throw new Error('都道府県を選んでください');
      const d = makeResearch(pref);
      const labels = d.queries.slice(0, -1);
      runJob(`${pref}のグルメアカウントをリサーチ`, [
        ...labels.map(q => () => log(`${q} を読み込み`)),
        () => { research[pref] = d; log(`${d.queries.at(-1)} を読み込み → ${pref}：${d.items.length}件（新しい候補 ${d.items.filter(r => r.recommended && !r.registered).length}件）`); },
      ]);
      return { ok: true };
    }
    if (p === '/api/research/add') {
      const d = research[b.pref];
      const added = [];
      b.usernames.forEach(name => {
        const r = d.items.find(x => x.username === name);
        if (!r || items.some(x => x.username === name)) return;
        const x = { id: 'd' + (++seq), username: name, area: b.pref, area_auto: '', memo: `グルメ系リサーチ ${now().slice(0, 10)}（tri-as）`,
          campaign_id: b.campaign_id || 'c1', stage: 'candidate', added_at: now(), call_name: r.name, profile: { name: r.name, biography: r.bio, picture: r.picture },
          metrics: {}, history: [], events: [{ at: now(), kind: 'add', note: b.pref }], ref: { followers: r.followers, er: r.er, as_of: `${now().slice(0, 10)}の取得値`,
            source_name: 'インフルエンサーサーチ（tri-as）', source: 'https://influencer.tri-as.co.jp/' } };
        items.push(x);
        added.push(x);
      });
      if (added.length && b.fetch) runJob(`数値の取得（${added.length}件）`, added.map((x, i) => () => {
        x.metrics = metrics(x.ref.followers, i + 2); x.posts = posts(x.ref.followers, i + 2); x.fetched_at = now();
        log(`@${x.username}：フォロワー ${x.metrics.followers.toLocaleString()}・30日の投稿 ${x.metrics.posts}件・リール平均再生 ${x.metrics.views_avg.toLocaleString()}`);
      }), 350);
      return { added: added.length, dup: b.usernames.length - added.length };
    }
    if (p === '/api/inbox/sync') {
      inbox.at = now();
      return { result: { conversations: 24, matched: items.filter(x => x.messages?.length).length, new_messages: 0, replied: [], sent: [], unknown: 18 }, status: status() };
    }
    if (p === '/api/fetch') {
      const ids = items.filter(x => x.metrics?.followers).map(x => x.id);
      runJob(`数値の取得（${ids.length}件）`, ids.map(id => () => { const x = items.find(y => y.id === id); x.fetched_at = now(); log(`@${x.username}：フォロワー ${x.metrics.followers.toLocaleString()}`); }), 200);
      return { ok: true, count: ids.length };
    }
    if (p === '/api/jobs/stop') return { ok: true };
    if (p === '/api/campaign/preview') {
      const c = { ...camp, ...b };
      return { text: render({ username: 'sample_gourmet', call_name: '〇〇', area: '福岡県', note_line: '（ここに相手ごとのひとことが入ります）' }, c), missing: missing(c) };
    }
    if (p === '/api/campaign') { Object.assign(camp, b, { id: camp.id }); return camp; }
    if (p === '/api/campaign/delete') throw new Error('デモでは案件を消せません');
    if (p === '/api/add') {
      const names = (b.text || '').split(/[\n,、]/).map(s => s.trim().replace(/^.*instagram\.com\//, '').replace(/[@/]/g, '').toLowerCase()).filter(Boolean);
      let added = 0;
      names.forEach(n => { if (items.some(x => x.username === n)) return; added++;
        items.push({ id: 'd' + (++seq), username: n, area: b.area || '', area_auto: '', memo: b.memo || '', campaign_id: 'c1', stage: 'candidate', added_at: now(),
          profile: { picture: pic(n, seq) }, metrics: {}, history: [], events: [{ at: now(), kind: 'add', note: b.area || '' }] }); });
      return { added, dup: names.length - added, bad: [] };
    }
    if (p.startsWith('/api/config')) throw new Error('デモでは設定を変えられません');
    const m = p.match(/^\/api\/inf\/([^/]+)\/?([a-z_]*)$/);
    if (m) {
      const x = items.find(y => y.id === m[1]);
      if (!x) throw new Error('見つかりません');
      const act = m[2];
      if (act === '') {
        ['area', 'call_name', 'note_line', 'memo', 'campaign_id', 'fee', 'pr_post_url'].forEach(k => { if (k in b) x[k] = b[k]; });
        if ('dm_text' in b) x.dm = { text: b.dm_text, edited: true };
        if (b.reset_dm) delete x.dm;
        if (b.stage) setStage(x, b.stage);
        return enrich(x);
      }
      if (act === 'sent') {
        const kind = x.stage === 'sent' ? 'followup' : 'dm';
        x.sent_texts = [...(x.sent_texts || []), { at: now(), text: b.text }];
        x.events.push({ at: now(), kind, note: kind === 'dm' ? '初回' : '再送' });
        if (['candidate', 'skipped'].includes(x.stage)) setStage(x, 'sent');
        x.messages = x.messages?.length ? [...x.messages, { id: 's' + Date.now(), at: now(), from_me: true, text: b.text }] : x.messages;
        if (!x.messages?.length) {
          x._pending = b.text;
          replyLater(x, REPLIES[x.username.length % REPLIES.length]);
          setTimeout(() => { if (x._pending) { x.messages = [{ id: 's' + Date.now(), at: x.sent_at, from_me: true, text: x._pending }, ...(x.messages || [])]; delete x._pending; } }, 6900);
        }
        return enrich(x);
      }
      if (act === 'message') {
        const text = (b.text || '').trim();
        if (!text) throw new Error('送る文面が空です');
        if (window_(x).kind === 'none') throw new Error('この相手からはまだメッセージが来ていません');
        x.messages = [...(x.messages || []), { id: 'o' + Date.now(), at: now(), from_me: true, text, via: 'tool' }];
        x.unread = false;
        x.events.push({ at: now(), kind: 'message', note: text.slice(0, 40) });
        replyLater(x, 'ありがとうございます！承知しました。商品の到着を楽しみにしています。', 6000);
        return { ...enrich(x), sent_parts: 1 };
      }
      if (act === 'seen') { x.unread = false; return enrich(x); }
      if (act === 'fetch') { x.fetched_at = now(); return enrich(x); }
      if (act === 'delete') { items.splice(items.indexOf(x), 1); return { ok: true }; }
    }
    throw new Error('デモでは使えない操作です');
  }

  const realFetch = window.fetch.bind(window);
  window.fetch = async (url, opt = {}) => {
    if (typeof url !== 'string' || !url.includes('/api/')) return realFetch(url, opt);
    try {
      const data = route(opt.method || 'GET', url, opt.body ? JSON.parse(opt.body) : {});
      return new Response(JSON.stringify(data), { status: 200, headers: { 'Content-Type': 'application/json' } });
    } catch (e) {
      return new Response(JSON.stringify({ error: e.message }), { status: 400, headers: { 'Content-Type': 'application/json' } });
    }
  };
})();
