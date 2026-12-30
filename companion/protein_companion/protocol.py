"""Authenticated v1 job/result transport; never trust decoded model output."""
import base64, hashlib, json, os, re
from datetime import datetime, timezone
from pathlib import Path
from cryptography.hazmat.primitives.ciphers.aead import AESGCM
from jsonschema import Draft202012Validator, FormatChecker

MAX_PLAINTEXT = 16 * 1024 * 1024
MAX_FILE = ((MAX_PLAINTEXT + 16) * 4 + 2) // 3 + 2048
TTL_MS = 72 * 60 * 60 * 1000
SCHEMA = json.loads((Path(__file__).resolve().parents[2] / "packages/contracts/Companion-Protocol-v1.schema.json").read_text(encoding="utf-8"))
FORMATS = FormatChecker()
@FORMATS.checks("uuid")
def uuid4(v):
    return isinstance(v,str) and re.fullmatch(r"[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}",v) is not None
@FORMATS.checks("date-time")
def iso(v):
    try:
        return isinstance(v,str) and re.fullmatch(r"\d{4}-\d\d-\d\dT\d\d:\d\d:\d\d\.\d{3}Z",v) is not None and stamp(ms(v))==v
    except (ValueError, OverflowError, OSError, TypeError): return False

def ms(v): return int(datetime.fromisoformat(v.replace("Z","+00:00")).timestamp()*1000+0.5)
def stamp(v): return datetime.fromtimestamp(v/1000,timezone.utc).isoformat(timespec="milliseconds").replace("+00:00","Z")
def now_ms(): return int(datetime.now(timezone.utc).timestamp()*1000)
def canonical(v):
    """RFC 8785 for this contract's constrained domain (strings, integers, booleans, null)."""
    if v is None or isinstance(v,bool): return json.dumps(v)
    if isinstance(v,str):
        v.encode("utf-8",errors="strict") # reject lone surrogates
        return json.dumps(v,ensure_ascii=False,separators=(",",":"))
    if type(v) is int and abs(v)<=9007199254740991: return str(v)
    if isinstance(v,list): return "["+",".join(canonical(x) for x in v)+"]"
    if isinstance(v,dict): return "{"+",".join(canonical(k)+":"+canonical(v[k]) for k in sorted(v,key=lambda k:k.encode("utf-16-be")))+"}"
    raise ValueError("INVALID_CANONICAL_VALUE")

def parse(text):
    def pairs(items):
        out={}
        for k,v in items:
            if k in out: raise ValueError("DUPLICATE_JSON_KEY")
            out[k]=v
        return out
    return json.loads(text,object_pairs_hook=pairs,parse_constant=lambda _: (_ for _ in ()).throw(ValueError("INVALID_NUMBER")))
def shape(name,v):
    validator=Draft202012Validator({"$ref":"#/$defs/"+name,"$defs":SCHEMA["$defs"]},format_checker=FORMATS)
    if not validator.is_valid(v): raise ValueError("SCHEMA_INVALID")
    canonical(v)
    return v
def identity(j): return {k:j[k] for k in ("protocolVersion","jobId","ownerType","ownerId","baseRevision","nonce","inputDigest","createdAt","expiresAt")}
def digest(j): return hashlib.sha256(canonical({k:v for k,v in j.items() if k!="inputDigest"}).encode()).hexdigest()
def window(c,e,at=None):
    at=now_ms() if at is None else at
    if not iso(c) or not iso(e) or ms(c)>at+300000 or not ms(c)<ms(e)<=ms(c)+TTL_MS or ms(e)<=at:
        raise ValueError("EXPIRED_OR_INVALID_TIME")
def distinct(xs): return len(xs)==len(set(xs))
def validate_job(j,at=None):
    shape("job",j);window(j["createdAt"],j["expiresAt"],at)
    if digest(j)!=j["inputDigest"]: raise ValueError("HASH_MISMATCH")
    p=j["payload"]; refs=[x["foodRefId"] for x in p["candidateRefs"]]
    if not distinct(refs) or not distinct([m["id"] for m in p["media"]]) or not distinct([f["factId"] for f in p["validatedFacts"]]): raise ValueError("DUPLICATE_INPUT")
    if p["kind"]=="interpret_text":
        if not p["text"].strip() or p["media"]: raise ValueError("INVALID_TEXT_JOB")
    elif not p["media"]: raise ValueError("MEDIA_REQUIRED")
    if p["kind"]=="recognize_food" and (p["text"]!="" or not refs or p["media"][0]["role"]!="main" or any(m["role"]!="angle" for m in p["media"][1:])):raise ValueError("INVALID_VISUAL_JOB")
    for m in p["media"]:
        window(m["createdAt"],m["expiresAt"],at)
        data=base64.b64decode(m["contentB64"],validate=True)
        magic=(data.startswith(b"\xff\xd8\xff") if m["mime"]=="image/jpeg" else data.startswith(b"\x89PNG\r\n\x1a\n") if m["mime"]=="image/png" else data[:4]==b"RIFF" and data[8:12]==b"WEBP")
        if ms(m["expiresAt"])<ms(j["expiresAt"]) or len(data)>2*1024*1024 or not magic or base64.b64encode(data).decode()!=m["contentB64"] or hashlib.sha256(data).hexdigest()!=m["sha256"]: raise ValueError("MEDIA_INVALID")
    return j

