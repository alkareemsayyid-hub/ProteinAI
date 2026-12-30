import copy,json,unittest,tempfile
from unittest.mock import patch
from argparse import Namespace
from pathlib import Path
from protein_companion.protocol import canonical,digest,encrypt,decrypt,validate_job,validate_proposal,ms,shape,parse
from protein_companion.adapter import normalize_output,compact_schema
from protein_companion.__main__ import case_job,process
ROOT=Path(__file__).resolve().parents[2]
V=json.loads((ROOT/"packages/contracts/fixtures/interop-vector.json").read_text())
class ProtocolTests(unittest.TestCase):
    def test_fixed_vector(self):
        j=V["job"];self.assertEqual(digest(j),j["inputDigest"])
        self.assertEqual(decrypt(canonical(V["envelope"]),V["password"],"job"),j);validate_job(j,ms(V["at"]))
    def test_randomized_envelope_and_wrong_password(self):
        j=V["job"];a=encrypt(j,V["password"],"job");b=encrypt(j,V["password"],"job")
        self.assertNotEqual(a,b);self.assertEqual(decrypt(a,V["password"],"job"),j)
        with self.assertRaises(ValueError):decrypt(a,"wrong-password-test","job")
        v=json.loads(a);v["ciphertext"]=("B" if v["ciphertext"][0]=="A" else "A")+v["ciphertext"][1:]
        with self.assertRaises(ValueError):decrypt(canonical(v),V["password"],"job")
        with self.assertRaises(ValueError):decrypt(a,V["password"],"result")
    def test_expiry_digest_shape(self):
        j=copy.deepcopy(V["job"])
        with self.assertRaises(ValueError):validate_job(j,ms(j["expiresAt"]))
        j["payload"]["text"]="different"
        with self.assertRaises(ValueError):validate_job(j,ms(V["at"]))
        j["inputDigest"]=digest(j);j["unexpected"]=True
        with self.assertRaises(ValueError):validate_job(j,ms(V["at"]))
    def test_canonical_and_duplicate_key(self):
        self.assertEqual(canonical({"😀":1,"z":"a","\u20ac":None}), '{"z":"a","€":null,"😀":1}')
        with self.assertRaises(ValueError):parse('{"x":1,"x":2}')
        with self.assertRaises(ValueError):canonical(0.25)
    def test_adapter_allowlist_and_budget(self):
        case=json.loads((ROOT/"companion/fixtures/text-cases.json").read_text())[0];j=case_job(case)
        p=normalize_output({"intent":"consume","candidateIds":case["expectedRefs"],"questionKeys":["portion"]},j);self.assertEqual(p["candidates"][0]["foodRefId"],case["expectedRefs"][0])
        with self.assertRaises(ValueError):normalize_output({"intent":"consume","candidateIds":["fake"],"questionKeys":[]},j)
        j["payload"]["remainingQuestions"]=0
        with self.assertRaises(ValueError):normalize_output({"intent":"consume","candidateIds":[],"questionKeys":["portion"]},j)
    def test_thirty_synthetic_cases_are_valid(self):
        rows=json.loads((ROOT/"companion/fixtures/text-cases.json").read_text());self.assertEqual(len(rows),30)
        for row in rows:validate_job(case_job(row))
    def test_cli_unavailable_returns_encrypted_failed_result_and_no_overwrite(self):
        case=json.loads((ROOT/"companion/fixtures/text-cases.json").read_text())[0];j=case_job(case);pw=V["password"]
        with tempfile.TemporaryDirectory() as d:
            src=Path(d)/"test.proteinjob";dst=Path(d)/"test.proteinresult";src.write_text(encrypt(j,pw,"job"))
            args=Namespace(input=str(src),output=str(dst),config=str(Path(d)/"missing.local"),experimental=True)
            with patch("getpass.getpass",return_value=pw):process(args)
            r=decrypt(dst.read_text(),pw,"result");shape("result",r);self.assertEqual(r["proposal"]["status"],"failed");self.assertEqual(r["inputDigest"],j["inputDigest"])
            with patch("getpass.getpass",return_value=pw),self.assertRaisesRegex(ValueError,"OUTPUT_EXISTS"):process(args)
            gate=Namespace(input=str(src),output=str(Path(d)/"gate.proteinresult"),config=str(Path(d)/"missing.local"),experimental=False)
            with patch("getpass.getpass",return_value=pw):process(gate)
            gated=decrypt(Path(gate.output).read_text(),pw,"result");self.assertIn("belum lolos",gated["proposal"]["unknownReason"])
if __name__=="__main__":unittest.main()
