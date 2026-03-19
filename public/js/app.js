// ─── STATE ───
let token = localStorage.getItem('lms_token');
let currentUser = JSON.parse(localStorage.getItem('lms_user') || 'null');
let editMemberId = null;
let editBookId = null;

// ─── INIT ───
document.addEventListener('DOMContentLoaded', () => {
  if (token && currentUser) showApp();
});

// ─── API HELPER ───
async function api(method, path, body) {
  const opts = {
    method,
    headers: { 'Content-Type': 'application/json', ...(token ? { Authorization: `Bearer ${token}` } : {}) }
  };
  if (body) opts.body = JSON.stringify(body);
  const res = await fetch(`/api${path}`, opts);
  const data = await res.json();
  if (!res.ok) throw new Error(data.error || 'Request failed');
  return data;
}

// ─── TOAST ───
function toast(msg, type = 'info') {
  const t = document.getElementById('toast');
  t.textContent = msg;
  t.className = `toast show ${type}`;
  setTimeout(() => t.className = 'toast', 3000);
}

// ─── AUTH ───
function switchTab(tab) {
  document.querySelectorAll('.auth-tab').forEach((b, i) => b.classList.toggle('active', (i === 0) === (tab === 'login')));
  document.getElementById('login-form').style.display = tab === 'login' ? 'block' : 'none';
  document.getElementById('register-form').style.display = tab === 'register' ? 'block' : 'none';
}

async function handleLogin() {
  const email = document.getElementById('login-email').value.trim();
  const password = document.getElementById('login-password').value;
  const errEl = document.getElementById('login-error');
  errEl.textContent = '';
  try {
    const data = await api('POST', '/auth/login', { email, password });
    token = data.token;
    currentUser = data.user;
    localStorage.setItem('lms_token', token);
    localStorage.setItem('lms_user', JSON.stringify(currentUser));
    showApp();
  } catch (e) {
    errEl.textContent = e.message;
  }
}

async function handleRegister() {
  const name = document.getElementById('reg-name').value.trim();
  const member_id = document.getElementById('reg-member-id').value.trim();
  const email = document.getElementById('reg-email').value.trim();
  const password = document.getElementById('reg-password').value;
  const errEl = document.getElementById('register-error');
  const sucEl = document.getElementById('register-success');
  errEl.textContent = ''; sucEl.textContent = '';
  try {
    await api('POST', '/auth/register', { name, member_id, email, password });
    sucEl.textContent = 'Account created! You can now login.';
    setTimeout(() => switchTab('login'), 1500);
  } catch (e) {
    errEl.textContent = e.message;
  }
}

function handleLogout() {
  token = null; currentUser = null;
  localStorage.removeItem('lms_token');
  localStorage.removeItem('lms_user');
  document.getElementById('app').style.display = 'none';
  document.getElementById('auth-screen').style.display = 'flex';
}

function showApp() {
  document.getElementById('auth-screen').style.display = 'none';
  document.getElementById('app').style.display = 'flex';
  document.getElementById('sidebar-username').textContent = currentUser.name + (currentUser.role === 'admin' ? ' (Admin)' : '');

  if (currentUser.role !== 'admin') {
    document.getElementById('nav-members').style.display = 'none';
    document.getElementById('nav-issue').style.display = 'none';
    document.getElementById('nav-myaccount').style.display = 'flex';
  } else {
    document.getElementById('nav-myaccount').style.display = 'none';
  }

  showPage('dashboard');
}

// ─── PAGE NAVIGATION ───
function showPage(page) {
  document.querySelectorAll('.page').forEach(p => p.classList.remove('active'));
  document.querySelectorAll('.nav-item').forEach(n => n.classList.remove('active'));
  document.getElementById('page-' + page).classList.add('active');
  const nav = document.querySelector('[data-page="' + page + '"]');
  if (nav) nav.classList.add('active');

  if (page === 'dashboard') renderDashboard();
  else if (page === 'issue') renderIssuePage();
  else if (page === 'books') renderBooksPage();
  else if (page === 'members') renderMembersPage();
  else if (page === 'myaccount') renderMyAccount();
}

