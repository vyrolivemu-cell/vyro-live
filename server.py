"""VYRO LIVE 31.0 — password-protected single-instance test service."""
import csv, io, base64, hashlib, hmac, json, os, secrets, sqlite3, threading, time
from contextlib import contextmanager
from pathlib import Path
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from urllib.parse import urlsplit
from urllib.request import Request, build_opener, HTTPRedirectHandler
from urllib.error import HTTPError, URLError
import re, socket, ssl
from datetime import datetime, timezone, timedelta

ROOT = Path(__file__).resolve().parent
DB = Path(os.environ.get("VYRO_DB", str(ROOT / "vyro.db")))
DB.parent.mkdir(parents=True, exist_ok=True)
ACCESS = os.environ.get("VYRO_TEST_PASSWORD", "")
if len(ACCESS) < 16:
    raise RuntimeError("Set VYRO_TEST_PASSWORD to a private password of at least 16 characters")
BASIC = "Basic " + base64.b64encode(("vyro:" + ACCESS).encode()).decode()
OWNER_SECRET = os.environ.get("VYRO_OWNER_PASSWORD", "")
OWNER_ENABLED = 16 <= len(OWNER_SECRET) <= 256 and OWNER_SECRET != ACCESS
STUN = [x.strip() for x in os.environ.get("VYRO_STUN_URLS", "").split(",") if x.strip()]
TURN = [x.strip() for x in os.environ.get("VYRO_TURN_URLS", "").split(",") if x.strip()]
TURN_SECRET = os.environ.get("VYRO_TURN_SECRET", "")
CF_KEY_ID = os.environ.get("VYRO_CF_TURN_KEY_ID", "").strip()
CF_SECRET = os.environ.get("VYRO_CF_TURN_SECRET", "").strip()
CF_REQUESTED = bool(CF_KEY_ID or CF_SECRET)
CF_READY = bool(re.fullmatch(r"[0-9a-fA-F]{32}", CF_KEY_ID) and CF_SECRET and not (TURN or TURN_SECRET))
if bool(TURN) != bool(TURN_SECRET) and not CF_REQUESTED:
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

def session_digest(token):
    return "s1:" + hashlib.sha256(token.encode()).hexdigest() if token else ""

def browser_label(ua):
    # Broad hints only; never store full user agents, addresses or fingerprints.
    if "Android" in ua: platform="Android"
    elif "iPhone" in ua or "iPad" in ua: platform="iOS"
    elif "Windows" in ua: platform="Windows"
    elif "Macintosh" in ua: platform="macOS"
    elif "Linux" in ua: platform="Linux"
    else: platform="Browser"
    return platform

def account_update(c, uid, kind, message, now):
    c.execute("INSERT INTO account_updates(uid,kind,message,created_at) VALUES(?,?,?,?)",
              (uid,kind,message,now))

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
    for table,column,definition in (
        ("users","suspended","INTEGER NOT NULL DEFAULT 0"),
        ("users","moderation_state","TEXT NOT NULL DEFAULT 'active'"),
        ("users","island","TEXT NOT NULL DEFAULT 'Mauritius'"),
        ("products","hidden","INTEGER NOT NULL DEFAULT 0"),
        ("orders","created_at","INTEGER"),
        ("orders","delivery_status","TEXT NOT NULL DEFAULT 'placed'"),
        ("orders","updated_at","INTEGER"),
        ("products","paused","INTEGER NOT NULL DEFAULT 0"),
        ("products","revision","INTEGER NOT NULL DEFAULT 0"),
        ("profiles","display_name","TEXT NOT NULL DEFAULT ''"),
        ("products","category","TEXT NOT NULL DEFAULT 'Other'"),
        ("products","description","TEXT NOT NULL DEFAULT ''"),
        ("orders","quantity","INTEGER NOT NULL DEFAULT 1"),
        ("orders","unit_price","INTEGER"),
        ("orders","checkout_id","TEXT"),
        ("orders","demo_recipient","TEXT"),
        ("orders","demo_address","TEXT"),
        ("orders","demo_area","TEXT"),
        ("orders","promo_code","TEXT"),
        ("orders","delivery_method","TEXT NOT NULL DEFAULT 'legacy'"),
        ("orders","delivery_region","TEXT"),
        ("orders","delivery_origin","TEXT"),
        ("orders","delivery_fee","INTEGER NOT NULL DEFAULT 0"),
        ("orders","original_unit_price","INTEGER"),
        ("users","featured","INTEGER NOT NULL DEFAULT 0"),
        ("products","featured","INTEGER NOT NULL DEFAULT 0"),
    ):
        if column not in [r["name"] for r in c.execute(f"PRAGMA table_info({table})")]:
            c.execute(f"ALTER TABLE {table} ADD COLUMN {column} {definition}")
    c.execute("""CREATE TABLE IF NOT EXISTS owner_audit(
        id INTEGER PRIMARY KEY, action TEXT NOT NULL, target TEXT NOT NULL,
        created_at INTEGER NOT NULL)""")
    c.execute("CREATE TABLE IF NOT EXISTS storage_meta(id INTEGER PRIMARY KEY CHECK(id=1), identifier TEXT NOT NULL, created_at INTEGER NOT NULL)")
    c.execute("INSERT OR IGNORE INTO storage_meta VALUES(1,?,?)",(secrets.token_hex(8),int(time.time())))
    c.execute("""CREATE TABLE IF NOT EXISTS order_events(
        id INTEGER PRIMARY KEY, order_id INTEGER NOT NULL REFERENCES orders(id),
        status TEXT NOT NULL, created_at INTEGER)""")
    c.execute("""INSERT INTO order_events(order_id,status,created_at)
        SELECT id,delivery_status,created_at FROM orders o
        WHERE NOT EXISTS(SELECT 1 FROM order_events WHERE order_id=o.id)""")
    c.execute("UPDATE orders SET unit_price=amount WHERE unit_price IS NULL")
    c.execute("""CREATE TABLE IF NOT EXISTS checkouts(
        uid INTEGER NOT NULL, request_key TEXT NOT NULL,
        fingerprint TEXT NOT NULL, receipt TEXT NOT NULL,
        PRIMARY KEY(uid,request_key))""")
    c.execute("""CREATE TABLE IF NOT EXISTS notifications(
        id INTEGER PRIMARY KEY, uid INTEGER NOT NULL REFERENCES users(id),
        order_id INTEGER NOT NULL REFERENCES orders(id), event TEXT NOT NULL,
        created_at INTEGER NOT NULL, read_at INTEGER,
        UNIQUE(uid,order_id,event))""")
    c.execute("CREATE INDEX IF NOT EXISTS notifications_user ON notifications(uid,id)")
    c.execute("""CREATE TABLE IF NOT EXISTS reviews(
        order_id INTEGER PRIMARY KEY REFERENCES orders(id), seller INTEGER NOT NULL REFERENCES users(id),
        rating INTEGER NOT NULL CHECK(rating BETWEEN 1 AND 5), comment TEXT NOT NULL,
        created_at INTEGER NOT NULL, updated_at INTEGER NOT NULL, hidden INTEGER NOT NULL DEFAULT 0)""")
    c.execute("CREATE INDEX IF NOT EXISTS reviews_seller ON reviews(seller,hidden)")
    # Backfill pending sales once, without re-marking read notifications on restart.
    c.execute("""INSERT OR IGNORE INTO notifications(uid,order_id,event,created_at)
        SELECT seller,id,'new_sale',COALESCE(created_at,?) FROM orders WHERE delivery_status='placed'""",(int(time.time()),))
    # Additive, one-time migration: preserve existing sellers, not ordinary buyers.
    if "seller_status" not in [r["name"] for r in c.execute("PRAGMA table_info(users)")]:
        c.execute("ALTER TABLE users ADD COLUMN seller_status TEXT NOT NULL DEFAULT 'none'")
        c.execute("""UPDATE users SET seller_status='approved' WHERE
            EXISTS(SELECT 1 FROM products WHERE uid=users.id) OR
            EXISTS(SELECT 1 FROM orders WHERE seller=users.id)""")
    for column,definition in (
        ("seller_reviewed","INTEGER NOT NULL DEFAULT 0"),
        ("seller_requested_at","INTEGER"),
        ("seller_decided_at","INTEGER"),
        ("recovery_hash","TEXT"),
    ):
        if column not in [r["name"] for r in c.execute("PRAGMA table_info(users)")]:
            c.execute(f"ALTER TABLE users ADD COLUMN {column} {definition}")
    # Demo-only monetary records. No external provider, card data or bank information.
    if "demo_payment_ref" not in [r["name"] for r in c.execute("PRAGMA table_info(orders)")]:
        c.execute("ALTER TABLE orders ADD COLUMN demo_payment_ref TEXT")
    c.execute("""CREATE TABLE IF NOT EXISTS demo_payments(
        ref TEXT PRIMARY KEY, buyer INTEGER NOT NULL REFERENCES users(id),
        request_key TEXT, checkout_id TEXT, amount INTEGER NOT NULL CHECK(amount>=0),
        commission INTEGER NOT NULL CHECK(commission>=0 AND commission<=amount),
        status TEXT NOT NULL CHECK(status IN ('simulated_success','simulated_declined','simulated_cancelled')),
        origin TEXT NOT NULL CHECK(origin IN ('historical_demo','checkout_demo','legacy_api_demo')),
        created_at INTEGER, UNIQUE(buyer,request_key))""")
    c.execute("CREATE INDEX IF NOT EXISTS demo_payment_buyer ON demo_payments(buyer,created_at)")
    c.execute("CREATE INDEX IF NOT EXISTS order_payment_ref ON orders(demo_payment_ref)")
    c.execute("""CREATE TABLE IF NOT EXISTS demo_payouts(
        ref TEXT PRIMARY KEY, seller INTEGER NOT NULL REFERENCES users(id),
        request_key TEXT NOT NULL, amount INTEGER NOT NULL CHECK(amount>0),
        status TEXT NOT NULL CHECK(status IN ('requested','simulated_completed','rejected')),
        created_at INTEGER NOT NULL, decided_at INTEGER, UNIQUE(seller,request_key))""")
    c.execute("CREATE UNIQUE INDEX IF NOT EXISTS demo_payout_one_pending ON demo_payouts(seller) WHERE status='requested'")
    # Backfill historic orders by buyer/checkout, without altering amounts or order statuses.
    # This records simulated order history, NOT evidence that real funds were ever captured.
    for row in c.execute("""SELECT buyer,checkout_id,MIN(id) AS first_id,MIN(created_at) AS date,
         SUM(amount) AS amount,SUM(commission) AS commission
         FROM orders WHERE demo_payment_ref IS NULL GROUP BY buyer,
         CASE WHEN checkout_id IS NULL OR checkout_id='' THEN 'order:'||id ELSE 'checkout:'||checkout_id END""").fetchall():
        ref="D-H-"+str(row["first_id"])
        c.execute("INSERT INTO demo_payments(ref,buyer,checkout_id,amount,commission,status,origin,created_at) VALUES(?,?,?,?,?,'simulated_success','historical_demo',?)",
                  (ref,row["buyer"],row["checkout_id"],row["amount"],row["commission"],row["date"]))
        if row["checkout_id"]:
            c.execute("UPDATE orders SET demo_payment_ref=? WHERE buyer=? AND checkout_id=? AND demo_payment_ref IS NULL",(ref,row["buyer"],row["checkout_id"]))
        else: c.execute("UPDATE orders SET demo_payment_ref=? WHERE id=?",(ref,row["first_id"]))
    # Phase 19: additive migration, never infer historical tracking information.
    if "demo_tracking" not in [r["name"] for r in c.execute("PRAGMA table_info(orders)")]:
        c.execute("ALTER TABLE orders ADD COLUMN demo_tracking TEXT")
    c.execute("""CREATE TABLE IF NOT EXISTS order_cases(
        order_id INTEGER PRIMARY KEY REFERENCES orders(id),
        kind TEXT NOT NULL CHECK(kind IN ('cancellation','return','dispute')),
        reason TEXT NOT NULL, note TEXT NOT NULL,
        original_status TEXT NOT NULL,
        state TEXT NOT NULL CHECK(state IN ('open','refunded','rejected')),
        seller_response TEXT CHECK(seller_response IN ('accept','disagree')),
        seller_note TEXT, responded_at INTEGER,
        created_at INTEGER NOT NULL, decided_at INTEGER, decision_note TEXT)""")
    c.execute("""CREATE TABLE IF NOT EXISTS demo_refunds(
        order_id INTEGER PRIMARY KEY REFERENCES orders(id),
        ref TEXT NOT NULL UNIQUE, payment_ref TEXT NOT NULL REFERENCES demo_payments(ref),
        amount INTEGER NOT NULL CHECK(amount>0),
        commission INTEGER NOT NULL CHECK(commission>=0 AND commission<=amount),
        created_at INTEGER NOT NULL)""")
    c.execute("CREATE INDEX IF NOT EXISTS refund_payment ON demo_refunds(payment_ref)")
    c.execute("CREATE INDEX IF NOT EXISTS case_state ON order_cases(state)")
    c.execute("DELETE FROM sessions WHERE expires<=?", (int(time.time()),))
    # V21 migration: hash legacy high-entropy bearer tokens, retaining existing sessions.
    # Legacy browsers continue using their original raw token, never its stored digest.
    for column,definition in (("created_at","INTEGER"),("device","TEXT NOT NULL DEFAULT 'Existing browser'")):
        if column not in [r["name"] for r in c.execute("PRAGMA table_info(sessions)")]:
            c.execute(f"ALTER TABLE sessions ADD COLUMN {column} {definition}")
    for r in c.execute("SELECT token FROM sessions").fetchall():
        if not re.fullmatch(r"s1:[0-9a-f]{64}",r["token"]):
            c.execute("UPDATE sessions SET token=? WHERE token=?",(session_digest(r["token"]),r["token"]))
    c.execute("CREATE INDEX IF NOT EXISTS session_user ON sessions(uid,expires)")
    c.execute("""CREATE TABLE IF NOT EXISTS account_updates(
        id INTEGER PRIMARY KEY,uid INTEGER NOT NULL REFERENCES users(id),
        kind TEXT NOT NULL,message TEXT NOT NULL,created_at INTEGER NOT NULL,read_at INTEGER)""")
    c.execute("CREATE INDEX IF NOT EXISTS account_updates_user ON account_updates(uid,id)")
    # V22: separate rehearsal tables; no changes to payments, orders, sessions or approvals.
    c.execute("""CREATE TABLE IF NOT EXISTS launch_checks(
        key TEXT PRIMARY KEY,status TEXT NOT NULL CHECK(status IN ('not_started','in_progress','reviewed')),
        note TEXT NOT NULL DEFAULT '',updated_at INTEGER NOT NULL)""")
    c.execute("""CREATE TABLE IF NOT EXISTS seller_rehearsals(
        uid INTEGER PRIMARY KEY REFERENCES users(id),merchant_type TEXT NOT NULL CHECK(merchant_type IN ('individual','business')),
        status TEXT NOT NULL CHECK(status IN ('submitted','reviewed','changes_requested')),
        submitted_at INTEGER NOT NULL,decided_at INTEGER,note TEXT NOT NULL DEFAULT '')""")
    c.execute("""CREATE TABLE IF NOT EXISTS support_tickets(
        id INTEGER PRIMARY KEY,uid INTEGER NOT NULL REFERENCES users(id),category TEXT NOT NULL,
        subject TEXT NOT NULL,status TEXT NOT NULL CHECK(status IN ('open','answered','closed')),
        created_at INTEGER NOT NULL,updated_at INTEGER NOT NULL)""")
    c.execute("""CREATE TABLE IF NOT EXISTS support_messages(
        id INTEGER PRIMARY KEY,ticket_id INTEGER NOT NULL REFERENCES support_tickets(id),
        author TEXT NOT NULL CHECK(author IN ('customer','owner')),message TEXT NOT NULL,created_at INTEGER NOT NULL)""")
    c.execute("CREATE INDEX IF NOT EXISTS support_user ON support_tickets(uid,id)")
    c.execute("CREATE INDEX IF NOT EXISTS support_thread ON support_messages(ticket_id,id)")

    # V23: fictional transfer requests and synthetic statement credits; never bank credentials.
    c.execute("""CREATE TABLE IF NOT EXISTS demo_transfers(
        ref TEXT PRIMARY KEY,buyer INTEGER NOT NULL REFERENCES users(id),
        request_key TEXT NOT NULL,amount INTEGER NOT NULL CHECK(amount>0),
        lines TEXT NOT NULL,recipient TEXT NOT NULL,address TEXT NOT NULL,area TEXT NOT NULL,
        status TEXT NOT NULL CHECK(status IN ('pending','matched','cancelled','expired','exception')),
        created_at INTEGER NOT NULL,expires_at INTEGER NOT NULL,decided_at INTEGER,
        payment_ref TEXT UNIQUE REFERENCES demo_payments(ref),
        UNIQUE(buyer,request_key))""")
    c.execute("""CREATE TABLE IF NOT EXISTS demo_statement_credits(
        transaction_id TEXT PRIMARY KEY,reference TEXT NOT NULL,amount INTEGER NOT NULL CHECK(amount>0),
        outcome TEXT NOT NULL CHECK(outcome IN ('matched','unknown_reference','amount_mismatch','not_pending','expired','listing_changed','buyer_unavailable')),
        imported_at INTEGER NOT NULL,matched_ref TEXT UNIQUE REFERENCES demo_transfers(ref))""")
    c.execute("CREATE INDEX IF NOT EXISTS demo_transfer_buyer ON demo_transfers(buyer,created_at)")
    c.execute("CREATE INDEX IF NOT EXISTS demo_credit_time ON demo_statement_credits(imported_at)")

    # V25: additive marketplace growth tables; existing orders and balances are unchanged.
    c.executescript("""
    CREATE TABLE IF NOT EXISTS scheduled_events(
      id INTEGER PRIMARY KEY, seller INTEGER NOT NULL REFERENCES users(id),
      title TEXT NOT NULL, start_at INTEGER NOT NULL, product INTEGER REFERENCES products(id),
      created_at INTEGER NOT NULL, cancelled INTEGER NOT NULL DEFAULT 0);
    CREATE INDEX IF NOT EXISTS schedule_start ON scheduled_events(start_at,cancelled);
    CREATE TABLE IF NOT EXISTS demo_promos(
      code TEXT PRIMARY KEY, seller INTEGER NOT NULL REFERENCES users(id),
      percent INTEGER NOT NULL CHECK(percent BETWEEN 1 AND 50),
      expires_at INTEGER NOT NULL, created_at INTEGER NOT NULL, active INTEGER NOT NULL DEFAULT 1);
    CREATE INDEX IF NOT EXISTS promo_seller ON demo_promos(seller);
    CREATE INDEX IF NOT EXISTS follows_seller ON follows(seller);
    CREATE INDEX IF NOT EXISTS likes_product ON likes(pid);
    """)

    # V26: illustrative owner-editable delivery rates; never actual carrier rates.
    c.execute("""CREATE TABLE IF NOT EXISTS demo_delivery_rates(
      region TEXT PRIMARY KEY, fee INTEGER NOT NULL CHECK(fee>=0 AND fee<=100000),
      revision INTEGER NOT NULL DEFAULT 0)""")
    c.executemany("INSERT OR IGNORE INTO demo_delivery_rates(region,fee) VALUES(?,?)",[
      ("Port Louis",10000),("Pamplemousses",12500),("Rivière du Rempart",15000),
      ("Flacq",15000),("Grand Port",17500),("Savanne",17500),
      ("Black River",15000),("Plaines Wilhems",10000),("Moka",12500),
      ("Rodrigues",10000),("Inter-island surcharge",25000)])

    # V29: independent moderation ledger and appeals, never destructive deletion.
    c.executescript("""
    CREATE TABLE IF NOT EXISTS moderation_actions(
        id INTEGER PRIMARY KEY, uid INTEGER NOT NULL REFERENCES users(id),
        action TEXT NOT NULL CHECK(action IN ('warning','strike','suspend','ban','restore')),
        reason TEXT NOT NULL, created_at INTEGER NOT NULL);
    CREATE INDEX IF NOT EXISTS moderation_uid ON moderation_actions(uid,id);
    CREATE TABLE IF NOT EXISTS moderation_appeals(
        id INTEGER PRIMARY KEY, action_id INTEGER NOT NULL UNIQUE REFERENCES moderation_actions(id),
        message TEXT NOT NULL, status TEXT NOT NULL DEFAULT 'pending' CHECK(status IN ('pending','accepted','upheld')),
        created_at INTEGER NOT NULL, decided_at INTEGER, decision_note TEXT NOT NULL DEFAULT '');
    CREATE TABLE IF NOT EXISTS seller_reports(
        id INTEGER PRIMARY KEY, reporter INTEGER NOT NULL REFERENCES users(id),
        target INTEGER NOT NULL REFERENCES users(id), category TEXT NOT NULL, note TEXT NOT NULL,
        status TEXT NOT NULL DEFAULT 'pending' CHECK(status IN ('pending','reviewed','dismissed')),
        created_at INTEGER NOT NULL, decided_at INTEGER, decision_note TEXT NOT NULL DEFAULT '');
    CREATE INDEX IF NOT EXISTS seller_reports_reporter ON seller_reports(reporter,created_at);
    CREATE INDEX IF NOT EXISTS seller_reports_status ON seller_reports(status,id);
    """)
    # V30: private commercial-readiness records. No production identities or bank data.
    c.executescript("""
    CREATE TABLE IF NOT EXISTS verification_requests(
        id INTEGER PRIMARY KEY, uid INTEGER NOT NULL REFERENCES users(id),
        merchant_type TEXT NOT NULL CHECK(merchant_type IN ('individual','business')),
        shop TEXT NOT NULL, island TEXT NOT NULL, profile_signature TEXT NOT NULL,
        status TEXT NOT NULL CHECK(status IN ('submitted','reviewed','changes_requested')),
        submitted_at INTEGER NOT NULL, decided_at INTEGER, note TEXT NOT NULL DEFAULT '');
    CREATE INDEX IF NOT EXISTS verify_user ON verification_requests(uid,id);
    CREATE INDEX IF NOT EXISTS verify_status ON verification_requests(status,id);
    CREATE TABLE IF NOT EXISTS checkout_bursts(uid INTEGER NOT NULL REFERENCES users(id), created_at INTEGER NOT NULL);
    CREATE INDEX IF NOT EXISTS checkout_bursts_time ON checkout_bursts(created_at);
    CREATE INDEX IF NOT EXISTS checkout_bursts_user ON checkout_bursts(uid,created_at);
    CREATE TABLE IF NOT EXISTS risk_reviews(
        uid INTEGER NOT NULL REFERENCES users(id), signal TEXT NOT NULL, fingerprint TEXT NOT NULL,
        status TEXT NOT NULL CHECK(status IN ('reviewed','follow_up')),
        note TEXT NOT NULL, updated_at INTEGER NOT NULL,
        PRIMARY KEY(uid,signal,fingerprint));
    """)
    # V31: opt-in invite requirement; existing accounts and orders are untouched.
    c.executescript("""
    CREATE TABLE IF NOT EXISTS beta_settings(
        id INTEGER PRIMARY KEY CHECK(id=1), invite_required INTEGER NOT NULL DEFAULT 0 CHECK(invite_required IN (0,1)));
    INSERT OR IGNORE INTO beta_settings(id,invite_required) VALUES(1,0);
    CREATE TABLE IF NOT EXISTS beta_invites(
        id INTEGER PRIMARY KEY, code_hash TEXT NOT NULL UNIQUE,
        label TEXT NOT NULL, intended_role TEXT NOT NULL CHECK(intended_role IN ('seller','buyer')),
        created_at INTEGER NOT NULL, expires_at INTEGER NOT NULL,
        used_by INTEGER UNIQUE REFERENCES users(id), used_at INTEGER, revoked_at INTEGER);
    CREATE TABLE IF NOT EXISTS beta_feedback(
        id INTEGER PRIMARY KEY, uid INTEGER NOT NULL REFERENCES users(id),
        device TEXT NOT NULL, app_mode TEXT NOT NULL, feature TEXT NOT NULL,
        outcome TEXT NOT NULL, note TEXT NOT NULL, created_at INTEGER NOT NULL, reviewed_at INTEGER);
    CREATE INDEX IF NOT EXISTS beta_feedback_user ON beta_feedback(uid,created_at);
    CREATE INDEX IF NOT EXISTS beta_feedback_queue ON beta_feedback(reviewed_at,id);
    """)
    # Migration only: older suspensions keep their restriction and may be appealed.
    c.execute("""INSERT INTO moderation_actions(uid,action,reason,created_at)
        SELECT id,'suspend','Restriction from an earlier version. Contact the owner for review.',?
        FROM users WHERE suspended=1 AND moderation_state='active'
        AND NOT EXISTS(SELECT 1 FROM moderation_actions WHERE uid=users.id)""",(int(time.time()),))
    c.execute("UPDATE users SET moderation_state='suspended' WHERE suspended=1 AND moderation_state='active'")

    # V27: additive photos and variation stock. Existing products stay simple.
    c.executescript("""
    CREATE TABLE IF NOT EXISTS product_variants(
      id INTEGER PRIMARY KEY AUTOINCREMENT,pid INTEGER NOT NULL REFERENCES products(id),
      size TEXT NOT NULL,colour TEXT NOT NULL,stock INTEGER NOT NULL CHECK(stock BETWEEN 0 AND 100000),
      UNIQUE(pid,size,colour));
    CREATE INDEX IF NOT EXISTS variants_pid ON product_variants(pid);
    CREATE TABLE IF NOT EXISTS gallery_photos(
      pid INTEGER NOT NULL REFERENCES products(id),slot INTEGER NOT NULL CHECK(slot BETWEEN 2 AND 4),
      jpeg BLOB NOT NULL, PRIMARY KEY(pid,slot));
    """)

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

