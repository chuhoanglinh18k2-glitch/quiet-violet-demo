const storageKey = 'nhip-tasks-v1';
const seedTasks = [
  { id: 1, title: 'Phác thảo ý tưởng trang chủ', note: 'Chọn bố cục và thông điệp chính', group: 'today', done: false },
  { id: 2, title: 'Gửi bản xem trước cho nhóm', note: 'Đính kèm ảnh màn hình mới nhất', group: 'today', done: false },
  { id: 3, title: 'Kiểm tra nội dung tiếng Việt', note: 'Rà soát nhãn, dấu và cách diễn đạt', group: 'today', done: true },
  { id: 4, title: 'Hoàn thiện luồng đăng nhập', note: 'Thống nhất trạng thái lỗi và tải', group: 'week', done: false },
  { id: 5, title: 'Chuẩn bị tài liệu bàn giao', note: 'Tóm tắt quyết định thiết kế', group: 'week', done: false },
  { id: 6, title: 'Chốt bảng màu giao diện', note: 'Kiểm tra trên chế độ sáng và tối', group: 'week', done: true },
];

function loadTasks() {
  try {
    const saved = JSON.parse(localStorage.getItem(storageKey));
    if (!Array.isArray(saved)) return structuredClone(seedTasks);
    return saved.filter((task) => task && Number.isFinite(Number(task.id)) && typeof task.title === 'string')
      .map((task) => ({
        id: Number(task.id),
        title: task.title.slice(0, 100),
        note: String(task.note || '').slice(0, 200),
        group: task.group === 'week' ? 'week' : 'today',
        done: Boolean(task.done),
      }));
  } catch {
    return structuredClone(seedTasks);
  }
}

let tasks = loadTasks();
let page = 'overview';
let filter = 'all';
const selected = new Set();
const expanded = { today: true, week: true };
const content = document.getElementById('page-content');
const dialog = document.getElementById('app-dialog');
const toast = document.getElementById('toast');
let toastTimer;

function save() {
  localStorage.setItem(storageKey, JSON.stringify(tasks));
}