// ─── DASHBOARD ───
async function renderDashboard() {
  const el = document.getElementById('page-dashboard');
  el.innerHTML = '<div class="page-header"><h1 class="page-title">Dashboard</h1><p class="page-sub">Library overview and recent activity</p></div><div style="text-align:center;padding:40px;color:var(--text-muted)">Loading...</div>';
  try {
    const stats = await api('GET', '/issues/stats');
    el.innerHTML =
      '<div class="page-header">' +
        '<h1 class="page-title">Dashboard</h1>' +
        '<p class="page-sub">Library overview and recent activity</p>' +
      '</div>' +
      '<div class="stats-grid">' +
        '<div class="stat-card"><div class="stat-icon blue">📚</div><div><div class="stat-value">' + stats.totalBooks + '</div><div class="stat-label">Total Books</div></div></div>' +
        '<div class="stat-card"><div class="stat-icon green">👥</div><div><div class="stat-value">' + stats.totalMembers + '</div><div class="stat-label">Total Members</div></div></div>' +
        '<div class="stat-card"><div class="stat-icon amber">📖</div><div><div class="stat-value">' + stats.booksOnLoan + '</div><div class="stat-label">Books on Loan</div></div></div>' +
        '<div class="stat-card"><div class="stat-icon red">⚠️</div><div><div class="stat-value">' + stats.overdueBooks + '</div><div class="stat-label">Overdue Books</div></div></div>' +
      '</div>' +
      '<div>' +
        '<div class="card">' +
          '<h3 style="font-size:16px;font-weight:600;margin-bottom:16px">Borrowing History</h3>' +
          (stats.history.length === 0
            ? '<div class="empty-state"><div class="empty-icon">📭</div><p>No borrowing history yet</p></div>'
            : '<div class="table-wrap"><table>' +
              '<thead><tr><th>Book</th><th>Member</th><th>Issued</th><th>Status</th><th>Fine</th></tr></thead>' +
              '<tbody>' + stats.history.map(h =>
                '<tr>' +
                  '<td><strong>' + h.title + '</strong></td>' +
                  '<td>' + h.member_name + '</td>' +
                  '<td>' + h.issue_date + '</td>' +
                  '<td><span class="badge ' + (h.status === 'issued' ? 'badge-info' : 'badge-success') + '">' + h.status + '</span></td>' +
                  '<td>' + (h.fine_amount > 0 ? '<span style="color:var(--danger)">₹' + h.fine_amount + '</span>' : '—') + '</td>' +
                '</tr>'
              ).join('') +
              '</tbody></table></div>'
          ) +
        '</div>' +
      '</div>';
  } catch (e) {
    toast(e.message, 'error');
  }
}

