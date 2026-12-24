import os,re,glob
root=os.path.expanduser('~/.nuget/packages')
skip=('microsoft.netcore.app','runtime.','microsoft.aspnetcore.app','microsoft.net.','microsoft.dotnet.')
def key(s): return [int(x) for x in re.findall(r'\d+',s)]
def rank(f):
    for n,p in ((3,r'net(\d+)\.(\d+)'),(2,r'netcoreapp(\d+)\.(\d+)'),(1,r'netstandard(\d+)\.(\d+)')):
        m=re.fullmatch(p,f)
        if m: return (n,int(m[1]),int(m[2]))
    return (0,0,0)
for p in sorted(os.listdir(root)):
    if p.startswith(skip): continue
    vs=[v for v in os.listdir(f'{root}/{p}') if os.path.isdir(f'{root}/{p}/{v}/lib')]
    if not vs: continue
    v=max(vs,key=key); fs=os.listdir(f'{root}/{p}/{v}/lib'); f=max(fs,key=rank,default=None)
    if f is None or rank(f)[0]==0: continue
    for d in sorted(glob.glob(f'{root}/{p}/{v}/lib/{f}/*.dll')): print(d)
