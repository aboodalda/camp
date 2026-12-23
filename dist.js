// كشف استلام التوزيعات
// العلامة محفوظة داخل وثيقة الأسرة: family.dist[id] = {at, name, date, del}
// at = وقت الاستلام (0 = لم يستلم). تعمل بدون إنترنت وتتزامن مثل باقي البيانات.
(() => {
  let api, filter = 'no', query = '';
  const esc = v => api.Ie(v);
  const key = () => 'camp_dists_' + api.uid;
  const today = () => new Date(Date.now() - new Date().getTimezoneOffset() * 6e4).toISOString().slice(0, 10);
  const local = () => { try { return JSON.parse(localStorage.getItem(key())) || []; } catch { return []; } };
  const saveLocal = l => { try { localStorage.setItem(key(), JSON.stringify(l)); } catch {} };
  const currentId = () => (location.hash.match(/^#\/dist\/([^/]+)/) || [])[1];
  const got = (f, id) => f.dist?.[id]?.at || 0;
  const norm = s => api.sn(String(s ?? '')).replace(/[أإآ]/g, 'ا').replace(/ة/g, 'ه').replace(/ى/g, 'ي').trim().toLowerCase();
  const time = t => new Date(t).toLocaleString('ar-EG-u-nu-latn', { month: 'numeric', day: 'numeric', hour: '2-digit', minute: '2-digit' });

  // كل التوزيعات: المحفوظة على الجهاز + الموجودة في بيانات الأسر
  function all() {
    const m = new Map(local().map(d => [d.id, d])), dead = new Set();
    api.families.forEach(f => Object.entries(f.dist || {}).forEach(([id, v]) => {
      if (v.del) dead.add(id);
      else if (!m.has(id)) m.set(id, { id, name: v.name, date: v.date });
    }));
    return [...m.values()].filter(d => !dead.has(d.id)).sort((a, b) => b.id.localeCompare(a.id));
  }
  const find = id => all().find(d => d.id === id);
  const count = id => api.families.filter(f => got(f, id)).length;

  function mark(f, d, on) {
    api.Ji(f.id, { dist: { ...f.dist, [d.id]: { at: on ? Date.now() : 0, name: d.name, date: d.date, del: false } } });
  }

  const head = (title, sub, back) => `<header class="hdr"><a class="icon-btn" href="${back}" aria-label="رجوع">${api.de('chevR')}</a>
    <div class="hdr-t"><h1>${title}</h1>${sub ? `<span class="mute small">${sub}</span>` : ''}</div></header>`;

  function listPage() {
    const items = all().map(d => `<a class="card" href="#/dist/${d.id}"><span class="meta"><b>${esc(d.name)}</b>
      <small>${esc(d.date)} · استلم ${count(d.id)} من ${api.families.length}</small></span><span class="chev">${api.de('chevL')}</span></a>`).join('');
    return `<main class="screen">${head('التوزيعات', '', '#/')}
      <div class="field"><label for="ds-name">اسم التوزيعة</label><input id="ds-name" type="text" placeholder="مثلاً: طرد غذائي" autocomplete="off"></div>
      <div class="field"><label for="ds-date">التاريخ</label><input id="ds-date" type="date" value="${today()}"></div>
      <button type="button" class="btn" data-dist="new">توزيعة جديدة</button>
      ${items || '<p class="empty">لا توجد توزيعات بعد.</p>'}</main>`;
  }

  function rows(d) {
    const q = norm(query);
    const list = api.families.filter(f => (filter === 'all' || (filter === 'yes') === !!got(f, d.id)) &&
      (!q || String(f.seq || '') === q || norm([f.name, f.nid, f.tent].join(' ')).includes(q)));
    return list.map(f => {
      const t = got(f, d.id);
      return `<div class="card"><span class="meta"><b>${esc(f.name)}</b>
        <small>${f.seq ? '#' + f.seq + ' · ' : ''}${f.tent ? 'خيمة ' + esc(f.tent) + ' · ' : ''}${t ? 'استلم ' + time(t) : 'لم يستلم'}</small></span>
        <button type="button" class="ds-mark ${t ? 'on' : ''}" data-dist="toggle" data-id="${esc(f.id)}">${t ? '✓ استلم' : 'تسليم'}</button></div>`;
    }).join('') || '<p class="empty">لا توجد أسر هنا.</p>';
  }

  function detailPage(d) {
    const n = count(d.id), total = api.families.length;
    const tab = (v, label) => `<button type="button" class="${filter === v ? 'on' : ''}" data-dist="filter" data-v="${v}">${label}</button>`;
    return `<main class="screen">${head(esc(d.name), esc(d.date), '#/dist')}
      <div class="ds-count"><b>${n}</b> من ${total} استلموا · باقي <b>${total - n}</b></div>
      <button type="button" class="btn" data-act="scan">${api.de('qr', 22)}<span>مسح بطاقة للتسليم</span></button>
      <div class="field"><input id="ds-q" type="search" placeholder="ابحث بالاسم أو رقم البطاقة أو الخيمة" value="${esc(query)}" aria-label="بحث"></div>
      <div class="seg">${tab('no', 'لم يستلم')}${tab('yes', 'استلم')}${tab('all', 'الكل')}</div>
      <div id="ds-rows" class="ds-rows">${rows(d)}</div>
      <button type="button" class="btn ghost" data-dist="export">${api.de('download', 22)}<span>تصدير الكشف (Excel)</span></button>
      <button type="button" class="btn-text danger" data-dist="delete">حذف هذه التوزيعة</button></main>`;
  }

  const render = id => { const d = id && find(id); return d ? detailPage(d) : listPage(); };
  function refresh() {
    const y = scrollY, app = document.getElementById('app');
    app.className = 'noanim';
    app.innerHTML = render(currentId());
    scrollTo(0, y);
  }

  function exportCsv(d) {
    const data = [['رقم البطاقة', 'اسم رب الأسرة', 'رقم الهوية', 'رقم الخيمة', 'رقم الجوال', 'الاستلام', 'وقت الاستلام', 'التوقيع']];
    api.families.forEach(f => {
      const t = got(f, d.id);
      data.push([f.seq || '', f.name, api.Lr(f.nid), f.tent || '', api.Lr(f.phone), t ? 'استلم' : 'لم يستلم', t ? time(t) : '', '']);
    });
    api.Eu(`distribution-${d.date}.csv`, 'text/csv;charset=utf-8', api.WC(data));
  }

  document.addEventListener('input', e => {
    if (e.target.id !== 'ds-q') return;
    query = e.target.value;
    const d = find(currentId());
    if (d) document.getElementById('ds-rows').innerHTML = rows(d);
  });

  document.addEventListener('click', async e => {
    const el = e.target.closest('[data-dist]');
    if (!el) return;
    const act = el.dataset.dist, d = find(currentId());
    if (act === 'new') {
      const name = document.getElementById('ds-name').value.trim();
      if (!name) return api.Ze('اكتب اسم التوزيعة');
      const n = { id: 'd' + Date.now(), name, date: document.getElementById('ds-date').value || today() };
      saveLocal([...local(), n]);
      filter = 'no'; query = '';
      location.hash = '#/dist/' + n.id;
    } else if (!d) return;
    else if (act === 'filter') { filter = el.dataset.v; refresh(); }
    else if (act === 'toggle') {
      const f = api.families.find(x => x.id === el.dataset.id);
      if (!f) return;
      if (got(f, d.id) && !await api.Cu('إلغاء الاستلام', `إلغاء استلام أسرة ${f.name}؟`, 'إلغاء الاستلام')) return;
      mark(f, d, !got(f, d.id));
      refresh();
    } else if (act === 'export') exportCsv(d);
    else if (act === 'delete') {
      if (!await api.Cu('حذف التوزيعة', `سيتم حذف «${d.name}» وكشف استلامها. لا يمكن التراجع.`)) return;
      api.families.filter(f => f.dist?.[d.id]).forEach(f =>
        api.Ji(f.id, { dist: { ...f.dist, [d.id]: { at: 0, name: d.name, date: d.date, del: true } } }));
      saveLocal(local().filter(x => x.id !== d.id));
      location.hash = '#/dist';
    }
  });

  window.Dist = {
    init: a => { api = a; },
    render,
    entry: () => '<a class="btn ghost" href="#/dist">📦 كشف استلام التوزيعات</a>',
    // يُستدعى عند مسح بطاقة: إذا كنا داخل توزيعة نسجل الاستلام
    onScan(f, box) {
      const id = currentId(), d = id && find(id);
      if (!d) return false;
      const before = got(f, id);
      if (!before) { mark(f, d, true); refresh(); }
      box.innerHTML = `<div class="sr ${before ? 'bad' : ''}" style="--cc:#5ED3B8">
        <h3>${esc(f.name)}</h3>
        <p><b>${before ? '⚠️ استلم من قبل: ' + time(before) : '✅ تم تسجيل الاستلام'}</b></p>
        <p>${f.seq ? '#' + f.seq + ' · ' : ''}${esc(f.nid || '')}</p>
        <div class="sr-btns"><button type="button" class="btn" data-act="scan-again">مسح التالي</button></div></div>`;
      return true;
    }
  };
})();