// ─── ISSUE & RETURN ───
async function renderIssuePage() {
  const el = document.getElementById('page-issue');
  const isAdmin = currentUser.role === 'admin';
  try {
    const [books, members, active] = await Promise.all([
      api('GET', '/books'),
      isAdmin ? api('GET', '/members') : Promise.resolve([]),
      api('GET', '/issues/active')
    ]);
    const availBooks = books.filter(b => b.available > 0);
    const today = new Date(new Date().getTime() + 5.5 * 60 * 60 * 1000).toISOString().split('T')[0];

    el.innerHTML =
      '<div class="page-header"><h1 class="page-title">Issue &amp; Return</h1><p class="page-sub">Manage book lending and returns</p></div>' +
      '<div class="two-col">' +
        (isAdmin
          ? '<div class="card">' +
              '<h3 style="font-size:16px;font-weight:600;margin-bottom:20px">Issue a Book</h3>' +
              '<div class="form-group"><label>Select Book (Title — Author)</label>' +
              '<select id="issue-book"><option value="">— Choose an available book —</option>' +
              availBooks.map(b => '<option value="' + b.id + '">' + b.title + ' — ' + b.author + ' (' + b.available + ' left)</option>').join('') +
              '</select></div>' +
              '<div class="form-group"><label>Select Member (Name — ID)</label>' +
              '<select id="issue-member"><option value="">— Choose a member —</option>' +
              members.map(m => '<option value="' + m.id + '">' + m.name + ' — ' + m.member_id + '</option>').join('') +
              '</select></div>' +
              '<div id="issue-error" class="error-msg"></div>' +
              '<button class="btn-primary" onclick="handleIssueBook()">Issue Book</button>' +
            '</div>'
          : '<div class="card"><h3 style="font-size:16px;font-weight:600;margin-bottom:12px">📋 Book Issuance</h3><p style="color:var(--text-muted);font-size:13px">Book issuance is managed by the librarian. Contact the admin to borrow or return books.</p></div>'
        ) +
        '<div class="card">' +
          '<h3 style="font-size:16px;font-weight:600;margin-bottom:16px">Currently Borrowed <span class="badge badge-info" style="margin-left:8px">' + active.length + '</span></h3>' +
          (active.length === 0
            ? '<div class="empty-state"><div class="empty-icon">📭</div><h3>No books currently borrowed</h3></div>'
            : active.map(a => {
                const isOverdue = a.due_date < today;
                return '<div class="issue-card ' + (isOverdue ? 'overdue' : '') + '">' +
                  '<div class="issue-info">' +
                    '<h4>' + a.title + '</h4>' +
                    '<p>Member: ' + a.member_name + ' (' + a.member_code + ')</p>' +
                    '<p>Issued: ' + a.issue_date + ' &nbsp;|&nbsp; Due: <strong style="color:' + (isOverdue ? 'var(--danger)' : 'var(--text)') + '">' + a.due_date + '</strong></p>' +
                  '</div>' +
                  '<div class="issue-meta">' +
                    (isOverdue ? '<div class="fine-badge">₹' + a.current_fine + ' fine</div>' : '') +
                    (isAdmin ? '<button class="btn-return" style="margin-top:8px" onclick="handleReturn(' + a.id + ', \'' + a.title + '\', ' + a.current_fine + ')">Return</button>' : '') +
                  '</div>' +
                '</div>';
              }).join('')
          ) +
        '</div>' +
      '</div>';
  } catch (e) {
    toast(e.message, 'error');
  }
}

async function handleIssueBook() {
  const book_id = document.getElementById('issue-book').value;
  const member_id = document.getElementById('issue-member').value;
  const errEl = document.getElementById('issue-error');
  errEl.textContent = '';
  if (!book_id || !member_id) { errEl.textContent = 'Please select both a book and a member.'; return; }
  try {
    const res = await api('POST', '/issues/issue', { book_id: +book_id, member_id: +member_id });
    toast(res.message, 'success');
    renderIssuePage();
  } catch (e) {
    errEl.textContent = e.message;
  }
}

async function handleReturn(issueId, title, fine) {
  const msg = fine > 0 ? 'Return "' + title + '"?\n\nFine due: ₹' + fine : 'Return "' + title + '"?';
  if (!confirm(msg)) return;
  try {
    const res = await api('POST', '/issues/return/' + issueId);
    toast(res.fine_amount > 0 ? 'Book returned. Fine collected: ₹' + res.fine_amount : 'Book returned successfully.', 'success');
    renderIssuePage();
  } catch (e) {
    toast(e.message, 'error');
  }
}

