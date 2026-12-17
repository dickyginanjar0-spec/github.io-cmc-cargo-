
{
// ================== KONFIGURASI ==================
const SUPABASE_URL = 'https://ruvrryerpvlmhannyfql.supabase.co';
const SUPABASE_KEY = 'sb_publishable_S5pruHWMp9aYNK3VMU8cjw_p1x70zAk';
const sb = window.supabase.createClient(SUPABASE_URL, SUPABASE_KEY);
window.sb = sb;

const S = { user: null, me: null, pt: null, m: {} };
const MASTERS = ['customer', 'layanan', 'titik', 'rute', 'rute_titik', 'tarif', 'agen', 'armada', 'driver'];
const STATUS = { draft: ['Belum dipickup', ''], dipickup: ['Dipickup', 't-blue'], di_gudang: ['Di gudang', 't-blue'], dimuat: ['Dimuat', 't-blue'],
  dalam_perjalanan: ['Dalam perjalanan', 't-blue'], tiba_titik: ['Tiba di titik', 't-warn'], terkirim: ['Terkirim', 't-ok'],
  pod_lengkap: ['POD lengkap', 't-ok'], ditagih: ['Ditagih', 't-ok'], batal: ['Batal', 't-bad'] };
const JENIS = [['pickup', 'Pickup'], ['gudang', 'Masuk gudang'], ['muat', 'Muat truk'], ['bongkar', 'Bongkar di titik']];
const JNAMA = { pickup: 'Pickup', gudang: 'Masuk gudang', muat: 'Muat truk', checkpoint: 'Checkpoint', bongkar: 'Bongkar di titik', terima: 'Diterima' };
const PERAN = { owner: 'Owner', admin: 'Admin', gudang: 'Gudang / checker', driver: 'Driver', collect: 'Penagihan' };

// ================== UTIL ==================
const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => [...r.querySelectorAll(s)];
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const num = n => Number(n || 0).toLocaleString('id-ID', { maximumFractionDigits: 2 });
const rp = n => n == null ? '–' : 'Rp ' + Math.round(n).toLocaleString('id-ID');
const H = 3600e3;
const tf = t => t ? new Date(t).toLocaleString('id-ID', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' }) : '';
const tgl = t => t ? new Date(t).toLocaleDateString('id-ID', { day: 'numeric', month: 'short', year: 'numeric' }) : '';
const ago = t => { const h = (Date.now() - new Date(t)) / H; return h < 1 ? Math.max(1, Math.round(h * 60)) + ' menit lalu' : h < 48 ? Math.round(h) + ' jam lalu' : Math.round(h / 24) + ' hari lalu'; };
const today = () => new Date(Date.now() + 7 * H).toISOString().slice(0, 10);
const tag = st => { const s = STATUS[st] || [st, '']; return `<span class="tag ${s[1]}">${esc(s[0])}</span>`; };
const nm = (tbl, id) => (S.m[tbl] || []).find(x => x.id === id)?.nama || '';
function toast(msg, err) { const d = document.createElement('div'); d.textContent = msg; if (err) d.className = 'e'; $('#toast').appendChild(d); setTimeout(() => d.remove(), err ? 6000 : 3000); }
async function q(p) { const { data, error } = await p; if (error) { toast(error.message, true); throw error; } return data; }
window.closeModal = () => { $('#modal').classList.add('hidden'); $('#modal-body').innerHTML = ''; };
function openModal(html) { $('#modal-body').innerHTML = html; $('#modal').classList.remove('hidden'); $('#modal').scrollTop = 0; }
const opts = (rows, sel, label = r => r.nama, empty) => (empty ? `<option value="">${esc(empty)}</option>` : '') + rows.map(r => `<option value="${esc(r.id)}" ${r.id === sel ? 'selected' : ''}>${esc(label(r))}</option>`).join('');
const isAdmin = () => ['owner', 'admin'].includes(S.me?.peran);
const lihatHarga = () => ['owner', 'admin', 'collect'].includes(S.me?.peran);
function qrSvg(text, size) {
  const qr = new QRLib.QRCode(-1, QRLib.L.M); qr.addData(text); qr.make();
  const n = qr.getModuleCount(); let p = '';
  for (let r = 0; r < n; r++) for (let c = 0; c < n; c++) if (qr.isDark(r, c)) p += `M${c + 2},${r + 2}h1v1h-1z`;
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${n + 4} ${n + 4}" width="${size}" height="${size}" shape-rendering="crispEdges"><rect width="100%" height="100%" fill="#fff"/><path d="${p}" fill="#000"/></svg>`;
}
function beep(kind) {
  try {
    const a = beep.ctx = beep.ctx || new (window.AudioContext || window.webkitAudioContext)();
    const seq = kind === 'ok' ? [[1046, .12]] : kind === 'warn' ? [[660, .14], [660, .14]] : [[220, .55]];
    let t = a.currentTime;
    seq.forEach(([f, d]) => { const o = a.createOscillator(), g = a.createGain(); o.frequency.value = f; o.type = kind === 'bad' ? 'square' : 'sine'; g.gain.value = .25; o.connect(g); g.connect(a.destination); o.start(t); o.stop(t + d); t += d + .08; });
  } catch (e) {}
  if (navigator.vibrate) navigator.vibrate(kind === 'ok' ? 80 : kind === 'warn' ? [80, 60, 80] : [400, 100, 400]);
}
function getPos() { return new Promise(ok => { if (!navigator.geolocation) return ok([null, null]); navigator.geolocation.getCurrentPosition(p => ok([p.coords.latitude, p.coords.longitude]), () => ok([null, null]), { timeout: 6000, maximumAge: 60000 }); }); }
function loadScript(src) { return new Promise((ok, no) => { const s = document.createElement('script'); s.src = src; s.onload = ok; s.onerror = () => no(new Error('Gagal memuat ' + src)); document.head.appendChild(s); }); }

// hitung berat tagih di browser (sama dengan rumus server; angka final dari server)
function pilihTarif(layanan_id, titik_id, customer_id) {
  const td = today();
  return (S.m.tarif || []).filter(t => t.aktif && t.layanan_id === layanan_id && t.titik_tujuan_id === titik_id && t.berlaku_mulai <= td && (!t.customer_id || t.customer_id === customer_id))
    .sort((a, b) => (!!b.customer_id - !!a.customer_id) || b.berlaku_mulai.localeCompare(a.berlaku_mulai))[0];
}
function hitung(d) {
  const L = (S.m.layanan || []).find(x => x.id === d.layanan_id); if (!L) return null;
  let kg = 0, cm3 = 0; d.koli.forEach(k => { kg += +k.berat_kg || 0; cm3 += (+k.panjang_cm || 0) * (+k.lebar_cm || 0) * (+k.tinggi_cm || 0); });
  let m3, vol; if (L.satuan_volume === 'm3') { m3 = cm3 / L.pembagi_volume; vol = m3 * (+L.kg_per_m3 || 1000); } else { m3 = cm3 / 1e6; vol = cm3 / L.pembagi_volume; }
  const t = pilihTarif(d.layanan_id, d.titik_tujuan_id, d.customer_id); const min = t ? +t.min_kg : 0;
  const raw = Math.max(kg, vol, min); const pb = +L.pembulatan_kg || 1; const tagih = Math.ceil(raw / pb - 1e-9) * pb;
  const basis = raw === min && min > 0 && min >= kg && min >= vol ? 'min' : vol >= kg ? 'vol' : 'kg';
  return { L, kg, vol, m3, min, tagih, t, basis, total: t ? Math.round(tagih * t.harga_per_kg * (1 + (+L.markup_persen || 0) / 100)) : null };
}

// ================== START ==================
async function start() {
  const ag = location.hash.match(/^#agen=([A-Za-z0-9]+)/);
  if (ag) return pageAgen(ag[1]);
  const { data: { session } } = await sb.auth.getSession();
  if (!session) return renderLogin();
  S.user = session.user;
  const me = await sb.from('pengguna').select('*').eq('id', S.user.id).maybeSingle();
  if (me.error) return fatal(me.error.message);
  if (!me.data) return renderOnboard();
  if (!me.data.aktif) return renderInfo('Akun dinonaktifkan', 'Hubungi owner perusahaanmu untuk mengaktifkan kembali.');
  S.me = me.data;
  S.pt = await q(sb.from('perusahaan').select('*').eq('id', S.me.perusahaan_id).single());
  await loadMaster();
  renderShell();
  window.addEventListener('hashchange', () => go());
  go();
}
sb.auth.onAuthStateChange(ev => { if (ev === 'SIGNED_OUT') { location.hash = ''; location.reload(); } });
async function loadMaster(only) {
  const list = only ? [].concat(only) : MASTERS;
  const res = await Promise.all(list.map(t => q(sb.from(t).select('*').order(t === 'rute_titik' ? 'urutan' : t === 'tarif' ? 'berlaku_mulai' : t === 'armada' ? 'plat' : 'nama', { ascending: t !== 'tarif' }))));
  list.forEach((t, i) => S.m[t] = res[i]);
}
function fatal(msg) { $('#app').innerHTML = `<div class="login"><div class="box b-bad">${esc(msg)}</div><p class="note">Pastikan file <b>cmc-setup.sql</b> sudah dijalankan di Supabase.</p><button onclick="sb.auth.signOut()">Keluar</button></div>`; }
function renderInfo(t, msg) { $('#app').innerHTML = `<div class="login"><h1>${esc(t)}</h1><p class="lead">${esc(msg)}</p><button onclick="sb.auth.signOut()">Keluar</button></div>`; }

function renderLogin() {
  $('#app').innerHTML = `<div class="login">
    <div class="brand" style="margin-bottom:18px"><div class="logo">CMC</div>Cargo Monitoring Center</div>
    <h1 id="lg-t">Masuk</h1><p class="lead" id="lg-l">Masuk dengan email dan password akunmu.</p>
    <form id="lg"><label class="f">Email<input id="lg-email" type="email" autocomplete="username" required></label>
    <label class="f">Password<input id="lg-pass" type="password" autocomplete="current-password" minlength="6" required></label>
    <div style="display:flex;gap:8px;margin-top:16px;align-items:center"><button class="pri" id="lg-go">Masuk</button><span class="sp"></span><a href="#" id="lg-toggle" class="note">Belum punya akun? Daftar</a></div></form></div>`;
  let daftar = false;
  $('#lg-toggle').onclick = e => { e.preventDefault(); daftar = !daftar; $('#lg-t').textContent = daftar ? 'Daftar akun' : 'Masuk';
    $('#lg-l').textContent = daftar ? 'Buat akun dengan email dan password (minimal 6 karakter).' : 'Masuk dengan email dan password akunmu.';
    $('#lg-go').textContent = daftar ? 'Daftar' : 'Masuk'; e.target.textContent = daftar ? 'Sudah punya akun? Masuk' : 'Belum punya akun? Daftar'; };
  $('#lg').onsubmit = async e => {
    e.preventDefault(); const email = $('#lg-email').value.trim(), password = $('#lg-pass').value; $('#lg-go').disabled = true;
    if (daftar) {
      const { data, error } = await sb.auth.signUp({ email, password, options: { emailRedirectTo: location.href.split('#')[0] } });
      $('#lg-go').disabled = false;
      if (error) return toast(error.message, true);
      if (!data.session) return renderInfo('Cek email kamu', `Link konfirmasi sudah dikirim ke ${email}. Klik link itu, lalu kembali ke halaman ini dan masuk.`);
      location.reload();
    } else {
      const { error } = await sb.auth.signInWithPassword({ email, password }); $('#lg-go').disabled = false;
      if (error) return toast(error.message === 'Invalid login credentials' ? 'Email atau password salah' : error.message, true);
      location.reload();
    }
  };
}
function renderOnboard() {
  $('#app').innerHTML = `<div class="login" style="max-width:560px">
    <div class="brand" style="margin-bottom:18px"><div class="logo">CMC</div>Cargo Monitoring Center</div>
    <h1>Selamat datang</h1><p class="lead">Akun <b>${esc(S.user.email)}</b> belum terhubung ke perusahaan mana pun.</p>
    <div class="panel"><h2>Saya staf (admin, gudang, driver)</h2><p class="note" style="margin:0">Kirim email ini ke owner perusahaanmu. Owner menambahkannya di <b>Pengaturan → Pengguna</b>, lalu muat ulang halaman ini.</p>
      <div class="copyline" style="margin-top:10px"><code>${esc(S.user.email)}</code><button class="sm" type="button" id="ob-reload">Muat ulang</button></div></div>
    <form class="panel" id="ob"><h2>Saya pemilik usaha cargo</h2><p class="note" style="margin:0">Buat perusahaan baru. Akun ini otomatis menjadi owner.</p>
      <label class="f">Nama perusahaan<input id="ob-pt" required placeholder="PT Maju Cargo"></label>
      <label class="f">Nama kamu<input id="ob-nama" required></label>
      <label class="f">No. HP / WA<input id="ob-hp" inputmode="tel"></label>
      <button class="pri" style="margin-top:14px">Buat perusahaan</button></form>
    <button type="button" onclick="sb.auth.signOut()">Keluar</button></div>`;
  $('#ob-reload').onclick = () => location.reload();
  $('#ob').onsubmit = async e => { e.preventDefault();
    await q(sb.rpc('daftar_perusahaan', { p_nama_perusahaan: $('#ob-pt').value, p_nama_saya: $('#ob-nama').value, p_hp: $('#ob-hp').value || null }));
    toast('Perusahaan dibuat'); location.reload(); };
}

// ================== SHELL ==================
const PAGES = {
  dashboard: ['Dashboard', pgDashboard, 0], stt: ['STT', pgStt, 0], scan: ['Scan', pgScan, 0], manifest: ['Manifest', pgManifest, 0],
  lacak: ['Lacak STT', pgLacak, 0], master: ['Data master', pgMaster, 1], pengaturan: ['Pengaturan', pgPengaturan, 1]
};
const boleh = p => !PAGES[p][2] || isAdmin();
function renderShell() {
  $('#app').innerHTML = `<div class="top"><div class="brand">${S.pt.logo ? `<img class="logoimg" src="${S.pt.logo}" alt="">` : '<div class="logo">CMC</div>'}${esc(S.pt.nama)}</div>
    <div class="who">${esc(S.me.nama)}<br>${esc(PERAN[S.me.peran] || S.me.peran)}</div><button class="sm" type="button" onclick="sb.auth.signOut()">Keluar</button></div>
    <nav>${Object.entries(PAGES).filter(([k]) => boleh(k)).map(([k, v]) => `<a href="#${k}" data-p="${k}">${v[0]}</a>`).join('')}</nav><main id="main"></main>`;
}
let leave = null;
async function go() {
  let p = location.hash.slice(1).split('/')[0];
  if (!PAGES[p] || !boleh(p)) p = 'dashboard';
  if (leave) { leave(); leave = null; }
  $$('nav a').forEach(a => a.classList.toggle('on', a.dataset.p === p));
  const el = $('#main'); el.innerHTML = '<p class="note">Memuat…</p>';
  try { await PAGES[p][1](el); } catch (e) { console.error(e); el.innerHTML = `<div class="box b-bad">Gagal memuat: ${esc(e.message)}</div>`; }
}

// ================== DASHBOARD ==================
async function pgDashboard(el) {
  const since = new Date(Date.now() - 45 * 24 * H).toISOString();
  const [stt, mans] = await Promise.all([
    q(sb.from('v_stt').select('*').gte('created_at', since).order('created_at', { ascending: false })),
    q(sb.from('manifest').select('*, manifest_item(koli_id, titik_drop_id, koli(stt_id))').in('status', ['dimuat', 'berangkat']).order('created_at', { ascending: false }))
  ]);
  const aktif = stt.filter(s => !['terkirim', 'pod_lengkap', 'ditagih', 'batal'].includes(s.status));
  const al = [], now = Date.now();
  aktif.forEach(s => {
    const last = s.scan_terakhir ? new Date(s.scan_terakhir).getTime() : null;
    if (s.koli_pickup > 0 && s.koli_gudang > 0 && s.koli_gudang < s.koli_pickup) al.push(['bad', `Selisih koli ${s.no_stt}`, `Pickup ${s.koli_pickup} koli, masuk gudang baru ${s.koli_gudang}. ${s.customer} ke ${s.tujuan}.`]);
    else if (s.koli_gudang > 0 && s.koli_gudang < s.jml_koli && last && now - last > 6 * H) al.push(['warn', `Koli belum lengkap ${s.no_stt}`, `Baru ${s.koli_gudang}/${s.jml_koli} koli masuk gudang.`]);
    if (s.status === 'di_gudang' && last && now - last > 24 * H) al.push(['warn', `Tertahan di gudang ${Math.round((now - last) / H)} jam`, `${s.no_stt} · ${s.jml_koli} koli ke ${s.tujuan}, belum dimuat.`]);
    if (s.status === 'tiba_titik' && last && now - last > 8 * H) al.push(['warn', `Belum ada bukti terima ${s.no_stt}`, `Sudah dibongkar di ${s.tujuan} ${ago(last)}, agen belum konfirmasi.`]);
    if (s.status === 'draft' && now - new Date(s.created_at) > 24 * H) al.push(['warn', `Belum dipickup ${s.no_stt}`, `Dibuat ${ago(s.created_at)} untuk ${s.customer}.`]);
    if (s.lead_time_hari && s.scan_pertama) { const sisa = (new Date(s.scan_pertama).getTime() + s.lead_time_hari * 24 * H - now) / H;
      if (sisa < 0) al.push(['bad', `Over SLA ${s.no_stt}`, `Lewat ${Math.round(-sisa)} jam dari target ${s.lead_time_hari} hari (${s.layanan}). Status: ${(STATUS[s.status] || [s.status])[0].toLowerCase()}.`]);
      else if (sisa < 12) al.push(['warn', `SLA tinggal ${Math.round(sisa)} jam`, `${s.no_stt} ke ${s.tujuan}, status ${(STATUS[s.status] || [s.status])[0].toLowerCase()}.`]); }
  });
  al.sort((a, b) => (a[0] === 'bad' ? 0 : 1) - (b[0] === 'bad' ? 0 : 1));
  const done = stt.filter(s => s.pod_waktu), tepat = done.filter(s => s.lead_time_hari && s.scan_pertama && new Date(s.pod_waktu) <= new Date(new Date(s.scan_pertama).getTime() + s.lead_time_hari * 24 * H));
  const tagih = {}; stt.filter(s => ['terkirim', 'pod_lengkap'].includes(s.status) && !s.invoice_id).forEach(s => { const v = tagih[s.customer] = tagih[s.customer] || { n: 0, kg: 0, tot: 0 }; v.n++; v.kg += +s.berat_tagih || 0; v.tot += +s.total_biaya || 0; });
  const k = [[aktif.length, 'STT berjalan'], [aktif.reduce((a, s) => a + +s.jml_koli, 0), 'Koli berjalan'], [done.length ? Math.round(tepat.length / done.length * 100) + '%' : '–', 'Tepat waktu (SLA)'], [stt.filter(s => s.status === 'tiba_titik').length, 'Menunggu bukti terima']];
  el.innerHTML = `<h1>${al.length ? `${al.length} hal perlu tindakan` : 'Semua aman'}</h1>
    <p class="lead">${esc(S.pt.nama)} · data 45 hari terakhir · ${mans.length} manifest sedang jalan.</p>
    <div class="kpis">${k.map(x => `<div class="kpi"><b>${x[0]}</b><span>${x[1]}</span></div>`).join('')}</div>
    <div id="routes"></div>
    <div class="grid2"><div class="panel"><h2>Perlu tindakan</h2>${al.length ? al.map(x => `<div class="alert"><span class="dot" style="background:var(--${x[0] === 'bad' ? 'red' : 'amber'})"></span><div><b>${esc(x[1])}</b><p>${esc(x[2])}</p></div></div>`).join('') : '<p class="note">Tidak ada yang perlu ditindak.</p>'}</div>
    ${lihatHarga() ? `<div class="panel"><h2>Siap ditagih</h2><p class="note" style="margin-top:-6px">STT sudah ada bukti terima, belum masuk invoice.</p><div class="scroll"><table><tr><th>Customer</th><th class="num">STT</th><th class="num">Kg tagih</th><th class="num">Total</th></tr>
      ${Object.keys(tagih).length ? Object.entries(tagih).map(([c, v]) => `<tr><td>${esc(c)}</td><td class="num">${v.n}</td><td class="num">${num(v.kg)}</td><td class="num">${rp(v.tot)}</td></tr>`).join('') : '<tr><td colspan="4" class="note">Belum ada.</td></tr>'}</table></div></div>` : ''}</div>`;
  const sttById = Object.fromEntries(stt.map(s => [s.id, s]));
  $('#routes').innerHTML = mans.map(m => routeFig(m, sttById)).join('');
}
function routeFig(m, sttById) {
  const stops = (S.m.rute_titik || []).filter(r => r.rute_id === m.rute_id).sort((a, b) => a.urutan - b.urutan);
  if (!stops.length) return '';
  const per = {}; m.manifest_item.forEach(it => { const v = per[it.titik_drop_id] = per[it.titik_drop_id] || [0, 0]; v[1]++; const s = sttById[it.koli?.stt_id]; if (s && ['tiba_titik', 'terkirim', 'pod_lengkap', 'ditagih'].includes(s.status)) v[0]++; });
  let pos = 0; stops.forEach((s, i) => { const v = per[s.titik_id]; if (v && v[0] === v[1] && v[1] > 0) pos = i + 1; });
  if (m.status !== 'berangkat') pos = 0;
  const W = 1000, n = stops.length + 1, x = i => 50 + i * (W - 100) / (n - 1), y = 70;
  const pts = [{ nama: 'Gudang', sub: m.status === 'berangkat' ? 'Berangkat' : 'Sedang muat' }].concat(stops.map(s => { const v = per[s.titik_id] || [0, 0]; return { nama: nm('titik', s.titik_id), sub: v[1] ? `${v[0]}/${v[1]} koli turun` : 'tidak ada muatan', full: v[1] && v[0] === v[1] }; }));
  const tx = pos < n - 1 ? (x(pos) + x(pos + 1)) / 2 : x(n - 1);
  let h = `<line x1="${x(0)}" y1="${y}" x2="${x(n - 1)}" y2="${y}" stroke="#e3e6ea" stroke-width="10" stroke-linecap="round"/><line x1="${x(0)}" y1="${y}" x2="${m.status === 'berangkat' ? tx : x(0)}" y2="${y}" stroke="#0a5cff" stroke-width="10" stroke-linecap="round"/>`;
  pts.forEach((p, i) => { const up = i % 2 === 0; const an = i === 0 ? 'start' : i === n - 1 ? 'end' : 'middle'; const lx = i === 0 ? x(i) - 12 : i === n - 1 ? x(i) + 12 : x(i);
    h += `<circle cx="${x(i)}" cy="${y}" r="11" fill="#fff" stroke="${i <= pos ? '#0a5cff' : '#9aa4b1'}" stroke-width="5"/>`;
    if (p.full) h += `<path d="M${x(i) - 5},${y} l4,4 l7,-8" stroke="#00874c" stroke-width="3" fill="none"/>`;
    h += `<text x="${lx}" y="${up ? y - 26 : y + 38}" text-anchor="${an}" font-size="15" font-weight="700" fill="#111418">${esc(p.nama)}</text><text x="${lx}" y="${up ? y - 44 : y + 56}" text-anchor="${an}" font-size="13" fill="#5b6470">${esc(p.sub)}</text>`; });
  if (m.status === 'berangkat') h += `<g transform="translate(${tx - 22},${y - 40})"><rect x="0" y="4" width="30" height="18" rx="3" fill="#0a5cff"/><path d="M30 10 h8 l6 7 v5 h-14z" fill="#111418"/><circle cx="9" cy="24" r="4" fill="#111418"/><circle cx="36" cy="24" r="4" fill="#111418"/></g>`;
  return `<div class="panel"><div class="bar" style="margin:0"><b>${esc(m.no_manifest)} · ${esc(nm('rute', m.rute_id))}</b><span class="tag ${m.status === 'berangkat' ? 't-blue' : 't-warn'}">${m.status === 'berangkat' ? 'Berangkat' : 'Sedang dimuat'}</span>
    <span class="note">${m.manifest_item.length} koli${m.armada_id ? ' · ' + esc((S.m.armada.find(a => a.id === m.armada_id) || {}).plat || '') : ''}</span></div>
    <div class="route"><svg viewBox="0 0 ${W} 140" preserveAspectRatio="xMidYMid meet">${h}</svg></div></div>`;
}

// ================== STT ==================
async function pgStt(el) {
  el.innerHTML = `<div class="bar"><h1>STT</h1><span class="sp"></span><button class="pri" id="s-new">+ STT baru</button></div>
    <div class="bar"><input id="s-q" placeholder="Cari no STT, penerima, customer…" style="max-width:340px"><select id="s-st" style="width:auto"><option value="">Semua status</option>${Object.entries(STATUS).map(([k, v]) => `<option value="${k}">${v[0]}</option>`).join('')}</select></div>
    <div class="panel scroll" id="s-list"></div>`;
  const load = async () => {
    let qq = sb.from('v_stt').select('*').order('created_at', { ascending: false }).limit(200);
    if ($('#s-st').value) qq = qq.eq('status', $('#s-st').value);
    const t = $('#s-q').value.trim(); if (t) qq = qq.or(`no_stt.ilike.%${t.replace(/[,()%]/g, '')}%,penerima_nama.ilike.%${t.replace(/[,()%]/g, '')}%,customer.ilike.%${t.replace(/[,()%]/g, '')}%`);
    const rows = await q(qq);
    $('#s-list').innerHTML = rows.length ? `<table><tr><th>No STT</th><th class="hide-m">Tanggal</th><th>Customer</th><th>Tujuan</th><th class="num">Koli</th><th class="num">Kg tagih</th>${lihatHarga() ? '<th class="num hide-m">Biaya</th>' : ''}<th>Status</th></tr>
      ${rows.map(s => `<tr class="click" data-no="${esc(s.no_stt)}"><td><b>${esc(s.no_stt)}</b><div class="note">${esc(s.penerima_nama)}</div></td><td class="hide-m">${tgl(s.created_at)}</td><td>${esc(s.customer)}</td><td>${esc(s.tujuan)}</td>
      <td class="num">${s.jml_koli}</td><td class="num">${num(s.berat_tagih)}</td>${lihatHarga() ? `<td class="num hide-m">${rp(s.total_biaya)}</td>` : ''}<td>${tag(s.status)}</td></tr>`).join('')}</table>` : '<p class="note">Belum ada STT.</p>';
    $$('#s-list tr.click').forEach(tr => tr.onclick = () => detailStt(tr.dataset.no));
  };
  let tmr; $('#s-q').oninput = () => { clearTimeout(tmr); tmr = setTimeout(load, 350); }; $('#s-st').onchange = load;
  $('#s-new').onclick = () => formStt(load);
  await load();
}
function formStt(after, ed) {
  if (!S.m.customer.length || !S.m.layanan.length || !S.m.titik.length) {
    return openModal(`<h2>Data master belum lengkap</h2><p class="lead">Sebelum membuat STT, isi dulu minimal 1 <b>customer</b>, 1 <b>layanan</b>, dan <b>kota tujuan</b> beserta <b>tarifnya</b> di menu Data master.</p><a class="btn pri" href="#master" onclick="closeModal()">Buka Data master</a>`);
  }
  let koli = ed ? ed.koli.map(k => ({ berat_kg: k.berat_kg ?? '', panjang_cm: k.panjang_cm ?? '', lebar_cm: k.lebar_cm ?? '', tinggi_cm: k.tinggi_cm ?? '' })) : [{ berat_kg: '', panjang_cm: '', lebar_cm: '', tinggi_cm: '' }];
  const E = ed ? ed.s : {};
  openModal(`<h2>${ed ? 'Ubah STT ' + esc(E.no_stt) : 'STT baru'}</h2>${ed ? '<div class="box b-warn">Perubahan tercatat di riwayat STT. Setelah disimpan, <b>cetak ulang stiker</b> dan buang stiker lama.</div>' : ''}<div class="grid2"><form id="f-stt">
    ${ed ? '' : '<label class="f">No. STT / SMB <span class="note">(isi nomor resi manual, kosongkan = nomor otomatis)</span><input id="f-no" inputmode="numeric" placeholder="contoh 020522"></label>'}
    <label class="f">No. DO / PO customer <span class="note">(opsional)</span><input id="f-ref" value="${esc(E.referensi)}" placeholder="contoh 26.DO.MITS.594"></label>
    <div class="row"><label class="f">Customer<select id="f-cust">${opts(S.m.customer.filter(c => c.aktif || c.id === E.customer_id), E.customer_id, c => c.nama + ' (' + c.kode + ')')}</select></label>
      <label class="f">Layanan<select id="f-lay">${opts(S.m.layanan.filter(l => l.aktif || l.id === E.layanan_id), E.layanan_id)}</select></label></div>
    <div class="row"><label class="f">Kota tujuan<select id="f-tuj">${opts(S.m.titik, E.titik_tujuan_id)}</select></label>
      <label class="f">Diantar oleh<select id="f-antar"><option value="agen">Agen di kota tujuan</option><option value="langsung" ${E.cara_antar === 'langsung' ? 'selected' : ''}>Langsung (driver kita)</option></select></label></div>
    <div class="row"><label class="f">Nama penerima<input id="f-pen" value="${esc(E.penerima_nama)}" required></label><label class="f">HP penerima<input id="f-hp" value="${esc(E.penerima_hp)}" inputmode="tel"></label></div>
    <label class="f">Alamat penerima<input id="f-alm" value="${esc(E.penerima_alamat)}" required></label>
    <label class="f">Isi barang<input id="f-isi" value="${esc(E.isi_barang)}" placeholder="Opsional"></label>
    ${ed ? '<label class="f">Alasan perubahan<input id="f-alasan" required placeholder="contoh: salah input alamat"></label>' : ''}
    <label class="f">Koli <span class="note">(berat kg · P × L × T cm)</span></label><div id="f-koli"></div>
    <div class="bar" style="margin-top:10px"><button type="button" id="f-add">+ Koli</button><button type="button" id="f-dup">Salin koli terakhir</button></div>
    <button class="pri" style="width:100%">${ed ? 'Simpan perubahan' : 'Simpan STT & cetak stiker'}</button></form><div class="res" id="f-res"></div></div>`);
  const draw = () => { $('#f-koli').innerHTML = koli.map((k, i) => `<div class="koli"><span>${i + 1}</span>${['berat_kg', 'panjang_cm', 'lebar_cm', 'tinggi_cm'].map(f => `<input aria-label="${f} koli ${i + 1}" inputmode="decimal" data-i="${i}" data-f="${f}" value="${esc(k[f])}" placeholder="${{ berat_kg: 'kg', panjang_cm: 'P', lebar_cm: 'L', tinggi_cm: 'T' }[f]}">`).join('')}<button type="button" class="sm" data-del="${i}" ${koli.length < 2 ? 'disabled' : ''} aria-label="Hapus koli">×</button></div>`).join(''); calc(); };
  const cur = () => ({ customer_id: $('#f-cust').value, layanan_id: $('#f-lay').value, titik_tujuan_id: $('#f-tuj').value, koli });
  const calc = () => { const c = hitung(cur()); if (!c) return;
    $('#f-res').innerHTML = `<div class="note">Berat tagih · ${esc(c.L.nama)}</div><div class="big">${num(c.tagih)} kg</div>${lihatHarga() ? `<div style="font-size:22px;font-weight:800;margin-top:6px">${c.total == null ? '<span class="t-bad tag" style="font-size:14px">Tarif belum ada</span>' : rp(c.total)}</div>` : ''}
      <div class="calc"><span>Berat aktual (${koli.length} koli)</span><span class="num ${c.basis === 'kg' ? 'win' : ''}">${num(c.kg)} kg</span>
      <span>Berat volume ${c.L.satuan_volume === 'm3' ? `(${num(c.m3)} m³ × ${num(c.L.kg_per_m3 || 1000)})` : `(P×L×T ÷ ${num(c.L.pembagi_volume)})`}</span><span class="num ${c.basis === 'vol' ? 'win' : ''}">${num(c.vol)} kg</span>
      ${lihatHarga() ? `<span>Minimum</span><span class="num ${c.basis === 'min' ? 'win' : ''}">${num(c.min)} kg</span>
      <span>Tarif ke ${esc(nm('titik', $('#f-tuj').value))}</span><span class="num">${c.t ? rp(c.t.harga_per_kg) + '/kg' : '–'}</span>` : ''}
      ${+c.L.markup_persen ? `<span>Markup layanan</span><span class="num">+${num(c.L.markup_persen)}%</span>` : ''}</div>
      <p class="note" style="margin:10px 0 0">Kotak biru = dasar tagihan, dibulatkan ke atas per ${num(c.L.pembulatan_kg)} kg. Angka final dihitung server.</p>`; };
  $('#f-koli').oninput = e => { const i = e.target.dataset.i; if (i !== undefined) { koli[i][e.target.dataset.f] = e.target.value; calc(); } };
  $('#f-koli').onclick = e => { const d = e.target.dataset.del; if (d !== undefined && koli.length > 1) { koli.splice(d, 1); draw(); } };
  $('#f-add').onclick = () => { koli.push({ berat_kg: '', panjang_cm: '', lebar_cm: '', tinggi_cm: '' }); draw(); };
  $('#f-dup').onclick = () => { koli.push({ ...koli[koli.length - 1] }); draw(); };
  ['f-cust', 'f-lay', 'f-tuj'].forEach(id => $('#' + id).onchange = calc);
  draw();
  $('#f-stt').onsubmit = async e => { e.preventDefault();
    const c = hitung(cur()); if (lihatHarga() && c && c.total == null && !confirm('Tarif untuk layanan & tujuan ini belum ada, biaya akan kosong. Tetap simpan?')) return;
    if (koli.some(k => !(+k.berat_kg > 0))) return toast('Isi berat setiap koli', true);
    const btn = e.submitter || $('#f-stt button.pri'); btn.disabled = true;
    try {
      const data = { ...cur(), penerima_nama: $('#f-pen').value, penerima_alamat: $('#f-alm').value, penerima_hp: $('#f-hp').value, isi_barang: $('#f-isi').value, cara_antar: $('#f-antar').value, referensi: $('#f-ref').value };
      if (ed) {
        const r = await q(sb.rpc('ubah_stt', { p_id: E.id, p: { ...data, alasan: $('#f-alasan').value } }));
        toast(`${r.no_stt} diubah · cetak ulang stiker`); closeModal(); after && after(); detailStt(r.no_stt, 'ubah');
      } else {
        const r = await q(sb.rpc('buat_stt', { p: { ...data, no_stt: $('#f-no').value } }));
        toast(`${r.no_stt} tersimpan`); closeModal(); after && after(); detailStt(r.no_stt, true);
      }
    } catch (err) { btn.disabled = false; }
  };
}
async function detailStt(no, baru) {
  const s = await q(sb.from('v_stt').select('*').eq('no_stt', no).single());
  const koli = await q(sb.from('koli').select('*').eq('stt_id', s.id).order('created_at'));
  const riw = await q(sb.from('stt_riwayat').select('aksi,oleh_nama,waktu').eq('stt_id', s.id).order('waktu'));
  const bisaUbah = isAdmin() && s.status !== 'batal' && !s.scan_pertama && !s.invoice_id;
  openModal(`<h2>${esc(s.no_stt)} ${tag(s.status)}</h2>
    ${baru === 'ubah' ? '<div class="box b-warn">STT diubah. Cetak ulang stiker dan buang stiker lama.</div>' : baru ? '<div class="box b-ok">STT tersimpan. Cetak stiker dan tempel satu stiker di setiap koli.</div>' : ''}
    <p style="margin:0">${esc(s.customer)} → <b>${esc(s.penerima_nama)}</b>, ${esc(s.penerima_alamat)}, ${esc(s.tujuan)}${s.penerima_hp ? ' · ' + esc(s.penerima_hp) : ''}</p>
    <p class="note">${esc(s.layanan)} · ${s.jml_koli} koli · aktual ${num(s.berat_aktual)} kg · volume ${num(s.berat_volume)} kg · <b>tagih ${num(s.berat_tagih)} kg</b>${lihatHarga() ? ' · ' + rp(s.total_biaya) : ''}${s.isi_barang ? ' · ' + esc(s.isi_barang) : ''}${s.referensi ? ' · DO/PO ' + esc(s.referensi) : ''}</p>
    <div class="scroll"><table><tr><th>Koli</th><th class="num">Berat</th><th class="num">P×L×T</th></tr>${koli.map(k => `<tr><td>${esc(k.no_koli)}</td><td class="num">${num(k.berat_kg)} kg</td><td class="num">${k.panjang_cm ? `${num(k.panjang_cm)}×${num(k.lebar_cm)}×${num(k.tinggi_cm)}` : '–'}</td></tr>`).join('')}</table></div>
    <div class="bar" style="margin-top:14px"><select id="d-uk" style="width:auto"><option value="label">Stiker label 100×70 mm</option><option value="a4">Kertas A4 (8 per halaman)</option></select>
      <button class="pri" id="d-print">Cetak stiker</button><button id="d-resi">Cetak resi</button><a class="btn" href="#lacak/${encodeURIComponent(s.no_stt)}" onclick="closeModal()">Lacak</a><span class="sp"></span>
      ${bisaUbah ? '<button id="d-ubah">Ubah STT</button>' : ''}${s.status === 'draft' && isAdmin() ? '<button class="dang" id="d-batal">Batalkan STT</button>' : ''}</div>
    ${isAdmin() && !bisaUbah && s.status !== 'batal' ? '<p class="note">STT yang sudah discan tidak bisa diubah. Kalau ada kesalahan, batalkan (selama masih draft) lalu buat STT baru.</p>' : ''}
    ${riw.length ? `<details style="margin-top:10px"><summary class="note">Riwayat STT (${riw.length})</summary><div class="scroll"><table><tr><th>Waktu</th><th>Oleh</th><th>Aksi</th></tr>${riw.map(r => `<tr><td>${tf(r.waktu)}</td><td>${esc(r.oleh_nama || '')}</td><td>${esc(r.aksi)}</td></tr>`).join('')}</table></div></details>` : ''}`);
  $('#d-print').onclick = () => cetakStiker(s, koli, $('#d-uk').value);
  $('#d-resi').onclick = () => cetakResi(s, koli);
  if ($('#d-ubah')) $('#d-ubah').onclick = () => formStt(() => go(), { s, koli });
  if ($('#d-batal')) $('#d-batal').onclick = async () => { const a = prompt('Alasan pembatalan STT ' + s.no_stt + ':'); if (!a || !a.trim()) return; await q(sb.rpc('batal_stt', { p_id: s.id, p_alasan: a })); toast('STT dibatalkan'); closeModal(); go(); };
}
let LOGO_BARU;
function cetakResi(s, koli) {
  const w = window.open('', '_blank'); if (!w) return toast('Pop-up diblokir. Izinkan pop-up untuk mencetak.', true);
  const pt = S.pt, ket = (pt.ketentuan || '').trim();
  const lembar = judul => `<section class="r"><header><div class="pt">${pt.logo ? `<img src="${pt.logo}">` : ''}<div><b>${esc(pt.nama)}</b><br><small>${esc(pt.alamat || '')}${pt.telepon ? ' · ' + esc(pt.telepon) : ''}</small></div></div>
      <div class="no"><small>SURAT MUATAN BARANG</small><b>${esc(s.no_stt)}</b><small>${tgl(s.created_at)} · ${esc(judul)}</small></div><div class="qr">${qrSvg(s.no_stt, 90)}</div></header>
    <div class="dua"><div><small>Pengirim</small><b>${esc(s.customer)}</b><span>${esc(s.customer_alamat || '')}${s.customer_hp ? ' · ' + esc(s.customer_hp) : ''}</span></div>
      <div><small>Penerima · ${esc(s.tujuan)}</small><b>${esc(s.penerima_nama)}</b><span>${esc(s.penerima_alamat)}${s.penerima_hp ? ' · ' + esc(s.penerima_hp) : ''}</span></div></div>
    <table><tr><th>Koli</th><th>Isi barang</th><th class="n">Berat</th><th class="n">P×L×T (cm)</th></tr>
      ${koli.map((k, i) => `<tr><td>${esc(k.no_koli)}</td><td>${i === 0 ? esc(s.isi_barang || '') : ''}</td><td class="n">${num(k.berat_kg)} kg</td><td class="n">${k.panjang_cm ? `${num(k.panjang_cm)}×${num(k.lebar_cm)}×${num(k.tinggi_cm)}` : '–'}</td></tr>`).join('')}</table>
    <div class="tot"><span>${esc(s.layanan)}${s.referensi ? ' · DO/PO ' + esc(s.referensi) : ''}</span><span>${s.jml_koli} koli · aktual ${num(s.berat_aktual)} kg · volume ${num(s.berat_volume)} kg · <b>tagih ${num(s.berat_tagih)} kg</b>${lihatHarga() ? ` · <b>${rp(s.total_biaya)}</b>` : ''}</span></div>
    ${ket ? `<div class="ket"><b>Ketentuan pengiriman</b><br>${esc(ket).replace(/\n/g, '<br>')}</div>` : ''}
    <div class="ttd"><span>Pengirim<br><br><br>(..................)</span><span>Petugas ${esc(pt.nama)}<br><br><br>(..................)</span><span>Penerima, tgl & cap<br><br><br>(..................)</span></div></section>`;
  w.document.write(`<!DOCTYPE html><html><head><meta charset="utf-8"><title>Resi ${esc(s.no_stt)}</title><style>
    @page{size:A4;margin:8mm}*{box-sizing:border-box}body{margin:0;font-family:system-ui,-apple-system,Roboto,sans-serif;color:#000;font-size:9.5pt}
    .r{height:136mm;padding:2mm 0;overflow:hidden;display:flex;flex-direction:column;gap:2mm}.r+.r{border-top:1px dashed #777;padding-top:4mm}
    header{display:grid;grid-template-columns:1fr auto auto;gap:4mm;align-items:center;border-bottom:1.5pt solid #000;padding-bottom:2mm}
    .pt{display:flex;gap:3mm;align-items:center}.pt img{height:12mm;max-width:35mm;object-fit:contain}small{font-size:7.5pt;color:#333}
    .no{text-align:right;display:flex;flex-direction:column}.no b{font-size:16pt;letter-spacing:.5px}.qr svg{width:20mm;height:20mm}
    .dua{display:grid;grid-template-columns:1fr 1fr;gap:4mm}.dua div{border:1px solid #999;padding:2mm;display:flex;flex-direction:column}.dua b{font-size:10.5pt}
    table{width:100%;border-collapse:collapse}th,td{border:1px solid #999;padding:1mm 1.5mm;text-align:left;font-size:8.5pt}.n{text-align:right}
    .tot{display:flex;justify-content:space-between;gap:3mm;font-size:8.5pt}.ket{font-size:7pt;line-height:1.3;border:1px solid #ccc;padding:1.5mm}
    .ttd{display:flex;justify-content:space-between;margin-top:auto;font-size:8pt;text-align:center}
    </style></head><body>${lembar('Lembar pengirim')}${lembar('Lembar arsip / POD')}
    <script>window.onload=()=>setTimeout(()=>window.print(),200)<\/script></body></html>`);
  w.document.close();
}
function cetakStiker(s, koli, uk) {
  const w = window.open('', '_blank'); if (!w) return toast('Pop-up diblokir. Izinkan pop-up untuk mencetak.', true);
  const label = uk === 'label';
  w.document.write(`<!DOCTYPE html><html><head><meta charset="utf-8"><title>Stiker ${esc(s.no_stt)}</title><style>
    @page{${label ? 'size:100mm 70mm;margin:0' : 'size:A4;margin:8mm'}}*{box-sizing:border-box}body{margin:0;font-family:system-ui,-apple-system,Roboto,sans-serif;color:#000}
    .wrap{${label ? '' : 'display:grid;grid-template-columns:1fr 1fr;gap:4mm'}}
    .st{width:${label ? '100mm' : 'auto'};height:${label ? '70mm' : '66mm'};padding:3mm 4mm;display:grid;grid-template-columns:34mm 1fr;gap:3mm;${label ? 'page-break-after:always' : 'border:1px dashed #888;break-inside:avoid'}}
    .qr svg{width:34mm;height:34mm}.pt{font-size:9pt;font-weight:700;grid-column:1/-1;display:flex;justify-content:space-between;border-bottom:1.5pt solid #000;padding-bottom:1mm}
    .tuj{font-size:20pt;font-weight:900;line-height:1;text-transform:uppercase;word-break:break-word}.no{font-size:11pt;font-weight:800;margin-top:1.5mm}.k{font-size:16pt;font-weight:900;margin-top:1mm}
    .pen{grid-column:1/-1;font-size:8.5pt;line-height:1.3;border-top:1pt solid #000;padding-top:1mm;overflow:hidden}
    </style></head><body><div class="wrap">${koli.map((k, i) => `<div class="st"><div class="pt"><span style="display:flex;align-items:center;gap:2mm">${S.pt.logo ? `<img src="${S.pt.logo}" style="height:6mm;filter:grayscale(1) contrast(1.4)">` : ''}${esc(S.pt.nama)}</span><span>${esc(s.layanan)}</span></div>
      <div class="qr">${qrSvg(k.no_koli, 130)}</div><div><div class="tuj">${esc(s.tujuan)}</div><div class="no">${esc(k.no_koli)}</div><div class="k">Koli ${i + 1}/${koli.length}</div><div style="font-size:9pt">${num(k.berat_kg)} kg · ${tgl(s.created_at)}</div></div>
      <div class="pen"><b>${esc(s.penerima_nama)}</b>${s.penerima_hp ? ' · ' + esc(s.penerima_hp) : ''}<br>${esc(s.penerima_alamat)}</div></div>`).join('')}</div>
    <script>window.onload=()=>setTimeout(()=>window.print(),200)<\/script></body></html>`);
  w.document.close();
}

// ================== SCAN ==================
let jenisScan = 'gudang';
async function pgScan(el) {
  const mans = await q(sb.from('manifest').select('id,no_manifest,rute_id,status').in('status', ['draft', 'dimuat']).order('created_at', { ascending: false }));
  el.innerHTML = `<h1>Scan koli</h1><p class="lead">Arahkan kamera ke stiker QR, atau ketik / pakai scanner barcode lalu tekan Enter.</p>
    <div class="grid2"><div>
      <div class="seg" id="sc-j">${JENIS.map(([k, n]) => `<button type="button" data-j="${k}" class="${k === jenisScan ? 'on' : ''}">${n}</button>`).join('')}</div>
      <div id="sc-opt"></div>
      <div class="cam hidden" id="sc-cam"><video id="sc-v" playsinline muted></video><div class="aim"></div></div>
      <div class="bar" style="margin-top:10px"><button class="pri" type="button" id="sc-camb">Buka kamera</button><span class="sp"></span><span class="note" id="sc-cnt"></span></div>
      <form id="sc-f" style="display:flex;gap:8px"><input id="sc-k" placeholder="No koli, mis. STT-2612-0001-1" autocomplete="off" autocapitalize="characters"><button class="pri">Scan</button></form>
      <div class="feed f-n" id="sc-feed">Siap scan.</div></div>
      <div class="panel"><h2>Hasil scan sesi ini</h2><div class="scroll"><table id="sc-log"><tr><th>Jam</th><th>Koli</th><th>Hasil</th></tr></table></div></div></div>`;
  const opt = () => {
    $$('#sc-j button').forEach(b => b.classList.toggle('on', b.dataset.j === jenisScan));
    $('#sc-opt').innerHTML = jenisScan === 'muat'
      ? (mans.length ? `<label class="f" style="margin:0 0 10px">Manifest<select id="sc-m">${opts(mans, null, m => `${m.no_manifest} · ${nm('rute', m.rute_id)}`)}</select></label>` : `<div class="box b-warn">Belum ada manifest terbuka. ${isAdmin() ? 'Buat dulu di menu Manifest.' : 'Minta admin membuat manifest.'}</div>`)
      : jenisScan === 'bongkar' ? `<label class="f" style="margin:0 0 10px">Bongkar di titik<select id="sc-t">${opts(S.m.titik, null, t => t.nama, '— semua titik (tanpa cek) —')}</select></label>` : '';
  };
  opt();
  $('#sc-j').onclick = e => { if (e.target.dataset.j) { jenisScan = e.target.dataset.j; opt(); setFeed('n', 'Siap scan.'); } };
  let n = 0; const setFeed = (c, a, b) => { const f = $('#sc-feed'); f.className = 'feed f-' + c; f.innerHTML = esc(a) + (b ? `<small>${esc(b)}</small>` : ''); };
  let busy = false; const okSesi = new Set();
  const doScan = async code => {
    code = (code || '').trim().toUpperCase(); if (!code || busy) return;
    const kunci = jenisScan + '|' + ($('#sc-m')?.value || '') + '|' + code;
    if (okSesi.has(kunci)) { setFeed('warn', 'Sudah discan · ' + code, 'Koli ini sudah tercatat di sesi ini, tidak dihitung lagi.'); return; }
    busy = true;
    try {
      const r = await q(sb.rpc('scan_koli', { p_kode: code, p_jenis: jenisScan, p_manifest: jenisScan === 'muat' ? ($('#sc-m')?.value || null) : null, p_titik: jenisScan === 'bongkar' ? ($('#sc-t')?.value || null) : null }));
      setFeed(r.level, r.judul, r.pesan); beep(r.level); if (r.level !== 'bad') { okSesi.add(kunci); $('#sc-cnt').textContent = `${++n} tercatat`; }
      const tr = document.createElement('tr'); tr.innerHTML = `<td>${new Date().toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit' })}</td><td>${esc(code)}</td><td><span class="tag t-${r.level}">${esc(r.judul)}</span></td>`;
      $('#sc-log tr').after(tr);
    } catch (e) { setFeed('bad', 'Gagal', e.message); beep('bad'); }
    busy = false;
  };
  $('#sc-f').onsubmit = e => { e.preventDefault(); doScan($('#sc-k').value); $('#sc-k').value = ''; $('#sc-k').focus(); };
  let stream = null, timer = null, last = '', lastT = 0, det = null, cv = null;
  const stop = () => { if (timer) clearTimeout(timer); timer = null; if (stream) stream.getTracks().forEach(t => t.stop()); stream = null; $('#sc-cam')?.classList.add('hidden'); if ($('#sc-camb')) $('#sc-camb').textContent = 'Buka kamera'; };
  leave = stop;
  const tick = async () => {
    const v = $('#sc-v'); if (!stream || !v) return;
    try {
      let code = null;
      if (v.readyState >= 2) {
        if (det) { const c = await det.detect(v); code = c[0]?.rawValue; }
        else if (window.jsQR) { cv = cv || document.createElement('canvas'); const w = cv.width = Math.min(640, v.videoWidth), h = cv.height = Math.round(v.videoHeight * w / v.videoWidth); const x = cv.getContext('2d', { willReadFrequently: true }); x.drawImage(v, 0, 0, w, h); code = jsQR(x.getImageData(0, 0, w, h).data, w, h, { inversionAttempts: 'dontInvert' })?.data; }
      }
      if (code && !(code === last && Date.now() - lastT < 8000)) { last = code; lastT = Date.now(); await doScan(code); }
    } catch (e) {}
    timer = setTimeout(tick, 180);
  };
  $('#sc-camb').onclick = async () => {
    if (stream) return stop();
    try {
      beep.ctx = beep.ctx || new (window.AudioContext || window.webkitAudioContext)();
      if ('BarcodeDetector' in window) { try { det = new BarcodeDetector({ formats: ['qr_code', 'code_128'] }); } catch (e) { det = null; } }
      if (!det && !window.jsQR) await loadScript('https://cdn.jsdelivr.net/npm/jsqr@1.4.0/dist/jsQR.js');
      stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: { ideal: 'environment' }, width: { ideal: 1280 } }, audio: false });
      const v = $('#sc-v'); v.srcObject = stream; await v.play(); $('#sc-cam').classList.remove('hidden'); $('#sc-camb').textContent = 'Tutup kamera'; tick();
    } catch (e) { toast('Kamera tidak bisa dibuka: ' + e.message + '. Pastikan izin kamera diberikan dan halaman dibuka lewat https.', true); stop(); }
  };
}

