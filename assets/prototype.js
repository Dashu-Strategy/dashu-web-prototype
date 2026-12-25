(() => {
  const stateKey = "dashu-prototype-state-v7";
  const themeStorageKey = "dashu-prototype-theme";
  const query = new URLSearchParams(window.location.search);
  const VALID_THEMES = ["navy", "crimson", "slate", "emerald"];
  let theme = query.get("theme") || localStorage.getItem(themeStorageKey) || "navy";
  if (!VALID_THEMES.includes(theme)) theme = "navy";
  document.documentElement.dataset.theme = theme;
  document.documentElement.dataset.style = "dense";
  const style = "dense";

  function setTheme(newTheme) {
    if (!VALID_THEMES.includes(newTheme)) return;
    theme = newTheme;
    document.documentElement.dataset.theme = theme;
    try {
      localStorage.setItem(themeStorageKey, theme);
    } catch (_) {}

    document.querySelectorAll("[data-theme-option]").forEach(el => {
      const active = el.dataset.themeOption === theme;
      el.setAttribute("aria-current", active ? "page" : "false");
    });
    document.querySelectorAll("[data-drawer-theme]").forEach(el => {
      const active = el.dataset.drawerTheme === theme;
      el.setAttribute("aria-current", active ? "page" : "false");
    });

    window.dispatchEvent(new CustomEvent("dashu:themechange", { detail: { theme } }));
  }

  // 1. Top 5 预置策略权威实证表（严格对齐 Strategy 21年与5年注册制实证报告）
  const STRATEGIES = [
    {
      code: "rc-v2", legacy: "—", recommended: true,
      name: "估值深度集中 + 极值门禁",
      features: "PE_TTM + 估值深度前4龙头(单股上限25%) + S7极值泡沫门禁(行业中位数PB≥4或PE≥50熔断) + ST买入门禁",
      w4Cagr: "14.35%", w4Drawdown: "-19.35%", delistCount: "3 只", mult21y: "16.48x",
      usage: "当代注册制实盘主力（成交笔数减半、规费节省36.3%、0微额碎股）",
      regimes: "2021–2025 累计收益 +90.55%，2026 样本外抗跌第一；21年5,072交易日审计0违规"
    },
    {
      code: "sme-v2", legacy: "—", recommended: false,
      name: "动态PE广覆盖等权",
      features: "PE_TTM + 行业共享SME等权 + S7合格个股豁免 + ST买入门禁",
      w4Cagr: "12.72%", w4Drawdown: "-19.59%", delistCount: "10 只", mult21y: "17.11x",
      usage: "21年广覆盖纯收益上界对照（持仓较分散）",
      regimes: "2006–2020 核准制旧时代尾部小票弹性领先，注册制时代踩雷多于 rc-v2"
    },
    {
      code: "rc-v1", legacy: "—", recommended: false,
      name: "估值深度集中（无极值门禁）",
      features: "PE_TTM + 估值深度前4(25%) + S7豁免（无极值熔断）",
      w4Cagr: "13.10%", w4Drawdown: "-18.69%", delistCount: "4 只", mult21y: "15.85x",
      usage: "集中持仓无极值门禁消融对照",
      regimes: "回撤稳健，用于对照 S7 极值泡沫门禁的净增贡献"
    },
    {
      code: "sme-v1", legacy: "01", recommended: false,
      name: "静态PE历史基线",
      features: "静态PE + SME等权 + S7豁免",
      w4Cagr: "11.66%", w4Drawdown: "-21.52%", delistCount: "15 只", mult21y: "15.44x",
      usage: "原 01 号历史基线归档（兼容旧实例）",
      regimes: "财报空窗期存在静态PE滞后缺陷，仅供历史基线核对"
    },
    {
      code: "orig-v1", legacy: "03", recommended: false,
      name: "大数原著经典锚点",
      features: "静态PE + PER_COMPANY单公司预算 + 原著S7严格门",
      w4Cagr: "9.63%*", w4Drawdown: "-13.42%*", delistCount: "理论锚点", mult21y: "历史参照",
      usage: "原著经典理论基准锚点",
      regimes: "严格单公司上限与行业门禁，资金利用率偏保守"
    }
  ];

  // 1.1 策略二类与三类参数权威默认值 (100% 对齐 configs/research/*.yaml)
  const COMMON_PARAM_DEFAULTS = {
    profit_reinvestment: true,
    allocation_profile: "ORIGINAL_SCHEME_4_P100",
    sell_scheme: "fixed",
    b2_target_mode: "EQUAL_SHARES",
    b2_fixed_notional: "",
    capital_budget_model: "REALIZED_CAPITAL_COST",
    rebalance_sell_buffer_ratio: "0.03",
    "rules.G.ST": true,
    "rules.P.TARGET.SELL": false
  };

  const PRESET_PARAM_DEFAULTS = {
    "rc-v2": {
      ...COMMON_PARAM_DEFAULTS,
      individual_pe_metric: "pe_ttm",
      b1_budget_mode: "INDUSTRY_SHARED_RANKED_COMPACT",
      b1_minimum_opening_ratio: "0.25",
      s7_b1_policy: "ALLOW_QUALIFIED_B1_BELOW_EXTREME"
    },
    "sme-v2": {
      ...COMMON_PARAM_DEFAULTS,
      individual_pe_metric: "pe_ttm",
      b1_budget_mode: "INDUSTRY_SHARED_STRICT_SME_PRIORITY",
      b1_minimum_opening_ratio: "0",
      s7_b1_policy: "ALLOW_QUALIFIED_B1"
    },
    "rc-v1": {
      ...COMMON_PARAM_DEFAULTS,
      individual_pe_metric: "pe_ttm",
      b1_budget_mode: "INDUSTRY_SHARED_RANKED_COMPACT",
      b1_minimum_opening_ratio: "0.25",
      s7_b1_policy: "ALLOW_QUALIFIED_B1"
    },
    "sme-v1": {
      ...COMMON_PARAM_DEFAULTS,
      individual_pe_metric: "pe",
      b1_budget_mode: "INDUSTRY_SHARED_STRICT_SME_PRIORITY",
      b1_minimum_opening_ratio: "0",
      s7_b1_policy: "ALLOW_QUALIFIED_B1"
    },
    "orig-v1": {
      ...COMMON_PARAM_DEFAULTS,
      individual_pe_metric: "pe",
      b1_budget_mode: "PER_COMPANY",
      b1_minimum_opening_ratio: "0",
      s7_b1_policy: "APPLY_INDUSTRY_MEDIAN"
    }
  };

  const STRATEGY_PARAM_META = {
    common: [
      {
        key: "profit_reinvestment",
        label: "组合盈利再投资",
        type: "boolean",
        desc: "大数投资两分法：开启后落袋盈利滚入规划资金再投资；关闭则仅按固定计划预算投资",
        options: [
          { value: true, label: "开启 (盈利计入可买额度，复利滚存)" },
          { value: false, label: "关闭 (仅使用本金预算，盈利落袋隔离)" }
        ]
      },
      {
        key: "allocation_profile",
        label: "宏观目标仓位方案",
        type: "select",
        desc: "高位统一按 PB≥2.5 或 PE≥25 降至 50%；差异在于低估满仓门槛与 90%/100% 上限（点击右侧查看曲线与实证）",
        options: [
          { value: "ORIGINAL_SCHEME_4_P100", label: "方案四 100% · 低估 PB≤1.5/PE≤15 达 100% (上限 100%，默认推荐)" },
          { value: "ORIGINAL_SCHEME_4", label: "方案四 95% · 低估 PB≤1.5/PE≤15 达 95% (上限 90%)" },
          { value: "ORIGINAL_SCHEME_3", label: "方案三 · 低估 PB≤1.3/PE≤13 达 95% (上限 90%，夏普最优)" },
          { value: "ORIGINAL_SCHEME_2", label: "方案二 · 低估 PB≤1.2/PE≤12 达 95% (上限 90%)" },
          { value: "ORIGINAL_SCHEME_1", label: "方案一 · 低估 PB≤1.0/PE≤10 达 95% (上限 90%，原著经典)" }
        ]
      },
      {
        key: "sell_scheme",
        label: "减半卖出方案",
        type: "select",
        desc: "持仓个股盈利达标后的卖出一半规则（原著S1-S4）",
        options: [
          { value: "fixed", label: "固定倍数 S1 (翻倍减半，持有满5年免首档)" },
          { value: "by_entry", label: "入场估值 S2 (按入场PB动态映射 50%~100% 目标)" },
          { value: "by_market", label: "市场估值 S3 (按市场整体PB动态映射目标)" },
          { value: "by_time", label: "持仓时间复利 S4 (按年复利增长率递进减半)" }
        ]
      },
      {
        key: "rules.G.ST",
        label: "ST 股票买入门禁",
        type: "boolean",
        desc: "严格拦截 ST、*ST 及退市警示股票开仓信号（强烈建议开启）",
        options: [
          { value: true, label: "开启 (严格拦截 ST 股票买入，推荐)" },
          { value: false, label: "关闭 (不拦截 ST 股票买入，风险极高)" }
        ]
      },
      {
        key: "rules.P.TARGET.SELL",
        label: "组合超额卖出 (S6/S9)",
        type: "boolean",
        desc: "当股票总市值超出宏观目标仓位+缓冲线时，是否自动建议卖出平仓",
        options: [
          { value: false, label: "关闭 (默认 · 不因仓位超标主动减持)" },
          { value: true, label: "开启 (当持仓超限时生成平仓卖出建议)" }
        ]
      },
      {
        key: "rebalance_sell_buffer_ratio",
        label: "组合卖出触发缓冲比例",
        type: "number",
        desc: "仅在开启组合超额卖出时生效：实际仓位超过目标仓位该比例时触发卖出",
        unit: "%",
        min: 0,
        max: 20,
        step: 0.5,
        dependsOn: { key: "rules.P.TARGET.SELL", value: true }
      }
    ],
    advanced: [
      {
        key: "individual_pe_metric",
        label: "个股市盈率 (PE) 口径",
        type: "select",
        desc: "个股低估判定与排序时所采用的市盈率口径",
        options: [
          { value: "pe_ttm", label: "滚动市盈率 pe_ttm (推荐 · 消除财报披露空窗期滞后)" },
          { value: "pe", label: "静态市盈率 pe (原著历史基线口径 · 易受年报断崖影响)" }
        ]
      },
      {
        key: "b1_budget_mode",
        label: "B1 行业预算分配模式",
        type: "select",
        desc: "决定同行业多个低估候选股票如何分配行业预算（核心算法差异项）",
        options: [
          { value: "INDUSTRY_SHARED_RANKED_COMPACT", label: "真实估值深度择优集中前 K 只 (推荐 · 杜绝碎股)" },
          { value: "INDUSTRY_SHARED_STRICT_SME_PRIORITY", label: "行业共享 · 中小企业优先等权切分" },
          { value: "PER_COMPANY", label: "逐公司独立预算 (原著理论锚点 · 资金利用偏保守)" },
          { value: "INDUSTRY_SHARED_STRICT", label: "行业共享 · 严格等分切分" },
          { value: "INDUSTRY_SHARED_TIERED", label: "行业共享 · 估值层级累进分享" }
        ]
      },
      {
        key: "b1_minimum_opening_ratio",
        label: "单标的建仓配额底线",
        type: "select",
        desc: "单只个股至少分得行业预算的最低比例（如 25% 对应最多选拔 4 只龙头）",
        options: [
          { value: "0.25", label: "25% (单行业最多 4 只龙头，饱满建仓)" },
          { value: "0.33", label: "33% (单行业最多 3 只龙头)" },
          { value: "0.20", label: "20% (单行业最多 5 只龙头)" },
          { value: "0", label: "0% (不设单股下限，合格候选全部参与等分)" }
        ],
        disabledWhen: { key: "b1_budget_mode", value: "PER_COMPANY", note: "逐公司独立预算模式不适用行业共享配额底线" }
      },
      {
        key: "s7_b1_policy",
        label: "S7 行业高估对 B1 策略",
        type: "select",
        desc: "当行业中位数处于高估时，个股若自身低估的准入处理策略",
        options: [
          { value: "ALLOW_QUALIFIED_B1_BELOW_EXTREME", label: "极值泡沫熔断 (行业PB≥4或PE≥50坚决阻断，推荐)" },
          { value: "ALLOW_QUALIFIED_B1", label: "合格个股豁免 (只要个股低估即允许买入，无极值阻断)" },
          { value: "APPLY_INDUSTRY_MEDIAN", label: "严格门控 (行业高估无条件拦截全部买入，原著严格门)" }
        ]
      },
      {
        key: "b2_target_mode",
        label: "下跌补仓 (B2) 计算模式",
        type: "select",
        desc: "下跌触发补仓时，计算应补买入数量的算法模式",
        options: [
          { value: "EQUAL_SHARES", label: "等股数补仓 (默认 · 补仓股数等于当前持仓股数)" },
          { value: "FIXED_NOTIONAL", label: "固定名义金额补仓 (按预设固定资金额度补仓)" }
        ]
      },
      {
        key: "b2_fixed_notional",
        label: "固定名义补仓金额 (元)",
        type: "number",
        desc: "仅在选择固定名义金额补仓时生效，单次补仓目标金额",
        unit: "元",
        min: 1000,
        step: 1000,
        dependsOn: { key: "b2_target_mode", value: "FIXED_NOTIONAL" }
      },
      {
        key: "capital_budget_model",
        label: "买入资本预算口径",
        type: "select",
        desc: "计算可用可投额度与买入预算时对持仓资产的评估口径",
        options: [
          { value: "REALIZED_CAPITAL_COST", label: "实际发生资本成本法 (默认 · 严格基于持仓占用本金)" },
          { value: "MARKET_VALUE", label: "持仓市值法 (按股票最新市值评估占用)" }
        ]
      }
    ]
  };

  function formatParamValue(key, val) {
    if (val === undefined || val === null || val === "") return "未设置";
    if (key === "rebalance_sell_buffer_ratio") {
      const num = parseFloat(val);
      return isNaN(num) ? String(val) : `${(num * 100).toFixed(1).replace(/\.0$/, "")}%`;
    }
    if (key === "b2_fixed_notional") {
      const num = parseFloat(val);
      return isNaN(num)
        ? String(val)
        : `¥${num.toLocaleString("zh-CN", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
    }
    for (const group of [STRATEGY_PARAM_META.common, STRATEGY_PARAM_META.advanced]) {
      const field = group.find(f => f.key === key);
      if (field && field.options) {
        const opt = field.options.find(o => o.value === val);
        if (opt) return opt.label.split(" (")[0];
      }
    }
    return String(val);
  }

  function computeParamDiffs(strategyCode, params) {
    const defaults = PRESET_PARAM_DEFAULTS[strategyCode] || PRESET_PARAM_DEFAULTS["rc-v2"];
    if (!params) return [];
    const diffs = [];

    const allFields = [...STRATEGY_PARAM_META.common, ...STRATEGY_PARAM_META.advanced];
    for (const field of allFields) {
      const key = field.key;
      // 检查依赖关系
      if (field.dependsOn) {
        const parentVal = params[field.dependsOn.key];
        if (parentVal !== field.dependsOn.value) continue;
      }
      // 检查禁用状态
      if (field.disabledWhen) {
        const disableParent = params[field.disabledWhen.key];
        if (disableParent === field.disabledWhen.value) continue;
      }

      let currentVal = params[key];
      let defaultVal = defaults[key];

      // 数字字段归一化比较
      if (key === "rebalance_sell_buffer_ratio") {
        const cNum = parseFloat(currentVal);
        const dNum = parseFloat(defaultVal);
        if (!isNaN(cNum) && !isNaN(dNum) && Math.abs(cNum - dNum) < 0.0001) continue;
      } else if (key === "b1_minimum_opening_ratio") {
        if (String(currentVal) === String(defaultVal)) continue;
      }

      if (currentVal !== undefined && currentVal !== defaultVal) {
        diffs.push({
          key,
          label: field.label,
          defaultVal,
          currentVal,
          defaultLabel: formatParamValue(key, defaultVal),
          currentLabel: formatParamValue(key, currentVal),
          group: STRATEGY_PARAM_META.common.some(f => f.key === key) ? "common" : "advanced"
        });
      }
    }
    return diffs;
  }

  // 2. 默认底层账号（严格不包含计划资金字段，包含完整流水、持仓与账单记录）
  const DEFAULT_ACCOUNTS = [
    {
      id: "acct-gj",
      name: "国金主账户",
      broker: "国金证券",
      externalId: "GK-2048",
      note: "日常实盘主力账户",
      coverage: "2025.12.01 — 2026.11.27",
      cashBalance: "¥206,938.50",
      totalEventsCount: 128,
      ledgerEvents: [
        { id: "TRD-20261128-001", date: "2026-11-28", type: "买入", category: "TRADE", symbol: "600036.SH", name: "招商银行", qty: "300", price: "38.45", amount: "-¥11,535.00", fee: "¥5.77", sourceFile: "20261128_国金证券交割单.xlsx" },
        { id: "TRD-20261128-002", date: "2026-11-28", type: "买入", category: "TRADE", symbol: "601398.SH", name: "工商银行", qty: "2,000", price: "5.38", amount: "-¥10,760.00", fee: "¥5.38", sourceFile: "20261128_国金证券交割单.xlsx" },
        { id: "TRD-20261128-003", date: "2026-11-28", type: "卖出", category: "TRADE", symbol: "600519.SH", name: "贵州茅台", qty: "100", price: "1552.00", amount: "+¥155,200.00", fee: "¥155.20", sourceFile: "20261128_国金证券交割单.xlsx" },
        { id: "TRD-20261128-004", date: "2026-11-28", type: "卖出", category: "TRADE", symbol: "000002.SZ", name: "万科A", qty: "1,000", price: "8.15", amount: "+¥8,150.00", fee: "¥8.15", sourceFile: "20261128_国金证券交割单.xlsx" },
        { id: "CSH-20261125-001", date: "2026-11-25", type: "红利入账", category: "CASH", symbol: "600036.SH", name: "招商银行", qty: "—", price: "—", amount: "+¥4,800.00", fee: "¥0.00", sourceFile: "20261125_国金对账单.xlsx" },
        { id: "CSH-20261110-001", date: "2026-11-10", type: "银证转入", category: "CASH", symbol: "—", name: "资金出入", qty: "—", price: "—", amount: "+¥50,000.00", fee: "¥0.00", sourceFile: "20261110_国金对账单.xlsx" }
      ],
      snapshotHoldings: [
        { symbol: "600036.SH", name: "招商银行", category: "策略范围A股", industry: "银行", qty: "3,000", price: "38.50", mktVal: "¥115,500.00" },
        { symbol: "601398.SH", name: "工商银行", category: "策略范围A股", industry: "银行", qty: "20,000", price: "5.40", mktVal: "¥108,000.00" },
        { symbol: "000725.SZ", name: "京东方A", category: "策略范围A股", industry: "电子", qty: "25,000", price: "4.08", mktVal: "¥102,000.00" },
        { symbol: "600019.SH", name: "宝钢股份", category: "策略范围A股", industry: "钢铁", qty: "12,000", price: "6.52", mktVal: "¥78,240.00" },
        { symbol: "510300.SH", name: "沪深300ETF", category: "非A股/场内ETF", industry: "场内基金", qty: "15,000", price: "3.92", mktVal: "¥58,800.00" },
        { symbol: "00700", name: "腾讯控股", category: "港股通豁免", industry: "通信服务", qty: "200", price: "395.00", mktVal: "¥79,000.00" }
      ],
      importBatches: [
        { fileName: "20261128_国金证券交割单.xlsx", importDate: "2026-11-28 16:32", range: "2026.11.28 — 2026.11.28", rowsCount: 4, status: "SUCCESS" },
        { fileName: "20261127_国金交割单.xlsx", importDate: "2026-11-27 17:05", range: "2026.11.21 — 2026.11.27", rowsCount: 18, status: "SUCCESS" },
        { fileName: "20261120_国金月度对账单.xlsx", importDate: "2026-11-20 18:20", range: "2026.10.01 — 2026.11.20", rowsCount: 65, status: "SUCCESS" }
      ]
    },
    {
      id: "acct-sim",
      name: "空仓起点 · 模拟跟单",
      broker: "待绑定（空仓起点）",
      externalId: "EMPTY-START",
      bindingStatus: "UNBOUND_EMPTY",
      note: "空仓建号自动登记；首次导入交割单时认领绑定真实券商账号",
      coverage: "2026.05.20 起",
      cashBalance: "¥1,000,000.00",
      totalEventsCount: 1,
      ledgerEvents: [
        { id: "SIM-20260520-INIT", date: "2026-05-20", type: "初始建账资金", category: "CASH", symbol: "—", name: "基线初始资金", qty: "—", price: "—", amount: "+¥1,000,000.00", fee: "¥0.00", sourceFile: "系统自动创建" }
      ],
      snapshotHoldings: [],
      importBatches: [
        { fileName: "init_empty_baseline.json", importDate: "2026-05-20 09:30", range: "2026.05.20 — 2026.05.20", rowsCount: 1, status: "SUCCESS" }
      ]
    },
    {
      id: "acct-unused",
      name: "备用中性账号",
      broker: "中性 CSV",
      externalId: "CSV-STANDBY",
      note: "暂无绑定实例的备用账号",
      coverage: "暂无流水",
      cashBalance: "¥0.00",
      totalEventsCount: 0,
      ledgerEvents: [],
      snapshotHoldings: [],
      importBatches: []
    }
  ];

  // 演示交割单解析样本（用于上传预览与确认写入流）
  const SAMPLE_PARSED_STATEMENT = {
    fileName: "20261128_国金证券交割单.xlsx",
    broker: "国金证券",
    accountExternalId: "GK-2048",
    dateRange: "2026-11-28 ~ 2026-11-28",
    totalRows: 4,
    newRowsCount: 3,
    dupRowsCount: 1,
    expectedCashAfter: "¥206,938.50",
    cashDiffEstimate: "+¥18.50 (对账正常)",
    rows: [
      { id: "TRD-20261128-005", date: "2026-11-28", type: "买入", symbol: "601988.SH", name: "中国银行", qty: "2,200", price: "4.79", amount: "¥10,538.00", fee: "¥5.27", status: "NEW", statusLabel: "新增入库" },
      { id: "TRD-20261128-004", date: "2026-11-28", type: "卖出", symbol: "000002.SZ", name: "万科A", qty: "1,000", price: "8.15", amount: "¥8,150.00", fee: "¥8.15", status: "NEW", statusLabel: "新增入库" },
      { id: "CSH-20261128-001", date: "2026-11-28", type: "红利入账", symbol: "601398.SH", name: "工商银行", qty: "—", price: "—", amount: "+¥1,500.00", fee: "¥0.00", status: "NEW", statusLabel: "新增入库" },
      { id: "TRD-20261128-001", date: "2026-11-28", type: "买入", symbol: "600036.SH", name: "招商银行", qty: "300", price: "38.45", amount: "¥11,535.00", fee: "¥5.77", status: "DUPLICATE", statusLabel: "重复已跳过" }
    ]
  };

  // 3. 默认实盘实例数据（对齐真实资金重建与对账防线）
  const DEFAULT_INSTANCES = [
    {
      id: "inst-morning",
      name: "晨星实盘",
      strategy: "rc-v2",
      accountId: "acct-gj",
      status: "RUNNING",
      createdDate: "2026-07-14",
      baselineDate: "2026-07-13",
      latestScanDate: "2026-11-27",
      snapshotDate: "2026-11-27",
      snapshotAgeDays: 0,
      kpis: {
        planningCapital: "¥500,000.00",
        currentCapital: "¥542,100.00",
        investedCost: "¥335,180.00",
        realizedProfit: "+¥42,100.00",
        availableBudget: "¥206,920.00",
        portfolioHeadroom: "¥98,500.00",
        brokerCash: "¥206,938.50",
        cashDifference: "+¥18.50",
        autoRepairStatus: "正常 (差额 ≤ ¥100)",
        targetRatio: "80.00%",
        stratPosCount: 4,
        exemptPosCount: 2,
        holdingsMktVal: "¥538,540.00",
        holdingsUnrealizedPnl: "+¥20,470.00"
      },
      // 扫描记录与建议（严格仅 BUY / SELL）
      scans: [
        {
          date: "2026-11-27",
          status: "COMPLETED",
          summary: "5 笔交易建议（3 买入 / 2 卖出），其中 4 笔就绪、1 笔待核对",
          evalCount: 5216,
          signalsCount: 744,
          adviceCount: 5,
          advices: [
            { id: "adv-20261127-01", direction: "BUY", symbol: "600036.SH", name: "招商银行", industry: "银行", refPrice: "38.50", qty: "300", amount: "¥11,550.00", pb: "0.85", peTtm: "5.82", rule: "B1 初始建仓", status: "READY", reviewNote: "估值深度排名前 4 头部龙头" },
            { id: "adv-20261127-02", direction: "BUY", symbol: "601398.SH", name: "工商银行", industry: "银行", refPrice: "5.40", qty: "2,000", amount: "¥10,800.00", pb: "0.58", peTtm: "5.10", rule: "B1 初始建仓", status: "READY", reviewNote: "估值深度前列" },
            { id: "adv-20261127-03", direction: "BUY", symbol: "601988.SH", name: "中国银行", industry: "银行", refPrice: "4.80", qty: "2,200", amount: "¥10,560.00", pb: "0.54", peTtm: "4.95", rule: "B1 初始建仓", status: "NEEDS_REVIEW", reviewNote: "扫描日参考收盘价资料待核对" },
            { id: "adv-20261127-04", direction: "SELL", symbol: "600519.SH", name: "贵州茅台", industry: "食品饮料", refPrice: "1550.00", qty: "100", amount: "¥155,000.00", pb: "8.90", peTtm: "26.50", rule: "S1 周期目标达成", status: "READY", reviewNote: "持仓满期收益达标减持" },
            { id: "adv-20261127-05", direction: "SELL", symbol: "000002.SZ", name: "万科A", industry: "房地产", refPrice: "8.20", qty: "1,000", amount: "¥8,200.00", pb: "0.62", peTtm: "—", rule: "S8 风险退市保护", status: "READY", reviewNote: "触发特定风险门禁卖出" }
          ],
          holdings: [
            { symbol: "600036.SH", name: "招商银行", category: "策略范围A股", industry: "银行", qty: 3000, price: "38.50", mktVal: "¥115,500.00", weight: "21.31%", avgCost: "¥33.71", pnl: "+¥14,370.00", pnlPct: "+14.20%", pb: "0.85", peTtm: "5.82" },
            { symbol: "601398.SH", name: "工商银行", category: "策略范围A股", industry: "银行", qty: 20000, price: "5.40", mktVal: "¥108,000.00", weight: "19.92%", avgCost: "¥5.12", pnl: "+¥5,600.00", pnlPct: "+5.47%", pb: "0.58", peTtm: "5.10" },
            { symbol: "000725.SZ", name: "京东方A", category: "策略范围A股", industry: "电子", qty: 25000, price: "4.08", mktVal: "¥102,000.00", weight: "18.82%", avgCost: "¥4.38", pnl: "-¥7,500.00", pnlPct: "-6.85%", pb: "1.12", peTtm: "18.40" },
            { symbol: "600019.SH", name: "宝钢股份", category: "策略范围A股", industry: "钢铁", qty: 12000, price: "6.52", mktVal: "¥78,240.00", weight: "14.43%", avgCost: "—", pnl: "未知", pnlPct: "—", pb: "0.64", peTtm: "11.20", note: "期初建仓成本依据未记录" },
            { symbol: "510300.SH", name: "沪深300ETF", category: "非A股/场内ETF", industry: "场内基金", qty: 15000, price: "3.92", mktVal: "¥58,800.00", weight: "10.85%", avgCost: "¥3.80", pnl: "+¥1,800.00", pnlPct: "+3.16%", pb: "—", peTtm: "—", note: "规则自动豁免 · 预算外持仓" },
            { symbol: "00700", name: "腾讯控股", category: "港股通豁免", industry: "通信服务", qty: 200, price: "395.00", mktVal: "¥79,000.00", weight: "14.57%", avgCost: "¥360.00", pnl: "+¥7,000.00", pnlPct: "+9.72%", pb: "3.80", peTtm: "19.50", note: "港股通5位代码规则级识别豁免" }
          ],
          funnel: {
            evaluated: 5216,
            signals: 744,
            gatePassed: 18,
            intents: 5,
            residuals: [
              { reason: "INDUSTRY_VALUATION_TARGET_LIMIT", count: 9, desc: "申万一级行业估值加权上限限制" },
              { reason: "PORTFOLIO_LIMIT", count: 3, desc: "组合买入上限/总体持仓上限限制" },
              { reason: "CAPITAL_LIMIT", count: 1, desc: "当前可用规划资金已占满" }
            ]
          }
        },
        {
          date: "2026-11-26",
          status: "COMPLETED",
          summary: "0 笔交易建议（全市场估值极值门禁触发或行业上限已满）",
          evalCount: 5214,
          signalsCount: 710,
          adviceCount: 0,
          advices: [],
          holdings: [],
          funnel: {
            evaluated: 5214,
            signals: 710,
            gatePassed: 0,
            intents: 0,
            residuals: [
              { reason: "INDUSTRY_VALUATION_TARGET_LIMIT", count: 12, desc: "申万一级行业估值加权上限限制" }
            ]
          }
        },
        {
          date: "2026-11-25",
          status: "COMPLETED",
          summary: "2 笔历史买入建议",
          evalCount: 5210,
          signalsCount: 705,
          adviceCount: 2,
          advices: [
            { id: "adv-20261125-01", direction: "BUY", symbol: "600036.SH", name: "招商银行", industry: "银行", refPrice: "38.20", qty: "300", amount: "¥11,460.00", pb: "0.84", peTtm: "5.78", rule: "B1 初始建仓", status: "READY", reviewNote: "历史估值前列建仓" },
            { id: "adv-20261125-02", direction: "BUY", symbol: "601288.SH", name: "农业银行", industry: "银行", refPrice: "4.70", qty: "3,000", amount: "¥14,100.00", pb: "0.52", peTtm: "4.88", rule: "B1 初始建仓", status: "READY", reviewNote: "历史估值前列建仓" }
          ],
          holdings: [],
          funnel: {
            evaluated: 5210,
            signals: 705,
            gatePassed: 2,
            intents: 2,
            residuals: []
          }
        }
      ],
      // 可关联标准成交流水（含系统交易编号）
      candidateFills: [
        { fillId: "TRD-20261128-001", symbol: "600036.SH", direction: "BUY", date: "2026-11-28", qty: 300, price: "38.45", amount: "¥11,535.00", matchedAdviceId: "adv-20261127-01" },
        { fillId: "TRD-20261128-002", symbol: "601398.SH", direction: "BUY", date: "2026-11-28", qty: 2000, price: "5.38", amount: "¥10,760.00", matchedAdviceId: "adv-20261127-02" },
        { fillId: "TRD-20261128-003", symbol: "600519.SH", direction: "SELL", date: "2026-11-28", qty: 100, price: "1552.00", amount: "¥155,200.00", matchedAdviceId: "adv-20261127-04" },
        { fillId: "TRD-20261128-004", symbol: "000002.SZ", direction: "SELL", date: "2026-11-28", qty: 1000, price: "8.15", amount: "¥8,150.00", matchedAdviceId: "adv-20261127-05" }
      ],
      // 现有关联关系 adviceId -> [fillIds]
      associations: {
        "adv-20261127-01": ["TRD-20261128-001"],
        "adv-20261127-04": ["TRD-20261128-003"]
      },
      // 非建议交易披露（未关联成交）
      unlinkedFills: [
        { fillId: "TRD-20261120-099", symbol: "600887.SH", name: "伊利股份", direction: "BUY", date: "2026-11-20", qty: 500, amount: "¥13,500.00", note: "自主买入 · 正常计入持仓与资金占用" },
        { fillId: "TRD-20261115-045", symbol: "601899.SH", name: "紫金矿业", direction: "BUY", date: "2026-11-15", qty: 800, amount: "¥12,428.00", note: "自主买入 · 正常计入持仓与资金占用" }
      ],
      // 组合净值曲线（实际执行 vs 严格按建议理论影子 vs 精选指数比较基准）
      navPerformance: {
        shadowStatus: "STALE", // READY | STALE | NOT_GENERATED
        shadowAsOfDate: "2026-11-20",
        actualAsOfDate: "2026-11-27",
        defaultBenchmark: "H00985.CSI",
        benchmarkOptions: [
          { code: "H00985.CSI", name: "中证全指全收益", returnType: "total_return", factor: 1.32, available: true, endDate: "2026-11-27" },
          { code: "H00300.CSI", name: "沪深300全收益", returnType: "total_return", factor: 1.18, available: true, endDate: "2026-11-27" },
          { code: "H00905.CSI", name: "中证500全收益", returnType: "total_return", factor: 1.44, available: true, endDate: "2026-11-27" },
          { code: "H00852.CSI", name: "中证1000全收益", returnType: "total_return", factor: 1.56, available: true, endDate: "2026-11-27" },
          { code: "000300.SH", name: "沪深300", returnType: "price", factor: 1.00, available: true, endDate: "2026-11-27" },
          { code: "000001.SH", name: "上证指数", returnType: "price", factor: 0.86, available: true, endDate: "2026-11-27" }
        ],
        metrics: {
          actualReturn: "+8.42%",
          actualMaxDd: "-4.15%",
          shadowReturn: "+9.35%",
          shadowMaxDd: "-3.62%",
          executionGap: "-0.93%",
          benchmarkReturn: "+3.65%"
        },
        shadowReadyMetrics: {
          shadowReturn: "+10.18%",
          shadowMaxDd: "-3.62%",
          executionGap: "-1.76%"
        },
        points: [
          { date: "2026-07-13", actual: 1.0000, shadow: 1.0000, hs300: 1.0000, actualEquity: "¥500,000", shadowEquity: "¥500,000" },
          { date: "2026-07-24", actual: 1.0120, shadow: 1.0145, hs300: 1.0090, actualEquity: "¥506,000", shadowEquity: "¥507,250" },
          { date: "2026-08-03", actual: 1.0215, shadow: 1.0260, hs300: 1.0160, actualEquity: "¥510,750", shadowEquity: "¥513,000" },
          { date: "2026-08-14", actual: 1.0310, shadow: 1.0375, hs300: 1.0225, actualEquity: "¥515,500", shadowEquity: "¥518,750" },
          { date: "2026-08-25", actual: 1.0240, shadow: 1.0320, hs300: 1.0110, actualEquity: "¥512,000", shadowEquity: "¥516,000" },
          { date: "2026-09-04", actual: 1.0385, shadow: 1.0460, hs300: 1.0195, actualEquity: "¥519,250", shadowEquity: "¥523,000" },
          { date: "2026-09-15", actual: 1.0160, shadow: 1.0265, hs300: 0.9960, actualEquity: "¥508,000", shadowEquity: "¥513,250" },
          { date: "2026-09-25", actual: 0.9954, shadow: 1.0082, hs300: 0.9840, actualEquity: "¥497,700", shadowEquity: "¥504,100" },
          { date: "2026-10-09", actual: 1.0185, shadow: 1.0340, hs300: 1.0020, actualEquity: "¥509,250", shadowEquity: "¥517,000" },
          { date: "2026-10-16", actual: 1.0350, shadow: 1.0510, hs300: 1.0145, actualEquity: "¥517,500", shadowEquity: "¥525,500" },
          { date: "2026-10-23", actual: 1.0470, shadow: 1.0635, hs300: 1.0190, actualEquity: "¥523,500", shadowEquity: "¥531,750" },
          { date: "2026-10-30", actual: 1.0410, shadow: 1.0590, hs300: 1.0120, actualEquity: "¥520,500", shadowEquity: "¥529,500" },
          { date: "2026-11-06", actual: 1.0580, shadow: 1.0740, hs300: 1.0240, actualEquity: "¥529,000", shadowEquity: "¥537,000" },
          { date: "2026-11-13", actual: 1.0695, shadow: 1.0845, hs300: 1.0295, actualEquity: "¥534,750", shadowEquity: "¥542,250" },
          { date: "2026-11-20", actual: 1.0760, shadow: 1.0935, hs300: 1.0320, actualEquity: "¥538,000", shadowEquity: "¥546,750" },
          { date: "2026-11-27", actual: 1.0842, shadow: null, hs300: 1.0365, actualEquity: "¥542,100", shadowEquity: null }
        ],
        shadowPendingPoints: {
          "2026-11-27": { shadow: 1.1018, shadowEquity: "¥550,900" }
        }
      }
    },
    {
      id: "inst-empty",
      name: "模拟跟单",
      strategy: "sme-v2",
      accountId: "acct-sim",
      status: "RUNNING",
      createdDate: "2026-11-20",
      baselineDate: "2026-11-20",
      latestScanDate: "—",
      snapshotDate: "2026-11-20",
      snapshotAgeDays: 8,
      kpis: {
        planningCapital: "¥1,000,000.00",
        currentCapital: "¥1,000,000.00",
        investedCost: "¥0.00",
        realizedProfit: "¥0.00",
        availableBudget: "¥1,000,000.00",
        portfolioHeadroom: "¥800,000.00",
        brokerCash: "¥1,000,000.00",
        cashDifference: "¥0.00",
        autoRepairStatus: "账户资金账目完全守恒",
        targetRatio: "80.00%",
        stratPosCount: 0,
        exemptPosCount: 0,
        holdingsMktVal: "¥0.00",
        holdingsUnrealizedPnl: "¥0.00"
      },
      scans: [],
      candidateFills: [],
      associations: {},
      unlinkedFills: [],
      navPerformance: {
        shadowStatus: "NOT_GENERATED",
        shadowAsOfDate: null,
        actualAsOfDate: "2026-11-20",
        metrics: {
          actualReturn: "0.00%",
          actualMaxDd: "0.00%",
          shadowReturn: "—",
          shadowMaxDd: "—",
          executionGap: "—",
          benchmarkReturn: "—"
        },
        points: []
      }
    }
  ];

  const DATA_UPDATE_STAGES = [
    "校验交易日历与发布游标",
    "追补核心与执行原始行情 (Raw)",
    "刷新派生分析缓存 (Cache)",
    "核验内容身份与发布就绪"
  ];

  const SCAN_STAGES = [
    "核验账户快照与政策",
    "只读校验已发布行情与缓存",
    "执行大数策略信号计算",
    "生成交易建议与归档报告"
  ];

  const DEFAULT_SCHEDULED_JOBS = [
    {
      id: "job-preset-data-loop",
      name: "盘后循环数据更新",
      taskKind: "market_data_update",
      cronExpr: "30 17,21,6 * * *",
      calendarRule: "post_close_window",
      enabled: false,
      isPreset: true,
      lastRunAt: "2026-12-02 21:30"
    },
    {
      id: "job-preset-batch-scan",
      name: "开盘前全站批量扫描",
      taskKind: "batch_live_scan",
      cronExpr: "30 7 * * 1-5",
      calendarRule: "trading_day",
      enabled: false,
      isPreset: true,
      lastRunAt: "2026-12-02 07:30"
    }
  ];

  const DEFAULT_SYSTEM_SCHEDULE = {
    dataLoopEnabled: true,
    dataLoopStart: "17:30",
    dataLoopIntervalMin: 60,
    dataLoopStop: "06:30",
    preopenRecheck: "05:30",
    batchScanEnabled: true,
    batchScanTime: "07:30"
  };

  const DEFAULT_ADMIN_USERS = [
    { id: 1, email: "admin@dashu.local", isStaff: true, isSuperuser: true, instanceCount: 1, joinedDate: "2026-06-01", active: true, pendingActivation: false, emailNotifications: false },
    { id: 2, email: "user1@test.com", isStaff: false, instanceCount: 2, joinedDate: "2026-07-14", active: true, pendingActivation: false, emailNotifications: true },
    { id: 3, email: "user2@test.com", isStaff: false, instanceCount: 1, joinedDate: "2026-09-10", active: false, pendingActivation: true, emailNotifications: true },
    { id: 4, email: "ops@dashu.local", isStaff: true, isSuperuser: true, instanceCount: 1, joinedDate: "2026-08-01", active: true, pendingActivation: false, emailNotifications: false },
  ];

  const DEFAULT_ADMIN_TASK_HISTORY = [
    { taskId: "task-20261202-batch-ok", kind: "全站批量扫描", trigger: "定时 · 开盘前全站批量扫描", target: "开盘前全站批量扫描", stageLabel: "已完成 · 2 成功 / 0 跳过 / 0 失败", duration: "18.2s", status: "COMPLETED", startedAt: "2026-12-02 07:30:05", finishedAt: "2026-12-02 07:30:23", createdAt: "2026-12-02 07:30:05" },
    { taskId: "task-20261202-shadow-warn", kind: "影子净值推演", trigger: "扫描后自动", target: "UAT本地验证实盘实例-1204", stageLabel: "带警告 · NAV_NO_MARKET_DATES：尚无基线日之后的交易日行情，暂无法生成理论影子净值", duration: "0.2s", status: "WARNING", startedAt: "2026-12-02 07:30:24", finishedAt: "2026-12-02 07:30:24", createdAt: "2026-12-02 07:30:24" },
    { taskId: "task-20261202-batch-partial", kind: "全站批量扫描", trigger: "管理员手动", target: "手动 · 全站", stageLabel: "部分失败 · 1 成功 / 0 跳过 / 1 失败（旧实例: HANDOFF_STATUS_REJECTED: account status BLOCKED is not accepted by this operation; report=/data/broker-account/55fc/scans/.preparing/20261208-042221-10df43c3/account.published.2026-12-04.report.json; log=/data/broker-account/55fc/scans/.preparing/20261208-042221-10df43c3/account-published.log）", duration: "62.8s", status: "PARTIAL_FAILED", startedAt: "2026-12-02 07:15:10", finishedAt: "2026-12-02 07:16:13", createdAt: "2026-12-02 07:15:10" },
    { taskId: "task-20261201-data-fail", kind: "全局数据更新", trigger: "定时 · 盘后循环数据更新", target: "盘后循环数据更新", stageLabel: "TUSHARE_TOKEN_MISSING：未配置 Tushare Token", duration: "1.4s", status: "FAILED", startedAt: "2026-12-01 21:30:04", finishedAt: "2026-12-01 21:30:05", createdAt: "2026-12-01 21:30:04" },
    { taskId: "task-20261201-create", kind: "创建实盘实例", trigger: "用户手动", target: "UAT本地验证实盘实例-1204", stageLabel: "已完成 · 已创建实盘实例", duration: "0.6s", status: "COMPLETED", startedAt: "2026-12-01 18:10:01", finishedAt: "2026-12-01 18:10:02", createdAt: "2026-12-01 18:10:01" },
    { taskId: "task-20261201-cancel", kind: "全站批量扫描", trigger: "管理员手动", target: "手动 · 全站", stageLabel: "已由管理员强制取消", duration: "12.0s", status: "CANCELLED", startedAt: "2026-12-01 17:40:00", finishedAt: "2026-12-01 17:40:12", createdAt: "2026-12-01 17:40:00" }
  ];

  function readState() {
    let base = {
      activeInstanceId: "inst-morning",
      instances: DEFAULT_INSTANCES,
      accounts: DEFAULT_ACCOUNTS,
      onboarding: null,
      lastTask: null,
      demoBlockedMode: false,
      systemSchedule: { ...DEFAULT_SYSTEM_SCHEDULE },
      scheduledJobs: DEFAULT_SCHEDULED_JOBS.map(j => ({ ...j })),
      activeDataUpdateTask: null,
      activeScanTask: null,
      adminUsers: DEFAULT_ADMIN_USERS.map(u => ({ ...u })),
      adminTaskHistory: DEFAULT_ADMIN_TASK_HISTORY.map(t => ({ ...t }))
    };
    try {
      const saved = JSON.parse(localStorage.getItem(stateKey));
      if (saved && saved.instances) {
        base = {
          ...base,
          ...saved,
          systemSchedule: { ...DEFAULT_SYSTEM_SCHEDULE, ...(saved.systemSchedule || {}) },
          scheduledJobs: Array.isArray(saved.scheduledJobs) && saved.scheduledJobs.length ? saved.scheduledJobs : base.scheduledJobs,
          adminUsers: Array.isArray(saved.adminUsers) && saved.adminUsers.length ? saved.adminUsers : base.adminUsers,
          adminTaskHistory: Array.isArray(saved.adminTaskHistory) ? saved.adminTaskHistory : base.adminTaskHistory
        };
      }
    } catch (_) {}
    return base;
  }

  function writeState(st) {
    try {
      localStorage.setItem(stateKey, JSON.stringify(st));
    } catch (_) {}
  }

  const state = readState();

  // 当前活跃实例与底层账号解析
  let currentInstance = state.instances.find(item => item.id === state.activeInstanceId) || state.instances[0];
  const urlInst = query.get("instance");
  if (urlInst && state.instances.some(i => i.id === urlInst)) {
    currentInstance = state.instances.find(i => i.id === urlInst);
    state.activeInstanceId = currentInstance.id;
    writeState(state);
  }

  const THEME_OPTIONS = [
    { id: "navy", label: "投行深蓝", dotClass: "dot-navy" },
    { id: "crimson", label: "朱红鎏金", dotClass: "dot-crimson" },
    { id: "slate", label: "黑金雅致", dotClass: "dot-slate" },
    { id: "emerald", label: "经典墨绿", dotClass: "dot-emerald" },
  ];

  // 环境标识：DEV / UAT / PROD；发布版本与 git 信息作为次级信息
  const readMetaSha = () => {
    const el = document.querySelector('meta[name="dashu-proto-sha"]');
    return (el && el.getAttribute("content") || "").trim() || "local";
  };

  const applyEnvBadgeMeta = (badge, sha, builtAt) => {
    const label = sha || "local";
    const lines = ["环境：PROTOTYPE", "Web：prototype", `Git：${label}`];
    if (builtAt) lines.push(`构建：${builtAt}`);
    badge.title = lines.join("\n");
    const meta = badge.querySelector(".env-badge-meta");
    if (meta) meta.textContent = `proto · ${label}`;
  };

  const renderEnvBadge = () => {
    const topbar = document.querySelector(".topbar");
    if (!topbar || topbar.querySelector(".env-badge")) return;
    const badge = document.createElement("span");
    badge.className = "env-badge";
    const metaSha = readMetaSha();
    badge.innerHTML = '<span class="env-badge-dot"></span><strong>PROTO</strong><span class="env-badge-meta"></span>';
    applyEnvBadgeMeta(badge, metaSha, "");
    const actions = topbar.querySelector(".top-actions");
    if (actions) topbar.insertBefore(badge, actions);
    else topbar.appendChild(badge);

    // 线上访问时拉取最新 version.json（no-store）：更新徽章并自动避开过期 HTML 缓存
    if (location.protocol === "http:" || location.protocol === "https:") {
      fetch(`assets/version.json?t=${Date.now()}`, { cache: "no-store" })
        .then((res) => (res.ok ? res.json() : null))
        .then((info) => {
          if (!info || !info.sha) return;
          applyEnvBadgeMeta(badge, info.sha, info.built_at || "");
          if (metaSha !== "local" && info.sha !== metaSha) {
            const guardKey = "dashu.proto.reloaded_sha";
            try {
              if (sessionStorage.getItem(guardKey) === info.sha) return;
              sessionStorage.setItem(guardKey, info.sha);
            } catch (_) {
              return;
            }
            const nextUrl = new URL(location.href);
            nextUrl.searchParams.set("_v", info.sha);
            location.replace(nextUrl.toString());
          }
        })
        .catch(() => { /* 本地无 version.json 或离线时保持 local */ });
    }
  };
  renderEnvBadge();

  // 5. 顶栏导航与实例切换器构建
  const currentPage = location.pathname.split("/").pop() || "home.html";
  const authPages = ["login.html", "register.html", "index.html"];

  // 非登录页挂载导航与切换器
  if (!authPages.includes(currentPage)) {
    // 注入顶栏切换器与移动端 Bottom Sheet 实例选择器
    const topActions = document.querySelector(".top-actions");
    const topbar = document.querySelector(".topbar");
    if (topbar && !document.querySelector(".instance-switcher")) {
      const switcher = document.createElement("div");
      switcher.className = "instance-switcher";
      switcher.innerHTML = `
        <select data-global-instance-select aria-label="切换当前实盘实例">
          ${state.instances.map(i => `<option value="${i.id}" ${i.id === currentInstance.id ? "selected" : ""}>${i.name} (${i.strategy})</option>`).join("")}
        </select>
        <span class="strategy-badge">${currentInstance.strategy}</span>
      `;
      const brand = topbar.querySelector(".brand");
      if (brand && brand.nextSibling) {
        topbar.insertBefore(switcher, brand.nextSibling);
      }
      switcher.querySelector("select").addEventListener("change", (e) => {
        state.activeInstanceId = e.target.value;
        writeState(state);
        const u = new URL(window.location.href);
        u.searchParams.set("instance", e.target.value);
        window.location.href = u.toString();
      });

      // 移动端完整实例胶囊按钮 -> 打开 Bottom Sheet 实例切换面板
      const mobPill = document.createElement("button");
      mobPill.type = "button";
      mobPill.className = "mobile-instance-pill";
      mobPill.setAttribute("aria-label", "切换当前实盘实例");
      mobPill.innerHTML = `<span class="pill-name">${currentInstance.name}</span><span class="pill-caret">▾</span>`;
      topbar.insertBefore(mobPill, switcher.nextSibling);

      const pickerDialog = document.createElement("dialog");
      pickerDialog.className = "modal-sheet";
      pickerDialog.id = "instance-picker-dialog";
      pickerDialog.innerHTML = `
        <h2>切换当前实盘实例</h2>
        <p>每个实盘实例独立绑定策略算法、固定计划预算与持仓账本。</p>
        <div class="instance-sheet-list">
          ${state.instances.map(i => {
            const acc = state.accounts.find(a => a.id === i.accountId) || { name: "默认账号" };
            const isActive = i.id === currentInstance.id;
            return `
              <button type="button" class="instance-sheet-item ${isActive ? "active" : ""}" data-pick-instance="${i.id}">
                <div>
                  <strong>${i.name} ${isActive ? "· 当前" : ""}</strong>
                  <small>${acc.name} · 预算 ${i.kpis?.planningCapital || "—"}</small>
                </div>
                <span class="badge badge-strat">${i.strategy}</span>
              </button>
            `;
          }).join("")}
        </div>
        <div class="modal-actions">
          <button type="button" class="button button-secondary" id="close-instance-picker-btn">关闭</button>
          <a class="button button-primary" href="setup.html?style=${style}">＋ 新建实盘实例</a>
        </div>
      `;
      document.body.appendChild(pickerDialog);

      mobPill.addEventListener("click", () => pickerDialog.showModal());
      pickerDialog.querySelector("#close-instance-picker-btn").addEventListener("click", () => pickerDialog.close());
      pickerDialog.addEventListener("click", (e) => {
        if (e.target === pickerDialog) pickerDialog.close();
      });
      pickerDialog.querySelectorAll("[data-pick-instance]").forEach(item => {
        item.addEventListener("click", () => {
          const targetId = item.dataset.pickInstance;
          state.activeInstanceId = targetId;
          writeState(state);
          const u = new URL(window.location.href);
          u.searchParams.set("instance", targetId);
          window.location.href = u.toString();
        });
      });
    }

    // 活跃导航点亮
    const navLinks = [
      { href: "home.html", title: "今日工作台", icon: '<svg viewBox="0 0 24 24"><path d="M10 20v-6h4v6h5v-8h3L12 3 2 12h3v8z"/></svg>' },
      { href: "scans.html", title: "扫描与持仓", icon: '<svg viewBox="0 0 24 24"><path d="M19 3H5c-1.1 0-2 .9-2 2v14c0 1.1.9 2 2 2h14c1.1 0 2-.9 2-2V5c0-1.1-.9-2-2-2zM9 17H7v-7h2v7zm4 0h-2V7h2v10zm4 0h-2v-4h2v4z"/></svg>' },
      { href: "association.html", title: "账单与关联", icon: '<svg viewBox="0 0 24 24"><path d="M6.99 11L3 15l3.99 4v-3H14v-2H6.99v-3zM21 9l-3.99-4v3H10v2h7.01v3L21 9z"/></svg>' },
      { href: "instances.html", title: "实例与策略", icon: '<svg viewBox="0 0 24 24"><path d="M19.14 12.94c.04-.3.06-.61.06-.94 0-.32-.02-.64-.07-.94l2.03-1.58c.18-.14.23-.41.12-.61l-1.92-3.32c-.12-.22-.37-.29-.59-.22l-2.39.96c-.5-.38-1.03-.7-1.62-.94l-.36-2.54c-.04-.24-.24-.41-.48-.41h-3.84c-.24 0-.43.17-.47.41l-.36 2.54c-.59.24-1.13.57-1.62.94l-2.39-.96c-.22-.08-.47 0-.59.22L2.74 8.87c-.12.21-.08.47.12.61l2.03 1.58c-.05.3-.09.63-.09.94s.02.64.07.94l-2.03 1.58c-.18.14-.23.41-.12.61l1.92 3.32c.12.22.37.29.59.22l2.39-.96c.5.38 1.03.7 1.62.94l.36 2.54c.05.24.24.41.48.41h3.84c.24 0 .44-.17.47-.41l.36-2.54c.59-.24 1.13-.56 1.62-.94l2.39.96c.22.08.47 0 .59-.22l1.92-3.32c.12-.22.07-.47-.12-.61l-2.01-1.58zM12 15.6c-1.98 0-3.6-1.62-3.6-3.6s1.62-3.6 3.6-3.6 3.6 1.62 3.6 3.6-1.62 3.6-3.6 3.6z"/></svg>' }
    ];

    document.querySelectorAll(".desktop-nav a").forEach(a => {
      const h = a.getAttribute("href")?.split("?")[0];
      if (h === currentPage) a.classList.add("active");
      else a.classList.remove("active");
    });

    // 注入手机端底部固定导航
    if (!document.querySelector(".mobile-nav")) {
      const mob = document.createElement("nav");
      mob.className = "mobile-nav";
      mob.setAttribute("aria-label", "移动端主导航");
      mob.innerHTML = navLinks.map(item => `
        <a href="${item.href}?style=${style}&instance=${currentInstance.id}" class="${currentPage === item.href ? "active" : ""}">
          ${item.icon}
          <span>${item.title.split("与")[0].replace("今日", "")}</span>
        </a>
      `).join("");
      document.body.appendChild(mob);
    }
  }

  // 保证所有同域站内链接携带当前 style 和 instance
  document.querySelectorAll("a[href]").forEach(link => {
    const href = link.getAttribute("href");
    if (!href || href.startsWith("#") || href.startsWith("javascript:") || href.startsWith("mailto:")) return;
    try {
      const target = new URL(link.href);
      if (target.origin === location.origin && target.pathname.endsWith(".html")) {
        if (!target.searchParams.has("style")) target.searchParams.set("style", style);
        if (!target.searchParams.has("instance") && currentInstance?.id) target.searchParams.set("instance", currentInstance.id);
        link.setAttribute("href", target.pathname.split("/").pop() + target.search + target.hash);
      }
    } catch (_) {}
  });

  // 用户头像菜单（含配色主题内联子菜单）
  document.querySelectorAll(".avatar").forEach(btn => {
    btn.addEventListener("click", () => {
      const old = document.querySelector(".user-menu");
      if (old) { old.remove(); return; }
      const currentThemeOpt = THEME_OPTIONS.find(t => t.id === theme) || THEME_OPTIONS[0];
      const menu = document.createElement("div");
      menu.className = "user-menu";
      menu.innerHTML = `
        <div class="user-menu-header">
          <small>当前登录用户</small>
          <strong>user1@test.com</strong>
        </div>
        <a href="account.html?style=${style}">账户与安全</a>
        <a href="instances.html?style=${style}#accounts">资金账号</a>
        <a href="admin.html?style=${style}" id="menu-link-admin">系统管理 <small style="opacity:.75;">(管理员)</small></a>
        <a href="design.html?style=${style}">文字设计稿</a>
        <button type="button" class="user-menu-trigger" aria-expanded="false">
          <span>配色主题</span>
          <span class="user-menu-theme-current"><span class="theme-dot ${currentThemeOpt.dotClass}"></span>${currentThemeOpt.label}<span class="user-menu-caret">▸</span></span>
        </button>
        <div class="user-menu-submenu" hidden>
          ${THEME_OPTIONS.map(opt => `
            <button type="button" class="user-menu-theme-item" data-theme-option="${opt.id}" aria-current="${theme === opt.id ? "page" : "false"}">
              <span class="user-menu-theme-label"><span class="theme-dot ${opt.dotClass}"></span>${opt.label}</span>
              ${theme === opt.id ? '<span class="user-menu-check" aria-hidden="true">✓</span>' : ""}
            </button>
          `).join("")}
        </div>
        <div class="user-menu-divider"></div>
        <a href="login.html?style=${style}">退出演示</a>
      `;
      btn.parentElement.appendChild(menu);

      const themeTrigger = menu.querySelector(".user-menu-trigger");
      const themeSubmenu = menu.querySelector(".user-menu-submenu");
      const themeCaret = menu.querySelector(".user-menu-caret");
      themeTrigger?.addEventListener("click", (e) => {
        e.stopPropagation();
        const willOpen = themeSubmenu.hidden;
        themeSubmenu.hidden = !willOpen;
        themeTrigger.setAttribute("aria-expanded", willOpen ? "true" : "false");
        if (themeCaret) themeCaret.textContent = willOpen ? "▾" : "▸";
      });

      menu.querySelectorAll("[data-theme-option]").forEach(item => {
        item.addEventListener("click", (e) => {
          e.stopPropagation();
          setTheme(item.dataset.themeOption);
          menu.remove();
        });
      });

      menu.querySelectorAll("a").forEach(link => {
        link.addEventListener("click", (e) => {
          menu.remove();
          try {
            const target = new URL(link.href, location.href);
            if (target.pathname === location.pathname && target.hash) {
              e.preventDefault();
              if (location.hash !== target.hash) {
                history.replaceState(null, "", location.pathname + location.search + target.hash);
              }
              window.dispatchEvent(new CustomEvent("dashu:hashtab", { detail: { hash: target.hash } }));
            }
          } catch (_) {}
        });
      });
      const onOutsideClick = (e) => {
        if (!btn.contains(e.target) && !menu.contains(e.target)) {
          menu.remove();
          document.removeEventListener("click", onOutsideClick);
        }
      };
      document.addEventListener("click", onOutsideClick);
    });
  });

  // 重置演示数据按钮
  document.querySelectorAll("[data-reset-demo]").forEach(btn => {
    btn.addEventListener("click", () => {
      localStorage.removeItem(stateKey);
      alert("演示数据已重置为系统默认状态。");
      location.reload();
    });
  });

  // 只读参数差异弹窗
  function openInstanceParamsModal(inst) {
    if (!inst) return;
    const old = document.getElementById("dashu-instance-params-modal-root");
    if (old) old.remove();

    const diffs = inst.paramDiffs || (inst.strategyParams ? computeParamDiffs(inst.strategy, inst.strategyParams) : []);
    const isCustom = diffs.length > 0;

    const modalEl = document.createElement("div");
    modalEl.id = "dashu-instance-params-modal-root";
    modalEl.className = "evidence-modal-backdrop";
    modalEl.innerHTML = `
      <div class="evidence-modal-card" style="max-width:720px;" role="dialog" aria-modal="true" aria-labelledby="inst-params-title">
        <div class="evidence-modal-header">
          <div class="evidence-header-left">
            <span class="evidence-tag">实例已锁定策略参数</span>
            <h2 id="inst-params-title" class="evidence-modal-title">${inst.name} (${inst.strategy})</h2>
          </div>
          <button type="button" class="evidence-close-btn" id="btn-close-inst-params" aria-label="关闭">×</button>
        </div>
        <div class="evidence-modal-body" style="padding:20px 24px;">
          <div class="evidence-callout ${isCustom ? 'warning' : 'success'}" style="margin-bottom:16px;">
            <strong>参数状态：</strong> ${isCustom ? `基于预设 ${inst.strategy} 自定义微调了 ${diffs.length} 项参数（创建后已永久固化锁定）` : `完全沿用 ${inst.strategy} 标准实证预设（0 项修改）`}
          </div>

          ${isCustom ? `
            <div class="evidence-sub-title">偏离预设参数清单 (${diffs.length} 项)</div>
            <div class="evidence-table-wrap" style="margin-bottom:20px;">
              <table class="evidence-subtable">
                <thead>
                  <tr>
                    <th>参数项</th>
                    <th>预设默认值</th>
                    <th>实例锁定值</th>
                  </tr>
                </thead>
                <tbody>
                  ${diffs.map(d => `
                    <tr>
                      <td><strong>${d.label}</strong><br><small style="font-family:monospace;color:var(--muted);">${d.key}</small></td>
                      <td><span style="color:var(--muted);">${d.defaultLabel}</span></td>
                      <td><strong style="color:var(--green);">${d.currentLabel}</strong></td>
                    </tr>
                  `).join("")}
                </tbody>
              </table>
            </div>
          ` : ''}

          <div class="evidence-sub-title">当前完整生效参数一览</div>
          <div class="evidence-table-wrap">
            <table class="evidence-subtable">
              <thead>
                <tr>
                  <th>参数项</th>
                  <th>当前设定值</th>
                  <th>分组</th>
                </tr>
              </thead>
              <tbody>
                ${[...STRATEGY_PARAM_META.common, ...STRATEGY_PARAM_META.advanced].map(f => {
                  const val = inst.strategyParams ? inst.strategyParams[f.key] : (PRESET_PARAM_DEFAULTS[inst.strategy] || {})[f.key];
                  const isModified = diffs.some(d => d.key === f.key);
                  return `
                    <tr class="${isModified ? 'highlight-row' : ''}">
                      <td>${f.label}</td>
                      <td><strong>${formatParamValue(f.key, val)}</strong> ${isModified ? '<span class="badge-tag-current" style="background:#f57f17;margin-left:4px;">自定义</span>' : ''}</td>
                      <td><small style="color:var(--muted);">${STRATEGY_PARAM_META.common.some(c => c.key === f.key) ? '常用偏好' : '进阶算法'}</small></td>
                    </tr>
                  `;
                }).join("")}
              </tbody>
            </table>
          </div>
        </div>
        <div class="evidence-modal-footer">
          <div class="evidence-footer-tip">创建后参数已作为契约锁定，保障实盘纪律不漂移。</div>
          <button type="button" class="btn btn-secondary" id="btn-close-inst-params-bottom">关闭</button>
        </div>
      </div>
    `;
    document.body.appendChild(modalEl);
    modalEl.style.display = "flex";
    document.body.style.overflow = "hidden";

    const closeFn = () => {
      modalEl.remove();
      document.body.style.overflow = "";
    };
    modalEl.querySelector("#btn-close-inst-params").addEventListener("click", closeFn);
    modalEl.querySelector("#btn-close-inst-params-bottom").addEventListener("click", closeFn);
    modalEl.addEventListener("click", (e) => {
      if (e.target === modalEl) closeFn();
    });
  }

  // 全站置顶数据更新公告条
  let globalBannerEl = null;
  if (!["login.html", "register.html", "index.html"].includes(currentPage)) {
    const topbarEl = document.querySelector("header.topbar");
    if (topbarEl) {
      globalBannerEl = document.createElement("div");
      globalBannerEl.id = "global-data-update-banner";
      globalBannerEl.className = "global-data-banner";
      globalBannerEl.hidden = true;
      topbarEl.insertAdjacentElement("afterend", globalBannerEl);
    }
  }

  function renderGlobalDataUpdateBanner() {
    const latest = readState();
    state.activeDataUpdateTask = latest.activeDataUpdateTask || null;
    if (globalBannerEl) {
      const task = state.activeDataUpdateTask;
      if (!task) {
        globalBannerEl.hidden = true;
        globalBannerEl.innerHTML = "";
      } else {
        const idx = Math.min(Math.max(Number(task.stageIndex || 0), 0), DATA_UPDATE_STAGES.length - 1);
        const stageText = DATA_UPDATE_STAGES[idx];
        const elapsed = task.startedAt ? Math.max(1, Math.round((Date.now() - Number(task.startedAt)) / 1000)) : 1;
        globalBannerEl.hidden = false;
        globalBannerEl.innerHTML = `
          <div class="global-data-banner-main">
            <span class="global-data-pulse" aria-hidden="true"></span>
            <div class="global-data-marquee">
              <strong>系统公告：</strong>正在执行全局行情与缓存更新（阶段 ${idx + 1}/4：${stageText} · 已用时 ${elapsed}s）—— <strong>数据更新期间全站暂停实盘扫描任务</strong>
            </div>
          </div>
          <a id="btn-banner-view-progress" href="admin.html?style=${style}#schedule" class="button button-sm button-secondary">查看更新进度 →</a>
        `;
        const viewProgressBtn = document.getElementById("btn-banner-view-progress");
        if (viewProgressBtn) {
          viewProgressBtn.addEventListener("click", (event) => {
            const currentPage = window.location.pathname.split("/").pop() || "home.html";
            if (currentPage === "admin.html") {
              event.preventDefault();
              history.replaceState(null, "", window.location.pathname + window.location.search + "#schedule");
              window.dispatchEvent(new CustomEvent("dashu:hashtab", { detail: { hash: "#schedule", focusProgress: true } }));
            }
          });
        }
      }
    }
    window.dispatchEvent(new CustomEvent("dashu:dataupdatechange", { detail: { active: Boolean(state.activeDataUpdateTask), task: state.activeDataUpdateTask } }));
  }

  renderGlobalDataUpdateBanner();

  // 导出全局命名空间供具体页面驱动使用
  window.DashuApp = {
    STRATEGIES,
    PRESET_PARAM_DEFAULTS,
    STRATEGY_PARAM_META,
    DATA_UPDATE_STAGES,
    SCAN_STAGES,
    renderGlobalDataUpdateBanner,
    formatParamValue,
    computeParamDiffs,
    openInstanceParamsModal,
    SAMPLE_PARSED_STATEMENT,
    state,
    currentInstance,
    style: "dense",
    theme,
    setTheme,
    query: new URLSearchParams(window.location.search),
    writeState,
    readState
  };
})();