// ─── BOOKS PAGE ───
async function renderBooksPage() {
  const el = document.getElementById('page-books');
  const isAdmin = currentUser.role === 'admin';
  el.innerHTML =
    '<div class="page-header"><h1 class="page-title">Book Management</h1><p class="page-sub">Browse the library collection' + (isAdmin ? ' and manage inventory' : '') + '</p></div>' +
    '<div class="two-col">' +
      (isAdmin
        ? '<div>' +
            '<div class="card" id="book-form-card">' +
              '<h3 style="font-size:16px;font-weight:600;margin-bottom:20px" id="book-form-title">Add a New Book</h3>' +
              '<div class="form-group"><label>Title</label><input id="book-title" placeholder="Book title"/></div>' +
              '<div class="form-group"><label>Author</label><input id="book-author" placeholder="Author name"/></div>' +
              '<div class="form-group"><label>ISBN</label><input id="book-isbn" placeholder="ISBN (optional)"/></div>' +
              '<div class="form-group"><label>Category / Genre</label><input id="book-category" placeholder="e.g. Self Help, Fiction"/></div>' +
              '<div class="form-group"><label>Quantity</label><input id="book-qty" type="number" value="1" min="1"/></div>' +
              '<div id="book-error" class="error-msg"></div>' +
              '<div style="display:flex;gap:10px">' +
                '<button class="btn-primary" id="book-submit-btn" onclick="handleSaveBook()">Add Book</button>' +
                '<button class="btn-secondary" id="book-cancel-btn" style="display:none" onclick="cancelEditBook()">Cancel</button>' +
              '</div>' +
            '</div>' +
            '<div class="ai-box" style="margin-top:16px">' +
              '<h3>✨ AI Book Suggestions</h3>' +
              '<p style="font-size:13px;color:var(--text-muted)">Get personalized book recommendations based on borrowing history.</p>' +
              '<button class="btn-ai" style="margin-top:12px" onclick="getAISuggestions(this)">✨ Suggest Books</button>' +
              '<div class="ai-result" id="ai-result"></div>' +
            '</div>' +
          '</div>'
        : '<div>' +
            '<div class="ai-box">' +
              '<h3>✨ AI Book Suggestions</h3>' +
              '<p style="font-size:13px;color:var(--text-muted)">Get personalized book recommendations based on your borrowing history.</p>' +
              '<button class="btn-ai" style="margin-top:12px" onclick="getAISuggestions(this)">✨ Suggest Books</button>' +
              '<div class="ai-result" id="ai-result"></div>' +
            '</div>' +
          '</div>'
      ) +
      '<div>' +
        '<div class="search-bar"><input id="book-search" placeholder="Search by title, author, category..." oninput="searchBooks()"/></div>' +
        '<div id="books-list"><div style="text-align:center;padding:40px;color:var(--text-muted)">Loading books...</div></div>' +
      '</div>' +
    '</div>';
  loadBooks();
}

async function loadBooks(search) {
  search = search || '';
  try {
    const books = await api('GET', '/books?search=' + encodeURIComponent(search));
    const isAdmin = currentUser.role === 'admin';
    const el = document.getElementById('books-list');
    if (!el) return;
    if (books.length === 0) {
      el.innerHTML = '<div class="empty-state"><div class="empty-icon">📚</div><h3>No books found</h3><p>Try a different search term</p></div>';
      return;
    }
    el.innerHTML = '<div class="books-grid">' + books.map(b =>
      '<div class="book-card">' +
        '<div class="book-title">' + b.title + '</div>' +
        '<div class="book-author">by ' + b.author + '</div>' +
        '<div class="book-category">' + (b.category || 'General') + '</div>' +
        '<div class="book-status ' + (b.available > 0 ? 'available' : 'unavailable') + '">' +
          (b.available > 0 ? '✓ Available (' + b.available + ' of ' + b.quantity + ')' : '✗ All copies on loan') +
        '</div>' +
        (isAdmin
          ? '<div class="book-actions">' +
              '<button class="btn-edit" onclick="editBook(' + b.id + ',\'' + escape(b.title) + '\',\'' + escape(b.author) + '\',\'' + escape(b.isbn || '') + '\',\'' + escape(b.category || '') + '\',' + b.quantity + ')">Edit</button>' +
              '<button class="btn-danger" onclick="deleteBook(' + b.id + ',\'' + escape(b.title) + '\')">Remove</button>' +
            '</div>'
          : '') +
      '</div>'
    ).join('') + '</div>';
  } catch (e) {
    toast(e.message, 'error');
  }
}

