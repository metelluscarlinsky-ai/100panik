var API = '/api';
var token = localStorage.getItem('panik_admin_token');
var currentSizes = [];
var currentColors = [];

function showToast(msg) {
  var t = document.getElementById('toast');
  if (!t) return;
  t.textContent = msg;
  t.classList.add('show');
  setTimeout(function() { t.classList.remove('show'); }, 3000);
}

function logout() {
  localStorage.removeItem('panik_admin_token');
  window.location.reload();
}

function openModal(id) { document.getElementById(id).classList.add('open'); }
function closeModal(id) { document.getElementById(id).classList.remove('open'); }

// ============ KONEKSYON ============
document.getElementById('login-form').addEventListener('submit', function(e) {
  e.preventDefault();
  var email = document.getElementById('login-email').value.trim();
  var pass = document.getElementById('login-pass').value;

  if (!email || !pass) {
    alert('Please fill in both fields.');
    return;
  }

  showToast('Logging in...');

  fetch(API + '/auth/login', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ username: email, password: pass })
  })
  .then(function(res) {
    return res.json().then(function(data) {
      if (!res.ok) throw new Error(data.error || 'Login failed');
      return data;
    });
  })
  .then(function(data) {
    if (!data.token) throw new Error('No token received from server');
    token = data.token;
    localStorage.setItem('panik_admin_token', token);
    console.log('Login success. Token saved.');
    initApp();
  })
  .catch(function(err) {
    console.error('Login error:', err);
    alert('Login error: ' + err.message);
  });
});

// ============ NAVIGASYON ============
function setupNav(selector) {
  document.querySelectorAll(selector).forEach(function(item) {
    item.onclick = function() {
      document.querySelectorAll('.nav-chip').forEach(function(i) { i.classList.remove('active'); });
      document.querySelectorAll('[data-page="'+item.dataset.page+'"]').forEach(function(i) { i.classList.add('active'); });
      document.querySelectorAll('.page-content').forEach(function(p) { p.classList.add('hidden'); });
      document.getElementById('page-' + item.dataset.page).classList.remove('hidden');

      if (item.dataset.page === 'products') loadProds();
      if (item.dataset.page === 'ads') loadAds();
      if (item.dataset.page === 'dashboard') loadStats();
      if (item.dataset.page === 'archives') loadArchives();
      if (item.dataset.page === 'affiliates') loadAffiliates();
      if (item.dataset.page === 'settings') loadSettings();
    };
  });
}

// ============ API HELPER ============
function apiCall(path, method, body) {
  return fetch(API + path, {
    method: method || 'GET',
    headers: { 'Content-Type': 'application/json', 'Authorization': 'Bearer ' + token },
    body: body ? JSON.stringify(body) : null
  })
  .then(function(res) {
    if (res.status === 401) {
      alert('Your session expired. Please login again.');
      logout();
      throw new Error('Session expired');
    }
    return res.json().then(function(data) {
      if (!res.ok) throw new Error(data.error || 'Request failed');
      return data;
    });
  });
}

// ============ INIT APP ============
function initApp() {
  document.getElementById('login-screen').style.display = 'none';
  document.getElementById('app-wrapper').classList.remove('hidden');
  if(window.innerWidth >= 768) {
    var sb = document.getElementById('desktop-sidebar');
    if (sb) sb.classList.remove('hidden');
  }
  setupNav('#mobile-nav .nav-chip');
  setupNav('#desktop-sidebar .nav-chip');
  setupSizesAndColors();
  setupSettingsForms();
  loadStats();
  loadProds();
}

function setupSizesAndColors() {
  document.querySelectorAll('#sizes-container .chip').forEach(function(chip) {
    chip.onclick = function() {
      var val = chip.dataset.val;
      if (currentSizes.indexOf(val) > -1) { currentSizes = currentSizes.filter(function(v) { return v !== val; }); chip.classList.remove('active'); }
      else { currentSizes.push(val); chip.classList.add('active'); }
    };
  });

  document.querySelectorAll('#colors-container .chip').forEach(function(chip) {
    chip.onclick = function() {
      var val = chip.dataset.val;
      if (currentColors.indexOf(val) > -1) { currentColors = currentColors.filter(function(v) { return v !== val; }); chip.classList.remove('active'); }
      else { currentColors.push(val); chip.classList.add('active'); }
    };
  });
}

