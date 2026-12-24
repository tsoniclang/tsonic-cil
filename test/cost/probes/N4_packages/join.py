# N8. Steps, in one folder; the result depends on the packages of the computer:
#   python3 list.py > list.txt;  scan <reference folder> list.txt > scan.txt;  grep '^#' scan.txt > deps.txt
#   il list.txt > il.txt;  bash verify.sh > verify.txt;  python3 join.py
import re,collections
cur=None; errs=collections.defaultdict(list)
for l in open('verify.txt'):
    if l.startswith('== '): cur=l[3:].strip(); errs[cur]; continue
    m=re.search(r'\[(IL|MD)\]: Error \[(\w*)\]',l)
    if m: errs[cur].append(m[2])
    elif 'Error(s)' not in l and 'Verified' not in l and l.strip(): errs[cur].append('?'+l.strip()[:60])
il={l.split('\t')[0]:l.rstrip('\n').split('\t')[2] for l in open('il.txt')}
bad=('calli','cpblk','initblk','jmp','arglist','mkref','refany','unaligned','cpobj','no.','ldftn','localloc other','locals not','pointer','pinned','no IL')
rows=[]
for l in open('deps.txt'):
    f,a,b,d=l[1:].rstrip('\n').split('|'); rows.append((f,a=='1',b=='1',[x for x in d.split(',') if x]))
name=lambda f:f.split('/')[-1][:-4]
def closed(ok):
    ok=set(ok); known=collections.defaultdict(list)
    for f,*_ in rows: known[name(f)].append(f)
    deps={f:d for f,_,_,d in rows}
    while True:
        out={f for f in ok if any(not any(g in ok for g in known[d]) for d in deps[f])}
        if not out: return ok
        ok-=out
S=[f for f,a,b,d in rows if a]; S2=[f for f,a,b,d in rows if b]
print('metadata conditions',len(S),'with span form',len(S2),'closed',len(closed(S)))
I=[f for f in S2 if not any(x in il[f] for x in bad)]; print('and single instructions',len(I),'closed',len(closed(I)))
V=[f for f in I if not errs[f]]; print('and verified',len(V)); c=closed(V); print('closed',len(c),[name(f) for f in c])
print('verified all',sum(not e for e in errs.values()),'odd',[ (name(f),e[0]) for f,e in errs.items() if e and e[0].startswith('?')][:9])
for f,a,b,d in rows:
    if b: print(name(f),d)