// ================== MANIFEST ==================
async function pgManifest(el) {
  const rows = await q(sb.from('manifest').select('*, manifest_item(count)').order('created_at', { ascending: false }).limit(60));
  el.innerHTML = `<div class="bar"><h1>Manifest</h1><span class="sp"></span><button class="pri" id="m-new">+ Manifest baru</button></div>
    <p class="lead">Buat manifest untuk satu rute, lalu scan "Muat truk". Urutan muat disusun dari titik terjauh supaya bongkar berurutan.</p>
    <div class="panel scroll">${rows.length ? `<table><tr><th>No</th><th>Tanggal</th><th>Rute</th><th class="hide-m">Armada</th><th class="num">Koli</th><th>Status</th></tr>
      ${rows.map(m => `<tr class="click" data-id="${m.id}"><td><b>${esc(m.no_manifest)}</b></td><td>${tgl(m.tanggal_berangkat)}</td><td>${esc(nm('rute', m.rute_id))}</td><td class="hide-m">${esc((S.m.armada.find(a => a.id === m.armada_id) || {}).plat || '')}</td><td class="num">${m.manifest_item[0]?.count || 0}</td><td><span class="tag ${m.status === 'selesai' ? 't-ok' : m.status === 'batal' ? 't-bad' : 't-blue'}">${esc(m.status)}</span></td></tr>`).join('')}</table>` : '<p class="note">Belum ada manifest.</p>'}</div>`;
  $$('tr.click', el).forEach(tr => tr.onclick = () => detailManifest(tr.dataset.id));
  $('#m-new').onclick = () => {
    if (!S.m.rute.length) return openModal(`<h2>Belum ada rute</h2><p class="lead">Buat rute dan urutan titik drop di Data master → Rute.</p><a class="btn pri" href="#master/rute" onclick="closeModal()">Buka Data master</a>`);
    openModal(`<h2>Manifest baru</h2><form id="mf"><label class="f">Rute<select id="mf-r">${opts(S.m.rute.filter(r => r.aktif))}</select></label>
      <div class="row"><label class="f">Armada<select id="mf-a">${opts(S.m.armada.filter(a => a.aktif), null, a => a.plat + (a.jenis ? ' · ' + a.jenis : ''), '— pilih —')}</select></label>
      <label class="f">Driver<select id="mf-d">${opts(S.m.driver.filter(d => d.aktif), null, d => d.nama, '— pilih —')}</select></label></div>
      <label class="f">Tanggal berangkat<input type="date" id="mf-t" value="${today()}"></label><button class="pri" style="margin-top:14px">Buat manifest</button></form>`);
    $('#mf').onsubmit = async e => { e.preventDefault(); const r = await q(sb.rpc('buat_manifest', { p_rute: $('#mf-r').value, p_armada: $('#mf-a').value || null, p_driver: $('#mf-d').value || null, p_tanggal: $('#mf-t').value }));
      toast(r.no_manifest + ' dibuat'); closeModal(); await pgManifest(el); detailManifest(r.id); };
  };
}
async function detailManifest(id) {
  const m = await q(sb.from('manifest').select('*').eq('id', id).single());
  const items = await q(sb.from('manifest_item').select('urutan_muat, titik_drop_id, koli(no_koli, berat_kg, stt_id)').eq('manifest_id', id));
  const sttIds = [...new Set(items.map(i => i.koli.stt_id))];
  const stt = sttIds.length ? await q(sb.from('v_stt').select('id,no_stt,customer,penerima_nama,status,jml_koli,berat_tagih').in('id', sttIds)) : [];
  const stops = S.m.rute_titik.filter(r => r.rute_id === m.rute_id).sort((a, b) => b.urutan - a.urutan);
  const tunggu = await q(sb.from('v_stt').select('no_stt,tujuan,titik_tujuan_id,jml_koli,koli_gudang').eq('status', 'di_gudang').in('titik_tujuan_id', stops.map(s => s.titik_id)));
  let no = 0;
  const body = stops.map(st => { const its = items.filter(i => i.titik_drop_id === st.titik_id); if (!its.length) return '';
    const byStt = {}; its.forEach(i => (byStt[i.koli.stt_id] = byStt[i.koli.stt_id] || []).push(i));
    return Object.entries(byStt).map(([sid, ks]) => { const s = stt.find(x => x.id === sid) || {};
      return `<tr><td class="num">${++no}</td><td><b>${esc(nm('titik', st.titik_id))}</b> <span class="note">drop ke-${st.urutan}</span></td><td>${esc(s.no_stt)}</td><td class="hide-m">${esc(s.customer)}</td><td>${esc(s.penerima_nama)}</td><td class="num">${ks.length}/${s.jml_koli}</td><td class="num">${num(s.berat_tagih)}</td><td>${tag(s.status)}</td></tr>`; }).join(''); }).join('');
  openModal(`<h2>${esc(m.no_manifest)} · ${esc(nm('rute', m.rute_id))}</h2>
    <p class="note">${tgl(m.tanggal_berangkat)} · ${esc((S.m.armada.find(a => a.id === m.armada_id) || {}).plat || 'armada belum dipilih')} · ${esc(nm('driver', m.driver_id) || 'driver belum dipilih')} · status <b>${esc(m.status)}</b> · ${items.length} koli</p>
    ${items.length ? `<div class="scroll"><table><tr><th class="num">Urut muat</th><th>Titik drop</th><th>STT</th><th class="hide-m">Customer</th><th>Penerima</th><th class="num">Koli</th><th class="num">Kg</th><th>Status</th></tr>${body}</table></div>
      <p class="note">Urut 1 dimuat paling dalam (titik terjauh), urutan terakhir paling dekat pintu.</p>` : '<div class="box b-info">Belum ada koli. Buka menu <b>Scan → Muat truk</b>, pilih manifest ini, lalu scan stiker koli.</div>'}
    ${tunggu.length && ['draft', 'dimuat'].includes(m.status) ? `<div class="box b-warn">Masih ada ${tunggu.length} STT di gudang untuk rute ini: ${tunggu.slice(0, 8).map(t => esc(t.no_stt + ' (' + t.tujuan + ')')).join(', ')}${tunggu.length > 8 ? '…' : ''}</div>` : ''}
    <div class="bar" style="margin-top:12px">${['draft', 'dimuat'].includes(m.status) && items.length ? '<button class="pri" data-s="berangkat">Berangkatkan</button>' : ''}${m.status === 'berangkat' ? '<button class="pri" data-s="selesai">Tandai selesai</button>' : ''}
      <button id="mp">Cetak manifest</button><span class="sp"></span>${['draft'].includes(m.status) ? '<button class="dang" data-s="batal">Batalkan</button>' : ''}</div>`);
  $$('[data-s]', $('#modal-body')).forEach(b => b.onclick = async () => { if (!confirm(`Ubah status manifest menjadi "${b.dataset.s}"?`)) return; await q(sb.rpc('ubah_status_manifest', { p_id: id, p_status: b.dataset.s })); toast('Status diubah'); closeModal(); go(); });
  $('#mp').onclick = () => { const w = window.open('', '_blank'); if (!w) return toast('Pop-up diblokir', true);
    w.document.write(`<!DOCTYPE html><html><head><meta charset="utf-8"><title>${esc(m.no_manifest)}</title><style>body{font-family:system-ui,sans-serif;font-size:12px;padding:20px}table{width:100%;border-collapse:collapse}th,td{border:1px solid #999;padding:5px;text-align:left}.num{text-align:right}.tag{font-weight:600}.note{color:#555}.hide-m{}</style></head><body>
      <h2 style="margin:0">${esc(S.pt.nama)} · MANIFEST ${esc(m.no_manifest)}</h2><p>${esc(nm('rute', m.rute_id))} · ${tgl(m.tanggal_berangkat)} · Armada: ${esc((S.m.armada.find(a => a.id === m.armada_id) || {}).plat || '-')} · Driver: ${esc(nm('driver', m.driver_id) || '-')} · ${items.length} koli</p>
      <table><tr><th>Urut</th><th>Titik drop</th><th>STT</th><th>Customer</th><th>Penerima</th><th>Koli</th><th>Kg</th><th>Status</th></tr>${body}</table>
      <p style="margin-top:40px;display:flex;justify-content:space-between"><span>Checker gudang<br><br><br>(..................)</span><span>Driver<br><br><br>(..................)</span></p><script>window.onload=()=>window.print()<\/script></body></html>`); w.document.close(); };
}