CATEGORIES=("Electronics","Fashion","Beauty","Home & Living","Sports & Outdoors","Food & Grocery","Kids & Baby","Other")
def category(value):
    require(value in CATEGORIES,"Select a valid category")
    return value

def decode_photo(img):
    require(isinstance(img,str) and len(img)<=300000,"Photo is too large")
    try: raw=base64.b64decode(img,validate=True)
    except Exception: raise Problem("Invalid photo")
    require(len(raw)<=225000 and raw.startswith(b"\xff\xd8") and raw.endswith(b"\xff\xd9"),"Upload a JPEG product photo")
    return raw

def shop_name(c, uid):
    row=c.execute("SELECT shop FROM profiles WHERE uid=?", (uid,)).fetchone()
    return row["shop"] if row else f"Seller {uid}"

def approved_seller(c, uid):
    require(c.execute("SELECT id FROM users WHERE id=? AND suspended=0 AND seller_status='approved'",(uid,)).fetchone(),
            "Seller approval required. Open Studio to check your application.",403)

# Rate limits are scoped to this single preview instance and reset on restart.
# Bound both per-account attempts and total requests before expensive password work.
auth_attempts={}
auth_lock=threading.Lock()
def limit_auth(action, identity):
    now=time.monotonic()
    with auth_lock:
        for key, attempts in list(auth_attempts.items()):
            auth_attempts[key]=[t for t in attempts if now-t<300]
            if not auth_attempts[key]: del auth_attempts[key]
        total=auth_attempts.setdefault((action,"*"),[])
        entry=auth_attempts.setdefault((action,identity),[])
        require(len(total)<120 and len(entry)<8,"Too many attempts. Wait five minutes and try again.",429)
        total.append(now);entry.append(now)

def public_shop(c, uid, seller):
    row=c.execute("""SELECT u.id,COALESCE(p.shop,'Seller '||u.id) AS shop,
        COALESCE(p.bio,'') AS bio,u.seller_reviewed,u.featured,u.island,
        (SELECT COUNT(*) FROM follows WHERE seller=u.id) AS followers,
        EXISTS(SELECT 1 FROM follows WHERE seller=u.id AND uid=?) AS following,
        (SELECT COUNT(*) FROM products WHERE uid=u.id AND hidden=0 AND paused=0) AS product_count,
        (SELECT COUNT(*) FROM reviews WHERE seller=u.id AND hidden=0) AS review_count,
        (SELECT AVG(rating) FROM reviews WHERE seller=u.id AND hidden=0) AS seller_rating
        FROM users u LEFT JOIN profiles p ON p.uid=u.id
        WHERE u.id=? AND u.suspended=0 AND u.seller_status='approved'""",(uid,seller)).fetchone()
    require(row,"Shop unavailable",404)
    return dict(row)

def product_list(c, uid, only=None, ids=None, public=False, cat=None, saved=False, featured=False, catalogue=None):
    if not c.in_transaction:c.execute("BEGIN")
    sql = """SELECT p.id,p.uid AS seller,p.name,p.price,p.stock,p.hidden,p.paused,p.revision,p.category,p.description,p.featured,
             COALESCE(pr.shop,'Seller '||p.uid) AS shop,COALESCE(pr.bio,'') AS bio,u.seller_reviewed AS seller_reviewed,u.island AS seller_island,
             ((p.hidden=0 AND p.paused=0 AND u.suspended=0 AND u.seller_status='approved') AND EXISTS(SELECT 1 FROM photos WHERE pid=p.id)) AS has_photo,
             EXISTS(SELECT 1 FROM photos WHERE pid=p.id) AS photo_exists,
             (SELECT COUNT(*) FROM likes WHERE pid=p.id) AS likes,
             EXISTS(SELECT 1 FROM likes WHERE pid=p.id AND uid=?) AS liked,
             EXISTS(SELECT 1 FROM follows WHERE seller=p.uid AND uid=?) AS following,
             (SELECT COUNT(*) FROM reviews WHERE seller=p.uid AND hidden=0) AS review_count,
             (SELECT AVG(rating) FROM reviews WHERE seller=p.uid AND hidden=0) AS seller_rating
             FROM products p JOIN users u ON u.id=p.uid LEFT JOIN profiles pr ON p.uid=pr.uid"""
    params=[uid,uid]
    if only is not None: sql+=" WHERE p.uid=?"; params.append(only)
    else: sql+=" WHERE 1=1"
    if only is None or public: sql+=" AND p.hidden=0 AND p.paused=0 AND u.suspended=0 AND u.seller_status='approved'"
    if cat is not None: sql+=" AND p.category=?";params.append(cat)
    if saved: sql+=" AND EXISTS(SELECT 1 FROM likes WHERE pid=p.id AND uid=?)";params.append(uid)
    if featured: sql+=" AND p.featured=1 AND p.stock>0"
    if ids is not None:
        if not ids: return []
        sql+=" AND p.id IN ("+",".join("?" for _ in ids)+")"
        params.extend(ids)
    order="p.id DESC";limit=100;offset=0
    if catalogue:
        q=catalogue["q"];stock=catalogue["stock"];sort=catalogue["sort"];feed=catalogue["feed"]
        if catalogue.get("island"):sql+=" AND u.island=?";params.append(catalogue["island"])
        if q:
            sql+=" AND (instr(lower(p.name||' '||p.description||' '||p.category||' '||COALESCE(pr.shop,'')||' '||COALESCE(pr.bio,'')),lower(?))>0 OR EXISTS(SELECT 1 FROM product_variants v WHERE v.pid=p.id AND instr(lower(v.size||' '||v.colour),lower(?))>0))"
            params.extend([q,q])
        if stock: sql+=" AND p.stock>0"
        if feed=="liked": sql+=" AND EXISTS(SELECT 1 FROM likes WHERE pid=p.id AND uid=?)";params.append(uid)
        if feed=="following": sql+=" AND EXISTS(SELECT 1 FROM follows WHERE seller=p.uid AND uid=?)";params.append(uid)
        if catalogue["minimum"] is not None:sql+=" AND p.price>=?";params.append(catalogue["minimum"])
        if catalogue["maximum"] is not None:sql+=" AND p.price<=?";params.append(catalogue["maximum"])
        order={"newest":"p.id DESC","price_asc":"p.price ASC,p.id DESC","price_desc":"p.price DESC,p.id DESC","popular":"likes DESC,p.id DESC"}[sort]
        limit=25;offset=24*catalogue["page"]
    rows=[dict(r) for r in c.execute(sql+" ORDER BY "+order+" LIMIT ? OFFSET ?",params+[limit,offset])]
    if rows:
        lookup={r["id"]:r for r in rows};marks=",".join("?" for _ in lookup)
        for row in rows:row.update(variants=[],photo_slots=([1] if row["photo_exists"] else []))
        for v in c.execute(f"SELECT id,pid,size,colour,stock FROM product_variants WHERE pid IN ({marks}) ORDER BY id",list(lookup)):
            lookup[v["pid"]]["variants"].append({k:v[k] for k in ("id","size","colour","stock")})
        for g in c.execute(f"SELECT pid,slot FROM gallery_photos WHERE pid IN ({marks}) ORDER BY slot",list(lookup)):
            lookup[g["pid"]]["photo_slots"].append(g["slot"])
    return rows

def event_list(c, now, seller=None, event_id=None):
    sql="""SELECT e.id,e.seller,e.title,e.start_at,e.product,e.cancelled,
      COALESCE(pr.shop,'Seller '||e.seller) AS shop,
      CASE WHEN p.hidden=0 AND p.paused=0 THEN p.name ELSE NULL END AS product_name
      FROM scheduled_events e JOIN users u ON u.id=e.seller
      LEFT JOIN profiles pr ON pr.uid=e.seller LEFT JOIN products p ON p.id=e.product
      WHERE u.suspended=0 AND u.seller_status='approved'"""
    args=[]
    if seller is not None:
        sql+=" AND e.seller=?";args.append(seller)
        return [dict(r) for r in c.execute(sql+" ORDER BY e.start_at DESC LIMIT 100",args)]
    # Announcements remain visible for two hours after the scheduled start; never imply a real broadcast.
    sql+=" AND e.cancelled=0 AND e.start_at>=?";args.append(now-7200)
    if event_id is not None: sql+=" AND e.id=?";args.append(event_id)
    return [dict(r) for r in c.execute(sql+" ORDER BY e.start_at ASC LIMIT 100",args)]

def mu_future(value, now):
    require(type(value)==int and now+60<=value<=now+90*86400,
            "Choose a Mauritius date/time at least one minute and at most 90 days ahead.")
    return value

def promo_code(value):
    code=clean(value,24,3).upper()
    require(re.fullmatch(r"[A-Z0-9][A-Z0-9-]{2,23}",code),"Use 3–24 letters, numbers or hyphens.")
    return code

def cart_lines(items):
    require(isinstance(items,list) and 1<=len(items)<=25,"Cart must contain between 1 and 25 products")
    lines=[];ids=set()
    for item in items:
        require(isinstance(item,dict),"Invalid cart line")
        pid=item.get("id");qty=item.get("quantity");price=item.get("expected_price")
        require(type(pid)==int and 0<pid<=2**63-1 and type(qty)==int and 1<=qty<=99 and type(price)==int and 0<price<=100000000,"Invalid quantity or price")
        vid=item.get("variant_id")
        require(vid is None or (type(vid)==int and 0<vid<=2**63-1),"Invalid variation")
        require((pid,vid) not in ids,"Duplicate cart product / variation")
        ids.add((pid,vid));lines.append((pid,qty,price) if vid is None else (pid,qty,price,vid))
    return sorted(lines,key=lambda x:(x[0],x[3] if len(x)==4 else 0))

def variant_label(v):
    return " / ".join(x for x in (v["size"],v["colour"]) if x)

def select_variant(c,p,vid,qty):
    variants=c.execute("SELECT id,size,colour,stock FROM product_variants WHERE pid=?",(p["id"],)).fetchall()
    if variants:
        v=next((v for v in variants if v["id"]==vid),None)
        require(v,"Choose an available size / colour for "+p["name"]+".",409)
        require(v["stock"]>=qty,"Insufficient stock for "+p["name"]+" ("+variant_label(v)+").",409)
        p=dict(p);p.update(variant_id=v["id"],variant_label=variant_label(v))
    else:
        require(vid is None,"This variation is no longer available. Remove it from the cart.",409)
        require(p["stock"]>=qty,"Insufficient stock for "+p["name"]+". Refresh your cart.",409)
    return p

def validate_cart(c,uid,lines):
    verified=[]
    for line in lines:
        pid,qty,price=line[:3];vid=line[3] if len(line)==4 else None
        p=c.execute("SELECT p.* FROM products p JOIN users u ON p.uid=u.id WHERE p.id=? AND p.hidden=0 AND p.paused=0 AND u.suspended=0 AND u.seller_status='approved'",(pid,)).fetchone()
        require(p and p["uid"]!=uid,"A cart product is unavailable or belongs to you.",409)
        require(p["price"]==price,"A price changed. Refresh your cart and review before buying.",409)
        verified.append((select_variant(c,p,vid,qty),qty))
    return verified

