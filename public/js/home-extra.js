// Stories + Pubs anba New Arrivals
(function () {
  function el(tag, css, text) {
    var n = document.createElement(tag);
    if (css) n.style.cssText = css;
    if (text) n.textContent = text;
    return n;
  }
  function media(item, css) {
    var m = document.createElement(item.type === 'video' ? 'video' : 'img');
    m.src = item.media_url;
    m.style.cssText = css;
    if (item.type === 'video') { m.muted = true; m.playsInline = true; }
    return m;
  }
  function list(url) {
    return fetch(url).then(function (r) { return r.json(); })
      .then(function (d) { return Array.isArray(d) ? d : []; })
      .catch(function () { return []; });
  }

  // ===== PERSONALIZE =====
  var IMAGE_SECONDS = 5;
  var PROMO_TITLE = 'Featured';

  // ----- STORIES -----
  list('/api/stories').then(function (stories) {
    var bar = document.getElementById('stories-bar');
    if (!bar || !stories.length) return;
    bar.style.cssText = 'display:flex;gap:14px;overflow-x:auto;padding:20px;max-width:1200px;margin:0 auto;';
    stories.forEach(function (s, i) {
      var btn = el('button', 'flex:0 0 auto;background:none;border:0;padding:0;cursor:pointer;width:76px;color:#fff;font-size:11px;');
      var ring = el('div', 'width:72px;height:72px;border-radius:50%;padding:3px;background:linear-gradient(45deg,#ff0040,#FFD700,#00f0ff);');
      ring.appendChild(media(s, 'width:100%;height:100%;border-radius:50%;object-fit:cover;border:2px solid #0a0a0a;box-sizing:border-box;'));
      btn.appendChild(ring);
      btn.appendChild(el('div', 'margin-top:6px;overflow:hidden;white-space:nowrap;text-overflow:ellipsis;', s.caption || '100PANIK'));
      btn.onclick = function () { open(stories, i); };
      bar.appendChild(btn);
    });
  });

  function open(stories, i) {
    var timer;
    var box = el('div', 'position:fixed;inset:0;z-index:99999;background:#000;display:flex;align-items:center;justify-content:center;');
    document.body.appendChild(box);
    document.body.style.overflow = 'hidden';

    function close() { clearTimeout(timer); box.remove(); document.body.style.overflow = ''; }
    function show(n) {
      clearTimeout(timer);
      if (n >= stories.length) return close();
      i = Math.max(n, 0);
      box.innerHTML = '';
      var s = stories[i];
      var m = media(s, 'max-width:100%;max-height:100%;');
      var track = el('div', 'position:absolute;top:10px;left:10px;right:10px;height:3px;background:#444;');
      var fill = el('div', 'height:100%;width:0;background:#fff;');
      track.appendChild(fill);
      var x = el('button', 'position:absolute;top:22px;right:14px;background:none;border:0;color:#fff;font-size:34px;z-index:2;', '×');
      x.onclick = function (e) { e.stopPropagation(); close(); };
      box.appendChild(m); box.appendChild(track); box.appendChild(x);
      if (s.caption) box.appendChild(el('div', 'position:absolute;bottom:40px;left:20px;right:20px;text-align:center;color:#fff;text-shadow:0 0 6px #000;', s.caption));
      if (s.type === 'video') {
        m.autoplay = true;
        m.ontimeupdate = function () { fill.style.width = (m.currentTime / m.duration * 100) + '%'; };
        m.onended = function () { show(i + 1); };
        m.onerror = function () { show(i + 1); };
        m.play().catch(function () {});
      } else {
        requestAnimationFrame(function () { requestAnimationFrame(function () {
          fill.style.transition = 'width ' + IMAGE_SECONDS + 's linear';
          fill.style.width = '100%';
        }); });
        timer = setTimeout(function () { show(i + 1); }, IMAGE_SECONDS * 1000);
      }
    }
    // Tape agoch = tounen, adwat = swivan
    box.onclick = function (e) { show(e.clientX < window.innerWidth / 3 ? i - 1 : i + 1); };
    show(i);
  }

  // ----- PUBS ANBA NEW ARRIVALS -----
  list('/api/ads').then(function (ads) {
    var zone = document.getElementById('promo-extra');
    ads = ads.filter(function (a) { return a.position === 'home_new'; });
    if (!zone || !ads.length) return;
    zone.style.cssText = 'padding:0 20px 20px;max-width:1200px;margin:0 auto;';
    zone.appendChild(el('h2', 'color:#fff;font-size:24px;margin:0 0 16px;', PROMO_TITLE));
    ads.forEach(function (a) {
      var link = /^(https?:\/\/|\/(?!\/))/.test(a.link_url || '') ? a.link_url : '/ads.html';
      var card = el('a', 'display:block;position:relative;margin-bottom:16px;border-radius:16px;overflow:hidden;aspect-ratio:16/9;background:#141414;');
      card.href = link;
      var m = media(a, 'width:100%;height:100%;object-fit:cover;display:block;');
      if (a.type === 'video') { m.autoplay = true; m.loop = true; }
      card.appendChild(m);
      if (a.title) card.appendChild(el('div', 'position:absolute;left:0;right:0;bottom:0;padding:30px 16px 14px;background:linear-gradient(transparent,rgba(0,0,0,.85));color:#fff;font-weight:700;', a.title));
      zone.appendChild(card);
    });
  });
})();
