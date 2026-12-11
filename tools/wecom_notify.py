#!/usr/bin/env python3
"""企微群机器人：发一条更新说明（含链接）+ 主要界面截图。

规则（2026-12-11 用户确认）：
  · 更新说明控制在几十字，必须带已发布链接
  · 同时附主要界面的截图（png/jpg，单张 < 2MB）
  · webhook 不入库：读环境变量 MENNIU_WECOM_WEBHOOK 或 .workbuddy/local/wecom_webhook

用法：
  python3 tools/wecom_notify.py --text "v3.0.1 已发布：… 地址：https://…" \
      --image 截图1.png --image 截图2.png
"""

import argparse
import base64
import hashlib
import json
import os
import subprocess
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
WECOM_FILE = ROOT / ".workbuddy" / "local" / "wecom_webhook"


def webhook():
    env = os.environ.get("MENNIU_WECOM_WEBHOOK")
    if env:
        return env.strip()
    if WECOM_FILE.exists():
        return WECOM_FILE.read_text(encoding="utf-8").strip()
    sys.exit("未配置企微 webhook：设置 MENNIU_WECOM_WEBHOOK 或写入 %s" % WECOM_FILE)


def post(payload):
    cmd = ["curl", "-sS", "-m", "30", webhook(),
           "-H", "Content-Type: application/json",
           "-d", json.dumps(payload, ensure_ascii=False)]
    r = subprocess.run(cmd, capture_output=True, text=True)
    out = (r.stdout or r.stderr or "").strip()
    print(out[:300])
    try:
        return json.loads(out).get("errcode")
    except Exception:
        return None


def send_text(text):
    return post({"msgtype": "text", "text": {"content": text}})


def send_image(path):
    p = Path(path)
    if not p.exists():
        print("跳过（文件不存在）：%s" % p)
        return 0
    raw = p.read_bytes()
    if len(raw) > 2 * 1024 * 1024:
        sys.exit("图片超过 2MB，先压缩：%s" % p)
    payload = {
        "msgtype": "image",
        "image": {
            "base64": base64.b64encode(raw).decode(),
            "md5": hashlib.md5(raw).hexdigest(),
        },
    }
    return post(payload)


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--text", required=True)
    ap.add_argument("--image", action="append", default=[])
    ap.add_argument("--confirm", action="store_true",
                    help="必须显式传入才会真发；不带此参数只打印待发内容")
    a = ap.parse_args()

    if not a.confirm:
        print("[待发，未发送] 需要用户明确口令（如「确认发送」）后加 --confirm 再执行")
        print("文本：%s" % a.text)
        print("图片：%s" % ", ".join(a.image) if a.image else "图片：无")
        return

    if send_text(a.text) != 0:
        sys.exit("文本发送失败，终止（不继续发图）")
    for img in a.image:
        if send_image(img) != 0:
            print("图片发送失败：%s" % img)
    print("完成：1 条文本 + %d 张图" % len(a.image))


if __name__ == "__main__":
    main()
