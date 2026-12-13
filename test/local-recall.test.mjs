import test from "node:test";
import assert from "node:assert/strict";
import {normalize,recall,related,exportMarkdown,readNotes,saveNotes} from "../client/public/local/recall.mjs";
const note=(text,id="1",day=1)=>({text,id,createdAt:`2026-05-0${day}T00:00:00Z`});
test("normalizes Arabic diacritics, alef and ta marbuta",()=>assert.equal(normalize("الإِيصَال والصِّيَانَة"),"الايصال والصيانه"));
test("Saudi question finds English receipt and ranks two concepts above one",()=>{
  const found=recall("وش صار على اعتماد الإيصال؟",[note("approval"),note("Receipt approved", "2")]);
  assert.deepEqual(found.map(r=>r.note.id),["2","1"]);
  assert.deepEqual(found[0].evidence.map(e=>e.token),["approved","receipt"]);
});
test("English question can find Arabic notes",()=>assert.equal(recall("pump maintenance",[note("صيانة المضخة")])[0].evidence.length,2));
test("strips known Arabic prefixes without substring matches",()=>{
 assert.equal(recall("والإيصال",[note("receipt")]).length,1);
 assert.deepEqual(recall("fund",[note("refund")]),[]);
});
test("returns nothing for unrelated or stop-word queries",()=>{
 assert.deepEqual(recall("وين في", [note("something")]),[]);
 assert.deepEqual(recall("unrelated", [note("maintenance")]),[]);
});
test("uses newest note to break equal-score ties",()=>{
 assert.equal(recall("receipt",[note("receipt","old"),note("receipt","new",2)])[0].note.id,"new");
});
test("exposes original note with reasons instead of rewriting it",()=>{
 const original=note("قطار!"); const found=recall("train",[original])[0];
 assert.equal(found.note,original); assert.equal(found.evidence[0].token,"قطار");
});
test("exports linked topics, source texts and times",()=>{
 const md=exportMarkdown([note("Receipt"),note("الإيصال","2",2)]);
 assert.match(md,/\[thought-1\]\(#thought-1\).*\[thought-2\]\(#thought-2\)/);
 assert.match(md,/## thought-2\n\n2026-05-02/);
 assert.match(md,/الإيصال/);
});
test("escapes markdown links and raw tags from private input",()=>{
 const md=exportMarkdown([note("![photo](https://example.invalid/x)\n<script>bad()</script>")]);
 assert.ok(!md.includes("<script>")); assert.ok(!md.includes("![photo]("));
 assert.match(md,/&lt;script&gt;/);
});
test("storage round-trips and does not erase invalid data",()=>{
 const map=new Map(); const storage={getItem:k=>map.get(k),setItem:(k,v)=>map.set(k,v)};
 assert.deepEqual(readNotes(storage),[]); saveNotes(storage,[note("test")]);
 assert.deepEqual(readNotes(storage),[note("test")]);
 saveNotes(storage,[{id:"bad",text:"x",createdAt:"invalid"}]);
 const previous=Array.from(map.values()); assert.throws(()=>readNotes(storage)); assert.deepEqual(Array.from(map.values()),previous);
});


import {samples,trails} from "../client/public/local/samples.mjs";
test("each fictional trail returns its intended note first",()=>{
 for(const trail of trails) assert.equal(recall(trail.query,samples)[0].note.id,trail.target);
});
test("shows query and original source wording, not normalized approximations",()=>{
 const [hit]=recall("بِالْقِطَار",[note("One TRAIN ticket")]);
 assert.deepEqual(hit.evidence.map(e=>[e.query,e.source]),[["بِالْقِطَار","TRAIN"]]);
});
test("connections skip self and unrelated entries, stay in the supplied notebook",()=>{
 const a=note("A lemon recipe","a"), b=note("ليمون بارد","b"), c=note("Cloud","c");
 assert.deepEqual(related(a,[a,b,c]).map(x=>[x.note.id,x.shared]),[["b",["lemon"]]]);
 assert.deepEqual(related(a,[a,c]),[]);
});
test("every fictional trail offers an explainable next thought",()=>{
 for(const trail of trails){
  const seed=samples.find(n=>n.id===trail.target);
  assert.ok(related(seed,samples).every(x=>x.note.id!==seed.id && x.shared.length));
  assert.ok(related(seed,samples).length>0);
 }
});
test("more matching concepts outrank a partial exact match",()=>{
 const [best]=recall("lemon recipe كتاب",[note("lemon recipe","partial"),note("ليمون وصفة book","all")]);
 assert.equal(best.note.id,"all");
});
test("unknown Arabic words do not get joined through short prefixes",()=>{
 assert.deepEqual(recall("والبلاغ",[note("بلاغ")]),[]);
});
