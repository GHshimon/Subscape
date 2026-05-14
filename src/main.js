const STORAGE_KEY = 'subscape.services.v1';

const seedServices = [
  {
    id: crypto.randomUUID(),
    name: 'GitHub',
    role: 'ソースコード管理 / CI',
    loginName: 'dev-team@example.com',
    password: 'ghp_sample-token',
    url: 'https://github.com',
    owner: '開発基盤チーム',
    status: 'active',
    subscription: 'Team',
    monthlyCost: 4800,
    renewalDate: '2026-06-01',
    projects: ['Subscape', 'Mobile App', 'Customer Portal'],
    usage: 92,
    seats: 12,
    usedSeats: 11,
    notes: 'MFA有効。退職者棚卸しは毎月実施。',
  },
  {
    id: crypto.randomUUID(),
    name: 'Figma',
    role: 'UI/UX デザイン',
    loginName: 'designops@example.com',
    password: 'sample-figma-password',
    url: 'https://figma.com',
    owner: 'デザインチーム',
    status: 'review',
    subscription: 'Professional',
    monthlyCost: 7200,
    renewalDate: '2026-05-25',
    projects: ['Customer Portal', 'Brand Refresh'],
    usage: 48,
    seats: 8,
    usedSeats: 5,
    notes: '未使用の契約ユーザー枠の削減余地あり。',
  },
  {
    id: crypto.randomUUID(),
    name: 'Sentry',
    role: 'エラー監視',
    loginName: 'ops@example.com',
    password: 'sample-sentry-secret',
    url: 'https://sentry.io',
    owner: 'SRE',
    status: 'active',
    subscription: 'Business',
    monthlyCost: 15000,
    renewalDate: '2026-05-20',
    projects: ['Mobile App', 'API Platform'],
    usage: 81,
    seats: 6,
    usedSeats: 6,
    notes: 'イベント上限に近い。アラート条件を見直し予定。',
  },
  {
    id: crypto.randomUUID(),
    name: 'Legacy Wiki',
    role: '古い社内ナレッジ',
    loginName: 'admin@example.com',
    password: 'legacy-password',
    url: 'https://wiki.example.com',
    owner: '情シス',
    status: 'retiring',
    subscription: 'Starter',
    monthlyCost: 1200,
    renewalDate: '2026-07-10',
    projects: ['Archive'],
    usage: 6,
    seats: 20,
    usedSeats: 2,
    notes: 'Notion移行後に解約候補。',
  },
];

const emptyForm = {
  name: '', role: '', loginName: '', password: '', url: '', owner: '', status: 'active',
  subscription: '', monthlyCost: 0, renewalDate: '', projects: '', usage: 0, seats: 1, usedSeats: 1, notes: '',
};

const statusLabels = { active: '利用中', review: '見直し', retiring: '解約候補', paused: '停止中' };
const statusIcons = { active: '✅', review: '⚠️', retiring: '⛔', paused: '⏸️' };
let state = {
  services: loadServices(),
  query: '',
  statusFilter: 'all',
  selectedId: null,
  editingId: null,
  visiblePasswords: {},
  form: { ...emptyForm },
  toast: '',
};

function loadServices() {
  try {
    const stored = localStorage.getItem(STORAGE_KEY);
    return stored ? JSON.parse(stored) : seedServices;
  } catch {
    return seedServices;
  }
}

function persist(nextServices, message = '') {
  state.services = nextServices;
  state.toast = message;
  localStorage.setItem(STORAGE_KEY, JSON.stringify(nextServices));
  render();
}

function yen(value) {
  return new Intl.NumberFormat('ja-JP', { style: 'currency', currency: 'JPY', maximumFractionDigits: 0 }).format(value || 0);
}

function daysUntil(date) {
  if (!date) return null;
  const today = new Date();
  const target = new Date(`${date}T00:00:00`);
  return Math.ceil((target - today) / (1000 * 60 * 60 * 24));
}

function escapeHtml(value = '') {
  return String(value).replace(/[&<>'"]/g, (char) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', "'": '&#39;', '"': '&quot;' }[char]));
}

function clampPercent(value) {
  return Math.max(0, Math.min(100, Number(value || 0)));
}