// ================== LACAK ==================
async function pgLacak(el) {
  const pre = decodeURIComponent(location.hash.split('/')[1] || '');
  el.innerHTML = `<h1>Lacak STT</h1><p class="lead">Jawab pertanyaan customer dalam hitungan detik: posisi barang, setiap scan, dan bukti terima.</p>
    <form id="lk" style="display:flex;gap:8px;max-width:520px"><input id="lk-q" placeholder="Nomor STT, mis. STT-2612-0001" value="${esc(pre)}" autocapitalize="characters"><button class="pri">Lacak</button></form><div id="lk-r" style="margin-top:16px"></div>`;
  const run = async () => { let no = $('#lk-q').value.trim().toUpperCase(); if (!no) return; no = no.replace(/^(STT-\d{4}-\d+)-\d+$/, '$1');
    const s = (await q(sb.from('v_stt').select('*').eq('no_stt', no)))[0]; const r = $('#lk-r');
    if (!s) return r.innerHTML = `<div class="box b-bad">STT ${esc(no)} tidak ditemukan.</div>`;
    const [scans, pod] = await Promise.all([q(sb.from('scan_log').select('jenis, waktu, catatan, petugas_id, koli!inner(no_koli, stt_id), titik(nama), manifest(no_manifest)').eq('koli.stt_id', s.id).order('waktu')), q(sb.from('pod').select('*').eq('stt_id', s.id))]);
    const users = isAdmin() ? await q(sb.from('pengguna').select('id,nama')) : [];
    const g = {}; scans.forEach(x => { const v = g[x.jenis] = g[x.jenis] || { n: new Set(), t: x.waktu, x }; v.n.add(x.koli.no_koli); if (x.waktu > v.t) { v.t = x.waktu; v.x = x; } });
    const ev = Object.entries(g).map(([j, v]) => [v.t, JNAMA[j] + (j === 'bongkar' || j === 'terima' ? ' di ' + (v.x.titik?.nama || s.tujuan) : j === 'muat' && v.x.manifest ? ' · ' + v.x.manifest.no_manifest : ''), `${v.n.size}/${s.jml_koli} koli${users.find(u => u.id === v.x.petugas_id) ? ' · ' + users.find(u => u.id === v.x.petugas_id).nama : ''}`]);
    ev.push([s.created_at, 'STT dibuat', `${s.jml_koli} koli · ${num(s.berat_tagih)} kg`]); ev.sort((a, b) => new Date(b[0]) - new Date(a[0]));
    const p = pod[0]; const target = s.lead_time_hari && s.scan_pertama ? new Date(new Date(s.scan_pertama).getTime() + s.lead_time_hari * 24 * H) : null;
    r.innerHTML = `<div class="grid2"><div class="panel"><h2>${esc(s.no_stt)} ${tag(s.status)}</h2>
      <p style="margin:0">${esc(s.customer)} → <b>${esc(s.penerima_nama)}</b>, ${esc(s.penerima_alamat)}, ${esc(s.tujuan)}</p>
      <p class="note">${esc(s.layanan)} · ${s.jml_koli} koli · ${num(s.berat_tagih)} kg tagih${lihatHarga() ? ' · ' + rp(s.total_biaya) : ''}${target ? ' · target tiba ' + tf(target) : ''}</p>
      <ul class="tl">${ev.map(x => `<li><b>${esc(x[1])}</b><time>${tf(x[0])} · ${esc(x[2])}</time></li>`).join('')}</ul></div>
      <div class="panel"><h2>Bukti terima</h2>${p ? `<p style="margin:0">${esc(p.penerima_nama)} · ${tf(p.waktu)} · oleh ${esc(p.diambil_oleh)}${p.lat ? ` · <a href="https://maps.google.com/?q=${p.lat},${p.lng}" target="_blank" rel="noopener">lokasi</a>` : ''}</p>
        ${p.ttd_url || p.foto_url ? `<img class="bukti" alt="Bukti terima" src="${esc(p.ttd_url || p.foto_url)}">` : ''}`
        : `<p class="note">Belum ada. Agen konfirmasi lewat link WA${['dimuat', 'dalam_perjalanan', 'tiba_titik'].includes(s.status) ? ', atau driver bisa ambil bukti terima di sini.' : '.'}</p>
        ${['dimuat', 'dalam_perjalanan', 'tiba_titik'].includes(s.status) ? '<button class="pri" id="lk-pod">Ambil bukti terima</button><div id="lk-pf"></div>' : ''}`}</div></div>`;
    if ($('#lk-pod')) $('#lk-pod').onclick = () => { $('#lk-pod').remove(); podForm($('#lk-pf'), s.penerima_nama, async (nama, jenis, img, lat, lng) => { await q(sb.rpc('simpan_pod', { p_no_stt: s.no_stt, p_nama: nama, p_jenis: jenis, p_gambar: img, p_lat: lat, p_lng: lng })); toast('Bukti terima tersimpan'); run(); }); };
    history.replaceState(null, '', '#lacak/' + encodeURIComponent(s.no_stt));
  };
  $('#lk').onsubmit = e => { e.preventDefault(); run(); };
  if (pre) run();
}
// form bukti terima (dipakai driver & agen)
function podForm(box, nama, submit) {
  box.innerHTML = `<form><label class="f">Nama penerima<input class="pn" value="${esc(nama)}" required></label>
    <div class="seg" style="margin-top:10px"><button type="button" class="on" data-b="ttd">Tanda tangan</button><button type="button" data-b="stempel">Foto STT berstempel</button></div>
    <div class="pb"></div><button class="pri" style="width:100%;margin-top:12px">Kirim bukti terima</button></form>`;
  const f = box.querySelector('form'); let jenis = 'ttd', has = false, img = null;
  const sig = () => { const c = f.querySelector('canvas'); const r = c.getBoundingClientRect(); c.width = r.width * 2; c.height = r.height * 2; const x = c.getContext('2d'); x.scale(2, 2); x.lineWidth = 2.5; x.lineCap = 'round'; x.strokeStyle = '#111'; has = false; let d = false;
    const pt = e => { const b = c.getBoundingClientRect(); return [e.clientX - b.left, e.clientY - b.top]; };
    c.onpointerdown = e => { d = true; has = true; c.setPointerCapture(e.pointerId); x.beginPath(); x.moveTo(...pt(e)); }; c.onpointermove = e => { if (d) { x.lineTo(...pt(e)); x.stroke(); } }; c.onpointerup = () => d = false; };
  const draw = () => { f.querySelector('.pb').innerHTML = jenis === 'ttd' ? '<canvas class="ttd"></canvas><p class="note" style="margin:4px 0 0">Tanda tangan di kotak putih. <a href="#" class="clr">Ulangi</a></p>' : '<label class="f">Foto STT berstempel<input type="file" accept="image/*" capture="environment" class="pf"></label><img class="bukti hidden pv" alt="Pratinjau foto" style="margin-top:8px;max-height:220px">';
    if (jenis === 'ttd') { sig(); f.querySelector('.clr').onclick = e => { e.preventDefault(); sig(); }; }
    else f.querySelector('.pf').onchange = e => { const file = e.target.files[0]; if (!file) return; const rd = new FileReader(); rd.onload = () => { const im = new Image(); im.onload = () => { const k = Math.min(1, 900 / Math.max(im.width, im.height)); const cv = document.createElement('canvas'); cv.width = im.width * k; cv.height = im.height * k; cv.getContext('2d').drawImage(im, 0, 0, cv.width, cv.height); img = cv.toDataURL('image/jpeg', .6); const pv = f.querySelector('.pv'); pv.src = img; pv.classList.remove('hidden'); }; im.src = rd.result; }; rd.readAsDataURL(file); }; };
  f.querySelector('.seg').onclick = e => { if (e.target.dataset.b) { jenis = e.target.dataset.b; img = null; $$('button', f.querySelector('.seg')).forEach(b => b.classList.toggle('on', b === e.target)); draw(); } };
  draw();
  f.onsubmit = async e => { e.preventDefault(); let data = img;
    if (jenis === 'ttd') { if (!has) return toast('Minta penerima tanda tangan dulu', true); data = f.querySelector('canvas').toDataURL('image/png'); }
    else if (!data) return toast('Ambil foto STT berstempel dulu', true);
    const b = f.querySelector('button.pri'); b.disabled = true; b.textContent = 'Mengirim…';
    const [lat, lng] = await getPos();
    try { await submit(f.querySelector('.pn').value, jenis, data, lat, lng); } catch (err) { b.disabled = false; b.textContent = 'Kirim bukti terima'; toast(err.message, true); }
  };
}

