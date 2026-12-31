// Stories + fòm Ads (chaje apre admin.js)
(function () {
  function $(id) { return document.getElementById(id); }
  function esc(s) { return String(s || '').replace(/[&<>"']/g, function (c) { return '&#' + c.charCodeAt(0) + ';'; }); }

  function sendFile(file) {
    var fd = new FormData();
    fd.append('images', file);
    return fetch('/api/admin/upload', { method: 'POST', headers: { 'Authorization': 'Bearer ' + token }, body: fd })
      .then(function (r) { return r.json().then(function (d) {
        if (!r.ok || !d.files || !d.files[0]) throw new Error(d.error || 'Upload failed');
        return d.files[0];
      }); });
  }

  function loadStories() {
    apiCall('/stories').then(function (rows) {
      $('stories-list').innerHTML = rows.length ? rows.map(function (s) {
        var media = s.type === 'video'
          ? '<video src="' + esc(s.media_url) + '" muted playsinline preload="metadata" style="width:80px;height:80px;border-radius:12px;object-fit:cover;"></video>'
          : '<img src="' + esc(s.media_url) + '">';
        return '<div class="product-card">' + media +
          '<div class="product-info"><h3>' + esc(s.caption || 'Story') + '</h3><p>' + new Date(s.created_at).toLocaleString() + '</p></div>' +
          '<button class="btn btn-danger" data-story="' + s.id + '">Delete</button></div>';
      }).join('') : '<p style="color:#888;">No active stories.</p>';
    }).catch(function (e) { alert(e.message); });
  }

  document.querySelectorAll('[data-page="stories"]').forEach(function (b) { b.addEventListener('click', loadStories); });

  $('stories-list').addEventListener('click', function (e) {
    var id = e.target.getAttribute('data-story');
    if (!id || !confirm('Delete this story?')) return;
    apiCall('/stories/' + id, 'DELETE').then(loadStories).catch(function (err) { alert(err.message); });
  });

  // Upload epi sove (itilize pou Story ak Ad)
  function bindForm(formId, fileId, save, done) {
    $(formId).addEventListener('submit', function (e) {
      e.preventDefault();
      e.stopImmediatePropagation();
      var form = e.target, btn = form.querySelector('button[type="submit"]');
      var file = $(fileId).files[0];
      if (!file) { alert('Choose a photo or video.'); return; }
      btn.disabled = true;
      showToast('Uploading...');
      sendFile(file)
        .then(function (url) { return save(url, file.type.indexOf('video') === 0 ? 'video' : 'image'); })
        .then(function () { form.reset(); done(); })
        .catch(function (err) { alert(err.message); })
        .then(function () { btn.disabled = false; });
    }, true);
  }

  bindForm('form-story', 's-file', function (url, type) {
    return apiCall('/stories', 'POST', { media_url: url, type: type, caption: $('s-caption').value });
  }, function () { closeModal('modal-story'); showToast('Story published!'); loadStories(); });

  bindForm('form-ad', 'a-file', function (url, type) {
    return apiCall('/stories/ad', 'POST', {
      media_url: url, type: type, title: $('a-title').value,
      position: $('a-position').value, link_url: $('a-link').value.trim()
    });
  }, function () { closeModal('modal-ad'); showToast('Ad saved!'); loadAds(); });
})();
