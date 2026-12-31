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

function esc(v) {
  return String(v == null ? '' : v).replace(/[&<>"']/g, function(c) {
    return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
  });
}
function openModal(id) { document.getElementById(id).classList.add('open'); }
// Yon fòm vid chak fwa (sinon "Add" te ka ekri sou dènye pwodwi ou te modifye a)
function newProduct() {
  document.getElementById('form-prod').reset();
  document.getElementById('p-id').value = '';
  document.getElementById('p-img-url').value = '';
  window.editing = null;
  currentSizes = []; currentColors = [];
  document.querySelectorAll('#sizes-container .chip, #colors-container .chip').forEach(function(c) { c.classList.remove('active'); });
  openModal('modal-prod');
}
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
      if (item.dataset.page === 'orders') loadOrders();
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
var uploading = false;

// Foto telefòn yo twò gwo: nou redui yo anvan nou voye yo
function shrinkImage(file) {
  if (!/^image\/(jpeg|png|webp)$/.test(file.type)) return Promise.resolve(file);
  return new Promise(function(resolve) {
    var img = new Image();
    var src = URL.createObjectURL(file);
    img.onload = function() {
      var scale = Math.min(1, 1440 / Math.max(img.width, img.height));
      var canvas = document.createElement('canvas');
      canvas.width = Math.round(img.width * scale);
      canvas.height = Math.round(img.height * scale);
      var ctx = canvas.getContext('2d');
      ctx.fillStyle = '#fff';
      ctx.fillRect(0, 0, canvas.width, canvas.height);
      ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
      URL.revokeObjectURL(src);
      canvas.toBlob(function(blob) {
        resolve(blob ? new File([blob], 'photo.jpg', { type: 'image/jpeg' }) : file);
      }, 'image/jpeg', 0.85);
    };
    img.onerror = function() { URL.revokeObjectURL(src); resolve(file); };
    img.src = src;
  });
}

function uploadFile(file, onProgress) {
  return shrinkImage(file).then(function(ready) {
    if (ready.size > 50 * 1024 * 1024) throw new Error('File is too big (50 MB max)');
    return new Promise(function(resolve, reject) {
      var fd = new FormData();
      fd.append('images', ready);
      var xhr = new XMLHttpRequest();
      xhr.open('POST', API + '/admin/upload');
      xhr.setRequestHeader('Authorization', 'Bearer ' + token);
      xhr.upload.onprogress = function(e) {
        if (e.lengthComputable && onProgress) onProgress(Math.round(e.loaded / e.total * 100));
      };
      xhr.onload = function() {
        var data = {};
        try { data = JSON.parse(xhr.responseText); } catch (e) {}
        if (xhr.status === 200 && data.files && data.files[0]) resolve(data.files[0]);
        else reject(new Error(data.error || ('Upload failed (' + xhr.status + ')')));
      };
      xhr.onerror = function() { reject(new Error('Upload failed: check your connection')); };
      xhr.send(fd);
    });
  });
}

function uploadImg(input, targetId) {
  if (!input.files || !input.files[0]) return;
  uploading = true;
  showToast('Uploading...');
  uploadFile(input.files[0])
    .then(function(url) { document.getElementById(targetId).value = url; showToast('Upload complete!'); })
    .catch(function(err) { alert('Upload Error: ' + err.message); })
    .then(function() { uploading = false; });
}

// ============ NOUVO PIB / STORY ============
function newAd(position) {
  document.getElementById('form-ad').reset();
  document.getElementById('a-position').value = position;
  openModal('modal-ad');
}

document.getElementById('form-ad').addEventListener('submit', function(e) {
  e.preventDefault();
  var file = document.getElementById('a-file').files[0];
  if (!file) return alert('Choose a photo or a video.');
  var btn = this.querySelector('button[type=submit]');
  var form = this;
  btn.disabled = true;
  btn.textContent = 'Uploading...';
  var isVideo = file.type.indexOf('video/') === 0;
  uploadFile(file, function(p) { btn.textContent = 'Uploading ' + p + '%'; })
    .then(function(url) {
      return apiCall('/admin/ads', 'POST', {
        title: document.getElementById('a-title').value.trim(),
        link_url: document.getElementById('a-link').value.trim(),
        type: isVideo ? 'video' : 'image',
        media_url: url,
        position: document.getElementById('a-position').value
      });
    })
    .then(function() {
      form.reset();
      closeModal('modal-ad');
      showToast('Published!');
      loadAds();
    })
    .catch(function(err) { alert(err.message); })
    .then(function() { btn.disabled = false; btn.textContent = 'Publish Ad'; });
});

