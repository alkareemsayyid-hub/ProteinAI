import argparse, getpass, hashlib, json, math, os, platform, statistics, sys, time, uuid
from pathlib import Path
from .adapter import LocalServer, ModelUnavailable, load_config, failed, PROMPT_VERSION
from .vision import VISION_PROMPT_VERSION
from .vision_benchmark import benchmark_vision
from .protocol import (canonical, digest, encrypt, identity, now_ms, read_encrypted, stamp, validate_job,
    validate_proposal, shape, window, write_encrypted, TTL_MS)

def make_result(job,proposal,config,ms):
    validate_proposal(proposal,job)
    result={**identity(job),"type":"result","runtime":"llama.cpp CPU" if config else "unavailable",
      "modelId":config["modelId"] if config else "unavailable","modelRevision":config["modelRevision"] if config else "unavailable",
      "promptVersion":VISION_PROMPT_VERSION if job["payload"]["kind"]=="recognize_food" else PROMPT_VERSION,"durationMs":min(ms,86400000),"proposal":proposal}
    window(job["createdAt"],job["expiresAt"]);return shape("result",result)

def process(args):
    password=getpass.getpass("Frasa sandi pekerjaan: ")
    job=validate_job(read_encrypted(args.input,password,"job"))
    output=Path(args.output) if args.output else Path(args.input).with_suffix(".proteinresult")
    if output.exists(): raise ValueError("OUTPUT_EXISTS")
    start=time.monotonic();cfg=None
    if not getattr(args,"experimental",False):
        proposal=failed("Model belum lolos validasi akurasi. Gunakan jurnal/OCR atau jalankan --experimental hanya untuk pengujian manual.")
    elif job["payload"]["kind"] not in ("interpret_text","recognize_food"):
        proposal=failed("Jenis pekerjaan belum didukung. Gunakan OCR atau masukan manual.")
    else:
        try:
            cfg=load_config(args.config)
            with LocalServer(cfg) as engine: proposal=engine.infer(job)
        except Exception:
            # Do not print server logs, user text, paths, exception body or model output.
            proposal=failed("Model lokal belum siap, gagal, atau hasil tidak valid. Periksa doctor dan coba kembali.")
    result=make_result(job,proposal,cfg,round((time.monotonic()-start)*1000))
    write_encrypted(output,encrypt(result,password,"result"))
    print("Paket hasil terenkripsi dibuat:",output.name,"| status:",proposal["status"])

def memory_status():
    try:
        if platform.system()=="Windows":
            import ctypes
            class Memory(ctypes.Structure):
                _fields_=[("length",ctypes.c_ulong),("load",ctypes.c_ulong)]+[(k,ctypes.c_uint64) for k in ("total","available","pageTotal","pageAvailable","virtualTotal","virtualAvailable","extended")]
            m=Memory();m.length=ctypes.sizeof(m)
            if ctypes.windll.kernel32.GlobalMemoryStatusEx(ctypes.byref(m)):return m.total,m.available
        if Path("/proc/meminfo").exists():
            rows={r.split(":")[0]:int(r.split()[1])*1024 for r in Path("/proc/meminfo").read_text().splitlines() if r.startswith(("MemTotal:","MemAvailable:"))}
            return rows["MemTotal"],rows["MemAvailable"]
    except (OSError,ValueError,KeyError,AttributeError): pass
    return None
def doctor(args):
    c=load_config(args.config)
    print("CPU:",platform.machine(),"| logical threads:",os.cpu_count(),"| configured:",c["threads"])
    memory=memory_status()
    if memory: print("RAM total/available GiB:",round(memory[0]/2**30,2),"/",round(memory[1]/2**30,2))
    else: print("RAM availability not measured on this OS.")
    print("Model & executable SHA-256 verified. Model:",c["modelId"],"| revision:",c["modelRevision"])
    if args.inference and "mmprojPath" in c:
        print("Gunakan benchmark-vision dengan gambar uji publik untuk konfigurasi visual.")
    elif args.inference:
        example={"caseId":"doctor","text":"Gw makan nasi putih.","expectedIntent":"consume","refs":[{"foodRefId":"fdc-test","displayName":"Nasi putih matang","sourceVersion":"synthetic","condition":"matang"}],"expectedRefs":["fdc-test"]}
        job=case_job(example)
        with LocalServer(c) as engine: result=engine.infer(job)
        print("Synthetic inference status:",result["status"],"| intent:",result["intent"],"| semantic check:", "PASS" if result["intent"]=="consume" and [x["foodRefId"] for x in result["candidates"]]==["fdc-test"] else "NOT PASSED (experimental)")

def case_job(case):
    at=now_ms();base={"type":"job","protocolVersion":1,"jobId":str(uuid.uuid4()),"ownerId":str(uuid.uuid4()),"ownerType":"analysis",
      "baseRevision":1,"nonce":os.urandom(16).hex(),"createdAt":stamp(at),"expiresAt":stamp(at+TTL_MS),"payload":{
        "kind":"interpret_text","text":case["text"],"media":[],"candidateRefs":case["refs"],"validatedFacts":[],"remainingQuestions":3,"catalogVersion":"benchmark-synthetic"}}
    return validate_job({**base,"inputDigest":digest(base)})

