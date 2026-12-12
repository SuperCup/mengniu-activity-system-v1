#!/usr/bin/env python3
"""一键发布：同步 dist → 本地验证 → 上传覆盖 → 线上复验 → 截图 → （可选）企微通知。

设计原则（对应 2026-12-11 确认的交付纪律）：
  · 先验证再上传，任何一步失败立刻中止，绝不带着坏包上线
  · 上传后必须线上实测（资源 200 + 页面无 JS 错误），本地通过不算通过
  · 企微通知默认不发，只有 --notify 才发；--notify 前会先跑完所有验证

用法：
  # 只发布+验证，不发通知（默认）
  python3 tools/release.py

  # 发布+验证+发企微通知（**不带截图**，2026-12-13 用户要求）
  python3 tools/release.py --notify

  # 只验证当前线上，不重新上传
  python3 tools/release.py --verify-only

  # 仅调试用：采集截图（不参与通知流程）
  python3 tools/release.py --shots-only
"""

import argparse
import json
import subprocess
import sys
import time
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
REPO = ROOT / "repo" / "hq-console"
DIST = ROOT / "dist"
AUDIT = ROOT / "v301-审查"
SHOTS = AUDIT / "证据-发布"
PACKAGE = "hq-console-v301"
LIVE = "https://agent.ismartgo.com/mengniu-hq/%s" % PACKAGE
LOCAL_PORT = 8821
LOCAL_BASE = "http://127.0.0.1:%d/index.html?nologin=1" % LOCAL_PORT
LIVE_BASE = LIVE + "/index.html?nologin=1"

# 通知正文（几十字 + 链接）。2026-12-13 起**不带截图**，文字需能独立读懂。
NOTIFY_TEXT = (
    "v3.1 已更新：数据大屏改为经营总览 A 版——GMV 主指标 + 核销订单/费用/ROI/会员拉新，"
    "下接每日趋势、渠道贡献、费用明细、可运营用户、终端表现，支持五级筛选；"
    "工作台精简口径；修复资源加载。地址：%s/" % LIVE
)


def run(cmd, **kw):
    print("\n$ %s" % " ".join(str(c) for c in cmd))
    return subprocess.run(cmd, **kw)


def step_ok(name, ok, detail=""):
    print(("[OK]   " if ok else "[FAIL] ") + name + (" | " + detail if detail else ""))
    return ok


# ---------- 1. 同步 ----------
def sync_dist():
    print("\n===== 1/5 同步源码到 dist =====")
    r = run(["rsync", "-a", "--delete", "--exclude", ".git",
             "--exclude", "__pycache__", "--exclude", ".DS_Store",
             str(REPO) + "/", str(DIST) + "/"])
    if r.returncode != 0:
        return step_ok("rsync 同步", False)
    n = len(list(DIST.rglob("*")))
    # 非 ASCII 文件名是上一轮 404 的元凶，这里做硬校验
    bad = [str(p.relative_to(DIST)) for p in DIST.rglob("*")
           if any(ord(c) > 127 for c in p.name)]
    ok = step_ok("同步完成，非 ASCII 文件名检查", not bad,
                 ("发现 %d 个：%s" % (len(bad), bad[:5])) if bad else ("文件数 %d" % n))
    return ok


