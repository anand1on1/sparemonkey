"""Make a private, read-only migration snapshot. Never commit a snapshot."""
from pathlib import Path
from collections import Counter, defaultdict
from hashlib import sha256
import argparse
import json
import re
import sqlite3
import os
import tempfile

SIZE = 128
BATCH = 970000
def encode(value):
    return json.dumps(value,ensure_ascii=False,separators=(',',':'),allow_nan=False)

def bucket(word):
    n=0
    for x in word.encode('utf-8'):
        n=(n*31+x)%2048
    return n

def database(path):
    if not path.is_file():
        raise ValueError('Database file missing')
    connection=sqlite3.connect(path.resolve().as_uri()+'?mode=ro',uri=True)
    connection.execute('PRAGMA query_only=ON')
    connection.execute('BEGIN')
    if connection.execute('PRAGMA quick_check').fetchall()!=[('ok',)]:
        raise ValueError('Database integrity check failed')
    return connection

def blocks(folder,mode,info):
    if mode=='live':
        db=database(folder/'store.sqlite')
        tables={r[0] for r in db.execute("SELECT name FROM sqlite_master WHERE type='table' AND name NOT LIKE 'sqlite_%'")}
        required={'config','shoppers','tickets','prices','changes','active'}
        if not required.issubset(tables) or tables-required-{'sessions','throttle'}:
            raise ValueError('Review unexpected live database schema before export')
        for table in sorted(required):
            cols='id,rev,data,indexing' if table=='config' else '*'
            cursor=db.execute('SELECT '+cols+' FROM '+table+' ORDER BY rowid')
            info['columns'][table]=[r[0] for r in cursor.description]
            if set(info['columns'][table])&{'pass','password','activation','token','session'}:
                raise ValueError('Sensitive authentication column')
            count=0
            while chunk:=cursor.fetchmany(64):
                yield table+'/'+str(count//64),chunk
                count+=len(chunk)
            info['counts'][table]=count
            if count!=db.execute('SELECT COUNT(*) FROM '+table).fetchone()[0]:
                raise ValueError('Incomplete table')
        if info['counts']['config']!=1: raise ValueError('Missing store configuration')
        return

    db=database(folder/'catalogue.sqlite')
    keys='id,b,pn,name,cat,mrp,cost,vehicle,code,extra,moq,source,other'
    if [x[1] for x in db.execute('pragma table_info(parts)')]!=keys.split(','):
        raise ValueError('Unexpected catalogue schema')
    info['columns']['parts']=keys.split(',')
    fit=dict(db.execute('SELECT id,body FROM fit'))
    info['counts']['fit']=len(fit)
    counts=Counter()
    models=Counter()
    lookups=[defaultdict(list) for i in range(2048)]
    starts=[]
    n=0
    query=db.execute('SELECT '+keys+' FROM parts ORDER BY id COLLATE BINARY')
    while batch:=query.fetchmany(SIZE):
        rows=[]
        starts.append(batch[0][0])
        for row in batch:
            ident,b,pn,name,cat,_,_,vehicle,code,extra,*_=row
            if ident!=b+'~'+pn or not ident.isascii():
                raise ValueError('Unrecognised identifier')
            counts[b]+=1
            if vehicle: models[vehicle]+=1
            rows.append([*row,fit.pop(ident,None)])
            terms={'c'+str(cat),'b'+b,'p'+code[:5]}
            if vehicle: terms.add('v'+vehicle)
            for word in re.findall(r'[A-Z0-9]{2,}',(name+' '+(extra or '')).upper()):
                if not word.isdigit(): terms.add('n'+word[:4])
            for term in sorted(terms): lookups[bucket(term)][term].append(n)
            n+=1
        yield 'parts/'+str((n-1)//SIZE),rows
    if n!=db.execute('select count(*) from parts').fetchone()[0]:
        raise ValueError('Incorrect number of parts')
    info['counts'].update(parts=n,unmatchedFit=len(fit))
    yield 'fit/unmatched',fit
    yield 'catalogue/summary',dict(starts=starts,brands=counts,vehicles=models,size=SIZE)
    for i,group in enumerate(lookups):
        if group: yield 'lookup/'+str(i),{k:[v[0]]+[b-a for a,b in zip(v,v[1:])] for k,v in group.items()}
    for name in ('review','summary'):
        value=json.loads((folder/(name+'.json')).read_text(encoding='utf-8'))
        if name=='summary' and (value['total']!=n or value['brands']!=dict(counts)):
            raise ValueError('Catalogue totals disagree')
        yield 'catalogue/'+name+'Source',value

def pack(folder,mode,out):
    info={'format':1,'kind':mode,'columns':{},'counts':{},'chunks':[]}
    with tempfile.TemporaryFile() as tmp:
        current=bytearray()
        def flush():
            if current:
                info['chunks'].append([len(current),sha256(current).hexdigest()])
                tmp.write(current)
                current.clear()
        for key,value in blocks(folder,mode,info):
            line=(encode([key,value])+'\n').encode('utf-8')
            if len(line)>BATCH: raise ValueError('Block too large. Review source before import.')
            if len(current)+len(line)>BATCH:flush()
            current.extend(line)
        flush()
        tmp.seek(0)
        with open(os.open(out, os.O_WRONLY|os.O_CREAT|os.O_EXCL,0o600),'wb') as dest:
            dest.write((encode(info)+'\n').encode())
            while block:=tmp.read(1024*1024):dest.write(block)
    print(mode,info['counts'],len(info['chunks']),'chunks')

if __name__=='__main__':
    parser=argparse.ArgumentParser()
    parser.add_argument('folder',type=Path)
    parser.add_argument('mode',choices=['base','live'])
    parser.add_argument('output',type=Path)
    args=parser.parse_args()
    pack(args.folder,args.mode,args.output)