def benchmark(args):
    c=load_config(args.config)
    with Path(args.fixtures).open("rb") as f:raw=f.read(1024*1024+1)
    if len(raw)>1024*1024:raise ValueError("FIXTURES_TOO_LARGE")
    cases=json.loads(raw)
    if not isinstance(cases,list) or not 1<=len(cases)<=1000:raise ValueError("FIXTURES_INVALID")
    ids=[case["caseId"] for case in cases]
    if len(set(ids))!=len(ids) or any(not isinstance(x,str) or not x or len(x)>100 for x in ids):raise ValueError("FIXTURES_INVALID")
    selected=getattr(args,"case_id",None)
    if selected:
        if len(set(selected))!=len(selected) or not set(selected)<=set(ids):raise ValueError("FIXTURES_INVALID")
        cases=[case for case in cases if case["caseId"] in selected]
    cases=cases[:args.limit];rows=[];peak_rss=None
    memory=memory_status()
    with LocalServer(c) as engine:
        for i,case in enumerate(cases):
            j=case_job(case);t=time.monotonic();valid=True
            try: p=engine.infer(j);valid=p["status"]!="failed"
            except Exception:valid=False;p=failed("benchmark_invalid")
            expected=set(case["expectedRefs"]); actual={x["foodRefId"] for x in p["candidates"]}
            row={"case":i+1,"caseId":case["caseId"],"expectedIntent":case["expectedIntent"],
              "valid":valid,"intentCorrect":valid and p["intent"]==case["expectedIntent"],
              "candidateExact":valid and actual==expected,"falseConsume":valid and p["intent"]=="consume" and case["expectedIntent"]!="consume",
              "extraRefs":len(actual-expected),"missingRefs":len(expected-actual),
              "durationMs":round((time.monotonic()-t)*1000)}
            rows.append(row);print(f"Case {i+1}/{len(cases)}: valid={valid}, intent={row['intentCorrect']}, refs={row['candidateExact']}, ms={row['durationMs']}",flush=True)
            # Linux VmHWM reports process RSS peak, not total system/pinned RAM.
            try:
                line=next(x for x in Path(f"/proc/{engine.child.pid}/status").read_text().splitlines() if x.startswith("VmHWM:"))
                peak_rss=max(peak_rss or 0,int(line.split()[1])*1024)
            except (OSError,ValueError,StopIteration):pass
    report={"modelId":c["modelId"],"modelRevision":c["modelRevision"],"modelSha256":c["modelSha256"],
      "serverSha256":c["serverSha256"],"runtime":"llama.cpp CPU","promptVersion":PROMPT_VERSION,
      "fixtureSha256":hashlib.sha256(raw).hexdigest(),"threads":c["threads"],"contextSize":c["contextSize"],
      "environment":{"os":platform.system(),"architecture":platform.machine(),"logicalCPUs":os.cpu_count(),
        "totalMemoryBytes":memory[0] if memory else None,"peakServerRSSBytes":peak_rss},
      "cases":len(rows),"valid":sum(r["valid"] for r in rows),"intentCorrect":sum(r["intentCorrect"] for r in rows),"candidateExact":sum(r["candidateExact"] for r in rows),
      "jointCorrect":sum(r["intentCorrect"] and r["candidateExact"] for r in rows),
      "falseConsume":sum(r["falseConsume"] for r in rows),"extraRefs":sum(r["extraRefs"] for r in rows),"missingRefs":sum(r["missingRefs"] for r in rows),
      "medianMs":round(statistics.median(r["durationMs"] for r in rows)),
      "p95Ms":sorted(r["durationMs"] for r in rows)[math.ceil(.95*len(rows))-1],"maxMs":max(r["durationMs"] for r in rows),
      "rows":rows}

    print(json.dumps(report,ensure_ascii=False,indent=2))
    if args.output:
        write_encrypted(args.output,json.dumps(report,ensure_ascii=False,indent=2)) # sanitized metrics, not ciphertext or private content

def main():
    p=argparse.ArgumentParser(description="Protein AI local companion (no cloud)");p.add_argument("--config",default="config.local",help="Local trusted model and executable manifest")
    sub=p.add_subparsers(dest="command",required=True)
    a=sub.add_parser("doctor");a.add_argument("--inference",action="store_true")
    a=sub.add_parser("process");a.add_argument("input");a.add_argument("--output");a.add_argument("--experimental",action="store_true",help="Explicit opt-in to unqualified model; proposals only")
    a=sub.add_parser("benchmark");a.add_argument("fixtures");a.add_argument("--limit",type=int,default=30,choices=range(1,1001));a.add_argument("--output");a.add_argument("--case-id",action="append",help="Select named synthetic cases (repeatable, retains fixture order)")
    a=sub.add_parser("benchmark-vision");a.add_argument("fixtures");a.add_argument("--image-dir",required=True);a.add_argument("--output")
    args=p.parse_args()
    try: {"doctor":doctor,"process":process,"benchmark":benchmark,"benchmark-vision":benchmark_vision}[args.command](args)
    except KeyboardInterrupt:print("Dibatalkan.",file=sys.stderr);return 130
    except Exception as e:
        safe={"OUTPUT_EXISTS","FILE_TOO_LARGE","AUTHENTICATION_FAILED","EXPIRED_OR_INVALID_TIME","SCHEMA_INVALID","HASH_MISMATCH","LOCAL_FILE_MISSING","FILE_HASH_MISMATCH","INVALID_GGUF","ENGINE_START_FAILED","ENGINE_START_TIMEOUT","INVALID_RUNTIME_CONFIG","INVALID_LOCAL_CONFIG","INVALID_PASSPHRASE"}
        message=str(e) if str(e) in safe else "OPERATION_FAILED"
        print("Gagal:",message,file=sys.stderr);return 1
    return 0
if __name__=="__main__": raise SystemExit(main())