// ================== HALAMAN AGEN (tanpa login) ==================
async function pageAgen(token) {
  const app = $('#app');
  const load = async () => {
    const { data, error } = await sb.rpc('agen_daftar', { p_token: token });
    if (error) return app.innerHTML = `<div class="login"><div class="box b-bad">${esc(error.message)}</div></div>`;
    const blm = data.stt.filter(s => !s.pod), sdh = data.stt.filter(s => s.pod);
    app.innerHTML = `<div class="top"><div class="brand"><div class="logo">CMC</div>${esc(data.perusahaan)}</div><div class="who">${esc(data.agen)}<br>Agen ${esc(data.titik)}</div></div>
      <main><h1>${blm.length ? `${blm.length} kiriman menunggu konfirmasi` : 'Semua kiriman sudah dikonfirmasi'}</h1>
      <p class="lead">Ketuk <b>Konfirmasi terima</b> setelah barang diserahkan, lalu minta penerima tanda tangan atau foto STT berstempel.</p>
      ${blm.map(s => `<div class="panel"><div class="bar" style="margin:0"><h3 style="margin:0">${esc(s.no_stt)}</h3>${tag(s.status)}<span class="sp"></span><button class="pri sm" data-pod="${esc(s.no_stt)}">Konfirmasi terima</button></div>
        <p style="margin:6px 0 0"><b>${esc(s.penerima)}</b> · ${esc(s.alamat)}${s.hp ? ` · <a href="tel:${esc(s.hp)}">${esc(s.hp)}</a>` : ''}</p><p class="note" style="margin:2px 0 0">${s.koli} koli${s.isi ? ' · ' + esc(s.isi) : ''}</p><div data-f="${esc(s.no_stt)}"></div></div>`).join('')}
      ${sdh.length ? `<h3>Sudah dikonfirmasi</h3><div class="panel scroll"><table>${sdh.map(s => `<tr><td>${esc(s.no_stt)}</td><td>${esc(s.pod.nama)}</td><td>${tf(s.pod.waktu)}</td></tr>`).join('')}</table></div>` : ''}
      <button type="button" id="ag-r">Muat ulang</button></main>`;
    $('#ag-r').onclick = load;
    $$('[data-pod]').forEach(b => b.onclick = () => { const no = b.dataset.pod; const s = data.stt.find(x => x.no_stt === no); b.remove();
      podForm($(`[data-f="${CSS.escape(no)}"]`), s.penerima, async (nama, jenis, img, lat, lng) => { const { error } = await sb.rpc('agen_pod', { p_token: token, p_no_stt: no, p_nama: nama, p_jenis: jenis, p_gambar: img, p_lat: lat, p_lng: lng }); if (error) throw error; toast('Bukti terima terkirim. Terima kasih!'); load(); }); });
  };
  load();
}