function setupSettingsForms() {
  var sf = document.getElementById('settings-form');
  if (sf) {
    sf.addEventListener('submit', function(e) {
      e.preventDefault();
      var body = {
        instagram: document.getElementById('set-ig').value,
        tiktok: document.getElementById('set-tiktok').value,
        youtube: document.getElementById('set-yt').value,
        contact_email: document.getElementById('set-email').value,
    brand_avatar: document.getElementById('set-avatar').value
      };
      apiCall('/admin/settings', 'PUT', body).then(function() { showToast('Settings saved!'); })
        .catch(function(err) { alert(err.message); });
    });
  }

  var pf = document.getElementById('pass-form');
  if (pf) {
    pf.addEventListener('submit', function(e) {
      e.preventDefault();
      var body = {
        current: document.getElementById('pass-current').value,
        next: document.getElementById('pass-new').value
      };
      apiCall('/admin/change-password', 'POST', body).then(function() {
        showToast('Password updated!');
        pf.reset();
      }).catch(function(err) { alert(err.message); });
    });
  }
}

// ============ UPLOAD ============
function uploadImg(input, targetId) {
  if (!input.files || !input.files[0]) return;
  var fd = new FormData();
  fd.append('images', input.files[0]);
  showToast('Uploading...');
  fetch(API + '/admin/upload', {
    method: 'POST',
    headers: { 'Authorization': 'Bearer ' + token },
    body: fd
  })
  .then(function(res) { return res.json().then(function(data) { if (!res.ok) throw new Error(data.error); return data; }); })
  .then(function(data) {
    document.getElementById(targetId).value = data.files[0];
    showToast('Upload complete!');
  })
  .catch(function(err) { alert('Upload Error: ' + err.message); });
}

// ============ DASHBOARD ============
function loadStats() {
  apiCall('/admin/stats').then(function(s) {
    document.getElementById('stats-container').innerHTML =
      '<div class="stat-card"><div class="stat-title">Revenue</div><div class="stat-value">' + s.revenue + ' HTG</div></div>' +
      '<div class="stat-card"><div class="stat-title">Orders</div><div class="stat-value">' + s.totalOrders + '</div></div>' +
      '<div class="stat-card"><div class="stat-title">Products</div><div class="stat-value">' + s.totalProducts + '</div></div>' +
      '<div class="stat-card"><div class="stat-title">Customers</div><div class="stat-value">' + s.totalCustomers + '</div></div>';
  }).catch(function(err) { console.error('Stats error:', err); });
}

// ============ PWODWI ============
function loadProds() {
  apiCall('/admin/products').then(function(prods) {
    window.prodsList = prods;
    var list = document.getElementById('products-list');
    if (!list) return;
    if (!prods.length) { list.innerHTML = '<p style="color:#888; text-align:center;">No products found.</p>'; return; }

    var html = '';
    prods.forEach(function(p) {
      var img = (p.images && p.images.length > 0) ? p.images[0] : '/images/placeholder.jpg';
      html += '<div class="product-card">' +
        '<img src="' + img + '">' +
        '<div class="product-info"><h3>' + p.name + '</h3><p>Price: ' + p.price + ' HTG | Stock: ' + (p.stock || 0) + '</p></div>' +
        '<div class="product-actions">' +
          '<button class="btn btn-outline" onclick="editProd(' + p.id + ')">Edit</button>' +
          '<button class="btn btn-danger" onclick="deleteProd(' + p.id + ')">Delete</button>' +
        '</div></div>';
    });
    list.innerHTML = html;
  }).catch(function(err) { console.error('Products error:', err); });
}

document.getElementById('form-prod').addEventListener('submit', function(e) {
  e.preventDefault();
  var id = document.getElementById('p-id').value;
  var body = {
    name: document.getElementById('p-name').value,
    price: Number(document.getElementById('p-price').value),
    stock: Number(document.getElementById('p-stock').value),
    category: document.getElementById('p-cat').value || 'general',
    description: document.getElementById('p-desc').value,
    images: document.getElementById('p-img-url').value ? [document.getElementById('p-img-url').value] : [],
    sizes: currentSizes, colors: currentColors,
    compare_price: 0, featured: 0, active: 1
  };
  var url = id ? '/admin/products/' + id : '/admin/products';
  var method = id ? 'PUT' : 'POST';
  apiCall(url, method, body).then(function() {
    closeModal('modal-prod');
    showToast('Product saved!');
    loadProds();
  }).catch(function(err) { alert(err.message); });
});