# ---------- 2. 本地验证 ----------
def start_local():
    p = subprocess.Popen([sys.executable, "-m", "http.server", str(LOCAL_PORT),
                          "--bind", "127.0.0.1", "--directory", str(DIST)],
                         stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
    time.sleep(1.5)
    return p


def verify(base, tag):
    """三个 Playwright 脚本：资源专项 + 全站 15 页 × 3 分辨率 + 大屏 A 版专项。"""
    env = dict(**__import__("os").environ, VERIFY_BASE=base)
    ok = True

    r = run(["node", str(AUDIT / "verify-assets.js"), base], capture_output=True, text=True)
    out = r.stdout or ""
    print(out[-1200:])
    ok &= step_ok("%s · 资源加载与运行时" % tag, "PASS | 资源与运行时检查" in out)

    r2 = run(["node", str(AUDIT / "verify-all-pages.js")], env=env, capture_output=True, text=True)
    out2 = r2.stdout or ""
    print(out2[-600:])
    tail = out2.strip().splitlines()[-1] if out2.strip() else ""
    ok &= step_ok("%s · 全站 15 页回归" % tag, "48/48" in tail, tail)

    # 大屏 A 版专项（56 项）：环境变化最难发现，必须单独验
    r3 = run(["node", str(AUDIT / "verify-screen-a.js"),
              str(AUDIT / "证据-screen"), base], capture_output=True, text=True)
    out3 = r3.stdout or ""
    print(out3[-500:])
    t3 = out3.strip().splitlines()[-1] if out3.strip() else ""
    ok &= step_ok("%s · 数据大屏 A 版" % tag, "56/56" in t3, t3)
    return ok


# ---------- 3. 上传 ----------
def upload():
    print("\n===== 3/5 上传覆盖线上 =====")
    r = run([sys.executable, str(ROOT / "tools" / "mengniu_upload.py"),
             "--dir", str(DIST), "--package", PACKAGE],
            capture_output=True, text=True)
    out = (r.stdout or "") + (r.stderr or "")
    print(out[-900:])
    ok = "errcode" in out and '"errcode":0' in out
    return step_ok("上传", ok, "errcode=0" if ok else out[-200:])


# ---------- 4. 截图 ----------
def shots():
    """用 Playwright 采集通知用的主要界面截图（3–4 张，压缩到 2MB 以下）。"""
    print("\n===== 4/5 采集主要界面截图 =====")
    SHOTS.mkdir(parents=True, exist_ok=True)
    js = SHOTS / "_shoot.js"
    js.write_text(SHOT_JS % {"base": LIVE_BASE, "out": str(SHOTS)}, encoding="utf-8")
    r = run(["node", str(js)], capture_output=True, text=True)
    print((r.stdout or "")[-800:])
    if r.returncode != 0:
        print((r.stderr or "")[-800:])
        return []
    files = sorted([p for p in SHOTS.glob("*.jpg")])
    return [str(p) for p in files]


SHOT_JS = r"""
const { chromium } = require('/Users/luffy/.workbuddy/plugins/cache/codebuddy-plugins-official/playwright-cli/0.1.0/node_modules/playwright');
const BASE = '%(base)s', OUT = '%(out)s';
(async () => {
  const b = await chromium.launch({ headless: true, channel: 'chrome' });
  const ctx = await b.newContext({ viewport: { width: 1920, height: 1080 }, deviceScaleFactor: 1.5 });
  const page = await ctx.newPage();
  const shots = [
    ['v-home',  '01-工作台'],
    ['v-board', '02-数据看板'],
    ['v-screen','03-数据大屏'],
    ['v-goal',  '04-目标管理'],
    ['v-cdp',   '05-人群触达']
  ];
  for (const [id, name] of shots) {
    await page.goto(BASE + '#' + id, { waitUntil: 'networkidle' });
    await page.waitForTimeout(1600);
    if (id === 'v-screen') {
      // A 版没有全屏演示，改为断言「关键区块都渲染出来」，防止拍到空页
      const st = await page.evaluate(() => ({
        hero: !!document.querySelector('#scrHero .sa-hero'),
        four: document.querySelectorAll('#scrHero .sa-four .sa-metric').length,
        chart: !!document.querySelector('#scrChart svg'),
        feeRows: document.querySelectorAll('#scrFee .sa-table-wrap tbody tr').length,
        term: document.querySelectorAll('#scrTerminal .sa-terminal-list > li').length
      }));
      console.log('大屏渲染态: ' + JSON.stringify(st));
      if (!(st.hero && st.four === 4 && st.chart && st.feeRows >= 3 && st.term >= 1)) {
        console.log('ERROR: 数据大屏未完整渲染，截图不可用于对外通知');
        process.exit(3);
      }
    }
    // 只拍首屏：fullPage 会把长页整条拍下来（看板能到 3100px 高），
    // 在企微里缩成细长条根本看不清，通知截图要的是一眼能读的版面。
    await page.screenshot({ path: OUT + '/' + name + '.jpg', type: 'jpeg', quality: 84 });
    console.log('shot: ' + name);
  }
  await b.close();
})();
"""


# ---------- 5. 通知 ----------
def notify(text, images=()):
    """默认只发文字+链接。用户 2026-12-13 明确：通知不带截图
    （截图对应的页面在最新版链接里已没有入口/不加载，图与链接对不上）。"""
    print("\n===== 5/5 推送企微通知 =====")
    cmd = [sys.executable, str(ROOT / "tools" / "wecom_notify.py"),
           "--text", text, "--confirm"]
    for i in images:
        cmd += ["--image", i]
    r = run(cmd, capture_output=True, text=True)
    out = (r.stdout or "") + (r.stderr or "")
    print(out[-600:])
    return step_ok("企微通知", "完成" in out, out.strip().splitlines()[-1] if out.strip() else "")


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--notify", action="store_true", help="发布后推送企微通知")
    ap.add_argument("--verify-only", action="store_true", help="只验证线上，不重新上传")
    ap.add_argument("--shots-only", action="store_true", help="只采集截图")
    a = ap.parse_args()

    if a.shots_only:
        imgs = shots()
        print("\n截图：%s" % "\n  ".join(imgs))
        return 0

    if not a.verify_only:
        if not sync_dist():
            sys.exit("同步失败或含非 ASCII 文件名，中止发布")
        print("\n===== 2/5 本地验证 =====")
        srv = start_local()
        try:
            if not verify(LOCAL_BASE, "本地"):
                sys.exit("本地验证未通过，中止上传（绝不带坏包上线）")
        finally:
            srv.terminate()
        if not upload():
            sys.exit("上传失败")
    else:
        print("\n===== 跳过同步与上传，只验证线上 =====")

    print("\n===== 线上复验 =====")
    if not verify(LIVE_BASE, "线上"):
        sys.exit("线上验证未通过，请勿发通知")

    if a.notify:
        # 2026-12-13 用户明确要求：不发截图，只发文字+链接。
        # 原因：截图对应的页面在最新版链接里已没有入口/不加载，图与链接对不上。
        notify(NOTIFY_TEXT)
    else:
        print("\n[未发通知] 需要推送时加 --notify")
    return 0


if __name__ == "__main__":
    sys.exit(main() or 0)