def apply_promo(c,verified,code,now):
    offer=c.execute("SELECT * FROM demo_promos WHERE code=? AND active=1 AND expires_at>?",(code,now)).fetchone()
    require(offer,"Demo code unavailable or expired.",409)
    result=[];discount=0
    for p,qty in verified:
        p=dict(p)
        if p["uid"]==offer["seller"]:
            original=p["price"]
            # Whole cents; round the discounted unit price half-up, minimum one cent.
            p["price"]=max(1,(original*(100-offer["percent"])+50)//100)
            if p["price"]<original:
                p.update(original_unit_price=original,promo_code=code)
                discount+=(original-p["price"])*qty
        result.append((p,qty))
    require(discount>0,"This code does not discount any products in your cart.",409)
    return result,discount

# Cloudflare credentials are issued only after marketplace sign-in.
# Never return, log, or store the long-lived TURN key secret in the database.
class NoTurnRedirect(HTTPRedirectHandler):
    def redirect_request(self, req, fp, code, msg, headers, newurl):
        return None

turn_client = build_opener(NoTurnRedirect())
turn_cache = {}
turn_cache_lock = threading.Lock()
turn_retry_after = 0
turn_last_failure = "CF-RETRY"

def turn_failure_code(exc, phase):
    # Fixed codes only: never stringify exceptions, provider bodies or credentials.
    if isinstance(exc, HTTPError):
        status = exc.code
        return f"CF-HTTP-{status}" if type(status) is int and 300 <= status <= 599 else "CF-HTTP-ERROR"
    if isinstance(exc, URLError):
        exc = exc.reason
    if isinstance(exc, ssl.SSLError):
        return "CF-TLS"
    if isinstance(exc, (TimeoutError, socket.timeout)):
        return "CF-TIMEOUT"
    if isinstance(exc, socket.gaierror):
        return "CF-DNS"
    if isinstance(exc, OSError):
        return "CF-NETWORK"
    return phase

def cloudflare_ice(uid):
    global turn_retry_after, turn_last_failure
    with turn_cache_lock:
        now = time.monotonic()
        for k, (expiry, _) in list(turn_cache.items()):
            if expiry <= now:
                del turn_cache[k]
        if uid in turn_cache:
            return turn_cache[uid][1]
        require(now >= turn_retry_after, f"Streaming relay temporarily unavailable ({turn_last_failure}). Retry after 10 seconds.", 503)
        # Bound issuance during the private preview; each cached credential is reused.
        require(len(turn_cache) < 200, "Private relay test capacity reached. Try again later.", 429)
        require(CF_SECRET != CF_KEY_ID, "Streaming relay setup error (CF-SAME-KEY). Use the separate key ID and secret.", 503)
        require(not any(ch.isspace() for ch in CF_SECRET), "Streaming relay setup error (CF-SECRET-SPACE). Paste only the full TURN key secret.", 503)
        url = f"https://rtc.live.cloudflare.com/v1/turn/keys/{CF_KEY_ID}/credentials/generate-ice-servers"
        # Match the successful Render shell request: minimal documented TURN
        # payload and an explicit application User-Agent, with no optional tag.
        req = Request(url, data=b'{"ttl":7200}',
                      headers={"Authorization": "Bearer " + CF_SECRET, "Content-Type": "application/json",
                               "User-Agent": "VYRO-LIVE/14.0"},
                      method="POST")
        phase = "CF-REQUEST"
        try:
            with turn_client.open(req, timeout=15) as res:
                raw = res.read(65537)
            phase = "CF-RESPONSE-SIZE"
            if len(raw) > 65536:
                raise ValueError("Response too large")
            phase = "CF-JSON"
            result = json.loads(raw)
            phase = "CF-RESPONSE-SHAPE"
            if not isinstance(result, dict) or not isinstance(result.get("iceServers"), list):
                raise ValueError("Invalid ICE server response")
            valid = []
            has_turn = False
            for entry in result["iceServers"]:
                urls = entry["urls"]
                if isinstance(urls, str):
                    urls = [urls]
                if not isinstance(urls, list) or len(urls) > 16:
                    raise ValueError("Invalid server list")
                stun = [u for u in urls if isinstance(u, str) and re.fullmatch(r"stun:stun\.cloudflare\.com:(?:3478|443)", u)]
                relays = [u for u in urls if isinstance(u, str) and re.fullmatch(r"turns?:turn\.cloudflare\.com:(?:3478|443|80|5349)(?:\?transport=(?:udp|tcp))?", u)]
                if stun:
                    valid.append({"urls": stun})
                if relays:
                    username, credential = entry["username"], entry["credential"]
                    if not all(isinstance(v, str) and 0 < len(v) <= 512 for v in (username, credential)):
                        raise ValueError("Invalid relay credential")
                    if username == CF_SECRET or credential == CF_SECRET:
                        raise ValueError("Invalid credential")
                    valid.append({"urls": relays, "username": username, "credential": credential})
                    has_turn = True
            if not has_turn:
                phase = "CF-NO-RELAY"
                raise ValueError("No usable TURN relay")
        except Exception as exc:
            # No provider text, user data, headers, full URL or keys are logged.
            turn_last_failure = turn_failure_code(exc, phase)
            if isinstance(exc, HTTPError):
                exc.close()
            turn_retry_after = time.monotonic() + 10
            print(f"VYRO relay diagnostic: {turn_last_failure}", flush=True)
            raise Problem(f"Streaming relay unavailable ({turn_last_failure}). Ask the owner to check the relay.", 503) from None
        answer = {"iceServers": STUN and [{"urls": STUN}] + valid or valid,
                  "relayConfigured": True, "relayProvider": "Cloudflare"}
        turn_cache[uid] = (time.monotonic() + 3600, answer)
        turn_last_failure = "CF-RETRY"
        print("VYRO relay diagnostic: CF-OK (credentials received; media connection not yet verified)", flush=True)
        return answer

def ice_config(uid):
    if CF_REQUESTED:
        require(CF_READY, "Streaming relay settings incomplete. Ask the owner to check Render environment variables.", 503)
        return cloudflare_ice(uid)
    servers=[]
    if STUN: servers.append({"urls":STUN})
    if TURN:
        username=f"{int(time.time())+7200}:{uid}"
        credential=base64.b64encode(hmac.new(TURN_SECRET.encode(), username.encode(), hashlib.sha1).digest()).decode()
        servers.append({"urls":TURN,"username":username,"credential":credential})
    return {"iceServers":servers,"relayConfigured":bool(TURN),"relayProvider":"Custom TURN" if TURN else ""}

rooms={}
lock=threading.RLock()
MAX_VIEWERS=4 # backwards-compatible default
MAX_TOTAL_VIEWERS=24
VIEWER_LIMITS=(2,4,6)
QUALITY_MODES=("saver","balanced","hd")
def room_stats(r):
    now=time.monotonic()
    return {"viewers":len(r["members"]),"limit":r["limit"],"quality":r["quality"],
            "connected":sum(m.get("state")=="connected" for m in r["members"].values()),
            "reconnecting":sum(m.get("state")=="reconnecting" for m in r["members"].values()),
            "peak":r["peak"],"rejoins":r["rejoins"],"cheers":len(r["cheers"]),"chat_sent":r["message_id"],
            "uptime":max(0,int(now-r["started"])), "host_age":max(0,int(now-r["seen"]))}

def total_viewers():
    return sum(len(r["members"]) for r in rooms.values())

def remove_viewer(r,pid):
    r["members"].pop(pid,None)
    r["hostqueue"]=[e for e in r["hostqueue"] if e["peer"]!=pid]

def delta_field(answer,known,name,value):
    # No network addresses or media stats are persisted. Hash only data in the poll response.
    revision=hashlib.sha256(json.dumps(value,sort_keys=True,ensure_ascii=False,separators=(",",":")).encode()).hexdigest()[:32]
    answer["revisions"][name]=revision
    if known.get(name)!=revision: answer[name]=value
def prune_rooms():
    now=time.monotonic()
    for k,r in list(rooms.items()):
        if now-r["seen"]>65: del rooms[k]; continue
        for pid,m in list(r["members"].items()):
            if now-m["seen"]>60:
                remove_viewer(r,pid)

def close_moderated_rooms(user=None,product=None):
    with lock:
        for rid,r in list(rooms.items()):
            if (user is not None and r["owner"]==user) or (product is not None and r["product"]==product):
                del rooms[rid]
                continue
            if user is not None:
                for peer,member in list(r["members"].items()):
                    if member["uid"]==user:
                        remove_viewer(r,peer)

def live(path, post, d, uid):
    now=time.monotonic()
    with lock:
        prune_rooms()
        with db() as c:
            require(c.execute("SELECT id FROM users WHERE id=? AND suspended=0",(uid,)).fetchone(),"Account unavailable",403)
        if path=="list" and not post:
            return [{"id":k,"title":r["title"],"product":r["product"],"shop":r["shop"],**room_stats(r)} for k,r in rooms.items()]
        if path=="start" and post:
            title=clean(d.get("title"),100); product=d.get("product")
            limit=d.get("limit",MAX_VIEWERS); quality=d.get("quality","balanced")
            require(type(limit)==int and limit in VIEWER_LIMITS and quality in QUALITY_MODES,"Choose a supported preview capacity and quality")
            require(limit!=6 or quality=="saver","Six-viewer experiment requires Data saver quality")
            with db() as c:
                approved_seller(c,uid)
                require(c.execute("SELECT id FROM products WHERE id=? AND uid=? AND hidden=0 AND paused=0 AND stock>0",(product,uid)).fetchone(),"Choose your own product")
                shop=shop_name(c,uid)
            for k,r in list(rooms.items()):
                if r["owner"]==uid: del rooms[k]
            require(len(rooms)<20,"Preview broadcast limit reached")
            k=secrets.token_urlsafe(12)
            rooms[k]={"owner":uid,"title":title,"product":product,"shop":shop,"seen":now,"members":{},"messages":[],"hostqueue":[],"chat_paused":False,"message_id":0,"limit":limit,"quality":quality,"started":now,"peak":0,"rejoins":0,"cheers":set(),"pinned_message":None,"slow_chat":False,"chat_times":{},"promo":None}
            return {"id":k,"limit":limit,"quality":quality}
        require(post,"Method not allowed",405)
        k=d.get("room"); r=rooms.get(k)
        require(r,"Broadcast ended or unavailable",404)
        if path=="join":
            require(r["owner"]!=uid,"Use a different buyer account to watch")
            watch=d.get("watch_key"); attempt=d.get("attempt_key"); seq=d.get("attempt_seq")
            previous=None
            if watch is not None or attempt is not None or seq is not None:
                require(isinstance(watch,str) and isinstance(attempt,str) and re.fullmatch(r"[0-9a-f]{32}",watch) and re.fullmatch(r"[0-9a-f]{32}",attempt) and type(seq)==int and 1<=seq<=1000000,"Invalid viewer connection key")
                for pid,m in r["members"].items():
                    if m["uid"]==uid and m.get("watch")==watch:
                        if m.get("attempt")==attempt and m.get("seq")==seq:
                            m["seen"]=now
                            return {"peer":pid,"limit":r["limit"],"quality":r["quality"]}
                        require(seq>m["seq"],"Stale viewer reconnect request",409)
                        previous=pid
                        break
            if previous is not None:
                remove_viewer(r,previous)
                r["rejoins"]+=1
            else:
                require(len(r["members"])<r["limit"],"This private test broadcast is full")
                require(total_viewers()<MAX_TOTAL_VIEWERS,"Global private preview viewer limit reached",429)
            p=secrets.token_urlsafe(16)
            r["members"][p]={"uid":uid,"seen":now,"queue":[],"watch":watch,"attempt":attempt,"seq":seq,"state":"connecting"}
            r["peak"]=max(r["peak"],len(r["members"]))
            return {"peer":p,"limit":r["limit"],"quality":r["quality"]}
        if path=="end":
            require(r["owner"]==uid,"Only the seller can end this broadcast",403)
            del rooms[k]; return {"ok":True}
        if path=="leave":
            watch=d.get("watch_key")
            if watch is not None:
                require(isinstance(watch,str) and re.fullmatch(r"[0-9a-f]{32}",watch),"Invalid viewer connection key")
                # Cleanup the current connection even if the join response was lost.
                for pid,m in list(r["members"].items()):
                    if m["uid"]==uid and m.get("watch")==watch:
                        remove_viewer(r,pid)
                return {"ok":True}
            member=r["members"].get(d.get("peer"))
            require(member and member["uid"]==uid,"Not connected",403)
            remove_viewer(r,d["peer"])
            return {"ok":True}
        is_host=d.get("host") is True
        if is_host:
            require(r["owner"]==uid,"Not the broadcast host",403)
            with db() as c: approved_seller(c,uid)
            r["seen"]=now
        else:
            member=r["members"].get(d.get("peer"))
            require(member and member["uid"]==uid,"Not a connected viewer",403)
            member["seen"]=now
        if path=="poll":
            q=r["hostqueue"] if is_host else member["queue"]
            events=q[:]; q.clear()
            with db() as c:
                featured=product_list(c,uid,ids=[r["product"]])
                catalog=[dict(p) for p in c.execute(
                    "SELECT id,name,price,stock FROM products WHERE uid=? AND hidden=0 AND paused=0 AND stock>0 ORDER BY id DESC LIMIT 100",
                    (uid,))] if is_host else []
                active_promos=[dict(p) for p in c.execute(
                    "SELECT code,percent,expires_at FROM demo_promos WHERE seller=? AND active=1 AND expires_at>? ORDER BY expires_at LIMIT 20",
                    (r["owner"],int(time.time())))]
            promo=next((p for p in active_promos if p["code"]==r["promo"]),None)
            if not promo: r["promo"]=None
            pinned=next((m for m in r["messages"] if m["id"]==r["pinned_message"]),None)
            if not pinned: r["pinned_message"]=None
            # Reported connection state is a client indicator, not proof of media playback.
            if not is_host and d.get("state") in ("connecting","connected","reconnecting"):
                member["state"]=d["state"]
            answer={"peers":list(r["members"]) if is_host else [],"events":events,
                    "product":r["product"],"chatPaused":r["chat_paused"],"slowChat":r["slow_chat"],"cheered":uid in r["cheers"],**room_stats(r)}
            known=d.get("known")
            snapshot={"messages":r["messages"][-50:],"featuredProduct":featured[0] if featured else None,"catalog":catalog,"pinnedMessage":pinned,"livePromo":promo,"promoOptions":active_promos if is_host else []}
            if isinstance(known,dict):
                answer["revisions"]={}
                for name,value in snapshot.items(): delta_field(answer,known,name,value)
            else: answer.update(snapshot)
            return answer
        if path=="pin":
            require(is_host,"Only the seller can feature products",403)
            product=d.get("product")
            require(type(product)==int,"Choose a product")
            with db() as c:
                require(c.execute("SELECT id FROM products WHERE id=? AND uid=? AND hidden=0 AND paused=0 AND stock>0",
                    (product,uid)).fetchone(),"Choose an available product from your own shop")
            r["product"]=product
            return {"ok":True}
        if path=="cheer":
            require(not is_host,"Only viewers can cheer",403)
            require(uid in r["cheers"] or len(r["cheers"])<1000,"Preview reaction limit reached",429)
            r["cheers"].add(uid)
            return {"cheers":len(r["cheers"]),"cheered":True}
        if path=="promo":
            require(is_host,"Only the seller can announce a discount",403)
            code=d.get("code")
            if code is not None:
                code=promo_code(code)
                with db() as c:
                    require(c.execute("SELECT 1 FROM demo_promos WHERE seller=? AND code=? AND active=1 AND expires_at>?",
                        (uid,code,int(time.time()))).fetchone(),"Choose an active demo code from your own shop",400)
            r["promo"]=code
            return {"ok":True}
        if path=="chat-pin":
            require(is_host,"Only the seller can pin chat messages",403)
            mid=d.get("id")
            require(mid is None or (type(mid)==int and any(m["id"]==mid for m in r["messages"])),"Choose a current message")
            r["pinned_message"]=mid
            return {"ok":True}
        if path=="chat-slow":
            require(is_host,"Only the seller can moderate chat",403)
            require(type(d.get("slow"))==bool,"Invalid chat setting")
            r["slow_chat"]=d["slow"]
            return {"ok":True}
        if path=="chat-pause":
            require(is_host,"Only the seller can moderate chat",403)
            require(type(d.get("paused"))==bool,"Invalid chat setting")
            r["chat_paused"]=d["paused"]
            return {"ok":True}
        if path=="chat-remove":
            require(is_host,"Only the seller can moderate chat",403)
            mid=d.get("id")
            require(type(mid)==int,"Invalid message")
            r["messages"]=[m for m in r["messages"] if m["id"]!=mid]
            if r["pinned_message"]==mid: r["pinned_message"]=None
            return {"ok":True}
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
            require(is_host or not r["chat_paused"],"The seller has paused viewer chat",403)
            message=clean(d.get("text"),300)
            # Optional five-second viewer slow mode.
            # Key by account, not peer, so a reconnect doesn't bypass the limit.
            if not is_host and r["slow_chat"]:
                r["chat_times"]={u:t for u,t in r["chat_times"].items() if now-t<5}
                require(now-r["chat_times"].get(uid,-1000)>=5,"Please wait before sending another comment",429)
                require(uid in r["chat_times"] or len(r["chat_times"])<256,"Chat is busy. Try again.",429)
                r["chat_times"][uid]=now
            r["message_id"]+=1
            r["messages"].append({"id":r["message_id"],"user":r["shop"] if is_host else f"Viewer {uid}","text":message})
            r["messages"]=r["messages"][-50:]
            if not any(m["id"]==r["pinned_message"] for m in r["messages"]): r["pinned_message"]=None
            return {"ok":True}
        raise Problem("Unknown live action",404)

def notify_order(c, uid, order_id, event, now):
    c.execute("INSERT OR IGNORE INTO notifications(uid,order_id,event,created_at) VALUES(?,?,?,?)",
              (uid,order_id,event,now))

def seller_dashboard(c, uid, now):
    result={}
    for period,days in (("all",None),("week",7),("month",30)):
        clause="seller=?"; args=[uid]
        if days is not None: clause+=" AND created_at>=?"; args.append(now-days*86400)
        sums=dict(c.execute("SELECT COUNT(*) AS orders, COALESCE(SUM(amount),0) AS gross, COALESCE(SUM(commission),0) AS commission, COALESCE(SUM(quantity),0) AS units FROM orders WHERE "+clause,args).fetchone())
        sums["share"]=sums["gross"]-sums["commission"]
        sums["delivery_fee"]=c.execute("SELECT COALESCE(SUM(delivery_fee),0) FROM orders WHERE "+clause,args).fetchone()[0]
        sums["delivery_refunds"]=c.execute("SELECT COALESCE(SUM(o.delivery_fee),0) FROM orders o WHERE o.id IN (SELECT order_id FROM demo_refunds) AND "+clause,args).fetchone()[0]
        # Period reports attribute refunds to the original sale date.
        adjustments=dict(c.execute("SELECT COALESCE(SUM(r.amount),0) AS refunds,COALESCE(SUM(r.commission),0) AS reversed_commission FROM demo_refunds r WHERE r.order_id IN (SELECT id FROM orders WHERE "+clause+")",args).fetchone())
        sums.update(adjustments)
        sums["net_gross"]=sums["gross"]-sums["refunds"]
        sums["net_commission"]=sums["commission"]-sums["reversed_commission"]
        sums["net_share"]=sums["net_gross"]-sums["net_commission"]
        sums["items"]=[dict(r) for r in c.execute("SELECT product AS name,SUM(quantity) AS units,SUM(amount) AS gross FROM orders WHERE "+clause+" GROUP BY product ORDER BY units DESC,gross DESC,product LIMIT 5",args)]
        result[period]=sums
    fulfillment={r["delivery_status"]:r["n"] for r in c.execute("SELECT delivery_status,COUNT(*) AS n FROM orders WHERE seller=? GROUP BY delivery_status",(uid,))}
    inventory=dict(c.execute("""SELECT COUNT(*) AS total,
        COALESCE(SUM(CASE WHEN hidden=0 AND paused=0 AND stock BETWEEN 1 AND 5 THEN 1 ELSE 0 END),0) AS low,
        COALESCE(SUM(CASE WHEN hidden=0 AND paused=0 AND stock=0 THEN 1 ELSE 0 END),0) AS soldout
        FROM products WHERE uid=?""",(uid,)).fetchone())
    rating=dict(c.execute("SELECT COUNT(*) AS count,AVG(rating) AS average FROM reviews WHERE seller=? AND hidden=0",(uid,)).fetchone())
    audience={
        "followers":c.execute("SELECT COUNT(*) FROM follows WHERE seller=?",(uid,)).fetchone()[0],
        "likes":c.execute("SELECT COUNT(*) FROM likes l JOIN products p ON p.id=l.pid WHERE p.uid=? AND p.hidden=0 AND p.paused=0",(uid,)).fetchone()[0],
        "upcoming_events":c.execute("SELECT COUNT(*) FROM scheduled_events WHERE seller=? AND cancelled=0 AND start_at>=?",(uid,now)).fetchone()[0],
        "active_codes":c.execute("SELECT COUNT(*) FROM demo_promos WHERE seller=? AND active=1 AND expires_at>?",(uid,now)).fetchone()[0],
        "discounted_lines":c.execute("SELECT COUNT(*) FROM orders WHERE seller=? AND promo_code IS NOT NULL",(uid,)).fetchone()[0]}
    return {"periods":result,"fulfillment":fulfillment,"inventory":inventory,"rating":rating,"audience":audience}

def seller_reviews(c, seller):
    require(c.execute("SELECT id FROM users WHERE id=? AND suspended=0 AND seller_status='approved'",(seller,)).fetchone(),"Shop unavailable",404)
    summary=dict(c.execute("SELECT COUNT(*) AS count,AVG(rating) AS average FROM reviews WHERE seller=? AND hidden=0",(seller,)).fetchone())
    rows=[dict(r) for r in c.execute("""SELECT r.rating,r.comment,r.updated_at,o.product
        FROM reviews r JOIN orders o ON o.id=r.order_id
        WHERE r.seller=? AND r.hidden=0 ORDER BY r.updated_at DESC,r.order_id DESC LIMIT 30""",(seller,))]
    return {**summary,"reviews":rows}

def delivery_rates(c):
    return [dict(r) | {"kind":"surcharge" if r["region"]=="Inter-island surcharge" else "destination"} for r in c.execute("SELECT region,fee,revision FROM demo_delivery_rates ORDER BY region")]

def delivery_selection(d):
    # Missing method preserves legacy V25 pending requests and idempotency.
    method=d.get("delivery_method","legacy")
    require(method in ("legacy","home","collection"),"Choose home delivery or collection.")
    if method=="legacy":
        require(not any(k in d for k in ("delivery_method","delivery_region","delivery_total","checkout_total")),"Choose home delivery or collection.")
        return method,None,None,None
    region=d.get("delivery_region")
    require((method=="home" and isinstance(region,str) and 1<=len(region)<=60) or (method=="collection" and region in (None,"")),"Choose a delivery destination for home delivery only.")
    fee,total=d.get("delivery_total"),d.get("checkout_total")
    require(type(fee)==int and 0<=fee<=5000000 and type(total)==int and total>0,"Review your delivery charge and checkout total.")
    return method,region if method=="home" else None,fee,total

def attach_delivery(c,verified,method,region):
    # Each seller receives a single district fee, allocated proportionally across
    # that seller's discounted item lines. Integer cents, deterministic remainder.
    if method=="legacy":return verified
    values=[(dict(p),qty) for p,qty in verified]
    fee=0
    if method=="home":
        rate=c.execute("SELECT fee FROM demo_delivery_rates WHERE region=? AND region!='Inter-island surcharge'",(region,)).fetchone()
        require(rate,"Choose an available delivery destination in Mauritius or Rodrigues.")
        fee=rate["fee"]
    groups={}
    for p,qty in values:
        groups.setdefault(p["uid"],[]).append((p,qty))
        p.update(delivery_method=method,delivery_region=region,delivery_fee=0)
    for seller,rows in groups.items():
        base_fee=fee
        origin=c.execute("SELECT island FROM users WHERE id=?",(seller,)).fetchone()["island"]
        for p,_ in rows:p["delivery_origin"]=origin
        if method=="home":
            destination="Rodrigues" if region=="Rodrigues" else "Mauritius"
            if origin!=destination:
                base_fee+=c.execute("SELECT fee FROM demo_delivery_rates WHERE region='Inter-island surcharge'").fetchone()["fee"]
        subtotal=sum(p["price"]*qty for p,qty in rows)
        allocated=0
        for p,qty in rows:
            p["delivery_fee"]=base_fee*p["price"]*qty//subtotal
            allocated+=p["delivery_fee"]
        # Largest fractional remainders win ties by listing id.
        order=sorted(rows,key=lambda line:(-(base_fee*line[0]["price"]*line[1]%subtotal),line[0]["id"],line[0].get("variant_id",0)))
        for p,_ in order[:base_fee-allocated]:p["delivery_fee"]+=1
    return values

def line_delivery(p):
    return p.get("delivery_fee",0) if isinstance(p,dict) else 0

def delivery_monitor(c):
    groups=[dict(r) for r in c.execute("""SELECT delivery_method,delivery_status,COUNT(*) AS count,
        COALESCE(SUM(delivery_fee),0) AS fees FROM orders GROUP BY delivery_method,delivery_status""")]
    rows=[dict(r) for r in c.execute("""SELECT o.id,o.seller,COALESCE(pr.shop,'Seller '||o.seller) AS shop,
        o.product,o.quantity,o.delivery_method,o.delivery_region,o.delivery_fee,o.delivery_origin,o.delivery_status,o.demo_tracking,o.created_at,o.updated_at,
        EXISTS(SELECT 1 FROM order_cases a WHERE a.order_id=o.id AND a.state='open') AS on_hold
        FROM orders o LEFT JOIN profiles pr ON pr.uid=o.seller
        ORDER BY CASE WHEN o.delivery_status IN ('placed','confirmed','packed','dispatched') THEN 0 ELSE 1 END,o.id DESC LIMIT 250""")]
    return {"demo_only":True,"rates":delivery_rates(c),"groups":groups,"orders":rows}

def demo_ref(prefix):
    return prefix+secrets.token_hex(12)

def record_demo_sale(c, uid, key, verified, recipient, address, area, now, ref):
    # Runs only in a caller-owned BEGIN IMMEDIATE transaction after all listing validation.
    amount=sum(p["price"]*qty+line_delivery(p) for p,qty in verified)
    checkout_id=secrets.token_hex(8)
    fee=sum((p["price"]*qty*5+50)//100 for p,qty in verified)
    c.execute("INSERT INTO demo_payments(ref,buyer,request_key,checkout_id,amount,commission,status,origin,created_at) VALUES(?,?,?,?,?,?,'simulated_success','checkout_demo',?)",(ref,uid,key,checkout_id,amount,fee,now))
    result={"ok":True,"checkout":checkout_id,"payment_ref":ref,"payment_status":"simulated_success","orders":[],"amount":0,"commission":0}
    for p,qty in verified:
        merchandise=p["price"]*qty; amount=merchandise+line_delivery(p); commission=(merchandise*5+50)//100
        if isinstance(p,dict) and p.get("variant_id"):
            require(c.execute("UPDATE product_variants SET stock=stock-? WHERE id=? AND pid=? AND stock>=?",(qty,p["variant_id"],p["id"],qty)).rowcount,"Variation stock changed",409)
        c.execute("UPDATE products SET stock=stock-?,revision=revision+1 WHERE id=?",(qty,p["id"]))
        sale_name=p["name"]+(" · "+p["variant_label"] if isinstance(p,dict) and p.get("variant_id") else "")
        oid=c.execute("""INSERT INTO orders(buyer,seller,product,amount,commission,created_at,quantity,unit_price,checkout_id,demo_recipient,demo_address,demo_area,demo_payment_ref)
            VALUES(?,?,?,?,?,?,?,?,?,?,?,?,?)""",(uid,p["uid"],sale_name,amount,commission,now,qty,p["price"],checkout_id,recipient,address,area,ref)).lastrowid
        if isinstance(p,dict) and p.get("delivery_method"):
            c.execute("UPDATE orders SET delivery_method=?,delivery_region=?,delivery_fee=?,delivery_origin=? WHERE id=?",
                      (p["delivery_method"],p["delivery_region"],p["delivery_fee"],p.get("delivery_origin"),oid))
        if isinstance(p,dict) and p.get("promo_code"):
            c.execute("UPDATE orders SET promo_code=?,original_unit_price=? WHERE id=?",(p["promo_code"],p["original_unit_price"],oid))
        c.execute("INSERT INTO order_events(order_id,status,created_at) VALUES(?,?,?)",(oid,"placed",now))
        notify_order(c,p["uid"],oid,"new_sale",now)
        result["orders"].append(oid);result["amount"]+=amount;result["commission"]+=commission
    return result

def demo_payment_history(c, uid):
    return [dict(r) for r in c.execute("""SELECT p.ref,p.status,p.origin,p.checkout_id,p.amount,p.commission,p.created_at,
        (SELECT COUNT(*) FROM orders WHERE demo_payment_ref=p.ref) AS order_count,
        (SELECT COALESCE(SUM(amount),0) FROM demo_refunds WHERE payment_ref=p.ref) AS refunded_amount
        ,(SELECT ref FROM demo_transfers t WHERE t.payment_ref=p.ref) AS transfer_ref
        FROM demo_payments p WHERE p.buyer=? ORDER BY p.created_at DESC,p.rowid DESC LIMIT 100""",(uid,))]

TRANSFER_REF=re.compile(r"BT-D-[0-9A-F]{20}")
STATEMENT_ID=re.compile(r"SIM-[A-Z0-9-]{1,48}")
MU_TZ=timezone(timedelta(hours=4))
def transfer_view(c,row,now,owner=False):
    status=row["status"]
    if status=="pending" and row["expires_at"]<=now: status="expired"
    result={k:row[k] for k in ("ref","amount","created_at","expires_at","decided_at","payment_ref")}
    result.update(status=status,items=json.loads(row["lines"]))
    if owner: result["buyer"]=row["buyer"]
    if row["payment_ref"]:
        result["orders"]=[r[0] for r in c.execute("SELECT id FROM orders WHERE demo_payment_ref=? ORDER BY id",(row["payment_ref"],))]
        result["refunded"]=c.execute("SELECT COALESCE(SUM(amount),0) FROM demo_refunds WHERE payment_ref=?",(row["payment_ref"],)).fetchone()[0]
    return result

def transfer_list(c,uid=None):
    now=int(time.time())
    if uid is None:
        rows=c.execute("SELECT * FROM demo_transfers ORDER BY CASE WHEN status='pending' AND expires_at>? THEN 0 ELSE 1 END,created_at DESC,rowid DESC LIMIT 200",(now,))
    else:
        rows=c.execute("SELECT * FROM demo_transfers WHERE buyer=? ORDER BY CASE WHEN status='pending' AND expires_at>? THEN 0 ELSE 1 END,created_at DESC,rowid DESC LIMIT 100",(uid,now))
    return [transfer_view(c,r,now,uid is None) for r in rows]

def parse_demo_statement(text):
    require(isinstance(text,str) and 1<=len(text)<=30000,"Use a fictional CSV of at most 30,000 characters.")
    try:
        rows=list(csv.reader(io.StringIO(text.lstrip("\ufeff")),strict=True))
    except csv.Error:
        raise Problem("Invalid demo CSV format.")
    require(rows and rows[0]==["demo_transaction_id","reference","amount_mur"],"Expected header: demo_transaction_id,reference,amount_mur")
    require(2<=len(rows)<=201,"Import 1 to 200 fictional credit rows.")
    result=[]
    for i,row in enumerate(rows[1:],2):
        require(len(row)==3,"Row "+str(i)+": exactly three fields required.")
        txn,ref,amount=(v.strip() for v in row)
        require(STATEMENT_ID.fullmatch(txn) and TRANSFER_REF.fullmatch(ref),"Row "+str(i)+": use SIM- transaction IDs and BT-D- fictional references only.")
        require(re.fullmatch(r"[0-9]{1,10}(?:\.[0-9]{1,2})?",amount),"Row "+str(i)+": enter MUR amount without commas, with at most 2 decimals.")
        pieces=amount.split(".")
        cents=int(pieces[0])*100+(int(pieces[1].ljust(2,"0")) if len(pieces)==2 else 0)
        require(cents>0,"Row "+str(i)+": credit must be positive.")
        result.append((txn,ref,cents))
    return result

def import_demo_statement(c,rows,now):
    # One write transaction for all rows. Reusing an ID with changed data rejects the whole batch.
    result={"matched":0,"unmatched":0,"duplicates":0,"rows":[]}
    for txn,ref,amount in rows:
        prior=c.execute("SELECT reference,amount,outcome FROM demo_statement_credits WHERE transaction_id=?",(txn,)).fetchone()
        if prior:
            require(prior["reference"]==ref and prior["amount"]==amount,"A fictional transaction ID was reused with different data. Entire batch not applied.",409)
            result["duplicates"]+=1
            result["rows"].append({"transaction_id":txn,"outcome":prior["outcome"],"duplicate":True})
            continue
        t=c.execute("SELECT * FROM demo_transfers WHERE ref=?",(ref,)).fetchone()
        outcome="unknown_reference";matched=None
        if t:
            if t["status"]!="pending": outcome="not_pending"
            elif t["expires_at"]<=now:
                c.execute("UPDATE demo_transfers SET status='expired',decided_at=? WHERE ref=?",(now,ref));outcome="expired"
            elif t["amount"]!=amount: outcome="amount_mismatch"
            else:
                verified=[]
                if not c.execute("SELECT 1 FROM users WHERE id=? AND suspended=0",(t["buyer"],)).fetchone():
                    outcome="buyer_unavailable"
                else:
                    outcome="matched"
                    for item in json.loads(t["lines"]):
                        p=c.execute("SELECT p.* FROM products p JOIN users u ON p.uid=u.id WHERE p.id=? AND p.hidden=0 AND p.paused=0 AND u.suspended=0 AND u.seller_status='approved'",(item["id"],)).fetchone()
                        if not p or p["uid"]!=item["seller"] or p["uid"]==t["buyer"] or p["name"]!=item["name"] or p["price"]!=item.get("original_unit_price",item["price"]) or p["stock"]<item["quantity"]:
                            outcome="listing_changed";break
                        try:
                            p=select_variant(c,p,item.get("variant_id"),item["quantity"])
                            if item.get("variant_id") and p["variant_label"]!=item.get("variant_label"):
                                outcome="listing_changed";break
                        except Problem:
                            outcome="listing_changed";break
                        # A valid transfer quote locks its discount until its existing 24-hour expiry.
                        # Listing price, ownership, availability and stock still must match.
                        if item.get("promo_code"):
                            p=dict(p);p.update(price=item["price"],original_unit_price=item["original_unit_price"],promo_code=item["promo_code"])
                        if item.get("delivery_method"):
                            p=dict(p);p.update(delivery_method=item["delivery_method"],delivery_region=item.get("delivery_region"),delivery_fee=item["delivery_fee"],delivery_origin=item.get("delivery_origin"))
                        verified.append((p,item["quantity"]))
                if outcome=="matched":
                    payment_ref=demo_ref("D-")
                    sale=record_demo_sale(c,t["buyer"],t["request_key"],verified,t["recipient"],t["address"],t["area"],now,payment_ref)
                    require(sale["amount"]==amount,"Demo amount changed; match stopped.",409)
                    c.execute("UPDATE demo_transfers SET status='matched',decided_at=?,payment_ref=? WHERE ref=?",(now,payment_ref,ref))
                    account_update(c,t["buyer"],"transfer","Demo transfer matched: "+ref+". Your simulated orders are ready.",now)
                    matched=ref
                else:
                    c.execute("UPDATE demo_transfers SET status='exception',decided_at=? WHERE ref=?",(now,ref))
                    account_update(c,t["buyer"],"transfer","Demo transfer exception: "+ref+". No order created. Start a new test if needed.",now)
        c.execute("INSERT INTO demo_statement_credits(transaction_id,reference,amount,outcome,imported_at,matched_ref) VALUES(?,?,?,?,?,?)",(txn,ref,amount,outcome,now,matched))
        result["matched" if matched else "unmatched"]+=1
        result["rows"].append({"transaction_id":txn,"outcome":outcome,"duplicate":False})
    return result

def transfer_overview(c):
    now=int(time.time())
    summary=dict(c.execute("""SELECT COUNT(CASE WHEN status='pending' AND expires_at>? THEN 1 END) AS pending,
        COALESCE(SUM(CASE WHEN status='pending' AND expires_at>? THEN amount ELSE 0 END),0) AS awaiting,
        COUNT(CASE WHEN status='matched' THEN 1 END) AS matched,
        COALESCE(SUM(CASE WHEN status='matched' THEN amount ELSE 0 END),0) AS matched_amount
        FROM demo_transfers""",(now,now)).fetchone())
    summary.update(dict(c.execute("""SELECT COUNT(CASE WHEN outcome!='matched' THEN 1 END) AS unmatched,
        COALESCE(SUM(CASE WHEN outcome!='matched' THEN amount ELSE 0 END),0) AS unmatched_amount FROM demo_statement_credits""").fetchone()))
    return {"demo_only":True,"summary":summary,"requests":transfer_list(c),"credits":[dict(r) for r in c.execute("SELECT * FROM demo_statement_credits ORDER BY imported_at DESC,rowid DESC LIMIT 200")]}

def month_bounds(month):
    require(isinstance(month,str) and re.fullmatch(r"20[0-9]{2}-(0[1-9]|1[0-2])",month),"Choose a valid month (YYYY-MM).")
    y,m=map(int,month.split("-"))
    start=datetime(y,m,1,tzinfo=MU_TZ)
    end=datetime(y+(m==12),m%12+1,1,tzinfo=MU_TZ)
    return int(start.timestamp()),int(end.timestamp())

def period_bounds(kind,anchor):
    require(kind in ("day","week","month"),"Choose day, week or month.")
    if kind=="month":
        start,end=month_bounds(anchor)
    else:
        require(isinstance(anchor,str) and re.fullmatch(r"20[0-9]{2}-[0-9]{2}-[0-9]{2}",anchor),"Choose a valid date.")
        try: date=datetime.strptime(anchor,"%Y-%m-%d").replace(tzinfo=MU_TZ)
        except ValueError: raise Problem("Choose a valid date.")
        start_date=date-timedelta(days=date.weekday()) if kind=="week" else date
        start,end=int(start_date.timestamp()),int((start_date+timedelta(days=7 if kind=="week" else 1)).timestamp())
    first=datetime.fromtimestamp(start,MU_TZ).strftime("%Y-%m-%d")
    last=datetime.fromtimestamp(end-1,MU_TZ).strftime("%Y-%m-%d")
    return start,end,first,last

def finance_scope(c,value):
    if value=="all": return None
    require(isinstance(value,str) and re.fullmatch(r"[1-9][0-9]{0,9}",value),"Enter a valid seller ID.")
    uid=int(value)
    require(c.execute("SELECT 1 FROM users WHERE id=?",(uid,)).fetchone(),"Seller not found.",404)
    return uid

def finance_report(c,month,uid=None,export=False,kind="month"):

    # Refunds attributed to the original sale month, including later refunds. This is not cash flow.
    start,end,first,last=period_bounds(kind,month)
    where="WHERE o.created_at>=? AND o.created_at<?"+(" AND o.seller=?" if uid is not None else "")
    args=(start,end)+((uid,) if uid is not None else ())
    joins=" FROM orders o LEFT JOIN demo_refunds r ON r.order_id=o.id LEFT JOIN profiles pr ON pr.uid=o.seller "
    base="""COUNT(*) AS count,COALESCE(SUM(o.amount),0) AS gross,COALESCE(SUM(o.commission),0) AS commission,
        COALESCE(SUM(r.amount),0) AS refunds,COALESCE(SUM(r.commission),0) AS reversed"""
    def nets(row):
        a=dict(row)
        a["net_sales"]=a["gross"]-a["refunds"];a["net_commission"]=a["commission"]-a["reversed"];a["net_share"]=a["net_sales"]-a["net_commission"]
        return a
    totals=nets(c.execute("SELECT "+base+joins+where,args).fetchone())
    sellers=[nets(r) for r in c.execute("SELECT o.seller,COALESCE(pr.shop,'Seller '||o.seller) AS shop,"+base+joins+where+" GROUP BY o.seller ORDER BY gross DESC,o.seller LIMIT 250",args)]
    limit=10000 if export else 100
    rows=[dict(r) for r in c.execute("""SELECT o.id,o.created_at,o.seller,COALESCE(pr.shop,'Seller '||o.seller) AS shop,o.product,o.quantity,o.amount AS gross,o.commission,
        COALESCE(r.amount,0) AS refunds,COALESCE(r.commission,0) AS reversed,
        o.amount-COALESCE(r.amount,0) AS net_sales,o.commission-COALESCE(r.commission,0) AS net_commission,
        o.amount-o.commission-COALESCE(r.amount,0)+COALESCE(r.commission,0) AS net_share,o.delivery_status,o.demo_payment_ref,o.delivery_method,o.delivery_region,o.delivery_fee,o.delivery_origin,o.amount-o.delivery_fee AS merchandise,CASE WHEN r.order_id IS NOT NULL THEN o.delivery_fee ELSE 0 END AS delivery_refund
        """+joins+where+" ORDER BY o.id DESC LIMIT ?",args+(limit,))]
    delivery=dict(c.execute("""SELECT COALESCE(SUM(o.delivery_fee),0) AS gross,
        COALESCE(SUM(CASE WHEN r.order_id IS NOT NULL THEN o.delivery_fee ELSE 0 END),0) AS refunds
        """+joins+where,args).fetchone())
    delivery["net"]=delivery["gross"]-delivery["refunds"]
    scope="All sellers"
    if uid is not None:
        scope_row=c.execute("SELECT COALESCE(pr.shop,'Seller '||u.id) AS shop FROM users u LEFT JOIN profiles pr ON pr.uid=u.id WHERE u.id=?",(uid,)).fetchone()
        scope=(scope_row["shop"] if scope_row else "Seller")+" #"+str(uid)
    return {"month":month,"period":kind,"start":first,"end":last,"scope":scope,"seller_id":uid,"demo_only":True,"totals":totals,"delivery":delivery,"sellers":sellers,"orders":rows,"limit":limit,"rows_truncated":totals["count"]>limit}

def finance_csv(c,month,uid=None,kind="month"):
    report=finance_report(c,month,uid,True,kind)
    out=io.StringIO(newline=""); w=csv.writer(out)
    w.writerow(["DEMO ONLY - NOT A BANK OR TAX RECORD","Sale month (Mauritius)" if kind=="month" else "Sale "+kind+" (Mauritius)",month,"Refunds attributed to original sale date; processing fees excluded","Period start",report["start"],"Period end",report["end"]])
    w.writerow(["Scope","Individual seller sales" if uid is not None else "All sellers","Order lines",report["totals"]["count"],"Exported lines",len(report["orders"]),"Seller scope",csv_cell(report["scope"])])
    w.writerow(["Gross MUR","Refunds MUR","Original commission MUR","Reversed commission MUR","Net sales MUR","Net VYRO commission MUR","Net seller earnings MUR"])
    t=report["totals"];w.writerow([f"{t[k]/100:.2f}" for k in ("gross","refunds","commission","reversed","net_sales","net_commission","net_share")])
    w.writerow(["Included delivery fees MUR","Refunded delivery fees MUR","Net delivery fees MUR","Commission excludes delivery"])
    w.writerow([f"{report['delivery'][k]/100:.2f}" for k in ("gross","refunds","net")])
    w.writerow([]);w.writerow(["Demo order ID","Sale time MU","Seller ID","Shop","Product","Quantity","Gross MUR","Refunds MUR","Net sales MUR","Original commission MUR","Reversed commission MUR","Net commission MUR","Net seller earnings MUR","Delivery","Demo payment reference","Merchandise MUR","Delivery fee MUR","Refunded delivery fee MUR","Fulfilment method","District"])
    for r in report["orders"]:
        w.writerow([r["id"],datetime.fromtimestamp(r["created_at"],MU_TZ).isoformat(),r["seller"],csv_cell(r["shop"]),csv_cell(r["product"]),r["quantity"],
                    *[f"{r[k]/100:.2f}" for k in ("gross","refunds","net_sales","commission","reversed","net_commission","net_share")],r["delivery_status"],csv_cell(r["demo_payment_ref"] or ""),f"{r['merchandise']/100:.2f}",f"{r['delivery_fee']/100:.2f}",f"{r['delivery_refund']/100:.2f}",r["delivery_method"],r["delivery_region"] or ""])
    return ("text/csv; charset=utf-8",out.getvalue().encode("utf-8-sig"))

def decimal_hundredths(value,maximum,label):
    # Strict decimal string, exact integer hundredths; no floating-point currency.
    require(isinstance(value,str) and re.fullmatch(r"[0-9]{1,8}(?:\.[0-9]{1,2})?",value),label+" must be a non-negative number with up to 2 decimal places.")
    whole,_,fraction=value.partition(".")
    units=int(whole)*100+int((fraction+"00")[:2])
    require(units<=maximum,label+" is above the simulation limit.")
    return units

def finance_estimate(c,d):
    require(d.get("demo_only") is True,"Confirm this is a hypothetical estimate.")
    kind,anchor=d.get("period"),d.get("anchor")
    start,end,first,last=period_bounds(kind,anchor)
    rate=decimal_hundredths(d.get("rate"),10000,"Estimated percentage")
    fixed=decimal_hundredths(d.get("fixed"),1000000,"Fixed fee per payment")
    expenses=decimal_hundredths(d.get("expenses"),9999999900,"Other period expenses")
    # One fee per successful fictional payment, not per item. Fees assumed retained after refunds.
    # All payment methods included uniformly for planning; not an actual fee schedule or a ledger.
    stat=c.execute("""SELECT COUNT(*) AS count,COALESCE(SUM(amount),0) AS gross,
        COALESCE(SUM((amount*?+5000)/10000+?),0) AS fees
        FROM demo_payments WHERE status='simulated_success' AND created_at>=? AND created_at<?""",(rate,fixed,start,end)).fetchone()
    t=finance_report(c,anchor,kind=kind)["totals"]
    return {"demo_only":True,"period":kind,"start":first,"end":last,"rate_bp":rate,"fixed":fixed,"expenses":expenses,
        "payment_count":stat["count"],"payment_gross":stat["gross"],"estimated_fees":stat["fees"],
        "gross":t["gross"],"refunds":t["refunds"],"net_sales":t["net_sales"],"net_commission":t["net_commission"],
        "estimated_result":t["net_commission"]-stat["fees"]-expenses}

def customer_document(c,uid,ref):
    require(isinstance(ref,str) and 1<=len(ref)<=100,"Invalid payment reference.")
    p=c.execute("""SELECT ref,amount,created_at,checkout_id,origin,status,
        (SELECT ref FROM demo_transfers t WHERE t.payment_ref=p.ref) AS transfer_ref
        FROM demo_payments p WHERE ref=? AND buyer=? AND status='simulated_success'""",(ref,uid)).fetchone()
    require(p,"Demo payment not found.",404)
    rows=[dict(r) for r in c.execute("""SELECT o.id,o.product,o.quantity,o.unit_price,o.amount,o.delivery_status,o.original_unit_price,o.promo_code,o.delivery_method,o.delivery_region,o.delivery_fee,o.delivery_origin,
        COALESCE(pr.shop,'Seller '||o.seller) AS shop,o.seller,o.demo_recipient,o.demo_address,o.demo_area,
        COALESCE(r.amount,0) AS refund,r.ref AS refund_ref
        FROM orders o LEFT JOIN profiles pr ON pr.uid=o.seller LEFT JOIN demo_refunds r ON r.order_id=o.id
        WHERE o.demo_payment_ref=? AND o.buyer=? ORDER BY o.id LIMIT 251""",(ref,uid))]
    require(rows,"No demo order lines found.",404)
    require(len(rows)<=250,"Too many order lines to print; use the payment history.",409)
    refund=sum(r["refund"] for r in rows)
    return {"demo_only":True,"payment":dict(p),"orders":rows,"refunds":refund,"net":p["amount"]-refund}

CASE_REASONS={
    "cancellation":("Changed mind","Ordered by mistake","Other demo reason"),
    "return":("Item not as described","Item damaged","Changed mind","Other demo reason"),
    "dispute":("Delivery issue","Item not as described","Other demo reason")
}
def case_for_order(c, oid):
    row=c.execute("""SELECT a.*,r.ref AS refund_ref,r.amount AS refund_amount,r.commission AS reversed_commission
        FROM order_cases a LEFT JOIN demo_refunds r ON r.order_id=a.order_id WHERE a.order_id=?""",(oid,)).fetchone()
    return dict(row) if row else None

def case_payout_hold(c, uid):
    return c.execute("""SELECT COUNT(*) FROM order_cases a JOIN orders o ON o.id=a.order_id
        WHERE o.seller=? AND a.state='open' AND o.delivery_status='delivered'""",(uid,)).fetchone()[0]

def demo_wallet(c, uid):
    sales=dict(c.execute("""SELECT COALESCE(SUM(o.amount-o.commission),0) AS earned,
        COALESCE(SUM(CASE WHEN o.delivery_status='delivered' THEN o.amount-o.commission ELSE 0 END),0) AS delivered
        FROM orders o JOIN demo_payments p ON p.ref=o.demo_payment_ref
        WHERE o.seller=? AND p.status='simulated_success' AND NOT EXISTS(SELECT 1 FROM demo_refunds r WHERE r.order_id=o.id)""",(uid,)).fetchone())
    payout=dict(c.execute("""SELECT COALESCE(SUM(CASE WHEN status='requested' THEN amount ELSE 0 END),0) AS reserved,
        COALESCE(SUM(CASE WHEN status='simulated_completed' THEN amount ELSE 0 END),0) AS completed
        FROM demo_payouts WHERE seller=?""",(uid,)).fetchone())
    reversed_share=c.execute("SELECT COALESCE(SUM(r.amount-r.commission),0) FROM demo_refunds r JOIN orders o ON o.id=r.order_id WHERE o.seller=?",(uid,)).fetchone()[0]
    return {**sales,**payout,"refunded_share":reversed_share,"payout_hold":case_payout_hold(c,uid),"awaiting_delivery":sales["earned"]-sales["delivered"],
            "available":sales["delivered"]-payout["reserved"]-payout["completed"],
            "history":[dict(r) for r in c.execute("SELECT ref,amount,status,created_at,decided_at FROM demo_payouts WHERE seller=? ORDER BY created_at DESC,rowid DESC LIMIT 100",(uid,))]}

LAUNCH_CHECKS=(
    ("business","Business and platform setup","Confirm business registration, responsibilities, accounting and the launch operating model with appropriate advisers."),
    ("policies","Customer policies and privacy","Have real terms, privacy, product rules, consent and consumer support processes reviewed for the launch jurisdiction."),
    ("seller","Seller onboarding and verification","Choose a lawful identity/business verification process and secure handling of required documents. Do not collect them in this preview."),
    ("payments","Approved payment provider","Choose a provider and confirm marketplace settlement, MUR support, onboarding, contracts and refund/payout responsibilities."),
    ("sandbox","Payment sandbox and reconciliation","Verify provider sandbox callbacks, signatures, idempotency, amounts, refunds, settlement and error recovery before any real funds."),
    ("security","Independent security review","Review authentication, permissions, secrets, abuse controls, dependency and infrastructure security, monitoring and incident response."),
    ("storage","Backups and recovery","Test backup and restore on a separate environment, database migrations and rollback planning."),
    ("capacity","Device and capacity testing","Test real devices, networks, media scaling, load, accessibility, failure handling and support staffing."),
    ("mcb_contact","MCB merchant discussion","Record whether MCB has been contacted about VYRO LIVE and the existing SO HIGH FASHION LTD business account. Do not store bank details."),
    ("mcb_model","Marketplace acceptance","Ask MCB whether third-party sellers, marketplace commission, settlement and refunds are supported and what contracts/onboarding are required."),
    ("mcb_sandbox","Sandbox access and documentation","Request provider-authorised test environment, integration documentation and technical contact. Never enter credentials here."),
    ("mcb_checkout","Hosted checkout and callbacks","Plan provider-hosted checkout, authentication of server callbacks, replay protection and amount/currency confirmation. No card data collected."),
    ("mcb_reconcile","Settlement, refunds and reconciliation","Plan sandbox success, decline, duplicate callback, mismatch, refund, reconciliation and settlement tests. No real transfer."),
    ("mcb_approval","Commercial approval and operational sign-off","Record remaining provider approval, commercial terms, support and go-live conditions. Review notes never activate payments."),
    ("mobile_android","Android web app trial","Install from the browser if available. Test camera, microphone, navigation, checkout, notifications in app and background/resume."),
    ("mobile_ios","iPhone web app trial","Test Add to Home Screen, mobile Safari, camera permissions, safe areas, live playback, checkout and recovery."),
    ("mobile_store","Native app store readiness","Plan Android and iOS packages, developer accounts, privacy disclosures, store review, signing and real device testing. No native packages yet."),
    ("delivery_regions","Mauritius and Rodrigues fulfilment","Verify actual courier/collection arrangements, delivery costs, transit time, support and returns for both islands."),
    ("trust_operations","Fraud and customer support operations","Review demo risk signals manually, test cases and appeals, document incident escalation and staffing."),
    ("pilot","Controlled pilot and launch approval","Plan a small authorised pilot, review external approvals, security/load tests and rollback plan before opening to the public.")
)
SUPPORT_CATEGORIES=("Account","Seller access","Demo checkout","Live streaming","Technical issue","Other")
REHEARSAL_CHECKS=("profile","business","delivery","returns","payout")
def active_session(c,uid,session):
    require(c.execute("""SELECT 1 FROM sessions s JOIN users u ON u.id=s.uid
        WHERE u.id=? AND u.suspended=0 AND s.token=? AND s.expires>?""",(uid,session,int(time.time()))).fetchone(),
        "Sign in first",401)

def ticket_detail(c,row):
    result=dict(row)
    result["messages"]=[dict(r) for r in c.execute("SELECT author,message,created_at FROM support_messages WHERE ticket_id=? ORDER BY id",(row["id"],))]
    return result

def support_list(c,uid=None):
    if uid is None:
        rows=c.execute("""SELECT t.*,COALESCE(p.shop,'Account '||t.uid) AS shop
             FROM support_tickets t LEFT JOIN profiles p ON p.uid=t.uid
             ORDER BY CASE t.status WHEN 'open' THEN 0 WHEN 'answered' THEN 1 ELSE 2 END,t.updated_at DESC,t.id DESC LIMIT 100""").fetchall()
    else:
        rows=c.execute("""SELECT id,category,subject,status,created_at,updated_at FROM support_tickets WHERE uid=?
             ORDER BY CASE status WHEN 'open' THEN 0 WHEN 'answered' THEN 1 ELSE 2 END,updated_at DESC,id DESC LIMIT 50""",(uid,)).fetchall()
    return [ticket_detail(c,r) for r in rows]

def launch_snapshot(c):
    recorded={r["key"]:dict(r) for r in c.execute("SELECT * FROM launch_checks")}
    checks=[{"key":key,"title":title,"description":description,**{k:recorded.get(key,{}).get(k,v) for k,v in (("status","not_started"),("note",""),("updated_at",None))}} for key,title,description in LAUNCH_CHECKS]
    rehearsals=[dict(r) for r in c.execute("""SELECT r.*,u.seller_status,u.suspended,COALESCE(p.shop,'Seller '||r.uid) AS shop
        FROM seller_rehearsals r JOIN users u ON u.id=r.uid LEFT JOIN profiles p ON p.uid=r.uid
        ORDER BY CASE WHEN r.status='submitted' THEN 0 ELSE 1 END,r.submitted_at DESC LIMIT 250""")]
    return {"mode":"private_preview","real_payments":False,"launch_enabled":False,"checks":checks,
        "reviewed":sum(x["status"]=="reviewed" for x in checks),
        "support_open":c.execute("SELECT COUNT(*) FROM support_tickets WHERE status='open'").fetchone()[0],
        "seller_submitted":c.execute("SELECT COUNT(*) FROM seller_rehearsals WHERE status='submitted'").fetchone()[0],
        "tickets":support_list(c),"rehearsals":rehearsals}

REPORT_CATEGORIES=("Misleading listing","Fraud concern","Prohibited product","Harassment","Other")
ISLANDS=("Mauritius","Rodrigues")
VERIFY_CHECKS=("identity","business","fulfilment","returns","settlement","conduct")
VERIFY_LABELS={"identity":"Identity review preparation","business":"Business or individual seller status","fulfilment":"Island and fulfilment rehearsal","returns":"Returns and buyer support rehearsal","settlement":"Settlement and payout preparation","conduct":"Product and live conduct review"}
RISK_SIGNALS={
    "declines":"At least 3 simulated payment declines in 7 days",
    "cases":"Open demo order support cases for a seller",
    "reports":"Pending seller reports awaiting owner review",
    "strikes":"At least 2 recorded strikes not overturned",
    "transfers":"Demo bank transfer exceptions in 7 days",
}
def limit_demo_checkout(c,uid,now):
    # Called inside a successful write transaction, after idempotency and cart checks.
    # No account penalty: only slows bursts of new simulated transactions.
    cutoff=now-300
    c.execute("DELETE FROM checkout_bursts WHERE created_at<=?",(cutoff,))
    require(c.execute("SELECT COUNT(*) FROM checkout_bursts WHERE uid=? AND created_at>?",(uid,cutoff)).fetchone()[0]<30,
            "Too many new demo checkout attempts. Wait up to five minutes. Your account remains active.",429)
    c.execute("INSERT INTO checkout_bursts(uid,created_at) VALUES(?,?)",(uid,now))

def verification_profile(c,uid):
    row=c.execute("""SELECT u.island,COALESCE(p.shop,'Seller '||u.id) AS shop,COALESCE(p.bio,'') AS bio
        FROM users u LEFT JOIN profiles p ON p.uid=u.id WHERE u.id=?""",(uid,)).fetchone()
    require(row,"Account not found",404)
    profile=dict(row)
    signature=hashlib.sha256(json.dumps(profile,sort_keys=True,ensure_ascii=False).encode()).hexdigest()
    return profile,signature

def verification_record(c,uid):
    row=c.execute("SELECT * FROM verification_requests WHERE uid=? ORDER BY id DESC LIMIT 1",(uid,)).fetchone()
    if not row:return None
    data=dict(row);_,signature=verification_profile(c,uid)
    data["profile_changed"]=data.pop("profile_signature")!=signature
    return data

def verification_overview(c):
    rows=[dict(r) for r in c.execute("""SELECT v.uid,u.seller_status,u.suspended FROM verification_requests v JOIN users u ON u.id=v.uid
        WHERE v.id=(SELECT MAX(id) FROM verification_requests WHERE uid=v.uid)
        ORDER BY CASE WHEN v.status='submitted' THEN 0 ELSE 1 END,v.id DESC LIMIT 250""")]
    items=[]
    for r in rows:
        item=verification_record(c,r["uid"])
        items.append({**item,**r})
    return {"items":items,"pending":sum(x["status"]=="submitted" and not x["profile_changed"] and not x["suspended"] and x["seller_status"]=="approved" for x in items),
            "demo_only":True,"identity_verified":False,"commercial_enabled":False}

def risk_overview(c,now):
    # Visible signals, not a fraud score or a punishment. Current groups only.
    cutoff=now-7*86400
    queries=(
        ("declines","SELECT buyer AS uid,COUNT(*) AS n,MAX(rowid) AS latest FROM demo_payments WHERE status='simulated_declined' AND created_at>=? GROUP BY buyer HAVING COUNT(*)>=3",(cutoff,)),
        ("cases","SELECT o.seller AS uid,COUNT(*) AS n,MAX(a.order_id) AS latest FROM order_cases a JOIN orders o ON o.id=a.order_id WHERE a.state='open' GROUP BY o.seller",()),
        ("reports","SELECT target AS uid,COUNT(*) AS n,MAX(id) AS latest FROM seller_reports WHERE status='pending' GROUP BY target",()),
        ("strikes","""SELECT m.uid,COUNT(*) AS n,MAX(m.id) AS latest FROM moderation_actions m LEFT JOIN moderation_appeals a ON a.action_id=m.id
          WHERE m.action='strike' AND COALESCE(a.status,'')!='accepted' GROUP BY m.uid HAVING COUNT(*)>=2""",()),
        ("transfers","SELECT buyer AS uid,COUNT(*) AS n,MAX(rowid) AS latest FROM demo_transfers WHERE status='exception' AND decided_at>=? GROUP BY buyer",(cutoff,)),
    )
    items=[]
    for signal,sql,args in queries:
        for row in c.execute(sql,args):
            uid,n,latest=row["uid"],row["n"],row["latest"]
            fingerprint=hashlib.sha256(f"{uid}:{signal}:{n}:{latest}".encode()).hexdigest()
            review=c.execute("SELECT status,note,updated_at FROM risk_reviews WHERE uid=? AND signal=? AND fingerprint=?",(uid,signal,fingerprint)).fetchone()
            profile=c.execute("""SELECT COALESCE(p.shop,'Account '||u.id) AS shop,u.moderation_state,u.island FROM users u LEFT JOIN profiles p ON p.uid=u.id WHERE u.id=?""",(uid,)).fetchone()
            if not profile:continue
            items.append({"uid":uid,"signal":signal,"description":RISK_SIGNALS[signal],"count":n,"fingerprint":fingerprint,
                          **dict(profile),"status":review["status"] if review else "unreviewed","note":review["note"] if review else "",
                          "updated_at":review["updated_at"] if review else None})
    items.sort(key=lambda r:(r["status"]=="reviewed",r["status"]=="follow_up",-r["count"],r["uid"],r["signal"]))
    return {"items":items[:250],"total":len(items),"unreviewed":sum(x["status"]=="unreviewed" for x in items),"follow_up":sum(x["status"]=="follow_up" for x in items),"demo_only":True,"automatic_restrictions":False}

def island_choice(value):
    require(value in ISLANDS,"Select Mauritius or Rodrigues")
    return value
def positive_id(value):
    require(type(value)==int and 0<value<=2**63-1,"Invalid record")
    return value

def moderation_history(c,uid):
    user=c.execute("SELECT moderation_state,suspended FROM users WHERE id=?",(uid,)).fetchone()
    require(user,"Account not found",404)
    rows=[dict(r) for r in c.execute("""SELECT m.id,m.action,m.reason,m.created_at,
        a.status AS appeal_status,a.message AS appeal_message,a.decision_note,a.decided_at
        FROM moderation_actions m LEFT JOIN moderation_appeals a ON a.action_id=m.id
        WHERE m.uid=? ORDER BY m.id DESC LIMIT 100""",(uid,))]
    strikes=c.execute("""SELECT COUNT(*) FROM moderation_actions m
        LEFT JOIN moderation_appeals a ON a.action_id=m.id
        WHERE m.uid=? AND m.action='strike' AND COALESCE(a.status,'')!='accepted'""",(uid,)).fetchone()[0]
    return {"state":user["moderation_state"],"strike_count":strikes,"items":rows}
def moderation_credentials(c,d):
    email=clean(d.get("email"),254).lower()
    password=d.get("password")
    require(isinstance(password,str) and 10<=len(password)<=256,"Enter account email and password")
    limit_auth("moderation-access",email)
    user=c.execute("SELECT id,password,salt FROM users WHERE email=?",(email,)).fetchone()
    # Same error for unknown account and incorrect credentials.
    require(user and hmac.compare_digest(user["password"],digest(password,user["salt"])),"Incorrect email or password",401)
    return user["id"]

def owner_account_decision(c,uid,action,reason,now):
    row=c.execute("SELECT suspended,moderation_state FROM users WHERE id=?",(uid,)).fetchone()
    require(row,"Account not found",404)
    if action in ("warning","strike"):
        require(not row["suspended"],"Restore account before issuing a new warning or strike",409)
    elif action=="suspend":
        require(not row["suspended"],"Account is already restricted",409)
    elif action=="ban":
        require(row["moderation_state"]!="banned","Account already permanently banned",409)
    elif action=="restore":
        require(row["suspended"],"Account is already active",409)
    if action in ("suspend","ban","restore"):
        state={"suspend":"suspended","ban":"banned","restore":"active"}[action]
        c.execute("UPDATE users SET suspended=?,moderation_state=? WHERE id=?",(int(action!="restore"),state,uid))
        if action!="restore":c.execute("DELETE FROM sessions WHERE uid=?",(uid,))
    aid=c.execute("INSERT INTO moderation_actions(uid,action,reason,created_at) VALUES(?,?,?,?)",(uid,action,reason,now)).lastrowid
    account_update(c,uid,"moderation",{"warning":"Owner warning","strike":"Owner strike","suspend":"Account suspended","ban":"Account permanently banned","restore":"Account restored"}[action]+": "+reason,now)
    owner_audit(c,"Account "+action,f"Account #{uid} · decision #{aid} · {reason}")
    return aid

def moderation_overview(c):
    actions=[dict(r) for r in c.execute("""SELECT m.*,COALESCE(p.shop,'Account '||m.uid) AS shop
        FROM moderation_actions m LEFT JOIN profiles p ON p.uid=m.uid ORDER BY m.id DESC LIMIT 150""")]
    appeals=[dict(r) for r in c.execute("""SELECT a.*,m.uid,m.action,m.reason,COALESCE(p.shop,'Account '||m.uid) AS shop
        FROM moderation_appeals a JOIN moderation_actions m ON m.id=a.action_id LEFT JOIN profiles p ON p.uid=m.uid
        ORDER BY CASE WHEN a.status='pending' THEN 0 ELSE 1 END,a.id DESC LIMIT 150""")]
    reports=[dict(r) for r in c.execute("""SELECT r.*,COALESCE(p.shop,'Account '||r.target) AS shop
        FROM seller_reports r LEFT JOIN profiles p ON p.uid=r.target
        ORDER BY CASE WHEN r.status='pending' THEN 0 ELSE 1 END,r.id DESC LIMIT 150""")]
    return {"actions":actions,"appeals":appeals,"reports":reports,
            "pending":c.execute("SELECT (SELECT COUNT(*) FROM seller_reports WHERE status='pending')+(SELECT COUNT(*) FROM moderation_appeals WHERE status='pending')").fetchone()[0]}

BETA_FEATURES=("Installation","Sign-in","Camera and microphone","Live viewing and comments",
               "Product listings","Cart and demo checkout","Order tracking","Other")
BETA_OUTCOMES=("passed","problem")
BETA_MODES=("browser","home_screen","unknown")

def beta_required(c):
    return bool(c.execute("SELECT invite_required FROM beta_settings WHERE id=1").fetchone()[0])

def beta_invite_status(r,now):
    return "used" if r["used_by"] is not None else "revoked" if r["revoked_at"] is not None else "expired" if r["expires_at"]<=now else "available"

def beta_overview(c,now):
    invites=[dict(r) for r in c.execute("""SELECT id,label,intended_role,created_at,expires_at,used_by,used_at,revoked_at
        FROM beta_invites ORDER BY CASE WHEN used_by IS NULL AND revoked_at IS NULL AND expires_at>? THEN 0 ELSE 1 END,id DESC LIMIT 250""",(now,))]
    for r in invites:r["status"]=beta_invite_status(r,now)
    feedback=[dict(r) for r in c.execute("""SELECT f.*,COALESCE(i.label,'Existing / non-invited tester') AS tester_label
        FROM beta_feedback f LEFT JOIN beta_invites i ON i.used_by=f.uid
        ORDER BY f.reviewed_at IS NOT NULL,f.id DESC LIMIT 250""")]
    return {"invite_required":beta_required(c),"active_invites":c.execute("""SELECT COUNT(*) FROM beta_invites
        WHERE used_by IS NULL AND revoked_at IS NULL AND expires_at>?""",(now,)).fetchone()[0],
        "joined":c.execute("SELECT COUNT(*) FROM beta_invites WHERE used_by IS NOT NULL").fetchone()[0],
        "pending_feedback":c.execute("SELECT COUNT(*) FROM beta_feedback WHERE reviewed_at IS NULL").fetchone()[0],
        "invites":invites,"feedback":feedback,"demo_only":True}

def route(path, post, d, session, device="Browser"):
    session=session_digest(session)
    with db() as c:
        now=int(time.time())
        u=c.execute("SELECT s.uid FROM sessions s JOIN users u ON u.id=s.uid WHERE s.token=? AND s.expires>? AND u.suspended=0",(session,now)).fetchone()
        uid=u["uid"] if u else 0
        if path=="/api/beta/status" and not post:
            return {"invite_required":beta_required(c),"demo_only":True}
        if path in ("/api/register","/api/login") and post:
            email=clean(d.get("email"),254).lower(); password=d.get("password")
            require("@" in email and not any(x.isspace() for x in email),"Enter a valid email address")
            require(isinstance(password,str) and 10<=len(password)<=256,"Use a password of at least 10 characters")
            limit_auth("register" if path.endswith("register") else "login",email)
            c.execute("BEGIN IMMEDIATE")
            if path.endswith("register"):
                require(not c.execute("SELECT id FROM users WHERE email=?",(email,)).fetchone(),"Account already exists. Sign in instead.")
                invite=None
                code=d.get("invite_code","")
                require(isinstance(code,str) and len(code)<=100,"Invalid invitation code")
                code=code.strip()
                if beta_required(c) or code:
                    require(re.fullmatch(r"[A-Za-z0-9_-]{32}",code),"A valid private beta invitation is required.",403)
                    require(d.get("demo_only") is True,"Confirm fictional private test details only.")
                    invite=c.execute("SELECT * FROM beta_invites WHERE code_hash=?",(hashlib.sha256(code.encode()).hexdigest(),)).fetchone()
                    require(invite and beta_invite_status(invite,now)=="available","Invitation unavailable, expired or already used. Ask the owner for a new one.",403)
                salt=secrets.token_hex(16)
                new_uid=c.execute("INSERT INTO users(email,password,salt) VALUES(?,?,?)",(email,digest(password,salt),salt)).lastrowid
                if invite:
                    c.execute("UPDATE beta_invites SET used_by=?,used_at=? WHERE id=?",(new_uid,now,invite["id"]))
            user=c.execute("SELECT * FROM users WHERE email=?",(email,)).fetchone()
            require(user and hmac.compare_digest(user["password"],digest(password,user["salt"])),"Incorrect email or password",401)
            require(not user["suspended"],"This account is "+("permanently banned" if user["moderation_state"]=="banned" else "suspended")+". Open Account decisions & appeals below sign-in.",403)
            token=secrets.token_urlsafe(32)
            c.execute("DELETE FROM sessions WHERE expires<=?",(now,))
            c.execute("INSERT INTO sessions(token,uid,expires,created_at,device) VALUES(?,?,?,?,?)",(session_digest(token),user["id"],now+86400,now,device))
            account_update(c,user["id"],"security","New account sign-in on "+device+".",now)
            return {"token":token}
        if path in ("/api/moderation/access","/api/moderation/appeal") and post:
            target=moderation_credentials(c,d)
            if path.endswith("/access"):
                return moderation_history(c,target)
            action_id=positive_id(d.get("action_id"))
            message=clean(d.get("message"),800,10)
            require(d.get("demo_only") is True,"Confirm fictional test details only")
            c.execute("BEGIN IMMEDIATE")
            row=c.execute("SELECT id FROM moderation_actions WHERE id=? AND uid=? AND action!='restore'",(action_id,target)).fetchone()
            require(row,"Decision unavailable",404)
            require(not c.execute("SELECT id FROM moderation_appeals WHERE action_id=?",(action_id,)).fetchone(),"An appeal already exists for this decision",409)
            require(c.execute("""SELECT COUNT(*) FROM moderation_appeals a JOIN moderation_actions m ON m.id=a.action_id
                WHERE m.uid=? AND a.created_at>?""",(target,now-86400)).fetchone()[0]<10,"Daily appeal limit reached",429)
            c.execute("INSERT INTO moderation_appeals(action_id,message,created_at) VALUES(?,?,?)",(action_id,message,now))
            return moderation_history(c,target)
        if path=="/api/recovery/reset" and post:
            email=clean(d.get("email"),254).lower()
            code=clean(d.get("code"),128); password=d.get("password")
            require(isinstance(password,str) and 10<=len(password)<=256,"Use a new password of at least 10 characters")
            limit_auth("recovery-reset",email)
            c.execute("BEGIN IMMEDIATE")
            user=c.execute("SELECT id,recovery_hash,suspended FROM users WHERE email=?",(email,)).fetchone()
            hashed=hashlib.sha256(code.encode()).hexdigest()
            require(user and not user["suspended"] and user["recovery_hash"] and hmac.compare_digest(user["recovery_hash"],hashed),
                    "Invalid email or recovery code",401)
            salt=secrets.token_hex(16)
            c.execute("UPDATE users SET password=?,salt=?,recovery_hash=NULL WHERE id=?",(digest(password,salt),salt,user["id"]))
            c.execute("DELETE FROM sessions WHERE uid=?",(user["id"],))
            account_update(c,user["id"],"security","Password reset with recovery code. Previous sessions signed out.",now)
            c.commit()
            close_moderated_rooms(user=user["id"])
            return {"ok":True}
        if path=="/api/products" and not post: return product_list(c,uid)
        if path=="/api/catalogue/search" and post:
            q=clean(d.get("q",""),120,0);cat=d.get("category") or None
            if cat is not None:category(cat)
            sort=d.get("sort","newest");feed=d.get("feed","all");stock=d.get("stock",False);page=d.get("page",0)
            require(sort in ("newest","price_asc","price_desc","popular") and feed in ("all","liked","following") and type(stock)==bool and type(page)==int and 0<=page<=500,"Invalid catalogue filter")
            lo=d.get("minimum");hi=d.get("maximum")
            require(all(x is None or type(x)==int and 0<=x<=100000000 for x in (lo,hi)) and (lo is None or hi is None or lo<=hi),"Invalid price range")
            island=d.get("island") or None
            if island is not None:island_choice(island)
            results=product_list(c,uid,cat=cat,catalogue=dict(q=q,sort=sort,feed=feed,stock=stock,page=page,minimum=lo,maximum=hi,island=island))
            return {"items":results[:24],"page":page,"has_more":len(results)>24 and page<500}
        if path.startswith("/api/gallery/") and not post:
            parts=path.split("/")
            require(len(parts)==5 and all(x.isdecimal() and len(x)<=18 for x in parts[-2:]),"Photo unavailable",404)
            pid,slot=map(int,parts[-2:])
            require(2<=slot<=4,"Photo unavailable",404)
            img=c.execute("SELECT g.jpeg FROM gallery_photos g JOIN products p ON p.id=g.pid JOIN users u ON u.id=p.uid WHERE g.pid=? AND g.slot=? AND p.hidden=0 AND p.paused=0 AND u.suspended=0 AND u.seller_status='approved'",(pid,slot)).fetchone()
            require(img,"Photo unavailable",404)
            return ("image/jpeg",img["jpeg"])
        if path=="/api/growth" and not post:
            return {"products":product_list(c,uid,featured=True)[:12],
                    "shops":[public_shop(c,uid,r["id"]) for r in c.execute("SELECT id FROM users WHERE featured=1 AND suspended=0 AND seller_status='approved' ORDER BY id DESC LIMIT 12")],
                    "events":event_list(c,now)[:12]}
        if path=="/api/events" and not post: return event_list(c,now)
        if path.startswith("/api/event/") and not post:
            event_id=path.rsplit("/",1)[-1]
            require(event_id.isdecimal() and len(event_id)<=18,"Event unavailable",404)
            events=event_list(c,now,event_id=int(event_id));require(events,"Event unavailable or ended",404)
            return events[0]
        if path.startswith("/api/product/") and not post and path.rsplit("/",1)[-1].isdecimal():
            pid=path.rsplit("/",1)[-1];require(len(pid)<=18,"Product unavailable",404)
            rows=product_list(c,uid,ids=[int(pid)]);require(rows,"Product unavailable",404)
            return rows[0]
        if path.startswith("/api/category/") and not post:
            index=path.rsplit("/",1)[-1]
            require(index.isdecimal() and len(index)<=2 and int(index)<len(CATEGORIES),"Category not found",404)
            return product_list(c,uid,cat=CATEGORIES[int(index)])
        if path=="/api/shops" and not post:
            return [public_shop(c,uid,r["id"]) for r in c.execute("SELECT id FROM users WHERE suspended=0 AND seller_status='approved' ORDER BY id DESC LIMIT 100")]
        if path.startswith("/api/shop/") and not post:
            seller=int(path.rsplit("/",1)[-1])
            return {"shop":public_shop(c,uid,seller),"products":product_list(c,uid,only=seller,public=True),"reviews":seller_reviews(c,seller)}
        if path.startswith("/api/seller-reviews/") and not post:
            seller=int(path.rsplit("/",1)[-1])
            return seller_reviews(c,seller)
        if path.startswith("/api/photo/") and not post:
            pid=path.rsplit("/",1)[1]; require(pid.isdecimal(),"Not found",404)
            img=c.execute("SELECT ph.jpeg FROM photos ph JOIN products p ON p.id=ph.pid JOIN users u ON u.id=p.uid WHERE ph.pid=? AND p.hidden=0 AND p.paused=0 AND u.suspended=0 AND u.seller_status='approved'",(pid,)).fetchone()
            require(img,"Image not found",404)
            return ("image/jpeg",img["jpeg"])
        require(uid,"Sign in first",401)
        if path=="/api/beta/feedback" and not post:
            return {"items":[dict(r) for r in c.execute("SELECT id,device,app_mode,feature,outcome,note,created_at,reviewed_at FROM beta_feedback WHERE uid=? ORDER BY id DESC LIMIT 30",(uid,))]}
        if path=="/api/beta/feedback" and post:
            feature=d.get("feature");outcome=d.get("outcome");mode=d.get("app_mode")
            require(feature in BETA_FEATURES and outcome in BETA_OUTCOMES and mode in BETA_MODES,"Choose a valid test result.")
            require(d.get("demo_only") is True,"Confirm no personal or payment details.")
            note=clean(d.get("note",""),400,5 if outcome=="problem" else 0)
            c.execute("BEGIN IMMEDIATE");active_session(c,uid,session)
            require(c.execute("SELECT COUNT(*) FROM beta_feedback WHERE uid=? AND created_at>?",(uid,now-86400)).fetchone()[0]<20,"Daily feedback limit reached.",429)
            fid=c.execute("INSERT INTO beta_feedback(uid,device,app_mode,feature,outcome,note,created_at) VALUES(?,?,?,?,?,?,?)",
                (uid,device,mode,feature,outcome,note,now)).lastrowid
            return {"id":fid}
        if path=="/api/moderation/history" and not post:
            return moderation_history(c,uid)
        if path=="/api/moderation/report" and post:
            target=positive_id(d.get("target"));cat=d.get("category");note=clean(d.get("note"),600,10)
            require(cat in REPORT_CATEGORIES and d.get("demo_only") is True,"Choose a reason and confirm fictional test details")
            require(target!=uid,"You cannot report your own account")
            c.execute("BEGIN IMMEDIATE");active_session(c,uid,session)
            require(c.execute("SELECT id FROM users WHERE id=? AND suspended=0 AND seller_status='approved'",(target,)).fetchone(),"Seller unavailable",404)
            require(not c.execute("SELECT id FROM seller_reports WHERE reporter=? AND target=? AND status='pending'",(uid,target)).fetchone(),"A report is already awaiting review",409)
            require(c.execute("SELECT COUNT(*) FROM seller_reports WHERE reporter=? AND created_at>?",(uid,now-86400)).fetchone()[0]<5,"Daily report limit reached",429)
            rid=c.execute("INSERT INTO seller_reports(reporter,target,category,note,created_at) VALUES(?,?,?,?,?)",(uid,target,cat,note,now)).lastrowid
            return {"id":rid,"status":"pending"}

        if path=="/api/delivery-rates" and not post:
            return {"demo_only":True,"rates":delivery_rates(c)}
        if path=="/api/saved" and not post:
            return {"products":product_list(c,uid,saved=True),
              "shops":[public_shop(c,uid,r["seller"]) for r in c.execute("SELECT f.seller FROM follows f JOIN users u ON u.id=f.seller WHERE f.uid=? AND u.suspended=0 AND u.seller_status='approved' ORDER BY f.seller DESC LIMIT 100",(uid,))]}
        if path=="/api/seller/growth" and not post:
            approved_seller(c,uid)
            return {"events":event_list(c,now,seller=uid),
                    "promos":[dict(r) for r in c.execute("SELECT code,percent,expires_at,active,created_at,(SELECT COUNT(*) FROM orders WHERE promo_code=demo_promos.code) AS uses FROM demo_promos WHERE seller=? ORDER BY created_at DESC LIMIT 100",(uid,))]}
        if path=="/api/seller/event" and post:
            c.execute("BEGIN IMMEDIATE");active_session(c,uid,session);approved_seller(c,uid)
            title=clean(d.get("title"),100,3);start=mu_future(d.get("start_at"),now);pid=d.get("product")
            require(pid is None or (type(pid)==int and c.execute("SELECT id FROM products WHERE id=? AND uid=? AND hidden=0 AND paused=0",(pid,uid)).fetchone()),"Choose your own visible listing.")
            require(c.execute("SELECT COUNT(*) FROM scheduled_events WHERE seller=? AND cancelled=0 AND start_at>=?",(uid,now)).fetchone()[0]<20,"Upcoming show limit reached.",409)
            require(c.execute("SELECT COUNT(*) FROM scheduled_events WHERE seller=? AND created_at>=?",(uid,now-86400)).fetchone()[0]<30,"Daily show announcement limit reached.",429)
            event=c.execute("INSERT INTO scheduled_events(seller,title,start_at,product,created_at) VALUES(?,?,?,?,?)",(uid,title,start,pid,now)).lastrowid
            return {"id":event}
        if path=="/api/seller/event/cancel" and post:
            c.execute("BEGIN IMMEDIATE");active_session(c,uid,session);approved_seller(c,uid)
            eid=d.get("id");require(type(eid)==int and 0<eid<=2**63-1,"Invalid show")
            require(c.execute("UPDATE scheduled_events SET cancelled=1 WHERE id=? AND seller=?",(eid,uid)).rowcount,"Show unavailable",404)
            return {"ok":True}
        if path=="/api/seller/promo" and post:
            code=promo_code(d.get("code"));percent=d.get("percent");expires=mu_future(d.get("expires_at"),now)
            require(type(percent)==int and 1<=percent<=50,"Choose a discount of 1–50%.")
            c.execute("BEGIN IMMEDIATE");active_session(c,uid,session);approved_seller(c,uid)
            require(c.execute("SELECT COUNT(*) FROM demo_promos WHERE seller=? AND active=1 AND expires_at>?",(uid,now)).fetchone()[0]<20,"Active code limit reached.",409)
            require(c.execute("SELECT COUNT(*) FROM demo_promos WHERE seller=? AND created_at>=?",(uid,now-86400)).fetchone()[0]<30,"Daily code limit reached.",429)
            require(not c.execute("SELECT 1 FROM demo_promos WHERE code=?",(code,)).fetchone(),"Code already used. Choose another unique code.",409)
            c.execute("INSERT INTO demo_promos(code,seller,percent,expires_at,created_at) VALUES(?,?,?,?,?)",(code,uid,percent,expires,now))
            return {"code":code}
        if path=="/api/seller/promo/disable" and post:
            code=promo_code(d.get("code"))
            c.execute("BEGIN IMMEDIATE");active_session(c,uid,session);approved_seller(c,uid)
            require(c.execute("UPDATE demo_promos SET active=0 WHERE code=? AND seller=?",(code,uid)).rowcount,"Code unavailable",404)
            return {"ok":True}
        if path=="/api/promo/preview" and post:
            code=promo_code(d.get("code"));lines=cart_lines(d.get("items"))
            c.execute("BEGIN");verified=validate_cart(c,uid,lines)
            discounted,discount=apply_promo(c,verified,code,now)
            return {"code":code,"discount":discount,"amount":sum(p["price"]*qty for p,qty in discounted)}
        if path=="/api/support" and not post:
            return {"items":support_list(c,uid)}
        if path=="/api/support" and post:
            support_category=d.get("category")
            require(support_category in SUPPORT_CATEGORIES and d.get("demo_only") is True,"Choose a category and confirm fictional test details")
            subject=clean(d.get("subject"),100,3);message=clean(d.get("message"),800,3)
            c.execute("BEGIN IMMEDIATE");active_session(c,uid,session)
            require(c.execute("SELECT COUNT(*) FROM support_tickets WHERE uid=? AND status!='closed'",(uid,)).fetchone()[0]<10,"Close existing tickets with the owner before opening more",409)
            require(c.execute("SELECT COUNT(*) FROM support_tickets WHERE uid=? AND created_at>?",(uid,now-86400)).fetchone()[0]<10,"Daily demo ticket limit reached",429)
            tid=c.execute("INSERT INTO support_tickets(uid,category,subject,status,created_at,updated_at) VALUES(?,?,?,'open',?,?)",(uid,support_category,subject,now,now)).lastrowid
            c.execute("INSERT INTO support_messages(ticket_id,author,message,created_at) VALUES(?,'customer',?,?)",(tid,message,now))
            return {"id":tid}
        if path=="/api/support/reply" and post:
            tid=d.get("id"); require(type(tid)==int and tid>0 and d.get("demo_only") is True,"Invalid demo ticket reply")
            message=clean(d.get("message"),800,3)
            c.execute("BEGIN IMMEDIATE");active_session(c,uid,session)
            row=c.execute("SELECT status FROM support_tickets WHERE id=? AND uid=?",(tid,uid)).fetchone()
            require(row,"Ticket not found",404);require(row["status"]=="answered","Wait for an owner response or open a new ticket after closure",409)
            require(c.execute("SELECT COUNT(*) FROM support_messages WHERE ticket_id=?",(tid,)).fetchone()[0]<19,"Message limit reached. Open a new ticket if needed.",409)
            c.execute("INSERT INTO support_messages(ticket_id,author,message,created_at) VALUES(?,'customer',?,?)",(tid,message,now))
            c.execute("UPDATE support_tickets SET status='open',updated_at=? WHERE id=?",(now,tid))
            return {"ok":True}
        if path=="/api/seller/verification" and not post:
            approved_seller(c,uid)
            return {"request":verification_record(c,uid),"identity_verified":False,"commercial_enabled":False}
        if path=="/api/seller/verification" and post:
            kind=d.get("merchant_type");checks=d.get("checks")
            require(kind in ("individual","business") and isinstance(checks,list) and all(isinstance(k,str) for k in checks) and sorted(checks)==sorted(VERIFY_CHECKS) and d.get("demo_only") is True,
                    "Confirm all six fictional verification preparation items")
            c.execute("BEGIN IMMEDIATE");active_session(c,uid,session);approved_seller(c,uid)
            profile,signature=verification_profile(c,uid)
            prior=verification_record(c,uid)
            if prior and not prior["profile_changed"] and prior["status"]=="submitted" and prior["merchant_type"]==kind:return {"ok":True,"id":prior["id"]}
            require(not prior or prior["profile_changed"] or prior["status"]=="changes_requested","A current verification rehearsal already exists",409)
            require(c.execute("SELECT COUNT(*) FROM verification_requests WHERE uid=? AND submitted_at>=?",(uid,now-86400)).fetchone()[0]<10,"Daily rehearsal limit reached",429)
            rid=c.execute("INSERT INTO verification_requests(uid,merchant_type,shop,island,profile_signature,status,submitted_at) VALUES(?,?,?,?,?,'submitted',?)",(uid,kind,profile["shop"],profile["island"],signature,now)).lastrowid
            account_update(c,uid,"verification","Fictional verification preparation submitted for owner review. No real identity verified.",now)
            return {"ok":True,"id":rid}
        if path=="/api/seller/rehearsal" and not post:
            approved_seller(c,uid)
            row=c.execute("SELECT merchant_type,status,submitted_at,decided_at,note FROM seller_rehearsals WHERE uid=?",(uid,)).fetchone()
            return {"rehearsal":dict(row) if row else None}
        if path=="/api/seller/rehearsal" and post:
            kind=d.get("merchant_type"); checks=d.get("checks")
            require(kind in ("individual","business") and isinstance(checks,list) and all(isinstance(k,str) for k in checks) and sorted(checks)==sorted(REHEARSAL_CHECKS) and d.get("demo_only") is True,
                    "Complete every fictional rehearsal check")
            c.execute("BEGIN IMMEDIATE");active_session(c,uid,session);approved_seller(c,uid)
            prior=c.execute("SELECT merchant_type,status FROM seller_rehearsals WHERE uid=?",(uid,)).fetchone()
            if prior and prior["status"]=="submitted" and prior["merchant_type"]==kind:return {"ok":True}
            require(not prior or prior["status"]=="changes_requested","Rehearsal already submitted or reviewed",409)
            c.execute("""INSERT INTO seller_rehearsals(uid,merchant_type,status,submitted_at,decided_at,note)
                VALUES(?,?,'submitted',?,NULL,'') ON CONFLICT(uid) DO UPDATE SET merchant_type=excluded.merchant_type,status='submitted',submitted_at=excluded.submitted_at,decided_at=NULL,note=''""",(uid,kind,now))
            account_update(c,uid,"rehearsal","Fictional seller readiness checklist submitted. Awaiting owner review.",now)
            return {"ok":True}
        if path=="/api/logout" and post:
            c.execute("DELETE FROM sessions WHERE token=?",(session,)); return {"ok":True}
        if path=="/api/security/sessions" and not post:
            items=[dict(r) for r in c.execute("""SELECT device,created_at,expires,token=? AS current
                FROM sessions WHERE uid=? AND expires>? ORDER BY current DESC,expires DESC LIMIT 100""",(session,uid,now))]
            count=c.execute("SELECT COUNT(*) FROM sessions WHERE uid=? AND expires>?",(uid,now)).fetchone()[0]
            return {"items":items,"count":count}
        if path in ("/api/security/password","/api/security/revoke-others") and post:
            password=d.get("password")
            require(isinstance(password,str) and 10<=len(password)<=256,"Enter your current password")
            change=path.endswith("/password")
            new=d.get("new_password")
            if change:
                require(isinstance(new,str) and 12<=len(new)<=256 and new!=password,
                        "Use a different new password of 12–256 characters")
            limit_auth("security-change",str(uid))
            c.execute("BEGIN IMMEDIATE")
            user=c.execute("""SELECT u.password,u.salt FROM users u JOIN sessions s ON s.uid=u.id
                WHERE u.id=? AND u.suspended=0 AND s.token=? AND s.expires>?""",(uid,session,int(time.time()))).fetchone()
            require(user and hmac.compare_digest(user["password"],digest(password,user["salt"])),"Incorrect current password",401)
            if change:
                salt=secrets.token_hex(16)
                c.execute("UPDATE users SET password=?,salt=?,recovery_hash=NULL WHERE id=?",(digest(new,salt),salt,uid))
                c.execute("DELETE FROM sessions WHERE uid=?",(uid,))
                account_update(c,uid,"security","Password changed. All sessions and the old recovery code revoked.",now)
            else:
                count=c.execute("DELETE FROM sessions WHERE uid=? AND token<>? AND expires>?",(uid,session,now)).rowcount
                if count:
                    account_update(c,uid,"security","Other account sessions signed out.",now)
                else:
                    return {"ok":True,"revoked":0}
            c.commit()
            # Signaling is account-scoped: end all account live activity when revoking sessions.
            close_moderated_rooms(user=uid)
            return {"ok":True} if change else {"ok":True,"revoked":count}
        if path=="/api/account-updates" and not post:
            rows=[dict(r) for r in c.execute("SELECT id,kind,message,created_at,read_at FROM account_updates WHERE uid=? ORDER BY id DESC LIMIT 50",(uid,))]
            unread=c.execute("SELECT COUNT(*) FROM account_updates WHERE uid=? AND read_at IS NULL",(uid,)).fetchone()[0]
            return {"items":rows,"unread":unread}
        if path=="/api/account-updates/read" and post:
            n=d.get("id"); through=d.get("through")
            require((type(n)==int and n>0 and through is None) or (n is None and type(through)==int and through>0),"Invalid update")
            if n is not None:
                require(c.execute("SELECT id FROM account_updates WHERE id=? AND uid=?",(n,uid)).fetchone(),"Update unavailable",404)
                c.execute("UPDATE account_updates SET read_at=COALESCE(read_at,?) WHERE id=? AND uid=?",(now,n,uid))
            else:
                c.execute("UPDATE account_updates SET read_at=COALESCE(read_at,?) WHERE uid=? AND id<=?",(now,uid,through))
            return {"ok":True}
        if path=="/api/me" and not post:
            user=c.execute("SELECT email,seller_status,seller_reviewed,island,moderation_state,recovery_hash IS NOT NULL AS recovery_ready FROM users WHERE id=?",(uid,)).fetchone()
            profile=c.execute("SELECT shop,bio,display_name FROM profiles WHERE uid=?",(uid,)).fetchone()
            return {"id":uid,**dict(user),"shop":profile["shop"] if profile else shop_name(c,uid),"bio":profile["bio"] if profile else "","display_name":profile["display_name"] if profile else ""}
        if path=="/api/seller/apply" and post:
            shop=clean(d.get("shop"),60);bio=clean(d.get("bio",""),240,0)
            require(d.get("demo_only") is True,"Confirm this is a demo seller application")
            c.execute("BEGIN IMMEDIATE")
            current=c.execute("SELECT seller_status FROM users WHERE id=? AND suspended=0",(uid,)).fetchone()
            require(current and current["seller_status"] in ("none","rejected"),"An application is already pending or selling access is restricted",409)
            c.execute("INSERT INTO profiles(uid,shop,bio) VALUES(?,?,?) ON CONFLICT(uid) DO UPDATE SET shop=excluded.shop,bio=excluded.bio",(uid,shop,bio))
            island=island_choice(d.get("island","Mauritius"))
            c.execute("UPDATE users SET seller_status='pending',seller_reviewed=0,seller_requested_at=?,seller_decided_at=NULL,island=? WHERE id=?",(now,island,uid))
            account_update(c,uid,"seller","Seller application submitted. Awaiting owner decision.",now)
            return {"ok":True}
        if path=="/api/recovery/create" and post:
            password=d.get("password")
            require(isinstance(password,str) and 10<=len(password)<=256,"Enter your current password")
            limit_auth("recovery-create",str(uid))
            c.execute("BEGIN IMMEDIATE")
            user=c.execute("SELECT u.password,u.salt FROM users u JOIN sessions s ON s.uid=u.id WHERE u.id=? AND u.suspended=0 AND s.token=? AND s.expires>?",(uid,session,now)).fetchone()
            require(user and hmac.compare_digest(user["password"],digest(password,user["salt"])),"Incorrect current password",401)
            code=secrets.token_urlsafe(24)
            c.execute("UPDATE users SET recovery_hash=? WHERE id=?",(hashlib.sha256(code.encode()).hexdigest(),uid))
            account_update(c,uid,"security","A new recovery code was generated. The previous code is no longer valid.",now)
            return {"code":code}
        if path=="/api/profile" and post:
            c.execute("BEGIN IMMEDIATE")
            active_session(c,uid,session);approved_seller(c,uid)
            shop=clean(d.get("shop"),60); bio=clean(d.get("bio",""),240,0)
            old=c.execute("SELECT shop,bio FROM profiles WHERE uid=?",(uid,)).fetchone()
            old_island=c.execute("SELECT island FROM users WHERE id=?",(uid,)).fetchone()["island"]
            island=island_choice(d.get("island",old_island))
            c.execute("UPDATE users SET island=? WHERE id=?",(island,uid))
            if not old or old["shop"]!=shop or old["bio"]!=bio or old_island!=island:
                c.execute("UPDATE users SET seller_reviewed=0 WHERE id=?",(uid,))
            c.execute("INSERT INTO profiles(uid,shop,bio) VALUES(?,?,?) ON CONFLICT(uid) DO UPDATE SET shop=excluded.shop,bio=excluded.bio",(uid,shop,bio))
            return {"ok":True}
        if path=="/api/display-name" and post:
            display_name=clean(d.get("display_name",""),60,0)
            c.execute("INSERT INTO profiles(uid,shop,bio,display_name) VALUES(?,?,?,?) ON CONFLICT(uid) DO UPDATE SET display_name=excluded.display_name",(uid,shop_name(c,uid),"",display_name))
            return {"ok":True}
        if path=="/api/ice" and not post: return ice_config(uid)
        if path.startswith("/api/live/"): return live(path[10:],post,d,uid)
        if path=="/api/mine" and not post: return product_list(c,uid,uid)
        if path=="/api/seller-dashboard" and not post: return seller_dashboard(c,uid,now)
        if path=="/api/payments" and not post:
            return demo_payment_history(c,uid)
        if path=="/api/wallet" and not post:
            c.execute("BEGIN")
            return demo_wallet(c,uid)
        if path=="/api/payout/request" and post:
            key=clean(d.get("key"),64,16)
            require(re.fullmatch(r"[0-9a-f-]+",key),"Invalid payout request key")
            amount=d.get("amount")
            require(type(amount)==int and 0<amount<=10**14 and d.get("demo_only") is True,"Confirm a valid simulated payout amount")
            c.execute("BEGIN IMMEDIATE")
            require(c.execute("SELECT id FROM users WHERE id=? AND suspended=0",(uid,)).fetchone(),"Account unavailable",403)
            prior=c.execute("SELECT ref,amount,status FROM demo_payouts WHERE seller=? AND request_key=?",(uid,key)).fetchone()
            if prior:
                require(prior["amount"]==amount,"Payout request key already used with another amount",409)
                return dict(prior)
            wallet=demo_wallet(c,uid)
            require(not wallet["payout_hold"],"Resolve open delivered-order cases before requesting a demo payout",409)
            require(wallet["reserved"]==0,"A demo payout request is already pending",409)
            require(amount<=wallet["available"],"Amount exceeds available delivered demo earnings",409)
            ref=demo_ref("P-D-")
            c.execute("INSERT INTO demo_payouts(ref,seller,request_key,amount,status,created_at) VALUES(?,?,?,?,'requested',?)",(ref,uid,key,amount,now))
            account_update(c,uid,"payout","Demo payout requested. Awaiting owner decision.",now)
            return {"ref":ref,"amount":amount,"status":"requested"}
        if path=="/api/notifications" and not post:
            rows=[dict(r) for r in c.execute("""SELECT n.id,n.order_id,n.event,n.created_at,n.read_at,o.product,o.delivery_method
                FROM notifications n JOIN orders o ON o.id=n.order_id WHERE n.uid=? ORDER BY n.id DESC LIMIT 50""",(uid,))]
            unread=c.execute("SELECT COUNT(*) FROM notifications WHERE uid=? AND read_at IS NULL",(uid,)).fetchone()[0]
            return {"items":rows,"unread":unread}
        if path=="/api/notifications/read" and post:
            n=d.get("id"); through=d.get("through")
            require((type(n)==int and n>0 and through is None) or (n is None and type(through)==int and through>0),"Invalid notification")
            if n is not None:
                require(c.execute("SELECT id FROM notifications WHERE id=? AND uid=?",(n,uid)).fetchone(),"Notification unavailable",404)
                c.execute("UPDATE notifications SET read_at=COALESCE(read_at,?) WHERE id=? AND uid=?",(now,n,uid))
            else:
                c.execute("UPDATE notifications SET read_at=COALESCE(read_at,?) WHERE id<=? AND uid=?",(now,through,uid))
            return {"ok":True}
        if path=="/api/review" and post:
            oid=d.get("order_id"); rating=d.get("rating")
            require(type(oid)==int and type(rating)==int and 1<=rating<=5,"Choose a rating from 1 to 5")
            comment=clean(d.get("comment",""),400,0)
            c.execute("BEGIN IMMEDIATE")
            require(c.execute("SELECT id FROM users WHERE id=? AND suspended=0",(uid,)).fetchone(),"Account unavailable",403)
            order=c.execute("SELECT seller,buyer,delivery_status FROM orders WHERE id=? AND buyer=?",(oid,uid)).fetchone()
            require(order and order["seller"]!=uid,"Purchase not found",404)
            require(order["delivery_status"]=="delivered","Only delivered demo orders can be reviewed",409)
            c.execute("""INSERT INTO reviews(order_id,seller,rating,comment,created_at,updated_at) VALUES(?,?,?,?,?,?)
                ON CONFLICT(order_id) DO UPDATE SET rating=excluded.rating,comment=excluded.comment,updated_at=excluded.updated_at""",
                (oid,order["seller"],rating,comment,now,now))
            return {"ok":True}
        if path in ("/api/product/variants","/api/product/gallery") and post:
            pid=d.get("id");rev=d.get("revision")
            require(type(pid)==int and type(rev)==int,"Invalid listing")
            c.execute("BEGIN IMMEDIATE");active_session(c,uid,session);approved_seller(c,uid)
            p=c.execute("SELECT * FROM products WHERE id=? AND uid=?",(pid,uid)).fetchone()
            require(p,"Your listing was not found",404)
            require(p["revision"]==rev,"Inventory changed. Refresh Studio and reopen this listing.",409)
            if path.endswith("/gallery"):
                slot=d.get("slot");mode=d.get("mode")
                require(type(slot)==int and 2<=slot<=4 and mode in ("replace","remove"),"Choose a gallery slot")
                if mode=="remove":c.execute("DELETE FROM gallery_photos WHERE pid=? AND slot=?",(pid,slot))
                else:
                    raw=decode_photo(d.get("photo"))
                    c.execute("INSERT INTO gallery_photos(pid,slot,jpeg) VALUES(?,?,?) ON CONFLICT(pid,slot) DO UPDATE SET jpeg=excluded.jpeg",(pid,slot,raw))
                c.execute("UPDATE products SET revision=revision+1 WHERE id=?",(pid,))
                return {"ok":True,"revision":rev+1}
            items=d.get("variants")
            require(isinstance(items,list) and len(items)<=40,"Use up to 40 size / colour variations")
            existing=c.execute("SELECT * FROM product_variants WHERE pid=?",(pid,)).fetchall()
            old={(r["size"].casefold(),r["colour"].casefold()):r for r in existing}
            rows=[];keys=set()
            for v in items:
                require(isinstance(v,dict),"Invalid variation")
                size=clean(v.get("size",""),32,0);colour=clean(v.get("colour",""),32,0);stock=v.get("stock")
                require((size or colour) and all(x.isprintable() for x in size+colour) and type(stock)==int and 0<=stock<=100000,"Specify a size or colour and valid stock")
                k=(size.casefold(),colour.casefold());require(k not in keys,"Duplicate size / colour combination")
                keys.add(k);rows.append((k,size,colour,stock))
            total=sum(r[3] for r in rows) if rows else p["stock"]
            require(total<=100000,"Total stock must not exceed 100,000.")
            for k,v in old.items():
                if k not in keys:c.execute("DELETE FROM product_variants WHERE id=?",(v["id"],))
            for k,size,colour,stock in rows:
                if k in old:
                    # Retain id and exact option labels for unchanged combinations.
                    c.execute("UPDATE product_variants SET stock=? WHERE id=?",(stock,old[k]["id"]))
                else:c.execute("INSERT INTO product_variants(pid,size,colour,stock) VALUES(?,?,?,?)",(pid,size,colour,stock))
            c.execute("UPDATE products SET stock=?,revision=revision+1 WHERE id=?",(total,pid))
            return {"ok":True,"revision":rev+1,"stock":total}
        if path=="/api/product/stock" and post:
            pid=d.get("id"); rev=d.get("revision"); stock=d.get("stock")
            require(type(pid)==int and type(rev)==int and type(stock)==int and 0<=stock<=100000,"Enter valid stock")
            c.execute("BEGIN IMMEDIATE")
            approved_seller(c,uid)
            require(c.execute("SELECT id FROM users WHERE id=? AND suspended=0",(uid,)).fetchone(),"Account unavailable",403)
            product=c.execute("SELECT revision FROM products WHERE id=? AND uid=?",(pid,uid)).fetchone()
            require(product,"Your listing was not found",404)
            require(product["revision"]==rev,"Stock changed. Refresh inventory before editing.",409)
            require(not c.execute("SELECT 1 FROM product_variants WHERE pid=?",(pid,)).fetchone(),"Update stock by size / colour in Manage variations.",409)
            c.execute("UPDATE products SET stock=?,revision=revision+1 WHERE id=?",(stock,pid))
            return {"ok":True}
        if path=="/api/cart-products" and post:
            ids=d.get("ids")
            require(isinstance(ids,list) and len(ids)<=25 and all(type(pid)==int for pid in ids),"Invalid cart")
            return product_list(c,uid,ids=ids)
        if path=="/api/products" and post:
            c.execute("BEGIN IMMEDIATE")
            approved_seller(c,uid)
            name=clean(d.get("name"),120); price=d.get("price"); stock=d.get("stock")
            require(type(price)==int and 0<price<=100000000 and type(stock)==int and 0<stock<=100000,"Enter valid price and stock")
            img=d.get("photo",""); raw=decode_photo(img) if img else None
            cat=category(d.get("category","Other")); desc=clean(d.get("description",""),1000,0)
            pid=c.execute("INSERT INTO products(uid,name,price,stock,category,description) VALUES(?,?,?,?,?,?)",(uid,name,price,stock,cat,desc)).lastrowid
            if raw: c.execute("INSERT INTO photos(pid,jpeg) VALUES(?,?)",(pid,raw))
            return {"ok":True,"id":pid}
        if path=="/api/product/edit" and post:
            pid=d.get("id"); rev=d.get("revision")
            name=clean(d.get("name"),120); price=d.get("price"); stock=d.get("stock")
            require(type(pid)==int and type(rev)==int,"Invalid listing")
            require(type(price)==int and 0<price<=100000000 and type(stock)==int and 0<=stock<=100000,"Enter valid price and stock")
            c.execute("BEGIN IMMEDIATE")
            approved_seller(c,uid)
            require(c.execute("SELECT id FROM users WHERE id=? AND suspended=0",(uid,)).fetchone(),"Account unavailable",403)
            p=c.execute("SELECT * FROM products WHERE id=? AND uid=?",(pid,uid)).fetchone()
            require(p,"Your listing was not found",404)
            require(p["revision"]==rev,"This listing changed. Refresh Studio and try again.",409)
            if c.execute("SELECT 1 FROM product_variants WHERE pid=?",(pid,)).fetchone():
                require(stock==p["stock"],"Update variation stock in Manage variations.",409)
            cat=category(d.get("category",p["category"])); desc=clean(d.get("description",p["description"]),1000,0)
            mode=d.get("photo_mode","keep")
            require(mode in ("keep","remove","replace"),"Invalid photo action")
            if mode=="remove": c.execute("DELETE FROM photos WHERE pid=?",(pid,))
            if mode=="replace":
                raw=decode_photo(d.get("photo"))
                c.execute("INSERT INTO photos(pid,jpeg) VALUES(?,?) ON CONFLICT(pid) DO UPDATE SET jpeg=excluded.jpeg",(pid,raw))
            c.execute("UPDATE products SET name=?,price=?,stock=?,category=?,description=?,revision=revision+1 WHERE id=?",(name,price,stock,cat,desc,pid))
            return {"ok":True}
        if path=="/api/product/pause" and post:
            pid=d.get("id"); paused=d.get("paused")
            require(type(pid)==int and type(paused)==bool,"Invalid listing action")
            c.execute("BEGIN IMMEDIATE")
            approved_seller(c,uid)
            require(c.execute("SELECT id FROM users WHERE id=? AND suspended=0",(uid,)).fetchone(),"Account unavailable",403)
            require(c.execute("SELECT id FROM products WHERE id=? AND uid=?",(pid,uid)).fetchone(),"Your listing was not found",404)
            c.execute("UPDATE products SET paused=?,revision=revision+1 WHERE id=?",(int(paused),pid))
            c.commit()
            if paused: close_moderated_rooms(product=pid)
            return {"ok":True}
        if path=="/api/like" and post:
            pid=d.get("id"); require(c.execute("SELECT p.id FROM products p JOIN users u ON p.uid=u.id WHERE p.id=? AND p.hidden=0 AND p.paused=0 AND u.suspended=0 AND u.seller_status='approved'",(pid,)).fetchone(),"Product not found",404)
            if d.get("active") is True: c.execute("INSERT OR IGNORE INTO likes VALUES(?,?)",(uid,pid))
            else: c.execute("DELETE FROM likes WHERE uid=? AND pid=?",(uid,pid))
            return {"ok":True}
        if path=="/api/follow" and post:
            seller=d.get("seller"); require(seller!=uid and c.execute("SELECT id FROM users WHERE id=? AND suspended=0 AND seller_status='approved'",(seller,)).fetchone(),"Choose another seller")
            if d.get("active") is True: c.execute("INSERT OR IGNORE INTO follows VALUES(?,?)",(uid,seller))
            else: c.execute("DELETE FROM follows WHERE uid=? AND seller=?",(uid,seller))
            return {"ok":True}
        if path=="/api/buy" and post:
            c.execute("BEGIN IMMEDIATE");active_session(c,uid,session)
            require(c.execute("SELECT id FROM users WHERE id=? AND suspended=0",(uid,)).fetchone(),"Account unavailable",403)
            p=c.execute("SELECT p.* FROM products p JOIN users u ON p.uid=u.id WHERE p.id=? AND p.hidden=0 AND p.paused=0 AND u.suspended=0 AND u.seller_status='approved'",(d.get("id"),)).fetchone()
            require(p and p["stock"]>0 and p["uid"]!=uid,"Unavailable or your own product")
            require(not c.execute("SELECT 1 FROM product_variants WHERE pid=?",(p["id"],)).fetchone(),"Choose a variation using the cart.",409)
            require(d.get("expected_price",p["price"])==p["price"],"Price changed. Refresh the marketplace before purchasing.",409)
            limit_demo_checkout(c,uid,now)
            c.execute("UPDATE products SET stock=stock-1,revision=revision+1 WHERE id=?",(p["id"],))
            commission=(p["price"]*5+50)//100
            ref=demo_ref("D-")
            c.execute("INSERT INTO demo_payments(ref,buyer,amount,commission,status,origin,created_at) VALUES(?,?,?,?,'simulated_success','legacy_api_demo',?)",(ref,uid,p["price"],commission,now))
            order=c.execute("INSERT INTO orders(buyer,seller,product,amount,commission,created_at,quantity,unit_price,demo_payment_ref) VALUES(?,?,?,?,?,?,1,?,?)",(uid,p["uid"],p["name"],p["price"],commission,now,p["price"],ref)).lastrowid
            c.execute("INSERT INTO order_events(order_id,status,created_at) VALUES(?,?,?)",(order,"placed",now))
            notify_order(c,p["uid"],order,"new_sale",now)
            return {"ok":True,"order":order,"amount":p["price"],"commission":commission}
        if path=="/api/checkout" and post:
            key=clean(d.get("key"),64,16)
            require(all(ch in "0123456789abcdef-" for ch in key),"Invalid checkout key")
            lines=cart_lines(d.get("items"))
            require(d.get("demo_only") is True,"Confirm that this is a simulated checkout")
            # Delivery information is explicitly fictional, not real customer information.
            recipient=clean(d.get("recipient"),80)
            method,region,delivery_quote,checkout_quote=delivery_selection(d)
            if method=="collection":
                address="Collect from seller (demo)";area="Demo collection"
            else:
                address=clean(d.get("address"),180);area=clean(d.get("area"),80)
            scenario=d.get("scenario","success")
            require(isinstance(scenario,str) and scenario in ("success","declined","cancelled","transfer"),"Select a valid demo payment outcome")
            # Preserve the previous success fingerprint for safe retries across upgrades.
            code=promo_code(d["promo_code"]) if "promo_code" in d else None
            quoted=d.get("promo_total")
            require(code is None or (type(quoted)==int and quoted>0),"Apply the demo code and review the discounted total.")
            fingerprint=hashlib.sha256(json.dumps([lines,recipient,address,area]+([] if scenario=="success" else [scenario])+([] if code is None else [code,quoted])+([] if method=="legacy" else [method,region,delivery_quote,checkout_quote]),ensure_ascii=False).encode()).hexdigest()
            c.execute("BEGIN IMMEDIATE")
            require(c.execute("SELECT id FROM users WHERE id=? AND suspended=0",(uid,)).fetchone(),"Account unavailable",403)
            active_session(c,uid,session)
            prior=c.execute("SELECT fingerprint,receipt FROM checkouts WHERE uid=? AND request_key=?",(uid,key)).fetchone()
            if prior:
                require(hmac.compare_digest(prior["fingerprint"],fingerprint),"Checkout key already used with different details",409)
                return json.loads(prior["receipt"])
            verified=validate_cart(c,uid,lines)
            if code:
                verified,_=apply_promo(c,verified,code,now)
                require(sum(p["price"]*qty for p,qty in verified)==quoted,"Demo discount changed. Apply the code again and review the total.",409)
            verified=attach_delivery(c,verified,method,region)
            delivery_fee=sum(line_delivery(p) for p,qty in verified)
            merchandise=sum(p["price"]*qty for p,qty in verified)
            amount=merchandise+delivery_fee
            if method!="legacy":
                require(delivery_quote==delivery_fee and checkout_quote==amount,
                        "Delivery charge or checkout total changed. Refresh your cart and review the new amount.",409)
            limit_demo_checkout(c,uid,now)
            ref=demo_ref("D-")
            if scenario=="transfer":
                # No stock reservation, sale, wallet balance or payment record until matched.
                require(c.execute("SELECT COUNT(*) FROM demo_transfers WHERE buyer=? AND status='pending' AND expires_at>?",(uid,now)).fetchone()[0]<10,"Cancel an outstanding demo transfer before creating another.",409)
                transfer_ref="BT-D-"+secrets.token_hex(10).upper()
                snapshots=[{"id":p["id"],"seller":p["uid"],"name":p["name"],"quantity":qty,"price":p["price"],
                            **({"variant_id":p["variant_id"],"variant_label":p["variant_label"]} if isinstance(p,dict) and p.get("variant_id") else {}),
                            **({"promo_code":p["promo_code"],"original_unit_price":p["original_unit_price"]} if isinstance(p,dict) and p.get("promo_code") else {}),
                            **({"delivery_method":p["delivery_method"],"delivery_region":p["delivery_region"],"delivery_fee":p["delivery_fee"],"delivery_origin":p.get("delivery_origin")} if isinstance(p,dict) and p.get("delivery_method") else {})} for p,qty in verified]
                c.execute("INSERT INTO demo_transfers(ref,buyer,request_key,amount,lines,recipient,address,area,status,created_at,expires_at) VALUES(?,?,?,?,?,?,?,?,'pending',?,?)",
                          (transfer_ref,uid,key,amount,json.dumps(snapshots),recipient,address,area,now,now+86400))
                result={"ok":True,"payment_status":"awaiting_transfer","transfer_ref":transfer_ref,"amount":amount,"commission":0,"orders":[]}
                c.execute("INSERT INTO checkouts(uid,request_key,fingerprint,receipt) VALUES(?,?,?,?)",(uid,key,fingerprint,json.dumps(result)))
                return result
            state="simulated_"+scenario
            if scenario!="success":
                # Test the unsuccessful payment without reserving stock or recording an order/commission.
                result={"ok":False,"payment_ref":ref,"payment_status":state,"orders":[],"amount":amount,"commission":0}
                c.execute("INSERT INTO demo_payments(ref,buyer,request_key,amount,commission,status,origin,created_at) VALUES(?,?,?,?,0,?,'checkout_demo',?)",(ref,uid,key,amount,state,now))
                c.execute("INSERT INTO checkouts(uid,request_key,fingerprint,receipt) VALUES(?,?,?,?)",(uid,key,fingerprint,json.dumps(result)))
                return result
            result=record_demo_sale(c,uid,key,verified,recipient,address,area,now,ref)
            c.execute("INSERT INTO checkouts(uid,request_key,fingerprint,receipt) VALUES(?,?,?,?)",(uid,key,fingerprint,json.dumps(result)))
            return result
        if path=="/api/transfers" and not post:
            c.execute("BEGIN")
            return {"demo_only":True,"items":transfer_list(c,uid)}
        if path=="/api/transfer/cancel" and post:
            ref=d.get("ref")
            require(isinstance(ref,str) and TRANSFER_REF.fullmatch(ref) and d.get("demo_only") is True,"Confirm a fictional transfer cancellation.")
            c.execute("BEGIN IMMEDIATE")
            row=c.execute("SELECT * FROM demo_transfers WHERE ref=? AND buyer=?",(ref,uid)).fetchone()
            require(row,"Demo transfer not found.",404)
            if row["status"]=="cancelled": return {"ok":True}
            require(row["status"]=="pending" and row["expires_at"]>now,"Only pending demo transfers can be cancelled.",409)
            c.execute("UPDATE demo_transfers SET status='cancelled',decided_at=? WHERE ref=?",(now,ref))
            return {"ok":True}
        if path.startswith("/api/payment-document/") and not post:
            c.execute("BEGIN")
            return customer_document(c,uid,path.rsplit("/",1)[-1])
        if (path.startswith("/api/finance-period/") or path.startswith("/api/finance-period-export/")) and not post:
            parts=path.split("/")
            require(len(parts)==5,"Invalid report period.")
            kind,anchor=parts[3:]
            c.execute("BEGIN")
            return finance_csv(c,anchor,uid,kind) if parts[2]=="finance-period-export" else finance_report(c,anchor,uid,kind=kind)
        if path.startswith("/api/finance/") and not post:
            c.execute("BEGIN")
            return finance_report(c,path.rsplit("/",1)[-1],uid)
        if path.startswith("/api/finance-export/") and not post:
            c.execute("BEGIN")
            return finance_csv(c,path.rsplit("/",1)[-1],uid)
        if path=="/api/orders" and not post:
            c.execute("BEGIN")
            rows=[dict(r) for r in c.execute("""SELECT o.id,o.product,o.amount,o.commission,o.created_at,o.delivery_status,o.updated_at,o.quantity,o.unit_price,o.checkout_id,o.demo_recipient,o.demo_address,o.demo_area,o.demo_payment_ref,o.demo_tracking,o.promo_code,o.original_unit_price,o.delivery_method,o.delivery_region,o.delivery_fee,o.delivery_origin,
                CASE WHEN o.seller=? THEN 'Sale' ELSE 'Purchase' END AS role,
                COALESCE(pr.shop,'Seller '||o.seller) AS shop,
                r.rating AS review_rating,r.comment AS review_comment,r.hidden AS review_hidden
                FROM orders o LEFT JOIN profiles pr ON pr.uid=o.seller
                LEFT JOIN reviews r ON r.order_id=o.id AND o.buyer=?
                WHERE o.buyer=? OR o.seller=? ORDER BY o.id DESC""",(uid,uid,uid,uid))]
            # Restore V26 order detail fields accidentally omitted by V27.
            for row in rows:
                row["history"]=[dict(r) for r in c.execute("SELECT status,created_at FROM order_events WHERE order_id=? ORDER BY id",(row["id"],))]
                row["case"]=case_for_order(c,row["id"])
            return rows
        if path=="/api/order/case" and post:
            oid=d.get("id"); kind=d.get("kind"); reason=d.get("reason")
            require(type(oid)==int and isinstance(kind,str) and kind in CASE_REASONS and isinstance(reason,str) and reason in CASE_REASONS[kind] and d.get("demo_only") is True,"Choose a valid simulated order issue")
            note=clean(d.get("note",""),400,0)
            c.execute("BEGIN IMMEDIATE")
            require(c.execute("SELECT id FROM users WHERE id=? AND suspended=0",(uid,)).fetchone(),"Account unavailable",403)
            order=c.execute("SELECT * FROM orders WHERE id=? AND buyer=?",(oid,uid)).fetchone()
            require(order,"Purchase not found",404)
            prior=case_for_order(c,oid)
            if prior:
                require(prior["kind"]==kind and prior["reason"]==reason and prior["note"]==note,"A case already exists for this order. One case per demo order.",409)
                return prior
            allowed={"cancellation":("placed","confirmed","packed"),"return":("delivered",),"dispute":("placed","confirmed","packed","dispatched","delivered")}
            require(order["delivery_status"] in allowed[kind],"This case type is not available for the current order status",409)
            c.execute("INSERT INTO order_cases(order_id,kind,reason,note,original_status,state,created_at) VALUES(?,?,?,?,?,'open',?)",(oid,kind,reason,note,order["delivery_status"],now))
            notify_order(c,order["seller"],oid,"case_opened",now)
            return case_for_order(c,oid)
        if path=="/api/order/case-response" and post:
            oid=d.get("id"); response=d.get("response")
            require(type(oid)==int and response in ("accept","disagree") and d.get("demo_only") is True,"Choose a demo seller response")
            note=clean(d.get("note",""),400,0)
            c.execute("BEGIN IMMEDIATE")
            require(c.execute("SELECT id FROM users WHERE id=? AND suspended=0",(uid,)).fetchone(),"Account unavailable",403)
            order=c.execute("SELECT * FROM orders WHERE id=? AND seller=?",(oid,uid)).fetchone()
            require(order,"Sale not found",404)
            prior=case_for_order(c,oid)
            require(prior and prior["state"]=="open","No open case for this order",409)
            if prior["seller_response"]:
                require(prior["seller_response"]==response and prior["seller_note"]==note,"Seller response already recorded",409)
                return prior
            c.execute("UPDATE order_cases SET seller_response=?,seller_note=?,responded_at=? WHERE order_id=?",(response,note,now,oid))
            notify_order(c,order["buyer"],oid,"case_response",now)
            return case_for_order(c,oid)
        if path=="/api/order/status" and post:
            oid=d.get("id"); target=d.get("status")
            require(type(oid)==int and isinstance(target,str),"Invalid order")
            transitions={"placed":"confirmed","confirmed":"packed","packed":"dispatched","dispatched":"delivered"}
            c.execute("BEGIN IMMEDIATE")
            require(c.execute("SELECT id FROM users WHERE id=? AND suspended=0",(uid,)).fetchone(),"Account unavailable",403)
            order=c.execute("SELECT * FROM orders WHERE id=? AND seller=?",(oid,uid)).fetchone()
            require(order,"Sale not found",404)
            require(transitions.get(order["delivery_status"])==target,"Refresh Orders. Follow the next delivery step.",409)
            require(not c.execute("SELECT 1 FROM order_cases WHERE order_id=? AND state='open'",(oid,)).fetchone(),"Delivery is paused during the open demo case",409)
            tracking=demo_ref("COLLECT-D-" if order["delivery_method"]=="collection" else "TRACK-D-") if target=="dispatched" else order["demo_tracking"]
            c.execute("UPDATE orders SET delivery_status=?,updated_at=?,demo_tracking=? WHERE id=?",(target,now,tracking,oid))
            c.execute("INSERT INTO order_events(order_id,status,created_at) VALUES(?,?,?)",(oid,target,now))
            notify_order(c,order["buyer"],oid,target,now)
            return {"ok":True}
        raise Problem("Not found",404)

# Separate owner authentication. Normal marketplace registration cannot grant owner privileges.
owner_lock=threading.RLock()
owner_sessions={}
owner_failures=[]
OWNER_SESSION_SECONDS=7200

def owner_token_key(token):
    return hashlib.sha256(token.encode()).hexdigest()

def clean_owner_sessions(now):
    for k,expiry in list(owner_sessions.items()):
        if expiry<=now: del owner_sessions[k]

def owner_auth(token):
    require(OWNER_ENABLED,"Owner access is not configured. Set a separate VYRO_OWNER_PASSWORD in Render.",503)
    with owner_lock:
        now=time.monotonic(); clean_owner_sessions(now)
        require(token and owner_sessions.get(owner_token_key(token),0)>now,"Owner sign-in required",401)

def owner_login(d):
    require(OWNER_ENABLED,"Owner access is not configured. Set a separate VYRO_OWNER_PASSWORD in Render.",503)
    password=d.get("password")
    require(isinstance(password,str) and len(password)<=256,"Invalid owner password")
    with owner_lock:
        now=time.monotonic()
        owner_failures[:]=[t for t in owner_failures if now-t<300]
        require(len(owner_failures)<6,"Too many attempts. Wait five minutes.",429)
        if not hmac.compare_digest(password.encode(),OWNER_SECRET.encode()):
            owner_failures.append(now)
            raise Problem("Incorrect owner password",401)
        owner_failures.clear();clean_owner_sessions(now)
        token=secrets.token_urlsafe(40)
        if len(owner_sessions)>=5: owner_sessions.pop(min(owner_sessions,key=owner_sessions.get))
        owner_sessions[owner_token_key(token)]=now+OWNER_SESSION_SECONDS
        return {"token":token,"expiresIn":OWNER_SESSION_SECONDS}

def owner_audit(c,action,target):
    c.execute("INSERT INTO owner_audit(action,target,created_at) VALUES(?,?,?)",(action,str(target),int(time.time())))

def owner_overview():
    with db() as c:
        c.execute("BEGIN")
        sums=dict(c.execute("SELECT COUNT(*) AS orders,COALESCE(SUM(amount),0) AS gross,COALESCE(SUM(commission),0) AS commission FROM orders").fetchone())
        counts=dict(c.execute("""SELECT
            (SELECT COUNT(*) FROM users) AS accounts,
            (SELECT COUNT(*) FROM users WHERE suspended=1) AS suspended,
            (SELECT COUNT(DISTINCT uid) FROM products) AS sellers,
            (SELECT COUNT(DISTINCT buyer) FROM orders) AS buyers,
            (SELECT COUNT(*) FROM products) AS products,
            (SELECT COUNT(*) FROM products p JOIN users u ON p.uid=u.id WHERE p.hidden=0 AND p.paused=0 AND u.suspended=0 AND u.seller_status='approved') AS visible_products""").fetchone())
        users=[dict(r) for r in c.execute("""SELECT u.id,u.email,u.suspended,u.moderation_state,u.island,u.seller_status,u.seller_reviewed,u.seller_requested_at,u.seller_decided_at,
            (SELECT COUNT(*) FROM moderation_actions m LEFT JOIN moderation_appeals a ON a.action_id=m.id WHERE m.uid=u.id AND m.action='strike' AND COALESCE(a.status,'')!='accepted') AS strikes,
            COALESCE(pr.bio,'') AS bio,
            COALESCE(pr.shop,'Seller '||u.id) AS shop,
            (SELECT COUNT(*) FROM products WHERE uid=u.id) AS products,
            (SELECT COUNT(*) FROM orders WHERE seller=u.id) AS sales,
            (SELECT COUNT(*) FROM orders WHERE buyer=u.id) AS purchases
            FROM users u LEFT JOIN profiles pr ON pr.uid=u.id ORDER BY u.id DESC LIMIT 250""")]
        applications=[dict(r) for r in c.execute("""SELECT u.id,u.email,u.suspended,u.seller_status,u.seller_reviewed,u.seller_requested_at,u.seller_decided_at,u.featured,u.island,
            COALESCE(pr.shop,'Seller '||u.id) AS shop,COALESCE(pr.bio,'') AS bio
            FROM users u LEFT JOIN profiles pr ON pr.uid=u.id WHERE u.seller_status!='none'
            ORDER BY CASE WHEN u.seller_status='pending' THEN 0 ELSE 1 END,u.id DESC LIMIT 250""")]
        counts["pending_sellers"]=c.execute("SELECT COUNT(*) FROM users WHERE seller_status='pending'").fetchone()[0]
        listings=[dict(r) for r in c.execute("""SELECT p.id,p.name,p.price,p.stock,p.hidden,p.paused,p.revision,p.category,p.description,p.uid AS seller,u.suspended,u.seller_status,p.featured,
            COALESCE(pr.shop,'Seller '||p.uid) AS shop FROM products p JOIN users u ON u.id=p.uid
            LEFT JOIN profiles pr ON pr.uid=p.uid ORDER BY p.id DESC LIMIT 250""")]
        orders=[dict(r) for r in c.execute("""SELECT id,buyer,seller,product,amount,commission,created_at,delivery_status,updated_at,quantity,unit_price,checkout_id,demo_payment_ref,demo_tracking,delivery_method,delivery_region,delivery_fee
            FROM orders ORDER BY id DESC LIMIT 250""")]
        cases=[dict(r) for r in c.execute("""SELECT a.*,o.buyer,o.seller,o.product,o.amount,o.commission,o.delivery_status,
            COALESCE(pr.shop,'Seller '||o.seller) AS shop,r.ref AS refund_ref,r.amount AS refund_amount,r.commission AS reversed_commission
            FROM order_cases a JOIN orders o ON o.id=a.order_id LEFT JOIN profiles pr ON pr.uid=o.seller
            LEFT JOIN demo_refunds r ON r.order_id=a.order_id
            ORDER BY CASE WHEN a.state='open' THEN 0 ELSE 1 END,a.created_at DESC,a.order_id DESC LIMIT 250""")]
        seller_balances={}
        for case in cases:
            case["available"]=None
            if case["state"]=="open" and case["delivery_status"]=="delivered":
                seller=case["seller"]
                if seller not in seller_balances: seller_balances[seller]=demo_wallet(c,seller)["available"]
                case["available"]=seller_balances[seller]
        refund_totals=dict(c.execute("SELECT COUNT(*) AS count,COALESCE(SUM(amount),0) AS amount,COALESCE(SUM(commission),0) AS commission FROM demo_refunds").fetchone())
        refund_totals["open"]=c.execute("SELECT COUNT(*) FROM order_cases WHERE state='open'").fetchone()[0]
        refund_totals["net_gross"]=sums["gross"]-refund_totals["amount"]
        refund_totals["net_commission"]=sums["commission"]-refund_totals["commission"]
        refund_totals["net_share"]=refund_totals["net_gross"]-refund_totals["net_commission"]
        reviews=[dict(r) for r in c.execute("""SELECT r.order_id,r.rating,r.comment,r.hidden,r.updated_at,r.seller,o.product,
            COALESCE(pr.shop,'Seller '||r.seller) AS shop
            FROM reviews r JOIN orders o ON o.id=r.order_id LEFT JOIN profiles pr ON pr.uid=r.seller ORDER BY r.updated_at DESC,r.order_id DESC LIMIT 250""")]
        payments=[dict(r) for r in c.execute("""SELECT p.ref,p.buyer,p.checkout_id,p.amount,p.commission,p.status,p.origin,p.created_at,
            (SELECT COUNT(*) FROM orders WHERE demo_payment_ref=p.ref) AS order_count,
            (SELECT COALESCE(SUM(amount),0) FROM demo_refunds WHERE payment_ref=p.ref) AS refunded_amount
            ,(SELECT ref FROM demo_transfers t WHERE t.payment_ref=p.ref) AS transfer_ref
            FROM demo_payments p ORDER BY p.created_at DESC,p.rowid DESC LIMIT 250""")]
        payouts=[dict(r) for r in c.execute("""SELECT p.ref,p.seller,p.amount,p.status,p.created_at,p.decided_at,u.suspended,
            COALESCE(pr.shop,'Seller '||p.seller) AS shop
            FROM demo_payouts p JOIN users u ON u.id=p.seller LEFT JOIN profiles pr ON pr.uid=p.seller
            ORDER BY CASE WHEN p.status='requested' THEN 0 ELSE 1 END,p.created_at DESC,p.rowid DESC LIMIT 250""")]
        payment_totals=dict(c.execute("""SELECT
            COUNT(CASE WHEN status='simulated_success' THEN 1 END) AS successes,
            COUNT(CASE WHEN status='simulated_declined' THEN 1 END) AS declined,
            COUNT(CASE WHEN status='simulated_cancelled' THEN 1 END) AS cancelled,
            COALESCE(SUM(CASE WHEN status='simulated_success' THEN amount ELSE 0 END),0) AS gross,
            COALESCE(SUM(CASE WHEN status='simulated_success' THEN commission ELSE 0 END),0) AS commission
            FROM demo_payments""").fetchone())
        payout_totals=dict(c.execute("""SELECT COUNT(CASE WHEN status='requested' THEN 1 END) AS pending,
            COALESCE(SUM(CASE WHEN status='requested' THEN amount ELSE 0 END),0) AS reserved,
            COALESCE(SUM(CASE WHEN status='simulated_completed' THEN amount ELSE 0 END),0) AS completed FROM demo_payouts""").fetchone())
        delivered=c.execute("SELECT COALESCE(SUM(amount-commission),0) FROM orders WHERE delivery_status='delivered'").fetchone()[0]
        payout_totals["available"]=delivered-payout_totals["reserved"]-payout_totals["completed"]
        payout_totals["awaiting_delivery"]=refund_totals["net_share"]-delivered
        audit=[dict(r) for r in c.execute("SELECT id,action,target,created_at FROM owner_audit ORDER BY id DESC LIMIT 100")]
        storage=dict(c.execute("SELECT identifier,created_at FROM storage_meta WHERE id=1").fetchone())
    with lock:
        prune_rooms()
        active=[{"id":rid,"title":r["title"],"seller":r["owner"],"shop":r["shop"],"product":r["product"],**room_stats(r)} for rid,r in rooms.items()]
    return {"metrics":{**sums,**counts,"seller_share":sums["gross"]-sums["commission"],"live":len(active),
        "viewers":sum(x["viewers"] for x in active),"connected_viewers":sum(x["connected"] for x in active),"preview_viewer_limit":MAX_TOTAL_VIEWERS},"users":users,"applications":applications,"listings":listings,"orders":orders,"broadcasts":active,"audit":audit,"reviews":reviews,"payments":payments,"payouts":payouts,"paymentTotals":payment_totals,"payoutTotals":payout_totals,"cases":cases,"refundTotals":refund_totals,
        "relayConfigured":CF_READY or (not CF_REQUESTED and bool(TURN)),"relayProvider":"Cloudflare" if CF_READY else ("Custom TURN" if TURN and not CF_REQUESTED else ""),"relaySettingsError":CF_REQUESTED and not CF_READY,"databaseDirectory":str(DB.parent),"storage":storage,"limit":250}

def csv_cell(value):
    if isinstance(value,str) and value.lstrip().startswith(("=","+","-","@")): return "'"+value
    if isinstance(value,str) and value.startswith(("\t","\r","\n")): return "'"+value
    return value

def owner_export():
    out=io.StringIO(newline="")
    writer=csv.writer(out)
    writer.writerow(["Demo order ID","Date UTC","Buyer ID","Seller ID","Product","Gross MUR","Commission MUR","Seller share MUR","Delivery status","Quantity","Unit price MUR","Checkout reference","Demo refund MUR","Reversed commission MUR","Net MUR","Demo tracking","Merchandise MUR","Delivery fee MUR","Fulfilment method","District"])
    with db() as c:
        for r in c.execute("SELECT * FROM orders ORDER BY id DESC LIMIT 10000"):
            stamp=datetime.fromtimestamp(r["created_at"],timezone.utc).isoformat() if r["created_at"] else ""
            writer.writerow([r["id"],stamp,r["buyer"],r["seller"],csv_cell(r["product"]),f'{r["amount"]/100:.2f}',f'{r["commission"]/100:.2f}',f'{(r["amount"]-r["commission"])/100:.2f}',r["delivery_status"],r["quantity"],f'{r["unit_price"]/100:.2f}',r["checkout_id"] or "",
                f'{(r["amount"] if r["delivery_status"]=="refunded" else 0)/100:.2f}',f'{(r["commission"] if r["delivery_status"]=="refunded" else 0)/100:.2f}',
                f'{(0 if r["delivery_status"]=="refunded" else r["amount"])/100:.2f}',r["demo_tracking"] or "",f'{(r["amount"]-r["delivery_fee"])/100:.2f}',f'{r["delivery_fee"]/100:.2f}',r["delivery_method"],r["delivery_region"] or ""])
        owner_audit(c,"Export demo transactions","Latest 10000 orders maximum")
    return ("text/csv; charset=utf-8",out.getvalue().encode("utf-8-sig"))

def owner_route(path,post,d,token):
    if path=="status" and not post: return {"configured":OWNER_ENABLED}
    if path=="login" and post: return owner_login(d)
    owner_auth(token)
    if path=="logout" and post:
        with owner_lock: owner_sessions.pop(owner_token_key(token),None)
        return {"ok":True}
    if path=="overview" and not post: return owner_overview()
    if path=="beta" and not post:
        with db() as c:
            c.execute("BEGIN")
            return beta_overview(c,int(time.time()))
    if path in ("beta/settings","beta/invite","beta/revoke","beta/review") and post:
        require(d.get("demo_only") is True,"Confirm private beta use only.")
        with db() as c:
            c.execute("BEGIN IMMEDIATE")
            now=int(time.time())
            if path=="beta/settings":
                required=d.get("invite_required")
                require(type(required)==bool,"Invalid setting.")
                c.execute("UPDATE beta_settings SET invite_required=? WHERE id=1",(int(required),))
                owner_audit(c,"Beta registration setting","Invite required" if required else "Preview registration allowed")
                return {"invite_required":required}
            if path=="beta/invite":
                label=clean(d.get("label"),60,2);role=d.get("intended_role")
                require(role in ("seller","buyer"),"Choose a tester role.")
                require(c.execute("SELECT COUNT(*) FROM beta_invites WHERE created_at>?",(now-86400,)).fetchone()[0]<30,"Daily invitation limit reached.",429)
                require(c.execute("SELECT COUNT(*) FROM beta_invites WHERE used_by IS NULL AND revoked_at IS NULL AND expires_at>?",(now,)).fetchone()[0]<20,"Revoke unused invitations before creating more.",409)
                code=secrets.token_urlsafe(24)
                iid=c.execute("INSERT INTO beta_invites(code_hash,label,intended_role,created_at,expires_at) VALUES(?,?,?,?,?)",
                    (hashlib.sha256(code.encode()).hexdigest(),label,role,now,now+7*86400)).lastrowid
                owner_audit(c,"Created private beta invitation","Invitation #"+str(iid))
                return {"id":iid,"code":code,"expires_at":now+7*86400}
            iid=positive_id(d.get("id"))
            if path=="beta/revoke":
                require(c.execute("UPDATE beta_invites SET revoked_at=? WHERE id=? AND used_by IS NULL AND revoked_at IS NULL AND expires_at>?",(now,iid,now)).rowcount==1,
                        "Only an unused, unexpired invitation can be revoked.",409)
                owner_audit(c,"Revoked private beta invitation","Invitation #"+str(iid))
            elif path=="beta/review":
                require(c.execute("UPDATE beta_feedback SET reviewed_at=? WHERE id=? AND reviewed_at IS NULL",(now,iid)).rowcount==1,
                        "Feedback unavailable or already reviewed.",409)
                owner_audit(c,"Reviewed mobile beta feedback","Feedback #"+str(iid))
            return {"ok":True}
    if path=="deliveries" and not post:
        with db() as c:
            c.execute("BEGIN")
            return delivery_monitor(c)
    if path=="delivery-rate" and post:
        require(d.get("demo_only") is True,"Confirm illustrative demo rate only.")
        region=d.get("region");fee=d.get("fee");revision=d.get("revision")
        require(isinstance(region,str) and type(fee)==int and 0<=fee<=100000 and type(revision)==int and revision>=0,"Invalid demo rate.")
        with db() as c:
            c.execute("BEGIN IMMEDIATE")
            require(c.execute("UPDATE demo_delivery_rates SET fee=?,revision=revision+1 WHERE region=? AND revision=?",(fee,region,revision)).rowcount,"Rate changed or unavailable. Refresh deliveries.",409)
            owner_audit(c,"Update fictional delivery rate",region+" · Rs "+format(fee/100,".2f"))
        return {"ok":True}
    if path=="feature" and post:
        kind=d.get("kind");target=d.get("id");featured=d.get("featured")
        require(kind in ("shop","product") and type(target)==int and 0<target<=2**63-1 and type(featured)==bool,"Invalid feature request")
        with db() as c:
            c.execute("BEGIN IMMEDIATE")
            if kind=="shop":
                row=c.execute("SELECT id,suspended,seller_status FROM users WHERE id=?",(target,)).fetchone()
                require(row,"Shop unavailable",404)
                if featured: require(not row["suspended"] and row["seller_status"]=="approved","Choose an approved active shop")
                c.execute("UPDATE users SET featured=? WHERE id=?",(int(featured),target))
            else:
                row=c.execute("SELECT p.id,p.hidden,p.paused,p.stock,u.suspended,u.seller_status FROM products p JOIN users u ON u.id=p.uid WHERE p.id=?",(target,)).fetchone()
                require(row,"Product unavailable",404)
                if featured: require(not row["hidden"] and not row["paused"] and row["stock"]>0 and not row["suspended"] and row["seller_status"]=="approved","Choose an available visible product")
                c.execute("UPDATE products SET featured=? WHERE id=?",(int(featured),target))
            owner_audit(c,("Feature " if featured else "Unfeature ")+kind,target)
        return {"ok":True}
    if path=="transfers" and not post:
        with db() as c:
            c.execute("BEGIN")
            return transfer_overview(c)
    if path=="transfer/import" and post:
        require(d.get("demo_only") is True,"Confirm fictional statement data only.")
        rows=parse_demo_statement(d.get("csv"))
        with db() as c:
            c.execute("BEGIN IMMEDIATE")
            result=import_demo_statement(c,rows,int(time.time()))
            owner_audit(c,"Import fictional transfer credits",str(len(rows))+" rows; "+str(result["matched"])+" matched, "+str(result["unmatched"])+" unmatched, "+str(result["duplicates"])+" duplicate")
            return result
    if (path.startswith("finance-period/") or path.startswith("finance-period-export/")) and not post:
        parts=path.split("/")
        require(len(parts)==4,"Invalid report period.")
        kind,anchor,scope=parts[1:]
        with db() as c:
            c.execute("BEGIN")
            uid=finance_scope(c,scope)
            return finance_csv(c,anchor,uid,kind) if parts[0]=="finance-period-export" else finance_report(c,anchor,uid,kind=kind)
    if path=="finance-estimate" and post:
        with db() as c:
            c.execute("BEGIN")
            return finance_estimate(c,d)
    if path.startswith("finance/") and not post:
        with db() as c:
            c.execute("BEGIN")
            return finance_report(c,path.rsplit("/",1)[-1])
    if path.startswith("finance-export/") and not post:
        with db() as c:
            c.execute("BEGIN")
            return finance_csv(c,path.rsplit("/",1)[-1])
    if path=="verification" and not post:
        with db() as c:
            c.execute("BEGIN")
            return verification_overview(c)
    if path=="verification/review" and post:
        rid=positive_id(d.get("id"));decision=d.get("decision");note=clean(d.get("note"),400,5)
        require(decision in ("reviewed","changes_requested") and d.get("demo_only") is True,"Invalid fictional verification review")
        with db() as c:
            c.execute("BEGIN IMMEDIATE")
            row=c.execute("SELECT * FROM verification_requests WHERE id=?",(rid,)).fetchone()
            require(row,"Verification rehearsal unavailable",404)
            approved_seller(c,row["uid"])
            latest=verification_record(c,row["uid"])
            require(latest and latest["id"]==rid and latest["status"]=="submitted" and not latest["profile_changed"],"Submission changed or already reviewed. Refresh the queue.",409)
            now=int(time.time())
            c.execute("UPDATE verification_requests SET status=?,decided_at=?,note=? WHERE id=?",(decision,now,note,rid))
            account_update(c,row["uid"],"verification","Demo verification preparation "+("reviewed" if decision=="reviewed" else "requires changes")+". See Studio for the owner note. No real verification.",now)
            owner_audit(c,"Fictional verification review",f"Account #{row['uid']} · submission #{rid} · {decision} · {note}")
        return {"ok":True,"identity_verified":False,"commercial_enabled":False}
    if path=="risk" and not post:
        with db() as c:
            c.execute("BEGIN")
            return risk_overview(c,int(time.time()))
    if path=="risk/review" and post:
        uid=positive_id(d.get("uid"));signal=d.get("signal");fingerprint=d.get("fingerprint");decision=d.get("decision");note=clean(d.get("note"),400,5)
        require(isinstance(signal,str) and signal in RISK_SIGNALS and isinstance(fingerprint,str) and re.fullmatch(r"[0-9a-f]{64}",fingerprint) and decision in ("reviewed","follow_up") and d.get("demo_only") is True,"Invalid review")
        with db() as c:
            c.execute("BEGIN IMMEDIATE")
            now=int(time.time())
            current=next((x for x in risk_overview(c,now)["items"] if x["uid"]==uid and x["signal"]==signal and x["fingerprint"]==fingerprint),None)
            require(current,"Signal changed or is no longer current. Refresh risk review.",409)
            c.execute("""INSERT INTO risk_reviews(uid,signal,fingerprint,status,note,updated_at) VALUES(?,?,?,?,?,?)
                ON CONFLICT(uid,signal,fingerprint) DO UPDATE SET status=excluded.status,note=excluded.note,updated_at=excluded.updated_at""",(uid,signal,fingerprint,decision,note,now))
            owner_audit(c,"Demo risk review",f"Account #{uid} · {signal} · {decision} · {note}")
        return {"ok":True,"automatic_restrictions":False}
    if path=="launch" and not post:
        with db() as c:
            c.execute("BEGIN")
            return launch_snapshot(c)
    if path=="launch/check" and post:
        key=d.get("key");status=d.get("status")
        require(key in tuple(x[0] for x in LAUNCH_CHECKS) and status in ("not_started","in_progress","reviewed") and d.get("demo_only") is True,"Invalid readiness update")
        note=clean(d.get("note",""),300,0)
        require(status!="reviewed" or len(note)>=3,"Record the review evidence or follow-up in a short note")
        with db() as c:
            c.execute("BEGIN IMMEDIATE")
            c.execute("""INSERT INTO launch_checks(key,status,note,updated_at) VALUES(?,?,?,?)
                ON CONFLICT(key) DO UPDATE SET status=excluded.status,note=excluded.note,updated_at=excluded.updated_at""",(key,status,note,int(time.time())))
            owner_audit(c,"Launch checklist "+status,key)
        return {"ok":True,"launch_enabled":False}
    if path=="launch/rehearsal" and post:
        uid=d.get("uid");decision=d.get("decision");note=clean(d.get("note",""),400,3)
        require(type(uid)==int and uid>0 and decision in ("reviewed","changes_requested") and d.get("demo_only") is True,"Invalid rehearsal decision")
        with db() as c:
            c.execute("BEGIN IMMEDIATE");approved_seller(c,uid)
            row=c.execute("SELECT status FROM seller_rehearsals WHERE uid=?",(uid,)).fetchone()
            require(row and row["status"]=="submitted","No submitted rehearsal awaiting review",409)
            now=int(time.time())
            c.execute("UPDATE seller_rehearsals SET status=?,decided_at=?,note=? WHERE uid=?",(decision,now,note,uid))
            account_update(c,uid,"rehearsal","Fictional seller checklist "+("reviewed. This is not business or identity verification." if decision=="reviewed" else "needs changes. Check Studio."),now)
            owner_audit(c,"Demo seller checklist "+decision,uid)
        return {"ok":True}
    if path=="support/reply" and post:
        tid=d.get("id");decision=d.get("decision");message=clean(d.get("message"),800,3)
        require(type(tid)==int and tid>0 and decision in ("answered","closed") and d.get("demo_only") is True,"Invalid support decision")
        with db() as c:
            c.execute("BEGIN IMMEDIATE")
            row=c.execute("SELECT uid,status FROM support_tickets WHERE id=?",(tid,)).fetchone()
            require(row,"Ticket not found",404)
            require(row["status"]!="closed" and (row["status"]=="open" or decision=="closed"),"Ticket state changed. Refresh dashboard.",409)
            count=c.execute("SELECT COUNT(*) FROM support_messages WHERE ticket_id=?",(tid,)).fetchone()[0]
            require(count<20 and (decision=="closed" or count<19),"Message limit reached. Close this ticket with a final reply.",409)
            now=int(time.time())
            c.execute("INSERT INTO support_messages(ticket_id,author,message,created_at) VALUES(?,'owner',?,?)",(tid,message,now))
            c.execute("UPDATE support_tickets SET status=?,updated_at=? WHERE id=?",(decision,now,tid))
            account_update(c,row["uid"],"support","Demo support ticket #"+str(tid)+(" closed. View the final reply in Help." if decision=="closed" else " has an owner reply. View Help."),now)
            owner_audit(c,"Demo support "+decision,tid)
        return {"ok":True}
    if path=="export" and not post: return owner_export()
    if path=="case" and post:
        oid=d.get("id"); action=d.get("action")
        require(type(oid)==int and action in ("refund","reject") and d.get("demo_only") is True,"Invalid demo case decision")
        note=clean(d.get("note"),400)
        with db() as c:
            c.execute("BEGIN IMMEDIATE")
            case=case_for_order(c,oid)
            require(case,"Case not found",404)
            target="refunded" if action=="refund" else "rejected"
            if case["state"]!="open":
                require(case["state"]==target and case["decision_note"]==note,"Case already decided. Refresh the dashboard.",409)
                return case
            order=c.execute("SELECT * FROM orders WHERE id=?",(oid,)).fetchone()
            now=int(time.time())
            if action=="refund":
                require(order["delivery_status"]==case["original_status"],"Order status changed. Review manually.",409)
                payment=c.execute("SELECT status,buyer FROM demo_payments WHERE ref=?",(order["demo_payment_ref"],)).fetchone()
                require(payment and payment["status"]=="simulated_success" and payment["buyer"]==order["buyer"],"No matching successful demo payment. Review manually.",409)
                if order["delivery_status"]=="delivered":
                    wallet=demo_wallet(c,order["seller"])
                    require(wallet["available"]>=order["amount"]-order["commission"],
                        "Insufficient unreserved delivered demo earnings. Reject any pending payout to release its balance, or leave case open for manual reconciliation if already paid.",409)
                c.execute("INSERT INTO demo_refunds(order_id,ref,payment_ref,amount,commission,created_at) VALUES(?,?,?,?,?,?)",
                    (oid,demo_ref("R-D-"),order["demo_payment_ref"],order["amount"],order["commission"],now))
                c.execute("UPDATE orders SET delivery_status='refunded',updated_at=? WHERE id=?",(now,oid))
                c.execute("INSERT INTO order_events(order_id,status,created_at) VALUES(?,'refunded',?)",(oid,now))
                # Never automatically restock: historical orders lack reliable product IDs.
            c.execute("UPDATE order_cases SET state=?,decided_at=?,decision_note=? WHERE order_id=?",(target,now,note,oid))
            for uid in (order["buyer"],order["seller"]):
                notify_order(c,uid,oid,"case_"+target,now)
            owner_audit(c,"Demo case "+action,oid)
            return case_for_order(c,oid)
    if path=="payout" and post:
        ref=clean(d.get("ref"),80);action=d.get("action")
        require(action in ("complete","reject") and d.get("demo_only") is True,"Invalid demo payout action")
        with db() as c:
            c.execute("BEGIN IMMEDIATE")
            row=c.execute("SELECT p.*,u.suspended FROM demo_payouts p JOIN users u ON u.id=p.seller WHERE p.ref=?",(ref,)).fetchone()
            require(row,"Payout request not found",404)
            require(row["status"]=="requested","Payout already decided. Refresh the dashboard.",409)
            if action=="complete":
                require(not row["suspended"],"Restore suspended account or reject this demo payout",409)
                require(not case_payout_hold(c,row["seller"]),"Resolve open delivered-order cases before completing this payout; reject to release the reservation",409)
                require(demo_wallet(c,row["seller"])["available"]>=0,"Demo earnings balance is inconsistent",409)
            c.execute("UPDATE demo_payouts SET status=?,decided_at=? WHERE ref=?",("simulated_completed" if action=="complete" else "rejected",int(time.time()),ref))
            account_update(c,row["seller"],"payout","Demo payout "+("completed (simulation only)." if action=="complete" else "rejected. Reserved demo balance released."),int(time.time()))
            owner_audit(c,"Demo payout "+action,ref)
        return {"ok":True}
    if path=="payment-export" and not post:
        out=io.StringIO(newline="");writer=csv.writer(out)
        writer.writerow(["Demo payment reference","Buyer ID","Status","Source","Attempted amount MUR","Demo commission MUR","Checkout","Date UTC","Demo refunded MUR"])
        with db() as c:
            for r in c.execute("SELECT p.*,(SELECT COALESCE(SUM(amount),0) FROM demo_refunds WHERE payment_ref=p.ref) AS refunded FROM demo_payments p ORDER BY created_at DESC,p.rowid DESC LIMIT 10000"):
                writer.writerow([csv_cell(r["ref"]),r["buyer"],r["status"],r["origin"],f'{r["amount"]/100:.2f}',f'{r["commission"]/100:.2f}',csv_cell(r["checkout_id"] or ""),datetime.fromtimestamp(r["created_at"],timezone.utc).isoformat() if r["created_at"] else "",f'{r["refunded"]/100:.2f}'])
            owner_audit(c,"Export demo payments","Latest 10000 payment attempts")
        return ("text/csv; charset=utf-8",out.getvalue().encode("utf-8-sig"))
    if path=="moderation" and not post:
        with db() as c:return moderation_overview(c)
    if path in ("account","moderation/action") and post:
        uid=positive_id(d.get("id"))
        if path=="account":
            require(type(d.get("suspended"))==bool,"Invalid account action")
            action="suspend" if d["suspended"] else "restore"
        else:action=d.get("action")
        require(action in ("warning","strike","suspend","ban","restore"),"Invalid account decision")
        reason=clean(d.get("reason"),400,5)
        with db() as c:
            c.execute("BEGIN IMMEDIATE")
            aid=owner_account_decision(c,uid,action,reason,int(time.time()))
        if action in ("suspend","ban"):close_moderated_rooms(user=uid)
        return {"ok":True,"id":aid}
    if path=="moderation/report" and post:
        rid=positive_id(d.get("id"));state=d.get("status");note=clean(d.get("note"),400,5)
        require(state in ("reviewed","dismissed"),"Invalid report decision")
        with db() as c:
            c.execute("BEGIN IMMEDIATE")
            require(c.execute("UPDATE seller_reports SET status=?,decision_note=?,decided_at=? WHERE id=? AND status='pending'",(state,note,int(time.time()),rid)).rowcount,"Report already reviewed or unavailable",409)
            owner_audit(c,"Review seller report",f"Report #{rid} · {state} · {note}")
        return {"ok":True}
    if path=="moderation/appeal" and post:
        aid=positive_id(d.get("id"));state=d.get("status");note=clean(d.get("note"),400,5)
        require(state in ("accepted","upheld"),"Invalid appeal decision")
        now=int(time.time())
        with db() as c:
            c.execute("BEGIN IMMEDIATE")
            row=c.execute("""SELECT a.status,m.uid,m.id AS action_id,m.action FROM moderation_appeals a
                JOIN moderation_actions m ON m.id=a.action_id WHERE a.id=?""",(aid,)).fetchone()
            require(row and row["status"]=="pending","Appeal already reviewed or unavailable",409)
            c.execute("UPDATE moderation_appeals SET status=?,decision_note=?,decided_at=? WHERE id=?",(state,note,now,aid))
            account_update(c,row["uid"],"moderation","Appeal "+state+": "+note,now)
            # Accepted appeal of the CURRENT restriction restores access. Older appeals never override a newer decision.
            if state=="accepted" and row["action"] in ("suspend","ban"):
                latest=c.execute("SELECT id FROM moderation_actions WHERE uid=? AND action IN ('suspend','ban','restore') ORDER BY id DESC LIMIT 1",(row["uid"],)).fetchone()
                user=c.execute("SELECT suspended FROM users WHERE id=?",(row["uid"],)).fetchone()
                if latest and latest["id"]==row["action_id"] and user["suspended"]:
                    owner_account_decision(c,row["uid"],"restore","Accepted appeal #"+str(aid)+": "+note[:350],now)
            owner_audit(c,"Review account appeal",f"Appeal #{aid} · {state} · {note}")
        return {"ok":True}
    if path=="seller" and post:
        uid=d.get("id");action=d.get("action")
        require(type(uid)==int and uid>0 and isinstance(action,str) and action in ("approve","reject","revoke","restore","review","unreview"),"Invalid seller action")
        with db() as c:
            c.execute("BEGIN IMMEDIATE")
            row=c.execute("SELECT seller_status,suspended,seller_reviewed FROM users WHERE id=?",(uid,)).fetchone()
            require(row,"Seller not found",404)
            state=row["seller_status"]
            transitions={"approve":("pending","approved"),"reject":("pending","rejected"),"revoke":("approved","revoked"),"restore":("revoked","approved")}
            if action in transitions:
                old,new=transitions[action]
                require(state==old,"Seller status changed. Refresh the dashboard.",409)
                if new=="approved": require(not row["suspended"],"Restore the account before approving selling access",409)
                c.execute("UPDATE users SET seller_status=?,seller_reviewed=0,seller_decided_at=? WHERE id=?",(new,int(time.time()),uid))
            else:
                require(state=="approved" and not row["suspended"],"Only active approved sellers can receive a demo review marker",409)
                c.execute("UPDATE users SET seller_reviewed=? WHERE id=?",(int(action=="review"),uid))
            if action in transitions:
                account_update(c,uid,"seller",{"approve":"Seller application approved.","reject":"Seller application rejected.","revoke":"Selling access revoked.","restore":"Selling access restored."}[action],int(time.time()))
            owner_audit(c,"Seller "+action,uid)
        if action=="revoke": close_moderated_rooms(user=uid)
        return {"ok":True}
    if path=="listing" and post:
        pid=d.get("id"); state=d.get("hidden")
        require(type(pid)==int and pid>0 and type(state)==bool,"Invalid listing action")
        with db() as c:
            require(c.execute("SELECT id FROM products WHERE id=?",(pid,)).fetchone(),"Listing not found",404)
            c.execute("UPDATE products SET hidden=? WHERE id=?",(int(state),pid))
            owner_audit(c,"Hide product" if state else "Restore product",pid)
        if state: close_moderated_rooms(product=pid)
        return {"ok":True}
    if path=="review" and post:
        oid=d.get("id"); state=d.get("hidden")
        require(type(oid)==int and type(state)==bool,"Invalid review action")
        with db() as c:
            require(c.execute("SELECT order_id FROM reviews WHERE order_id=?",(oid,)).fetchone(),"Review not found",404)
            c.execute("UPDATE reviews SET hidden=? WHERE order_id=?",(int(state),oid))
            owner_audit(c,"Hide review" if state else "Restore review",oid)
        return {"ok":True}
    if path=="broadcast" and post:
        rid=clean(d.get("id"),100)
        with lock:
            prune_rooms()
            require(rid in rooms,"Broadcast has already ended",404)
            del rooms[rid]
        with db() as c: owner_audit(c,"End broadcast",rid)
        return {"ok":True}
    raise Problem("Not found",404)

ASSETS={"/owner":("owner.html","text/html; charset=utf-8"),"/owner.js":("owner.js","application/javascript; charset=utf-8"),"/owner.css":("owner.css","text/css; charset=utf-8"),"/":("index.html","text/html; charset=utf-8"),"/app.js":("app.js","application/javascript; charset=utf-8"),"/live.js":("live.js","application/javascript; charset=utf-8"),"/styles.css":("styles.css","text/css; charset=utf-8"),"/previous-demo.html":("previous-demo.html","text/html; charset=utf-8")}
ASSETS.update({"/finance.js":("finance.js","application/javascript; charset=utf-8"),"/manifest.webmanifest":("manifest.webmanifest","application/manifest+json"),
               "/sw.js":("sw.js","application/javascript; charset=utf-8"),
               "/icon-192.png":("icon-192.png","image/png"),"/icon-512.png":("icon-512.png","image/png")})
class Handler(BaseHTTPRequestHandler):
    def send(self, status, data, mime="application/json; charset=utf-8", challenge=False):
        if not isinstance(data,bytes): data=json.dumps(data).encode()
        self.send_response(status)
        self.send_header("Content-Type",mime); self.send_header("Content-Length",str(len(data)))
        self.send_header("Cache-Control","no-store")
        self.send_header("X-Content-Type-Options","nosniff")
        self.send_header("Referrer-Policy","no-referrer")
        self.send_header("X-Frame-Options","DENY")
        self.send_header("X-Robots-Tag","noindex, nofollow")
        self.send_header("Permissions-Policy","camera=(self), microphone=(self), geolocation=(), payment=()")
        self.send_header("Cross-Origin-Resource-Policy","same-origin")
        if challenge: self.send_header("WWW-Authenticate",'Basic realm="VYRO private preview"')
        self.end_headers()
        if self.command=="HEAD": return
        try: self.wfile.write(data)
        except (BrokenPipeError,ConnectionResetError): pass
    def do_HEAD(self):
        if urlsplit(self.path).path=="/":
            return self.send(200,b"","text/plain; charset=utf-8")
        return self.send(405,{"error":"Method not allowed"})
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
                require(self.headers.get("Sec-Fetch-Site","")!="cross-site","Cross-site requests are not allowed",403)
                n=int(self.headers.get("Content-Length","0"))
                require(0<n<=330000,"Invalid request size",413)
                require(self.headers.get("Content-Type","").split(";")[0]=="application/json","JSON required",415)
                d=json.loads(self.rfile.read(n)); require(isinstance(d,dict),"Invalid request")
            if path.startswith("/api/owner/"):
                result=owner_route(path[11:],post,d,self.headers.get("X-Vyro-Owner-Token",""))
            else:
                result=route(path,post,d,self.headers.get("X-Vyro-Token",""),browser_label(self.headers.get("User-Agent","")))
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
    print(f"VYRO LIVE 31.0 private test listening on {port}",flush=True)
    ThreadingHTTPServer(("0.0.0.0",port),Handler).serve_forever()
