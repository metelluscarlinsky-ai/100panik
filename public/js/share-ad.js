// Pataje yon pub ak foto / videyo a menm
(function () {
  var files = {};
  function toast(m) { if (window.Panik && window.Panik.toast) window.Panik.toast(m, 'info'); else alert(m); }

  function getFile(ad) {
    if (!files[ad.id]) {
      files[ad.id] = fetch(ad.media_url, { mode: 'cors' })
        .then(function (r) { if (!r.ok) throw new Error('media'); return r.blob(); })
        .then(function (blob) {
          var video = ad.type === 'video';
          var type = blob.type || (video ? 'video/mp4' : 'image/jpeg');
          var ext = type.split('/')[1].replace('jpeg', 'jpg').replace('quicktime', 'mov');
          return new File([blob], '100panik-' + ad.id + '.' + ext, { type: type });
        })
        .catch(function () { delete files[ad.id]; return null; });
    }
    return files[ad.id];
  }

  function shareLink(ad, url) {
    if (navigator.share) return navigator.share({ title: ad.title || '100PANIK', url: url });
    return navigator.clipboard.writeText(url).then(function () { toast('Link copied'); });
  }

  window.shareAd = function (ad) {
    if (!ad) return;
    var url = location.origin + '/ads.html?ad=' + ad.id;
    var done = function (e) {
      if (!e || e.name === 'AbortError') return;
      // Gwo videyo: telefòn nan mande yon 2yèm klik lè fichye a fin chaje
      if (e.name === 'NotAllowedError') return toast('Ready! Tap Share again');
      shareLink(ad, url).catch(function () {});
    };
    if (!navigator.share || !navigator.canShare) return shareLink(ad, url).catch(done);
    toast('Preparing...');
    getFile(ad).then(function (file) {
      if (!file || !navigator.canShare({ files: [file] })) return shareLink(ad, url);
      return navigator.share({ files: [file], title: ad.title || '100PANIK', text: (ad.title ? ad.title + ' ' : '') + url });
    }).catch(done);
  };
})();
