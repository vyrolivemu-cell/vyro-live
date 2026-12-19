"""VYRO LIVE 9.0 — password-protected single-instance test service."""
import base64, hashlib, hmac, json, os, secrets, sqlite3, threading, time
from contextlib import contextmanager
from pathlib import Path
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from urllib.parse import urlsplit

ROOT = Path(__file__).resolve().parent
DB = Path(os.environ.get("VYRO_DB", str(ROOT / "vyro.db")))
DB.parent.mkdir(parents=True, exist_ok=True)
ACCESS = os.environ.get("VYRO_TEST_PASSWORD", "")
if len(ACCESS) < 16:
    raise RuntimeError("Set VYRO_TEST_PASSWORD to a private password of at least 16 characters")
BASIC = "Basic " + base64.b64encode(("vyro:" + ACCESS).encode()).decode()
STUN = [x.strip() for x in os.environ.get("VYRO_STUN_URLS", "").split(",") if x.strip()]
TURN = [x.strip() for x in os.environ.get("VYRO_TURN_URLS", "").split(",") if x.strip()]
TURN_SECRET = os.environ.get("VYRO_TURN_SECRET", "")
if bool(TURN) != bool(TURN_SECRET):
    raise RuntimeError("Set both VYRO_TURN_URLS and VYRO_TURN_SECRET, or neither")

@contextmanager
def db():
    c = sqlite3.connect(DB, timeout=10)
    c.row_factory = sqlite3.Row
    c.execute("PRAGMA foreign_keys=ON")
    try:
        yield c
        c.commit()
    except BaseException:
        c.rollback()
        raise
    finally:
        c.close()

with db() as c:
    c.executescript("""
    CREATE TABLE IF NOT EXISTS users(id INTEGER PRIMARY KEY,email TEXT UNIQUE,password TEXT,salt TEXT);
    CREATE TABLE IF NOT EXISTS sessions(token TEXT PRIMARY KEY,uid INTEGER);
    CREATE TABLE IF NOT EXISTS products(id INTEGER PRIMARY KEY,uid INTEGER,name TEXT,price INTEGER,stock INTEGER);
    CREATE TABLE IF NOT EXISTS orders(id INTEGER PRIMARY KEY,buyer INTEGER,seller INTEGER,product TEXT,amount INTEGER,commission INTEGER);
    CREATE TABLE IF NOT EXISTS profiles(uid INTEGER PRIMARY KEY REFERENCES users(id),shop TEXT NOT NULL,bio TEXT NOT NULL DEFAULT '');
    CREATE TABLE IF NOT EXISTS photos(pid INTEGER PRIMARY KEY REFERENCES products(id),jpeg BLOB NOT NULL);
    CREATE TABLE IF NOT EXISTS likes(uid INTEGER REFERENCES users(id),pid INTEGER REFERENCES products(id),PRIMARY KEY(uid,pid));
    CREATE TABLE IF NOT EXISTS follows(uid INTEGER REFERENCES users(id),seller INTEGER REFERENCES users(id),PRIMARY KEY(uid,seller));
    """)
    if "expires" not in [r["name"] for r in c.execute("PRAGMA table_info(sessions)")]:
        c.execute("ALTER TABLE sessions ADD COLUMN expires INTEGER NOT NULL DEFAULT 0")
    c.execute("DELETE FROM sessions WHERE expires<=?", (int(time.time()),))

class Problem(Exception):
    def __init__(self, message, status=400):
        self.message, self.status = message, status

def require(ok, message, status=400):
    if not ok: raise Problem(message, status)

def digest(password, salt):
    return hashlib.pbkdf2_hmac("sha256", password.encode(), bytes.fromhex(salt), 600000).hex()

def clean(value, limit, minimum=1):
    require(isinstance(value,str), "Invalid text")
    value = value.strip()
    require(minimum <= len(value) <= limit, f"Text must contain {minimum}–{limit} characters")
    return value

def shop_name(c, uid):
    row=c.execute("SELECT shop FROM profiles WHERE uid=?", (uid,)).fetchone()
    return row["shop"] if row else f"Seller {uid}"

