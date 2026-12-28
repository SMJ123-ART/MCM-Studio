"""Isolated, single-process team service. Only Studio routes are mounted."""
import gzip
import json
import hashlib
import re
import secrets
import sqlite3
import tempfile
import threading
import time
from contextlib import closing
from datetime import timedelta
from pathlib import Path

from flask import Flask, abort, g, jsonify, redirect, render_template, request, send_from_directory, session
from markupsafe import escape
from werkzeug.security import check_password_hash, generate_password_hash

from . import simulation
from .config import _atomic_write_json
from .connections import AGENT_ROLES, Connections
from .mcm import Failure, Studio
from .store import TriBodyStore
import os

# Optional sub-path mount (for example /mcm behind a reverse proxy that strips the prefix).
P = os.environ.get("MCM_URL_PREFIX", "").strip().rstrip("/")
if P and (not P.startswith("/") or "//" in P or any(c in P for c in " <>\"'?")):
    P = ""

WEB = Path(__file__).resolve().parents[1] / "web"
LIBRARY = Path(__file__).resolve().parents[1] / "library"
ASSETS = {"research.css","research.js","studio.js","studio-data.js","studio-api.js","studio.css","studio-icon.svg","favicon.svg",
          "manifest.webmanifest", "fonts/InstrumentSerif-Regular.woff2","fonts/InstrumentSerif-Italic.woff2",
          "fonts/Manrope-Variable.woff2"}
TEAM_ROLES = ("hub", "executor", "coder", "scribe", "advisor")
ROLE_LABEL = {"hub": "查题拆题", "executor": "建模师", "coder": "程序员", "scribe": "论文写作", "advisor": "审稿官"}
SCHEMA = """
CREATE TABLE IF NOT EXISTS users(id INTEGER PRIMARY KEY, name TEXT UNIQUE COLLATE NOCASE, pw TEXT);
CREATE TABLE IF NOT EXISTS rooms(id TEXT PRIMARY KEY, owner INTEGER, title TEXT, personal INTEGER);
CREATE TABLE IF NOT EXISTS members(room TEXT, uid INTEGER, PRIMARY KEY(room,uid));
CREATE TABLE IF NOT EXISTS invites(digest TEXT PRIMARY KEY, room TEXT, expires INTEGER);
CREATE TABLE IF NOT EXISTS sessions(token TEXT PRIMARY KEY, uid INTEGER, expires INTEGER);
CREATE TABLE IF NOT EXISTS attempts(name TEXT PRIMARY KEY, since INTEGER, count INTEGER);
CREATE TABLE IF NOT EXISTS roles(room TEXT, uid INTEGER, role TEXT, PRIMARY KEY(room,uid,role));
"""


def digest(token):
    return hashlib.sha256(token.encode()).hexdigest()


