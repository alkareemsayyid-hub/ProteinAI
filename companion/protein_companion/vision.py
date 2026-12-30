"""Experimental visual candidate selection; no weights, ingredients or nutrients inferred."""
import base64, io, json
from PIL import Image
from jsonschema import Draft202012Validator
from .protocol import QUESTIONS, asked_keys, validate_proposal

VISION_PROMPT_VERSION="recognize-food-v1"
QUALITY=["clear","unclear","not_food"]

def image_data(media):
    # Decode and shrink in memory before passing bytes to the local projector.
    # Reject oversized/deceptive input independently of browser checks.
    raw=base64.b64decode(media["contentB64"],validate=True)
    with Image.open(io.BytesIO(raw)) as img:
        expected={"image/jpeg":"JPEG","image/png":"PNG","image/webp":"WEBP"}[media["mime"]]
        if img.format!=expected or not 1<=img.width<=2000 or not 1<=img.height<=2000 or getattr(img,"n_frames",1)!=1:
            raise ValueError("MEDIA_DIMENSIONS_INVALID")
        img.load();img=img.convert("RGB");img.thumbnail((768,768))
        out=io.BytesIO();img.save(out,"JPEG",quality=88)
    return "data:image/jpeg;base64,"+base64.b64encode(out.getvalue()).decode("ascii")

def visual_schema(job):
    n=len(job["payload"]["candidateRefs"])
    return {"type":"object","additionalProperties":False,"properties":{
        "quality":{"type":"string","enum":QUALITY},
        "foods":{"type":"array","items":{"type":"integer","enum":list(range(1,n+1))},"maxItems":min(7,n)}
    },"required":["quality","foods"]}

def visual_messages(job,media):
    refs=[{"n":i,"food":x["displayName"],"condition":x["condition"]} for i,x in enumerate(job["payload"]["candidateRefs"],1)]
    prompt=("Look at this image only. Select numbers of foods visually compatible with the image and supplied catalog names. "
        "Do not infer hidden ingredients, cooking method, quantity, weight, calories, intake or nutrition. "
        "If nothing matches, return an empty foods list. If blurry/uncertain use unclear; if no food use not_food. "
        "For unclear or not_food use an empty list. Catalog names may be Indonesian. "
        'Return only JSON such as {"quality":"clear","foods":[1]}; 1 is only an example. Candidates: '
        +json.dumps(refs,ensure_ascii=False,separators=(",",":")))
    return [{"role":"user","content":[{"type":"image_url","image_url":{"url":image_data(media)}},{"type":"text","text":prompt}]}]

def normalize_visual(outputs,job):
    p=job["payload"]; media=p["media"]; refs=p["candidateRefs"]
    if len(outputs)!=len(media):raise ValueError("VISUAL_VIEW_COUNT")
    validated=[];chosen=set();observations=[];unclear=False
    for m,out in zip(media,outputs):
        if not Draft202012Validator(visual_schema(job)).is_valid(out):raise ValueError("MODEL_SCHEMA_INVALID")
        indices=out["foods"]
        if any(type(i) is not int for i in indices) or len(set(indices))!=len(indices):raise ValueError("MODEL_INVALID_INDEX")
        if out["quality"]!="clear":
            unclear=True;indices=[] # model cannot use a view it flagged unclear/non-food
        validated.append(set(indices))
        if not indices:
            observations.append({"kind":"uncertain","text":"Belum ada kandidat yang dapat diusulkan dari foto ini.","mediaId":m["id"],"evidenceNote":"Penilaian model belum terverifikasi; bukan bukti bahwa tidak ada makanan."})
        for i in indices:
            chosen.add(i)
            observations.append({"kind":"visible_food","text":refs[i-1]["displayName"],"mediaId":m["id"],"evidenceNote":"Usulan visual, bukan identifikasi atau kondisi masak yang pasti."})
    disagreement=any(v!=validated[0] for v in validated[1:])
    keys=[]
    if not chosen:keys.append("food_identity")
    if unclear or disagreement or not chosen:keys.append("photo_detail")
    if chosen:
        kinds={x["kind"] for x in p["validatedFacts"]}
        if "user_confirmed_portion" not in kinds:keys.append("portion")
        if "user_confirmed_recipe" not in kinds:keys.extend(["ingredients","preparation"])
    keys=[k for k in keys if k not in asked_keys(job)][:p["remainingQuestions"]]
    questions=[{"questionKey":k,"kind":"photo" if k=="photo_detail" else "fact","text":("Berapa berat atau porsi yang mau dihitung? Gunakan jumlah yang benar-benar dimakan untuk jurnal." if k=="portion" else "Ada minyak, saus, gula atau bahan tambahan yang diketahui?" if k=="ingredients" else QUESTIONS[k])} for k in keys]
    proposal={"status":"partial","observations":observations,"candidates":[{"foodRefId":refs[i-1]["foodRefId"],"reason":"Usulan dari foto terpilih. Cocokkan bahan dan kondisi dengan makanan asli; sudut tambahan tidak menambah porsi.","portionBasisHint":""} for i in sorted(chosen)],
      "labelFields":[],"questions":questions,"intent":"ambiguous","unknownReason":"Foto tidak menentukan berat, konsumsi, bahan tersembunyi atau nilai gizi. "+("Sudut foto berbeda atau belum jelas; periksa ulang. " if unclear or disagreement else "")+"Pilih referensi dan masukkan porsi sendiri."}
    return validate_proposal(proposal,job)
