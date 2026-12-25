"""Comprehensive Playwright smoke check for DashuWeb interactive prototype (13-page architecture).

Run with: .venv/bin/python docs/interactive-prototype/interaction-smoke.py
Requires the project's installed Playwright package and a Chromium browser.
"""
from pathlib import Path
import json
import os
from urllib.parse import urlparse
from playwright.sync_api import sync_playwright

ROOT = Path(__file__).resolve().parent
BASE = os.environ.get("PROTOTYPE_URL", "http://127.0.0.1:4173/")
BROWSER = os.environ.get("CHROMIUM_PATH")
if not BROWSER and Path("/Applications/Google Chrome.app/Contents/MacOS/Google Chrome").is_file():
    BROWSER = "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome"


EXPECTED_PAGES = {
    "account.html",
    "activate.html",
    "admin.html",
    "association.html",
    "design.html",
    "home.html",
    "index.html",
    "instances.html",
    "login.html",
    "register.html",
    "register_confirm.html",
    "reset.html",
    "scans.html",
    "setup.html"
}

def main():
    failures = []
    checked_links = 0
    actual_pages = sorted(p.name for p in ROOT.glob("*.html"))

    if set(actual_pages) != EXPECTED_PAGES:
        failures.append(f"Expected {len(EXPECTED_PAGES)} HTML pages, found: {actual_pages}")

    with sync_playwright() as p:
        launch = {"headless": True}
        if BROWSER:
            launch["executable_path"] = BROWSER
        browser = p.chromium.launch(**launch)
        context = browser.new_context(viewport={"width": 1365, "height": 900})
        page = context.new_page()
        page.on("pageerror", lambda error: failures.append(f"page error: {error}"))

        # 1. 静态完整性检查：遍历全部 HTML 页面
        for filename in actual_pages:
            response = page.goto(BASE + filename, wait_until="domcontentloaded")
            if not response or response.status >= 400:
                failures.append(f"{filename}: HTTP {response.status if response else 'no response'}")
                continue
            if filename == "index.html":
                page.wait_for_url("**/home.html*")

            # 检查页面内的所有 anchor 链接
            for link in page.locator("a").all():
                href = link.get_attribute("href")
                if href is None or href.strip() == "":
                    failures.append(f"{filename}: anchor without href: {link.inner_text().strip()[:40]}")
                    continue
                parsed = urlparse(href)
                if parsed.scheme or href.startswith("javascript:") or href.startswith("mailto:"):
                    continue

                if parsed.path:
                    target_file = (ROOT / parsed.path.lstrip("/")).resolve()
                    if not target_file.exists():
                        failures.append(f"{filename}: missing link target {href}")
                    elif parsed.fragment and parsed.path.endswith(".html"):
                        dest = context.new_page()
                        dest.goto(BASE + parsed.path.lstrip("/"), wait_until="domcontentloaded")
                        if not dest.locator(f"#{parsed.fragment}").count():
                            failures.append(f"{filename}: missing anchor fragment {href}")
                        dest.close()
                elif parsed.fragment:
                    # 页内锚点
                    if not page.locator(f"#{parsed.fragment}").count():
                        failures.append(f"{filename}: missing in-page fragment {href}")
                checked_links += 1

            # 检查所有 button 具有明确 type
            for button in page.locator("button").all():
                if button.get_attribute("type") is None and not button.evaluate("node => node.closest('form')"):
                    failures.append(f"{filename}: out-of-form button missing type: {button.inner_text().strip()[:40]}")

        # 开放注册入口、字段校验与设置向导跳转
        page.goto(BASE + "login.html")
        register_link = page.locator("a[href^='register.html']")
        assert register_link.inner_text() == "立即注册"
        register_link.click()
        assert page.locator("#register-email").is_editable()
        assert page.locator("#register-email").get_attribute("required") is not None
        assert page.locator("#register-password").count() == 0
        assert "发送注册邮件" in page.locator("#register-submit-btn").inner_text()

        # 已注册邮箱明确提示登录/找回密码
        page.locator("#register-email").fill("user1@test.com")
        page.locator("#register-form button[type='submit']").click()
        assert page.locator("#register-request-error").is_visible()
        assert "已注册" in page.locator("#register-request-error-text").inner_text()

        page.locator("#register-email").fill("new-user@example.com")
        page.locator("#register-form button[type='submit']").click()
        assert page.locator("#register-request-success").is_visible()
        assert "注册链接已发送" in page.locator("#register-request-success-text").inner_text()
        page.locator("#show-register-confirm").click()
        page.wait_for_url("**/register_confirm.html*")
        assert page.locator("#register-confirm-password").get_attribute("minlength") == "8"
        page.locator("#register-confirm-password").fill("password123")
        page.locator("#register-confirm-password-confirm").fill("different123")
        page.locator("#register-confirm-form button[type='submit']").click()
        page.wait_for_selector("#register-confirm-error:not([hidden])", timeout=10000)
        page.locator("#register-confirm-password-confirm").fill("password123")
        page.locator("#register-confirm-form button[type='submit']").click()
        assert page.locator("#register-confirm-success").is_visible()
        assert "待管理员激活" in page.locator("#register-confirm-success").inner_text()
        page.locator("#register-confirm-success a[href^='login.html']").click()
        page.wait_for_url("**/login.html*")

        # 失效的注册链接
        page.goto(BASE + "register_confirm.html?token=expired")
        assert page.locator("#register-confirm-invalid").is_visible()

        # 未激活用户登录应被拦截
        page.goto(BASE + "login.html")
        page.locator("#login-email").fill("new-user@example.com")
        page.locator("#login-password").fill("password123")
        page.locator("#login-form button[type='submit']").click()
        assert page.locator("#login-error-callout").is_visible()
        assert "尚未激活" in page.locator("#login-error-text").inner_text()

        # 管理员在 admin.html#users 激活后即可登录
        page.goto(BASE + "admin.html#users")
        new_user_btn = page.locator("#admin-users-tbody tr", has_text="new-user@example.com").locator(".btn-toggle-user-active")
        assert "激活账号" in new_user_btn.inner_text()
        new_user_btn.click()
        assert "已激活" in page.locator("#admin-user-feedback").inner_text()
        page.goto(BASE + "login.html")
        page.locator("#login-email").fill("new-user@example.com")
        page.locator("#login-password").fill("password123")
        page.locator("#login-form button[type='submit']").click()
        page.wait_for_url("**/home.html*")

        # 邮件与通知原型：找回密码、激活结果、账户偏好、管理员配置
        page.goto(BASE + "login.html")
        assert page.locator("a[href^='reset.html']").count() == 1
        page.locator("a[href^='reset.html']").click()
        page.wait_for_url("**/reset.html*")
        page.locator("#reset-email").fill("user@example.com")
        page.locator("#reset-request-form button[type='submit']").click()
        assert page.locator("#reset-request-success").is_visible()
        assert "重置链接已发送" in page.locator("#reset-request-success-text").inner_text()
        page.locator("#show-reset-confirm").click()
        assert page.locator("#reset-confirm-card").is_visible()
        page.locator("#reset-new-password").fill("newpassword123")
        page.locator("#reset-new-password-confirm").fill("different123")
        page.locator("#reset-confirm-form button[type='submit']").click()
        assert page.locator("#reset-confirm-error").is_visible()
        page.locator("#reset-new-password-confirm").fill("newpassword123")
        page.locator("#reset-confirm-form button[type='submit']").click()
        assert page.locator("#reset-confirm-success").is_visible()

        page.goto(BASE + "activate.html")
        assert page.locator("#activate-success-state").is_visible()
        page.locator("#show-invalid-activation").click()
        assert page.locator("#activate-invalid-state").is_visible()
        page.locator("#show-valid-activation").click()
        assert page.locator("#activate-success-state").is_visible()

        page.goto(BASE + "account.html")
        page.locator("#pref-daily-advice").uncheck()
        page.locator("#email-prefs-form button[type='submit']").click()
        assert page.locator("#email-prefs-feedback").is_visible()
        assert "已保存" in page.locator("#email-prefs-feedback-text").inner_text()
        page.locator("#account-email-test-btn").click()
        assert "测试邮件已发送" in page.locator("#email-prefs-feedback-text").inner_text()

        page.goto(BASE + "admin.html#email")
        page.wait_for_selector("#tab-pane-email:not([hidden])")
        assert not page.locator("#admin-email-password").is_visible()
        assert not page.locator("#admin-email-self-toggle").is_checked()
        assert page.locator("#admin-email-rules-form .recipient-chips .badge").count() == 0
        assert page.locator("#admin-email-recipient-empty").is_visible()
        assert page.locator("#admin-email-current-admin").is_visible()
        page.get_by_role("button", name="编辑 Resend SMTP", exact=True).click()
        assert page.locator("#admin-email-password").is_visible()
        assert page.locator("#admin-email-password").input_value() == ""
        assert page.locator("#admin-email-username").input_value() == "resend"
        test_button = page.locator("#mail-editor #admin-email-test-btn")
        assert test_button.is_enabled()
        page.locator("#admin-email-timeout").fill("16")
        assert test_button.is_disabled()
        page.locator("#admin-email-save-btn").click()
        assert page.locator("#mail-editor").is_visible()
        assert test_button.is_enabled()
        test_button.click()
        assert "admin@dashu.local" in page.locator("#mail-test-feedback-text").inner_text()
        page.locator("#mail-cancel").click()
        assert "使用中" in page.locator("#mail-services li").filter(has_text="iCloud SMTP").inner_text()
        icloud_radio = page.get_by_role("radio", name="iCloud SMTP", exact=True)
        resend_radio = page.get_by_role("radio", name="Resend SMTP", exact=True)
        assert icloud_radio.is_checked()
        resend_radio.check()
        assert resend_radio.is_checked()
        assert not icloud_radio.is_checked()
        assert "使用中" in page.locator("#mail-services li").filter(has_text="Resend SMTP").inner_text()
        history_rows = page.locator("#admin-email-history-tbody tr")
        assert history_rows.count() == 10
        assert "测试发送" in history_rows.first.inner_text()
        assert "成功" in history_rows.first.inner_text()
        assert "共 13 条" in page.locator("#admin-email-history-count").inner_text()
        assert "第 1/2 页" in page.locator("#admin-email-history-page").inner_text()
        page.locator("#admin-email-history-next").click()
        assert page.locator("#admin-email-history-tbody tr").count() == 3
        assert "第 2/2 页" in page.locator("#admin-email-history-page").inner_text()
        page.locator("#admin-email-history-prev").click()
        assert page.locator("#admin-email-history-tbody tr").count() == 10
        page.locator("[data-template-preview='daily_advice']").click()
        assert page.locator("#admin-email-template-preview").is_visible()
        assert "每日建议" in page.locator("#admin-email-template-preview-subject").inner_text()
        page.locator("#admin-email-rules-form button[type='submit']").click()
        assert page.locator("#admin-email-rules-feedback").is_visible()

        # 默认关闭；当前管理员开启后只加入自己
        page.locator("#admin-email-self-toggle").check()
        assert page.locator("#admin-email-recipient-chips .badge").count() == 1
        assert "admin@dashu.local" in page.locator("#admin-email-recipient-chips").inner_text()
        assert page.locator("#admin-email-recipient-empty").is_hidden()

        # 另一个管理员自行开启后，全部接收
        page.evaluate("""() => {
          const state = window.DashuApp.readState();
          const ops = state.adminUsers.find((user) => user.email === "ops@dashu.local");
          if (ops) ops.emailNotifications = true;
          window.DashuApp.writeState(state);
        }""")
        page.reload()
        page.wait_for_selector("#tab-pane-email:not([hidden])")
        assert page.locator("#admin-email-recipient-chips .badge").count() == 2
        assert page.locator("#admin-email-self-toggle").is_checked()

        # 当前管理员关闭后只剩另一个管理员
        page.locator("#admin-email-self-toggle").uncheck()
        assert page.locator("#admin-email-recipient-chips .badge").count() == 1
        assert "ops@dashu.local" in page.locator("#admin-email-recipient-chips").inner_text()

        # 全部关闭时不发送
        page.evaluate("""() => {
          const state = window.DashuApp.readState();
          state.adminUsers.forEach((user) => {
            if (user.isStaff) user.emailNotifications = false;
          });
          window.DashuApp.writeState(state);
        }""")
        page.reload()
        page.wait_for_selector("#tab-pane-email:not([hidden])")
        assert page.locator("#admin-email-recipient-empty").is_visible()
        assert page.locator("#admin-email-recipient-chips").is_hidden()
        assert not page.locator("#admin-email-self-toggle").is_checked()

        # 2. 桌面端核心交互测试
        # (1) 今日工作台与真实资金全景 (定稿方案 B 精简版：双柱对照图 + 核心指标卡)
        page.goto(BASE + "home.html")
        assert "今日工作台" in page.title()

        # (1.0) 4 套金融配色主题通过头像菜单子菜单切换、自动关闭与持久化测试
        assert page.locator(".global-stylebar").count() == 0
        assert page.evaluate("document.documentElement.dataset.theme") == "navy"
        assert page.locator("[data-style-option]").count() == 0

        def select_theme_via_menu(theme_id):
            page.locator(".avatar").click()
            page.locator(".user-menu .user-menu-trigger:has-text('配色主题')").click()
            assert page.locator("[data-theme-option]").count() == 4
            page.locator(f".user-menu [data-theme-option='{theme_id}']").click()
            assert page.locator(".user-menu").count() == 0

        select_theme_via_menu("crimson")
        assert page.evaluate("document.documentElement.dataset.theme") == "crimson"
        select_theme_via_menu("slate")
        assert page.evaluate("document.documentElement.dataset.theme") == "slate"
        select_theme_via_menu("emerald")
        assert page.evaluate("document.documentElement.dataset.theme") == "emerald"

        # 刷新页面验证 localStorage 持久化
        page.reload()
        assert page.evaluate("document.documentElement.dataset.theme") == "emerald"
        select_theme_via_menu("navy")
        assert page.evaluate("document.documentElement.dataset.theme") == "navy"

        # 资金全景：左侧双柱图 + 右侧定稿布局 B（实盘账户与持仓概况）
        assert page.locator("#cap-pane-b").is_visible()
        assert page.locator("#cap-right-plan-b").is_visible()
        assert page.locator("#kpi-total-assets").inner_text() == "¥745,478.50"
        assert page.locator("#kpi-broker-cash").inner_text() == "¥206,938.50"
        assert page.locator("#kpi-holdings-mktval").inner_text() == "¥538,540.00"
        assert page.locator("#kpi-holdings-pnl").inner_text() == "+¥20,470.00"
        assert page.locator("#kpi-pos-summary").inner_text() == "共 6 只"
        assert "豁免标的" not in page.locator("body").inner_text()

        # 右栏模式 2（双行来源）定稿验证：移除模式 1 与切换按钮，副说明位于左侧标题下方
        assert page.locator("#btn-date-mode-1").count() == 0
        assert page.locator("#btn-date-mode-2").count() == 0
        assert "现金对账与持仓收盘均截至 2026-11-27" in page.locator("#kpi-total-assets-sub").inner_text()
        assert "截至交割单 2026-11-27" in page.locator("#kpi-broker-cash-sub").inner_text()
        assert "按 2026-11-27 收盘价核算" in page.locator("#kpi-holdings-mktval-sub").inner_text()
        assert "较对账单持仓成本" in page.locator("#kpi-holdings-pnl-sub").inner_text()
        assert "策略 A 股 4 只 · 策略外资产 2 只" in page.locator("#kpi-pos-sub").inner_text()

        # 方案 B 默认双柱图存在，半圆仪表盘不存在
        assert page.locator("#cap-pane-a").count() == 0
        assert page.locator("#cap-gauge-svg-wrap").count() == 0
        assert page.locator("#cap-waterfall-svg-wrap svg").count() == 1
        # 核验方案 B 双柱图 80% 水位线与底部算式
        assert "80% 水位线" in page.locator("#cap-waterfall-svg-wrap").inner_text()
        assert "当前规划 = 固定预算 + 盈利" in page.locator("#cap-pane-b").inner_text()
        assert "当前规划 = 已投成本 + 可买余量" in page.locator("#cap-pane-b").inner_text()

        # 核验全页面正文不包含内部技术词汇，且已移除底部冗长建议表
        home_text = page.locator("body").inner_text()
        assert "政策自愈" not in home_text
        assert "自愈就绪" not in home_text
        assert "policy.yaml" not in home_text
        assert page.locator("#home-advice-tbody").count() == 0
        assert page.locator("#home-advice-mobile-list").count() == 0
        assert page.locator("#next-action-card a[href*='scans.html']").is_visible()

        # (1.1) 组合净值曲线与执行偏差交互
        assert page.locator("#nav-curve-section").is_visible()
        assert page.locator("#nav-svg-container path[data-series='actual']").count() == 1
        assert page.locator("#nav-svg-container path[data-series='shadow']").count() == 1
        assert page.locator("#nav-svg-container path[data-series='hs300']").count() == 1
        assert page.locator("#nav-svg-container path[data-benchmark-code='H00985.CSI']").count() == 1
        page.locator("#select-benchmark-code").select_option("000300.SH")
        assert page.locator("#nav-svg-container path[data-benchmark-code='000300.SH']").count() == 1
        assert "沪深300" in page.locator("#nav-readout-bar").inner_text()
        assert "相对基准" in page.locator("#nav-readout-bar").inner_text()
        page.locator("#toggle-series-hs300").uncheck()
        assert page.locator("#nav-svg-container path[data-series='hs300']").count() == 0
        page.locator("#toggle-series-hs300").check()
        assert page.locator("#nav-svg-container path[data-series='hs300']").count() == 1
        page.locator("#toggle-series-shadow").uncheck()
        assert page.locator("#nav-svg-container path[data-series='shadow']").count() == 0
        page.locator("#toggle-series-shadow").check()
        assert page.locator("#nav-svg-container path[data-series='shadow']").count() == 1
        # 验证净值曲线双进度展示
        assert "截至 2026-11-27" in page.locator("#nav-stat-actual-date").inner_text()
        assert "截至 2026-11-20" in page.locator("#nav-stat-cache-date").inner_text()
        page.locator("#btn-refresh-shadow").click()
        page.wait_for_function(
            "document.getElementById('nav-shadow-badge')?.textContent?.includes('已更新至最新')"
        )
        assert "截至 2026-11-27" in page.locator("#nav-stat-cache-date").inner_text()

        # (2) 顶栏实例选择器切换
        switcher = page.locator("[data-global-instance-select]")
        assert switcher.count() == 1
        switcher.select_option(label="模拟跟单 (sme-v2)")
        page.wait_for_url("**/home.html*instance=inst-empty*")
        assert "模拟跟单" in page.locator("#instance-header-title").inner_text()
        assert page.locator("#kpi-total-assets").inner_text() == "¥1,000,000.00"
        assert page.locator("#kpi-broker-cash").inner_text() == "¥1,000,000.00"
        assert page.locator("#kpi-holdings-mktval").inner_text() == "¥0.00"
        assert page.locator("#kpi-pos-summary").inner_text() == "空仓"
        assert page.locator("#nav-empty-box").is_visible()

        # 切回晨星实盘
        page.locator("[data-global-instance-select]").select_option(value="inst-morning")
        page.wait_for_url("**/home.html*instance=inst-morning*")
        assert "晨星实盘" in page.locator("#instance-header-title").inner_text()

        # (3) 手动扫描模态框 (dialog) 与边界防线
        page.locator("#open-scan-dialog-btn").click()
        assert page.locator("#scan-dialog").is_visible()

        # 测试日期间隔提示
        page.locator("#scan-target-date").fill("2026-11-28")
        assert "时间间隔" in page.locator("#scan-dialog-warning-text").inner_text()

        # 测试同日覆盖提示
        page.locator("#scan-target-date").fill("2026-11-27")
        assert page.locator("#scan-overwrite-section").is_visible()
        assert "备份原有记录" in page.locator("#scan-dialog-warning-text").inner_text()

        # 测试历史倒流硬拦截
        page.locator("#scan-target-date").fill("2026-11-20")
        assert page.locator("#scan-dialog-block-box").is_visible()
        assert "不支持回退重扫历史日期" in page.locator("#scan-dialog-block-text").inner_text()
        assert page.locator("#confirm-scan-dialog-btn").is_disabled()

        # 关闭弹窗
        page.locator("#cancel-scan-dialog-btn").click()
        assert not page.locator("#scan-dialog").is_visible()

        # (4) 扫描与持仓报告三页签 (scans.html)
        page.goto(BASE + "scans.html")
        assert page.locator("#tab-pane-advice").is_visible()
        assert page.locator("#advice-tbody tr").count() == 5

        # 切换到持仓全景
        page.locator("#tab-btn-holdings").click()
        assert page.locator("#tab-pane-holdings").is_visible()
        assert page.locator("#holdings-tbody tr").count() == 6
        assert page.locator("#holdings-tbody").inner_text().find("沪深300ETF") != -1
        assert page.locator("#holdings-tbody").inner_text().find("腾讯控股") != -1
        # 验证表头查看交易流水与行内按代码过滤弹窗
        page.locator("#btn-open-holdings-ledger").click()
        assert page.locator("#scans-ledger-dialog").is_visible()
        assert page.locator("#scans-ledger-symbol-filter").input_value() == ""
        page.locator("#close-scans-ledger-btn").click()
        assert not page.locator("#scans-ledger-dialog").is_visible()
        first_sym = page.locator("#holdings-tbody .btn-open-symbol-ledger").first.get_attribute("data-symbol") or ""
        page.locator("#holdings-tbody .btn-open-symbol-ledger").first.click()
        assert page.locator("#scans-ledger-dialog").is_visible()
        assert page.locator("#scans-ledger-symbol-filter").input_value() == first_sym.split(".")[0]
        page.locator("#scans-ledger-symbol-clear").click()
        assert page.locator("#scans-ledger-symbol-filter").input_value() == ""
        page.locator("#close-scans-ledger-btn").click()

        # 切换到信号漏斗
        page.locator("#tab-btn-diagnostics").click()
        assert page.locator("#tab-pane-diagnostics").is_visible()
        assert page.locator("#residuals-tbody tr").count() == 3

        # 切换回建议页签并切换到 2026-11-26 空结果
        page.locator("#tab-btn-advice").click()
        page.locator("#scan-date-picker-btn").click()
        assert page.locator("#scan-date-popover").is_visible()
        page.locator("#scan-date-popover button[data-cal-date='2026-11-26']").click()
        assert page.locator("#advice-empty-box").is_visible()
        assert "今日无交易建议" in page.locator("#advice-empty-box").inner_text()

        # (5) 账单与批量成交关联 (association.html)
        page.goto(BASE + "association.html")
        assert page.locator("#advice-filter-summary").inner_text() == "共 3 笔建议"
        assert page.locator("#advice-split-list .split-list-item").count() == 3

        # 切换状态筛选至全部建议（单日视图 + 切换至上一扫描日验证旧建议自动失效）
        page.locator("#assoc-status-filter").select_option("all")
        assert page.locator("#advice-split-list .assoc-date-group-header").count() == 1
        assert page.locator("#advice-split-list .split-list-item").count() == 5
        page.locator("#assoc-date-picker-btn").click()
        assert page.locator("#assoc-date-popover").is_visible()
        page.locator("#assoc-date-popover button[data-cal-date='2026-11-25']").click()
        assert page.locator("#advice-split-list .split-list-item").count() == 2
        assert "已失效" in page.locator("[data-advice-id='adv-20261125-01']").inner_text()

        # 点击已失效建议并检查提示条与成交独占置灰
        page.locator("[data-advice-id='adv-20261125-01']").click()
        assert page.locator("#advice-superseded-alert").is_visible()
        assert "已有更新交易日" in page.locator("#advice-superseded-alert").inner_text()
        fill_checkbox = page.locator("#candidate-fills-container input[value='TRD-20261128-001']")
        assert fill_checkbox.is_disabled()
        assert "不可重复占用" in page.locator("#candidate-fills-container").inner_text()

        # 切回最新交易日与待关联筛选并进行勾选保存
        page.locator("#assoc-date-next").click()
        page.locator("#assoc-status-filter").select_option("pending")
        assert page.locator("#advice-split-list .split-list-item").count() == 3

        # 核验全页面正文不包含内部技术词汇
        assoc_text = page.locator("body").inner_text()
        assert "政策自愈" not in assoc_text
        assert "自愈就绪" not in assoc_text
        assert "policy.yaml" not in assoc_text

        # 测试交割单「解析预览 → 确认写入」两步流与演示交割单
        page.locator("#demo-preview-statement-btn").click()
        assert page.locator("#statement-preview-dialog").is_visible()
        assert "4 笔" in page.locator("#preview-summary-rows").inner_text()
        assert page.locator("#preview-rows-desktop tr").count() == 4
        assert not page.locator("#confirm-write-statement-btn").is_disabled()
        page.locator("#confirm-write-statement-btn").click()
        assert not page.locator("#statement-preview-dialog").is_visible()
        assert "已成功写入" in page.locator("#file-chosen-text").inner_text()

        # 测试阻断开关切换与预览弹窗中的阻断禁用
        page.locator("#toggle-blocked-demo-btn").click()
        assert page.locator("#cash-diff-blocked-alert").is_visible()
        assert "账户现金核对异常" in page.locator("#cash-diff-blocked-alert").inner_text()
        page.locator("#demo-preview-statement-btn").click()
        assert page.locator("#statement-preview-dialog").is_visible()
        assert page.locator("#preview-blocked-alert").is_visible()
        assert page.locator("#confirm-write-statement-btn").is_disabled()
        page.locator("#cancel-preview-statement-btn").click()
        assert not page.locator("#statement-preview-dialog").is_visible()
        page.locator("#toggle-blocked-demo-btn").click()
        assert not page.locator("#cash-diff-blocked-alert").is_visible()

        # 勾选关联并保存
        first_box = page.locator("#candidate-fills-container input[type=checkbox]:not([disabled])").first
        first_box.check()
        page.locator("#save-assoc-btn").click()
        assert "已成功保存" in page.locator("#assoc-feedback").inner_text()

        # (6) 实例与策略管理 (instances.html)
        page.goto(BASE + "instances.html")
        assert page.locator("#instances-tbody tr").count() == 2
        assert page.locator("#instances-tbody .instance-alias-name").count() == 2
        assert page.locator("#instances-tbody .instance-alias-tags").count() == 2

        # 切换到策略库
        page.locator("#tab-btn-strategies").click()
        assert page.locator("#strategies-tbody tr").count() == 5
        assert "rc-v2" in page.locator("#strategies-tbody").inner_text()

        # (6.1) 测试 instances.html 中的策略实证大弹窗与报告阅读器
        page.locator(".btn-strat-evidence").first.click()
        assert page.locator("#dashu-evidence-modal-root").is_visible()
        assert "rc-v2" in page.locator("#evidence-modal-title").inner_text()
        page.locator("#btn-evidence-modal-close").click()
        assert not page.locator("#dashu-evidence-modal-root").is_visible()

        page.locator("#btn-inst-open-reports").click()
        assert page.locator("#dashu-report-reader-root").is_visible()
        page.locator("#btn-reader-close").click()
        assert not page.locator("#dashu-report-reader-root").is_visible()

        # 切换到底层账号源，检查删除保护与空仓起点纳入体系
        page.locator("#tab-btn-accounts").click()
        assert page.locator("#btn-add-account").count() == 0
        assert page.locator("#accounts-tbody tr").count() == 3
        assert "待首单绑定" in page.locator("#accounts-tbody").inner_text()
        # 有关联实例的国金主账户删除按钮应为 disabled
        assert page.locator("#accounts-tbody tr").first.locator(".btn-del-acc").is_disabled()
        # 无关联实例的备用账号删除按钮可用
        assert not page.locator("#accounts-tbody tr").last.locator(".btn-del-acc").is_disabled()

        # (6.2) 测试底层资金账号流水与账户明细弹窗
        page.locator(".btn-view-acc-ledger").first.click()
        assert page.locator("#account-ledger-dialog").is_visible()
        assert "¥206,938.50" in page.locator("#acc-summary-cash").inner_text()
        assert page.locator("#acc-ledger-tbody tr").count() == 6

        # 类别筛选测试：仅看出入金与红利
        page.locator("#acc-ledger-type-filter").select_option("CASH")
        assert page.locator("#acc-ledger-tbody tr").count() == 2
        page.locator("#acc-ledger-type-filter").select_option("all")
        assert page.locator("#acc-ledger-tbody tr").count() == 6

        # 切换 Tab 2: 最新持仓快照
        page.locator("#acc-tab-btn-holdings").click()
        assert page.locator("#acc-tab-pane-holdings").is_visible()
        assert page.locator("#acc-holdings-tbody tr").count() == 6
        assert "沪深300ETF" in page.locator("#acc-holdings-tbody").inner_text()

        # 切换 Tab 3: 已导入账单记录
        page.locator("#acc-tab-btn-batches").click()
        assert page.locator("#acc-tab-pane-batches").is_visible()
        assert page.locator("#acc-batches-tbody tr").count() >= 3

        page.locator("#btn-close-acc-ledger-bottom").click()
        assert not page.locator("#account-ledger-dialog").is_visible()

        # (6.3) 测试头像菜单用户名展示、同页资金账号跳转（含未带参数与带#accounts切回list后再点击）与 account.html 账户与安全页
        page.goto(BASE + "instances.html#accounts")
        assert page.locator("#accounts").is_visible()
        page.locator("#tab-btn-inst-list").click()
        assert not page.locator("#accounts").is_visible()
        page.locator(".avatar").click()
        assert "user1@test.com" in page.locator(".user-menu").inner_text()
        page.locator('.user-menu a:has-text("资金账号")').click()
        assert page.locator("#accounts").is_visible()
        page.locator(".avatar").click()
        page.locator('.user-menu a:has-text("账户与安全")').click()
        assert "account.html" in page.url
        assert "user1@test.com" in page.locator("#account-email-value").inner_text()
        page.locator("#current-password").fill("OldPass123")
        page.locator("#new-password").fill("NewPass123")
        page.locator("#new-password-confirm").fill("Mismatch123")
        page.locator("#change-password-submit").click()
        assert "不一致" in page.locator("#change-password-feedback").inner_text()
        page.locator("#current-password").fill("OldPass123")
        page.locator("#new-password").fill("NewPass123")
        page.locator("#new-password-confirm").fill("NewPass123")
        page.locator("#change-password-submit").click()
        assert "已更新" in page.locator("#change-password-feedback").inner_text()

        # (7) 新建实盘实例向导 (setup.html) 与实证交互
        page.goto(BASE + "setup.html?strategy=rc-v2")
        assert page.locator("#step-pane-1").is_visible()

        # 测试 setup.html 头部「查阅调优计划与 21 年报告 ↗」
        page.locator("#btn-open-all-reports").click()
        assert page.locator("#dashu-report-reader-root").is_visible()
        # 切换报告并关闭
        page.locator("#evidence-report-select").select_option(value="ablation-verification-report")
        assert "消融" in page.locator("#evidence-reader-title").inner_text()
        page.locator("#btn-reader-close").click()
        assert not page.locator("#dashu-report-reader-root").is_visible()

        # 测试策略卡片内的「查看实证与参数」
        page.locator(".btn-card-evidence").first.click()
        assert page.locator("#dashu-evidence-modal-root").is_visible()
        # 切换 4 个页签
        page.locator(".evidence-tab-btn[data-tab='conformance']").click()
        assert "6,453,953" in page.locator("#evidence-modal-body").inner_text()
        page.locator(".evidence-tab-btn[data-tab='delist']").click()
        assert "300630.SZ" in page.locator("#evidence-modal-body").inner_text()
        page.locator(".evidence-tab-btn[data-tab='yaml']").click()
        assert "INDUSTRY_SHARED_RANKED_COMPACT" in page.locator("#evidence-modal-body").inner_text()
        page.locator(".evidence-tab-btn[data-tab='regime']").click()
        assert "W1 (2006–2010)" in page.locator("#evidence-modal-body").inner_text()
        # 点击「采用此策略」关闭并选中
        page.locator("#btn-evidence-adopt").click()
        assert not page.locator("#dashu-evidence-modal-root").is_visible()
        assert page.locator("input[name=strategy-choice][value='rc-v2']").is_checked()

        # 步骤 1 ➔ 步骤 2 (策略参数微调)
        page.locator("#btn-next-step-1").click()
        assert page.locator("#step-pane-2").is_visible()
        assert "完全沿用 rc-v2 标准实证参数" in page.locator("#param-status-text").inner_text()

        # 检查 L1 下拉选项文本是否包含关键数值规则
        alloc_options = page.locator("select.param-input[data-key='allocation_profile'] option").all_inner_texts()
        assert any("PB≤1.3/PE≤13" in opt for opt in alloc_options), "Allocation profile option missing numerical anchor"

        # 测试 L2 宏观仓位参数弹窗（规则、SVG 曲线图、真实三窗数据、穿透 L3 报告与采用此项）
        guide_btn = page.locator(".btn-param-guide[data-guide-key='allocation_profile']")
        assert "规则与实证" in guide_btn.inner_text()
        guide_btn.click()
        assert page.locator("#dashu-param-guide-modal-root").is_visible()
        assert page.locator("#dashu-param-guide-modal-root svg").is_visible()
        modal_text = page.locator("#dashu-param-guide-modal-root").inner_text()
        assert "14.45%" in modal_text
        assert "1.2216" in modal_text

        # 穿透至 L3 原始报告阅读器并关闭
        page.locator("#btn-guide-open-report").click()
        assert page.locator("#dashu-report-reader-root").is_visible()
        assert "原著整体配置方案" in page.locator("#evidence-reader-title").inner_text()
        page.locator("#btn-reader-close").click()
        assert not page.locator("#dashu-report-reader-root").is_visible()
        assert page.locator("#dashu-param-guide-modal-root").is_visible()

        # 在弹窗内点击「采用此项」选择方案三
        page.locator(".btn-apply-param-opt[data-apply-val='ORIGINAL_SCHEME_3']").click()
        assert not page.locator("#dashu-param-guide-modal-root").is_visible()
        assert page.locator("select.param-input[data-key='allocation_profile']").input_value() == "ORIGINAL_SCHEME_3"
        assert "已修改 1 项" in page.locator("#param-status-text").inner_text()

        # 测试无独立消融报告参数（sell_scheme）弹窗的诚实提示与无报告按钮
        sell_guide_btn = page.locator(".btn-param-guide[data-guide-key='sell_scheme']")
        assert "规则说明" in sell_guide_btn.inner_text()
        sell_guide_btn.click()
        assert page.locator("#dashu-param-guide-modal-root").is_visible()
        sell_modal_text = page.locator("#dashu-param-guide-modal-root").inner_text()
        assert "暂无单因子历史回测对比" in sell_modal_text
        assert not page.locator("#btn-guide-open-report").is_visible()
        page.locator("#btn-close-param-guide").click()
        assert not page.locator("#dashu-param-guide-modal-root").is_visible()

        # 修改常用参数 profit_reinvestment 验证状态条与高亮联动
        profit_select = page.locator("select.param-input[data-key='profit_reinvestment']")
        profit_select.select_option("false")
        profit_select.dispatch_event("change")
        assert "已修改 2 项" in page.locator("#param-status-text").inner_text()
        assert page.locator("#field-box-profit_reinvestment").evaluate("el => el.classList.contains('param-modified')")

        # 验证超额卖出开关联动显示/隐藏缓冲比例
        sell_select = page.locator("select.param-input[data-key='rules.P.TARGET.SELL']")
        sell_select.select_option("true")
        sell_select.dispatch_event("change")
        assert page.locator("#field-box-rebalance_sell_buffer_ratio").is_visible()
        sell_select.select_option("false")
        sell_select.dispatch_event("change")
        assert not page.locator("#field-box-rebalance_sell_buffer_ratio").is_visible()

        # 进阶算法折叠项展开与模式联动
        adv_details = page.locator("#advanced-params-details")
        adv_details.evaluate("el => el.open = true")
        b2_mode_select = page.locator("select.param-input[data-key='b2_target_mode']")
        b2_mode_select.select_option("EQUAL_SHARES")
        b2_mode_select.dispatch_event("change")
        assert not page.locator("#field-box-b2_fixed_notional").is_visible()
        b2_mode_select.select_option("FIXED_NOTIONAL")
        b2_mode_select.dispatch_event("change")
        assert page.locator("#field-box-b2_fixed_notional").is_visible()

        # 测试一键恢复默认值
        page.locator("#btn-reset-params").click()
        assert "完全沿用 rc-v2 标准实证参数" in page.locator("#param-status-text").inner_text()

        # 再次微调两项 (profit_reinvestment + allocation_profile) 作为新实例的参数
        page.locator("select.param-input[data-key='profit_reinvestment']").select_option("false")
        page.locator("select.param-input[data-key='profit_reinvestment']").dispatch_event("change")
        page.locator("select.param-input[data-key='allocation_profile']").select_option("ORIGINAL_SCHEME_3")
        page.locator("select.param-input[data-key='allocation_profile']").dispatch_event("change")
        assert "已修改 2 项" in page.locator("#param-status-text").inner_text()

        # 步骤 2 ➔ 步骤 3 (选账户起点)
        page.locator("#btn-next-step-2").click()
        assert page.locator("#step-pane-3").is_visible()
        # 验证空仓模式零额外多余输入框
        assert page.locator("#mode-empty-box").count() == 0

        # 保持默认空仓起步 ➔ 步骤 4 (定名与固定预算)
        page.locator("#btn-next-step-3").click()
        assert page.locator("#step-pane-4").is_visible()
        assert "自定义微调 (2 项)" in page.locator("#summary-params-badge").inner_text()

        # 未勾选知悉时点击提交应展示中文提示
        page.locator("#btn-submit-create").click()
        assert page.locator("#create-step4-error").is_visible()
        assert "请先勾选知悉" in page.locator("#create-step4-error").inner_text()

        # 测试别名校验（纯十六进制拦截）
        page.locator("#inst-name-input").fill("7c2a")
        page.locator("#confirm-contract-checkbox").check()
        # 监听 dialog/alert
        page.on("dialog", lambda d: d.accept())
        page.locator("#btn-submit-create").click()

        # 改为合法名称创建，弹出成功模态窗并包含自动扫描与接收途径说明
        page.locator("#inst-name-input").fill("微调实盘测试号")
        page.locator("#btn-submit-create").click()
        assert page.locator("#create-success-dialog").is_visible()
        dlg_text = page.locator("#create-success-dialog").inner_text()
        assert "自动扫描" in dlg_text
        assert "扫描与持仓" in dlg_text
        assert "注册邮箱" in dlg_text
        page.locator("#btn-goto-home-after-create").click()
        page.wait_for_url("**/home.html*")
        assert "Cron" not in page.locator("#system-schedule-hint").inner_text()
        assert "微调实盘测试号" in page.locator("#instance-header-title").inner_text()

        # 验证工作台顶栏微调徽章并点击查看差异弹窗
        assert page.locator("#instance-param-badge-container .badge-custom-param").is_visible()
        assert "微调 2 项" in page.locator("#instance-param-badge-container").inner_text()
        page.locator("#instance-param-badge-container .badge-custom-param").click()
        assert page.locator("#dashu-instance-params-modal-root").is_visible()
        assert "组合盈利再投资" in page.locator("#dashu-instance-params-modal-root").inner_text()
        assert "宏观目标仓位方案" in page.locator("#dashu-instance-params-modal-root").inner_text()
        page.locator("#btn-close-inst-params").click()
        assert not page.locator("#dashu-instance-params-modal-root").is_visible()

        # 验证实例列表页 (instances.html) 微调徽章与弹窗联动
        page.goto(BASE + "instances.html")
        assert page.locator(".btn-view-inst-params").first.is_visible()
        page.locator(".btn-view-inst-params").first.click()
        assert page.locator("#dashu-instance-params-modal-root").is_visible()
        page.locator("#btn-close-inst-params").click()
        assert not page.locator("#dashu-instance-params-modal-root").is_visible()

        # (7) 数据更新与扫描分离、互斥、跨页进度持久化与统一系统管理页 (admin.html)
        page.goto(BASE + "home.html?instance=inst-morning")
        assert "07:30" in page.locator("#system-schedule-hint").inner_text()
        assert "17:30" in page.locator("#system-schedule-hint").inner_text()

        # 启动手动即时扫描，离开到 instances.html 再返回 home.html 验证进度不丢失
        page.locator("#open-scan-dialog-btn").click()
        page.locator("#scan-target-date").fill("2026-11-28")
        page.locator("#confirm-scan-dialog-btn").click()
        assert page.locator("#active-scan-progress-banner").is_visible()
        assert page.locator("#open-scan-dialog-btn").is_disabled()
        page.goto(BASE + "instances.html")
        page.goto(BASE + "home.html?instance=inst-morning")
        assert page.locator("#active-scan-progress-banner").is_visible()
        assert page.locator("#open-scan-dialog-btn").is_disabled()

        # 扫描运行中进入 admin.html 尝试触发数据更新，验证互斥拒绝
        page.goto(BASE + "admin.html")
        assert page.locator("#admin-benchmark-status").is_visible()
        page.locator("#btn-trigger-benchmark-update").click()
        page.wait_for_function(
            "document.getElementById('benchmark-update-feedback')?.hidden === false"
        )
        assert "6/6 就绪" in page.locator("#benchmark-update-feedback-text").inner_text()
        page.locator("#btn-trigger-data-update").click()
        assert page.locator("#data-update-block-alert").is_visible()
        assert "拒绝启动数据更新" in page.locator("#data-update-block-text").inner_text()

        # 回到 home.html 完成扫描
        page.goto(BASE + "home.html?instance=inst-morning")
        page.locator("#btn-demo-finish-scan").click()
        assert page.locator("#active-scan-progress-banner").count() == 0
        assert not page.locator("#open-scan-dialog-btn").is_disabled()

        # 在 admin.html 启动数据更新 -> 切回 home.html 验证全站置顶公告与按钮禁用 -> 回 admin.html 验证进度不丢失并完成
        page.goto(BASE + "admin.html")
        page.locator("#btn-trigger-data-update").click()
        assert page.locator("#admin-data-update-progress").is_visible()
        assert page.locator("#global-data-update-banner").is_visible()
        page.goto(BASE + "home.html?instance=inst-morning")
        assert page.locator("#global-data-update-banner").is_visible()
        assert "暂停实盘扫描任务" in page.locator("#global-data-update-banner").inner_text()
        assert page.locator("#open-scan-dialog-btn").is_disabled()
        page.goto(BASE + "admin.html")
        assert page.locator("#admin-data-update-progress").is_visible()
        page.locator("#tab-btn-tasks").click()
        assert page.locator("#tab-pane-tasks").is_visible()
        page.locator("#btn-banner-view-progress").click()
        assert page.locator("#tab-pane-schedule").is_visible()
        assert page.locator("#admin-data-update-progress").is_visible()
        page.locator("#btn-view-active-data-output").click()
        assert page.locator("#admin-task-output-dialog").is_visible()
        page.locator("#close-task-output-btn").click()
        page.locator("#btn-demo-finish-data-update").click()
        assert not page.locator("#admin-data-update-progress").is_visible()
        assert not page.locator("#global-data-update-banner").is_visible()

        # 验证 admin.html Cache 日期统一展示、通用 Cron 计划任务与用户激活管理
        assert "截至 2026-12-02" in page.locator("#tab-pane-schedule").inner_text()
        assert "8,776 交易日" not in page.locator("#tab-pane-schedule").inner_text()
        assert page.locator("#admin-jobs-tbody tr").count() == 2
        preset_rows = page.locator("#admin-jobs-tbody tr", has_text="系统预设")
        assert preset_rows.count() == 2
        for index in range(preset_rows.count()):
            assert "已暂停" in preset_rows.nth(index).inner_text()
        page.locator("#btn-open-new-job-dialog").click()
        page.locator("#job-name-input").fill("午间补录测试")
        page.locator("#job-cron-input").fill("0 12 * * 1-5")
        page.locator("#save-job-editor-btn").click()
        assert page.locator("#admin-jobs-tbody tr").count() == 3
        page.locator("#admin-jobs-tbody .btn-delete-job").first.click()
        assert page.locator("#admin-jobs-tbody tr").count() == 2

        page.locator("#tab-btn-tasks").click()
        assert page.locator("#admin-tasks-kind-filters .filter-chip").count() >= 2
        assert page.locator("#admin-tasks-tbody tr").count() >= 6
        tasks_text = page.locator("#admin-tasks-tbody").inner_text()
        for expected_label in ("已完成", "带警告", "部分失败", "失败", "已取消", "创建实盘实例"):
            assert expected_label in tasks_text, f"missing {expected_label} in admin tasks"
        assert page.locator("#admin-tasks-tbody tr.task-row-warn").count() >= 2
        # 验证任务队列按类别筛选与重置回全部
        page.locator("#admin-tasks-kind-filters [data-task-kind='创建实盘实例']").click()
        assert page.locator("#admin-tasks-tbody tr").count() >= 1
        page.locator("#admin-tasks-kind-filters [data-task-kind='ALL']").click()

        # 验证邮件发送记录精简说明、无「仅元数据」徽章及类别统计筛选
        page.locator("#tab-btn-email").click()
        assert page.locator("#admin-email-kind-filters .filter-chip").count() >= 2
        assert "仅元数据" not in page.locator("#tab-pane-email").inner_text()
        page.locator("#admin-email-kind-filters [data-email-kind='数据更新']").click()
        assert page.locator("#admin-email-history-tbody tr").count() >= 1
        page.locator("#admin-email-kind-filters [data-email-kind='ALL']").click()
        page.locator("#tab-btn-tasks").click()
        assert page.locator("#admin-tasks-tbody tr.task-row-failed").count() >= 1
        assert page.locator("#admin-tasks-tbody tr.task-row-cancelled").count() >= 1
        assert page.locator("#admin-tasks-tbody .task-summary-clamp").count() >= 6
        assert "report=/data/" not in tasks_text
        page.locator("#admin-tasks-tbody .btn-view-task-output").first.click()
        assert page.locator("#admin-task-output-dialog").is_visible()
        assert page.locator("#task-output-detail").is_visible()
        assert "启动任务" in page.locator("#admin-task-output-pre").inner_text()
        page.locator("#append-demo-output-btn").click()
        assert "实时追加" in page.locator("#admin-task-output-pre").inner_text()
        page.locator("#close-task-output-btn").click()
        assert not page.locator("#admin-task-output-dialog").is_visible()
        page.locator("#tab-btn-users").click()
        assert page.locator("#admin-users-tbody tr").count() >= 3
        first_toggle = page.locator("#admin-users-tbody .btn-toggle-user-active:not([disabled])").first
        first_toggle.click()
        assert "已" in page.locator("#admin-user-feedback").inner_text()
        page.locator("#admin-users-tbody .btn-toggle-user-active:not([disabled])").first.click()
        assert "已" in page.locator("#admin-user-feedback").inner_text()

        # 管理员角色开关：当前管理员不可自改；普通用户可切换并恢复
        current_role_switch = page.locator(
            "#admin-users-tbody tr", has_text="admin@dashu.local"
        ).locator(".btn-toggle-user-staff")
        assert current_role_switch.is_disabled()
        role_switch = page.locator(
            "#admin-users-tbody .btn-toggle-user-staff:not([disabled])"
        ).first
        role_switch.evaluate("el => el.click()")
        assert "已设为管理员" in page.locator("#admin-user-feedback-text").inner_text()
        page.locator(
            "#admin-users-tbody .btn-toggle-user-staff:not([disabled])"
        ).first.evaluate("el => el.click()")
        assert "取消管理员角色" in page.locator("#admin-user-feedback-text").inner_text()

        # 3. 移动端原生体验专项测试 (375×812 & 390×844)
        for vp in [{"width": 375, "height": 812}, {"width": 390, "height": 844}]:
            mob_context = browser.new_context(viewport=vp, is_mobile=True, has_touch=True)
            mob_page = mob_context.new_page()
            mob_page.on("pageerror", lambda error: failures.append(f"mobile {vp['width']} pageerror: {error}"))

            for pname in actual_pages:
                mob_page.goto(BASE + pname, wait_until="domcontentloaded")
                if pname == "index.html":
                    mob_page.wait_for_url("**/home.html*")
                overflow = mob_page.evaluate("document.documentElement.scrollWidth > document.documentElement.clientWidth")
                if overflow:
                    failures.append(f"mobile {vp['width']} {pname}: horizontal overflow detected")

            # admin.html#email：邮件与通知页签在移动端无横向溢出，关键字段可见
            mob_page.goto(BASE + "admin.html#email", wait_until="domcontentloaded")
            mob_page.wait_for_selector("#tab-pane-email:not([hidden])")
            mob_page.get_by_role("button", name="编辑 iCloud SMTP", exact=True).click()
            assert mob_page.locator("#mail-editor #admin-email-test-btn").is_visible()
            assert mob_page.locator("#admin-email-host").is_visible()
            mob_page.locator("#mail-cancel").click()
            assert not mob_page.evaluate("document.documentElement.scrollWidth > document.documentElement.clientWidth"), f"mobile {vp['width']} admin email overflow"

            # register.html / register_confirm.html: 手机端字段完整可见，输入控件不超过视口
            mob_page.goto(BASE + "register.html", wait_until="domcontentloaded")
            for field in ["#register-email"]:
                assert mob_page.locator(field).is_visible()
                assert mob_page.locator(field).evaluate("el => el.getBoundingClientRect().right <= window.innerWidth")
            mob_page.goto(BASE + "register_confirm.html?token=demo", wait_until="domcontentloaded")
            for field in ["#register-confirm-password", "#register-confirm-password-confirm"]:
                assert mob_page.locator(field).is_visible()
                assert mob_page.locator(field).evaluate("el => el.getBoundingClientRect().right <= window.innerWidth")

            # home.html: 顶栏胶囊 + Bottom Sheet 实例切换 + 移动卡片流（桌面表格隐藏）+ 净值曲线与资金视图自适应
            mob_page.goto(BASE + "home.html", wait_until="domcontentloaded")
            assert mob_page.locator("#nav-curve-section").is_visible()
            nav_svg_box = mob_page.evaluate("document.querySelector('#nav-svg-container svg').getBoundingClientRect().width")
            assert nav_svg_box <= vp["width"], f"Mobile NAV SVG overflow: {nav_svg_box} > {vp['width']}"
            # 移动端定稿布局 B 指标清单（左侧标题+来源说明/右侧数值）无横向溢出
            assert mob_page.locator("#cap-pane-b").is_visible()
            assert mob_page.locator("#cap-right-plan-b").is_visible()
            mob_cap_b_overflow = mob_page.evaluate("document.documentElement.scrollWidth > document.documentElement.clientWidth")
            assert not mob_cap_b_overflow, f"Mobile {vp['width']} capital Plan B overflow"
            assert mob_page.locator(".mobile-nav").is_visible()
            assert mob_page.locator(".mobile-nav a").count() == 4
            assert mob_page.locator(".mobile-instance-pill").is_visible()
            assert mob_page.locator("#home-advice-mobile-list").count() == 0
            assert mob_page.locator("#next-action-card a[href*='scans.html']").is_visible()

            # Bottom Sheet 切换实例
            mob_page.locator(".mobile-instance-pill").click()
            assert mob_page.locator("#instance-picker-dialog").is_visible()
            mob_page.locator("[data-pick-instance='inst-empty']").click()
            mob_page.wait_for_url("**/home.html*instance=inst-empty*")
            assert "模拟跟单" in mob_page.locator(".mobile-instance-pill").inner_text()

            # 切回晨星实盘并验证已移除多余汉堡菜单与顶栏文字设计稿链接
            mob_page.locator(".mobile-instance-pill").click()
            mob_page.locator("[data-pick-instance='inst-morning']").click()
            mob_page.wait_for_url("**/home.html*instance=inst-morning*")
            assert mob_page.locator(".mobile-menu-toggle").count() == 0
            assert mob_page.locator(".top-actions .text-link").count() == 0

            # 移动端头像菜单 -> 配色主题子菜单 -> 切换主题并自动关闭
            assert mob_page.locator(".global-stylebar").count() == 0
            mob_page.locator(".avatar").click()
            mob_page.locator(".user-menu .user-menu-trigger:has-text('配色主题')").click()
            assert mob_page.locator(".user-menu [data-theme-option]").count() == 4
            mob_page.locator(".user-menu [data-theme-option='crimson']").click()
            assert mob_page.evaluate("document.documentElement.dataset.theme") == "crimson"
            assert mob_page.locator(".user-menu").count() == 0
            mob_page.locator(".avatar").click()
            mob_page.locator(".user-menu .user-menu-trigger:has-text('配色主题')").click()
            mob_page.locator(".user-menu [data-theme-option='navy']").click()
            assert mob_page.evaluate("document.documentElement.dataset.theme") == "navy"
            assert mob_page.locator(".user-menu").count() == 0

            # scans.html: 移动卡片流 + 诊断 2x2 网格不压扁 (>=140px)
            mob_page.goto(BASE + "scans.html", wait_until="domcontentloaded")
            assert mob_page.locator("#advice-mobile-list .m-card").count() == 5
            mob_page.locator("#tab-btn-holdings").click()
            assert mob_page.locator("#holdings-mobile-list .m-card").count() == 6
            mob_page.locator("#tab-btn-diagnostics").click()
            diag_w = mob_page.evaluate("document.querySelector('#tab-pane-diagnostics .kpi-card').getBoundingClientRect().width")
            assert diag_w >= 140, f"Diagnostics card too narrow on mobile: {diag_w}"
            assert mob_page.locator("#residuals-mobile-list .m-card").count() == 3

            # association.html: 移动端快捷条 + 大热区复选卡 + 非建议卡片流
            mob_page.goto(BASE + "association.html", wait_until="domcontentloaded")
            assert mob_page.locator(".assoc-mobile-bar").is_visible()
            assert mob_page.locator("#candidate-fills-container .fill-check-card").count() > 0
            assert mob_page.locator("#unlinked-mobile-list .m-card").count() == 2

            # association.html 演示交割单预览弹窗移动端无溢出
            mob_page.locator("#demo-preview-statement-btn").click()
            assert mob_page.locator("#statement-preview-dialog").is_visible()
            preview_overflow = mob_page.evaluate("document.documentElement.scrollWidth > document.documentElement.clientWidth")
            assert not preview_overflow, f"Mobile {vp['width']} statement preview modal horizontal overflow"
            mob_page.locator("#cancel-preview-statement-btn").click()

            # instances.html: 实例/策略/账号均以移动卡片流展示
            mob_page.goto(BASE + "instances.html", wait_until="domcontentloaded")
            assert mob_page.locator("#instances-mobile-list .m-card").count() == 2
            mob_page.locator("#tab-btn-strategies").click()
            assert mob_page.locator("#strategies-mobile-list .m-card").count() == 5
            mob_page.locator("#tab-btn-accounts").click()
            assert mob_page.locator("#accounts-mobile-list .m-card").count() == 3

            # instances.html 账号流水明细移动端无溢出
            mob_page.locator("#accounts-mobile-list .btn-view-acc-ledger").first.click()
            assert mob_page.locator("#account-ledger-dialog").is_visible()
            ledger_overflow = mob_page.evaluate("document.documentElement.scrollWidth > document.documentElement.clientWidth")
            assert not ledger_overflow, f"Mobile {vp['width']} account ledger modal horizontal overflow"
            mob_page.locator("#btn-close-acc-ledger-bottom").click()

            # setup.html: 第二步参数弹窗无横向溢出 + 第三步模式卡单列大卡 (>=280px) + 输入字号 >=16px 防 iOS 缩放
            mob_page.goto(BASE + "setup.html", wait_until="domcontentloaded")
            mob_page.locator("#btn-next-step-1").click()
            mob_page.locator(".btn-param-guide[data-guide-key='allocation_profile']").click()
            assert mob_page.locator("#dashu-param-guide-modal-root").is_visible()
            mob_modal_overflow = mob_page.evaluate("document.documentElement.scrollWidth > document.documentElement.clientWidth")
            assert not mob_modal_overflow, f"Mobile {vp['width']} param guide modal horizontal overflow"
            mob_page.locator("#btn-close-param-guide").click()
            assert not mob_page.locator("#dashu-param-guide-modal-root").is_visible()

            mob_page.locator("#btn-next-step-2").click()
            mode_w = mob_page.evaluate("document.querySelector('.mode-card-option').getBoundingClientRect().width")
            assert mode_w >= 280, f"Setup step3 mode card too narrow on mobile: {mode_w}"

            # 步骤 3 ➔ 步骤 4 验证预算输入框字号 >=16px 防 iOS 缩放
            mob_page.locator("#btn-next-step-3").click()
            input_fs = mob_page.evaluate("parseFloat(getComputedStyle(document.querySelector('#inst-budget-input')).fontSize)")
            assert input_fs >= 16, f"Mobile input font-size < 16px: {input_fs}"

            mob_page.close()
            mob_context.close()

        context.clear_cookies()
        page.evaluate("localStorage.clear()")
        browser.close()

    result = {
        "pages_checked": len(actual_pages),
        "local_links_checked": checked_links,
        "failures": failures,
        "status": "PASS" if not failures else "FAIL"
    }
    print(json.dumps(result, ensure_ascii=False, indent=2))
    if failures:
        raise SystemExit(1)

if __name__ == "__main__":
    main()
