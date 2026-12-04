from html.parser import HTMLParser
from pathlib import Path
import subprocess, tempfile, sys

class InlineScripts(HTMLParser):
    def __init__(self):
        super().__init__()
        self.current = None
        self.parts = []
    def handle_starttag(self, tag, attrs):
        if tag.lower() == "script":
            attrs = dict(attrs)
            self.current = None if attrs.get("src") else {"code": [], "module": attrs.get("type", "").lower() == "module"}
    def handle_data(self, data):
        if self.current is not None:
            self.current["code"].append(data)
    def handle_endtag(self, tag):
        if tag.lower() == "script" and self.current is not None:
            code = "".join(self.current["code"]).strip()
            if code:
                self.parts.append((code, self.current["module"]))
            self.current = None

core_pages = {
    "next-rebuild/safety-center.html",
    "next-rebuild/child-safety-command-center.html",
    "next-rebuild/child-safety-training.html",
    "next-rebuild/privacy-center.html",
    "next-rebuild/security.html",
    "next-rebuild/session-activity.html",
    "next-rebuild/notification-preferences.html",
    "next-rebuild/content-preferences.html",
    "next-rebuild/live-worlds.html",
    "next-rebuild/saved-posts.html",
    "next-rebuild/group-messages.html",
    "next-rebuild/community-polls.html",
    "next-rebuild/creator-achievements.html",
    "next-rebuild/saved-live.html",
    "next-rebuild/profile-studio.html",
    "next-rebuild/explore.html",
    "next-rebuild/short-videos.html",
    "next-rebuild/community-activities.html",
    "next-rebuild/founder-command-center.html",
    "next-rebuild/creator-analytics.html",
    "next-rebuild/community-hub.html",
}
files = sorted(set(Path("next").rglob("*.html")) | {Path(p) for p in core_pages if Path(p).exists()})
checked = 0
for html in files:
    parser = InlineScripts()
    try:
        parser.feed(html.read_text(encoding="utf-8"))
        parser.close()
    except Exception as exc:
        print(f"HTML parse failed: {html}: {exc}", file=sys.stderr)
        sys.exit(1)
    for index, (code, is_module) in enumerate(parser.parts, 1):
        with tempfile.NamedTemporaryFile("w", suffix=".mjs" if is_module else ".js", encoding="utf-8") as tmp:
            tmp.write(code)
            tmp.flush()
            result = subprocess.run(["node", "--check", tmp.name], capture_output=True, text=True)
        if result.returncode:
            print(f"JavaScript syntax error in {html} inline script #{index}", file=sys.stderr)
            print(result.stderr, file=sys.stderr)
            sys.exit(result.returncode)
        checked += 1
print(f"Checked {len(files)} HTML files and {checked} inline JavaScript blocks.")