function searchBooks() {
  loadBooks(document.getElementById('book-search').value);
}

async function handleSaveBook() {
  const title = document.getElementById('book-title').value.trim();
  const author = document.getElementById('book-author').value.trim();
  const isbn = document.getElementById('book-isbn').value.trim();
  const category = document.getElementById('book-category').value.trim();
  const quantity = document.getElementById('book-qty').value;
  const errEl = document.getElementById('book-error');
  errEl.textContent = '';
  try {
    if (editBookId) {
      await api('PUT', '/books/' + editBookId, { title, author, isbn, category, quantity: +quantity });
      toast('Book updated successfully!', 'success');
      cancelEditBook();
    } else {
      await api('POST', '/books', { title, author, isbn, category, quantity: +quantity });
      toast('Book added! Email sent to all members.', 'success');
      ['book-title','book-author','book-isbn','book-category'].forEach(id => document.getElementById(id).value = '');
      document.getElementById('book-qty').value = '1';
    }
    loadBooks();
  } catch (e) {
    errEl.textContent = e.message;
  }
}

function editBook(id, title, author, isbn, category, qty) {
  editBookId = id;
  document.getElementById('book-title').value = unescape(title);
  document.getElementById('book-author').value = unescape(author);
  document.getElementById('book-isbn').value = unescape(isbn);
  document.getElementById('book-category').value = unescape(category);
  document.getElementById('book-qty').value = qty;
  document.getElementById('book-form-title').textContent = 'Edit Book';
  document.getElementById('book-submit-btn').textContent = 'Update Book';
  document.getElementById('book-cancel-btn').style.display = 'inline-flex';
  document.getElementById('book-form-card').scrollIntoView({ behavior: 'smooth' });
}

function cancelEditBook() {
  editBookId = null;
  ['book-title','book-author','book-isbn','book-category'].forEach(id => document.getElementById(id).value = '');
  document.getElementById('book-qty').value = '1';
  document.getElementById('book-form-title').textContent = 'Add a New Book';
  document.getElementById('book-submit-btn').textContent = 'Add Book';
  document.getElementById('book-cancel-btn').style.display = 'none';
}

async function deleteBook(id, title) {
  if (!confirm('Remove "' + unescape(title) + '" from the library?')) return;
  try {
    await api('DELETE', '/books/' + id);
    toast('Book removed.', 'success');
    loadBooks();
  } catch (e) {
    toast(e.message, 'error');
  }
}

async function getAISuggestions(btn) {
  const resultEl = document.getElementById('ai-result');
  btn.disabled = true;
  btn.textContent = '⏳ Thinking...';
  resultEl.textContent = '';
  try {
    const data = await api('POST', '/ai/suggest');
    resultEl.textContent = data.suggestions;
  } catch (e) {
    resultEl.textContent = '⚠️ ' + e.message;
  } finally {
    btn.disabled = false;
    btn.innerHTML = '✨ Suggest Books';
  }
}

