#!/usr/bin/env python3
"""蒙牛 hq-console 构建产物打包 + 上传 ismartgo 静态托管。

规则（2026-12-11 用户确认）：
  · 上传接口 https://agent.ismartgo.com/{workspace}/{package}/upload?token=...
  · workspace = mengniu-hq，package 不存在会自动创建
  · ZIP 根目录（或某个一级目录）必须含 index.html；assets、data 等同级
  · 表单字段名 file，可选 title；打包用相对路径（Vite base: './'）
  · 上传成功后给出可访问地址用于验证；企微通知需人工确认后再发

凭据：默认从 .workbuddy/local/upload_token 读取（600 权限），可用 --token 或环境变量覆盖。

用法：
  python3 tools/mengniu_upload.py --dir "<build目录>" --package hq-console-v301 --dry-run
  python3 tools/mengniu_upload.py --dir "<build目录>" --package hq-console-v301
  python3 tools/mengniu_upload.py --dir "<build目录>" --notify "本次更新：xxx（几十字）"
"""

import argparse
import os
import subprocess
import sys
import tempfile
import zipfile
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
TOKEN_FILE = ROOT / ".workbuddy" / "local" / "upload_token"
BASE = "https://agent.ismartgo.com"
WORKSPACE = "mengniu-hq"
WECOM_FILE = ROOT / ".workbuddy" / "local" / "wecom_webhook"


def wecom_url():
    """企微机器人地址不入库：优先环境变量，其次本地凭据文件。"""
    env = os.environ.get("MENNIU_WECOM_WEBHOOK")
    if env:
        return env.strip()
    if WECOM_FILE.exists():
        return WECOM_FILE.read_text(encoding="utf-8").strip()
    return ""


def read_token(explicit=None):
    if explicit:
        return explicit.strip()
    env = os.environ.get("MENNIU_UPLOAD_TOKEN")
    if env:
        return env.strip()
    if TOKEN_FILE.exists():
        return TOKEN_FILE.read_text(encoding="utf-8").strip()
    sys.exit("找不到上传 Token：请写入 %s 或传 --token" % TOKEN_FILE)


def build_zip(src: Path, out: Path) -> str:
    """打包，返回 ZIP 内 index.html 的相对路径。"""
    if not src.is_dir():
        sys.exit("目录不存在：%s" % src)

    index_rel = None
    if (src / "index.html").is_file():
        index_rel = "index.html"
        root = src
    else:
        subs = [d for d in src.iterdir() if d.is_dir()]
        for d in subs:
            if (d / "index.html").is_file():
                index_rel = "%s/index.html" % d.name
                root = d
                break
        else:
            sys.exit("ZIP 根目录和一级目录里都没有 index.html，按规则不能上传")

    if not (root / "assets").exists():
        print("提示：该目录下没有 assets/，若本项目不用可忽略")

    with zipfile.ZipFile(out, "w", zipfile.ZIP_DEFLATED) as z:
        for p in sorted(root.rglob("*")):
            if p.is_file():
                arc = p.relative_to(root).as_posix()
                # 必须显式调用 ZipInfo 并设 UTF-8 标志位（bit 0x800）：
                # 直接用 z.write() 时 Python 会按 cp437 写文件名，中文名在解压端
                # 变成乱码路径，表现为线上资源 404。这里统一改为 UTF-8。
                zi = zipfile.ZipInfo(arc, date_time=_mtime(p))
                zi.compress_type = zipfile.ZIP_DEFLATED
                zi.external_attr = (0o644 & 0xFFFF) << 16
                if any(ord(ch) > 127 for ch in arc):
                    zi.flag_bits |= 0x800
                with open(p, "rb") as fh:
                    z.writestr(zi, fh.read())
    return index_rel


def _mtime(p: Path):
    """取文件 mtime 作为 ZIP 时间戳（zip 只支持 1980 起）。"""
    import time
    t = time.localtime(p.stat().st_mtime)
    return (max(t.tm_year, 1980), t.tm_mon, t.tm_mday, t.tm_hour, t.tm_min, t.tm_sec)


def upload(zpath: Path, package: str, title: str, token: str) -> str:
    url = "%s/%s/%s/upload?token=%s" % (BASE, WORKSPACE, package, token)
    cmd = ["curl", "-sS", "-m", "300", "-w", "\n__HTTP__%{http_code}",
           "-X", "POST", url, "-F", "file=@%s" % zpath]
    if title:
        cmd += ["-F", "title=%s" % title]
    r = subprocess.run(cmd, capture_output=True, text=True)
    out = r.stdout or ""
    body, _, code = out.rpartition("__HTTP__")
    code = code.strip() or "?"
    print("HTTP %s" % code)
    print(body.strip()[:800])
    if not code.startswith("2"):
        sys.exit("上传失败（HTTP %s）" % code)
    return "%s/%s/%s/" % (BASE, WORKSPACE, package)


def verify(url: str) -> bool:
    cmd = ["curl", "-sS", "-m", "60", "-o", "/dev/null",
           "-w", "%{http_code}", url + "index.html"]
    r = subprocess.run(cmd, capture_output=True, text=True)
    ok = (r.stdout or "").strip() == "200"
    print("线上校验 %sindex.html → HTTP %s" % (url, (r.stdout or "?").strip()))
    return ok


def notify(text: str):
    url = wecom_url()
    if not url:
        print("未配置企微 webhook（MENNIU_WECOM_WEBHOOK 或 .workbuddy/local/wecom_webhook），跳过通知")
        return
    cmd = ["curl", "-sS", "-m", "30", url, "-H", "Content-Type: application/json",
           "-d", '{"msgtype":"text","text":{"content":"%s"}}' % text.replace('"', "'")]
    r = subprocess.run(cmd, capture_output=True, text=True)
    print("企微通知：%s" % ((r.stdout or r.stderr).strip()[:200]))


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--dir", required=True, help="构建产物目录（含 index.html）")
    ap.add_argument("--package", default="hq-console-v301", help="目标 package 名")
    ap.add_argument("--title", default="", help="可选 title 字段")
    ap.add_argument("--token", default=None)
    ap.add_argument("--notify", default="", help="几十字更新说明，上传成功后推企微")
    ap.add_argument("--dry-run", action="store_true", help="只打包校验，不上传")
    a = ap.parse_args()

    src = Path(a.dir).expanduser().resolve()
    tmp = Path(tempfile.mkdtemp()) / ("%s.zip" % a.package)
    idx = build_zip(src, tmp)
    print("已打包 %s（%.1f KB，index.html 位于 %s）" % (tmp, tmp.stat().st_size / 1024, idx))

    if a.dry_run:
        print("dry-run：跳过上传。目标 %s/%s/%s/" % (BASE, WORKSPACE, a.package))
        return

    url = upload(tmp, a.package, a.title, read_token(a.token))
    ok = verify(url)
    print("验证地址：%s" % url)
    if not ok:
        sys.exit("线上校验未通过，先别发通知")
    if a.notify:
        notify(a.notify)


if __name__ == "__main__":
    main()
