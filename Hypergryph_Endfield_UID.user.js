// ==UserScript==
// @name         鹰角网络终末地UID自动查询 (Hypergryph Endfield UID Checker)
// @namespace    http://tampermonkey.net/
// @version      1.1
// @description  自动在 user.hypergryph.com 查询并提示终末地 UID，采用 Apple HIG 风格 UI。
// @author       Mapleawaa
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
            width: 340px;
            padding: 32px;
            background: rgba(255, 255, 255, 0.85);
            backdrop-filter: saturate(180%) blur(20px);
            -webkit-backdrop-filter: saturate(180%) blur(20px);
            border-radius: 24px;
            box-shadow: 0 20px 60px rgba(0, 0, 0, 0.15);
            font-family: -apple-system, BlinkMacSystemFont, "SF Pro Display", "Segoe UI", Roboto, Helvetica, Arial, sans-serif;
            text-align: center;
            z-index: 99999;
            opacity: 0;
            transition: all 0.4s cubic-bezier(0.19, 1, 0.22, 1);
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
            font-size: 22px;
            font-weight: 700;
            letter-spacing: -0.022em;
        }

        #hg-uid-checker-modal .subtitle {
            margin: 0 0 24px 0;
            font-size: 15px;
            color: #86868b;
            line-height: 1.4;
        }

        .info-group {
            background: rgba(118, 118, 128, 0.08);
            border-radius: 16px;
            padding: 16px;
            margin-bottom: 24px;
            text-align: left;
        }

        .info-row {
            display: flex;
            justify-content: space-between;
            align-items: center;
            margin-bottom: 12px;
            font-size: 14px;
        }

        .info-row:last-child {
            margin-bottom: 0;
        }

        .info-label {
            color: #86868b;
            font-weight: 500;
        }

        .info-value {
            font-weight: 600;
            color: #1d1d1f;
            font-variant-numeric: tabular-nums;
        }

        .uid-large {
            font-size: 18px;
            color: #0071e3;
        }

        .hg-btn-group {
            display: flex;
            gap: 12px;
            justify-content: center;
        }

        .hg-btn {
            flex: 1;
            padding: 12px 16px;
            border-radius: 14px;
            font-size: 15px;
            font-weight: 600;
            cursor: pointer;
            border: none;
            transition: all 0.2s;
        }

        .hg-btn-primary {
            background-color: #0071e3;
            color: white;
        }

        .hg-btn-primary:hover {
            background-color: #0077ed;
            transform: scale(1.02);
        }

        .hg-btn-secondary {
            background-color: rgba(118, 118, 128, 0.12);
            color: #1d1d1f;
        }

        .hg-btn-secondary:hover {
            background-color: rgba(118, 118, 128, 0.18);
        }

        @media (prefers-color-scheme: dark) {
            #hg-uid-checker-modal {
                background: rgba(30, 30, 30, 0.8);
                color: #f5f5f7;
                box-shadow: 0 20px 60px rgba(0, 0, 0, 0.5);
            }
            #hg-uid-checker-modal .subtitle, .info-label {
                color: #98989d;
            }
            .info-group {
                background: rgba(255, 255, 255, 0.08);
            }
            .info-value {
                color: #f5f5f7;
            }
            .uid-large {
                color: #2997ff;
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

    let foundData = null;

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
            <p class="subtitle">Endfield UID Found</p>
            
            <div class="info-group">
                <div class="info-row">
                    <span class="info-label">UID</span>
                    <span class="info-value uid-large" id="hg-info-uid">--</span>
                </div>
                <div class="info-row">
                    <span class="info-label">渠道</span>
                    <span class="info-value" id="hg-info-channel">--</span>
                </div>
                <div class="info-row">
                    <span class="info-label">注册时间</span>
                    <span class="info-value" id="hg-info-time">--</span>
                </div>
            </div>

            <div class="hg-btn-group">
                <button class="hg-btn hg-btn-secondary" id="hg-btn-close">关闭</button>
                <button class="hg-btn hg-btn-primary" id="hg-btn-copy">复制 UID</button>
            </div>
        `;
        document.body.appendChild(modal);

        document.getElementById('hg-btn-close').addEventListener('click', hideModal);
        document.getElementById('hg-btn-copy').addEventListener('click', () => {
            if (foundData && foundData.uid) {
                GM_setClipboard(foundData.uid);
                const btn = document.getElementById('hg-btn-copy');
                const originalText = btn.textContent;
                btn.textContent = '已复制';
                setTimeout(() => btn.textContent = originalText, 1500);
            }
        });
    }

    function showModal(data) {
        foundData = data;
        const modal = document.getElementById('hg-uid-checker-modal');
        
        document.getElementById('hg-info-uid').textContent = data.uid || '未知';
        document.getElementById('hg-info-channel').textContent = data.channelName || '未知';
        
        if (data.registerTs) {
            // 时间戳通常是秒，需要乘以 1000 转毫秒
            const date = new Date(data.registerTs * 1000);
            document.getElementById('hg-info-time').textContent = date.toLocaleString();
        } else {
            document.getElementById('hg-info-time').textContent = '未知';
        }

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
            
            // 调试日志：打印解析后的数据预览
            console.log('[Endfield UID Checker] Response Data Preview:', JSON.stringify(json).slice(0, 500));

            // 递归搜索包含 "endfield" 的对象，并尝试提取信息
            function searchForEndfield(obj) {
                if (!obj || typeof obj !== 'object') return null;

                // 1. 检查当前对象是否是目标对象
                let isMatch = false;
                
                // 检查 Values
                const values = Object.values(obj);
                if (values.some(v => typeof v === 'string' && v.toLowerCase().includes('endfield'))) {
                    isMatch = true;
                }
                
                // 检查 Keys
                if (!isMatch) {
                    const keys = Object.keys(obj);
                    if (keys.some(k => k.toLowerCase().includes('endfield'))) {
                        isMatch = true;
                    }
                }

                if (isMatch) {
                    console.log('[Endfield UID Checker] Found potential match object:', obj);
                    
                    // 提取逻辑 1：结构为 { appCode: "endfield", bindingList: [...] }
                    if (obj.bindingList && Array.isArray(obj.bindingList) && obj.bindingList.length > 0) {
                        const firstBinding = obj.bindingList[0];
                        if (firstBinding && (firstBinding.uid || firstBinding.id)) {
                            return {
                                uid: firstBinding.uid || firstBinding.id,
                                channelName: firstBinding.channelName,
                                registerTs: firstBinding.registerTs
                            };
                        }
                    }

                    // 提取逻辑 2：直接在对象上找（备用）
                    const uidFields = ['uid', 'uuid', 'id', 'roleId', 'code'];
                    for (const field of uidFields) {
                        if (obj[field] && (typeof obj[field] === 'string' || typeof obj[field] === 'number')) {
                             return {
                                 uid: obj[field],
                                 channelName: obj.channelName,
                                 registerTs: obj.registerTs
                             };
                        }
                    }
                }

                // 2. 深度优先递归搜索
                for (const key in obj) {
                    if (Object.prototype.hasOwnProperty.call(obj, key)) {
                        const result = searchForEndfield(obj[key]);
                        if (result) return result;
                    }
                }
                return null;
            }

            const info = searchForEndfield(json);
            if (info) {
                console.log('[Endfield UID Checker] Found Info:', info);
                showModal(info);
            } else {
                console.log('[Endfield UID Checker] "endfield" keyword not found or no info associated.');
            }

        } catch (e) {
            console.error('[Endfield UID Checker] Error parsing JSON', e);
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