def product_list(c, uid, only=None):
    sql = """SELECT p.id,p.uid AS seller,p.name,p.price,p.stock,
             COALESCE(pr.shop,'Seller '||p.uid) AS shop,COALESCE(pr.bio,'') AS bio,
             EXISTS(SELECT 1 FROM photos WHERE pid=p.id) AS has_photo,
             (SELECT COUNT(*) FROM likes WHERE pid=p.id) AS likes,
             EXISTS(SELECT 1 FROM likes WHERE pid=p.id AND uid=?) AS liked,
             EXISTS(SELECT 1 FROM follows WHERE seller=p.uid AND uid=?) AS following
             FROM products p LEFT JOIN profiles pr ON p.uid=pr.uid"""
    params=[uid,uid]
    if only is not None: sql+=" WHERE p.uid=?"; params.append(only)
    return [dict(r) for r in c.execute(sql+" ORDER BY p.id DESC LIMIT 100",params)]

def ice_config(uid):
    servers=[]
    if STUN: servers.append({"urls":STUN})
    if TURN:
        username=f"{int(time.time())+7200}:{uid}"
        credential=base64.b64encode(hmac.new(TURN_SECRET.encode(), username.encode(), hashlib.sha1).digest()).decode()
        servers.append({"urls":TURN,"username":username,"credential":credential})
    return {"iceServers":servers,"relayConfigured":bool(TURN)}

rooms={}
lock=threading.RLock()
MAX_VIEWERS=4
def live(path, post, d, uid):
    now=time.monotonic()
    with lock:
        for k,r in list(rooms.items()):
            if now-r["seen"]>65: del rooms[k]; continue
            for pid,m in list(r["members"].items()):
                if now-m["seen"]>60: 
                    del r["members"][pid]
                    r["hostqueue"]=[x for x in r["hostqueue"] if x["peer"]!=pid]
        if path=="list" and not post:
            return [{"id":k,"title":r["title"],"product":r["product"],"shop":r["shop"],"viewers":len(r["members"])} for k,r in rooms.items()]
        if path=="start" and post:
            title=clean(d.get("title"),100); product=d.get("product")
            with db() as c:
                require(c.execute("SELECT id FROM products WHERE id=? AND uid=?",(product,uid)).fetchone(),"Choose your own product")
                shop=shop_name(c,uid)
            for k,r in list(rooms.items()):
                if r["owner"]==uid: del rooms[k]
            require(len(rooms)<20,"Preview broadcast limit reached")
            k=secrets.token_urlsafe(12)
            rooms[k]={"owner":uid,"title":title,"product":product,"shop":shop,"seen":now,"members":{},"messages":[],"hostqueue":[]}
            return {"id":k}
        require(post,"Method not allowed",405)
        k=d.get("room"); r=rooms.get(k)
        require(r,"Broadcast ended or unavailable",404)
        if path=="join":
            require(r["owner"]!=uid,"Use a different buyer account to watch")
            require(len(r["members"])<MAX_VIEWERS,"This private test broadcast is full")
            p=secrets.token_urlsafe(16)
            r["members"][p]={"uid":uid,"seen":now,"queue":[]}
            return {"peer":p}
        if path=="end":
            require(r["owner"]==uid,"Only the seller can end this broadcast",403)
            del rooms[k]; return {"ok":True}
        if path=="leave":
            member=r["members"].get(d.get("peer"))
            require(member and member["uid"]==uid,"Not connected",403)
            del r["members"][d["peer"]]
            r["hostqueue"]=[e for e in r["hostqueue"] if e["peer"]!=d["peer"]]
            return {"ok":True}
        is_host=d.get("host") is True
        if is_host:
            require(r["owner"]==uid,"Not the broadcast host",403)
            r["seen"]=now
        else:
            member=r["members"].get(d.get("peer"))
            require(member and member["uid"]==uid,"Not a connected viewer",403)
            member["seen"]=now
        if path=="poll":
            q=r["hostqueue"] if is_host else member["queue"]
            events=q[:]; q.clear()
            return {"peers":list(r["members"]) if is_host else [],"events":events,"messages":r["messages"][-50:],"viewers":len(r["members"])}
        if path=="signal":
            m=r["members"].get(d.get("peer"))
            require(m,"Viewer disconnected",404)
            s=d.get("signal")
            require(isinstance(s,dict) and s.get("type") in ("offer","answer","candidate"),"Invalid signal")
            require((is_host and s["type"]!="answer") or (not is_host and s["type"]!="offer"),"Invalid signal direction")
            require(len(json.dumps(s))<=30000,"Signal too large")
            q=m["queue"] if is_host else r["hostqueue"]
            require(len(q)<300,"Signaling queue full")
            q.append({"peer":d["peer"],"signal":s}); return {"ok":True}
        if path=="chat":
            message=clean(d.get("text"),300)
            r["messages"].append({"user":r["shop"] if is_host else f"Viewer {uid}","text":message})
            r["messages"]=r["messages"][-50:]
            return {"ok":True}
        raise Problem("Unknown live action",404)

