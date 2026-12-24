import json,urllib.request,urllib.parse,time
UA={'User-Agent':'TheSummitMontador/0.1 (https://thesummitbrasil.com.br)'}
def get(u):
    for t in range(4):
        try: return urllib.request.urlopen(urllib.request.Request(u,headers=UA),timeout=20).read()
        except Exception as e: err=e; time.sleep(4)
    return ('ERRO %s'%err).encode()
out=[]; vis=set()
for t in ['Bomba de combustível posto','Fuel dispenser Brazil','Posto de combustível','Posto Petrobras','fuel pump nozzle','gas station Brazil']:
    r=get('https://commons.wikimedia.org/w/api.php?'+urllib.parse.urlencode(dict(action='query',format='json',generator='search',gsrsearch=t+' filetype:bitmap',gsrnamespace=6,gsrlimit=8,prop='imageinfo',iiprop='url|size|extmetadata',iiurlwidth=1280,iiextmetadatafilter='LicenseShortName|Artist')))
    try: j=json.loads(r)
    except Exception: print(t,r[:200]); continue
    if 'error' in j: print(t,j['error'].get('code'))
    for p in j.get('query',{}).get('pages',{}).values():
        i=p['imageinfo'][0]; m=i['extmetadata']
        if p['title'] in vis or i['width']<900: continue
        vis.add(p['title']); out.append(dict(f='commons',q=t,titulo=p['title'],url=i['thumburl'],lic=m.get('LicenseShortName',{}).get('value'),autor=m.get('Artist',{}).get('value')))
    time.sleep(1.5)
for t in ['posto de gasolina','bomba de gasolina','fuel pump']:
    r=get('https://api.openverse.org/v1/images/?'+urllib.parse.urlencode(dict(q=t,license='cc0,pdm,by,by-sa',page_size=8)))
    try: j=json.loads(r)
    except Exception: print('openverse',r[:200]); continue
    for p in j.get('results',[]):
        out.append(dict(f='openverse',q=t,titulo=p['title'],url=p['url'],lic=p['license']+' '+(p.get('license_version') or ''),autor=p.get('creator')))
n=0
for o in out:
    b=get(o['url'])
    if len(b)>9000: o['arq']='%02d.jpg'%n; open('teste-fotos/'+o['arq'],'wb').write(b); n+=1
json.dump(out,open('teste-fotos/lista.json','w'),ensure_ascii=False,indent=1); print(len(out),n)