function esc(value) {
  return String(value).replace(/[&<>"']/g, (character) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[character]);
}

function icon(name, className = '') {
  return `<svg class="${className}" aria-hidden="true"><use href="#i-${name}"></use></svg>`;
}

function notify(message) {
  clearTimeout(toastTimer);
  toast.textContent = message;
  toast.classList.add('is-visible');
  toastTimer = setTimeout(() => toast.classList.remove('is-visible'), 3000);
}

function updateTheme() {
  const light = document.documentElement.dataset.theme === 'light';
  document.querySelectorAll('.theme-icon use').forEach((use) => use.setAttribute('href', light ? '#i-moon' : '#i-sun'));
  document.querySelectorAll('.theme-label').forEach((label) => { label.textContent = light ? 'Chế độ tối' : 'Chế độ sáng'; });
  document.querySelector('meta[name="theme-color"]').content = light ? '#eceef3' : '#131313';
}

function setPage(next) {
  if (!['overview', 'tasks', 'insights'].includes(next)) return;
  page = next;
  selected.clear();
  render();
  document.getElementById('main').scrollTop = 0;
  window.scrollTo(0, 0);
}

function row(task) {
  const done = task.done;
  return `<div class="qv-row${done ? ' qv-row--done' : ''}">
    <input class="qv-checkbox" type="checkbox" data-select="${task.id}" aria-label="Chọn công việc ${esc(task.title)}" ${selected.has(task.id) ? 'checked' : ''}>
    <div class="qv-row__main"><div class="qv-row__title">${esc(task.title)}</div><div class="qv-row__detail">${esc(task.note || 'Chưa có ghi chú')}</div></div>
    <span class="row-status${done ? ' row-status--done' : ''}">${done ? 'Đã xong' : 'Đang mở'}</span>
    <button class="row-details" type="button" data-action="detail" data-id="${task.id}" aria-label="Chi tiết ${esc(task.title)}" title="Xem chi tiết">${icon('arrow')}</button>
  </div>`;
}

function group(name, label, items) {
  const isOpen = expanded[name];
  return `<section class="qv-card qv-group">
    <button class="qv-group__header" type="button" data-action="expand" data-group="${name}" aria-expanded="${isOpen}" aria-controls="group-${name}">
      <span class="group-icon ${name === 'week' ? 'group-icon--week' : ''}">${icon(name === 'week' ? 'list' : 'spark')}</span>
      <span class="qv-group__label">${label}</span>
      <span class="qv-group__meta qv-num">${items.length} việc</span>${icon('chevron', 'chevron')}
    </button>
    <div class="qv-group__body" id="group-${name}" ${isOpen ? '' : 'hidden'}>${items.map(row).join('')}</div>
  </section>`;
}

function taskGroups(items) {
  if (!items.length) return `<section class="qv-card empty-card">${icon('check')}<h3>Không có công việc nào</h3><p>Thử một bộ lọc khác hoặc thêm công việc mới.</p></section>`;
  return [
    group('today', 'Ưu tiên hôm nay', items.filter((task) => task.group === 'today')),
    group('week', 'Trong tuần này', items.filter((task) => task.group === 'week')),
  ].join('');
}

function actionBar() {
  if (!selected.size) return '';
  return `<div class="actionbar-wrap"><div class="qv-actionbar">
    <div class="actionbar-info"><strong class="qv-num">Đã chọn ${selected.size} công việc</strong><span>Bạn có thể hoàn thành hoặc xóa các mục này.</span></div>
    <div class="actionbar-buttons">
      <button class="qv-button qv-button--ghost" type="button" data-action="clear">Bỏ chọn</button>
      <button class="qv-button qv-button--secondary" type="button" data-action="complete">${icon('check')} Hoàn thành</button>
      <button class="qv-button qv-button--danger" type="button" data-action="delete">${icon('trash')} Xóa</button>
    </div>
  </div></div>`;
}

function overview() {
  const done = tasks.filter((task) => task.done).length;
  const open = tasks.length - done;
  const progress = tasks.length ? Math.round(done / tasks.length * 100) : 0;
  return `<div class="qv-stack">
    <header class="page-heading"><p class="page-eyebrow">Không gian làm việc</p><h1>Tổng quan</h1><p>Một nhịp nhìn rõ mọi việc đang chờ bạn.</p></header>
    <section class="qv-card qv-hero"><div class="qv-hero__top">
      <div><p class="qv-hero__label">Công việc còn mở</p><div class="qv-hero__value"><strong class="qv-hero__number">${open}</strong><span class="qv-hero__unit">việc</span></div><p class="qv-hero__description">Tập trung vào những điều cần làm tiếp theo.</p></div>
      <div class="qv-hero__actions"><button class="qv-button qv-button--secondary" type="button" data-action="view-tasks">Xem danh sách</button><button class="qv-button qv-button--primary" type="button" data-action="add">${icon('plus')} Thêm công việc</button></div>
    </div><div class="hero-progress"><div class="qv-progress" role="progressbar" aria-label="Tiến độ hoàn thành" aria-valuenow="${progress}" aria-valuemin="0" aria-valuemax="100"><div class="qv-progress__fill" style="width:${progress}%"></div></div><span class="hero-progress__label">${progress}% hoàn thành</span></div>
    <div class="hero-foot"><span><strong>${done} đã xong</strong> trên tổng số ${tasks.length} công việc</span><span class="qv-status qv-status--success">Đang theo dõi</span></div></section>
    <div class="section-heading"><h2>Danh sách công việc</h2><span>Chọn mục để thao tác nhanh</span></div>
    ${taskGroups(tasks)}${actionBar()}
  </div>`;
}

function taskPage() {
  const visible = tasks.filter((task) => filter === 'all' || (filter === 'open' ? !task.done : task.done));
  const filters = [['all', 'Tất cả'], ['open', 'Chưa xong'], ['done', 'Đã xong']];
  return `<div class="qv-stack">
    <header class="page-heading"><p class="page-eyebrow">Danh sách của bạn</p><h1>Công việc</h1><p>Sắp xếp điều cần làm theo một nhịp rõ ràng.</p></header>
    <div class="list-actions"><div class="filter-tabs" role="group" aria-label="Lọc công việc">${filters.map(([value, label]) => `<button type="button" data-action="filter" data-filter="${value}" aria-pressed="${filter === value}">${label}</button>`).join('')}</div><button class="qv-button qv-button--primary" type="button" data-action="add">${icon('plus')} Thêm công việc</button></div>
    ${taskGroups(visible)}${actionBar()}
  </div>`;
}

function insights() {
  const done = tasks.filter((task) => task.done).length;
  const progress = tasks.length ? Math.round(done / tasks.length * 100) : 0;
  const today = tasks.filter((task) => task.group === 'today');
  const week = tasks.filter((task) => task.group === 'week');
  const percent = (list) => list.length ? Math.round(list.filter((task) => task.done).length / list.length * 100) : 0;
  return `<div class="qv-stack">
    <header class="page-heading"><p class="page-eyebrow">Theo dõi tiến độ</p><h1>Phân tích</h1><p>Một cái nhìn nhanh về những gì bạn đã hoàn thành.</p></header>
    <section class="qv-card qv-hero"><div class="qv-hero__top"><div><p class="qv-hero__label">Tiến độ chung</p><div class="qv-hero__value"><strong class="qv-hero__number">${progress}</strong><span class="qv-hero__unit">%</span></div><p class="qv-hero__description">${done} trong ${tasks.length} công việc đã hoàn thành.</p></div><div class="qv-hero__actions"><button class="qv-button qv-button--primary" type="button" data-action="view-tasks">Xem công việc ${icon('arrow')}</button></div></div><div class="hero-progress"><div class="qv-progress" role="progressbar" aria-label="Tiến độ chung" aria-valuenow="${progress}" aria-valuemin="0" aria-valuemax="100"><div class="qv-progress__fill" style="width:${progress}%"></div></div><span class="hero-progress__label">${done}/${tasks.length} việc</span></div></section>
    <div class="stat-grid"><div class="qv-card stat-tile"><p class="stat-tile__label">Tổng công việc</p><strong class="stat-tile__value">${tasks.length}</strong><span class="stat-tile__detail">Trong danh sách hiện tại</span></div><div class="qv-card stat-tile"><p class="stat-tile__label">Đã hoàn thành</p><strong class="stat-tile__value">${done}</strong><span class="stat-tile__detail">Những việc đã khép lại</span></div><div class="qv-card stat-tile"><p class="stat-tile__label">Còn mở</p><strong class="stat-tile__value">${tasks.length - done}</strong><span class="stat-tile__detail">Sẵn sàng cho bước tiếp theo</span></div></div>
    <section class="qv-card insight-card"><h2>Tiến độ theo nhóm</h2>${[['Hôm nay', percent(today)], ['Tuần này', percent(week)]].map(([label, value]) => `<div class="insight-row"><span>${label}</span><div class="qv-progress" role="progressbar" aria-label="${label}" aria-valuenow="${value}" aria-valuemin="0" aria-valuemax="100"><div class="qv-progress__fill" style="width:${value}%"></div></div><span>${value}%</span></div>`).join('')}</section>
  </div>`;
}

function render() {
  document.querySelectorAll('[data-page]').forEach((button) => {
    if (button.dataset.page === page) button.setAttribute('aria-current', 'page');
    else button.removeAttribute('aria-current');
  });
  content.innerHTML = page === 'overview' ? overview() : page === 'tasks' ? taskPage() : insights();
  updateTheme();
}

function openDialog(markup) {
  dialog.innerHTML = markup;
  dialog.onclick = (event) => { if (event.target.closest('[data-dialog-cancel]')) dialog.close(); };
  dialog.onsubmit = null;
  dialog.showModal();
}

function openAdd() {
  openDialog(`<form id="add-form"><h2 class="modal-title" id="dialog-title">Thêm công việc</h2><p class="modal-copy">Ghi lại việc mới để giữ mọi thứ trong tầm nhìn.</p>
    <div class="modal-fields"><label class="qv-field"><span class="qv-field__label">Tên công việc</span><input class="qv-input" name="title" maxlength="100" required placeholder="Ví dụ: Chuẩn bị bản trình bày" /></label>
    <label class="qv-field"><span class="qv-field__label">Ghi chú</span><input class="qv-input" name="note" maxlength="200" placeholder="Một dòng mô tả ngắn" /></label>
    <label class="qv-field"><span class="qv-field__label">Nhóm</span><select class="qv-input" name="group"><option value="today">Ưu tiên hôm nay</option><option value="week">Trong tuần này</option></select></label></div>
    <div class="qv-modal__actions"><button class="qv-button qv-button--secondary" type="button" data-dialog-cancel>Hủy</button><button class="qv-button qv-button--primary" type="submit">Thêm công việc</button></div></form>`);
  dialog.onsubmit = (event) => {
    event.preventDefault();
    const form = event.target;
    const title = form.elements.title.value.trim();
    if (!title) return form.elements.title.focus();
    tasks.unshift({ id: Date.now(), title, note: form.elements.note.value.trim(), group: form.elements.group.value, done: false });
    save(); dialog.close(); render(); notify('Đã thêm công việc mới.');
  };
  dialog.querySelector('[name="title"]').focus();
}

function openDetail(id) {
  const task = tasks.find((item) => item.id === id);
  if (!task) return;
  openDialog(`<h2 class="modal-title" id="dialog-title">Chi tiết công việc</h2><p class="modal-copy">Nhìn lại nội dung và cập nhật trạng thái.</p>
    <div class="qv-field"><span class="qv-field__label">Tên công việc</span><strong id="detail-title"></strong></div>
    <div class="qv-field" style="margin-top:18px"><span class="qv-field__label">Ghi chú</span><span class="qv-muted" id="detail-note"></span></div>
    <div class="qv-field" style="margin-top:18px"><span class="qv-field__label">Nhóm và trạng thái</span><span class="qv-muted" id="detail-state"></span></div>
    <div class="qv-modal__actions"><button class="qv-button qv-button--secondary" type="button" data-dialog-cancel>Đóng</button><button class="qv-button qv-button--primary" type="button" id="toggle-done">${task.done ? 'Mở lại công việc' : 'Đánh dấu hoàn thành'}</button></div>`);
  dialog.querySelector('#detail-title').textContent = task.title;
  dialog.querySelector('#detail-note').textContent = task.note || 'Chưa có ghi chú';
  dialog.querySelector('#detail-state').textContent = `${task.group === 'today' ? 'Ưu tiên hôm nay' : 'Trong tuần này'} · ${task.done ? 'Đã xong' : 'Đang mở'}`;
  dialog.querySelector('#toggle-done').onclick = () => {
    task.done = !task.done;
    save(); dialog.close(); render(); notify(task.done ? 'Đã hoàn thành công việc.' : 'Đã mở lại công việc.');
  };
}

function openDelete() {
  const picked = tasks.filter((task) => selected.has(task.id));
  if (!picked.length) return;
  openDialog(`<h2 class="modal-title" id="dialog-title">Xóa ${picked.length} công việc?</h2><p class="modal-copy">Các công việc dưới đây sẽ bị xóa khỏi danh sách. Hành động này không thể hoàn tác.</p><ul class="modal-list" id="delete-list"></ul>
    <div class="qv-modal__actions"><button class="qv-button qv-button--secondary" type="button" data-dialog-cancel>Giữ lại</button><button class="qv-button qv-button--danger" type="button" id="confirm-delete">Xóa công việc</button></div>`);
  const list = dialog.querySelector('#delete-list');
  picked.forEach((task) => { const item = document.createElement('li'); item.textContent = task.title; list.append(item); });
  dialog.querySelector('#confirm-delete').onclick = () => {
    tasks = tasks.filter((task) => !selected.has(task.id));
    selected.clear(); save(); dialog.close(); render(); notify(`Đã xóa ${picked.length} công việc.`);
  };
}

document.addEventListener('click', (event) => {
  const nav = event.target.closest('[data-page]');
  if (nav) return setPage(nav.dataset.page);
  if (event.target.closest('.theme-toggle')) {
    const next = document.documentElement.dataset.theme === 'dark' ? 'light' : 'dark';
    document.documentElement.dataset.theme = next;
    localStorage.setItem('nhip-theme', next);
    updateTheme();
    return;
  }
  const control = event.target.closest('[data-action]');
  if (!control) return;
  const action = control.dataset.action;
  if (action === 'add') openAdd();
  if (action === 'view-tasks') setPage('tasks');
  if (action === 'detail') openDetail(Number(control.dataset.id));
  if (action === 'expand') { expanded[control.dataset.group] = !expanded[control.dataset.group]; render(); content.querySelector(`[data-group="${control.dataset.group}"]`)?.focus(); }
  if (action === 'filter') { filter = control.dataset.filter; selected.clear(); render(); content.querySelector(`[data-filter="${filter}"]`)?.focus(); }
  if (action === 'clear') { selected.clear(); render(); }
  if (action === 'complete') { tasks.forEach((task) => { if (selected.has(task.id)) task.done = true; }); const count = selected.size; selected.clear(); save(); render(); notify(`Đã hoàn thành ${count} công việc.`); }
  if (action === 'delete') openDelete();
});

content.addEventListener('change', (event) => {
  const checkbox = event.target.closest('[data-select]');
  if (!checkbox) return;
  const id = Number(checkbox.dataset.select);
  if (checkbox.checked) selected.add(id); else selected.delete(id);
  render();
  content.querySelector(`[data-select="${id}"]`)?.focus();
});

render();