def route(path, post, d, session):
    with db() as c:
        now=int(time.time())
        u=c.execute("SELECT uid FROM sessions WHERE token=? AND expires>?",(session,now)).fetchone()
        uid=u["uid"] if u else 0
        if path in ("/api/register","/api/login") and post:
            email=clean(d.get("email"),254).lower(); password=d.get("password")
            require("@" in email and not any(x.isspace() for x in email),"Enter a valid email address")
            require(isinstance(password,str) and 10<=len(password)<=256,"Use a password of at least 10 characters")
            if path.endswith("register"):
                require(not c.execute("SELECT id FROM users WHERE email=?",(email,)).fetchone(),"Account already exists. Sign in instead.")
                salt=secrets.token_hex(16)
                c.execute("INSERT INTO users(email,password,salt) VALUES(?,?,?)",(email,digest(password,salt),salt))
            user=c.execute("SELECT * FROM users WHERE email=?",(email,)).fetchone()
            require(user and hmac.compare_digest(user["password"],digest(password,user["salt"])),"Incorrect email or password",401)
            token=secrets.token_urlsafe(32)
            c.execute("DELETE FROM sessions WHERE expires<=?",(now,))
            c.execute("INSERT INTO sessions(token,uid,expires) VALUES(?,?,?)",(token,user["id"],now+86400))
            return {"token":token}
        if path=="/api/products" and not post: return product_list(c,uid)
        if path.startswith("/api/photo/") and not post:
            pid=path.rsplit("/",1)[1]; require(pid.isdecimal(),"Not found",404)
            img=c.execute("SELECT jpeg FROM photos WHERE pid=?",(pid,)).fetchone()
            require(img,"Image not found",404)
            return ("image/jpeg",img["jpeg"])
        require(uid,"Sign in first",401)
        if path=="/api/logout" and post:
            c.execute("DELETE FROM sessions WHERE token=?",(session,)); return {"ok":True}
        if path=="/api/me" and not post:
            user=c.execute("SELECT email FROM users WHERE id=?",(uid,)).fetchone()
            profile=c.execute("SELECT shop,bio FROM profiles WHERE uid=?",(uid,)).fetchone()
            return {"id":uid,"email":user["email"],"shop":profile["shop"] if profile else shop_name(c,uid),"bio":profile["bio"] if profile else ""}
        if path=="/api/profile" and post:
            shop=clean(d.get("shop"),60); bio=clean(d.get("bio",""),240,0)
            c.execute("INSERT INTO profiles(uid,shop,bio) VALUES(?,?,?) ON CONFLICT(uid) DO UPDATE SET shop=excluded.shop,bio=excluded.bio",(uid,shop,bio))
            return {"ok":True}
        if path=="/api/ice" and not post: return ice_config(uid)
        if path.startswith("/api/live/"): return live(path[10:],post,d,uid)
        if path=="/api/mine" and not post: return product_list(c,uid,uid)
        if path=="/api/products" and post:
            name=clean(d.get("name"),120); price=d.get("price"); stock=d.get("stock")
            require(type(price)==int and 0<price<=100000000 and type(stock)==int and 0<stock<=100000,"Enter valid price and stock")
            img=d.get("photo",""); raw=None
            if img:
                require(isinstance(img,str) and len(img)<=300000,"Photo is too large")
                try: raw=base64.b64decode(img,validate=True)
                except Exception: raise Problem("Invalid photo")
                require(len(raw)<=225000 and raw.startswith(b"\xff\xd8") and raw.endswith(b"\xff\xd9"),"Upload a JPEG product photo")
            pid=c.execute("INSERT INTO products(uid,name,price,stock) VALUES(?,?,?,?)",(uid,name,price,stock)).lastrowid
            if raw: c.execute("INSERT INTO photos(pid,jpeg) VALUES(?,?)",(pid,raw))
            return {"ok":True,"id":pid}
        if path=="/api/like" and post:
            pid=d.get("id"); require(c.execute("SELECT id FROM products WHERE id=?",(pid,)).fetchone(),"Product not found",404)
            if d.get("active") is True: c.execute("INSERT OR IGNORE INTO likes VALUES(?,?)",(uid,pid))
            else: c.execute("DELETE FROM likes WHERE uid=? AND pid=?",(uid,pid))
            return {"ok":True}
        if path=="/api/follow" and post:
            seller=d.get("seller"); require(seller!=uid and c.execute("SELECT id FROM users WHERE id=?",(seller,)).fetchone(),"Choose another seller")
            if d.get("active") is True: c.execute("INSERT OR IGNORE INTO follows VALUES(?,?)",(uid,seller))
            else: c.execute("DELETE FROM follows WHERE uid=? AND seller=?",(uid,seller))
            return {"ok":True}
        if path=="/api/buy" and post:
            c.execute("BEGIN IMMEDIATE")
            p=c.execute("SELECT * FROM products WHERE id=?",(d.get("id"),)).fetchone()
            require(p and p["stock"]>0 and p["uid"]!=uid,"Unavailable or your own product")
            c.execute("UPDATE products SET stock=stock-1 WHERE id=?",(p["id"],))
            commission=(p["price"]*5+50)//100
            order=c.execute("INSERT INTO orders(buyer,seller,product,amount,commission) VALUES(?,?,?,?,?)",(uid,p["uid"],p["name"],p["price"],commission)).lastrowid
            return {"ok":True,"order":order,"amount":p["price"],"commission":commission}
        if path=="/api/orders" and not post:
            return [dict(r) for r in c.execute("""SELECT id,product,amount,commission,CASE WHEN seller=? THEN 'Sale' ELSE 'Purchase' END AS role FROM orders WHERE buyer=? OR seller=? ORDER BY id DESC""",(uid,uid,uid))]
        raise Problem("Not found",404)

