import base64,copy,hashlib,io,json,tempfile,unittest
from pathlib import Path
from argparse import Namespace
from unittest.mock import patch
from PIL import Image
from protein_companion.vision_benchmark import fixture_job
from protein_companion.vision import normalize_visual,image_data,visual_messages
from protein_companion.protocol import validate_job,validate_proposal,digest,encrypt,decrypt
from protein_companion.adapter import load_config,ModelUnavailable
from protein_companion.__main__ import process
FIXTURE=Path(__file__).resolve().parents[1]/"fixtures/visual-smoke.json"
def sample(n=1):
    c=json.loads(FIXTURE.read_text())[0];c["images"]=["synthetic-blank"]*n
    return fixture_job(c,Path("."))[0]
class VisionTests(unittest.TestCase):
    def test_multi_view_deduplicates_without_weight_or_intent(self):
        j=sample(2);p=normalize_visual([{"quality":"clear","foods":[2]}]*2,j)
        self.assertEqual(len(p["candidates"]),1);self.assertEqual(len(p["observations"]),2)
        self.assertEqual(p["intent"],"ambiguous");self.assertEqual(p["status"],"partial")
        self.assertEqual(p["candidates"][0]["portionBasisHint"],"");self.assertEqual(p["labelFields"],[])
        self.assertEqual([q["questionKey"] for q in p["questions"]],["portion","ingredients","preparation"])
        p=normalize_visual([{"quality":"clear","foods":[2]},{"quality":"unclear","foods":[3]}],j)
        self.assertEqual(len(p["candidates"]),1);self.assertIn("photo_detail",[q["questionKey"] for q in p["questions"]])
        j["payload"]["remainingQuestions"]=1
        self.assertEqual(len(normalize_visual([{"quality":"clear","foods":[2]}]*2,j)["questions"]),1)
    def test_abstention_and_invalid_outputs(self):
        j=sample();p=normalize_visual([{"quality":"not_food","foods":[2]}],j)
        self.assertEqual(p["candidates"],[]);self.assertEqual(p["observations"][0]["kind"],"uncertain")
        for o in ({"quality":"clear","foods":[99]},{"quality":"clear","foods":[2,2]},{"quality":"clear","foods":[2.0]},{"quality":"clear","foods":[True]},{"quality":"clear","foods":[2],"calories":100}):
            with self.assertRaises(ValueError):normalize_visual([o],j)
        with self.assertRaises(ValueError):normalize_visual([],j)
        p=normalize_visual([{"quality":"clear","foods":[2]}],j);p["candidates"][0]["portionBasisHint"]="100 g"
        with self.assertRaises(ValueError):validate_proposal(p,j)
    def test_image_bytes_local_sanitized(self):
        j=sample();m=j["payload"]["media"][0];data=image_data(m)
        self.assertTrue(data.startswith("data:image/jpeg;base64,"))
        with Image.open(io.BytesIO(base64.b64decode(data.split(",",1)[1]))) as f:self.assertLessEqual(max(f.size),768)
        self.assertEqual(visual_messages(j,m)[0]["content"][0]["image_url"]["url"],data)
        with self.assertRaises(Exception):image_data({**m,"contentB64":base64.b64encode(b"bad").decode()})
        with self.assertRaises(ValueError):image_data({**m,"mime":"image/png"})
        invalid=copy.deepcopy(j);invalid["payload"]["text"]="unexpected";invalid["inputDigest"]=digest(invalid)
        with self.assertRaises(ValueError):validate_job(invalid)
    def test_projector_hash_required(self):
        with tempfile.TemporaryDirectory() as folder:
            root=Path(folder);config={"modelId":"fixture","modelRevision":"fixture","threads":2,"contextSize":4096,"timeoutSeconds":30}
            for key in ("model","server","mmproj"):
                f=root/key;f.write_bytes(b"GGUFfixture");config[key+"Path"]=str(f);config[key+"Sha256"]=hashlib.sha256(f.read_bytes()).hexdigest()
            path=root/"config.local";path.write_text(json.dumps(config));self.assertIn("mmprojPath",load_config(path))
            invalid={**config,"mmprojSha256":"0"*64};path.write_text(json.dumps(invalid))
            with self.assertRaises(ModelUnavailable):load_config(path)
            del invalid["mmprojSha256"];path.write_text(json.dumps(invalid))
            with self.assertRaises(ModelUnavailable):load_config(path)
    def test_visual_model_gate_blocks_inference_by_default(self):
        j=sample();pw="synthetic-vision-passphrase"
        with tempfile.TemporaryDirectory() as folder:
            root=Path(folder);src=root/"in.proteinjob";dst=root/"out.proteinresult"
            src.write_text(encrypt(j,pw,"job"));args=Namespace(input=str(src),output=str(dst),config=str(root/"missing.local"),experimental=False)
            with patch("getpass.getpass",return_value=pw):process(args)
            r=decrypt(dst.read_text(),pw,"result");self.assertEqual(r["proposal"]["status"],"failed");self.assertIn("belum lolos",r["proposal"]["unknownReason"])
if __name__=="__main__":unittest.main()
