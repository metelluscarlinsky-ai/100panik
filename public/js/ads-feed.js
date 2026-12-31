// 100PANIK - Stories ak fil piblisite (paj akèy)
(function () {
  'use strict';
  var TOKEN_KEY = 'panik_customer_token';
  var LOGO = '/images/logo.jpg';
  var avatar = LOGO;
  var ads = [];
  var viewed = {};
  var story = { i: 0, elapsed: 0, duration: 5000, paused: false, raf: 0, last: 0 };

  var $ = function (id) { return document.getElementById(id); };
  var esc = function (v) { return window.Panik.escapeHTML(v); };
  var safeLink = function (u) { return /^(https?:\/\/|\/(?!\/))/i.test(u || '') ? u : '/collection.html'; };
  var seenList = function () { try { return JSON.parse(localStorage.getItem('panik_seen_ads')) || []; } catch (e) { return []; } };
  var isVideo = function (ad) { return ad.type === 'video' || /\.(mp4|webm|mov|ogg)$/i.test(ad.media_url || ''); };
  var authHeaders = function () {
    var t = localStorage.getItem(TOKEN_KEY);
    return t ? { Authorization: 'Bearer ' + t } : {};
  };
  var likesText = function (n) { return n > 0 ? n + (n > 1 ? ' likes' : ' like') : 'Be the first to like this'; };
  var icons = {
    heart: '<svg viewBox="0 0 24 24"><path d="M20.8 4.6a5.5 5.5 0 0 0-7.8 0L12 5.7l-1-1.1a5.5 5.5 0 0 0-7.8 7.8L12 21.2l8.8-8.8a5.5 5.5 0 0 0 0-7.8z"/></svg>',
    comment: '<svg viewBox="0 0 24 24"><path d="M21 11.5a8.4 8.4 0 0 1-12.4 7.4L3 21l2.1-5.6A8.4 8.4 0 1 1 21 11.5z"/></svg>',
    share: '<svg viewBox="0 0 24 24"><path d="M22 2 11 13M22 2l-7 20-4-9-9-4z"/></svg>',
    save: '<svg viewBox="0 0 24 24"><path d="M19 21l-7-5-7 5V5a2 2 0 0 1 2-2h10a2 2 0 0 1 2 2z"/></svg>'
  };

  function countView(ad) {
    if (viewed[ad.id]) return;
    viewed[ad.id] = true;
    fetch('/api/ads/' + ad.id + '/view', { method: 'POST' }).catch(function () {});
  }

  function renderStories() {
    var seen = seenList();
    $('ig-stories').innerHTML = ads.map(function (ad, i) {
      var thumb = isVideo(ad) ? (ad.thumb_url || avatar) : ad.media_url;
      return '<button class="ig-story' + (seen.indexOf(ad.id) > -1 ? ' seen' : '') + '" data-i="' + i + '">' +
        '<span class="ig-ring"><img src="' + esc(thumb) + '" alt=""></span><small>' + esc(ad.title || '100panik') + '</small></button>';
    }).join('');
  }

  function renderFeed() {
    fill('ig-feed', ads.filter(function (a) { return a.position !== 'story' && a.position !== 'home_new'; }));
    var below = ads.filter(function (a) { return a.position === 'home_new'; });
    fill('ig-feed-below', below);
    $('ads-below').hidden = !below.length;
    observeCards();
  }

  function fill(boxId, list) {
    $(boxId).innerHTML = list.map(function (ad) {
      var media = isVideo(ad)
        ? '<video src="' + esc(ad.media_url) + '" muted loop playsinline preload="metadata"></video><span class="ig-sound">🔇</span>'
        : '<img src="' + esc(ad.media_url) + '" alt="' + esc(ad.title || 'Promo') + '" loading="lazy">';
      return '<article class="ig-card" data-id="' + Number(ad.id) + '">' +
        '<header><span class="ig-ring"><img src="' + esc(avatar) + '" alt=""></span><div><strong>100panik</strong><small>Sponsored</small></div></header>' +
        '<div class="ig-media">' + media + '<span class="ig-burst">' + icons.heart + '</span></div>' +
        '<a class="ig-cta" href="' + esc(safeLink(ad.link_url)) + '">Shop now <span>&#8250;</span></a>' +
        '<div class="ig-bar">' +
          '<button data-act="like" class="' + (ad.hasLiked ? 'liked' : '') + '" aria-label="Like">' + icons.heart + '</button>' +
          '<a href="/ads.html?ad=' + Number(ad.id) + '" aria-label="Comments">' + icons.comment + '</a>' +
          '<button data-act="share" aria-label="Share">' + icons.share + '</button>' +
          '<button data-act="save" class="ig-right ' + (ad.hasArchived ? 'saved' : '') + '" aria-label="Save">' + icons.save + '</button>' +
        '</div>' +
        '<p class="ig-likes-count">' + likesText(Number(ad.likes) || 0) + '</p>' +
        (ad.title ? '<p class="ig-text"><strong>100panik</strong> ' + esc(ad.title) + '</p>' : '') +
      '</article>';
    }).join('');
  }

  function observeCards() {
    var observer = new IntersectionObserver(function (entries) {
      entries.forEach(function (entry) {
        var video = entry.target.querySelector('video');
        if (entry.isIntersecting) {
          var ad = findAd(entry.target.closest('.ig-card').dataset.id);
          if (ad) countView(ad);
          if (video) video.play().catch(function () {});
        } else if (video) video.pause();
      });
    }, { threshold: 0.6 });
    document.querySelectorAll('.ig-card .ig-media').forEach(function (el) { observer.observe(el); });
  }

  function findAd(id) { return ads.find(function (a) { return a.id === Number(id); }); }

  // Like ak Save mande yon kont (menm règ ak paj Reels la)
  function toggle(card, kind, onlyAdd) {
    var ad = findAd(card.dataset.id);
    var flag = kind === 'like' ? 'hasLiked' : 'hasArchived';
    if (!localStorage.getItem(TOKEN_KEY)) { location.href = '/login.html?redirect=/'; return; }
    if (ad.busy || (onlyAdd && ad[flag])) return;
    ad.busy = true;
    fetch('/api/ads/' + ad.id + '/' + (kind === 'like' ? 'like' : 'archive'), { method: 'POST', headers: authHeaders() })
      .then(function (r) {
        if (r.status === 401) { localStorage.removeItem(TOKEN_KEY); location.href = '/login.html?redirect=/'; }
        return r.json();
      })
      .then(function (data) {
        if (!data.success) throw new Error();
        var button = card.querySelector('[data-act="' + kind + '"]');
        if (kind === 'like') {
          ad.hasLiked = data.liked; ad.likes = data.likes;
          button.classList.toggle('liked', data.liked);
          card.querySelector('.ig-likes-count').textContent = likesText(data.likes);
        } else {
          ad.hasArchived = data.archived;
          button.classList.toggle('saved', data.archived);
        }
      })
      .catch(function () { window.Panik.toast('Try again', 'error'); })
      .then(function () { ad.busy = false; });
  }

  function share(ad) {
    var url = location.origin + '/ads.html?ad=' + ad.id;
    if (navigator.share) navigator.share({ title: ad.title || '100PANIK', url: url }).catch(function () {});
    else navigator.clipboard.writeText(url).then(function () { window.Panik.toast('Link copied', 'success'); });
  }

  function initFeed() {
    var lastTap = 0, lastCard = null, timer;
    $('ig-feed').addEventListener('click', onCardClick);
    $('ig-feed-below').addEventListener('click', onCardClick);
    function onCardClick(e) {
      var card = e.target.closest('.ig-card');
      if (!card) return;
      var button = e.target.closest('[data-act]');
      if (button) return button.dataset.act === 'share' ? share(findAd(card.dataset.id)) : toggle(card, button.dataset.act);
      var media = e.target.closest('.ig-media');
      if (!media) return;
      var now = Date.now();
      if (now - lastTap < 300 && lastCard === card) { // double tap = like
        clearTimeout(timer);
        var burst = media.querySelector('.ig-burst');
        burst.classList.remove('go'); void burst.offsetWidth; burst.classList.add('go');
        toggle(card, 'like', true);
      } else {
        var video = media.querySelector('video');
        if (video) timer = setTimeout(function () {
          video.muted = !video.muted;
          media.querySelector('.ig-sound').textContent = video.muted ? '🔇' : '🔊';
          video.play().catch(function () {});
        }, 300);
      }
      lastTap = now; lastCard = card;
    }
    $('ig-stories').addEventListener('click', function (e) {
      var item = e.target.closest('.ig-story');
      if (item) openStory(Number(item.dataset.i));
    });
  }

  // ---------- Lektè stories ----------
  function buildViewer() {
    var view = document.createElement('div');
    view.id = 'ig-view';
    view.innerHTML = '<div class="ig-frame"><div class="ig-progress"></div>' +
      '<div class="ig-view-head"><span class="ig-ring"><img alt=""></span><strong>100panik</strong><small>Sponsored</small>' +
      '<button aria-label="Close">✕</button></div><div class="ig-view-media"></div><a class="ig-view-cta">Shop now</a></div>';
    document.body.appendChild(view);
    var media = view.querySelector('.ig-view-media');
    var downAt = 0, downY = 0;
    media.addEventListener('pointerdown', function (e) { downAt = Date.now(); downY = e.clientY; pause(true); });
    media.addEventListener('pointercancel', function () { pause(false); });
    media.addEventListener('pointerup', function (e) {
      pause(false);
      if (e.clientY - downY > 80) return closeStory();   // glise anba = fèmen
      if (Date.now() - downAt > 250) return;             // kenbe = poz
      var box = media.getBoundingClientRect();
      showStory(e.clientX - box.left < box.width / 3 ? story.i - 1 : story.i + 1);
    });
    view.querySelector('button').addEventListener('click', closeStory);
    document.addEventListener('keydown', function (e) {
      if (!view.classList.contains('open')) return;
      if (e.key === 'Escape') closeStory();
      if (e.key === 'ArrowRight') showStory(story.i + 1);
      if (e.key === 'ArrowLeft') showStory(story.i - 1);
    });
    document.addEventListener('visibilitychange', function () {
      if (view.classList.contains('open')) pause(document.hidden);
    });
    return view;
  }

  function openStory(i) {
    var view = $('ig-view') || buildViewer();
    view.querySelector('.ig-view-head img').src = avatar;
    view.classList.add('open');
    document.body.style.overflow = 'hidden';
    document.querySelectorAll('.ig-card video').forEach(function (v) { v.pause(); });
    showStory(i);
  }

  function showStory(i) {
    if (i >= ads.length) return closeStory();
    story.i = Math.max(0, i);
    var ad = ads[story.i], view = $('ig-view');
    view.querySelector('.ig-progress').innerHTML = ads.map(function (_, n) {
      return '<i><b style="width:' + (n < story.i ? 100 : 0) + '%"></b></i>';
    }).join('');
    var media = view.querySelector('.ig-view-media');
    media.innerHTML = isVideo(ad)
      ? '<video src="' + esc(ad.media_url) + '" playsinline autoplay></video>'
      : '<img src="' + esc(ad.media_url) + '" alt="" draggable="false">';
    view.querySelector('.ig-view-cta').href = safeLink(ad.link_url);
    var seen = seenList();
    if (seen.indexOf(ad.id) < 0) localStorage.setItem('panik_seen_ads', JSON.stringify(seen.concat(ad.id).slice(-100)));
    countView(ad);
    story.duration = 5000; story.elapsed = 0; story.paused = false; story.last = 0;
    var video = media.querySelector('video');
    if (video) {
      video.onloadedmetadata = function () { if (isFinite(video.duration)) story.duration = Math.min(video.duration, 60) * 1000; };
      video.play().catch(function () { video.muted = true; video.play().catch(function () {}); });
    }
    cancelAnimationFrame(story.raf);
    story.raf = requestAnimationFrame(tick);
  }

  function tick(time) {
    if (!story.paused && story.last) story.elapsed += time - story.last;
    story.last = time;
    var bar = $('ig-view').querySelectorAll('.ig-progress b')[story.i];
    if (bar) bar.style.width = Math.min(100, story.elapsed / story.duration * 100) + '%';
    if (story.elapsed >= story.duration) return showStory(story.i + 1);
    story.raf = requestAnimationFrame(tick);
  }

  function pause(value) {
    story.paused = value;
    var video = $('ig-view').querySelector('video');
    if (video) value ? video.pause() : video.play().catch(function () {});
  }

  function closeStory() {
    cancelAnimationFrame(story.raf);
    $('ig-view').classList.remove('open');
    $('ig-view').querySelector('.ig-view-media').innerHTML = '';
    document.body.style.overflow = '';
    renderStories();
  }

  document.addEventListener('DOMContentLoaded', function () {
    if (!$('ig-feed')) return;
    initFeed();
    Promise.all([
      fetch('/api/ads?stories=1', { headers: authHeaders() }).then(function (r) { return r.json(); }),
      fetch('/api/public-settings').then(function (r) { return r.json(); }).catch(function () { return {}; })
    ]).then(function (result) {
      if (!Array.isArray(result[0]) || !result[0].length) return;
      // Story yo parèt an premye nan wonn yo
      ads = result[0].filter(function (a) { return a.position === 'story'; })
        .concat(result[0].filter(function (a) { return a.position !== 'story'; }));
      avatar = result[1].brand_avatar || LOGO;
      $('ads-section').hidden = false;
      renderStories();
      renderFeed();
    }).catch(function (e) { console.error('Ads:', e); });
  });
})();