// ─── MEMBERS PAGE ───
async function renderMembersPage() {
  if (currentUser.role !== 'admin') {
    document.getElementById('page-members').innerHTML = '<div class="empty-state"><div class="empty-icon">🔒</div><h3>Admin access required</h3></div>';
    return;
  }
  const el = document.getElementById('page-members');
  el.innerHTML =
    '<div class="page-header"><h1 class="page-title">Member Management</h1><p class="page-sub">Add and manage library members</p></div>' +
    '<div class="two-col">' +
      '<div class="card" id="member-form-card">' +
        '<h3 style="font-size:16px;font-weight:600;margin-bottom:20px" id="member-form-title">Add a New Member</h3>' +
        '<div class="form-group"><label>Full Name</label><input id="m-name" placeholder="Member\'s full name"/></div>' +
        '<div class="form-group"><label>Member ID</label><input id="m-id" placeholder="e.g. 20797"/></div>' +
        '<div class="form-group"><label>Email Address</label><input id="m-email" type="email" placeholder="member@email.com"/></div>' +
        '<div class="form-group" id="m-pass-group"><label>Password <span style="color:var(--text-light);font-size:11px">(default: member ID)</span></label><input id="m-pass" type="password" placeholder="Leave blank to use member ID"/></div>' +
        '<div id="member-error" class="error-msg"></div>' +
        '<div style="display:flex;gap:10px">' +
          '<button class="btn-primary" id="member-submit-btn" onclick="handleSaveMember()">Add Member</button>' +
          '<button class="btn-secondary" id="member-cancel-btn" style="display:none" onclick="cancelEditMember()">Cancel</button>' +
        '</div>' +
      '</div>' +
      '<div>' +
        '<div class="search-bar"><input id="member-search" placeholder="Search by name, ID, email..." oninput="loadMembers()"/></div>' +
        '<div id="members-list"><div style="text-align:center;padding:40px;color:var(--text-muted)">Loading...</div></div>' +
      '</div>' +
    '</div>';
  loadMembers();
}

async function loadMembers() {
  const search = document.getElementById('member-search') ? document.getElementById('member-search').value : '';
  try {
    const members = await api('GET', '/members?search=' + encodeURIComponent(search));
    const el = document.getElementById('members-list');
    if (!el) return;
    if (members.length === 0) {
      el.innerHTML = '<div class="empty-state"><div class="empty-icon">👥</div><h3>No members found</h3><p>Add members using the form</p></div>';
      return;
    }
    el.innerHTML = '<div class="members-grid">' + members.map(m =>
      '<div class="member-card">' +
        '<div class="member-name">' + m.name + '</div>' +
        '<div class="member-info">ID: ' + m.member_id + '<br/>' + m.email + '</div>' +
        '<div class="member-actions">' +
          '<button class="btn-edit" onclick="editMember(' + m.id + ',\'' + escape(m.name) + '\',\'' + escape(m.member_id) + '\',\'' + escape(m.email) + '\')">Edit</button>' +
          '<button class="btn-danger" onclick="deleteMember(' + m.id + ',\'' + escape(m.name) + '\')">Remove</button>' +
        '</div>' +
      '</div>'
    ).join('') + '</div>';
  } catch (e) {
    toast(e.message, 'error');
  }
}

async function handleSaveMember() {
  const name = document.getElementById('m-name').value.trim();
  const member_id = document.getElementById('m-id').value.trim();
  const email = document.getElementById('m-email').value.trim();
  const password = document.getElementById('m-pass') ? document.getElementById('m-pass').value : '';
  const errEl = document.getElementById('member-error');
  errEl.textContent = '';
  try {
    if (editMemberId) {
      await api('PUT', '/members/' + editMemberId, { name, member_id, email });
      toast('Member updated.', 'success');
      cancelEditMember();
    } else {
      const res = await api('POST', '/members', { name, member_id, email, password });
      toast(res.message, 'success');
      ['m-name','m-id','m-email'].forEach(id => document.getElementById(id).value = '');
      if (document.getElementById('m-pass')) document.getElementById('m-pass').value = '';
    }
    loadMembers();
  } catch (e) {
    errEl.textContent = e.message;
  }
}

