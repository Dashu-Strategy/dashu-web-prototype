(() => {
  const PARSER_CATALOG = {
    "guojin.statement-ooxml.v1": {
      id: "guojin.statement-ooxml.v1",
      label: "内置 · 国金证券-客服导出单表 (L3)",
      capability: "L3_COMPREHENSIVE_STATEMENT",
      replayModeLabel: "推进模式：综合对账 (RECONCILED)"
    },
    "guojin.statement-multisheet.v1": {
      id: "guojin.statement-multisheet.v1",
      label: "内置 · 国金证券-客户端多表 (L3)",
      capability: "L3_COMPREHENSIVE_STATEMENT",
      replayModeLabel: "推进模式：综合对账 (RECONCILED)"
    },
    "custom.guojin_statement.v1": {
      id: "custom.guojin_statement.v1",
      label: "自定义 · 国金证券-我的模板 (L3)",
      capability: "L3_COMPREHENSIVE_STATEMENT",
      replayModeLabel: "推进模式：综合对账 (RECONCILED)"
    },
    "custom.huatai_ledger.v1": {
      id: "custom.huatai_ledger.v1",
      label: "自定义 · 华泰证券-纯流水 (L1)",
      capability: "L1_LEDGER_ONLY",
      replayModeLabel: "推进模式：纯流水推导 (REPLAYED_FROM_LEDGER_ONLY)"
    }
  };

  function escapeHtml(str) {
    return String(str || "")
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;");
  }

  function formatFileSize(bytes) {
    const n = Number(bytes || 0);
    if (!n) return "—";
    if (n < 1024) return `${n} B`;
    if (n < 1024 * 1024) return `${(n / 1024).toFixed(1)} KB`;
    return `${(n / (1024 * 1024)).toFixed(1)} MB`;
  }

  function detectMatchesForName(name, forcedMatches) {
    if (Array.isArray(forcedMatches)) {
      return forcedMatches.map(id => PARSER_CATALOG[id]).filter(Boolean);
    }
    const lower = String(name || "").toLowerCase();
    if (lower.includes("多表") || lower.includes("客户普通账户对账单") || lower.includes("multisheet")) {
      return [PARSER_CATALOG["guojin.statement-multisheet.v1"]];
    }
    if (lower.includes("华泰") || lower.includes("huatai")) {
      return [PARSER_CATALOG["custom.huatai_ledger.v1"]];
    }
    if (lower.includes("多匹配") || lower.includes("conflict")) {
      return [
        PARSER_CATALOG["guojin.statement-ooxml.v1"],
        PARSER_CATALOG["custom.guojin_statement.v1"]
      ];
    }
    if (lower.includes("国金") || lower.includes("张哲") || lower.includes("guojin")) {
      return [PARSER_CATALOG["guojin.statement-ooxml.v1"]];
    }
    if (lower.endsWith(".xls") || lower.endsWith(".xlsx")) {
      return [PARSER_CATALOG["guojin.statement-ooxml.v1"]];
    }
    return [];
  }

  function mountStatementUploadBox(container, options = {}) {
    if (!container) return null;
    const prefix = options.idPrefix || "stmt-upload";
    const showSubmitButton = options.showSubmitButton !== false;
    const submitLabel = options.submitLabel || "解析并预览";
    const onSubmit = typeof options.onSubmit === "function" ? options.onSubmit : null;
    const onChange = typeof options.onChange === "function" ? options.onChange : null;

    container.innerHTML = `
      <div class="stmt-upload-box" data-upload-prefix="${escapeHtml(prefix)}">
        <div class="stmt-upload-helper">
          <span><strong>直接上传券商原件</strong> · 选择或拖入文件后自动上传并识别适用解析器</span>
          <a class="button button-sm button-secondary" href="instances.html#parsers" id="${prefix}-manage-parsers-link">管理/新增自定义格式 ↗</a>
        </div>

        <div class="stmt-upload-stage">
          <div class="stmt-dropzone" id="${prefix}-dropzone" tabindex="0" role="button" aria-label="点击选择或拖拽券商交易流水文件">
            <input type="file" id="${prefix}-file-input" accept=".csv,.xls,.xlsx,.tsv,.txt" multiple style="display:none;">
            <div class="stmt-dropzone-actions">
              <button type="button" class="button button-secondary" id="${prefix}-pick-btn">选择交易流水文件（支持多选）</button>
              <span class="stmt-dropzone-hint">或将文件直接拖拽至此（支持 .csv / .xls / .xlsx / .tsv / .txt）</span>
            </div>
            <div class="stmt-demo-strip">
              <button type="button" class="button button-sm button-secondary button-demo" data-demo-preset="unique">演示：识别成功</button>
              <button type="button" class="button button-sm button-secondary button-demo" data-demo-preset="multi">演示：多匹配需指定</button>
              <button type="button" class="button button-sm button-secondary button-demo" data-demo-preset="failed">演示：识别失败</button>
              <button type="button" class="button button-sm button-secondary button-demo" data-demo-preset="mixed">演示：混入多种格式</button>
            </div>
          </div>

          <div class="stmt-detect-wrap" id="${prefix}-table-wrap" hidden>
            <div class="stmt-detect-head">
              <strong id="${prefix}-count-label">已上传并探测 0 份文件</strong>
              <button type="button" class="button button-sm button-secondary" id="${prefix}-clear-btn">清空全部</button>
            </div>
            <div class="table-wrap stmt-detect-table-wrap">
              <table class="stmt-detect-table">
                <thead>
                  <tr>
                    <th style="width:52px;">序号</th>
                    <th>文件名</th>
                    <th style="width:92px;">文件尺寸</th>
                    <th style="min-width:230px;">识别成功的解析器</th>
                    <th style="width:68px;">操作</th>
                  </tr>
                </thead>
                <tbody id="${prefix}-tbody"></tbody>
              </table>
            </div>
          </div>

          <div class="callout callout-warn stmt-batch-alert" id="${prefix}-mixed-alert" hidden>
            <span class="callout-icon">!</span>
            <div id="${prefix}-mixed-alert-text">单次仅支持导入同一种格式，请移除不同格式的文件后分批导入。</div>
          </div>

          <div class="callout callout-danger stmt-batch-alert" id="${prefix}-failed-alert" hidden>
            <span class="callout-icon">✕</span>
            <div>
              存在未识别到适用格式的文件。若为误选请点击行末<strong>「移除」</strong>；若为新券商格式，请前往
              <a href="instances.html#parsers" style="text-decoration:underline;font-weight:600;">新增自定义格式 ↗</a>。
            </div>
          </div>
        </div>

        ${showSubmitButton ? `
        <div class="stmt-upload-footer">
          <span class="stmt-upload-status" id="${prefix}-status-text">请先选择或拖入券商交易流水文件</span>
          <button type="button" class="button button-primary" id="${prefix}-submit-btn" disabled>${escapeHtml(submitLabel)}</button>
        </div>
        ` : `
        <div class="stmt-upload-footer stmt-upload-footer-compact">
          <span class="stmt-upload-status" id="${prefix}-status-text">请先选择或拖入券商交易流水文件；进入下一步前需确保所有文件识别成功且格式一致</span>
        </div>
        `}
      </div>
    `;

    const dropzone = container.querySelector(`#${prefix}-dropzone`);
    const fileInput = container.querySelector(`#${prefix}-file-input`);
    const pickBtn = container.querySelector(`#${prefix}-pick-btn`);
    const tableWrap = container.querySelector(`#${prefix}-table-wrap`);
    const countLabel = container.querySelector(`#${prefix}-count-label`);
    const clearBtn = container.querySelector(`#${prefix}-clear-btn`);
    const tbody = container.querySelector(`#${prefix}-tbody`);
    const mixedAlert = container.querySelector(`#${prefix}-mixed-alert`);
    const mixedAlertText = container.querySelector(`#${prefix}-mixed-alert-text`);
    const failedAlert = container.querySelector(`#${prefix}-failed-alert`);
    const statusText = container.querySelector(`#${prefix}-status-text`);
    const submitBtn = container.querySelector(`#${prefix}-submit-btn`);

    let items = [];
    let nextSeq = 1;

    function computeState() {
      const total = items.length;
      const detecting = items.filter(it => it.status === "detecting").length;
      const failed = items.filter(it => it.status === "failed").length;
      const unresolvedMulti = items.filter(it => it.status === "multi" && !it.selectedParserId).length;
      const resolvedIds = items.map(it => it.selectedParserId).filter(Boolean);
      const uniqueIds = Array.from(new Set(resolvedIds));
      const isMixed = failed === 0 && unresolvedMulti === 0 && detecting === 0 && uniqueIds.length > 1;
      const ready = total > 0 && detecting === 0 && failed === 0 && unresolvedMulti === 0 && uniqueIds.length === 1;
      const resolvedParser = ready ? PARSER_CATALOG[uniqueIds[0]] : null;
      return {
        items: items.slice(),
        total,
        detecting,
        failed,
        unresolvedMulti,
        uniqueIds,
        isMixed,
        ready,
        resolvedParserId: resolvedParser ? resolvedParser.id : "",
        resolvedParser
      };
    }

    function render() {
      const st = computeState();
      tableWrap.hidden = st.total === 0;
      countLabel.textContent = `已上传并识别 ${st.total} 份文件`;

      tbody.innerHTML = items.map((it, idx) => {
        let parserCell = "";
        if (it.status === "detecting") {
          parserCell = `<span class="stmt-parser-pending">正在上传并识别格式…</span>`;
        } else if (it.status === "matched") {
          const p = PARSER_CATALOG[it.selectedParserId];
          parserCell = `<span class="stmt-parser-ok">✓ ${escapeHtml(p ? p.label : it.selectedParserId)}</span>`;
        } else if (it.status === "multi") {
          const opts = it.matches.map(m =>
            `<option value="${escapeHtml(m.id)}" ${it.selectedParserId === m.id ? "selected" : ""}>${escapeHtml(m.label)}</option>`
          ).join("");
          parserCell = `
            <div class="stmt-parser-multi-wrap">
              <select class="stmt-parser-inline-select ${it.selectedParserId ? "is-resolved" : "is-pending"}" data-select-row="${it.uid}" aria-label="指定解析器">
                <option value="">匹配到 ${it.matches.length} 个解析器，请指定…</option>
                ${opts}
              </select>
            </div>
          `;
        } else {
          parserCell = `
            <div class="stmt-parser-fail-wrap">
              <span class="stmt-parser-fail">✕ 未识别到适用格式</span>
              <a class="stmt-parser-fail-link" href="instances.html#parsers">新增自定义格式 ↗</a>
            </div>
          `;
        }
        return `
          <tr data-row-uid="${it.uid}" class="${it.status === "failed" ? "is-row-failed" : ""}">
            <td>${idx + 1}</td>
            <td class="stmt-file-name-cell" title="${escapeHtml(it.name)}">${escapeHtml(it.name)}</td>
            <td style="white-space:nowrap;color:var(--muted);">${formatFileSize(it.size)}</td>
            <td>${parserCell}</td>
            <td><button type="button" class="button button-sm button-secondary" data-remove-row="${it.uid}">移除</button></td>
          </tr>
        `;
      }).join("");

      mixedAlert.hidden = !st.isMixed;
      if (st.isMixed) {
        mixedAlertText.textContent = `单次仅支持导入同一种格式（当前识别出 ${st.uniqueIds.length} 种不同格式），请移除不同格式的文件后分批导入。`;
      }
      failedAlert.hidden = st.failed === 0;

      if (st.total === 0) {
        statusText.textContent = showSubmitButton
          ? "请先选择或拖入券商交易流水文件"
          : "请先选择或拖入券商交易流水文件；进入下一步前需确保所有文件识别成功且格式一致";
      } else if (st.detecting > 0) {
        statusText.textContent = `正在识别 ${st.detecting} 份文件…`;
      } else if (st.failed > 0) {
        statusText.textContent = `有 ${st.failed} 份文件识别失败，请移除或新增自定义格式`;
      } else if (st.unresolvedMulti > 0) {
        statusText.textContent = `有 ${st.unresolvedMulti} 份文件匹配到多个解析器，请在列表中指定`;
      } else if (st.isMixed) {
        statusText.textContent = `检测到 ${st.uniqueIds.length} 种格式混传，请移除不同格式文件`;
      } else if (st.ready) {
        statusText.textContent = `✓ 已就绪：${st.total} 份文件将使用「${st.resolvedParser.label}」解析`;
      }

      if (submitBtn) {
        submitBtn.disabled = !st.ready;
      }
      if (onChange) onChange(st);
    }

    function addEntries(rawList) {
      const added = [];
      for (const entry of rawList) {
        const dup = items.some(it => it.name === entry.name && it.size === entry.size);
        if (dup) continue;
        const uid = `${prefix}-row-${nextSeq++}`;
        const matches = detectMatchesForName(entry.name, entry.forcedMatches);
        const row = {
          uid,
          name: entry.name,
          size: entry.size,
          file: entry.file || null,
          status: "detecting",
          matches,
          selectedParserId: ""
        };
        items.push(row);
        added.push(row);
      }
      if (!added.length) return;
      render();
      setTimeout(() => {
        for (const row of added) {
          if (row.matches.length === 1) {
            row.status = "matched";
            row.selectedParserId = row.matches[0].id;
          } else if (row.matches.length > 1) {
            row.status = "multi";
            row.selectedParserId = "";
          } else {
            row.status = "failed";
            row.selectedParserId = "";
          }
        }
        render();
      }, 120);
    }

    pickBtn.addEventListener("click", (e) => {
      e.stopPropagation();
      fileInput.value = "";
      fileInput.click();
    });

    dropzone.addEventListener("click", (e) => {
      if (e.target.closest("button, a, select, input")) return;
      fileInput.value = "";
      fileInput.click();
    });

    fileInput.addEventListener("change", () => {
      const files = Array.from(fileInput.files || []);
      if (files.length) {
        addEntries(files.map(f => ({ name: f.name, size: f.size, file: f })));
      }
      fileInput.value = "";
    });

    dropzone.addEventListener("dragover", (e) => {
      e.preventDefault();
      dropzone.classList.add("is-dragover");
    });
    dropzone.addEventListener("dragleave", () => {
      dropzone.classList.remove("is-dragover");
    });
    dropzone.addEventListener("drop", (e) => {
      e.preventDefault();
      dropzone.classList.remove("is-dragover");
      const files = Array.from(e.dataTransfer?.files || []);
      if (files.length) {
        addEntries(files.map(f => ({ name: f.name, size: f.size, file: f })));
      }
    });

    clearBtn.addEventListener("click", () => {
      items = [];
      render();
    });

    tbody.addEventListener("click", (e) => {
      const btn = e.target.closest("[data-remove-row]");
      if (!btn) return;
      const uid = btn.getAttribute("data-remove-row");
      items = items.filter(it => it.uid !== uid);
      render();
    });

    tbody.addEventListener("change", (e) => {
      const sel = e.target.closest("[data-select-row]");
      if (!sel) return;
      const uid = sel.getAttribute("data-select-row");
      const row = items.find(it => it.uid === uid);
      if (row) {
        row.selectedParserId = sel.value || "";
        render();
      }
    });

    dropzone.querySelectorAll("[data-demo-preset]").forEach(btn => {
      btn.addEventListener("click", (e) => {
        e.stopPropagation();
        const preset = btn.getAttribute("data-demo-preset");
        items = [];
        if (preset === "unique") {
          addEntries([
            { name: "张哲（2020-2023）.xls", size: 223410, forcedMatches: ["guojin.statement-ooxml.v1"] },
            { name: "张哲（2024-2026）.xls", size: 318920, forcedMatches: ["guojin.statement-ooxml.v1"] }
          ]);
        } else if (preset === "multi") {
          addEntries([
            {
              name: "张哲（2020-2023）.xls",
              size: 223410,
              forcedMatches: ["guojin.statement-ooxml.v1", "custom.guojin_statement.v1"]
            }
          ]);
        } else if (preset === "failed") {
          addEntries([
            { name: "张哲（2020-2023）.xls", size: 223410, forcedMatches: ["guojin.statement-ooxml.v1"] },
            { name: "中信证券_2026历史成交.csv", size: 48200, forcedMatches: [] }
          ]);
        } else if (preset === "mixed") {
          addEntries([
            { name: "张哲（2020-2023）.xls", size: 223410, forcedMatches: ["guojin.statement-ooxml.v1"] },
            { name: "张哲_20261105_客户普通账户对账单.xls", size: 168400, forcedMatches: ["guojin.statement-multisheet.v1"] }
          ]);
        }
      });
    });

    if (submitBtn) {
      submitBtn.addEventListener("click", () => {
        const st = computeState();
        if (!st.ready) return;
        if (onSubmit) onSubmit(st);
      });
    }

    render();
    return {
      getState: computeState,
      clear: () => { items = []; render(); }
    };
  }

  window.DashuStatementUploadBox = {
    PARSER_CATALOG,
    mount: mountStatementUploadBox
  };
})();