QUESTIONS={
    "food_identity":"Makanan atau bahan mana yang dimaksud?",
    "portion":"Berapa porsi atau berat yang benar-benar dimakan?",
    "preparation":"Bahan ini dimasak dengan cara apa?",
    "consumption_intent":"Ini untuk cek gizi saja atau benar-benar lu konsumsi?",
    "label_basis":"Angka pada label berlaku untuk basis apa?",
    "photo_detail":"Bagian mana yang belum terlihat jelas?",
    "ingredients":"Bahan tambahan apa saja yang diketahui?"
}
def asked_keys(j): return {f["text"].removeprefix("already_asked:") for f in j["payload"]["validatedFacts"] if f["kind"]=="context" and f["sourceRef"]=="clarification-budget" and f["text"].startswith("already_asked:")}
def validate_proposal(p,j):
    shape("proposal",p);payload=j["payload"]
    refs={x["foodRefId"] for x in payload["candidateRefs"]}; mids={m["id"] for m in payload["media"]}
    candidates=[x["foodRefId"] for x in p["candidates"]]; questions=[x["questionKey"] for x in p["questions"]]
    if not distinct(candidates) or not set(candidates)<=refs: raise ValueError("UNKNOWN_REFERENCE")
    if len(questions)>payload["remainingQuestions"] or not distinct(questions) or not set(questions)<=QUESTIONS.keys() or set(questions)&asked_keys(j): raise ValueError("QUESTION_BUDGET")
    if any(x["mediaId"] is not None and x["mediaId"] not in mids for x in p["observations"]) or any(x["mediaId"] not in mids or (x["uncertain"] or x["basis"]=="unknown") and x["value"] is not None for x in p["labelFields"]): raise ValueError("UNVERIFIED_MEDIA")
    if payload["kind"]=="interpret_text" and (p["labelFields"] or any(x["mediaId"] is not None or x["kind"] in ("visible_food","image_role","label_text") for x in p["observations"])): raise ValueError("TEXT_ONLY_RESULT")
    if payload["kind"]=="recognize_food" and (p["labelFields"] or any(x["portionBasisHint"] for x in p["candidates"]) or any(o["mediaId"] is None or o["kind"] not in ("visible_food","image_role","uncertain") for o in p["observations"]) or p["status"]!="failed" and (p["status"]!="partial" or p["intent"]!="ambiguous")):raise ValueError("UNVERIFIED_VISUAL_RESULT")
    if p["status"]=="failed" and any(p[k] for k in ("candidates","questions","observations","labelFields")): raise ValueError("FAILED_HAS_PROPOSAL")
    return p
def b64(b): return base64.urlsafe_b64encode(b).decode().rstrip("=")
def unb64(v,maxbytes):
    if not isinstance(v,str) or not re.fullmatch(r"[A-Za-z0-9_-]+",v) or len(v)>(maxbytes*4+2)//3+3: raise ValueError("INVALID_BASE64")
    b=base64.urlsafe_b64decode(v+"="*(-len(v)%4))
    if len(b)>maxbytes or b64(b)!=v: raise ValueError("INVALID_BASE64")
    return b
def key(password,salt):
    raw=password.encode("utf-8")
    if len(password)<12 or len(raw)>1024: raise ValueError("INVALID_PASSPHRASE")
    return hashlib.pbkdf2_hmac("sha256",raw,salt,600000,32)
def header(kind,salt,iv): return {"magic":"protein-ai","envelopeVersion":1,"kind":kind,"kdf":"PBKDF2-HMAC-SHA256","iterations":600000,"salt":b64(salt),"cipher":"AES-256-GCM","iv":b64(iv)}
def encrypt(value,password,kind):
    if kind not in ("job","result"): raise ValueError("WRONG_KIND")
    plain=canonical(value).encode()
    if len(plain)>MAX_PLAINTEXT: raise ValueError("FILE_TOO_LARGE")
    salt,iv=os.urandom(16),os.urandom(12);h=header(kind,salt,iv)
    cipher=AESGCM(key(password,salt)).encrypt(iv,plain,canonical(h).encode())
    return canonical({**h,"ciphertext":b64(cipher)})
def decrypt(text,password,kind):
    if len(text)>MAX_FILE: raise ValueError("FILE_TOO_LARGE")
    v=shape("envelope",parse(text))
    if v["kind"]!=kind or kind not in ("job","result"): raise ValueError("WRONG_KIND")
    salt,iv,cipher=unb64(v["salt"],16),unb64(v["iv"],12),unb64(v["ciphertext"],MAX_PLAINTEXT+16)
    if len(salt)!=16 or len(iv)!=12 or len(cipher)<16: raise ValueError("INVALID_ENVELOPE")
    try: plain=AESGCM(key(password,salt)).decrypt(iv,cipher,canonical(header(kind,salt,iv)).encode())
    except Exception as exc: raise ValueError("AUTHENTICATION_FAILED") from None
    decoded=plain.decode("utf-8",errors="strict");result=parse(decoded)
    if canonical(result)!=decoded: raise ValueError("NONCANONICAL_PAYLOAD")
    return result
def read_encrypted(path,password,kind):
    with Path(path).open("rb") as f: data=f.read(MAX_FILE+1)
    if len(data)>MAX_FILE: raise ValueError("FILE_TOO_LARGE")
    return decrypt(data.decode("utf-8",errors="strict"),password,kind)
def write_encrypted(path,text):
    path=Path(path);created=False
    try:
        with path.open("xb") as f:
            created=True
            f.write(text.encode());f.flush();os.fsync(f.fileno())
    except BaseException:
        if created: path.unlink(missing_ok=True)
        raise
