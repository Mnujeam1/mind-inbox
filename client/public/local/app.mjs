import {recall, exportMarkdown, readNotes, saveNotes} from "./recall.mjs";

const $ = id => document.getElementById(id);
const sampleNotes = [
  {id:"s1",createdAt:"2026-05-16T08:00:00Z",text:"The receipt was approved after checking it against the family dinner contribution."},
  {id:"s2",createdAt:"2026-05-15T08:00:00Z",text:"الأمين يراجع الإيصال قبل الاعتماد. اقتراح: عرض حالة المساهمة داخل المناسبة."},
  {id:"s3",createdAt:"2026-05-14T08:00:00Z",text:"The pump repair needs supervisor approval before the maintenance window."},
  {id:"s4",createdAt:"2026-05-13T08:00:00Z",text:"فكرة للمذاكرة: اربط المصطلح الإنجليزي بجملة من الشغل."},
];
let notes = [], demo = false, mode = "capture", storageOK = true;
const status = message => { $("status").hidden = !message; $("status").textContent = message; };
try { notes = readNotes(localStorage); } catch {
  storageOK = false;
  status("Saved data could not be read. It has not been overwritten. Sample mode still works.");
}
const make = (name, text, className) => {
  const el = document.createElement(name);
  if(text) el.textContent = text;
  if(className) el.className = className;
  return el;
};
function render() {
  const pool = demo ? sampleNotes : notes;
  const query = $("query").value.trim();
  const searching = mode === "recall" && query.length>0;
  $("historyTitle").textContent = searching ? "Matching thoughts" : demo ? "Sample thoughts" : "Recent thoughts";
  $("export").disabled = demo || !notes.length;
  $("thought").disabled = demo || !storageOK;
  $("captureForm").querySelector("button").disabled = demo || !storageOK;
  const list = $("notes");
  const results = searching ? recall(query,pool) : pool.map(note=>({note,evidence:[]}));
  list.replaceChildren();
  if (!results.length) {
    list.append(make("li",searching ? "No match. Try a keyword." : "Nothing here yet. Catch a thought to get started.","empty"));
  }
  for(const {note,evidence} of results) {
    const item = make("li");
    const stamp = make("time",new Date(note.createdAt).toLocaleDateString(undefined,{month:"short",day:"numeric"}));
    stamp.dateTime=note.createdAt;
    const body=make("div");
    const txt=make("p",note.text,"note");
    txt.dir="auto";
    body.append(txt);
    if(evidence.length) body.append(make("p", "Matched: "+evidence.map(e=>e.token).join(" · "), "evidence"));
    item.append(stamp,body); list.append(item);
  }
}
function setMode(next, focus=true) {
  mode = next;
  $("captureForm").hidden = mode !== "capture";
  $("recallForm").hidden = mode !== "recall";
  $("captureTab").setAttribute("aria-pressed", String(mode==="capture"));
  $("recallTab").setAttribute("aria-pressed", String(mode==="recall"));
  render();
  if(focus) $(mode==="capture"?"thought":"query").focus();
}
$("captureTab").onclick=()=>{
  if(demo) switchSample(false);
  else setMode("capture");
};
$("recallTab").onclick=()=>setMode("recall");
function switchSample(next) {
  demo=next;
  $("sample").setAttribute("aria-pressed",String(demo));
  $("sample").textContent=demo?"Exit sample notes":"Try sample notes";
  $("query").value=demo?"اعتماد الإيصال":"";
  status(demo?"Sample mode. Your notes are not displayed or changed.":storageOK?"":"Local data cannot be read and was not overwritten.");
  setMode(demo?"recall":"capture");
}
$("sample").onclick=()=>switchSample(!demo);
$("captureForm").onsubmit=e=>{
  e.preventDefault();
  const value=$("thought").value.trim();
  if(!value || demo || !storageOK) return;
  try {
    notes = readNotes(localStorage);
    const next=[{text:value,id:crypto.randomUUID(),createdAt:new Date().toISOString()},...notes];
    saveNotes(localStorage,next);
    notes=next; $("thought").value=""; status("Thought saved."); render();
  } catch {
    status("Could not save this thought. Your text is still in the box.");
  }
};
window.addEventListener("storage",e=>{
  if(e.key!==null && e.key!=="mind-inbox.local-recall.v1") return;
  try { notes=readNotes(localStorage); storageOK=true; render(); }
  catch { storageOK=false; render(); status("Local data cannot be read and was not overwritten."); }
});
$("recallForm").onsubmit=e=>{e.preventDefault(); render();};
$("query").oninput=render;
$("export").onclick=()=>{
  if(demo || !notes.length) return;
  const link=document.createElement("a");
  link.href=URL.createObjectURL(new Blob([exportMarkdown(notes)],{type:"text/markdown;charset=utf-8"}));
  link.download="mind-inbox.md";
  link.click();
  setTimeout(()=>URL.revokeObjectURL(link.href),1000);
};
setMode("capture",false);