function serviceToForm(service) {
  return {
    name: service.name,
    role: service.role,
    loginName: service.loginName,
    password: service.password,
    url: service.url,
    owner: service.owner,
    status: service.status,
    subscription: service.subscription,
    monthlyCost: service.monthlyCost,
    renewalDate: service.renewalDate,
    projects: (service.projects || []).join(', '),
    usage: service.usage,
    seats: service.seats,
    usedSeats: service.usedSeats,
    notes: service.notes,
  };
}

function serviceFromForm(data, id = crypto.randomUUID()) {
  return {
    id,
    name: data.get('name').trim(),
    role: data.get('role').trim(),
    loginName: data.get('loginName').trim(),
    password: data.get('password'),
    url: data.get('url').trim(),
    owner: data.get('owner').trim(),
    status: data.get('status'),
    subscription: data.get('subscription').trim(),
    monthlyCost: Math.max(0, Number(data.get('monthlyCost') || 0)),
    renewalDate: data.get('renewalDate'),
    projects: data.get('projects').split(',').map((project) => project.trim()).filter(Boolean),
    usage: clampPercent(data.get('usage')),
    seats: Math.max(0, Number(data.get('seats') || 0)),
    usedSeats: Math.max(0, Number(data.get('usedSeats') || 0)),
    notes: data.get('notes').trim(),
  };
}

function filteredServices() {
  const normalized = state.query.trim().toLowerCase();
  return state.services.filter((service) => {
    const matchesStatus = state.statusFilter === 'all' || service.status === state.statusFilter;
    const haystack = [service.name, service.role, service.loginName, service.owner, service.subscription, service.notes, ...(service.projects || [])].join(' ').toLowerCase();
    return matchesStatus && (!normalized || haystack.includes(normalized));
  });
}

function stats() {
  const monthlyTotal = state.services.reduce((sum, service) => sum + Number(service.monthlyCost || 0), 0);
  const reviewCount = state.services.filter((service) => ['review', 'retiring'].includes(service.status)).length;
  const renewalSoon = state.services.filter((service) => {
    const days = daysUntil(service.renewalDate);
    return days !== null && days >= 0 && days <= 30;
  }).length;
  const usedSeats = state.services.reduce((sum, service) => sum + Number(service.usedSeats || 0), 0);
  const seats = state.services.reduce((sum, service) => sum + Number(service.seats || 0), 0);
  return { monthlyTotal, reviewCount, renewalSoon, seatUtilization: Math.round((usedSeats / Math.max(1, seats)) * 100) };
}

function projectMap() {
  const map = new Map();
  state.services.forEach((service) => {
    service.projects.forEach((project) => {
      if (!map.has(project)) map.set(project, []);
      map.get(project).push(service);
    });
  });
  return [...map.entries()].sort(([a], [b]) => a.localeCompare(b, 'ja'));
}

function statusBadge(status) {
  return `<span class="status-badge ${status}">${statusIcons[status]} ${statusLabels[status]}</span>`;
}

function meter(label, value, detail = '') {
  const safeValue = Math.max(0, Math.min(100, Number(value || 0)));
  return `<div class="meter"><div><span>${escapeHtml(label)}</span><strong>${escapeHtml(detail || `${safeValue}%`)}</strong></div><progress value="${safeValue}" max="100"></progress></div>`;
}

