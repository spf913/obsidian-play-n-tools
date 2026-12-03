"""Build the Obsidian plugin: python make.py <catalog.json> -> out/play-n-tools/ + zips."""
import json, os, shutil, subprocess, sys, zipfile
H = os.path.dirname(os.path.abspath(__file__)); VER = "1.0.0"
subprocess.check_call([sys.executable, os.path.join(H, "..", "wordpress", "make_data.py"), sys.argv[1], os.path.join(H, "src", "products.json")])
data = open(os.path.join(H, "src", "products.json"), encoding="utf-8").read()
out = os.path.join(H, "out", "play-n-tools"); shutil.rmtree(os.path.join(H, "out"), ignore_errors=True); os.makedirs(out)
js = open(os.path.join(H, "src", "main.template.js"), encoding="utf-8").read().replace("/*@DATA@*/", data)
open(os.path.join(out, "main.js"), "w", encoding="utf-8", newline="\n").write(js)
shutil.copy(os.path.join(H, "src", "styles.css"), out)
n = len(json.loads(data)["products"])
man = {"id": "play-n-tools", "name": "Play n Tools", "version": VER, "minAppVersion": "1.4.0",
       "description": "Search hundreds of free browser games, calculators and learning tools from playntools.com, then open them or link them in your notes.",
       "author": "Kamaljit Singh", "authorUrl": "https://playntools.com", "isDesktopOnly": False}
json.dump(man, open(os.path.join(out, "manifest.json"), "w"), indent="\t")
json.dump({VER: "1.4.0"}, open(os.path.join(out, "versions.json"), "w"), indent="\t")
shutil.copy("/home/claude/plug/vscode/extension/LICENSE", out)
open(os.path.join(out, "README.md"), "w").write(open(os.path.join(H, "src", "README.md")).read().replace("{{N}}", str(n)))
print("built", n, "products,", os.path.getsize(os.path.join(out, "main.js")), "bytes main.js")
