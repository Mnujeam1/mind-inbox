import test from "node:test";
import assert from "node:assert/strict";
import {prepareNotebook,neighbors,tagsFor,decodeBackup,makeBackup,mergeBackup,reviewQueue} from "../client/public/local/notebook.mjs";
import {checkedEndpoint,buildRequest,requestAnswer} from "../client/public/local/assistant.mjs";
const one=(id,text,extra={})=>({id,text,createdAt:"2026-05-01T00:00:00.000Z",...extra});
test("related personal notes expose bilingual evidence",()=>{
 const a=one("a","التذكرة في الشنطة"),b=one("b","My ticket is in the bag");
 const connections=neighbors("a",prepareNotebook([a,b]));
 assert.equal(connections[0].note.id,"b");
 assert.equal(connections[0].reasons[0].left,"التذكرة");
 assert.equal(connections[0].reasons[0].right,"ticket");
});
test("custom tags link real notes even with no text overlap",()=>{
 const a=one("a","فجر #فكرة_جديدة"),b=one("b","Window #فكرة_جديدة");
 const links=neighbors("a",prepareNotebook([a,b,one("x","An unrelated paragraph")]));
 assert.equal(links.length,1); assert.equal(links[0].reasons[0].kind,"tag");
 assert.deepEqual(tagsFor("#مرّة #مرة #a-b").map(t=>t.label),["مرّة","a-b"]);
});
test("weak single words and commonly repeated unrelated words do not create fake connections",()=>{
 const rows=[one("a","origami appears"),one("b","origami ends"),one("c","opaque materials")];
 assert.equal(neighbors("a",prepareNotebook(rows)).length,0);
});
test("recurs on shared distinctive vocabulary outside the fixed bilingual dictionary",()=>{
 const rows=[one("a","Hydrophone calibrated"),one("b","calibrated hydrophone recording")];
 assert.equal(neighbors("a",prepareNotebook(rows))[0].note.id,"b");
});
test("review gives never reviewed notes a turn even if another is pinned",()=>{
 const a=one("a","A",{pinned:true,reviewedAt:"2026-06-01T00:00:00Z"}),b=one("b","B");
 assert.equal(reviewQueue([a,b])[0].id,"b");
});
test("backups can round trip and never overwrite a note with the same id",()=>{
 const a=one("a","A"), a2=one("a","Alternative text"), duplicate=one("d","A");
 assert.deepEqual(decodeBackup(makeBackup([a])),[a]);
 const result=mergeBackup([a],[a2,duplicate],()=>"fork");
 assert.deepEqual(result.rows.map(n=>[n.id,n.text]),[["a","A"],["fork","Alternative text"]]);
 assert.equal(result.keptBoth,1);assert.equal(result.skipped,1);
 assert.equal(mergeBackup(result.rows,[a,a2],()=>"new").added,0);
 assert.throws(()=>decodeBackup(makeBackup([a,a])));
});
test("gateway URL rejects insecure remote endpoints, credentials and redirects metadata",()=>{
 assert.equal(checkedEndpoint("http://127.0.0.1:8766/v1/chat/completions"),"http://127.0.0.1:8766/v1/chat/completions");
 for(const url of ["http://example.test/v1/chat/completions","https://person:secret@example.test/v1/chat/completions","https://example.test/v1/chat/completions?key=x","https://example.test/forward","javascript:alert(1)"])assert.throws(()=>checkedEndpoint(url));
});
test("preview/request contain selected text only; gateway access token is not in the body",async()=>{
 const selected=one("a","Fictional approved content"), omitted=one("b","Do not send this note");
 const draft=buildRequest({endpoint:"https://gateway.example.test/v1/chat/completions",model:"example",question:"Explain",notes:[selected]});
 const answer=await requestAnswer(draft,"short-test-token",async(url,init)=>{
   assert.match(url,/^https:\/\/gateway.example.test\//);
   assert.match(init.body,/Fictional approved content/); assert.ok(!init.body.includes(omitted.text));
   assert.ok(!init.body.includes("short-test-token")); assert.equal(init.headers.Authorization,"Bearer short-test-token");
   assert.equal(init.credentials,"omit");assert.equal(init.redirect,"error");
   return Response.json({choices:[{message:{content:"Based on [1]"}}]});
 });
 assert.equal(answer,"Based on [1]");
 assert.throws(()=>buildRequest({endpoint:draft.url,model:"example",question:"Q",notes:[]}));
});
test("rejects malformed AI responses and prevents oversized payloads from being read",async()=>{
 const req={url:"https://gateway.example.test/v1/chat/completions",body:{}};
 await assert.rejects(()=>requestAnswer(req,"",async()=>Response.json({foo:"none"})),/text answer/);
 await assert.rejects(()=>requestAnswer(req,"",async()=>new Response("x".repeat(525000))),/too large/);
});
