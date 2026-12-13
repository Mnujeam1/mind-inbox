import {samples as sampleNotes, trails} from "./samples.mjs";
import {recall, related, exportMarkdown, readNotes, saveNotes} from "./recall.mjs";

const $ = id => document.getElementById(id);
let pendingDelete = null;
let notes = [], demo = false, mode = "capture", storageOK = true;
const status = message => { $("status").hidden = !message; $("status").textContent = message; };
const demoLink = new URLSearchParams(location.search).get("demo")==="1";
function loadPrivate() {
  try { notes=readNotes(localStorage); storageOK=true; }
  catch { notes=[]; storageOK=false; status("Saved data could not be read. It has not been overwritten. Sample mode still works."); }
}
if(!demoLink) loadPrivate();
const make = (name, text, className) => {
  const el = document.createElement(name);
  if(text) el.textContent = text;
  if(className) el.className = className;
  return el;
};
function removeNote(target) {
  if(demo || !storageOK || pendingDelete!==target.id) return;
  try {
    const latest=readNotes(localStorage);
    const next=latest.filter(n=>n.id!==target.id);
    saveNotes(localStorage,next);
    notes=next; pendingDelete=null; render(); status("Thought deleted from this browser.");
    $("historyTitle").focus();
  } catch { status("Could not delete the thought. Nothing was removed."); }
}
function connections(note,pool) {
  const matches=related(note,pool);
  if(!matches.length) return null;
  const detail=make("details",null,"connections");
  detail.append(make("summary","Follow a connection ("+matches.length+")"));
  for(const match of matches){
    const card=make("div",null,"connection");
    card.append(make("small","Shared topic: "+match.shared.join(" · ")));
    const text=make("p",match.note.text); text.dir="auto"; card.append(text); detail.append(card);
  }
  return detail;
}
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
  $("trails").hidden=!demo;
  for(const b of $("trailButtons").children) b.setAttribute("aria-pressed",String(b.dataset.query===query));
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
    if(evidence.length) {
      const pairs=make("div",null,"pairs");
      for(const e of evidence){
        const pair=make("span",null,"pair");
        const from=make("bdi",e.query), to=make("bdi",e.source);
        pair.append(from,document.createTextNode(" → "),to);
        pairs.append(pair);
      }
      body.append(pairs);
    }
    if(searching) {const links=connections(note,pool); if(links) body.append(links);}
    if(!demo && storageOK){
      const del=make("button",pendingDelete===note.id?"Confirm delete":"Delete","note-action");
      del.type="button";
      del.onclick=()=>{ if(pendingDelete===note.id) removeNote(note);
        else {pendingDelete=note.id; render(); document.getElementById("cancelDelete")?.focus();}
      };
      body.append(del);
      if(pendingDelete===note.id){
        const cancel=make("button","Keep note","note-action"); cancel.id="cancelDelete"; cancel.type="button";
        cancel.onclick=()=>{pendingDelete=null; render(); $("historyTitle").focus();}; body.append(cancel);
      }
    }
    item.append(stamp,body); list.append(item);
  }
}
function setMode(next, focus=true) {
  pendingDelete=null; mode = next;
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
  if(!next) loadPrivate();
  $("sample").setAttribute("aria-pressed",String(demo));
  $("sample").textContent=demo?"Exit samples":"Explore Memory Trails";
  $("query").value=demo?trails[0].query:"";
  status(demo?"Sample mode. Your notes are not displayed or changed.":storageOK?"":"Local data cannot be read and was not overwritten.");
  setMode(demo?"recall":"capture", !demo);
}
for(const trail of trails){
  const chip=make("button",trail.label,"trail-chip"); chip.type="button"; chip.dir="auto"; chip.dataset.query=trail.query;
  chip.onclick=()=>{if(!demo)return; $("query").value=trail.query; render();}; $("trailButtons").append(chip);
}
$("historyTitle").tabIndex=-1;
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
  if(demo) return;
  if(e.key!==null && e.key!=="mind-inbox.local-recall.v1") return;
  try { notes=readNotes(localStorage); storageOK=true; render(); }
  catch { storageOK=false; render(); status("Local data cannot be read and was not overwritten."); }
});
$("recallForm").onsubmit=e=>{e.preventDefault(); render();};
$("query").oninput=()=>{pendingDelete=null; render();};
$("export").onclick=()=>{
  if(demo || !notes.length) return;
  const link=document.createElement("a");
  link.href=URL.createObjectURL(new Blob([exportMarkdown(notes)],{type:"text/markdown;charset=utf-8"}));
  link.download="mind-inbox.md";
  link.click();
  setTimeout(()=>URL.revokeObjectURL(link.href),1000);
};
if(demoLink) switchSample(true); else setMode("capture",false);
