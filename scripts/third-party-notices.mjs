// Generate notices from pinned frontend dependencies and exact embedded worker sources.
import {readFileSync,writeFileSync} from "node:fs";
import {resolve} from "node:path";
import {fileURLToPath} from "node:url";
const root=fileURLToPath(new URL("../",import.meta.url));
const read=p=>readFileSync(resolve(root,p),"utf8");
const packages={
 "@fontsource/dm-sans":["LICENSE"],dexie:["LICENSE","NOTICE"],"lucide-react":["LICENSE"],react:["LICENSE"],"react-dom":["LICENSE"],scheduler:["LICENSE"],
 "tesseract.js":["LICENSE.md","dist/worker.min.js.LICENSE.txt","dist/tesseract.min.js.LICENSE.txt"],"tesseract.js-core":["LICENSE"],
 "regenerator-runtime":["LICENSE"],zlibjs:["LICENSE"],"wasm-feature-detect":["LICENSE"],"bmp-js":["LICENSE"],"is-url":["LICENSE-MIT"],"idb-keyval":["LICENCE"]
};
const parts=["Protein AI — third-party notices","Browser runtime and bundled OCR components. Original notices below are preserved as shipped.","Food and portion reference data: USDA FoodData Central (https://fdc.nal.usda.gov/). See source attribution in app.",
 "OCR language assets: @tesseract.js-data/eng and ind 1.0.0, distributed by naptha/tessdata (https://github.com/naptha/tessdata). Package metadata: MIT. Underlying Tesseract traineddata from tessdata_best: Apache-2.0 (https://github.com/tesseract-ocr/tessdata_best/blob/main/LICENSE); Apache text reproduced with Tesseract below.",
 "Embedded OCR worker packages: buffer 6.0.3, base64-js 1.5.1, ieee754 1.2.1. Source map content compared exactly with the corresponding npm tarballs; original license files below. No package added to the runtime."];
for(const [pkg,names] of Object.entries(packages)){
 const base="node_modules/"+pkg+"/",meta=JSON.parse(read(base+"package.json"));
 for(const name of names)parts.push("----- "+pkg+" "+meta.version+" / "+name+" -----\n"+read(base+name));
}
for(const name of ["buffer-6.0.3","base64-js-1.5.1","ieee754-1.2.1"])parts.push("----- "+name+" -----\n"+read("docs/vendor-notices/"+name+".txt"));
writeFileSync(resolve(root,"apps/web/public/THIRD-PARTY-NOTICES.txt"),parts.join("\n\n")+"\n");
