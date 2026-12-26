"""Index the shipping asset libraries and attach previously captured runtime counts."""
from collections import defaultdict
from hashlib import sha256
import json
from pathlib import Path
import re

ROOT = Path(__file__).resolve().parents[2]
DOCS = ROOT / 'docs'


def call_sites(scripts, consumer, part):
    # Restrict string matching to consumers and the adapters that feed their IDs.
    literal = re.compile(r'[\x27\x22\x60]' + re.escape(part) + r'[\x27\x22\x60]')
    suffix = re.sub(r'\d+$', '', part)
    matches = []
    for file, code in scripts.items():
        direct = consumer + '.' in code
        adapter = ((consumer == 'MarketModels' and '.fitting(' in code) or
                   (consumer == 'UniformModels' and 'wearPart(' in code))
        if not (direct or adapter):
            continue
        if literal.search(code) or (suffix != part and f"'{suffix}'+" in code):
            matches.append((not direct, file))
    return [file for _, file in sorted(matches)]


def inventory():
    scripts = {p.relative_to(ROOT): p.read_text() for p in sorted((ROOT / 'src').rglob('*.js'))
               if p.parent != ROOT / 'src/render/data'}
    samples = json.loads((DOCS / 'art-review/library.json').read_text())
    runs = samples['captures']
    levels = defaultdict(list)
    lines = ['# 共享模型引用清单', '',
             '由 `python3 tools/assets/inventory.py` 汇总烘焙结果、脚本引用和[原生游戏中的资源记录](art-review/library.json)。'
             '图集尺寸针对每张底色图和表面图。实际通道、明暗及尺度见[材质表](ART_MATERIALS.md)。', '',
             '|库|部件|精度档|材质槽|每张图集|访问入口文件|',
             '|---|---:|---:|---:|---|---:|']
    rows = []
    total_slots = calls = observed = accessed = 0
    for src in sorted((ROOT / 'assets/source').glob('*.glb')):
        name = src.stem
        consumer = name[0].upper() + name[1:] + 'Models'
        path = Path('src/render/data') / (name + '.js')
        data = json.loads((ROOT / path).read_text().split('=', 1)[1].strip().removesuffix(';'))
        models = data['models']
        count = sum(len(m['levels']) for m in models.values())
        refs = sum(consumer + '.' in code for code in scripts.values())
        lines.append(f'|[{name}](../{path})|{len(models)}|{count}|{len(data["slots"])}|{data["width"]} × {data["height"]}|{refs}|')
        total_slots += len(data['slots'])
        for part, mesh in models.items():
            key = name + 'Library/' + part
            sites = call_sites(scripts, consumer, part)
            ref = '、'.join(f'[{file.name}](../{file})' for file in sites[:3]) or '经动态选型传入'
            triangles, seen = [], []
            for i, lod in enumerate(mesh['levels']):
                levels[sha256(lod['data'].encode()).digest()].append(f'{name}/{part} L{i}')
                triangles.append(str(sum(g[2] for g in lod['groups']) // 3))
                if any(f'{key}/{i}' in run['decodes'] for run in runs):
                    seen.append(str(i))
            hits = sum(run['parts'].get(key, 0) for run in runs)
            observed += len(seen)
            accessed += int(hits > 0)
            calls += hits
            rows.append(f'|{name} / {part}|{" → ".join(triangles)}|{hits}|{"、".join(seen) or "—"}|{ref}|')
    reuse = ['、'.join(group) for group in levels.values() if len(group) > 1]
    total = sum(map(len, levels.values()))
    lines += ['', f'当前共 {len(rows)} 件、{total} 档、{total_slots} 个有效材质槽。'
              f'按量化顶点和索引比对，二进制完全相同的有 {len(reuse)} 组。'
              '没有合并旋转后形似、拓扑不同或破坏归属不同的零件。', '']
    lines += ['- ' + group for group in reuse]
    lines += ['## 两次运行期间的复用', '',
              f'跨房、跨区、街区倒塌和全城事件合计查询 {calls:,} 次，访问 {accessed}/{len(rows)} 件，'
              f'解码过 {observed}/{total} 档。未用的 {total-observed} 档继续按首次投影需求加载。'
              '查询包含预热、接触和碎片取样，不能当作出现在屏幕上的次数。', '',
              '|连续运行，重启后另计|访问件数|解码档数|解码数组字节|图集页数|重复解码的档|重复上传的页|',
              '|---|---:|---:|---:|---:|---:|---:|']
    for name, run in zip(samples['runs'], runs):
        repeat = sum(v > 1 for v in run['decodes'].values())
        uploads = sum(p['uploads'] > 1 for p in run['pages'].values())
        lines.append(f'|{name}|{len(run["parts"])}|{len(run["decodes"])}|{run["decodedBytes"]:,}|'
                     f'{len(run["pages"])}|{repeat}|{uploads}|')
    lines += ['', '字节数只含解码后的顶点属性和索引，不含 JS 对象、材质和显存。相同模型可能需要多个实例池或拥有不同的衣色。'
              '两次记录取得时尚未移除空材质槽。已引用模型和精度档未因此改变。', '',
              '## 配方与三角面数', '',
              '入口按库调用点、装配器、带数字后缀的模型名匹配。名称只用于定位代码。动态选型以游戏的资源记录为准。', '',
              '|模型|从近到远|查询次数|已用档|入口，最多三处|', '|---|---:|---:|---:|---|'] + rows
    lines += ['', '## 旧实现', '',
              '历史鼠形只在[离线对照工具](../tools/assets/inspect.js)的 `archivedRat` 与 `studyRig` 中构造。'
              '碰撞模板、远景替身和原有损毁区间仍各有用途。']
    legacy = [path for path, code in scripts.items() if 'classicModels' in code]
    if not legacy:
        lines.append('生产脚本中已移除 `classicModels` 开关。')
    for path in legacy:
        lines.append(f'- 仍有旧开关引用 [{path}](../{path})')
    (DOCS / 'ART_INVENTORY.md').write_text('\n'.join(lines)+'\n')


if __name__ == '__main__':
    inventory()