function render() {
  const root = document.getElementById('root');
  const list = filteredServices();
  const currentStats = stats();
  const selectedService = state.services.find((service) => service.id === state.selectedId) || list[0];

  root.innerHTML = `
    <main class="app-shell">
      <section class="hero">
        <div>
          <p class="eyebrow">🛡️ 開発環境サービス台帳</p>
          <h1>ログイン情報・サブスク・プロジェクト利用状況をひとつに。</h1>
          <p class="hero-copy">サービス名、役割、ログイン名、パスワード、契約プラン、更新日、費用、利用プロジェクトをまとめて管理できます。落ち着いた管理画面として、重要指標を先に確認できるダッシュボード型のデザインにしています。</p>
        </div>
        <div class="hero-card"><span class="hero-icon">💳</span><span>月額見込み</span><strong>${yen(currentStats.monthlyTotal)}</strong><small>登録サービス ${state.services.length} 件</small></div>
      </section>

      <section class="stats-grid" aria-label="概要">
        ${statCard('📊', '管理対象', `${state.services.length} サービス`, 'blue')}
        ${statCard('💰', '月額コスト', yen(currentStats.monthlyTotal), 'green')}
        ${statCard('🗓️', '30日以内の更新', `${currentStats.renewalSoon} 件`, 'orange')}
        ${statCard('🚨', '見直し候補', `${currentStats.reviewCount} 件`, 'red')}
        ${statCard('🔑', 'ユーザー枠利用率', `${currentStats.seatUtilization}%`, 'purple')}
      </section>

      <section class="panel design-panel">
        <div>
          <p class="eyebrow compact">🎨 デザイン方針</p>
          <h2>実務で毎日開ける、落ち着いたSaaS管理ダッシュボード。</h2>
          <p>ブルーと白を基調に、機密情報を扱う画面らしい信頼感を優先しました。ステータス色は注意・解約候補だけ強く出し、通常時はノイズを抑えて検索、棚卸し、更新確認に集中できる構成です。</p>
        </div>
        <div class="design-tokens" aria-label="デザイン要素">
          <span>信頼感のあるブルー</span>
          <span>カード型レイアウト</span>
          <span>視線誘導するKPI</span>
          <span>レスポンシブ対応</span>
        </div>
      </section>

      <section class="toolbar">
        <label class="search-box">🔎<input id="query" value="${escapeHtml(state.query)}" placeholder="サービス、役割、プロジェクトで検索" /></label>
        <select id="statusFilter">
          <option value="all">すべてのステータス</option>
          ${Object.entries(statusLabels).map(([value, label]) => `<option value="${value}" ${state.statusFilter === value ? 'selected' : ''}>${label}</option>`).join('')}
        </select>
        <button class="ghost-button" id="exportJson" type="button">⬇️ JSONバックアップ</button>
        <button class="ghost-button danger" id="resetSeed" type="button">↩️ サンプルに戻す</button>
      </section>
      ${state.toast ? `<p class="toast" role="status">${escapeHtml(state.toast)}</p>` : ''}

      <div class="content-grid">
        <section class="panel service-list">
          <div class="section-title"><h2>サービス一覧</h2><span>${list.length} 件表示</span></div>
          <div class="table-wrap"><table>
            <thead><tr><th>サービス / 役割</th><th>ログイン名</th><th>契約</th><th>更新日</th><th>プロジェクト</th><th></th></tr></thead>
            <tbody>${list.map(serviceRow).join('')}</tbody>
          </table></div>
        </section>
        ${detailCard(selectedService)}
      </div>

      <div class="content-grid secondary-grid">
        <section class="panel project-panel">
          <div class="section-title"><h2>📁 プロジェクト別利用サービス</h2><span>どのプロジェクトで使われているかを一覧化</span></div>
          <div class="project-list">${projectMap().map(([project, services]) => `
            <article class="project-card"><h3>${escapeHtml(project)}</h3><div>${services.map((service) => `<span>${escapeHtml(service.name)}</span>`).join('')}</div></article>
          `).join('')}</div>
        </section>
        <section class="panel recommendations">
          <div class="section-title"><h2>管理画面にあると便利な観点</h2></div>
          <ul>
            <li><span>✅</span>更新日が近い契約、未使用の契約ユーザー枠、高額サービスを自動で見直し候補にする。</li>
            <li><span>✅</span>退職者・異動者のアカウント棚卸しとMFA有効化状況を追跡する。</li>
            <li><span>✅</span>サービスオーナー、請求先、稟議番号、解約手順のリンクを登録する。</li>
            <li><span>✅</span>本番利用・検証利用・個人利用など利用区分を分けてリスクを把握する。</li>
          </ul>
        </section>
      </div>

      <section class="panel form-panel" id="service-form">
        <div class="section-title"><h2>${state.editingId ? '✏️ サービスを編集' : '➕ 新しいサービスを登録'}</h2><span>${state.editingId ? '既存サービスの内容を更新します。' : '入力内容はこのブラウザの localStorage に保存されます。'}</span></div>
        <form id="serviceForm">
          ${input('name', 'サービス名', true)}${input('role', '役割', true)}${input('loginName', 'ログイン名', true)}${input('password', 'パスワード / トークン', true, 'password')}
          ${input('url', 'URL')}${input('owner', '担当者 / チーム')}
          <label>ステータス<select name="status">${Object.entries(statusLabels).map(([value, label]) => `<option value="${value}" ${state.form.status === value ? 'selected' : ''}>${label}</option>`).join('')}</select></label>
          ${input('subscription', '契約プラン')}${input('monthlyCost', '月額費用', false, 'number')}${input('renewalDate', '更新日', false, 'date')}
          ${input('projects', '利用プロジェクト（カンマ区切り）')}${input('usage', '利用率（%）', false, 'number')}${input('seats', '契約ユーザー数', false, 'number')}${input('usedSeats', '利用ユーザー数', false, 'number')}
          <label class="wide">メモ<textarea name="notes" placeholder="MFA、請求先、解約手順、注意点など">${escapeHtml(state.form.notes)}</textarea></label>
          <div class="form-actions">
            <button class="primary-button" type="submit">${state.editingId ? '💾 更新する' : '➕ 登録する'}</button>
            ${state.editingId ? '<button class="ghost-button" id="cancelEdit" type="button">キャンセル</button>' : ''}
          </div>
        </form>
      </section>
    </main>`;

  bindEvents();
}

