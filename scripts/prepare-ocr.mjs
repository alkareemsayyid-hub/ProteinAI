import { mkdirSync,copyFileSync,writeFileSync } from "node:fs";
import { resolve } from "node:path";
import { fileURLToPath } from "node:url";
const root=fileURLToPath(new URL("../",import.meta.url)),modules=resolve(root,"node_modules"),out=resolve(root,"apps/web/public/ocr");
mkdirSync(out,{recursive:true});
const files={
 "worker.min.js":"tesseract.js/dist/worker.min.js",
 "tesseract-core-lstm.wasm.js":"tesseract.js-core/tesseract-core-lstm.wasm.js",
 "tesseract-core-simd-lstm.wasm.js":"tesseract.js-core/tesseract-core-simd-lstm.wasm.js",
 "eng.traineddata.gz":"@tesseract.js-data/eng/4.0.0_best_int/eng.traineddata.gz",
 "ind.traineddata.gz":"@tesseract.js-data/ind/4.0.0_best_int/ind.traineddata.gz",
 "LICENSE-tesseract.txt":"tesseract.js/LICENSE.md",
 "LICENSE-core.txt":"tesseract.js-core/LICENSE"
};
for(const [dest,src] of Object.entries(files))copyFileSync(resolve(modules,src),resolve(out,dest));
writeFileSync(resolve(out,"manifest.json"),JSON.stringify(Object.keys(files)));
