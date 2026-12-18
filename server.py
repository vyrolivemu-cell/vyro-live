import base64, time, threading, sqlite3, secrets, hashlib, hmac, json, os
from http.server import ThreadingHTTPServer, BaseHTTPRequestHandler
from pathlib import Path
ROOT=Path(__file__).parent
DB=Path(os.environ.get('VYRO_DB',str(ROOT/'vyro.db')))
DB.parent.mkdir(parents=True,exist_ok=True)
ACCESS=os.environ.get('VYRO_TEST_PASSWORD','')
if not ACCESS or len(ACCESS)<16: raise RuntimeError('Set VYRO_TEST_PASSWORD to a private password of at least 16 characters')
def connect():
 c=sqlite3.connect(DB); c.row_factory=sqlite3.Row; return c
with connect() as c:
 c.executescript('''CREATE TABLE IF NOT EXISTS users(id INTEGER PRIMARY KEY,email TEXT UNIQUE,password TEXT,salt TEXT); CREATE TABLE IF NOT EXISTS sessions(token TEXT PRIMARY KEY,uid INTEGER); CREATE TABLE IF NOT EXISTS products(id INTEGER PRIMARY KEY,uid INTEGER,name TEXT,price INTEGER,stock INTEGER); CREATE TABLE IF NOT EXISTS orders(id INTEGER PRIMARY KEY,buyer INTEGER,seller INTEGER,product TEXT,amount INTEGER,commission INTEGER);''')
rooms={}
lock=threading.RLock()
def live_api(path,post,d,uid):
 with lock:
  now=time.time()
  for k in list(rooms):
   if now-rooms[k]['seen']>45: del rooms[k]
  if path=='/api/live/list' and not post:
   return [{'id':k,'title':r['title'],'product':r['product']} for k,r in rooms.items()]
  if path=='/api/live/start' and post:
   title=str(d['title']).strip()[:100]; assert title,'Enter title'
   product=d['product']
   with connect() as c:
    assert c.execute('SELECT id FROM products WHERE id=? AND uid=?',(product,uid)).fetchone(),'Choose your own product ID'
   k=secrets.token_hex(8); rooms[k]={'owner':uid,'title':title,'product':product,'seen':now,'members':{},'messages':[]}; return {'id':k}
  k=d.get('room'); r=rooms.get(k); assert r,'Broadcast ended or unavailable'
  if path=='/api/live/join' and post:
   peer=secrets.token_hex(12); r['members'][peer]={'uid':uid,'seen':now,'queue':[]}; return {'peer':peer}
  if path=='/api/live/end' and post:
   assert r['owner']==uid,'Not host'; del rooms[k]; return {'ok':True}
  if path=='/api/live/poll' and post:
   if d.get('host'):
    assert r['owner']==uid,'Not host'; r['seen']=now
    for peer in list(r['members']):
     if now-r['members'][peer]['seen']>30: del r['members'][peer]
    events=r.pop('hostqueue',[]); return {'peers':list(r['members']),'events':events,'messages':r['messages'][-50:]}
   m=r['members'].get(d.get('peer')); assert m and m['uid']==uid,'Not viewer'; m['seen']=now; events=m['queue']; m['queue']=[]; return {'events':events,'messages':r['messages'][-50:]}
  if path=='/api/live/signal' and post:
   peer=d['peer']; m=r['members'].get(peer); assert m,'Viewer left'; event={'peer':peer,'signal':d['signal']}
   if d.get('host'):
    assert r['owner']==uid,'Not host'; q=m['queue']
   else:
    assert m['uid']==uid,'Not viewer'; q=r.setdefault('hostqueue',[])
   assert len(q)<100,'Queue full'; q.append(event); return {'ok':True}
  if path=='/api/live/chat' and post:
   assert r['owner']==uid or any(m['uid']==uid for m in r['members'].values()),'Join first'
   msg=str(d['text']).strip()[:300]; assert msg,'Empty comment'; r['messages'].append({'user':'Host' if r['owner']==uid else 'Viewer '+str(uid),'text':msg}); r['messages']=r['messages'][-50:]; return {'ok':True}
  raise AssertionError('Unknown live action')