// ============ KÒMAND ============
function loadOrders() {
  apiCall('/admin/orders').then(function(orders) {
    var list = document.getElementById('orders-list');
    if (!orders.length) { list.innerHTML = '<p style="color:#888; text-align:center;">No orders yet.</p>'; return; }
    list.innerHTML = orders.map(function(o) {
      return '<div class="product-card" style="flex-direction:column; align-items:stretch;">' +
        '<div class="product-info"><h3>' + esc(o.order_number) + ' · ' + esc(o.customer_name) + '</h3>' +
        '<p>' + esc(o.phone) + ' — ' + esc(o.address) + ', ' + esc(o.department) + ' · ' + esc(o.payment_method) + '</p>' +
        '<p>' + (o.items || []).map(function(i) {
          return esc(i.name) + (i.size ? ' (' + esc(i.size) + ')' : '') + ' × ' + Number(i.quantity);
        }).join('<br>') + '</p>' +
        '<p><b>' + Number(o.total) + ' HTG</b> · ' + new Date(o.created_at).toLocaleString() + '</p></div>' +
        '<select class="form-group" style="padding:10px; border-radius:8px;" onchange="setOrderStatus(' + Number(o.id) + ', this.value)">' +
        ['pending', 'confirmed', 'shipped', 'delivered', 'cancelled'].map(function(s) {
          return '<option' + (s === o.status ? ' selected' : '') + '>' + s + '</option>';
        }).join('') + '</select></div>';
    }).join('');
  }).catch(function(err) { console.error(err); });
}

function setOrderStatus(id, status) {
  apiCall('/admin/orders/' + id + '/status', 'PUT', { status: status })
    .then(function() { showToast('Status updated'); })
    .catch(function(err) { alert(err.message); });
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
        '<img src="' + esc(img) + '">' +
        '<div class="product-info"><h3>' + esc(p.name) + '</h3><p>Price: ' + p.price + ' HTG | Stock: ' + (p.stock || 0) + '</p></div>' +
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
  if (uploading) return alert('Please wait for the photo upload to finish.');
  var id = document.getElementById('p-id').value;
  var old = (id && window.editing) || {};
  var photo = document.getElementById('p-img-url').value;
  var rest = (old.images || []).slice(1);
  var body = {
    name: document.getElementById('p-name').value,
    price: Number(document.getElementById('p-price').value),
    stock: Number(document.getElementById('p-stock').value),
    category: document.getElementById('p-cat').value || 'general',
    description: document.getElementById('p-desc').value,
    images: photo ? [photo].concat(rest) : [],
    sizes: currentSizes, colors: currentColors,
    compare_price: old.compare_price || 0, featured: old.featured || 0, active: old.active === 0 ? false : true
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
  window.editing = p;
  document.getElementById('p-file').value = '';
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
      var media = a.type === 'image' ? '<img src="' + esc(a.media_url) + '" style="width:100%; height:150px; object-fit:cover; border-radius:12px;">' : '<video src="' + esc(a.media_url) + '" style="width:100%; height:150px; object-fit:cover; border-radius:12px;" muted playsinline controls preload="metadata"></video>';
      
      html += '<div class="product-card" style="flex-direction: column; align-items: stretch; padding: 15px;">' +
        '<div style="margin-bottom: 15px;">' + media + '</div>' +
        '<h3 style="font-size:16px; margin-bottom:15px; color:#fff;">' + esc(a.title || 'Ad') + (a.position === 'story' ? ' · Story' : '') + '</h3>' +
        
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
          '<h3>' + esc(a.name) + ' <span style="font-size:12px; color:' + color + ';">(' + a.status + ')</span></h3>' +
          '<p style="margin-bottom:5px;">Email: ' + esc(a.email) + '</p>' +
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
          '<img src="' + esc(a.media_url) + '" style="width:60px; height:60px; border-radius:8px; object-fit:cover;">' +
          '<div style="flex:1;">' +
            '<h3 style="font-size:16px; margin:0 0 5px 0; color:#fff;">' + esc(a.ad_title || 'Ad') + '</h3>' +
            '<p style="font-size:13px; color:#888; margin:0;">Archived by: <b style="color:#00f0ff;">' + esc(a.customer_name) + '</b></p>' +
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
