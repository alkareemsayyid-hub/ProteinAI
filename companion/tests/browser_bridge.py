"""Synthetic browser-test bridge only; uses no model or network."""
import sys
from pathlib import Path
from protein_companion.protocol import read_encrypted,validate_job,encrypt,write_encrypted
from protein_companion.__main__ import make_result
from protein_companion.adapter import normalize_output
from protein_companion.vision import normalize_visual,image_data
if __name__=="__main__":
    # fixed synthetic passphrase, never real user password supplied via argv
    password="synthetic-browser-passphrase"
    job=validate_job(read_encrypted(sys.argv[1],password,"job"))
    output={"intent":"B","foods":[1]}
    if job["payload"]["kind"]=="recognize_food":
        for media in job["payload"]["media"]:image_data(media)
        proposal=normalize_visual([{"quality":"clear","foods":[1]} for _ in job["payload"]["media"]],job)
    else:proposal=normalize_output(output,job)
    result=make_result(job,proposal,None,0);result["runtime"]="synthetic browser bridge";result["modelId"]="fixture only"
    write_encrypted(Path(sys.argv[2]),encrypt(result,password,"result"))
