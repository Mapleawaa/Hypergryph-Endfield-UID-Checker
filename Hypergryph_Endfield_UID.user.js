// ==UserScript==
// @name         鹰角网络终末地UID自动查询 (Hypergryph Endfield UID Checker)
// @namespace    http://tampermonkey.net/
// @version      1.0
// @description  自动在 user.hypergryph.com 查询并提示终末地 UID.
// @author       You
// @match        https://user.hypergryph.com/*
// @grant        GM_setClipboard
// @run-at       document-start
// ==/UserScript==

(function() {
    'use strict';

    // -------------------------------------------------------------------------
    // Configuration & Styles
    // -------------------------------------------------------------------------

    const HIG_STYLES = `
        #hg-uid-checker-modal {
            position: fixed;
            top: 50%;
            left: 50%;
            transform: translate(-50%, -50%) scale(0.9);
            width: 320px;
            padding: 24px;
            background: rgba(255, 255, 255, 0.85);
            backdrop-filter: saturate(180%) blur(20px);
            -webkit-backdrop-filter: saturate(180%) blur(20px);
            border-radius: 20px;
            box-shadow: 0 10px 40px rgba(0, 0, 0, 0.2);
            font-family: -apple-system, BlinkMacSystemFont, "SF Pro Display", "Segoe UI", Roboto, Helvetica, Arial, sans-serif;
            text-align: center;
            z-index: 99999;
            opacity: 0;
            transition: all 0.3s cubic-bezier(0.175, 0.885, 0.32, 1.275);
            pointer-events: none;
            color: #1d1d1f;
        }

        #hg-uid-checker-modal.visible {
            transform: translate(-50%, -50%) scale(1);
            opacity: 1;
            pointer-events: auto;
        }

        #hg-uid-checker-modal h2 {
            margin: 0 0 8px 0;
            font-size: 19px;
            font-weight: 600;
            letter-spacing: -0.022em;
        }

        #hg-uid-checker-modal p {
            margin: 0 0 20px 0;
            font-size: 15px;
            color: #86868b;
            line-height: 1.4;
        }

        #hg-uid-checker-modal .uid-display {
            font-size: 24px;
            font-weight: 700;
            margin-bottom: 24px;
            font-variant-numeric: tabular-nums;
            letter-spacing: 0.5px;
        }

        .hg-btn-group {
            display: flex;
            gap: 12px;
            justify-content: center;
        }

        .hg-btn {
            flex: 1;
            padding: 10px 16px;
            border-radius: 12px;
            font-size: 15px;
            font-weight: 600;
            cursor: pointer;
            border: none;
            transition: background-color 0.2s;
        }

        .hg-btn-primary {
            background-color: #0071e3;
            color: white;
        }

        .hg-btn-primary:hover {
            background-color: #0077ed;
        }

        .hg-btn-secondary {
            background-color: rgba(118, 118, 128, 0.12);
            color: #1d1d1f;
        }

        .hg-btn-secondary:hover {
            background-color: rgba(118, 118, 128, 0.24);
        }

        @media (prefers-color-scheme: dark) {
            #hg-uid-checker-modal {
                background: rgba(30, 30, 30, 0.8);
                color: #f5f5f7;
                box-shadow: 0 10px 40px rgba(0, 0, 0, 0.5);
            }
            #hg-uid-checker-modal p {
                color: #86868b;
            }
            .hg-btn-secondary {
                background-color: rgba(255, 255, 255, 0.1);
                color: #f5f5f7;
            }
            .hg-btn-secondary:hover {
                background-color: rgba(255, 255, 255, 0.18);
            }
        }
    `;

    // -------------------------------------------------------------------------
    // Logic
    // -------------------------------------------------------------------------

    let foundUID = null;

    function init() {
        injectStyles();
        createModal();
        interceptNetwork();
    }

    function injectStyles() {
        const style = document.createElement('style');
        style.textContent = HIG_STYLES;
        document.head.appendChild(style);
    }

    function createModal() {
        const modal = document.createElement('div');
        modal.id = 'hg-uid-checker-modal';
        modal.innerHTML = `
            <h2>终末地 UID 已找到</h2>
            <p>Endfield UID Found</p>
            <div class="uid-display" id="hg-uid-value">Loading...</div>
            <div class="hg-btn-group">
                <button class="hg-btn hg-btn-secondary" id="hg-btn-close">关闭</button>
                <button class="hg-btn hg-btn-primary" id="hg-btn-copy">复制 UID</button>
            </div>
        `;
        document.body.appendChild(modal);

        document.getElementById('hg-btn-close').addEventListener('click', hideModal);
        document.getElementById('hg-btn-copy').addEventListener('click', () => {
            if (foundUID) {
                GM_setClipboard(foundUID);
                const btn = document.getElementById('hg-btn-copy');
                const originalText = btn.textContent;
                btn.textContent = '已复制';
                setTimeout(() => btn.textContent = originalText, 1500);
            }
        });
    }

    function showModal(uid) {
        foundUID = uid;
        const modal = document.getElementById('hg-uid-checker-modal');
        const uidDisplay = document.getElementById('hg-uid-value');
        uidDisplay.textContent = uid;
        modal.classList.add('visible');
    }

    function hideModal() {
        const modal = document.getElementById('hg-uid-checker-modal');
        modal.classList.remove('visible');
    }

    function checkResponse(data) {
        try {
            // 尝试解析 JSON
            const json = typeof data === 'string' ? JSON.parse(data) : data;

            // 调试日志：打印解析后的数据预览，帮助排查结构
            console.log('[Endfield UID Checker] Response Data Preview:', JSON.stringify(json).slice(0, 500));

            // 递归搜索包含 "endfield" 的对象，并尝试提取 UID
            function searchForEndfield(obj) {
                if (!obj || typeof obj !== 'object') return null;

                // 1. 检查当前对象是否是目标对象
                // 这里的判断逻辑是：
                // a) 对象的某个属性值包含 "endfield" (忽略大小写)
                // b) 或者对象的某个属性名包含 "endfield" (忽略大小写)
                let isMatch = false;

                // 检查 Values
                const values = Object.values(obj);
                if (values.some(v => typeof v === 'string' && v.toLowerCase().includes('endfield'))) {
                    isMatch = true;
                }

                // 检查 Keys (有时候 key 本身就是标识，比如 "endfield": { ... })
                if (!isMatch) {
                    const keys = Object.keys(obj);
                    if (keys.some(k => k.toLowerCase().includes('endfield'))) {
                        isMatch = true;
                    }
                }

                if (isMatch) {
                    console.log('[Endfield UID Checker] Found potential match object:', obj);
                    // 尝试匹配常见的 UID 字段名
                    const uidFields = ['uid', 'uuid', 'id', 'roleId', 'characterId', 'role_id', 'char_id', 'code'];
                    for (const field of uidFields) {
                        if (obj[field] && (typeof obj[field] === 'string' || typeof obj[field] === 'number')) {
                             return obj[field];
                        }
                    }

                    // 特殊情况：Endfield 的结构是 { appCode: "endfield", bindingList: [{ uid: "..." }] }
                    if (obj.bindingList && Array.isArray(obj.bindingList) && obj.bindingList.length > 0) {
                        const firstBinding = obj.bindingList[0];
                        // 优先找 uid，也可以遍历 bindingList 里的每一项
                        if (firstBinding && (firstBinding.uid || firstBinding.id)) {
                            return firstBinding.uid || firstBinding.id;
                        }
                    }
                }

                // 2. 深度优先递归搜索
                for (const key in obj) {
                    if (Object.prototype.hasOwnProperty.call(obj, key)) {
                        // 防止循环引用导致栈溢出（虽然 JSON 通常没有循环引用）
                        const result = searchForEndfield(obj[key]);
                        if (result) return result;
                    }
                }
                return null;
            }

            const uid = searchForEndfield(json);
            if (uid) {
                console.log('[Endfield UID Checker] Found UID:', uid);
                showModal(uid);
            } else {
                console.log('[Endfield UID Checker] "endfield" keyword not found or no UID field associated.');
            }

        } catch (e) {
            console.error('[Endfield UID Checker] Error parsing JSON', e);
            // 打印原始数据以便调试
            console.log('[Endfield UID Checker] Raw Data:', data && data.slice ? data.slice(0, 200) : data);
        }
    }

    function interceptNetwork() {
        // Hook XMLHttpRequest
        const originalOpen = XMLHttpRequest.prototype.open;
        XMLHttpRequest.prototype.open = function(method, url) {
            this.addEventListener('load', function() {
                if (url.includes('binding_list') || url.includes('bindingList')) {
                    console.log('[Endfield UID Checker] Intercepted XHR:', url);
                    checkResponse(this.responseText);
                }
            });
            originalOpen.apply(this, arguments);
        };

        // Hook Fetch
        const originalFetch = window.fetch;
        window.fetch = async function(...args) {
            const response = await originalFetch.apply(this, args);
            const url = args[0] instanceof Request ? args[0].url : args[0];

            if (url && (url.includes('binding_list') || url.includes('bindingList'))) {
                console.log('[Endfield UID Checker] Intercepted Fetch:', url);
                const clone = response.clone();
                clone.text().then(checkResponse);
            }

            return response;
        };
    }

    // Wait for body to be ready for UI injection
    if (document.body) {
        init();
    } else {
        document.addEventListener('DOMContentLoaded', init);
    }

})();
