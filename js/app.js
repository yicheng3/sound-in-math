/**
 * 音符中的數學 - 前端應用邏輯 (App.js)
 * 負責單元渲染、KaTeX 排版觸發、一鍵複製、導航切換與 Canvas 掛載
 */

document.addEventListener('DOMContentLoaded', () => {
  const sidebarNav = document.getElementById('sidebar-nav');
  const mainContent = document.getElementById('main-content');
  const sidebar = document.getElementById('sidebar');
  const btnToggleSidebar = document.getElementById('btn-toggle-sidebar');
  const sidebarOverlay = document.getElementById('sidebar-overlay');
  const btnCloseSidebar = document.getElementById('btn-close-sidebar');
  const toastMsg = document.getElementById('toast-msg');
  const btnBackToTop = document.getElementById('btn-back-to-top');

  let currentUnitId = "1-1";
  let toastTimer = null;

  // 進階挑戰預設展開狀態（支援網址 ?level=plus / ?level=basic 與側邊欄開關）
  function initAdvancedMode() {
    const params = new URLSearchParams(window.location.search);
    const urlLevel = params.get('level');
    if (urlLevel === 'plus') {
      try { localStorage.setItem('sound_math_level', 'plus'); } catch (e) {}
      return true;
    }
    if (urlLevel === 'basic') {
      try { localStorage.setItem('sound_math_level', 'basic'); } catch (e) {}
      return false;
    }
    try {
      return localStorage.getItem('sound_math_level') === 'plus';
    } catch (e) {
      return false;
    }
  }
  let showAdvancedMode = initAdvancedMode();

  // 實作任務勾選進度本機讀寫
  function getTaskProgress(unitId) {
    try {
      const raw = localStorage.getItem(`sound_math_tasks_${unitId}`);
      const parsed = raw ? JSON.parse(raw) : [];
      return Array.isArray(parsed) ? parsed : [];
    } catch (e) {
      return [];
    }
  }

  function saveTaskProgress(unitId, indices) {
    try {
      if (indices.length === 0) {
        localStorage.removeItem(`sound_math_tasks_${unitId}`);
      } else {
        localStorage.setItem(`sound_math_tasks_${unitId}`, JSON.stringify(indices));
      }
    } catch (e) { /* ignore storage errors */ }
  }

  function updateSidebarTaskBadge(unitId) {
    const badgeEl = document.getElementById(`nav-done-${unitId}`);
    const unit = COURSE_CONFIG.units[unitId];
    if (!badgeEl || !unit || !unit.tasks || !unit.tasks.length) return;
    const total = unit.tasks.length;
    const doneCount = getTaskProgress(unitId).filter(i => i >= 0 && i < total).length;
    if (doneCount === total) {
      badgeEl.textContent = '✓';
      badgeEl.className = 'unit-done-mark';
      badgeEl.title = `本單元 ${total} 項操作已完成`;
    } else if (doneCount > 0) {
      badgeEl.textContent = `${doneCount}/${total}`;
      badgeEl.className = 'unit-done-mark partial';
      badgeEl.title = `已完成 ${doneCount} / ${total} 項操作`;
    } else {
      badgeEl.textContent = '';
      badgeEl.className = 'unit-done-mark';
      badgeEl.title = '';
    }
  }

  // 行動版側邊欄抽屜開關邏輯
  function openMobileSidebar() {
    if (!sidebar) return;
    sidebar.classList.add('mobile-open');
    if (sidebarOverlay) sidebarOverlay.classList.add('active');
    document.body.style.overflow = 'hidden';
  }

  function closeMobileSidebar() {
    if (!sidebar) return;
    sidebar.classList.remove('mobile-open');
    if (sidebarOverlay) sidebarOverlay.classList.remove('active');
    document.body.style.overflow = '';
  }

  function toggleSidebar() {
    if (window.innerWidth <= 840) {
      if (sidebar.classList.contains('mobile-open')) {
        closeMobileSidebar();
      } else {
        openMobileSidebar();
      }
    } else {
      sidebar.classList.toggle('collapsed');
    }
  }

  // 主題切換邏輯 (預設淡雅淺色模式)
  const btnThemeToggle = document.getElementById('btn-theme-toggle');
  const themeIcon = document.getElementById('theme-icon');

  function initTheme() {
    const savedTheme = localStorage.getItem('sound_math_theme');
    if (savedTheme === 'dark') {
      document.body.classList.add('dark-mode');
      if (themeIcon) themeIcon.textContent = '☀️';
    } else {
      document.body.classList.remove('dark-mode');
      if (themeIcon) themeIcon.textContent = '🌙';
    }
  }

  if (btnThemeToggle) {
    btnThemeToggle.addEventListener('click', () => {
      document.body.classList.toggle('dark-mode');
      const isDark = document.body.classList.contains('dark-mode');
      localStorage.setItem('sound_math_theme', isDark ? 'dark' : 'light');
      if (themeIcon) themeIcon.textContent = isDark ? '☀️' : '🌙';
      showToast(isDark ? '已切換為深色模式' : '已切換為淺色模式');
    });
  }

  initTheme();

  // 全站預設大字模式（便於投影與舒適閱讀，無需手動切換開關）
  document.body.classList.add('large-font');

  // 1. 初始化側邊欄選單
  function initSidebar() {
    sidebarNav.innerHTML = '';

    // 側邊欄頂部：課程首頁按鈕
    const homeEl = document.createElement('div');
    homeEl.className = `sidebar-home-item ${currentUnitId === 'home' ? 'active' : ''}`;
    homeEl.id = 'nav-item-home';
    homeEl.innerHTML = `
      <span class="sidebar-home-text">課程首頁</span>
    `;
    homeEl.addEventListener('click', () => {
      switchUnit('home');
      if (window.innerWidth <= 840) {
        closeMobileSidebar();
      }
    });
    sidebarNav.appendChild(homeEl);

    // 側邊欄頂部：Desmos 範本總覽按鈕
    const templatesEl = document.createElement('div');
    templatesEl.className = `sidebar-home-item ${currentUnitId === 'templates' ? 'active' : ''}`;
    templatesEl.id = 'nav-item-templates';
    templatesEl.style.marginTop = '0.35rem';
    templatesEl.innerHTML = `
      <span class="sidebar-home-text">Desmos 範本總覽</span>
    `;
    templatesEl.addEventListener('click', () => {
      switchUnit('templates');
      if (window.innerWidth <= 840) {
        closeMobileSidebar();
      }
    });
    sidebarNav.appendChild(templatesEl);

    // 側邊欄頂部：Desmos 常用操作與錯誤排除按鈕
    const guideEl = document.createElement('div');
    guideEl.className = `sidebar-home-item ${currentUnitId === 'desmos-guide' ? 'active' : ''}`;
    guideEl.id = 'nav-item-desmos-guide';
    guideEl.style.marginTop = '0.35rem';
    guideEl.innerHTML = `
      <span class="sidebar-home-text">Desmos 常用操作</span>
    `;
    guideEl.addEventListener('click', () => {
      switchUnit('desmos-guide');
      if (window.innerWidth <= 840) {
        closeMobileSidebar();
      }
    });
    sidebarNav.appendChild(guideEl);

    const divider = document.createElement('div');
    divider.className = 'sidebar-nav-divider';
    sidebarNav.appendChild(divider);

    COURSE_CONFIG.modules.forEach((mod, modIdx) => {
      const groupEl = document.createElement('div');
      groupEl.className = `module-group ${modIdx === 0 ? 'open' : ''}`;
      groupEl.id = `group-${mod.id}`;

      // 模組折疊標題
      const headerEl = document.createElement('div');
      headerEl.className = 'module-header';
      headerEl.innerHTML = `
        <span class="module-header-title">${mod.title}</span>
        <span class="module-arrow">▶</span>
      `;
      headerEl.addEventListener('click', () => {
        groupEl.classList.toggle('open');
      });

      // 單元列表
      const listEl = document.createElement('ul');
      listEl.className = 'unit-list';

      mod.units.forEach(unitKey => {
        const unit = COURSE_CONFIG.units[unitKey];
        if (!unit) return;

        const itemEl = document.createElement('li');
        itemEl.className = `unit-item ${unitKey === currentUnitId ? 'active' : ''}`;
        itemEl.id = `nav-item-${unitKey}`;

        itemEl.innerHTML = `
          <div class="unit-item-row">
            <span class="unit-id">${unit.id}</span>
            <span class="unit-title">${unit.title}</span>
            <span class="unit-done-mark" id="nav-done-${unitKey}"></span>
          </div>
        `;

        itemEl.addEventListener('click', () => {
          switchUnit(unitKey);
          if (window.innerWidth <= 840) {
            closeMobileSidebar();
          }
        });

        listEl.appendChild(itemEl);
      });

      groupEl.appendChild(headerEl);
      groupEl.appendChild(listEl);
      sidebarNav.appendChild(groupEl);
    });

    // 初始化所有單元的任務進度標示
    Object.keys(COURSE_CONFIG.units).forEach(updateSidebarTaskBadge);

    // 側邊欄底部：強弱班雙層分流開關（預設收合進階挑戰；強校可切開或用 ?level=plus）
    const levelWrap = document.createElement('div');
    levelWrap.className = 'sidebar-level-wrap';
    levelWrap.innerHTML = `
      <label class="sidebar-level-toggle" for="toggle-advanced-mode">
        <span class="sidebar-level-label">預設展開進階挑戰</span>
        <input type="checkbox" id="toggle-advanced-mode" class="sidebar-level-checkbox" ${showAdvancedMode ? 'checked' : ''}>
      </label>
    `;
    sidebarNav.appendChild(levelWrap);

    const advToggle = levelWrap.querySelector('#toggle-advanced-mode');
    if (advToggle) {
      advToggle.addEventListener('change', (e) => {
        showAdvancedMode = e.target.checked;
        try {
          localStorage.setItem('sound_math_level', showAdvancedMode ? 'plus' : 'basic');
        } catch (err) {}
        document.querySelectorAll('.think-advanced-box').forEach(box => {
          box.open = showAdvancedMode;
        });
        showToast(showAdvancedMode ? '已切換為預設展開進階挑戰' : '已切換為預設收合進階挑戰');
      });
    }
  }

  // 2. 簡易 Markdown 轉換器（支援段落、條列、區塊引用、加粗、HTML 與 KaTeX 數學區塊保護）
  function parseInlineMarkdown(text) {
    if (!text) return '';
    let str = text;
    // 1. 抽取並保護數學公式 $...$ 與 $$...$$（避免公式中的 *、_ 或代碼符號被干擾）
    const mathTokens = [];
    str = str.replace(/\$\$([\s\S]*?)\$\$|\$([^$\n]+?)\$/g, (match) => {
      const token = `@@MATH_INLINE_${mathTokens.length}@@`;
      mathTokens.push(match);
      return token;
    });
    // 2. 加粗 **text**
    str = str.replace(/\*\*(.*?)\*\*/g, '<strong>$1</strong>');
    // 3. 反引號 `code`
    str = str.replace(/`([^`]+)`/g, '<code>$1</code>');
    // 4. 斜體 *text*
    str = str.replace(/(^|[^*])\*([^*\n]+?)\*([^*]|$)/g, '$1<em>$2</em>$3');
    // 5. 還原數學公式
    mathTokens.forEach((m, idx) => {
      str = str.replace(`@@MATH_INLINE_${idx}@@`, () => m);
    });
    return str;
  }

  function parseMarkdown(mdText) {
    if (!mdText) return '';
    let text = mdText.trim();

    // 1. 抽取並保護 HTML 區塊（例如 <iframe>, <div class="...">...</div>, <svg>...</svg>）
    const htmlBlocks = [];
    text = text.replace(/<(div|iframe|svg|table)[\s\S]*?<\/\1>/gi, (match) => {
      const token = `@@HTML_BLOCK_${htmlBlocks.length}@@`;
      htmlBlocks.push(match);
      return token;
    });

    // 2. 抽取並保護 display math: $$[\s\S]*?$$
    const displayMathBlocks = [];
    text = text.replace(/\$\$([\s\S]*?)\$\$/g, (match, formula) => {
      const token = `@@DISPLAY_MATH_${displayMathBlocks.length}@@`;
      displayMathBlocks.push(`<div class="math-display">$$${formula.trim()}$$</div>`);
      return token;
    });

    // 2.5 抽取並保護 inline math: $...$（避免公式中的 * 或反引號被 Markdown 語法干擾）
    const inlineMathBlocks = [];
    text = text.replace(/\$([^$\n]+?)\$/g, (match) => {
      const token = `@@INLINEMATH${inlineMathBlocks.length}@@`;
      inlineMathBlocks.push(match);
      return token;
    });

    // 3. 處理區塊引用 > ... (支援連續多行引用合併)
    text = text.replace(/(?:^|\n)(?:>[ \t]?(.*)(?:\n|$))+/g, (match) => {
      const lines = match.trim().split('\n').map(l => l.replace(/^>[ \t]?/, ''));
      return `\n<blockquote>${lines.join('<br>')}</blockquote>\n`;
    });

    // 4. 處理行內樣式與標題
    // 標題 ### 與 ####
    text = text.replace(/^####[ \t]+(.*)$/gm, '<h4 class="md-h4">$1</h4>');
    text = text.replace(/^###[ \t]+(.*)$/gm, '<h3 class="md-h3">$1</h3>');
    // 加粗 **text**
    text = text.replace(/\*\*(.*?)\*\*/g, '<strong>$1</strong>');
    // 斜體 *text* (避免影響公式中的符號，先過濾加粗後再轉換)
    text = text.replace(/(^|[^*])\*([^*\n]+?)\*([^*]|$)/g, '$1<em>$2</em>$3');
    // 反引號 `code`
    text = text.replace(/`([^`]+)`/g, '<code>$1</code>');

    // 5. 段落與清單處理
    const lines = text.split('\n');
    let inList = false;
    let listType = '';
    let result = [];

    lines.forEach(line => {
      const trimmed = line.trim();
      if (!trimmed) {
        if (inList) {
          result.push(`</${listType}>`);
          inList = false;
        }
        return;
      }

      // 水平分隔線 (--- 或 ***)
      if (trimmed === '---' || trimmed === '***') {
        if (inList) {
          result.push(`</${listType}>`);
          inList = false;
        }
        result.push('<hr class="card-divider">');
        return;
      }

      // 若遇到已抽取保護之區塊（HTML 或 Display Math）或 blockquote 或 hr 或標題
      if (trimmed.startsWith('@@HTML_BLOCK_') || trimmed.startsWith('@@DISPLAY_MATH_') || trimmed.startsWith('<blockquote>') || trimmed.startsWith('<div') || trimmed.startsWith('<hr') || trimmed.startsWith('<h3') || trimmed.startsWith('<h4')) {
        if (inList) {
          result.push(`</${listType}>`);
          inList = false;
        }
        result.push(trimmed);
        return;
      }

      // 清單內的縮排延續行（支援子項目與 Tab 縮排解釋，防止中斷 ol 計數）
      if (inList && /^[ \t]+/.test(line)) {
        const subContent = trimmed.replace(/^[-*•]\s+/, '');
        const lastIdx = result.length - 1;
        if (result.length > 0 && result[lastIdx].endsWith('</li>')) {
          if (trimmed.startsWith('-') || trimmed.startsWith('*') || trimmed.startsWith('•')) {
            if (result[lastIdx].includes('<ul class="list-sub-desc">')) {
              result[lastIdx] = result[lastIdx].replace('</ul></li>', `<li>${subContent}</li></ul></li>`);
            } else {
              result[lastIdx] = result[lastIdx].slice(0, -5) + `<ul class="list-sub-desc"><li>${subContent}</li></ul></li>`;
            }
          } else {
            result[lastIdx] = result[lastIdx].slice(0, -5) + `<div class="list-sub-indent">${trimmed}</div></li>`;
          }
        } else {
          result.push(`<p>${trimmed}</p>`);
        }
        return;
      }

      // 頂層無序清單 (- 或 * 或 •)
      if (/^[-*•]\s+(.*)/.test(trimmed)) {
        if (!inList || listType !== 'ul') {
          if (inList) result.push(`</${listType}>`);
          result.push('<ul>');
          inList = true;
          listType = 'ul';
        }
        result.push(`<li>${trimmed.replace(/^[-*•]\s+/, '')}</li>`);
      }
      // 頂層有序清單 (1. 2. 等)
      else if (/^\d+\.\s+(.*)/.test(trimmed)) {
        if (!inList || listType !== 'ol') {
          if (inList) result.push(`</${listType}>`);
          result.push('<ol>');
          inList = true;
          listType = 'ol';
        }
        result.push(`<li>${trimmed.replace(/^\d+\.\s+/, '')}</li>`);
      }
      // 一般段落
      else {
        if (inList) {
          result.push(`</${listType}>`);
          inList = false;
        }
        result.push(`<p>${trimmed}</p>`);
      }
    });

    if (inList) {
      result.push(`</${listType}>`);
    }

    let outputHtml = result.join('\n');

    // 6. 還原 inline math 與 display math 區塊（使用函數回傳避免 $$ 被 String.replace 吃掉）
    inlineMathBlocks.forEach((mathStr, idx) => {
      outputHtml = outputHtml.replace(`@@INLINEMATH${idx}@@`, () => mathStr);
    });

    displayMathBlocks.forEach((block, idx) => {
      outputHtml = outputHtml.replace(`@@DISPLAY_MATH_${idx}@@`, () => block);
    });

    // 7. 還原 HTML 區塊
    htmlBlocks.forEach((block, idx) => {
      outputHtml = outputHtml.replace(`@@HTML_BLOCK_${idx}@@`, () => block);
    });

    return outputHtml;
  }

  // 2.2 KaTeX 全域渲染調度器（偵測 MathML Core 以套用 Lete Sans Math，不支援時自動退回 KaTeX HTML）
  let _mathmlCoreSupported = null;
  function supportsMathMLCore() {
    if (_mathmlCoreSupported !== null) return _mathmlCoreSupported;
    try {
      const probe = document.createElement('div');
      probe.style.cssText = 'position:absolute;top:-9999px;left:-9999px;visibility:hidden;pointer-events:none;';
      probe.innerHTML = '<math xmlns="http://www.w3.org/1998/Math/MathML"><mspace height="23px" width="77px"></mspace></math>';
      document.body.appendChild(probe);
      const mspace = probe.firstElementChild && probe.firstElementChild.firstElementChild;
      const rect = mspace ? mspace.getBoundingClientRect() : null;
      document.body.removeChild(probe);
      _mathmlCoreSupported = !!(rect && Math.abs(rect.height - 23) <= 1.5 && Math.abs(rect.width - 77) <= 1.5);
    } catch (e) {
      _mathmlCoreSupported = false;
    }
    if (_mathmlCoreSupported) {
      document.documentElement.classList.add('mathml-custom');
    }
    return _mathmlCoreSupported;
  }

  function triggerMathRender(targetElement) {
    const el = targetElement || document.getElementById('main-content');
    if (!el) return;

    const useMathML = supportsMathMLCore();

    function render() {
      if (typeof window.renderMathInElement === 'function') {
        window.renderMathInElement(el, {
          delimiters: [
            { left: '$$', right: '$$', display: true },
            { left: '$', right: '$', display: false },
            { left: '\\(', right: '\\)', display: false },
            { left: '\\[', right: '\\]', display: true }
          ],
          output: useMathML ? 'mathml' : 'htmlAndMathml',
          throwOnError: false
        });
        return true;
      }
      return false;
    }

    if (!render()) {
      let retries = 0;
      const interval = setInterval(() => {
        retries++;
        if (render() || retries > 50) {
          clearInterval(interval);
        }
      }, 50);
      window.addEventListener('load', render, { once: true });
    }
  }

  // 2.4 渲染新版「想一想」互動卡片（無交作業外殼，支援 explore / predict / check / lab 與基礎・進階分流）
  function renderThinkItem(unitId, item, idx, tier) {
    const prefixKey = `${unitId}-${tier}-${item.id}`;
    const widgetsHtml = (item.widgets || []).map((w, wIdx) => {
      const wid = `${prefixKey}-w${wIdx}`;
      if (w.kind === 'record') {
        const widthClass = `think-w-${w.width || 'sm'}`;
        return `
          <div class="think-widget think-widget-record">
            <label class="think-inline-field" for="${wid}">
              ${w.prefix ? `<span class="think-inline-text">${parseInlineMarkdown(w.prefix)}</span>` : ''}
              <input type="text" id="${wid}" class="think-record-input ${widthClass}" data-think-save="${item.id}_${w.id || wIdx}" placeholder="${escapeHtml(w.placeholder || '')}" aria-label="${escapeHtml(w.ariaLabel || item.title || '個人紀錄')}">
              ${w.suffix ? `<span class="think-inline-text">${parseInlineMarkdown(w.suffix)}</span>` : ''}
            </label>
          </div>
        `;
      }

      if (w.kind === 'choice') {
        const isPredict = w.mode === 'predict';
        const hasCorrect = typeof w.correct === 'number';
        return `
          <div class="think-widget think-widget-choice" data-choice-id="${wid}" data-correct="${hasCorrect ? w.correct : ''}" data-mode="${isPredict ? 'predict' : 'instant'}" data-save-key="${item.id}_${w.id || wIdx}">
            ${w.label ? `<div class="think-sub-label">${parseInlineMarkdown(w.label)}</div>` : ''}
            <div class="think-pill-group" role="group" aria-label="${escapeHtml(w.ariaLabel || w.label || item.title || '選項')}">
              ${(w.options || []).map((opt, oIdx) => `
                <button type="button" class="think-pill" data-opt-idx="${oIdx}" aria-pressed="false">${parseInlineMarkdown(opt)}</button>
              `).join('')}
            </div>
            ${isPredict && hasCorrect ? `
              <div class="think-predict-actions" hidden>
                <button type="button" class="btn-think-reveal">驗證完畢，核對猜測</button>
              </div>
            ` : ''}
            <div class="think-feedback" aria-live="polite"></div>
          </div>
        `;
      }

      if (w.kind === 'blanks') {
        const layout = w.layout || 'rows';
        const itemsHtml = (w.items || []).map((b, bIdx) => {
          const bid = `${wid}-b${bIdx}`;
          const widthClass = `think-w-${b.width || 'sm'}`;
          return `
            <label class="think-blank-unit" for="${bid}">
              ${b.prefix ? `<span class="think-inline-text">${parseInlineMarkdown(b.prefix)}</span>` : ''}
              <input type="text" id="${bid}" class="think-blank-input ${widthClass}"
                data-think-save="${item.id}_${b.id || `${wIdx}_${bIdx}`}"
                data-expected="${escapeHtml(b.expected || '')}"
                data-match-mode="${escapeHtml(b.matchMode || '')}"
                data-tolerance="${b.tolerance !== undefined ? escapeHtml(String(b.tolerance)) : ''}"
                placeholder="${escapeHtml(b.placeholder || '')}"
                aria-label="${escapeHtml(b.ariaLabel || b.prefix || '填空')}"
                aria-invalid="false">
              ${b.suffix ? `<span class="think-inline-text">${parseInlineMarkdown(b.suffix)}</span>` : ''}
            </label>
          `;
        }).join('');

        return `
          <div class="think-widget think-widget-blanks" data-blanks-id="${wid}">
            ${w.label ? `<div class="think-sub-label">${parseInlineMarkdown(w.label)}</div>` : ''}
            <div class="think-blanks-wrap think-layout-${layout}">
              ${w.leadText ? `<span class="think-inline-text think-lead-text">${parseInlineMarkdown(w.leadText)}</span>` : ''}
              ${itemsHtml}
            </div>
            <div class="think-blanks-action">
              <button type="button" class="btn-think-check">對答案</button>
              <span class="think-feedback" aria-live="polite"></span>
            </div>
          </div>
        `;
      }

      return '';
    }).join('');

    const badgeText = tier === 'advanced' ? `進階 ${idx + 1}` : `${idx + 1}`;
    return `
      <article class="think-item ${tier === 'advanced' ? 'think-item-adv' : ''}" id="think-item-${prefixKey}">
        <div class="think-item-head">
          <span class="think-num ${tier === 'advanced' ? 'think-num-adv' : ''}">${badgeText}</span>
          ${item.title ? `<h3 class="think-item-title">${parseInlineMarkdown(item.title)}</h3>` : ''}
        </div>
        ${item.prompt ? `<div class="think-prompt">${parseMarkdown(item.prompt)}</div>` : ''}
        ${widgetsHtml}
        ${item.audioCheck ? `
          <div class="think-audio-check">
            <span class="think-audio-tag">確認點</span>
            <div class="think-audio-text">${parseInlineMarkdown(item.audioCheck)}</div>
          </div>
        ` : ''}
        ${(item.hint || item.explain) ? `
          <div class="think-folds">
            ${item.hint ? `
              <details class="think-fold think-fold-hint">
                <summary class="think-fold-summary">${escapeHtml(item.hintLabel || '需要提示？')}</summary>
                <div class="think-fold-body">${parseMarkdown(item.hint)}</div>
              </details>
            ` : ''}
            ${item.explain ? `
              <details class="think-fold think-fold-explain">
                <summary class="think-fold-summary">${escapeHtml(item.explainLabel || '看說明')}</summary>
                <div class="think-fold-body">${parseMarkdown(item.explain)}</div>
              </details>
            ` : ''}
          </div>
        ` : ''}
      </article>
    `;
  }

  function renderThinkCard(unit, unitId) {
    if (!unit.think) return '';
    const safeUid = String(unitId || unit.id).replace(/\s+/g, '-');
    const think = unit.think;
    const basicItems = think.basic || [];
    const advItems = think.advanced || [];
    if (basicItems.length === 0 && advItems.length === 0) return '';

    const basicHtml = basicItems.map((item, idx) => renderThinkItem(safeUid, item, idx, 'basic')).join('');
    const advHtml = advItems.length > 0 ? `
      <details class="think-advanced-box" id="think-adv-${safeUid}" ${showAdvancedMode ? 'open' : ''}>
        <summary class="think-advanced-summary">
          <span class="think-advanced-title">延伸挑戰（進階）</span>
          <span class="think-advanced-count">${advItems.length} 題</span>
        </summary>
        <div class="think-advanced-body">
          ${advItems.map((item, idx) => renderThinkItem(safeUid, item, idx, 'advanced')).join('')}
        </div>
      </details>
    ` : '';

    return `
      <section class="teaching-card think-card" id="think-${safeUid}">
        <div class="card-header think-card-header">
          <h2 class="card-title">${escapeHtml(think.title || '想一想')}</h2>
        </div>
        <div class="card-body">
          <div class="think-basic-list">${basicHtml}</div>
          ${advHtml}
        </div>
      </section>
    `;
  }

  function initThinkCard(unit, unitId) {
    if (!unit.think) return;
    const safeUid = String(unitId || unit.id).replace(/\s+/g, '-');
    const card = document.getElementById(`think-${safeUid}`);
    if (!card) return;

    const storageKey = `sound_math_think_${safeUid}`;
    let saved = {};
    try {
      saved = JSON.parse(localStorage.getItem(storageKey) || '{}');
    } catch (e) {
      saved = {};
    }
    const persist = () => {
      try { localStorage.setItem(storageKey, JSON.stringify(saved)); } catch (e) {}
    };

    // 1. 恢復並監聽個人紀錄與填空輸入
    card.querySelectorAll('input[data-think-save]').forEach(inp => {
      const k = inp.dataset.thinkSave;
      if (saved[k] !== undefined && saved[k] !== null) {
        inp.value = saved[k];
      }
      inp.addEventListener('input', () => {
        saved[k] = inp.value;
        persist();
        if (inp.classList.contains('think-blank-input')) {
          inp.classList.remove('is-correct', 'is-wrong');
          inp.setAttribute('aria-invalid', 'false');
        }
      });
    });

    // 2. 寬容答案比對工具（支援分數/空白/大小寫/序列/小數誤差）
    function normalizeSeq(str) {
      return (str || '')
        .trim()
        .toLowerCase()
        .replace(/[\s,，、:：;；|\-]+/g, ' ')
        .trim();
    }

    function normalizeToken(str) {
      return (str || '')
        .trim()
        .toLowerCase()
        .replace(/\s+/g, '')
        .replace(/／/g, '/');
    }

    function parseNumericValue(str) {
      const clean = normalizeToken(str);
      if (/^-?\d+(\.\d+)?$/.test(clean)) return Number(clean);
      const frac = clean.match(/^(-?\d+)\/(\d+)$/);
      if (frac && Number(frac[2]) !== 0) return Number(frac[1]) / Number(frac[2]);
      return null;
    }

    function isBlankMatch(inp) {
      const rawUser = inp.value.trim();
      const rawExpected = (inp.dataset.expected || '').trim();
      if (!rawUser || !rawExpected) return false;
      const mode = inp.dataset.matchMode || '';
      const tol = inp.dataset.tolerance ? Number(inp.dataset.tolerance) : null;
      const allowed = rawExpected.split('|').map(s => s.trim()).filter(Boolean);

      return allowed.some(exp => {
        if (mode === 'sequence') {
          return normalizeSeq(rawUser) === normalizeSeq(exp);
        }
        if (normalizeToken(rawUser) === normalizeToken(exp)) return true;
        if (tol !== null && !Number.isNaN(tol)) {
          const uNum = parseNumericValue(rawUser);
          const eNum = parseNumericValue(exp);
          if (uNum !== null && eNum !== null && Math.abs(uNum - eNum) <= tol) {
            return true;
          }
        }
        return false;
      });
    }

    // 3. 綁定填空組核對按鈕與 Enter 鍵
    card.querySelectorAll('.think-widget-blanks').forEach(group => {
      const inputs = Array.from(group.querySelectorAll('.think-blank-input'));
      const checkBtn = group.querySelector('.btn-think-check');
      const feedback = group.querySelector('.think-feedback');

      function runCheck() {
        const emptyCount = inputs.filter(i => !i.value.trim()).length;
        if (emptyCount === inputs.length) {
          feedback.className = 'think-feedback is-warn';
          feedback.textContent = '先填入內容再對答案。';
          return;
        }
        let wrongCount = 0;
        inputs.forEach(inp => {
          const ok = isBlankMatch(inp);
          inp.classList.toggle('is-correct', ok);
          inp.classList.toggle('is-wrong', !ok);
          inp.setAttribute('aria-invalid', ok ? 'false' : 'true');
          if (!ok) wrongCount++;
        });
        if (wrongCount === 0) {
          feedback.className = 'think-feedback is-correct';
          feedback.textContent = inputs.length === 1 ? '✓ 答對了' : `✓ 全部 ${inputs.length} 格都答對了`;
        } else {
          feedback.className = 'think-feedback is-warn';
          feedback.textContent = inputs.length === 1
            ? '不太一樣，再檢查一下或點開下方提示／說明。'
            : `有 ${wrongCount} 格不太一樣，再檢查一下標記的格子。`;
        }
      }

      if (checkBtn) checkBtn.addEventListener('click', runCheck);
      inputs.forEach(inp => {
        inp.addEventListener('keydown', (e) => {
          if (e.key === 'Enter') {
            e.preventDefault();
            runCheck();
          }
        });
      });
    });

    // 4. 綁定 1 秒點選膠囊（instant 即時核對 / predict 先鎖定猜測再核對）
    card.querySelectorAll('.think-widget-choice').forEach(widget => {
      const pills = Array.from(widget.querySelectorAll('.think-pill'));
      const feedback = widget.querySelector('.think-feedback');
      const predictActions = widget.querySelector('.think-predict-actions');
      const revealBtn = widget.querySelector('.btn-think-reveal');
      const mode = widget.dataset.mode || 'instant';
      const correctStr = widget.dataset.correct;
      const hasCorrect = correctStr !== '';
      const correctIdx = hasCorrect ? Number(correctStr) : -1;
      const saveKey = widget.dataset.saveKey;
      let chosenIdx = saved[saveKey] !== undefined ? Number(saved[saveKey]) : -1;
      let revealed = false;

      function applyChoiceState() {
        pills.forEach((p, idx) => {
          const isPicked = idx === chosenIdx;
          p.setAttribute('aria-pressed', isPicked ? 'true' : 'false');
          p.classList.toggle('is-selected', isPicked);
          p.classList.remove('is-correct', 'is-wrong');
          if (hasCorrect && (mode === 'instant' || revealed)) {
            if (isPicked) {
              p.classList.add(idx === correctIdx ? 'is-correct' : 'is-wrong');
            } else if (revealed && idx === correctIdx) {
              p.classList.add('is-correct');
            }
          }
        });

        if (chosenIdx < 0) return;

        if (mode === 'predict' && !revealed && hasCorrect) {
          if (predictActions) predictActions.hidden = false;
          feedback.className = 'think-feedback is-neutral';
          feedback.textContent = '已記下你的猜測，去 Desmos 實際聽聽看再核對。';
        } else if (hasCorrect) {
          if (predictActions) predictActions.hidden = true;
          if (chosenIdx === correctIdx) {
            feedback.className = 'think-feedback is-correct';
            feedback.textContent = '✓ 答對了';
          } else {
            feedback.className = 'think-feedback is-warn';
            feedback.textContent = '跟實際結果不太一樣，再想一下或點開下方說明看看。';
          }
        }
      }

      if (chosenIdx >= 0 && chosenIdx < pills.length) {
        applyChoiceState();
      }

      pills.forEach((pill, idx) => {
        pill.addEventListener('click', () => {
          chosenIdx = idx;
          saved[saveKey] = idx;
          persist();
          applyChoiceState();
        });
      });

      if (revealBtn) {
        revealBtn.addEventListener('click', () => {
          revealed = true;
          applyChoiceState();
        });
      }
    });
  }

  // 2.5 渲染隨堂線上互動學習單（保留供尚未改版的單元向下相容）
  function renderWorksheet(unit) {
    if (!unit.worksheet || !unit.worksheet.questions || unit.worksheet.questions.length === 0) {
      return '';
    }

    const ws = unit.worksheet;
    const questionsHtml = ws.questions.map((q, qIdx) => {
      let inputFieldHtml = '';

      if (q.type === 'radio' && q.options) {
        inputFieldHtml = `
          <div class="ws-options-list">
            ${q.options.map((opt, oIdx) => `
              <label class="ws-option-label" for="ws-opt-${unit.id}-${q.id}-${oIdx}">
                <input type="radio" name="ws-ans-${unit.id}-${q.id}" id="ws-opt-${unit.id}-${q.id}-${oIdx}" value="${escapeHtml(opt)}" class="ws-radio-input" data-qid="${q.id}">
                <span class="ws-option-text">${parseInlineMarkdown(opt)}</span>
              </label>
            `).join('')}
          </div>
        `;
      } else if (q.type === 'textarea') {
        inputFieldHtml = `
          <div class="ws-input-container">
            <textarea class="ws-textarea-input" id="ws-ans-${unit.id}-${q.id}" data-qid="${q.id}" rows="3" placeholder="${escapeHtml(q.placeholder || '寫下你聽到的聲音變化和想法...')}"></textarea>
          </div>
        `;
      } else {
        // text or fill
        inputFieldHtml = `
          <div class="ws-input-container">
            <div class="ws-input-row">
              <input type="text" class="ws-text-input" id="ws-ans-${unit.id}-${q.id}" data-qid="${q.id}" placeholder="${escapeHtml(q.placeholder || '請輸入作答內容...')}" data-expected="${escapeHtml(q.expected || '')}">
              ${q.expected ? `
                <button type="button" class="btn-ws-check" data-target="ws-ans-${unit.id}-${q.id}" data-res="ws-res-${unit.id}-${q.id}">核對答案</button>
                <span class="ws-check-result" id="ws-res-${unit.id}-${q.id}"></span>
              ` : ''}
            </div>
          </div>
        `;
      }

      return `
        <div class="ws-question-item" id="ws-item-${unit.id}-${q.id}">
          <div class="ws-q-prompt">
            <span class="ws-q-num">第 ${qIdx + 1} 題</span>
            <div class="ws-q-text">${parseMarkdown(q.prompt)}</div>
          </div>
          ${inputFieldHtml}
          ${q.solution ? `
            <details class="ws-solution-details">
              <summary class="ws-solution-summary">查看參考解析</summary>
              <div class="ws-solution-content">${parseMarkdown(q.solution)}</div>
            </details>
          ` : ''}
        </div>
      `;
    }).join('');

    return `
      <section class="teaching-card worksheet-card" id="worksheet-${unit.id}">
        <div class="card-header worksheet-header">
          <div class="worksheet-title-group">
            <h2 class="card-title">${escapeHtml(ws.title || '課堂學習單')}</h2>
            <span class="badge ws-badge">線上作答</span>
          </div>
          <div class="ws-save-status" id="ws-save-status-${unit.id}">
            <span class="save-text">已自動暫存</span>
          </div>
        </div>

        <div class="card-body">
          <!-- 題目區塊 -->
          <div class="ws-questions-container">
            ${questionsHtml}
          </div>

          <!-- 個人 Desmos 實驗存檔連結 (僅在指定需要繳交存檔的單元顯示) -->
          ${ws.requireDesmosLink ? `
            <div class="ws-desmos-share-box">
              <div class="ws-desmos-share-title">貼上你的 Desmos 作品連結</div>
              <p class="ws-desmos-share-desc">
                在 Desmos 右上角按「儲存（Save）」，再點分享按鈕複製網址貼在下面：
              </p>
              <input type="url" class="ws-text-input ws-desmos-input" id="ws-desmos-link-${unit.id}" placeholder="https://www.desmos.com/calculator/..." data-qid="desmos_link">
            </div>
          ` : ''}

          <!-- 底部功能按鈕 -->
          <div class="ws-toolbar">
            <button type="button" class="btn-ws-copy" id="btn-ws-copy-${unit.id}">
              <span>複製全部作答內容（貼到 Google 表單或 Classroom 繳交）</span>
            </button>
            <button type="button" class="btn-ws-reset" id="btn-ws-reset-${unit.id}">
              <span>清空本單元重填</span>
            </button>
          </div>
        </div>
      </section>
    `;
  }

  // 2.6 初始化學習單事件監聽與本機存取
  function initWorksheet(unit) {
    if (!unit.worksheet) return;

    const unitAnswersKey = `sound_math_answers_${unit.id}`;

    // 載入並綁定作答紀錄
    let answers = {};
    try {
      answers = JSON.parse(localStorage.getItem(unitAnswersKey) || '{}');
    } catch (e) {
      answers = {};
    }

    const saveStatusEl = document.getElementById(`ws-save-status-${unit.id}`);
    function saveAnswers() {
      localStorage.setItem(unitAnswersKey, JSON.stringify(answers));
      if (saveStatusEl) {
        saveStatusEl.style.opacity = '0.4';
        setTimeout(() => {
          saveStatusEl.style.opacity = '1';
        }, 150);
      }
    }

    // 恢復已填寫的作答
    if (unit.worksheet.questions) {
      unit.worksheet.questions.forEach(q => {
        const val = answers[q.id];
        if (val !== undefined && val !== null) {
          if (q.type === 'radio') {
            const radios = document.querySelectorAll(`input[name="ws-ans-${unit.id}-${q.id}"]`);
            radios.forEach(r => {
              if (r.value === val) r.checked = true;
            });
          } else {
            const field = document.getElementById(`ws-ans-${unit.id}-${q.id}`);
            if (field) field.value = val;
          }
        }
      });
    }

    // 恢復 Desmos 作品存檔連結
    if (answers['desmos_link']) {
      const desmosInput = document.getElementById(`ws-desmos-link-${unit.id}`);
      if (desmosInput) desmosInput.value = answers['desmos_link'];
    }

    // 監聽單選題變更
    const allRadios = document.querySelectorAll(`#worksheet-${unit.id} .ws-radio-input`);
    allRadios.forEach(radio => {
      radio.addEventListener('change', (e) => {
        const qid = e.target.dataset.qid;
        if (qid) {
          answers[qid] = e.target.value;
          saveAnswers();
        }
      });
    });

    // 監聽文字輸入與長文
    const textFields = document.querySelectorAll(`#worksheet-${unit.id} .ws-text-input, #worksheet-${unit.id} .ws-textarea-input`);
    textFields.forEach(field => {
      field.addEventListener('input', (e) => {
        const qid = e.target.dataset.qid;
        if (qid) {
          answers[qid] = e.target.value;
          saveAnswers();
        }
      });
    });

    // 監聽 Desmos 作品連結輸入
    const desmosInput = document.getElementById(`ws-desmos-link-${unit.id}`);
    if (desmosInput) {
      desmosInput.addEventListener('input', (e) => {
        answers['desmos_link'] = e.target.value.trim();
        saveAnswers();
      });
    }

    // 共用答案核對函式（支援常見分隔符與空白正規化，並避免單字元誤判）
    function normalizeListSeparators(str) {
      return (str || '')
        .trim()
        .toLowerCase()
        .replace(/\s*\/\s*/g, '/')
        .replace(/[\s,，、:：;；<＜]+/g, ',')
        .replace(/^,+|,+$/g, '');
    }

    function isWorksheetAnswerMatch(rawExpected, rawUserInput) {
      const userVal = (rawUserInput || '').trim().toLowerCase().replace(/\s+/g, '');
      const userNorm = normalizeListSeparators(rawUserInput);
      if (!userVal || !rawExpected) return false;
      const allowed = rawExpected.toLowerCase().split('|').map(s => s.trim()).filter(Boolean);
      return allowed.some(rawAns => {
        const ans = rawAns.replace(/\s+/g, '');
        if (userVal === ans) return true;
        if (ans.includes(',')) {
          const ansNorm = normalizeListSeparators(rawAns);
          if (userNorm === ansNorm) return true;
        }
        // 純整數答案需檢查數字邊界，避免填 "14" 誤中 "1"
        if (/^-?\d+$/.test(ans)) {
          const escaped = ans.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
          const boundaryRegex = new RegExp(`(?:^|[^0-9-])${escaped}(?:$|[^0-9])`);
          return boundaryRegex.test(userVal);
        }
        return !ans.includes(',') && userVal.includes(ans);
      });
    }

    // 監聽核對答案按鈕
    const checkBtns = document.querySelectorAll(`#worksheet-${unit.id} .btn-ws-check`);
    checkBtns.forEach(btn => {
      btn.addEventListener('click', (e) => {
        const targetId = e.currentTarget.dataset.target;
        const resId = e.currentTarget.dataset.res;
        const inputEl = document.getElementById(targetId);
        const resEl = document.getElementById(resId);
        if (!inputEl || !resEl) return;

        const userVal = inputEl.value.trim();
        const rawExpected = (inputEl.dataset.expected || '').trim();

        if (!userVal) {
          resEl.className = 'ws-check-result try-again';
          resEl.textContent = '請先輸入作答內容再核對喔！';
          return;
        }

        if (isWorksheetAnswerMatch(rawExpected, userVal)) {
          resEl.className = 'ws-check-result correct';
          resEl.textContent = '✅ 完全正確！';
        } else {
          resEl.className = 'ws-check-result try-again';
          resEl.textContent = '💡 答案不太一樣，再檢查一下，或點開下面解析看看。';
        }
      });
    });

    // 一鍵複製完整作答報告按鈕
    const btnCopy = document.getElementById(`btn-ws-copy-${unit.id}`);
    if (btnCopy) {
      btnCopy.addEventListener('click', () => {
        let lines = [
          `======================================================================`,
          `【音符中的數學・學習單作答紀錄】`,
          `======================================================================`,
          `• 課堂單元：【${unit.id}】${unit.title}`,
          `• 填答時間：${new Date().toLocaleString('zh-TW', { hour12: false })}`,
          `----------------------------------------------------------------------`
        ];

        if (unit.worksheet.questions) {
          unit.worksheet.questions.forEach((q, idx) => {
            const ans = answers[q.id];
            const hasAns = ans !== undefined && ans !== null && String(ans).trim() !== '';
            const rawAns = hasAns ? String(ans).trim() : '（尚未填答）';

            lines.push(`【問題 ${idx + 1}：${q.title || '課堂任務'}】`);
            lines.push(`題目說明：`);
            const cleanPrompt = String(q.prompt || '')
              .replace(/<a\b[^>]*>([\s\S]*?)<\/a>/gi, (_, label) => `・${label.replace(/\s*↗\s*/g, '').trim()}`)
              .replace(/<\/?(?:div|span|p|br|ul|ol|li|strong|em|code)\b[^>]*>/gi, '')
              .replace(/\*\*/g, '')
              .replace(/\\/g, '')
              .split('\n')
              .map(l => l.trim())
              .filter((l, i, arr) => l !== '' || (i > 0 && arr[i - 1] !== ''))
              .join('\n')
              .trim();
            lines.push(cleanPrompt);
            lines.push(``);
            lines.push(`【作答內容】：`);

            if (q.formatAnswer && typeof q.formatAnswer === 'function' && hasAns) {
              lines.push(q.formatAnswer(rawAns));
            } else if (q.type === 'radio') {
              lines.push(`選擇：【${rawAns}】`);
            } else {
              lines.push(rawAns);
            }

            // 答案核對結果
            if (q.expected && hasAns) {
              const isMatch = isWorksheetAnswerMatch(q.expected, rawAns);
              lines.push(``);
              lines.push(`（核對結果：${isMatch ? '✅ 完全正確' : '💡 答案不太一樣，可參考解析'}）`);
            }

            lines.push(`----------------------------------------------------------------------`);
          });
        }

        // Desmos 作品存檔連結 (僅在指定單元導出)
        if (unit.worksheet && unit.worksheet.requireDesmosLink) {
          const desmosLink = answers['desmos_link'] || document.getElementById(`ws-desmos-link-${unit.id}`)?.value?.trim() || '';
          lines.push(`【Desmos 作品連結】`);
          lines.push(`• Desmos 作品網址：${desmosLink || '（尚未填寫）'}`);
          lines.push(`----------------------------------------------------------------------`);
        }
        lines.push(`======================================================================`);
        lines.push(`（由《音符中的數學》線上講義匯出，可直接貼至 Google 表單或 Classroom 繳交）`);

        copyToClipboard(lines.join('\n'));
        showToast('已複製全部作答內容，可以直接貼到 Google 表單或 Classroom 繳交');
      });
    }

    // 重填本單元按鈕
    const btnReset = document.getElementById(`btn-ws-reset-${unit.id}`);
    if (btnReset) {
      btnReset.addEventListener('click', () => {
        if (confirm('確定要清空本單元的填答內容重新作答嗎？')) {
          localStorage.removeItem(unitAnswersKey);
          answers = {};
          allRadios.forEach(r => r.checked = false);
          textFields.forEach(f => f.value = '');
          const desmosInput = document.getElementById(`ws-desmos-link-${unit.id}`);
          if (desmosInput) desmosInput.value = '';
          document.querySelectorAll(`#worksheet-${unit.id} .ws-check-result`).forEach(r => {
            r.textContent = '';
            r.className = 'ws-check-result';
          });
          showToast('已清空本單元作答內容');
        }
      });
    }
  }

  // 3. 渲染指定單元
  function renderSupplementalVideos(unit) {
    if (!unit.videos || !unit.videos.length) return '';
    const itemsHtml = unit.videos.map(v => `
      <a class="video-ref-item" href="${escapeHtml(v.url)}" target="_blank" rel="noopener noreferrer">
        <div class="video-ref-info">
          <div class="video-ref-title-row">
            <span class="video-ref-title">${escapeHtml(v.title)}</span>
            ${(v.channel || v.duration) ? `<span class="video-ref-meta">${escapeHtml([v.channel, v.duration].filter(Boolean).join(' · '))}</span>` : ''}
          </div>
          ${v.note ? `<div class="video-ref-note">${parseInlineMarkdown(v.note)}</div>` : ''}
        </div>
        <span class="video-ref-action">前往觀看 ↗</span>
      </a>
    `).join('');

    return `
      <section class="teaching-card video-ref-card">
        <div class="card-header">
          <h2 class="card-title">補充參考影片</h2>
        </div>
        <div class="card-body">
          <div class="video-ref-list">${itemsHtml}</div>
        </div>
      </section>
    `;
  }

  function renderUnit(unitId) {
    const unit = COURSE_CONFIG.units[unitId];
    if (!unit) {
      mainContent.innerHTML = `<div class="teaching-card"><p>單元不存在或正在建置中。</p></div>`;
      return;
    }

    // 取得所有單元清單以計算上一單元/下一單元
    const allUnitIds = [];
    COURSE_CONFIG.modules.forEach(m => allUnitIds.push(...m.units));
    const currentIndex = allUnitIds.indexOf(unitId);
    const prevUnitId = currentIndex > 0 ? allUnitIds[currentIndex - 1] : null;
    const nextUnitId = currentIndex < allUnitIds.length - 1 ? allUnitIds[currentIndex + 1] : null;
    const prevUnit = prevUnitId ? COURSE_CONFIG.units[prevUnitId] : null;
    const nextUnit = nextUnitId ? COURSE_CONFIG.units[nextUnitId] : null;

    document.title = `${unit.id} ${unit.title} | 音符中的數學`;

    const hasDesmosUrl = Boolean(unit.desmosUrl && unit.desmosUrl.trim().length > 0);
    const desmosTarget = hasDesmosUrl ? unit.desmosUrl : "https://www.desmos.com/calculator";

    // 支援單一 desmosUrl 或多個 desmosUrls 範本按鈕
    let desmosButtonsHtml = '';
    if (Array.isArray(unit.desmosUrls) && unit.desmosUrls.length > 0) {
      desmosButtonsHtml = `
        <div class="banner-desmos-group">
          ${unit.desmosUrls.map(item => {
            const url = typeof item === 'string' ? item : item.url;
            const label = typeof item === 'object' && item.title ? item.title : `${unit.id} 範本 ↗`;
            return `<a href="${url}" target="_blank" rel="noopener noreferrer" class="btn-banner-desmos" title="${label}">${label}</a>`;
          }).join('')}
        </div>
      `;
    } else if (hasDesmosUrl) {
      desmosButtonsHtml = `
        <a href="${desmosTarget}" target="_blank" rel="noopener noreferrer" class="btn-banner-desmos" title="另開分頁開啟 ${unit.id} 範本">
          ${unit.id} 範本 ↗
        </a>
      `;
    } else {
      desmosButtonsHtml = `
        <a href="${COURSE_CONFIG.defaultDesmosUrl || 'https://www.desmos.com/calculator'}" target="_blank" rel="noopener noreferrer" class="btn-banner-desmos" title="開啟空白 Desmos 計算機跟著講義實作">
          開啟空白 Desmos 實作 ↗
        </a>
      `;
    }

    let html = `
      <!-- 單元頂部橫幅 -->
      <section class="unit-banner">
        <div class="banner-top-meta">
          <span class="banner-module-tag">${unit.moduleName}</span>
          ${desmosButtonsHtml}
        </div>
        <div class="banner-title-group">
          <span class="banner-unit-id">${unit.id}</span>
          <h1 class="banner-title">${unit.title}</h1>
        </div>
      </section>

      <!-- 觀念說明區塊 -->
      ${unit.motivation ? `
        <section class="teaching-card">
          <div class="card-header">
            <h2 class="card-title">${unit.conceptTitle || '觀念說明'}</h2>
          </div>
          <div class="card-body">
            ${parseMarkdown(unit.motivation)}
          </div>
        </section>
      ` : ''}

      <!-- 數學模型 / 原理說明區塊 -->
      ${unit.mathModel ? `
        <section class="teaching-card">
          <div class="card-header">
            <h2 class="card-title">${unit.modelTitle || '原理與算式說明'}</h2>
          </div>
          <div class="card-body">
            ${parseMarkdown(unit.mathModel)}
          </div>
        </section>
      ` : ''}

      <!-- 數學原理 / 延伸探究區塊 -->
      ${unit.mathConcept ? `
        <section class="teaching-card">
          <div class="card-header">
            <h2 class="card-title">${unit.mathConceptTitle || '數學原理'}</h2>
          </div>
          <div class="card-body">
            ${parseMarkdown(unit.mathConcept)}
          </div>
        </section>
      ` : ''}

      <!-- 課堂實作 -->
      ${unit.tasks && unit.tasks.length ? `
        <section class="teaching-card">
          <div class="card-header task-card-header">
            <h2 class="card-title">課堂動手操作</h2>
            <div class="task-progress-meta">
              <span class="task-progress-badge" id="task-progress-${unit.id}">0 / ${unit.tasks.length} 已完成</span>
            </div>
          </div>
          <div class="card-body">
            <ul class="task-checklist">
              ${unit.tasks.map((task, idx) => `
                <li class="task-checklist-item">
                  <input type="checkbox" id="task-${unit.id}-${idx}" class="task-checkbox" data-task-idx="${idx}">
                  <label for="task-${unit.id}-${idx}" class="task-text">${parseInlineMarkdown(task)}</label>
                </li>
              `).join('')}
            </ul>

            ${unit.tips ? `
              <div class="teacher-tips-box">
                <div class="tips-header">課堂小提醒</div>
                <div class="tips-body">${parseMarkdown(unit.tips)}</div>
              </div>
            ` : ''}
          </div>
        </section>
      ` : ''}

      <!-- 想一想（新版互動思考卡；未改版單元退回既有學習單） -->
      ${unit.think ? renderThinkCard(unit, unitId) : renderWorksheet(unit)}

      <!-- 補充參考影片 -->
      ${renderSupplementalVideos(unit)}

      <!-- 單元前後切換導覽列 -->
      <nav class="unit-nav-footer">
        ${prevUnit ? `
          <a class="btn-nav-unit" href="#${prevUnitId}">
            <span class="nav-unit-dir">← 上一單元</span>
            <span class="nav-unit-title">${prevUnit.id} ${prevUnit.title}</span>
          </a>
        ` : `
          <a class="btn-nav-unit" href="#home">
            <span class="nav-unit-dir">← 回課程首頁</span>
            <span class="nav-unit-title">課程首頁</span>
          </a>
        `}

        ${nextUnit ? `
          <a class="btn-nav-unit" style="text-align: right;" href="#${nextUnitId}">
            <span class="nav-unit-dir">下一單元 →</span>
            <span class="nav-unit-title">${nextUnit.id} ${nextUnit.title}</span>
          </a>
        ` : `<div class="btn-nav-unit disabled" style="text-align: right;"><span class="nav-unit-dir">已是最後一個單元</span></div>`}
      </nav>
    `;

    mainContent.innerHTML = html;

    // 觸發 KaTeX 渲染數學公式（支援非同步重試機制）
    triggerMathRender(mainContent);

    // 綁定實作任務勾選效果與本機進度存檔
    const checkboxes = mainContent.querySelectorAll('.task-checkbox');
    const taskProgressBadge = document.getElementById(`task-progress-${unit.id}`);
    const savedTasks = new Set(getTaskProgress(unitId));

    function refreshTaskProgressUI() {
      const checkedIndices = [];
      checkboxes.forEach(cb => {
        const idx = Number(cb.dataset.taskIdx);
        const label = cb.parentElement.querySelector('.task-text');
        if (label) label.classList.toggle('done', cb.checked);
        if (cb.checked && !Number.isNaN(idx)) checkedIndices.push(idx);
      });
      if (taskProgressBadge) {
        const total = checkboxes.length;
        taskProgressBadge.textContent = checkedIndices.length === total && total > 0
          ? `✓ 全部完成（${total}/${total}）`
          : `${checkedIndices.length} / ${total} 已完成`;
        taskProgressBadge.classList.toggle('all-done', checkedIndices.length === total && total > 0);
      }
      return checkedIndices;
    }

    checkboxes.forEach(cb => {
      const idx = Number(cb.dataset.taskIdx);
      if (savedTasks.has(idx)) cb.checked = true;
      cb.addEventListener('change', () => {
        const checkedIndices = refreshTaskProgressUI();
        saveTaskProgress(unitId, checkedIndices);
        updateSidebarTaskBadge(unitId);
      });
    });
    if (checkboxes.length > 0) {
      refreshTaskProgressUI();
    }

    // 初始化「想一想」或舊版學習單
    if (unit.think) {
      initThinkCard(unit, unitId);
    } else {
      initWorksheet(unit);
    }

    // 滾動回頂端
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  // 3.5 渲染課程首頁與使用導引
  function renderHome() {
    document.title = '音符中的數學 | 課程首頁';

    // 模組白話介紹表
    const moduleDescriptions = {
      "module-1": "認識聲音的音高、頻率與振幅，在 Desmos 發出第一個聲音。",
      "module-2": "從畢達哥拉斯五度相生律到十二平均律，算出一個八度內 12 個半音的頻率（含樂理與純律補充）。",
      "module-3": "把簡譜寫成音名列表，練習 Desmos 的下標與編曲寫法，再用指數律幫整首歌升降 Key。",
      "module-4": "用週期函數、高斯符號跟指數衰減，做出自動斷音、敲擊感和餘音。",
      "module-5": "這幾節彼此獨立，有對稱卡農、聽圖發聲、薛帕德無限音階、下落式音遊、音樂骰子與和弦轉移矩陣，可以照課堂時間和興趣挑著玩。",
      "module-phys": "從弦與空氣柱的駐波認識泛音，並用正弦波疊加合成不同樂器的音色與波形。"
    };

    let modulesHtml = COURSE_CONFIG.modules.map(mod => {
      const desc = moduleDescriptions[mod.id] || "搭配 Desmos 範本邊聽邊做。";
      const unitPills = mod.units.map(unitKey => {
        const u = COURSE_CONFIG.units[unitKey];
        if (!u) return '';
        return `
          <a href="#${unitKey}" class="curriculum-unit-pill" title="${u.title}">
            <span class="pill-id">${u.id}</span>
            <span class="pill-title">${u.title.split('（')[0]}</span>
          </a>
        `;
      }).join('');

      return `
        <div class="curriculum-card">
          <div class="curriculum-card-header">
            <h3 class="curriculum-card-title">${mod.title}</h3>
            <span class="curriculum-badge">${mod.units.length} 個單元</span>
          </div>
          <p class="curriculum-desc">${desc}</p>
          <div class="curriculum-units-list">
            ${unitPills}
          </div>
        </div>
      `;
    }).join('');

    let homeHtml = `
      <div class="home-container">
        <!-- 首頁大橫幅 (Hero Banner) -->
        <header class="home-hero">
          <h1 class="hero-title">音符中的數學</h1>
          <p class="hero-desc">
            這門課帶大家用 Desmos 圖形計算機做聲音實驗，把高中數學的函數、數列與矩陣變成聽得見的聲音與看得見的圖形。<br><br>
            從單音頻率、十二平均律、寫樂譜到自動作曲與下落式音遊，每個單元都有對應的 Desmos 範本，可以直接打開播放、拉滑桿並修改算式。
          </p>
          <div class="hero-cta-group">
            <a href="#1-1" class="btn-hero-start">
              <span>開始第 1 單元：聲音三要素與 Desmos 基礎發聲</span>
              <span class="hero-arrow">→</span>
            </a>
            <a href="#templates" class="btn-hero-guide">
              <span>Desmos 範本總覽</span>
            </a>
            <a href="#desmos-guide" class="btn-hero-guide">
              <span>Desmos 常用操作</span>
            </a>
            <a href="#home-guide" class="btn-hero-guide" id="btn-scroll-guide">
              <span>上課怎麼用這份講義</span>
            </a>
          </div>
        </header>

        <!-- 關鍵提醒卡：為什麼一定要開啟 Desmos 範本？ -->
        <section class="home-alert-card" id="home-guide">
          <div class="alert-card-header">
            <h2 class="alert-card-title">上課提醒：每單元右上角的範本按鈕（如「1-2 範本 ↗」）</h2>
          </div>
          <div class="alert-card-body">
            <div class="alert-points-grid">
              <div class="alert-point-item">
                <div class="point-num">01</div>
                <div class="point-content">
                  <h3>邊聽邊操作</h3>
                  <p>各單元都有準備好的 Desmos 檔案，上課時請點開對應範本跟著操作。</p>
                </div>
              </div>
              <div class="alert-point-item">
                <div class="point-num">02</div>
                <div class="point-content">
                  <h3>按播放鍵聽聲音，拉滑桿看圖形</h3>
                  <p>點開範本後，按變數 $t$ 旁邊的播放鍵 ▶ 就會開始發聲；拉動滑桿可以直接觀察圖形和聲音的變化。</p>
                </div>
              </div>
              <div class="alert-point-item">
                <div class="point-num">03</div>
                <div class="point-content">
                  <h3>直接修改算式做實驗</h3>
                  <p>範本裡的數字、列表和函數都可以自行改寫，試著換成不同數值或旋律，觀察聲音怎麼變。</p>
                </div>
              </div>
            </div>
          </div>
        </section>

        <!-- 平台功能說明 -->
        <section class="home-section">
          <div class="section-title-wrap">
            <h2 class="section-title">講義功能說明</h2>
          </div>
          <div class="features-grid">
            <div class="feature-card">
              <h3 class="feature-title">課堂操作清單</h3>
              <p class="feature-desc">每個單元有 3～5 個操作步驟，完成一項就打勾一項，方便對照進度。</p>
            </div>
            <div class="feature-card">
              <h3 class="feature-title">線上學習單</h3>
              <p class="feature-desc">部分單元附有隨堂學習單，填完後可以按「核對答案」檢查，或點開下面看參考解析。</p>
            </div>
            <div class="feature-card">
              <h3 class="feature-title">自動暫存、複製繳交</h3>
              <p class="feature-desc">寫過的內容會自動存在瀏覽器裡；寫完按「複製全部作答內容」，就可以直接貼到 Google 表單或 Classroom 繳交。</p>
            </div>
          </div>
        </section>

        <!-- 全課程章節藍圖 -->
        <section class="home-section">
          <div class="section-title-wrap">
            <h2 class="section-title">課程章節總覽</h2>
          </div>
          <div class="curriculum-grid">
            ${modulesHtml}
          </div>
        </section>

        <!-- 底部開始實作區塊 -->
        <footer class="home-footer-cta">
          <div class="footer-cta-text">從第 1 單元開始動手實作</div>
          <a href="#1-1" class="btn-hero-start btn-footer-start">
            <span>前往第 1 單元：聲音三要素與 Desmos 基礎發聲 →</span>
          </a>
        </footer>
      </div>
    `;

    mainContent.innerHTML = homeHtml;
    triggerMathRender(mainContent);

    // 綁定平滑滾動按鈕
    const btnScroll = document.getElementById('btn-scroll-guide');
    if (btnScroll) {
      btnScroll.addEventListener('click', (e) => {
        e.preventDefault();
        const guideEl = document.getElementById('home-guide');
        if (guideEl) guideEl.scrollIntoView({ behavior: 'smooth' });
      });
    }

    // 滾動回頂端
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  // 3.8 渲染全課程 Desmos 範本總覽頁面（支援分類篩選與關鍵字搜尋）
  function renderTemplates() {
    document.title = 'Desmos 範本總覽 | 音符中的數學';

    const groups = COURSE_CONFIG.desmosTemplates || [];
    const totalCount = groups.reduce((acc, g) => acc + (g.items ? g.items.length : 0), 0);

    const catButtonsHtml = [
      `<button type="button" class="tpl-cat-btn active" data-cat-idx="all">全部（${totalCount}）</button>`,
      ...groups.map((g, gIdx) => `
        <button type="button" class="tpl-cat-btn" data-cat-idx="${gIdx}">
          ${escapeHtml(g.category)}（${(g.items || []).length}）
        </button>
      `)
    ].join('');

    mainContent.innerHTML = `
      <section class="unit-banner">
        <div class="banner-top-meta">
          <span class="banner-module-tag">共 ${totalCount} 個 Desmos 範本與作品</span>
          <a href="https://www.desmos.com/calculator" target="_blank" rel="noopener noreferrer" class="btn-banner-desmos">
            開啟空白 Desmos ↗
          </a>
        </div>
        <div class="banner-title-group">
          <span class="banner-unit-id">範本總覽</span>
          <h1 class="banner-title">Desmos 範本總覽</h1>
        </div>
      </section>

      <section class="tpl-filter-bar" aria-label="範本搜尋與分類篩選">
        <div class="tpl-search-row">
          <div class="tpl-search-wrap">
            <input type="search" id="tpl-search-input" class="tpl-search-input" placeholder="搜尋歌名、單元編號、關鍵字或連結（例：小星星、春日影、4-1、傅立葉）...">
            <button type="button" id="tpl-search-clear" class="tpl-search-clear" title="清除搜尋" aria-label="清除搜尋">✕</button>
          </div>
          <span class="tpl-filter-count" id="tpl-filter-count">顯示 ${totalCount} / ${totalCount} 項</span>
        </div>
        <div class="tpl-cat-tabs" id="tpl-cat-tabs">
          ${catButtonsHtml}
        </div>
      </section>

      <div id="tpl-groups-container"></div>

      <nav class="unit-nav-footer">
        <a class="btn-nav-unit" href="#home">
          <span class="nav-unit-dir">← 回課程首頁</span>
          <span class="nav-unit-title">課程首頁</span>
        </a>
        <a class="btn-nav-unit" style="text-align: right;" href="#1-1">
          <span class="nav-unit-dir">前往課程單元 →</span>
          <span class="nav-unit-title">1-1 聲音三要素與 Desmos 基礎發聲</span>
        </a>
      </nav>
    `;

    const container = document.getElementById('tpl-groups-container');
    const searchInput = document.getElementById('tpl-search-input');
    const searchClear = document.getElementById('tpl-search-clear');
    const filterCount = document.getElementById('tpl-filter-count');
    const catTabs = document.getElementById('tpl-cat-tabs');

    let selectedCat = 'all';
    let keyword = '';

    function renderFilteredGroups() {
      const q = keyword.trim().toLowerCase();
      let shownCount = 0;

      const htmlParts = [];
      groups.forEach((group, gIdx) => {
        if (selectedCat !== 'all' && String(gIdx) !== selectedCat) return;

        const matchedItems = (group.items || []).filter(item => {
          if (!q) return true;
          const haystack = [
            group.category,
            item.name,
            item.desc,
            item.unitKey,
            item.unitLabel,
            item.url
          ].filter(Boolean).join(' ').toLowerCase();
          return haystack.includes(q);
        });

        if (matchedItems.length === 0) return;
        shownCount += matchedItems.length;

        const rowsHtml = matchedItems.map((item, idx) => `
          <div class="template-item-row">
            <div class="template-item-info">
              <div class="template-item-head">
                <a href="${item.url}" target="_blank" rel="noopener noreferrer" class="template-item-title">
                  ${idx + 1}. ${escapeHtml(item.name)} ↗
                </a>
                ${item.unitKey ? `
                  <a href="#${item.unitKey}" class="template-unit-badge" title="前往對應講義單元">
                    對應單元：${escapeHtml(item.unitLabel || item.unitKey)}
                  </a>
                ` : `
                  <span class="template-showcase-badge">成果展示</span>
                `}
              </div>
              ${item.desc ? `<div class="template-item-desc">${escapeHtml(item.desc)}</div>` : ''}
              <div class="template-item-url">
                <a href="${item.url}" target="_blank" rel="noopener noreferrer">${escapeHtml(item.url)}</a>
              </div>
            </div>
            <div class="template-item-action">
              <a href="${item.url}" target="_blank" rel="noopener noreferrer" class="btn-banner-desmos">
                ${item.unitKey ? '開啟 Desmos 範本 ↗' : '開啟展示作品 ↗'}
              </a>
            </div>
          </div>
        `).join('');

        htmlParts.push(`
          <section class="teaching-card template-card">
            <div class="card-header template-card-header">
              <h2 class="card-title">${escapeHtml(group.category)}</h2>
              <span class="template-cat-count">${matchedItems.length} 項</span>
            </div>
            <div class="card-body template-card-body">
              ${rowsHtml}
            </div>
          </section>
        `);
      });

      if (htmlParts.length === 0) {
        container.innerHTML = `
          <section class="teaching-card">
            <div class="tpl-empty-state">找不到符合「${escapeHtml(keyword.trim())}」的範本或作品，試著換個關鍵字或切換回「全部」分類。</div>
          </section>
        `;
      } else {
        container.innerHTML = htmlParts.join('');
      }

      if (filterCount) {
        filterCount.textContent = `顯示 ${shownCount} / ${totalCount} 項`;
      }
      if (searchClear) {
        searchClear.classList.toggle('visible', keyword.length > 0);
      }
    }

    if (searchInput) {
      searchInput.addEventListener('input', (e) => {
        keyword = e.target.value;
        renderFilteredGroups();
      });
    }

    if (searchClear) {
      searchClear.addEventListener('click', () => {
        keyword = '';
        if (searchInput) {
          searchInput.value = '';
          searchInput.focus();
        }
        renderFilteredGroups();
      });
    }

    if (catTabs) {
      catTabs.addEventListener('click', (e) => {
        const btn = e.target.closest('.tpl-cat-btn');
        if (!btn) return;
        selectedCat = btn.dataset.catIdx || 'all';
        catTabs.querySelectorAll('.tpl-cat-btn').forEach(b => b.classList.toggle('active', b === btn));
        renderFilteredGroups();
      });
    }

    renderFilteredGroups();
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  // 3.7 渲染「Desmos 常用技巧與語法速查」頁面
  function renderDesmosGuide() {
    const guide = COURSE_CONFIG.desmosGuide;
    if (!guide) return;
    document.title = `${guide.title} | 音符中的數學`;

    const sectionsHtml = (guide.sections || []).map(sec => `
      <section class="teaching-card">
        <div class="card-header">
          <h2 class="card-title">${escapeHtml(sec.title)}</h2>
        </div>
        <div class="card-body">
          ${parseMarkdown(sec.body)}
        </div>
      </section>
    `).join('');

    const formulaHtml = guide.formula ? `
      <section class="teaching-card">
        <div class="card-header">
          <h2 class="card-title">常用語法對照</h2>
        </div>
        <div class="card-body">
          <div class="code-action-content" style="border-radius: var(--radius-md); border: 1px solid var(--border-color);">${escapeHtml(guide.formula)}</div>
        </div>
      </section>
    ` : '';

    mainContent.innerHTML = `
      <section class="unit-banner">
        <div class="banner-top-meta">
          <span class="banner-module-tag">課堂操作參考</span>
          <a href="https://www.desmos.com/calculator" target="_blank" rel="noopener noreferrer" class="btn-banner-desmos">
            開啟空白 Desmos ↗
          </a>
        </div>
        <div class="banner-title-group">
          <span class="banner-unit-id">${escapeHtml(guide.badge || '操作參考')}</span>
          <h1 class="banner-title">${escapeHtml(guide.title)}</h1>
        </div>
      </section>

      <section class="teaching-card">
        <div class="card-body">
          ${parseMarkdown(guide.intro)}
        </div>
      </section>

      ${sectionsHtml}
      ${formulaHtml}

      <nav class="unit-nav-footer">
        <a class="btn-nav-unit" href="#templates">
          <span class="nav-unit-dir">← 查看範本清單</span>
          <span class="nav-unit-title">Desmos 範本總覽</span>
        </a>
        <a class="btn-nav-unit" style="text-align: right;" href="#1-1">
          <span class="nav-unit-dir">前往第 1 單元 →</span>
          <span class="nav-unit-title">1-1 聲音三要素與 Desmos 基礎發聲</span>
        </a>
      </nav>
    `;

    // 觸發 KaTeX 數學式排版（含非同步重試機制）
    triggerMathRender(mainContent);

    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  // 4. 切換單元
  function switchUnit(unitId) {
    const homeNav = document.getElementById('nav-item-home');
    const templatesNav = document.getElementById('nav-item-templates');
    const guideNav = document.getElementById('nav-item-desmos-guide');

    if (unitId === 'home') {
      currentUnitId = 'home';
      window.location.hash = 'home';

      document.querySelectorAll('.unit-item').forEach(el => el.classList.remove('active'));
      if (homeNav) homeNav.classList.add('active');
      if (templatesNav) templatesNav.classList.remove('active');
      if (guideNav) guideNav.classList.remove('active');

      renderHome();
      return;
    }

    if (unitId === 'templates') {
      currentUnitId = 'templates';
      window.location.hash = 'templates';

      document.querySelectorAll('.unit-item').forEach(el => el.classList.remove('active'));
      if (homeNav) homeNav.classList.remove('active');
      if (templatesNav) templatesNav.classList.add('active');
      if (guideNav) guideNav.classList.remove('active');

      renderTemplates();
      return;
    }

    if (unitId === 'desmos-guide') {
      currentUnitId = 'desmos-guide';
      window.location.hash = 'desmos-guide';

      document.querySelectorAll('.unit-item').forEach(el => el.classList.remove('active'));
      if (homeNav) homeNav.classList.remove('active');
      if (templatesNav) templatesNav.classList.remove('active');
      if (guideNav) guideNav.classList.add('active');

      renderDesmosGuide();
      return;
    }

    if (!COURSE_CONFIG.units[unitId]) return;
    currentUnitId = unitId;
    window.location.hash = unitId;

    // 清除首頁、範本總覽與常用技巧 active 狀態
    if (homeNav) homeNav.classList.remove('active');
    if (templatesNav) templatesNav.classList.remove('active');
    if (guideNav) guideNav.classList.remove('active');

    // 更新側邊欄 active 狀態
    document.querySelectorAll('.unit-item').forEach(el => el.classList.remove('active'));
    const targetNav = document.getElementById(`nav-item-${unitId}`);
    if (targetNav) {
      targetNav.classList.add('active');
      // 確保其所屬模組群組處於展開狀態
      const parentGroup = targetNav.closest('.module-group');
      if (parentGroup && !parentGroup.classList.contains('open')) {
        parentGroup.classList.add('open');
      }
    }

    renderUnit(unitId);
  }

  // 5. 複製文字到剪貼簿
  function copyToClipboard(text) {
    if (navigator.clipboard && window.isSecureContext) {
      navigator.clipboard.writeText(text);
    } else {
      const ta = document.createElement('textarea');
      ta.value = text;
      ta.style.position = 'fixed';
      ta.style.left = '-9999px';
      document.body.appendChild(ta);
      ta.focus();
      ta.select();
      try {
        document.execCommand('copy');
      } catch (err) {
        console.error('複製失敗:', err);
      }
      document.body.removeChild(ta);
    }
  }

  // 6. Toast 提示
  function showToast(msg) {
    if (!toastMsg) return;
    toastMsg.textContent = msg;
    toastMsg.classList.add('show');
    if (toastTimer) clearTimeout(toastTimer);
    toastTimer = setTimeout(() => {
      toastMsg.classList.remove('show');
      toastTimer = null;
    }, 3000);
  }

  function escapeHtml(str) {
    return str
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;")
      .replace(/'/g, "&#039;");
  }

  // 7. 綁定側邊欄開關、遮罩與關閉按鈕
  if (btnToggleSidebar) {
    btnToggleSidebar.addEventListener('click', toggleSidebar);
  }
  if (sidebarOverlay) {
    sidebarOverlay.addEventListener('click', closeMobileSidebar);
  }
  if (btnCloseSidebar) {
    btnCloseSidebar.addEventListener('click', closeMobileSidebar);
  }

  window.addEventListener('resize', () => {
    if (window.innerWidth > 840) {
      closeMobileSidebar();
    }
  });

  // Esc 鍵關閉行動版側邊欄
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && sidebar && sidebar.classList.contains('mobile-open')) {
      closeMobileSidebar();
    }
  });

  // 回到頂端按鈕顯示與滾動
  if (btnBackToTop) {
    window.addEventListener('scroll', () => {
      btnBackToTop.classList.toggle('visible', window.scrollY > 400);
    }, { passive: true });
    btnBackToTop.addEventListener('click', () => {
      window.scrollTo({ top: 0, behavior: 'smooth' });
    });
  }

  // 8. 監聽 Hash 改變（支援上一頁/下一頁、課程首頁、範本總覽、常用技巧與直達連結）
  window.addEventListener('hashchange', () => {
    const hash = decodeURIComponent(window.location.hash.replace('#', ''));
    if (hash === 'home' || !hash) {
      if (currentUnitId !== 'home') switchUnit('home');
    } else if (hash === 'templates') {
      if (currentUnitId !== 'templates') switchUnit('templates');
    } else if (hash === 'desmos-guide') {
      if (currentUnitId !== 'desmos-guide') switchUnit('desmos-guide');
    } else if (COURSE_CONFIG.units[hash] && hash !== currentUnitId) {
      switchUnit(hash);
    }
  });

  // 啟動應用
  initSidebar();
  const initHash = decodeURIComponent(window.location.hash.replace('#', ''));
  if (initHash === 'templates') {
    switchUnit('templates');
  } else if (initHash === 'desmos-guide') {
    switchUnit('desmos-guide');
  } else if (initHash && COURSE_CONFIG.units[initHash]) {
    switchUnit(initHash);
  } else {
    switchUnit('home');
  }
});
