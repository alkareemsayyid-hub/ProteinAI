"""Small public-image smoke protocol. Not a measured-portion or nutrition benchmark."""
import base64, hashlib, io, json, os, statistics, time, uuid
from pathlib import Path
from PIL import Image
from .adapter import LocalServer, load_config
from .protocol import digest, now_ms, stamp, TTL_MS, validate_job, write_encrypted
from .vision import VISION_PROMPT_VERSION

def fixture_job(case,root):
    at=now_ms();media=[];source_hashes=[]
    for i,filename in enumerate(case["images"]):
        if filename=="synthetic-blank":
            img=Image.new("RGB",(512,512),"white");source_hashes.append("synthetic-blank-v1")
        else:
            if Path(filename).name!=filename or not filename.endswith(".jpg"):raise ValueError("INVALID_FIXTURE_FILE")
            path=root/filename
            with path.open("rb") as f:raw=f.read(10*1024*1024+1)
            if len(raw)>10*1024*1024:raise ValueError("FIXTURE_TOO_LARGE")
            source_hashes.append(hashlib.sha256(raw).hexdigest())
            with Image.open(io.BytesIO(raw)) as f:img=f.convert("RGB");img.thumbnail((768,768))
        out=io.BytesIO();img.save(out,"JPEG",quality=88);b=out.getvalue()
        media.append({"id":str(uuid.uuid4()),"role":"main" if i==0 else "angle","mime":"image/jpeg","contentB64":base64.b64encode(b).decode("ascii"),"sha256":hashlib.sha256(b).hexdigest(),"createdAt":stamp(at),"expiresAt":stamp(at+TTL_MS)})
    j={"type":"job","protocolVersion":1,"jobId":str(uuid.uuid4()),"ownerType":"analysis","ownerId":str(uuid.uuid4()),"baseRevision":1,"nonce":os.urandom(16).hex(),"createdAt":stamp(at),"expiresAt":stamp(at+TTL_MS),"payload":{"kind":"recognize_food","text":"","media":media,"candidateRefs":case["refs"],"validatedFacts":[],"remainingQuestions":3,"catalogVersion":"benchmark-synthetic"}}
    return validate_job({**j,"inputDigest":digest(j)}),source_hashes

def benchmark_vision(args):
    c=load_config(args.config)
    if "mmprojPath" not in c:raise ValueError("VISUAL_CONFIG_REQUIRED")
    fixture=Path(args.fixtures).read_bytes()
    if len(fixture)>1024*1024:raise ValueError("FIXTURES_TOO_LARGE")
    cases=json.loads(fixture)
    if not isinstance(cases,list) or not 1<=len(cases)<=50:raise ValueError("FIXTURES_INVALID")
    rows=[];peak=None
    with LocalServer(c) as engine:
        for case in cases:
            j,hashes=fixture_job(case,Path(args.image_dir));t=time.monotonic();valid=False;actual=set()
            try:
                p=engine.infer(j);valid=p["status"]!="failed";actual={v["foodRefId"] for v in p["candidates"]}
            except Exception:pass # do not print image or model output
            expected=set(case["expectedRefs"])
            rows.append({"caseId":case["caseId"],"views":len(j["payload"]["media"]),"sourceHashes":hashes,"valid":valid,"exact":valid and actual==expected,"extraRefs":len(actual-expected),"missingRefs":len(expected-actual),"durationMs":round((time.monotonic()-t)*1000)})
            print("Case",case["caseId"],"valid",valid,"exact",rows[-1]["exact"],"ms",rows[-1]["durationMs"],flush=True)
            try:
                line=next(x for x in Path(f"/proc/{engine.child.pid}/status").read_text().splitlines() if x.startswith("VmHWM:"))
                peak=max(peak or 0,int(line.split()[1])*1024)
            except (OSError,ValueError,StopIteration):pass
    report={"scope":"public-image candidate-selection smoke, no reference weight/nutrition","runtime":"llama.cpp CPU","promptVersion":VISION_PROMPT_VERSION,"modelId":c["modelId"],"modelRevision":c["modelRevision"],"modelSha256":c["modelSha256"],"projectorSha256":c["mmprojSha256"],"serverSha256":c["serverSha256"],"fixtureSha256":hashlib.sha256(fixture).hexdigest(),"threads":c["threads"],"contextSize":c["contextSize"],"cases":len(rows),"valid":sum(x["valid"] for x in rows),"exact":sum(x["exact"] for x in rows),"medianMs":round(statistics.median(x["durationMs"] for x in rows)),"maxMs":max(x["durationMs"] for x in rows),"peakServerRSSBytes":peak,"rows":rows}
    print(json.dumps(report,indent=2))
    if args.output:write_encrypted(args.output,json.dumps(report,indent=2))