function statCard(icon, label, value, tone) {
  return `<article class="stat-card ${tone}"><span class="stat-icon">${icon}</span><span>${label}</span><strong>${value}</strong></article>`;
}

function serviceRow(service) {
  const days = daysUntil(service.renewalDate);
  const dueText = days === null ? '' : `<span class="${days <= 30 && days >= 0 ? 'due-soon' : ''}">${days >= 0 ? `あと${days}日` : `${Math.abs(days)}日前`}</span>`;
  return `<tr class="${state.selectedId === service.id ? 'selected' : ''}" data-service-id="${service.id}">
    <td><strong>${escapeHtml(service.name)}</strong><span>${escapeHtml(service.role)}</span>${statusBadge(service.status)}</td>
    <td>${escapeHtml(service.loginName)}</td>
    <td><strong>${escapeHtml(service.subscription)}</strong><span>${yen(service.monthlyCost)} / 月</span></td>
    <td><strong>${escapeHtml(service.renewalDate || '未設定')}</strong>${dueText}</td>
    <td>${escapeHtml(service.projects.join(', '))}</td>
    <td><div class="row-actions"><button class="icon-button" data-edit-id="${service.id}" aria-label="${escapeHtml(service.name)}を編集">✏️</button><button class="icon-button danger" data-delete-id="${service.id}" aria-label="${escapeHtml(service.name)}を削除">🗑️</button></div></td>
  </tr>`;
}

function detailCard(service) {
  if (!service) return `<aside class="panel detail-card"><div class="section-title"><h2>ログイン詳細</h2><span>🔑</span></div><p>サービスを選択してください。</p></aside>`;
  const visible = state.visiblePasswords[service.id];
  const masked = '•'.repeat(Math.min(18, service.password.length || 10));
  return `<aside class="panel detail-card">
    <div class="section-title"><h2>ログイン詳細</h2><button class="ghost-button compact" data-edit-id="${service.id}" type="button">✏️ 編集</button></div>
    <div class="detail-body">
      <div><p class="label">サービス</p><h3>${escapeHtml(service.name)}</h3><a href="${escapeHtml(service.url)}" target="_blank" rel="noreferrer">${escapeHtml(service.url)}</a></div>
      ${infoRow('役割', service.role)}${infoRow('担当', service.owner)}
      <div class="credential-box"><p class="label">ログイン名</p><code>${escapeHtml(service.loginName)}</code><button data-copy="${escapeHtml(service.loginName)}">📋 コピー</button></div>
      <div class="credential-box"><p class="label">パスワード / トークン</p><code>${escapeHtml(visible ? service.password : masked)}</code><button data-toggle-password="${service.id}">${visible ? '🙈 隠す' : '👁️ 表示'}</button></div>
      <div class="meter-group">${meter('利用率', service.usage)}${meter('ユーザー枠', Math.round((service.usedSeats / Math.max(1, service.seats)) * 100), `${service.usedSeats}/${service.seats}`)}</div>
      ${infoRow('メモ', service.notes)}
    </div>
  </aside>`;
}