// ================== DATA MASTER ==================
const MS = {
  customer: { l: 'Customer', cols: [['kode', 'Kode'], ['nama', 'Nama'], ['hp', 'HP'], ['alamat_pickup', 'Alamat pickup']],
    f: [['kode', 'Kode', { req: 1, ph: 'C001' }], ['nama', 'Nama', { req: 1 }], ['kontak_nama', 'Nama kontak'], ['hp', 'HP / WA'], ['email', 'Email'], ['alamat_pickup', 'Alamat pickup', { ta: 1 }], ['aktif', 'Aktif', { cb: 1 }]] },
  layanan: { l: 'Layanan', cols: [['kode', 'Kode'], ['nama', 'Nama'], ['moda', 'Moda'], [r => r.satuan_volume === 'm3' ? `÷${num(r.pembagi_volume)} → ${num(r.kg_per_m3)} kg/m³` : `÷${num(r.pembagi_volume)}`, 'Rumus volume'], [r => r.lead_time_hari ? r.lead_time_hari + ' hari' : '', 'SLA'], [r => +r.markup_persen ? '+' + num(r.markup_persen) + '%' : '', 'Markup']],
    help: 'Darat: P×L×T ÷ 4.000 · Udara/SDS: ÷ 6.000 · Laut: satuan m³ (pembagi 1.000.000) × kg per m³. Berat tagih dibulatkan ke atas sesuai "Pembulatan".',
    presets: [['Reguler darat', { kode: 'REG', nama: 'Reguler darat', moda: 'darat', satuan_volume: 'kg', pembagi_volume: 4000, lead_time_hari: 3 }], ['Express udara', { kode: 'EXP', nama: 'Express udara', moda: 'udara', satuan_volume: 'kg', pembagi_volume: 6000, lead_time_hari: 1 }],
      ['Reguler laut', { kode: 'LAUT', nama: 'Reguler laut', moda: 'laut', satuan_volume: 'm3', pembagi_volume: 1000000, kg_per_m3: 1000, lead_time_hari: 5 }], ['SDS same day', { kode: 'SDS', nama: 'SDS same day', moda: 'udara', satuan_volume: 'kg', pembagi_volume: 6000, lead_time_hari: 1, markup_persen: 50 }]],
    f: [['kode', 'Kode', { req: 1 }], ['nama', 'Nama', { req: 1 }], ['moda', 'Moda', { sel: [['darat', 'Darat'], ['laut', 'Laut'], ['udara', 'Udara']] }], ['satuan_volume', 'Satuan volume', { sel: [['kg', 'kg (P×L×T ÷ pembagi)'], ['m3', 'm³ (lalu × kg per m³)']] }],
      ['pembagi_volume', 'Pembagi volume', { n: 1, req: 1, ph: '4000' }], ['kg_per_m3', 'Kg per m³ (khusus laut)', { n: 1 }], ['pembulatan_kg', 'Pembulatan (kg)', { n: 1, def: 1 }], ['lead_time_hari', 'SLA (hari)', { n: 1 }], ['markup_persen', 'Markup (%)', { n: 1, def: 0 }], ['aktif', 'Aktif', { cb: 1 }]] },
  titik: { l: 'Kota / titik', cols: [['nama', 'Nama'], ['provinsi', 'Provinsi']], help: 'Masukkan gudang asal dan semua kota tujuan/titik drop.', f: [['nama', 'Nama kota / titik', { req: 1 }], ['provinsi', 'Provinsi']] },
  rute: { l: 'Rute' },
  tarif: { l: 'Tarif', cols: [[r => nm('layanan', r.layanan_id), 'Layanan'], [r => nm('titik', r.titik_tujuan_id), 'Tujuan'], [r => r.customer_id ? nm('customer', r.customer_id) : 'Semua customer', 'Customer'], [r => rp(r.harga_per_kg), 'Harga/kg'], [r => num(r.min_kg) + ' kg', 'Minimum'], [r => tgl(r.berlaku_mulai), 'Berlaku']],
    help: 'Tarif khusus customer dipakai lebih dulu daripada tarif umum. Tarif dengan tanggal berlaku terbaru yang dipakai.',
    f: [['layanan_id', 'Layanan', { ref: 'layanan', req: 1 }], ['titik_tujuan_id', 'Kota tujuan', { ref: 'titik', req: 1 }], ['customer_id', 'Khusus customer', { ref: 'customer', empty: 'Semua customer (tarif umum)' }],
      ['harga_per_kg', 'Harga per kg (Rp)', { n: 1, req: 1 }], ['min_kg', 'Minimum kg per STT', { n: 1, def: 0 }], ['berlaku_mulai', 'Berlaku mulai', { date: 1 }], ['aktif', 'Aktif', { cb: 1 }]] },
  agen: { l: 'Agen', cols: [['nama', 'Nama'], [r => nm('titik', r.titik_id), 'Titik'], ['hp_wa', 'WA']], help: 'Setiap agen punya link sendiri. Kirim link itu ke WA agen; agen cukup membukanya tanpa login untuk konfirmasi barang diterima.',
    f: [['nama', 'Nama agen', { req: 1 }], ['titik_id', 'Titik / kota', { ref: 'titik', req: 1 }], ['kontak_nama', 'Nama kontak'], ['hp_wa', 'No. WA', { ph: '62812…' }], ['aktif', 'Aktif', { cb: 1 }]] },
  armada: { l: 'Armada', cols: [['plat', 'Plat'], ['jenis', 'Jenis']], f: [['plat', 'Plat nomor', { req: 1 }], ['jenis', 'Jenis', { ph: 'Fuso, CDD, Wingbox…' }], ['aktif', 'Aktif', { cb: 1 }]] },
  driver: { l: 'Driver', cols: [['nama', 'Nama'], ['hp', 'HP']], f: [['nama', 'Nama', { req: 1 }], ['hp', 'HP / WA'], ['aktif', 'Aktif', { cb: 1 }]] }
};
async function pgMaster(el) {
  let tab = location.hash.split('/')[1]; if (!MS[tab]) tab = 'customer';
  const urutan = ['titik', 'layanan', 'rute', 'tarif', 'customer', 'agen', 'armada', 'driver'];
  el.innerHTML = `<h1>Data master</h1><p class="lead">Isi berurutan: kota/titik → layanan → rute → tarif → customer → agen → armada & driver.</p>
    <div class="seg" id="ms">${urutan.map(k => `<button type="button" data-t="${k}" class="${k === tab ? 'on' : ''}">${MS[k].l} <span class="note">${(S.m[k] || []).length}</span></button>`).join('')}</div><div id="mb"></div>`;
  $('#ms').onclick = e => { const b = e.target.closest('button'); if (b) history.replaceState(null, '', '#master/' + b.dataset.t), pgMaster(el); };
  const b = $('#mb'), c = MS[tab];
  if (tab === 'rute') return masterRute(b, () => pgMaster(el));
  const rows = S.m[tab] || [];
  b.innerHTML = `<div class="bar">${c.help ? `<span class="note" style="max-width:70ch">${esc(c.help)}</span>` : ''}<span class="sp"></span><button class="pri" id="mn">+ ${esc(c.l)}</button></div>
    <div class="panel scroll">${rows.length ? `<table><tr>${c.cols.map(x => `<th>${x[1]}</th>`).join('')}${tab === 'agen' ? '<th>Link</th>' : ''}<th>Status</th></tr>
      ${rows.map(r => `<tr class="click" data-id="${r.id}">${c.cols.map(x => `<td>${esc(typeof x[0] === 'function' ? x[0](r) : r[x[0]])}</td>`).join('')}${tab === 'agen' ? `<td><button class="sm" data-link="${r.id}">Kirim link</button></td>` : ''}<td>${'aktif' in r ? (r.aktif ? 'aktif' : '<span class="tag">nonaktif</span>') : ''}</td></tr>`).join('')}</table>` : '<p class="note">Belum ada data.</p>'}</div>`;
  $('#mn').onclick = () => masterForm(tab, null, () => pgMaster(el));
  $$('tr.click', b).forEach(tr => tr.onclick = e => { if (e.target.dataset.link) return; masterForm(tab, rows.find(r => r.id === tr.dataset.id), () => pgMaster(el)); });
  $$('[data-link]', b).forEach(bt => bt.onclick = () => linkAgen(rows.find(r => r.id === bt.dataset.link)));
}
function linkAgen(a) {
  const url = location.origin + location.pathname + '#agen=' + a.token;
  const msg = `Halo ${a.kontak_nama || a.nama}, ini link konfirmasi barang diterima dari ${S.pt.nama} untuk agen ${nm('titik', a.titik_id)}:\n${url}\nSimpan link ini. Buka setiap kali barang sudah diserahkan ke penerima.`;
  openModal(`<h2>Link agen ${esc(a.nama)}</h2><p class="lead">Agen tidak perlu install aplikasi atau login. Siapa pun yang memegang link ini bisa mengonfirmasi kiriman ke ${esc(nm('titik', a.titik_id))}, jadi kirim hanya ke agen yang bersangkutan.</p>
    <div class="copyline"><code>${esc(url)}</code><button class="sm" id="lc">Salin</button></div>
    <div class="bar" style="margin-top:12px">${a.hp_wa ? `<a class="btn pri" target="_blank" rel="noopener" href="https://wa.me/${esc(a.hp_wa.replace(/\D/g, '').replace(/^0/, '62'))}?text=${encodeURIComponent(msg)}">Kirim lewat WA</a>` : '<span class="note">Isi No. WA agen untuk kirim langsung.</span>'}<a class="btn" target="_blank" rel="noopener" href="${esc(url)}">Buka halaman agen</a></div>`);
  $('#lc').onclick = async e => { try { await navigator.clipboard.writeText(url); e.target.textContent = 'Tersalin'; } catch (er) { e.target.textContent = 'Salin manual'; } };
}
function masterForm(tab, r, after) {
  const c = MS[tab]; const isNew = !r; r = r || Object.fromEntries(c.f.map(([k, , o = {}]) => [k, o.cb ? true : o.def ?? (o.date ? today() : '')]));
  const field = ([k, l, o = {}]) => o.cb ? `<label class="f" style="padding-top:26px"><input type="checkbox" id="mf-${k}" ${r[k] ? 'checked' : ''}> ${esc(l)}</label>`
    : o.sel ? `<label class="f">${esc(l)}<select id="mf-${k}">${o.sel.map(([v, t]) => `<option value="${v}" ${r[k] === v ? 'selected' : ''}>${esc(t)}</option>`).join('')}</select></label>`
    : o.ref ? `<label class="f">${esc(l)}<select id="mf-${k}">${opts(S.m[o.ref], r[k], x => x.nama, o.empty || '— pilih —')}</select></label>`
    : o.ta ? `<label class="f">${esc(l)}<textarea id="mf-${k}" rows="2">${esc(r[k])}</textarea></label>`
    : `<label class="f">${esc(l)}<input id="mf-${k}" ${o.n ? 'inputmode="decimal"' : ''} ${o.date ? 'type="date"' : ''} value="${esc(r[k] ?? '')}" placeholder="${esc(o.ph || '')}"></label>`;
  openModal(`<h2>${isNew ? 'Tambah' : 'Ubah'} ${esc(c.l.toLowerCase())}</h2>
    ${isNew && c.presets ? `<div class="bar"><span class="note">Isi cepat:</span>${c.presets.map((p, i) => `<button type="button" class="sm" data-pre="${i}">${esc(p[0])}</button>`).join('')}</div>` : ''}
    <form id="mfo"><div class="row">${c.f.map(field).join('')}</div><div class="bar" style="margin-top:14px"><button class="pri">Simpan</button><span class="sp"></span>${!isNew ? '<button type="button" class="dang" id="mf-del">Hapus</button>' : ''}</div></form>`);
  $$('[data-pre]').forEach(b => b.onclick = () => Object.entries(c.presets[b.dataset.pre][1]).forEach(([k, v]) => { const i = $('#mf-' + k); if (i) i.value = v; }));
  $('#mfo').onsubmit = async e => { e.preventDefault(); const o = {};
    for (const [k, l, x = {}] of c.f) { const i = $('#mf-' + k); let v = x.cb ? i.checked : i.value.trim();
      if (x.n) v = v === '' ? null : Number(String(v).replace(/\./g, '').replace(',', '.')); if (v === '' || (x.ref && !v)) v = null;
      if (x.req && (v == null || v === '' || Number.isNaN(v))) return toast(`Isi ${l}`, true); if (x.n && Number.isNaN(v)) return toast(`${l} harus angka`, true); o[k] = v; }
    if (tab === 'layanan' && o.satuan_volume === 'm3' && !o.kg_per_m3) return toast('Isi kg per m³ untuk layanan laut', true);
    if (isNew) await q(sb.from(tab).insert(o)); else await q(sb.from(tab).update(o).eq('id', r.id));
    await loadMaster(tab); toast('Tersimpan'); closeModal(); after(); };
  if ($('#mf-del')) $('#mf-del').onclick = async () => { if (!confirm('Hapus data ini? Kalau sudah dipakai di transaksi, sebaiknya nonaktifkan saja.')) return;
    const { error } = await sb.from(tab).delete().eq('id', r.id); if (error) return toast(/foreign key/i.test(error.message) ? 'Tidak bisa dihapus karena sudah dipakai. Nonaktifkan saja.' : error.message, true);
    await loadMaster(tab); toast('Dihapus'); closeModal(); after(); };
}
function masterRute(b, after) {
  b.innerHTML = `<div class="bar"><span class="note" style="max-width:70ch">Rute = urutan titik drop dari gudang. Titik ke-1 paling dekat, titik terakhir paling jauh. Koli yang tujuannya tidak ada di rute akan ditolak saat scan muat.</span><span class="sp"></span><button class="pri" id="rn">+ Rute</button></div>
    ${S.m.rute.map(r => `<div class="panel click" data-id="${r.id}" style="cursor:pointer"><b>${esc(r.nama)}</b> ${r.aktif ? '' : '<span class="tag">nonaktif</span>'}<div class="note">Gudang → ${S.m.rute_titik.filter(x => x.rute_id === r.id).sort((a, c) => a.urutan - c.urutan).map(x => esc(nm('titik', x.titik_id))).join(' → ') || '(belum ada titik)'}</div></div>`).join('') || '<p class="note">Belum ada rute.</p>'}`;
  const form = r => {
    let list = r ? S.m.rute_titik.filter(x => x.rute_id === r.id).sort((a, c) => a.urutan - c.urutan).map(x => x.titik_id) : [];
    openModal(`<h2>${r ? 'Ubah' : 'Tambah'} rute</h2><form id="rf"><div class="row"><label class="f">Nama rute<input id="rf-n" value="${esc(r?.nama)}" required placeholder="Jalur Selatan"></label><label class="f">Keterangan<input id="rf-k" value="${esc(r?.keterangan)}"></label></div>
      <label class="f" style="padding-top:8px"><input type="checkbox" id="rf-a" ${!r || r.aktif ? 'checked' : ''}> Aktif</label>
      <h3>Titik drop berurutan</h3><div id="rf-l"></div><div class="bar" style="margin-top:8px"><select id="rf-s" style="max-width:260px">${opts(S.m.titik, null, t => t.nama, '— tambah titik —')}</select></div>
      <div class="bar" style="margin-top:14px"><button class="pri">Simpan</button><span class="sp"></span>${r ? '<button type="button" class="dang" id="rf-d">Hapus</button>' : ''}</div></form>`);
    const draw = () => { $('#rf-l').innerHTML = list.length ? list.map((t, i) => `<div class="bar" style="margin:0 0 6px;border:1px solid var(--line);border-radius:10px;padding:6px 10px"><b style="width:1.6em">${i + 1}</b>${esc(nm('titik', t))}<span class="sp"></span>
      <button type="button" class="sm" data-u="${i}" ${i ? '' : 'disabled'} aria-label="Naik">↑</button><button type="button" class="sm" data-d="${i}" ${i < list.length - 1 ? '' : 'disabled'} aria-label="Turun">↓</button><button type="button" class="sm dang" data-x="${i}" aria-label="Hapus">×</button></div>`).join('') : '<p class="note">Belum ada titik.</p>'; };
    $('#rf-l').onclick = e => { const t = e.target.dataset; let i;
      if (t.u) { i = +t.u; [list[i - 1], list[i]] = [list[i], list[i - 1]]; } else if (t.d) { i = +t.d; [list[i + 1], list[i]] = [list[i], list[i + 1]]; } else if (t.x) list.splice(+t.x, 1); else return; draw(); };
    $('#rf-s').onchange = e => { if (e.target.value && !list.includes(e.target.value)) list.push(e.target.value); e.target.value = ''; draw(); };
    draw();
    $('#rf').onsubmit = async e => { e.preventDefault(); if (!list.length) return toast('Tambahkan minimal 1 titik drop', true);
      const o = { nama: $('#rf-n').value.trim(), keterangan: $('#rf-k').value.trim() || null, aktif: $('#rf-a').checked };
      const id = r ? (await q(sb.from('rute').update(o).eq('id', r.id)), r.id) : (await q(sb.from('rute').insert(o).select('id').single())).id;
      await q(sb.from('rute_titik').delete().eq('rute_id', id));
      await q(sb.from('rute_titik').insert(list.map((t, i) => ({ rute_id: id, titik_id: t, urutan: i + 1 }))));
      await loadMaster(['rute', 'rute_titik']); toast('Rute tersimpan'); closeModal(); after(); };
    if ($('#rf-d')) $('#rf-d').onclick = async () => { if (!confirm('Hapus rute ini?')) return; const { error } = await sb.from('rute').delete().eq('id', r.id);
      if (error) return toast('Rute sudah dipakai manifest. Nonaktifkan saja.', true); await loadMaster(['rute', 'rute_titik']); closeModal(); after(); };
  };
  $('#rn').onclick = () => form();
  $$('.panel.click', b).forEach(p => p.onclick = () => form(S.m.rute.find(r => r.id === p.dataset.id)));
}

