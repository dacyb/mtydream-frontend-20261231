/* ==========================================================
   mtydream 云盘 · 天气模块
   数据：Open-Meteo（CC BY 4.0）· 代理：weather.php / ip_loc.php / geocode.php
   位置：顶栏右上角胶囊，点击展开详情
   ========================================================== */
(function () {
  // 线上用相对路径；客户端壳（file:// / localhost 打包环境）走线上接口
  var LOCAL = (location.hostname === 'mtydream.wwh.us.ci') || (location.port === '8123');
  var BASE = LOCAL ? '' : 'https://mtydream.wwh.us.ci/';
  var API_W = BASE + 'weather.php';
  var API_IP = BASE + 'ip_loc.php';
  var API_GEO = BASE + 'geocode.php';
  var KEY = 'mty_wx';
  var S = { lat: null, lon: null, city: '', data: null, open: false, loading: false };

  /* ---------- 图标 ---------- */
  function svg(p, size) {
    return '<svg width="' + size + '" height="' + size + '" viewBox="0 0 24 24" fill="none" stroke="currentColor" ' +
      'stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round">' + p + '</svg>';
  }
  var P = {
    sun: '<circle cx="12" cy="12" r="4.2"/><path d="M12 2.4v2.2M12 19.4v2.2M2.4 12h2.2M19.4 12h2.2M5 5l1.6 1.6M17.4 17.4L19 19M19 5l-1.6 1.6M6.6 17.4L5 19"/>',
    cloudSun: '<path d="M8 8a4 4 0 0 1 7.6-1.5"/><circle cx="16.8" cy="6.4" r="2.1"/><path d="M17 19a3.6 3.6 0 0 0 .4-7.17A4.8 4.8 0 0 0 8 11.6 3.2 3.2 0 0 0 8.6 19H17z"/>',
    cloud: '<path d="M17.5 19a4.5 4.5 0 0 0 .5-8.96A6 6 0 0 0 6.2 9.5 4 4 0 0 0 7 19h10.5z"/>',
    fog: '<path d="M17.5 15a4.5 4.5 0 0 0 .5-8.96A6 6 0 0 0 6.2 5.5 4 4 0 0 0 7 15h10.5z"/><path d="M4 19h16M6.5 21.5h11"/>',
    rain: '<path d="M17.5 15a4.5 4.5 0 0 0 .5-8.96A6 6 0 0 0 6.2 5.5 4 4 0 0 0 7 15h10.5z"/><path d="M9 18l-1 3M13 18l-1 3M17 18l-1 3"/>',
    snow: '<path d="M17.5 15a4.5 4.5 0 0 0 .5-8.96A6 6 0 0 0 6.2 5.5 4 4 0 0 0 7 15h10.5z"/><path d="M9 18.5h.01M13 20h.01M17 18.5h.01M11 21.5h.01"/>',
    thunder: '<path d="M17.5 14a4.5 4.5 0 0 0 .5-8.96A6 6 0 0 0 6.2 4.5 4 4 0 0 0 7 14h10.5z"/><path d="M13 15l-2.4 4h3L11 23"/>'
  };
  function iconFor(code, size) {
    var c = Number(code);
    if (isNaN(c)) return svg(P.cloud, size);
    if (c <= 1) return svg(P.sun, size);
    if (c === 2) return svg(P.cloudSun, size);
    if (c === 3) return svg(P.cloud, size);
    if (c === 45 || c === 48) return svg(P.fog, size);
    if (c >= 71 && c <= 77) return svg(P.snow, size);
    if (c === 85 || c === 86) return svg(P.snow, size);
    if (c >= 95) return svg(P.thunder, size);
    return svg(P.rain, size);
  }

  /* ---------- DOM ---------- */
  function el(id) { return document.getElementById(id); }
  function build() {
    var top = document.querySelector('.topbar');
    if (!top) return false;
    if (el('wxCard')) return true;
    var card = document.createElement('button');
    card.id = 'wxCard';
    card.className = 'wx-card';
    card.type = 'button';
    card.title = '天气详情';
    card.innerHTML = '<span class="wx-ico">' + svg(P.cloud, 18) + '</span>' +
      '<span class="wx-temp">--</span><span class="wx-city">定位中</span>' +
      '<span class="wx-chev">' + svg('<path d="M6 9l6 6 6-6"/>', 14) + '</span>';
    card.onclick = toggle;
    // 与账号菜单并排，固定在顶栏右端
    var ui = document.getElementById('userInfo');
    if (ui) top.insertBefore(card, ui); else top.appendChild(card);

    var mask = document.createElement('div');
    mask.id = 'wxMask';
    mask.className = 'wx-mask';
    mask.onclick = close;
    document.body.appendChild(mask);

    var panel = document.createElement('div');
    panel.id = 'wxPanel';
    panel.className = 'wx-panel';
    panel.innerHTML =
      '<div class="wx-head">' +
        '<div><div class="wx-hcity" id="wxCity">正在定位…</div>' +
        '<div class="wx-hdesc" id="wxDesc">—</div></div>' +
        '<div class="wx-hright"><div class="wx-big" id="wxBig">--°</div>' +
        '<div class="wx-hi" id="wxHiLo">—</div></div>' +
      '</div>' +
      '<div class="wx-metrics" id="wxMetrics"></div>' +
      '<div class="wx-sec"><h4>未来 24 小时</h4><div class="wx-hours" id="wxHours"><div class="wx-loading">加载中…</div></div></div>' +
      '<div class="wx-sec"><h4>未来 7 天</h4><div class="wx-days" id="wxDays"><div class="wx-loading">加载中…</div></div></div>' +
      '<div class="wx-sec"><h4>切换城市</h4>' +
        '<div class="wx-search"><input id="wxInput" placeholder="输入城市或区县，如：嘉定区" autocomplete="off"><button id="wxGo" type="button">搜索</button></div>' +
        '<div class="wx-results" id="wxResults"></div></div>' +
      '<div class="wx-foot">数据来源：Open-Meteo（CC BY 4.0）</div>';
    document.body.appendChild(panel);

    el('wxGo').onclick = search;
    el('wxInput').addEventListener('keydown', function (e) { if (e.key === 'Enter') search(); });
    document.addEventListener('keydown', function (e) { if (e.key === 'Escape' && S.open) close(); });
    return true;
  }

  /* ---------- 面板开关 ---------- */
  function toggle() { S.open ? close() : open(); }
  function place() {
    var p = el('wxPanel'), c = el('wxCard');
    if (!p || !c) return;
    if (window.innerWidth <= 720) { p.style.top = ''; p.style.left = ''; p.style.right = ''; return; }
    var r = c.getBoundingClientRect();
    var w = p.offsetWidth || 376;
    p.style.top = Math.round(r.bottom + 10) + 'px';
    p.style.left = Math.round(Math.min(Math.max(12, r.right - w), window.innerWidth - w - 12)) + 'px';
  }
  window.addEventListener('resize', function () { if (S.open) place(); });

  function open() {
    if (!S.open) {
      S.open = true;
      place();
      el('wxMask').classList.add('show');
      el('wxPanel').classList.add('show');
      if (!S.data && !S.loading) locate();
    }
  }
  function close() {
    S.open = false;
    el('wxMask').classList.remove('show');
    el('wxPanel').classList.remove('show');
  }

  /* ---------- 定位 ---------- */
  function saved() {
    try { return JSON.parse(localStorage.getItem(KEY) || 'null'); } catch (e) { return null; }
  }
  function save(o) { try { localStorage.setItem(KEY, JSON.stringify(o)); } catch (e) {} }

  function locate() {
    var s = saved();
    if (s && s.lat && s.lon) { S.lat = s.lat; S.lon = s.lon; S.city = s.city || ''; renderCity(); load(); return; }
    setCity('定位中');
    if (navigator.geolocation) {
      var done = false;
      var timer = setTimeout(function () { if (!done) { done = true; ipLocate(); } }, 6000);
      navigator.geolocation.getCurrentPosition(function (pos) {
        if (done) return; done = true; clearTimeout(timer);
        S.lat = +pos.coords.latitude.toFixed(4);
        S.lon = +pos.coords.longitude.toFixed(4);
        save({ lat: S.lat, lon: S.lon, city: '当前位置' });
        renderCity(); load();
      }, function () {
        if (done) return; done = true; clearTimeout(timer);
        ipLocate();
      }, { timeout: 5500, maximumAge: 600000 });
    } else {
      ipLocate();
    }
  }
  function ipLocate() {
    fetch(API_IP, { cache: 'no-store' })
      .then(function (r) { return r.json(); })
      .then(function (d) {
        S.lat = d.latitude || 31.23;
        S.lon = d.longitude || 121.47;
        S.city = d.city || '上海';
        save({ lat: S.lat, lon: S.lon, city: S.city });
        renderCity(); load();
      })
      .catch(function () {
        S.lat = 31.23; S.lon = 121.47; S.city = '上海';
        renderCity(); load();
      });
  }
  function setCity(t) {
    var c = el('wxCard').querySelector('.wx-city');
    if (c) c.textContent = t;
  }
  function renderCity() {
    setCity(S.city || '当前位置');
    var t = el('wxCity');
    if (t) t.textContent = S.city || '当前位置';
  }

  /* ---------- 数据 ---------- */
  function load() {
    if (!S.lat || !S.lon) return;
    S.loading = true;
    fetch(API_W + '?lat=' + S.lat + '&lon=' + S.lon, { cache: 'no-store' })
      .then(function (r) { return r.json(); })
      .then(function (d) {
        S.loading = false;
        if (d.error) { setCity('天气获取失败'); return; }
        S.data = d;
        paint();
      })
      .catch(function () { S.loading = false; setCity('天气获取失败'); });
  }

  function paint() {
    var d = S.data, n = d.now;
    var temp = Math.round(n.temp);
    var card = el('wxCard');
    card.querySelector('.wx-ico').innerHTML = iconFor(n.code, 18);
    card.querySelector('.wx-temp').textContent = temp + '°';

    var today = (d.daily && d.daily[0]) || null;
    el('wxBig').textContent = temp + '°';
    el('wxDesc').innerHTML = esc(n.weather) + ' · 体感 ' + Math.round(n.feels_like) + '°';
    el('wxHiLo').innerHTML = today
      ? Math.round(today.temp_min) + '° / ' + Math.round(today.temp_max) + '°'
      : '';

    var m = [
      ['湿度', Math.round(n.humidity) + '%'],
      ['风', n.wind_dir_text + ' ' + n.wind_speed + 'm/s'],
      ['紫外线', fmtUV(n.uv)],
      ['气压', Math.round(n.pressure) + 'hPa'],
      ['降水', (n.precipitation || 0) + 'mm'],
      ['云量', Math.round(n.cloud_cover) + '%']
    ];
    el('wxMetrics').innerHTML = m.map(function (x) {
      return '<div class="wx-metric"><span>' + x[0] + '</span><b>' + esc(x[1]) + '</b></div>';
    }).join('');

    var nowH = new Date();
    var start = 0;
    if (d.hourly && d.hourly.length) {
      for (var i = 0; i < d.hourly.length; i++) {
        var t = new Date(d.hourly[i].time.replace('T', ' '));
        if (t.getTime() >= nowH.getTime() - 3600000) { start = i; break; }
      }
      el('wxHours').innerHTML = d.hourly.slice(start, start + 24).map(function (h) {
        return '<div class="wx-hour"><i>' + h.time.slice(11, 16) + '</i>' +
          '<div class="wx-hico">' + iconFor(h.code, 20) + '</div>' +
          '<b>' + Math.round(h.temp) + '°</b>' +
          '<span>' + (h.precip_prob || 0) + '%</span></div>';
      }).join('');
    }

    if (d.daily && d.daily.length) {
      var wk = ['周日', '周一', '周二', '周三', '周四', '周五', '周六'];
      el('wxDays').innerHTML = d.daily.map(function (x, i) {
        var dt = new Date(x.date.replace(/-/g, '/'));
        var label = i === 0 ? '今天' : (i === 1 ? '明天' : wk[dt.getDay()]);
        return '<div class="wx-day"><i>' + label + '</i>' +
          '<div class="wx-dico">' + iconFor(x.code, 20) + '</div>' +
          '<span class="wx-dtext">' + esc(x.weather) + '</span>' +
          '<b>' + Math.round(x.temp_min) + '° / ' + Math.round(x.temp_max) + '°</b></div>';
      }).join('');
    }
  }

  function fmtUV(v) {
    v = Number(v) || 0;
    if (v < 3) return '低 ' + v;
    if (v < 6) return '中 ' + v;
    if (v < 8) return '高 ' + v;
    if (v < 11) return '很高 ' + v;
    return '极高 ' + v;
  }

  /* ---------- 城市搜索 ---------- */
  function search() {
    var q = (el('wxInput').value || '').trim();
    if (!q) return;
    el('wxResults').innerHTML = '<div class="wx-loading">搜索中…</div>';
    fetch(API_GEO + '?q=' + encodeURIComponent(q), { cache: 'no-store' })
      .then(function (r) { return r.json(); })
      .then(function (d) {
        if (!d.results || !d.results.length) {
          el('wxResults').innerHTML = '<div class="wx-loading">没有找到这个地方</div>';
          return;
        }
        el('wxResults').innerHTML = d.results.slice(0, 8).map(function (x, i) {
          var sub = [x.admin1, x.admin2, x.country].filter(Boolean).join(' · ');
          return '<button type="button" class="wx-res" data-i="' + i + '"><b>' + esc(x.name) + '</b><span>' +
            esc(sub) + '</span></button>';
        }).join('');
        Array.prototype.forEach.call(el('wxResults').querySelectorAll('.wx-res'), function (b) {
          b.onclick = function () {
            var x = d.results[+b.getAttribute('data-i')];
            S.lat = +x.latitude; S.lon = +x.longitude; S.city = x.name;
            save({ lat: S.lat, lon: S.lon, city: S.city });
            renderCity(); load();
            el('wxInput').value = '';
            el('wxResults').innerHTML = '';
          };
        });
      })
      .catch(function () { el('wxResults').innerHTML = '<div class="wx-loading">搜索失败，请重试</div>'; });
  }

  function esc(s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }

  /* ---------- 启动 ---------- */
  function boot() {
    if (!document.querySelector('.topbar')) return;
    if (!build()) return;
    locate();
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot);
  else boot();
})();
