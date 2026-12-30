"""Carry the private art (Nemo, ray gun, robot guide) from one build of v4 to another.

    python tools/art_pack.py old-build-with-art.html prototypes/v4-beltline/index.html new-build.html

The public page ships without character art. This copies the art out of a build
that has it and into the current public page, writing a new file. Do not commit
the output unless the owner has decided to publish that art.
"""
import sys

ROBOT = '<script type="application/json" id="robotData">'
CDN = 'three.js/r128/three.min.js"></script>\n'

def between(s, a, b):
    i = s.index(a) + len(a)
    return i, s.index(b, i)

src_path, page_path, out_path = sys.argv[1:4]
src = open(src_path, encoding='utf-8').read()
page = open(page_path, encoding='utf-8').read()

i, j = between(src, CDN, ROBOT); pack = src[i:j]            # GLTFLoader, #nemoGLB, #artPack
i, j = between(src, ROBOT, '</script>'); robot = src[i:j]
if 'id="artPack"' not in pack and not robot.strip():
    sys.exit('No art found in ' + src_path)

i, j = between(page, ROBOT, '</script>'); page = page[:i] + robot + page[j:]
i, j = between(page, CDN, ROBOT); page = page[:i] + pack + page[j:]
open(out_path, 'w', encoding='utf-8').write(page)
print(f'wrote {out_path} ({len(page)//1024} KB)')
