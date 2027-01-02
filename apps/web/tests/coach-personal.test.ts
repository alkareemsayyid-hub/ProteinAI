import test from "node:test";
import assert from "node:assert/strict";
import {parseIdentity,namesFor,smallTalk} from "../src/features/identity.ts";
import {localVoice,spoken} from "../src/features/speech.ts";
import {transition} from "../src/features/motion.ts";
const fixture={name:"Tara",alias:"Bintang",first:"Dara",full:"Dara Tara"};

test("coach reserves full identity for an explicit question",()=>{
  assert.equal(parseIdentity({name:"partial"}),null);
  assert.deepEqual(parseIdentity({...fixture,other:"not allowed"}),fixture);
  const who=namesFor(fixture," ");
  assert.match(smallTalk("Halo, Coach Sein!",who)!,/Bintang/);
  assert.match(smallTalk("Semangatin gw",who)!,/Bintang/);
  assert.match(smallTalk("Makasih!",who)!,/Dara\./);
  assert.match(smallTalk("Siapa nama lengkap gw?",who)!,/Dara Tara/);
  assert.equal(smallTalk("hapus semua jurnal",who),undefined);
  assert.equal(smallTalk("berapa protein gw?",who),undefined);
  assert.equal(smallTalk("Halo, ubah target hari ini",who),undefined);
  assert.doesNotMatch(smallTalk("Halo",who)!,/Dara Tara/);
  assert.match(smallTalk("Siapa gw?",namesFor(null,""))!,/belum tahu/);
});
test("local nickname overrides all automatic greetings",()=>{
  const custom=namesFor(fixture," Individu ");
  assert.equal(custom.first,"Individu");
  assert.equal(custom.alias,"Individu");
  assert.equal(custom.name,"Individu");
  assert.equal(custom.full,"Dara Tara");
});
test("voice excludes network and non-Indonesian voices, expands units",()=>{
  const remote={lang:"id-ID",default:true,localService:false};
  const english={lang:"en-US",default:true,localService:true};
  const indonesian={lang:"id_ID",default:false,localService:true};
  assert.equal(localVoice([remote,english]),undefined);
  assert.equal(localVoice([english,remote,indonesian]),indonesian);
  assert.equal(spoken("≈ 12–15 g · 250 ml · 150 kkal/hari"),"sekitar 12 sampai 15 gram, 250 mililiter, 150 kilokalori per hari");
});
test("navigation follows tab order, detail history and the center action",()=>{
  assert.equal(transition("coach","today"),"previous");
  assert.equal(transition("today","coach"),"next");
  assert.equal(transition("profile","add"),"up");
  assert.equal(transition("privacy","profile",true),"previous");
  assert.equal(transition("history","history"),"still");
});