function editMember(id, name, mid, email) {
  editMemberId = id;
  document.getElementById('m-name').value = unescape(name);
  document.getElementById('m-id').value = unescape(mid);
  document.getElementById('m-email').value = unescape(email);
  document.getElementById('member-form-title').textContent = 'Edit Member';
  document.getElementById('member-submit-btn').textContent = 'Update Member';
  document.getElementById('member-cancel-btn').style.display = 'inline-flex';
  const pg = document.getElementById('m-pass-group');
  if (pg) pg.style.display = 'none';
  document.getElementById('member-form-card').scrollIntoView({ behavior: 'smooth' });
}

function cancelEditMember() {
  editMemberId = null;
  ['m-name','m-id','m-email'].forEach(id => document.getElementById(id).value = '');
  document.getElementById('member-form-title').textContent = 'Add a New Member';
  document.getElementById('member-submit-btn').textContent = 'Add Member';
  document.getElementById('member-cancel-btn').style.display = 'none';
  const pg = document.getElementById('m-pass-group');
  if (pg) pg.style.display = 'block';
}

async function deleteMember(id, name) {
  if (!confirm('Remove member "' + unescape(name) + '"?')) return;
  try {
    await api('DELETE', '/members/' + id);
    toast('Member removed.', 'success');
    loadMembers();
  } catch (e) {
    toast(e.message, 'error');
  }
}