function infoRow(label, value) {
  return `<div class="info-row"><p class="label">${escapeHtml(label)}</p><p>${escapeHtml(value || '未設定')}</p></div>`;
}

function input(name, label, required = false, type = 'text') {
  return `<label>${label}<input name="${name}" type="${type}" value="${escapeHtml(state.form[name])}" ${required ? 'required' : ''} /></label>`;
}

function bindEvents() {
  document.getElementById('query').addEventListener('input', (event) => { state.query = event.target.value; state.toast = ''; render(); });
  document.getElementById('statusFilter').addEventListener('change', (event) => { state.statusFilter = event.target.value; state.toast = ''; render(); });
  document.getElementById('exportJson').addEventListener('click', exportJson);
  document.getElementById('resetSeed').addEventListener('click', resetSeedData);

  document.querySelectorAll('[data-service-id]').forEach((row) => {
    row.addEventListener('click', () => { state.selectedId = row.dataset.serviceId; state.toast = ''; render(); });
  });

  document.querySelectorAll('[data-edit-id]').forEach((button) => {
    button.addEventListener('click', (event) => {
      event.stopPropagation();
      beginEdit(button.dataset.editId);
    });
  });

  document.querySelectorAll('[data-delete-id]').forEach((button) => {
    button.addEventListener('click', (event) => {
      event.stopPropagation();
      const service = state.services.find((item) => item.id === button.dataset.deleteId);
      if (!service || !confirm(`${service.name} を削除しますか？`)) return;
      if (state.editingId === service.id) resetForm();
      persist(state.services.filter((item) => item.id !== service.id), `${service.name} を削除しました。`);
    });
  });

  document.querySelectorAll('[data-copy]').forEach((button) => {
    button.addEventListener('click', () => {
      navigator.clipboard.writeText(button.dataset.copy);
      state.toast = 'ログイン名をコピーしました。';
      render();
    });
  });

  document.querySelectorAll('[data-toggle-password]').forEach((button) => {
    button.addEventListener('click', () => {
      const id = button.dataset.togglePassword;
      state.visiblePasswords[id] = !state.visiblePasswords[id];
      state.toast = '';
      render();
    });
  });

  const cancelEditButton = document.getElementById('cancelEdit');
  if (cancelEditButton) {
    cancelEditButton.addEventListener('click', () => {
      resetForm();
      render();
    });
  }

  document.getElementById('serviceForm').addEventListener('submit', (event) => {
    event.preventDefault();
    const data = new FormData(event.currentTarget);
    if (state.editingId) {
      const updatedService = serviceFromForm(data, state.editingId);
      state.form = { ...emptyForm };
      state.selectedId = updatedService.id;
      state.editingId = null;
      persist(state.services.map((service) => (service.id === updatedService.id ? updatedService : service)), `${updatedService.name} を更新しました。`);
      return;
    }

    const nextService = serviceFromForm(data);
    state.form = { ...emptyForm };
    state.selectedId = nextService.id;
    persist([nextService, ...state.services], `${nextService.name} を登録しました。`);
  });
}

function beginEdit(id) {
  const service = state.services.find((item) => item.id === id);
  if (!service) return;
  state.selectedId = id;
  state.editingId = id;
  state.form = serviceToForm(service);
  state.toast = `${service.name} を編集中です。`;
  render();
  document.getElementById('service-form').scrollIntoView({ behavior: 'smooth', block: 'start' });
}

function resetForm() {
  state.editingId = null;
  state.form = { ...emptyForm };
  state.toast = '';
}

function resetSeedData() {
  if (!confirm('登録データをサンプルデータに戻しますか？現在のlocalStorageデータは上書きされます。')) return;
  resetForm();
  state.selectedId = null;
  persist(seedServices, 'サンプルデータに戻しました。');
}

function exportJson() {
  const payload = {
    exportedAt: new Date().toISOString(),
    services: state.services,
  };
  const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = `subscape-backup-${new Date().toISOString().slice(0, 10)}.json`;
  document.body.append(anchor);
  anchor.click();
  anchor.remove();
  URL.revokeObjectURL(url);
  state.toast = 'JSONバックアップを書き出しました。';
  render();
}
render();