// ================== PENGATURAN ==================
async function pgPengaturan(el) {
  const us = await q(sb.from('pengguna').select('*').order('created_at'));
  el.innerHTML = `<h1>Pengaturan</h1>
    <form class="panel" id="pt"><h2>Perusahaan</h2><div class="row"><label class="f">Nama perusahaan<input id="pt-n" value="${esc(S.pt.nama)}" required></label><label class="f">Telepon<input id="pt-t" value="${esc(S.pt.telepon)}"></label><label class="f">Kota<input id="pt-k" value="${esc(S.pt.kota)}"></label></div>
      <label class="f">Alamat<input id="pt-a" value="${esc(S.pt.alamat)}"></label><label class="f">Ketentuan pengiriman <span class="note">(dicetak di resi)</span><textarea id="pt-ket" rows="6">${esc(S.pt.ketentuan || '')}</textarea></label><label class="f">Logo (PNG/JPG)<input id="pt-l" type="file" accept="image/*"></label>${S.pt.logo ? `<p><img src="${S.pt.logo}" style="height:44px"> <button type="button" id="pt-lx">Hapus logo</button></p>` : ''}<p class="note">Kode perusahaan: ${esc(S.pt.kode)}</p><button class="pri">Simpan</button></form>
    <div class="panel"><h2>Pengguna</h2><p class="note" style="margin-top:-6px">Staf daftar akun sendiri dulu di halaman login (pakai email & password), lalu tambahkan emailnya di sini.</p>
      <div class="scroll"><table><tr><th>Nama</th><th>HP</th><th>Peran</th><th>Status</th></tr>${us.map(u => `<tr><td>${esc(u.nama)}</td><td>${esc(u.hp || '')}</td>
        <td>${u.peran === 'owner' || u.id === S.me.id ? esc(PERAN[u.peran]) : `<select data-u="${u.id}" style="width:auto">${['admin', 'gudang', 'driver', 'collect'].map(p => `<option value="${p}" ${p === u.peran ? 'selected' : ''}>${PERAN[p]}</option>`).join('')}</select>`}</td>
        <td>${u.peran === 'owner' || u.id === S.me.id ? 'aktif' : `<label><input type="checkbox" data-a="${u.id}" ${u.aktif ? 'checked' : ''}> aktif</label>`}</td></tr>`).join('')}</table></div>
      <form id="pu" class="row" style="margin-top:10px"><label class="f">Email staf<input id="pu-e" type="email" required></label><label class="f">Nama<input id="pu-n" required></label><label class="f">HP<input id="pu-h"></label>
        <label class="f">Peran<select id="pu-p">${['admin', 'gudang', 'driver', 'collect'].map(p => `<option value="${p}">${PERAN[p]}</option>`).join('')}</select></label><label class="f" style="padding-top:26px"><button class="pri" style="width:100%">Tambah pengguna</button></label></form>
      <p class="note">Admin: semua menu. Gudang, driver, penagihan: menu Scan dan Lacak STT.</p></div>`;
  $('#pt').onsubmit = async e => { e.preventDefault(); await q(sb.from('perusahaan').update({ nama: $('#pt-n').value.trim(), telepon: $('#pt-t').value.trim() || null, kota: $('#pt-k').value.trim() || null, alamat: $('#pt-a').value.trim() || null, ketentuan: $('#pt-ket').value.trim() || null, ...(LOGO_BARU !== undefined ? { logo: LOGO_BARU } : {}) }).eq('id', S.pt.id)); LOGO_BARU = undefined;
    S.pt = await q(sb.from('perusahaan').select('*').eq('id', S.pt.id).single()); toast('Tersimpan'); renderShell(); go(); };
  $('#pt-l').onchange = e => { const f = e.target.files[0]; if (!f) return; const img = new Image(); img.onload = () => { const r = Math.min(1, 400 / img.width, 160 / img.height), c = document.createElement('canvas'); c.width = Math.round(img.width * r); c.height = Math.round(img.height * r); const x = c.getContext('2d'); x.fillStyle = '#fff'; x.fillRect(0, 0, c.width, c.height); x.drawImage(img, 0, 0, c.width, c.height); LOGO_BARU = c.toDataURL('image/png'); URL.revokeObjectURL(img.src); toast('Logo siap, tekan Simpan'); }; img.src = URL.createObjectURL(f); };
  if ($('#pt-lx')) $('#pt-lx').onclick = () => { LOGO_BARU = null; toast('Logo akan dihapus, tekan Simpan'); };
  $('#pu').onsubmit = async e => { e.preventDefault(); await q(sb.rpc('tambah_pengguna', { p_email: $('#pu-e').value, p_nama: $('#pu-n').value, p_peran: $('#pu-p').value, p_hp: $('#pu-h').value || null })); toast('Pengguna ditambahkan'); pgPengaturan(el); };
  const upd = async id => { await q(sb.rpc('atur_pengguna', { p_id: id, p_peran: $(`[data-u="${id}"]`).value, p_aktif: $(`[data-a="${id}"]`).checked })); toast('Diperbarui'); };
  $$('[data-u],[data-a]', el).forEach(i => i.onchange = () => upd(i.dataset.u || i.dataset.a));
}

window.addEventListener('hashchange', () => { if (/^#agen=/.test(location.hash)) location.reload(); });
start().catch(e => fatal(e.message));
}