// ─── MY ACCOUNT PAGE ───
async function renderMyAccount() {
  const el = document.getElementById('page-myaccount');
  el.innerHTML = '<div class="page-header"><h1 class="page-title">My Account</h1><p class="page-sub">Your profile, borrowed books and history</p></div><div style="text-align:center;padding:40px;color:var(--text-muted)">Loading...</div>';

  try {
    const [active, allIssues] = await Promise.all([
      api('GET', '/issues/active'),
      api('GET', '/issues/myhistory')
    ]);

    const myActive = active.filter(i => i.member_code === currentUser.member_id);
    const today = new Date(new Date().getTime() + 5.5 * 60 * 60 * 1000).toISOString().split('T')[0];
    const totalFine = myActive.reduce((sum, i) => sum + (i.current_fine || 0), 0);

    el.innerHTML =
      '<div class="page-header"><h1 class="page-title">My Account</h1><p class="page-sub">Your profile, borrowed books and history</p></div>' +

      // Profile card
      '<div class="stats-grid" style="grid-template-columns:repeat(3,1fr);margin-bottom:24px">' +
        '<div class="stat-card"><div class="stat-icon blue">👤</div><div><div class="stat-value" style="font-size:18px">' + currentUser.name + '</div><div class="stat-label">Member ID: ' + currentUser.member_id + '</div></div></div>' +
        '<div class="stat-card"><div class="stat-icon amber">📖</div><div><div class="stat-value">' + myActive.length + '</div><div class="stat-label">Books Currently Borrowed</div></div></div>' +
        '<div class="stat-card"><div class="stat-icon red">💸</div><div><div class="stat-value">₹' + totalFine + '</div><div class="stat-label">Total Fine Due</div></div></div>' +
      '</div>' +

      // Currently borrowed
      '<div class="card" style="margin-bottom:20px">' +
        '<h3 style="font-size:16px;font-weight:600;margin-bottom:16px">📖 Currently Borrowed Books</h3>' +
        (myActive.length === 0
          ? '<div class="empty-state"><div class="empty-icon">📭</div><h3>No books currently borrowed</h3><p>Visit the library to borrow books</p></div>'
          : myActive.map(a => {
              const isOverdue = a.due_date < today;
              const daysLeft = Math.ceil((new Date(a.due_date) - new Date(today)) / (1000 * 60 * 60 * 24));
              return '<div class="issue-card ' + (isOverdue ? 'overdue' : '') + '">' +
                '<div class="issue-info">' +
                  '<h4>' + a.title + '</h4>' +
                  '<p style="color:var(--text-muted)">by ' + a.author + '</p>' +
                  '<p>Issued: ' + a.issue_date + ' &nbsp;|&nbsp; Due: <strong style="color:' + (isOverdue ? 'var(--danger)' : 'var(--success)') + '">' + a.due_date + '</strong></p>' +
                  (isOverdue
                    ? '<p style="color:var(--danger);font-size:12px;margin-top:4px">⚠️ Overdue by ' + Math.abs(daysLeft) + ' day(s)</p>'
                    : '<p style="color:var(--success);font-size:12px;margin-top:4px">✓ ' + daysLeft + ' day(s) remaining</p>'
                  ) +
                '</div>' +
                '<div class="issue-meta">' +
                  (isOverdue ? '<div class="fine-badge">₹' + a.current_fine + ' fine</div>' : '<span class="badge badge-success">On time</span>') +
                '</div>' +
              '</div>';
            }).join('')
        ) +
      '</div>' +

      // Borrowing history
      '<div class="card">' +
        '<h3 style="font-size:16px;font-weight:600;margin-bottom:16px">📋 My Borrowing History</h3>' +
        (allIssues.length === 0
          ? '<div class="empty-state"><div class="empty-icon">📭</div><p>No borrowing history yet</p></div>'
          : '<div class="table-wrap"><table>' +
              '<thead><tr><th>Book</th><th>Author</th><th>Issued</th><th>Returned</th><th>Fine</th><th>Status</th></tr></thead>' +
              '<tbody>' + allIssues.map(h =>
                '<tr>' +
                  '<td><strong>' + h.title + '</strong></td>' +
                  '<td>' + h.author + '</td>' +
                  '<td>' + h.issue_date + '</td>' +
                  '<td>' + (h.return_date || '—') + '</td>' +
                  '<td>' + (h.fine_amount > 0 ? '<span style="color:var(--danger)">₹' + h.fine_amount + '</span>' : '₹0') + '</td>' +
                  '<td><span class="badge ' + (h.status === 'issued' ? 'badge-info' : 'badge-success') + '">' + h.status + '</span></td>' +
                '</tr>'
              ).join('') +
              '</tbody></table></div>'
        ) +
      '</div>' +

      // Change password
      '<div class="card" style="margin-top:20px">' +
        '<h3 style="font-size:16px;font-weight:600;margin-bottom:16px">🔒 Change Password</h3>' +
        '<div style="max-width:400px">' +
          '<div class="form-group"><label>Current Password</label><input type="password" id="cp-current" placeholder="Enter current password"/></div>' +
          '<div class="form-group"><label>New Password</label><input type="password" id="cp-new" placeholder="Enter new password"/></div>' +
          '<div class="form-group"><label>Confirm New Password</label><input type="password" id="cp-confirm" placeholder="Confirm new password"/></div>' +
          '<div id="cp-error" class="error-msg"></div>' +
          '<div id="cp-success" class="success-msg"></div>' +
          '<button class="btn-primary" onclick="handleChangePassword()">Update Password</button>' +
        '</div>' +
      '</div>';

  } catch (e) {
    toast(e.message, 'error');
  }
}

async function handleChangePassword() {
  const current = document.getElementById('cp-current').value;
  const newPass = document.getElementById('cp-new').value;
  const confirm = document.getElementById('cp-confirm').value;
  const errEl = document.getElementById('cp-error');
  const sucEl = document.getElementById('cp-success');
  errEl.textContent = ''; sucEl.textContent = '';

  if (!current || !newPass || !confirm) { errEl.textContent = 'All fields are required.'; return; }
  if (newPass !== confirm) { errEl.textContent = 'New passwords do not match.'; return; }
  if (newPass.length < 4) { errEl.textContent = 'Password must be at least 4 characters.'; return; }

  try {
    await api('POST', '/auth/change-password', { currentPassword: current, newPassword: newPass });
    sucEl.textContent = 'Password changed successfully!';
    ['cp-current','cp-new','cp-confirm'].forEach(id => document.getElementById(id).value = '');
  } catch (e) {
    errEl.textContent = e.message;
  }
}