function editProd(id) {
  var p = window.prodsList.find(function(x) { return x.id === id; });
  document.getElementById('p-id').value = p.id;
  document.getElementById('p-name').value = p.name;
  document.getElementById('p-price').value = p.price;
  document.getElementById('p-stock').value = p.stock;
  document.getElementById('p-cat').value = p.category || '';
  document.getElementById('p-desc').value = p.description || '';
  document.getElementById('p-img-url').value = (p.images && p.images.length) ? p.images[0] : '';
  currentSizes = p.sizes || [];
  document.querySelectorAll('#sizes-container .chip').forEach(function(c) {
    if (currentSizes.indexOf(c.dataset.val) > -1) c.classList.add('active'); else c.classList.remove('active');
  });
  currentColors = p.colors || [];
  document.querySelectorAll('#colors-container .chip').forEach(function(c) {
    if (currentColors.indexOf(c.dataset.val) > -1) c.classList.add('active'); else c.classList.remove('active');
  });
  openModal('modal-prod');
}

function deleteProd(id) {
  if (confirm('Delete this product?')) {
    apiCall('/admin/products/' + id, 'DELETE').then(function() { showToast('Product deleted'); loadProds(); })
      .catch(function(err) { alert(err.message); });
  }
}

// ============ PIBLISITE ============
function loadAds() {
  apiCall('/admin/ads').then(function(ads) {
    var list = document.getElementById('ads-list');
    if (!list) return;
    if (!ads.length) { list.innerHTML = '<p style="color:#888; text-align:center;">No ads found.</p>'; return; }
    
    var html = '';
    ads.forEach(function(a) {
      var media = a.type === 'image' ? '<img src="' + a.media_url + '" style="width:100%; height:150px; object-fit:cover; border-radius:12px;">' : '<div style="width:100%; height:150px; background:#222; display:flex; align-items:center; justify-content:center; color:#888; border-radius:12px;">Video</div>';
      
      html += '<div class="product-card" style="flex-direction: column; align-items: stretch; padding: 15px;">' +
        '<div style="margin-bottom: 15px;">' + media + '</div>' +
        '<h3 style="font-size:16px; margin-bottom:15px; color:#fff;">' + (a.title || 'Ad') + '</h3>' +
        
        '<div style="display:flex; justify-content:space-around; background:#0a0a0a; padding:12px; border-radius:10px; border:1px solid #222; margin-bottom:15px;">' +
          '<div style="text-align:center;">' +
            '<div style="color:#00f0ff; font-weight:bold; font-size:18px;">' + (a.views || 0) + '</div>' +
            '<div style="color:#888; font-size:11px;">Views</div>' +
          '</div>' +
          '<div style="text-align:center;">' +
            '<div style="color:#ff7f00; font-weight:bold; font-size:18px;">' + (a.like_count || 0) + '</div>' +
            '<div style="color:#888; font-size:11px;">Likes</div>' +
          '</div>' +
          '<div style="text-align:center;">' +
            '<div style="color:#00ff88; font-weight:bold; font-size:18px;">' + (a.comment_count || 0) + '</div>' +
            '<div style="color:#888; font-size:11px;">Comments</div>' +
          '</div>' +
          '<div style="text-align:center;">' +
            '<div style="color:#ffd700; font-weight:bold; font-size:18px;">' + (a.archive_count || 0) + '</div>' +
            '<div style="color:#888; font-size:11px;">Archives</div>' +
          '</div>' +
        '</div>' +
        
        '<button class="btn btn-danger" onclick="deleteAd(' + a.id + ')" style="width:100%;">Delete</button>' +
      '</div>';
    });
    list.innerHTML = html;
  }).catch(function(err) { console.error(err); });
}

function deleteAd(id) {
  if (confirm('Delete this ad?')) {
    apiCall('/admin/ads/' + id, 'DELETE').then(function() { showToast('Ad deleted'); loadAds(); })
      .catch(function(err) { alert(err.message); });
  }
}

// ============ KONFIGIRASYON ============

function uploadAvatar(input) {
  if (!input.files || !input.files[0]) return;
  var fd = new FormData();
  fd.append('images', input.files[0]);
  showToast('Uploading avatar...');
  fetch(API + '/admin/upload', {
    method: 'POST',
    headers: { 'Authorization': 'Bearer ' + token },
    body: fd
  })
  .then(function(res) { return res.json(); })
  .then(function(data) {
    if (data.files && data.files[0]) {
      document.getElementById('set-avatar').value = data.files[0];
      showToast('Avatar uploaded! Click Save Settings.');
    }
  }).catch(function(err) { alert('Upload Error: ' + err.message); });
}

