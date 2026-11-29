/* =============================================================================
 * archive-swap.js — 两栏档案右栏的「先离场、后进场」切换
 * -----------------------------------------------------------------------------
 * 人员 / 舰船 / 深空设施 / 生物 / 文件档案的右栏都是「一叠档案 + 一个空白态」。
 * 切换严格串行，避免旧内容与新内容同时可见：
 *
 *   · 旧档案先在原位淡出（.is-leaving，140ms）；
 *   · 离场结束后才把 .is-active 交给新档案 / 空白态，新内容再淡入（180ms）。
 *
 * 方向（--swap-dir）：
 *   +1  向下 —— 新内容从上方进入，旧内容向下离开；
 *   -1  向上 —— 新内容从下方进入，旧内容向上离开；
 *    0  只淡入淡出，不做上下位移。
 *
 *   · 空白态 → 档案：+1（从上方进入）；
 *   · 档案 → 空白态：旧档案 +1（向下离开），空白态 0（原地淡入）；
 *   · 档案 A → 档案 B：按两者在左栏名录里的先后，模拟滚动：
 *       B 在 A 后面（下方）= -1（向下翻：旧内容向上离场，新内容从下方进入）；
 *       B 在 A 前面（上方）= +1（向上翻：旧内容向下离场，新内容从上方进入）。
 *
 * 窄屏与 prefers-reduced-motion 下不做离场等待，直接换到新内容。
 *
 * 用法：页面脚本渲染完右栏后建一个控制器，activate() 里只需 show(profile)：
 *
 *   var swap = window.SSSArchiveSwap.create({
 *       profiles: profiles, empty: empty, items: items
 *   });
 *   swap.show(profile || null);
 *
 * items 是左栏名录的 DOM 顺序；视觉参数与 archive.css 的 out 时长一致。
 * ========================================================================== */
(function () {
    'use strict';

    var OUT_MS = 140;

    function create(cfg) {
        var profiles = cfg.profiles || [];
        var empty = cfg.empty || null;
        var items = cfg.items || [];
        var token = 0;

        /* 上一轮还没走完的离场层直接收掉：它已经不代表当前选择 */
        function clearLeaving() {
            profiles.forEach(function (p) {
                if (p.classList.contains('is-leaving')) {
                    p.classList.remove('is-active', 'is-leaving');
                }
            });
        }

        function currentProfile() {
            var current = null;
            profiles.forEach(function (p) {
                if (p.classList.contains('is-active') && !p.classList.contains('is-leaving')) {
                    current = p;
                }
            });
            return current;
        }

        /* 左栏里的先后：优先 data-id，其次 href="#…" */
        function indexOf(profile) {
            for (var i = 0; i < items.length; i++) {
                var id = items[i].getAttribute('data-id');
                if (!id) {
                    var href = items[i].getAttribute('href') || '';
                    id = href.charAt(0) === '#' ? href.slice(1) : '';
                }
                if (id === profile.id) return i;
            }
            return -1;
        }

        function direction(current, next) {
            if (!current || !next) return 1;
            var a = indexOf(current);
            var b = indexOf(next);
            if (a < 0 || b < 0 || a === b) return 0;
            /* 模拟滚动：去往下方条目时内容向上走，去往上方条目时内容向下走 */
            return b > a ? -1 : 1;
        }

        function setDirection(el, dir) {
            if (el) el.style.setProperty('--swap-dir', String(dir));
        }

        function commit(profile, dir) {
            if (profile) setDirection(profile, dir);
            profiles.forEach(function (p) {
                p.classList.toggle('is-active', p === profile);
            });
            if (empty) empty.hidden = !!profile;
        }

        /* 只有桌面且允许动效时才串行等待离场；窄屏 / 减少动效下直接换 */
        function staggering() {
            if (!window.matchMedia) return false;
            return window.matchMedia('(min-width: 901px)').matches &&
                !window.matchMedia('(prefers-reduced-motion: reduce)').matches;
        }

        function show(profile) {
            token += 1;
            var myToken = token;

            clearLeaving();

            var current = currentProfile();

            if (!profile) {
                if (current && staggering()) {
                    setDirection(current, 1);
                    current.classList.add('is-leaving');
                    window.setTimeout(function () {
                        if (myToken !== token) return;
                        current.classList.remove('is-active', 'is-leaving');
                        if (empty) {
                            setDirection(empty, 0);
                            empty.hidden = false;
                        }
                    }, OUT_MS);
                } else {
                    if (current) {
                        setDirection(current, 1);
                        current.classList.remove('is-active', 'is-leaving');
                    }
                    if (empty) {
                        setDirection(empty, 0);
                        empty.hidden = false;
                    }
                }
                return;
            }

            var dir = direction(current, profile);

            if (current && current !== profile && staggering()) {
                setDirection(current, dir);
                current.classList.add('is-leaving');
                window.setTimeout(function () {
                    if (myToken !== token) return;
                    current.classList.remove('is-active', 'is-leaving');
                    commit(profile, dir);
                }, OUT_MS);
                return;
            }

            commit(profile, dir);
        }

        return { show: show };
    }

    window.SSSArchiveSwap = { create: create, OUT_MS: OUT_MS };
})();