def create_app(root, *, local=False):
    root = Path(root).resolve()
    root.mkdir(parents=True, exist_ok=True, mode=0o700)
    secret = root / "session.key"
    if not secret.exists():
        with secret.open("xb") as f:
            f.write(secrets.token_bytes(32))
    app = Flask(__name__, static_folder=None, template_folder="team_templates")
    app.jinja_env.globals["base"] = P
    app.config.update(SECRET_KEY=secret.read_bytes(), SESSION_COOKIE_SECURE=not local,
                      SESSION_COOKIE_NAME="studio_local" if local else "__Host-studio",
                      SESSION_COOKIE_HTTPONLY=True, SESSION_COOKIE_SAMESITE="Lax",
                      PERMANENT_SESSION_LIFETIME=timedelta(hours=12), MAX_CONTENT_LENGTH=1048576)
    database = root / "users.sqlite"
    with closing(sqlite3.connect(database)) as db:
        db.executescript(SCHEMA)
    lock = threading.RLock()
    guests = {}
    links_map = {}
    links_dir = root / "connections"

    def links_for(rid):
        with lock:
            links = links_map.get(rid)
            if links is None:
                safe = "".join(c for c in str(rid) if c.isalnum() or c in "-_")[:80] or "room"
                links = Connections(online=True, storage=links_dir / (safe + ".json"))
                links_map[rid] = links
            return links

    def guest_studio():
        now = time.monotonic()
        for key, (last, folder, _) in list(guests.items()):
            if now-last > 7200:
                guests.pop(key)
                folder.cleanup()
        key = session["guest"]
        if key in guests:
            _, folder, service = guests[key]
        else:
            if len(guests) >= 128:
                raise Failure(503, "访客体验已满，请稍后再试")
            folder = tempfile.TemporaryDirectory(prefix="mcm-guest-")
            # Guests start from an empty workspace (no preloaded problem or progress).
            service = Studio(TriBodyStore(Path(folder.name)), simulation)
            service.connections = Connections(online=True)
        guests[key] = (now, folder, service)
        return service

    @app.cli.command("invite")
    def invite():
        """Issue a one-use registration code, valid for one day."""
        code = secrets.token_urlsafe(24)
        with closing(sqlite3.connect(database)) as db, db:
            db.execute("INSERT INTO invites VALUES(?,NULL,?)", (digest(code), time.time()+86400))
        print(code)

    @app.before_request
    def identify():
        g.db = sqlite3.connect(database,timeout=10)
        g.db.row_factory = sqlite3.Row
        g.user = g.db.execute("SELECT u.id,u.name FROM sessions s JOIN users u ON u.id=s.uid "
                              "WHERE token=? AND expires>?",(session.get("token",""),time.time())).fetchone()
        if "csrf" not in session:
            session["csrf"] = secrets.token_urlsafe(32)
        if request.endpoint == "guest_api" and "guest" not in session:
            abort(401)
        if (request.endpoint == "guest_api" or (request.endpoint == "api" and g.user)) and request.headers.get("X-MCM-CSRF") != session["csrf"]:
            abort(403)
        if request.method in ("POST","PUT","DELETE","PATCH"):
            token = request.headers.get("X-MCM-CSRF") or request.form.get("csrf","")
            if not secrets.compare_digest(token.encode(),session["csrf"].encode()):
                abort(403)
        if request.endpoint == "home" and not g.user:
            return redirect(P + "/try/")
        if request.endpoint not in (None,"auth","assets","health","guest","guest_api","library_file") and not g.user:
            if request.method=="GET" and request.endpoint in ("home","room"):
                return redirect(P + "/login")
            abort(401)

    @app.teardown_request
    def close(_):
        if "db" in g:
            g.db.close()

    @app.after_request
    def protect(response):
        if request.endpoint == "library_file":
            response.headers.update({"Cache-Control": "private, max-age=1800",
                                     "X-Content-Type-Options": "nosniff"})
            return response
        response.headers.update({"Cache-Control":"private, no-store","Referrer-Policy":"no-referrer",
            "X-Content-Type-Options":"nosniff","X-Frame-Options":"DENY",
            "Content-Security-Policy":"default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline'; "
            "img-src 'self' data:; object-src 'none'; base-uri 'none'; frame-ancestors 'none'; form-action 'self'"})
        if hasattr(g, "nonce"):
            key = "Content-Security-Policy"
            response.headers[key] = response.headers[key].replace("script-src 'self'", f"script-src 'self' 'nonce-{g.nonce}'")
        if request.endpoint == "assets" and response.status_code in (200,304):
            response.headers["Cache-Control"] = "private, max-age=1800"
        if request.endpoint in ("guest","assets","guest_api","api") and response.status_code == 200 and (
                response.mimetype in ("application/javascript","text/javascript","application/json","text/css","text/html")):
            response.vary.add("Accept-Encoding")
            if request.accept_encodings["gzip"] and not response.headers.get("Content-Encoding"):
                response.direct_passthrough = False
                data = response.get_data()
                if len(data) > 1024:
                    response.set_data(gzip.compress(data, compresslevel=5))
                    response.headers["Content-Encoding"] = "gzip"
                    response.headers.pop("ETag",None)
        return response

    @app.errorhandler(Failure)
    def failure(exc):
        return jsonify(ok=False,error=str(exc)),exc.status

    @app.errorhandler(401)
    @app.errorhandler(403)
    @app.errorhandler(400)
    @app.errorhandler(413)
    @app.errorhandler(415)
    def denied(exc):
        msg={401:"登录已过期，请重新登录",403:"无权访问或页面已过期",413:"文件过大"}.get(exc.code,"请求无效")
        if "/api/" in request.path:
            return jsonify(ok=False,error=msg),exc.code
        return render_template("portal.html",error=msg),exc.code

    @app.get("/healthz")
    def health():
        return jsonify(ok=True,simulation=True)

    @app.get("/library/<path:file>")
    def library_file(file):
        base = LIBRARY.resolve()
        candidate = (base / file).resolve()
        if not candidate.is_relative_to(base) or not candidate.is_file() or candidate.suffix not in (".pdf", ".csv", ".xlsx", ".zip", ".txt"):
            abort(404)
        return send_from_directory(base, candidate.relative_to(base).as_posix())

    @app.get("/<path:file>")
    def assets(file):
        if file not in ASSETS:
            abort(404)
        return send_from_directory(WEB,file)

    def make_room(uid,title,personal):
        rid = secrets.token_hex(16)
        g.db.execute("INSERT INTO rooms VALUES(?,?,?,?)",(rid,uid,title,int(personal)))
        g.db.execute("INSERT INTO members VALUES(?,?)",(rid,uid))
        return rid

    def redeem(code,uid,registration=False):
        row = g.db.execute("SELECT * FROM invites WHERE digest=? AND expires>?",
                           (digest(code.strip()),time.time())).fetchone()
        if not row or (not registration and not row["room"]):
            raise ValueError("邀请码无效、已使用或过期")
        if row["room"]:
            g.db.execute("INSERT OR IGNORE INTO members VALUES(?,?)",(row["room"],uid))
        g.db.execute("DELETE FROM invites WHERE digest=?",(row["digest"],))

    @app.route("/login",methods=["GET","POST"])
    def auth():
        if g.user:
            return redirect(P + "/")
        if request.method=="GET":
            return render_template("portal.html",login=True)
        name = request.form.get("name","").strip()
        pw = request.form.get("password","")
        register = request.form.get("action")=="register"
        now = int(time.time())
        try:
            if not re.fullmatch(r"[\w.-]{2,32}",name) or not 10<=len(pw)<=128:
                raise ValueError("用户名 2–32 位，密码 10–128 位")
            with g.db:
                g.db.execute("DELETE FROM attempts WHERE since<?",(now-300,))
                for key,limit in (("user:"+name.casefold(),10),("ip:"+str(request.remote_addr),40)):
                    g.db.execute("INSERT INTO attempts VALUES(?,?,1) ON CONFLICT(name) DO UPDATE SET count=count+1",(key,now))
                    if g.db.execute("SELECT count FROM attempts WHERE name=?",(key,)).fetchone()[0]>limit:
                        raise ValueError("尝试过多，请五分钟后再试")
            with g.db:
                if register:
                    g.db.execute("BEGIN IMMEDIATE")
                    code=request.form.get("code","").strip()
                    if not g.db.execute("SELECT 1 FROM invites WHERE digest=? AND expires>?",(digest(code),now)).fetchone():
                        raise ValueError("请输入有效邀请码")
                    uid=g.db.execute("INSERT INTO users(name,pw) VALUES(?,?)",(name,generate_password_hash(pw))).lastrowid
                    make_room(uid,"个人工作区",True)
                    redeem(code,uid,True)
                else:
                    user=g.db.execute("SELECT * FROM users WHERE name=?",(name,)).fetchone()
                    if not user or not check_password_hash(user["pw"],pw):
                        raise ValueError("用户名或密码错误")
                    uid=user["id"]
                session.clear()
                session.permanent=True
                session["token"]=secrets.token_urlsafe(32)
                g.db.execute("DELETE FROM sessions WHERE expires<=?",(now,))
                g.db.execute("INSERT INTO sessions VALUES(?,?,?)",(session["token"],uid,now+43200))
                g.db.execute("DELETE FROM attempts WHERE name=?",("user:"+name.casefold(),))
            return redirect(P + "/")
        except (sqlite3.IntegrityError,ValueError) as exc:
            error=str(exc) if isinstance(exc,ValueError) else "用户名已被使用"
            return render_template("portal.html",login=True,error=error),400

    @app.post("/logout")
    def logout():
        with g.db:
            g.db.execute("DELETE FROM sessions WHERE token=?",(session["token"],))
        session.clear()
        return redirect(P + "/login")

    def access(rid,owner=False):
        row=g.db.execute("SELECT r.* FROM rooms r JOIN members m ON r.id=m.room WHERE r.id=? AND m.uid=?",
                         (rid,g.user["id"])).fetchone()
        if not row or (owner and row["owner"]!=g.user["id"]):
            abort(403)
        return row

    def studio(rid):
        service = Studio(TriBodyStore(root/"rooms"/rid),simulation=simulation)
        service.connections = links_for(rid)
        return service

    def team_info(rid, me=None):
        row=g.db.execute("SELECT owner,personal,title FROM rooms WHERE id=?",(rid,)).fetchone()
        members=g.db.execute("SELECT u.id,u.name FROM users u JOIN members m ON u.id=m.uid "
                             "WHERE m.room=? ORDER BY u.id",(rid,)).fetchall()
        role_rows=g.db.execute("SELECT uid,role FROM roles WHERE room=?",(rid,)).fetchall()
        role_map={}
        for r in role_rows:
            if r["role"] in TEAM_ROLES:
                role_map.setdefault(r["uid"],[]).append(r["role"])
        people=[dict(id=r["id"],name=r["name"],roles=role_map.get(r["id"],[]),owner=r["id"]==row["owner"])
                for r in members]
        mine=next((p for p in people if p["id"]==me),None)
        return dict(room=rid,personal=bool(row["personal"]),title=row["title"],owner=row["owner"],members=people,
                    me=mine,roles=[dict(key=k,label=ROLE_LABEL[k]) for k in TEAM_ROLES])

    def role_allowed(rid, uid, role):
        assigned={r["uid"] for r in g.db.execute("SELECT uid FROM roles WHERE room=? AND role=?",(rid,role)).fetchall()}
        return not assigned or uid in assigned

    def set_roles(rid, row):
        if row["personal"]:
            raise Failure(403, "个人工作区无需分工")
        body=request.get_json()
        if not isinstance(body,dict):
            abort(400)
        uid, roles = body.get("uid"), body.get("roles")
        if type(uid) is not int or not isinstance(roles,list) or not all(isinstance(r,str) for r in roles):
            raise Failure(400, "分工参数无效")
        roles=list(dict.fromkeys(roles))
        if any(r not in TEAM_ROLES for r in roles):
            raise Failure(400, "未知角色")
        if not g.db.execute("SELECT 1 FROM members WHERE room=? AND uid=?",(rid,uid)).fetchone():
            raise Failure(400, "成员不存在")
        if uid!=g.user["id"] and row["owner"]!=g.user["id"]:
            raise Failure(403, "只有团队创建者可以调整其他成员的分工")
        with g.db:
            g.db.execute("DELETE FROM roles WHERE room=? AND uid=?",(rid,uid))
            g.db.executemany("INSERT INTO roles VALUES(?,?,?)",[(rid,uid,r) for r in roles])
        return jsonify(ok=True, team=team_info(rid,g.user["id"]))

    @app.get("/")
    def home():
        rows=g.db.execute("SELECT r.* FROM rooms r JOIN members m ON m.room=r.id "
                          "WHERE m.uid=? ORDER BY personal DESC,r.rowid DESC",(g.user["id"],)).fetchall()
        people={r["id"]:g.db.execute("SELECT u.id,u.name FROM users u JOIN members m ON u.id=m.uid "
                                     "WHERE m.room=?",(r["id"],)).fetchall() for r in rows}
        roles={r["id"]:team_info(r["id"]) for r in rows}
        return render_template("portal.html",rooms=rows,people=people,roles=roles)

    @app.post("/manage")
    def manage():
        uid=g.user["id"]
        action=request.form.get("action")
        rid=request.form.get("room","")
        with lock,g.db:
            g.db.execute("BEGIN IMMEDIATE")
            if action=="join":
                try:
                    redeem(request.form.get("code",""),uid)
                except ValueError:
                    abort(400)
            elif action=="create":
                title=request.form.get("title","").strip()
                if not 1<=len(title)<=48:
                    abort(400)
                if g.db.execute("SELECT count(*) FROM rooms WHERE owner=?",(uid,)).fetchone()[0]>=31:
                    abort(403)
                if request.form.get("copy"):
                    source=access(rid,True)
                    if not source["personal"]:
                        abort(403)
                    src=studio(rid)
                    db=src.read()
                    pid=db.get("selected")
                    if not pid:
                        return render_template("portal.html",error="个人区尚未选题，请先选题或创建空团队。"),400
                    w=db["work"][pid]
                    target=make_room(uid,title,False)
                    dst=studio(target)
                    _atomic_write_json(dst.path,dict(selected=pid,work={pid:w}))
                    _atomic_write_json(dst.store.tasks_path,[t for t in src.store.get_tasks() if t["task_id"] in w.get("tasks",[])])
                    _atomic_write_json(dst.store.decisions_path,[d for d in src.store.get_decisions() if d["decision_id"]==w.get("decision_id")])
                else:
                    make_room(uid,title,False)
            else:
                row=access(rid,True)
                if row["personal"]:
                    abort(403)
                if action=="invite":
                    code=secrets.token_urlsafe(24)
                    g.db.execute("DELETE FROM invites WHERE room=? OR expires<=?",(rid,time.time()))
                    g.db.execute("INSERT INTO invites VALUES(?,?,?)",(digest(code),rid,time.time()+86400))
                    return render_template("portal.html",code=code,title=row["title"])
                elif action=="cancel":
                    g.db.execute("DELETE FROM invites WHERE room=?",(rid,))
                elif action=="remove":
                    removed=request.form.get("uid")
                    g.db.execute("DELETE FROM members WHERE room=? AND uid=? AND uid<>?",(rid,removed,uid))
                    g.db.execute("DELETE FROM roles WHERE room=? AND uid=?",(rid,removed))
                else:
                    abort(400)
        return redirect(P + "/")

    @app.get("/try/")
    def guest():
        if g.user:
            return redirect(P + "/")
        if "guest" not in session:
            session["guest"] = secrets.token_urlsafe(24)
        with lock:
            state = guest_studio().handle("GET","state",{},True)
        # Only trusted application code receives the nonce. Escape all markup in user data.
        g.nonce = secrets.token_urlsafe(24)
        initial = json.dumps(state,ensure_ascii=False).replace("<", r"\u003c")
        text = studio_page()
        css = re.sub(r"@font-face\s*\{[^}]*\}", "", (WEB/"studio.css").read_text(encoding="utf8"))
        css += (WEB/"research.css").read_text(encoding="utf8")
        text = re.sub(r'<link rel="stylesheet" href="[^"]*research\.css[^"]*">', '', text)
        text = re.sub(r'<link rel="stylesheet" href="[^"]*studio\.css[^"]*">', lambda _: '<style>'+css+'</style>', text)
        text = text.replace(f'<link rel="manifest" href="{P}/manifest.webmanifest">','')
        text = text.replace(f'href="{P}/studio-icon.svg"', 'href="data:,"')
        scripts = f'<script type="application/json" id="guest-state">{initial}</script>'
        for name in ("studio-data.js","studio-api.js","research.js","studio.js"):
            text = re.sub(rf'<script src="{re.escape(P)}/{re.escape(name)}(?:\?[^"]*)?" defer></script>', '', text)
            code = (WEB/name).read_text(encoding="utf8")
            scripts += f'<script nonce="{g.nonce}">{code}</script>'
        text = text.replace("</body>", scripts+"</body>")
        text = text.replace('<span class="sprint-chip" title="MCM/ICM 四天冲刺"><i></i>MCM/ICM · 4 DAYS</span>',
                            f'<a class="rooms-link" href="{P}/login">登录团队</a>')
        return text.replace(f'<a class="rooms-link" href="{P}/login">登录团队</a>',
                            f'<span class="guest-note" style="font-size:12px;color:#d7ff3f">访客体验 · 临时草稿请及时导出</span><a class="rooms-link" href="{P}/login">登录团队</a>')

    LONG_ROUTES = ("connections","coach","datasets","literature")

    @app.route("/try/api/mcm/<path:route>", methods=["GET","POST","PUT"])
    def guest_api(route):
        with lock:
            if request.content_length and request.content_length > 262144:
                abort(413)
            service = guest_studio()
            if route not in LONG_ROUTES:
                return dispatch(service,route)
        return dispatch(service,route)

    def studio_page():
        text=(WEB/"index.html").read_text(encoding="utf8").replace('href="./',f'href="{P}/').replace('src="./',f'src="{P}/')
        text=text.replace('href="/manifest.webmanifest"',f'href="{P}/manifest.webmanifest"')
        text=text.replace('href="/studio-icon.svg"',f'href="{P}/studio-icon.svg"')
        return text.replace("<head>",f'<head><meta name="mcm-csrf" content="{session["csrf"]}"><meta name="mcm-base" content="{P}">')

    @app.get("/w/<rid>/")
    def room(rid):
        row=access(rid)
        text=studio_page()
        if row["owner"]!=g.user["id"]:
            text=text.replace('id="taskHubReset"', 'id="taskHubReset" hidden')
        return text.replace('<span class="sprint-chip" title="MCM/ICM 四天冲刺"><i></i>MCM/ICM · 4 DAYS</span>',
                            f'<a class="rooms-link" href="{P}/">← {escape(row["title"])}</a>')

    @app.route("/w/<rid>/api/mcm/<path:route>",methods=["GET","POST","PUT"])
    def api(rid,route):
        with lock:
            row=access(rid)
            if route=="team/roles":
                return set_roles(rid,row)
            if row["owner"]!=g.user["id"] and route in ("reset","method/select","problem/select","decision/resolve"):
                raise Failure(403,"请由团队创建者选题、拍板或重置")
            if route=="connections" and request.method=="POST" and row["owner"]!=g.user["id"]:
                body=request.get_json()
                if not isinstance(body,dict):
                    abort(400)
                action,target=body.get("action"),body.get("role")
                if action=="apply" and body.get("all"):
                    raise Failure(403,"只有团队创建者可以应用到全部四个角色")
                if action=="connect" and body.get("scope")=="missing":
                    raise Failure(403,"只有团队创建者可以补齐全部角色的 API")
                if action=="clear" and target not in AGENT_ROLES:
                    raise Failure(403,"只有团队创建者可以清除全部密钥")
                if target not in AGENT_ROLES:
                    raise Failure(403,"只能配置自己负责角色的 API")
                assigned={r["role"] for r in g.db.execute("SELECT role FROM roles WHERE room=? AND uid=?",(rid,g.user["id"])).fetchall()}
                if target not in assigned:
                    raise Failure(403,"只能配置自己负责角色的 API")
            service=studio(rid)
            if request.method=="POST" and route in ("task/advance","review"):
                body=request.get_json()
                if not isinstance(body,dict):
                    abort(400)
                if route=="task/advance":
                    task=next((t for t in service.store.get_tasks() if t.get("task_id")==body.get("task_id")),None)
                    role=task.get("owner") if task else None
                    if role in ("executor","coder") and not role_allowed(rid,g.user["id"],role):
                        raise Failure(403,"该任务由负责「"+ROLE_LABEL[role]+"」的成员推进，请先在团队分工中认领")
                elif not role_allowed(rid,g.user["id"],"advisor"):
                    raise Failure(403,"审稿由负责「审稿官」的成员提交，请先在团队分工中认领")
            if request.method=="POST" and route=="artifacts/update":
                body=request.get_json()
                if not isinstance(body,dict):
                    abort(400)
                if body.get("role") in ("executor","coder") and not role_allowed(rid,g.user["id"],body["role"]):
                    raise Failure(403,"该成果由负责「"+ROLE_LABEL[body["role"]]+"」的成员修改，请先在团队分工中认领")
            if route not in LONG_ROUTES:
                return dispatch(service,route,rid)
        return dispatch(service,route,rid)

    def dispatch(service,route,rid=None):
        if request.method not in ("GET","POST","PUT"):
            abort(400)
        body=request.args.to_dict() if request.method=="GET" else request.get_json()
        if not isinstance(body,dict):
            abort(400)
        try:
            data=service.handle(request.method,route,body,True)
            if rid and request.method=="GET" and route=="connections" and isinstance(data,dict):
                row=g.db.execute("SELECT owner,personal FROM rooms WHERE id=?",(rid,)).fetchone()
                if row and row["owner"]==g.user["id"]:
                    data["editable"]=list(AGENT_ROLES)
                    data["canAll"]=True
                else:
                    roles=[r["role"] for r in g.db.execute("SELECT role FROM roles WHERE room=? AND uid=?",(rid,g.user["id"])).fetchall()
                           if r["role"] in AGENT_ROLES]
                    data["editable"]=roles
                    data["canAll"]=False
            if rid and request.method=="GET" and route=="state" and isinstance(data,dict):
                info=team_info(rid,g.user["id"])
                data["team"]=info
                for task in data.get("tasks") or []:
                    if not isinstance(task,dict):
                        continue
                    role=task.get("owner")
                    assigned=[m["name"] for m in info["members"] if role in m["roles"]]
                    task["assignees"]=assigned
                    task["can_advance"]=(not assigned) or any(role in m["roles"] and m["id"]==g.user["id"] for m in info["members"])
            return jsonify(data)
        except (ValueError,TypeError,KeyError,IndexError,AttributeError,RecursionError):
            abort(400)
    return app
