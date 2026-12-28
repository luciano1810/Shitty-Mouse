"""从随附的成书取回选用图版，重排为 proof/final.pdf。请先解压源码。"""
from pathlib import Path
import hashlib, sys, json, os, argparse
from collections import defaultdict

ROOT=Path(__file__).resolve().parent
def extract(pdf):
    from pypdf import PdfReader
    index=json.loads((ROOT/'data'/'图版指纹.json').read_text(encoding='utf-8'))
    pool=defaultdict(list)
    out=ROOT/'plates'
    out.mkdir(exist_ok=True)
    for name,digest in index.items():
        if Path(name).name!=name:raise ValueError('非法图版名')
        target=out/(name+'.jpg')
        if not target.is_file():pool[digest].append(target)
    if not pool:return 0
    if not pdf:raise SystemExit('首次排版请在命令后附上原图册 PDF 路径。')
    reader=PdfReader(str(pdf))
    seen=set()
    count=0
    for page in reader.pages:
        if '/XObject' not in page['/Resources']:continue
        for ref in page['/Resources']['/XObject'].get_object().values():
            if ref.idnum in seen:continue
            seen.add(ref.idnum)
            obj=ref.get_object()
            if obj.get('/Subtype')!='/Image':continue
            stream=obj._data
            targets=pool.pop(hashlib.sha256(stream).hexdigest(),())
            if not targets:continue
            if not stream.startswith(b'\xff\xd8\xff'):raise ValueError('图版格式异常')
            for target in targets:
                target.write_bytes(stream)
                count+=1
    if pool:raise RuntimeError('请使用配套原版 PDF，未配对的图版有 '+str([x.name for group in pool.values() for x in group]))
    return count

def main():
    parser=argparse.ArgumentParser(description=__doc__)
    parser.add_argument('pdf',nargs='?',type=Path,help='首次还原图版时所用的同版原 PDF')
    parser.add_argument('--plates-only',action='store_true',help='仅取回图版')
    args=parser.parse_args()
    pdf=args.pdf.resolve() if args.pdf else None
    os.chdir(ROOT)
    print('提取图版',extract(pdf))
    if args.plates_only:return
    (ROOT/'proof').mkdir(exist_ok=True)
    if pdf and pdf==(ROOT/'proof/final.pdf').resolve():raise ValueError('请把原 PDF 移到 proof 以外的文件夹。')
    from book import edition
    edition()
    print('新版图册',ROOT/'proof/final.pdf')
if __name__=='__main__':main()
