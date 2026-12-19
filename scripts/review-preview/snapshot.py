"""Extract only public, rendered menu props and brand tokens from captured HTML.
Run against an explicitly supplied local directory of public menu responses.
No API credentials, database, or network write access.
"""
import argparse, html, json, pathlib, re

def clean(value):
    if isinstance(value, dict):
        return {k: clean(v) for k,v in value.items() if v != '$undefined'}
    if isinstance(value, list): return [clean(v) for v in value]
    if value == '$undefined': return None
    return value

def snapshot(folder, public_id):
    path=folder/f'{public_id}.html'
    page=path.read_text()
    chunks=[]
    for m in re.finditer(r'self\.__next_f\.push\((\[.*?\])\)</script>',page,re.S):
        try:
            x=json.loads(m.group(1))
            if x[0]==1: chunks.append(x[1])
        except (ValueError, TypeError): continue
    data=''.join(chunks)
    pos=data.find('"restaurantInfo":')
    if pos<1: raise ValueError(f'{public_id}: rendered menu props absent')
    props,_=json.JSONDecoder().raw_decode(data[pos-1:])
    props=clean(props)
    api=json.loads((folder/f'{public_id}.json').read_text())['data']
    codes={i['item_code'] for m in api['menus'] for c in m['categories'] for i in c['items']}
    items=props['menuItems']
    assert props['publicId']==public_id and {i['id'] for i in items}==codes, f'{public_id}: API/menu mismatch'
    match=re.search(r'style="(--brand-color-primary:[^"]+)"',page)
    tokens=dict(part.split(':',1) for part in html.unescape(match.group(1)).split(';') if ':' in part and part.startswith('--'))
    props['preview']=True
    props['offersRefreshAt']=None
    props['restaurantInfo']['offersSignup']=False
    props['restaurantInfo']['delivery']={'origin':None,'zones':[]}
    props['deliveryChannels']=[]
    for branch in props.get('branches',[]): branch['directOrdering']=False
    # Do not expose any transaction path. The preview runs in isolation.
    return {'id':public_id,'props':props,'tokens':tokens,'url':api['url'],'count':len(items),'offers':len(api['offers'])}

if __name__=='__main__':
    p=argparse.ArgumentParser()
    p.add_argument('directory',type=pathlib.Path)
    p.add_argument('output',type=pathlib.Path)
    args=p.parse_args()
    records=[snapshot(args.directory,i) for i in ('DG9PP1','SBH001','CXGS1B','XAW8AW')]
    args.output.write_text(json.dumps(records,ensure_ascii=False,separators=(',',':')))
    print([(r['id'],r['count'],r['offers']) for r in records])
