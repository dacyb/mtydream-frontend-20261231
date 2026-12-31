/* =========================================================
 * 全站公告横幅（公开/登录可见过滤由后端按会话处理）
 * 用法：页面放 <div id="noticeBar" class="notice-bar" style="display:none"></div>
 *       引入本脚本后调用 mountNoticeBar()
 * ========================================================= */
(function () {
    function esc(s) {
        return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) {
            return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
        });
    }
    function fmtTime(t) {
        if (!t) return '';
        var d = new Date(t * 1000), p = function (n) { return String(n).padStart(2, '0'); };
        return d.getFullYear() + '-' + p(d.getMonth() + 1) + '-' + p(d.getDate()) + ' ' + p(d.getHours()) + ':' + p(d.getMinutes());
    }
    var CSS = ''
        + '.notice-bar{display:flex;align-items:center;gap:12px;padding:13px 18px;border-radius:14px;background:linear-gradient(135deg,#eef4ff,#f8fbff);border:1px solid #dbe6ff;box-shadow:0 2px 10px rgba(79,124,255,.06);margin-bottom:14px}'
        + '.notice-bar .nc-icon{flex:none;width:30px;height:30px;border-radius:9px;background:linear-gradient(135deg,#4f7cff,#6ec3ff);color:#fff;display:flex;align-items:center;justify-content:center;font-size:15px}'
        + '.notice-bar .nc-body{flex:1;min-width:0;font-size:13.5px;color:#33405f;line-height:1.6}'
        + '.notice-bar .nc-body .nc-time{color:#8b97b5;font-size:12px;margin-left:8px}'
        + '.notice-bar .nc-body .nc-title{font-weight:700;color:#2b5fe0}'
        + '.notice-bar .nc-actions{flex:none;display:flex;gap:6px;align-items:center}'
        + '.notice-bar .nc-link{color:#4f7cff;font-size:12.5px;cursor:pointer;text-decoration:none;white-space:nowrap}'
        + '.notice-bar .nc-close{flex:none;width:22px;height:22px;border:none;background:transparent;color:#8b97b5;cursor:pointer;border-radius:6px;font-size:15px;line-height:22px}'
        + '.notice-bar .nc-close:hover{background:#e6eeff;color:#4f7cff}'
        + '.nc-mask{position:fixed;inset:0;background:rgba(23,32,64,.5);display:flex;align-items:center;justify-content:center;z-index:1000;padding:20px}'
        + '.nc-modal{background:#fff;border-radius:16px;padding:22px;max-width:440px;width:100%;max-height:70vh;overflow:auto;box-shadow:0 20px 60px rgba(23,32,64,.3)}'
        + '.nc-modal h4{font-size:16px;color:#1e2a4a;margin-bottom:12px}';

    function injectCss() {
        if (document.getElementById('noticeCss')) return;
        var st = document.createElement('style');
        st.id = 'noticeCss'; st.textContent = CSS;
        document.head.appendChild(st);
    }

    var __list = [];
    function openAll() {
        if (!__list.length) return;
        var rows = __list.map(function (n) {
            return '<div style="padding:12px 0;border-bottom:1px solid #f0f2f6">'
                + '<div style="font-size:13.5px;color:#33405f;line-height:1.7">' + esc(n.content || '') + '</div>'
                + '<div style="margin-top:5px;color:#8b97b5;font-size:12px">' + fmtTime(n.time) + '</div></div>';
        }).join('');
        var mask = document.createElement('div');
        mask.className = 'nc-mask';
        mask.innerHTML = '<div class="nc-modal"><h4>全站公告</h4><div style="max-height:320px;overflow:auto">' + rows + '</div>'
            + '<div style="text-align:right;margin-top:14px"><button class="btn" style="padding:8px 16px;border:none;border-radius:10px;background:#4f7cff;color:#fff;cursor:pointer" onclick="this.closest(\'.nc-mask\').remove()">关闭</button></div></div>';
        mask.addEventListener('click', function (e) { if (e.target === mask) mask.remove(); });
        document.body.appendChild(mask);
    }
    window.__noticeOpenAll = openAll;

    window.mountNoticeBar = function () {
        var bar = document.getElementById('noticeBar');
        if (!bar) return;
        injectCss();
        fetch('api_share.php?act=notice_list&t=' + Date.now(), { cache: 'no-store' })
            .then(function (r) { return r.json(); })
            .then(function (d) {
                __list = (d && d.list) || [];
                if (!__list.length) { bar.style.display = 'none'; return; }
                var n = __list[0];
                var body = bar.querySelector('.nc-body') || document.createElement('div');
                if (!body.parentNode) { body.className = 'nc-body'; bar.insertBefore(body, bar.firstChild); }
                body.innerHTML = '<span class="nc-title">公告</span>' + esc(n.content || '') + '<span class="nc-time">' + fmtTime(n.time) + '</span>';
                var all = bar.querySelector('.nc-link');
                if (all) all.style.display = __list.length > 1 ? 'inline' : 'none';
                bar.style.display = 'flex';
            })
            .catch(function () { bar.style.display = 'none'; });
    };
    window.__noticeClose = function () { var b = document.getElementById('noticeBar'); if (b) b.style.display = 'none'; };

    if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', mountNoticeBar);
    else mountNoticeBar();
})();