ASSETS={"/":("index.html","text/html; charset=utf-8"),"/app.js":("app.js","application/javascript; charset=utf-8"),"/live.js":("live.js","application/javascript; charset=utf-8"),"/styles.css":("styles.css","text/css; charset=utf-8"),"/previous-demo.html":("previous-demo.html","text/html; charset=utf-8")}
class Handler(BaseHTTPRequestHandler):
    def send(self, status, data, mime="application/json; charset=utf-8", challenge=False):
        if not isinstance(data,bytes): data=json.dumps(data).encode()
        self.send_response(status)
        self.send_header("Content-Type",mime); self.send_header("Content-Length",str(len(data)))
        self.send_header("Cache-Control","no-store")
        self.send_header("X-Content-Type-Options","nosniff")
        self.send_header("Referrer-Policy","no-referrer")
        if challenge: self.send_header("WWW-Authenticate",'Basic realm="VYRO private preview"')
        self.end_headers()
        try: self.wfile.write(data)
        except (BrokenPipeError,ConnectionResetError): pass
    def do_GET(self): self.handle_route(False)
    def do_POST(self): self.handle_route(True)
    def handle_route(self,post):
        try:
            if not hmac.compare_digest(self.headers.get("Authorization","").encode(),BASIC.encode()):
                return self.send(401,{"error":"Private preview access required"},challenge=True)
            path=urlsplit(self.path).path
            if not post and path in ASSETS:
                file,mime=ASSETS[path]; return self.send(200,(ROOT/file).read_bytes(),mime)
            if not post and path=="/favicon.ico": return self.send(204,b"","image/x-icon")
            d={}
            if post:
                n=int(self.headers.get("Content-Length","0"))
                require(0<n<=330000,"Invalid request size",413)
                require(self.headers.get("Content-Type","").split(";")[0]=="application/json","JSON required",415)
                d=json.loads(self.rfile.read(n)); require(isinstance(d,dict),"Invalid request")
            result=route(path,post,d,self.headers.get("X-Vyro-Token",""))
            if isinstance(result,tuple): return self.send(200,result[1],result[0])
            return self.send(200,result)
        except Problem as e: return self.send(e.status,{"error":e.message})
        except (ValueError,TypeError,KeyError,sqlite3.IntegrityError): return self.send(400,{"error":"Invalid request or account already exists"})
        except sqlite3.OperationalError: return self.send(503,{"error":"Database temporarily unavailable. Try again."})
        except Exception as e:
            self.log_error("Unexpected error: %s",type(e).__name__)
            return self.send(500,{"error":"Server error. Try again."})
if __name__=="__main__":
    port=int(os.environ.get("PORT","8000"))
    print(f"VYRO LIVE 9.0 private test listening on {port}",flush=True)
    ThreadingHTTPServer(("0.0.0.0",port),Handler).serve_forever()
