// Pure exact rational reference implementation; no binary floating-point arithmetic.
export type Rational = Readonly<{ n: bigint; d: bigint }>;
function abs(n: bigint): bigint { return n < 0n ? -n : n; }
function gcd(a: bigint,b: bigint): bigint { a=abs(a); b=abs(b); while(b){[a,b]=[b,a%b];} return a || 1n; }
function rat(n: bigint,d: bigint): Rational {
  if(d===0n) throw new Error("ZERO_DIVISOR");
  if(d<0n){n=-n;d=-d;}
  const g=gcd(n,d);return {n:n/g,d:d/g};
}
export function decimal(s: string): Rational {
  if(typeof s!=="string" || !/^-?(?:0|[1-9]\d{0,11})(?:[.,]\d{1,6})?$/.test(s)) throw new Error("INVALID_DECIMAL");
  const neg=s.startsWith("-"), [w,f=""]=s.replace(/^-/,"").replace(",",".").split(".");
  return rat((neg?-1n:1n)*BigInt(w+f),10n**BigInt(f.length));
}
export function nonnegative(s:string):Rational {
  const v=decimal(s);if(v.n<0n)throw new Error("NEGATIVE_VALUE");return v;
}
export const ZERO = decimal("0");
export const add=(a:Rational,b:Rational)=>rat(a.n*b.d+b.n*a.d,a.d*b.d);
export const sub=(a:Rational,b:Rational)=>rat(a.n*b.d-b.n*a.d,a.d*b.d);
export const mul=(a:Rational,b:Rational)=>rat(a.n*b.n,a.d*b.d);
export const div=(a:Rational,b:Rational)=>rat(a.n*b.d,a.d*b.n);
export const cmp=(a:Rational,b:Rational)=>a.n*b.d<b.n*a.d?-1:a.n*b.d>b.n*a.d?1:0;
export function format(a:Rational,places=1):string {
  if(!Number.isInteger(places)||places<0||places>12)throw new Error("INVALID_PRECISION");
  const scale=10n**BigInt(places), value=abs(a.n)*scale, q=value/a.d, r=value%a.d;
  const rounded=q+(r*2n>=a.d?1n:0n);
  const st=rounded.toString().padStart(places+1,"0");
  return (a.n<0n&&rounded!==0n?"-":"")+(places?st.slice(0,-places)+"."+st.slice(-places):st);
}