function loadSettings() {
  apiCall('/admin/settings').then(function(s) {
    document.getElementById('set-ig').value = s.instagram || '';
    document.getElementById('set-tiktok').value = s.tiktok || '';
    document.getElementById('set-yt').value = s.youtube || '';
    document.getElementById('set-email').value = s.contact_email || '';
    document.getElementById('set-avatar').value = s.brand_avatar || '';
  }).catch(function(err) { console.error('Settings error:', err); });
}

// ============ BOOT ============

// ============ AFILYE ============
function loadAffiliates() {
  apiCall('/admin/affiliates').then(function(affs) {
    var list = document.getElementById('aff-list');
    if (!list) return;
    if (!affs.length) { list.innerHTML = '<p style="color:#888; text-align:center;">No affiliates found.</p>'; return; }
    
    var html = '';
    affs.forEach(function(a) {
      var color = a.status === 'active' ? '#00ff88' : '#ff0040';
      html += '<div class="product-card">' +
        '<div class="product-info">' +
          '<h3>' + a.name + ' <span style="font-size:12px; color:' + color + ';">(' + a.status + ')</span></h3>' +
          '<p style="margin-bottom:5px;">Email: ' + a.email + '</p>' +
          '<p style="margin-bottom:5px; font-weight:bold; color:var(--cyan);">Code: ' + a.code + '</p>' +
          '<p style="margin-bottom:5px;">Sales: ' + a.total_sales + ' | Earned: ' + a.total_earnings + ' HTG</p>' +
        '</div>' +
        '<div class="product-actions">' +
          '<button class="btn btn-outline" onclick="toggleAffiliate(' + a.id + ', \'' + (a.status === 'active' ? 'inactive' : 'active') + '\')">' + (a.status === 'active' ? 'Disable' : 'Enable') + '</button>' +
          '<button class="btn btn-danger" onclick="deleteAffiliate(' + a.id + ')">Delete</button>' +
        '</div>' +
      '</div>';
    });
    list.innerHTML = html;
  }).catch(function(err) { console.error(err); });
}

document.getElementById('form-aff').addEventListener('submit', function(e) {
  e.preventDefault();
  var body = {
    name: document.getElementById('aff-name').value,
    email: document.getElementById('aff-email').value
  };
  apiCall('/admin/affiliates', 'POST', body).then(function(data) {
    closeModal('modal-aff');
    showToast('Affiliate created! Code: ' + data.code);
    loadAffiliates();
  }).catch(function(err) { alert(err.message); });
});

function toggleAffiliate(id, status) {
  apiCall('/admin/affiliates/' + id, 'PUT', { status: status }).then(function() { loadAffiliates(); });
}

function deleteAffiliate(id) {
  if (confirm('Delete this affiliate?')) {
    apiCall('/admin/affiliates/' + id, 'DELETE').then(function() { loadAffiliates(); });
  }
}


// ============ ACHIV ============
function loadArchives() {
  apiCall('/admin/archives').then(function(archives) {
    var list = document.getElementById('archives-list');
    if (!list) return;
    if (!archives.length) { list.innerHTML = '<p style="color:#888; text-align:center;">No archives yet.</p>'; return; }
    
    var html = '';
    archives.forEach(function(a) {
      html += '<div class="product-card" style="flex-direction: column; align-items: stretch;">' +
        '<div style="display:flex; gap:15px; align-items:center;">' +
          '<img src="' + a.media_url + '" style="width:60px; height:60px; border-radius:8px; object-fit:cover;">' +
          '<div style="flex:1;">' +
            '<h3 style="font-size:16px; margin:0 0 5px 0; color:#fff;">' + (a.ad_title || 'Ad') + '</h3>' +
            '<p style="font-size:13px; color:#888; margin:0;">Archived by: <b style="color:#00f0ff;">' + a.customer_name + '</b></p>' +
            '<p style="font-size:11px; color:#666; margin:2px 0 0 0;">' + new Date(a.created_at).toLocaleString() + '</p>' +
          '</div>' +
        '</div>' +
      '</div>';
    });
    list.innerHTML = html;
  }).catch(function(err) { console.error(err); });
}

if (token) {
  // Verifye token an toujou valid
  apiCall('/admin/stats').then(function() {
    initApp();
  }).catch(function() {
    // Token pa valid, montre ekran koneksyon an
    localStorage.removeItem('panik_admin_token');
    token = null;
    document.getElementById('login-screen').style.display = 'flex';
  });
} else {
  document.getElementById('login-screen').style.display = 'flex';
}