def digest(p,s): return hashlib.pbkdf2_hmac('sha256',p.encode(),bytes.fromhex(s),600000).hex()
class Handler(BaseHTTPRequestHandler):
 def reply(self,data,status=200):
  b=json.dumps(data).encode(); self.send_response(status); self.send_header('Content-Type','application/json'); self.send_header('Content-Length',str(len(b))); self.end_headers(); self.wfile.write(b)
 def do_GET(self): self.handle_api(False)
 def do_POST(self): self.handle_api(True)
 def handle_api(self,post):
  try:
   expected='Basic '+base64.b64encode(('vyro:'+ACCESS).encode()).decode()
   if not hmac.compare_digest(self.headers.get('Authorization',''),expected):
    self.send_response(401); self.send_header('WWW-Authenticate','Basic realm="VYRO private preview"'); self.end_headers(); return
   if not post and self.path=='/':
    b=(ROOT/'index.html').read_bytes(); self.send_response(200); self.send_header('Content-Type','text/html; charset=utf-8'); self.end_headers(); self.wfile.write(b); return
   if not post and self.path in ['/previous-demo.html','/live.js']:
    b=(ROOT/self.path[1:]).read_bytes(); self.send_response(200); self.send_header('Content-Type','application/javascript' if self.path.endswith('.js') else 'text/html; charset=utf-8'); self.end_headers(); self.wfile.write(b); return
   d={}
   if post:
    n=int(self.headers.get('Content-Length','0')); assert 0<n<=16384,'Invalid request'; d=json.loads(self.rfile.read(n))
   with connect() as c:
    if post and self.path in ['/api/register','/api/login']:
     email=d['email'].strip().lower(); p=d['password']; assert '@' in email and len(email)<=254 and 10<=len(p)<=256,'Use a valid email and password of at least 10 characters'
     if self.path.endswith('register'):
      s=secrets.token_hex(16); c.execute('INSERT INTO users(email,password,salt) VALUES(?,?,?)',(email,digest(p,s),s))
     u=c.execute('SELECT * FROM users WHERE email=?',(email,)).fetchone(); assert u and hmac.compare_digest(u['password'],digest(p,u['salt'])),'Invalid credentials'
     t=secrets.token_urlsafe(32); c.execute('INSERT INTO sessions VALUES(?,?)',(t,u['id'])); return self.reply({'token':t})
    if not post and self.path=='/api/products': return self.reply([dict(x) for x in c.execute('SELECT id,name,price,stock FROM products')])
    u=c.execute('SELECT uid FROM sessions WHERE token=?',(self.headers.get('X-Vyro-Token',''),)).fetchone()
    if not u:return self.reply({'error':'Sign in first'},401)
    uid=u['uid']
    if self.path.startswith('/api/live/'): return self.reply(live_api(self.path,post,d,uid))
    if not post and self.path=='/api/mine': return self.reply([dict(x) for x in c.execute('SELECT id,name FROM products WHERE uid=?',(uid,))])
    if post and self.path=='/api/logout': c.execute('DELETE FROM sessions WHERE token=?',(self.headers.get('X-Vyro-Token',''),)); return self.reply({'ok':True})
    if post and self.path=='/api/products':
     name=d['name'].strip(); price=d['price']; stock=d['stock']; assert 0<len(name)<=120 and type(price)==int and 0<price<=100000000 and type(stock)==int and 0<stock<=100000,'Invalid product'; c.execute('INSERT INTO products(uid,name,price,stock) VALUES(?,?,?,?)',(uid,name,price,stock)); return self.reply({'ok':True})
    if post and self.path=='/api/buy':
     c.execute('BEGIN IMMEDIATE'); p=c.execute('SELECT * FROM products WHERE id=?',(d['id'],)).fetchone(); assert p and p['stock']>0 and p['uid']!=uid,'Unavailable or your own product'; c.execute('UPDATE products SET stock=stock-1 WHERE id=?',(p['id'],)); c.execute('INSERT INTO orders(buyer,seller,product,amount,commission) VALUES(?,?,?,?,?)',(uid,p['uid'],p['name'],p['price'],(p['price']*5+50)//100)); return self.reply({'ok':True})
    if not post and self.path=='/api/orders': return self.reply([dict(x) for x in c.execute('SELECT id,product,amount,commission,CASE WHEN seller=? THEN \'Sale\' ELSE \'Purchase\' END AS role FROM orders WHERE buyer=? OR seller=?',(uid,uid,uid))])
    return self.reply({'error':'Not found'},404)
  except (AssertionError,ValueError,KeyError,TypeError,sqlite3.IntegrityError) as e: self.reply({'error':str(e) if isinstance(e,AssertionError) else 'Invalid request or account already exists'},400)
if __name__=='__main__':
 print('VYRO LIVE local test: http://127.0.0.1:8000',flush=True); ThreadingHTTPServer(('0.0.0.0',int(os.environ.get('PORT','8000'))),Handler).serve_forever()
