import {samples as sampleNotes, trails} from "./samples.mjs";
import {recall, related, exportMarkdown, readNotes, saveNotes} from "./recall.mjs";

import {prepareNotebook, neighbors, titleFor, reviewQueue, makeBackup, decodeBackup, mergeBackup, STORAGE_KEY} from "./notebook.mjs";
import {buildRequest, requestAnswer} from "./assistant.mjs";

const $ = id => document.getElementById(id);
let pendingDelete = null, editing=null, focusId=null, reviewOffset=0, backupPending=null;
const chosen=new Set();
let askPreview=null, askFlight=null;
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
const action = (label, callback, cls="note-action") => {
  const b=make("button",label,cls); b.type="button"; b.onclick=callback; return b;
};
function updateNote(id, update) {
  if(demo || !storageOK)return false;
  try {
    const current=readNotes(localStorage);
    if(!current.some(n=>n.id===id)) { status("This note is no longer in the notebook."); notes=current; render(); return false; }
    const next=current.map(n=>n.id===id?update(n):n);
    saveNotes(localStorage,next); notes=next; return true;
  } catch { status("Could not safely update this note."); return false; }
}
function openMap(id) {
  focusId=id; setMode("map",false); $("mapPicker").focus();
}
function renderMap() {
  const selector=$("mapPicker"), stage=$("mapStage"), details=$("mapDetail");
  selector.replaceChildren(); stage.replaceChildren(); details.replaceChildren();
  if(!notes.length){selector.disabled=true;stage.append(make("p","Save a thought first. Then add another that shares a #tag or an idea.","map-empty"));return;}
  selector.disabled=false;
  if(!notes.some(n=>n.id===focusId))focusId=notes[0].id;
  const center=notes.find(n=>n.id===focusId);
  for(const n of notes){const o=make("option",titleFor(n));o.value=n.id;selector.append(o);}
  selector.value=center.id;
  const matches=neighbors(center.id,prepareNotebook(notes),6);
  const ns="http://www.w3.org/2000/svg", svg=document.createElementNS(ns,"svg");
  svg.setAttribute("viewBox","0 0 100 100");svg.setAttribute("preserveAspectRatio","none");svg.setAttribute("aria-hidden","true");
  const points=[[23,16],[77,16],[23,50],[77,50],[23,84],[77,84]];
  const coords=matches.length===1?[[50,16]]:matches.length===2?[points[0],points[5]]:
    matches.length===3?[points[0],points[1],[50,84]]:matches.length===4?[points[0],points[1],points[4],points[5]]:points;
  const centerLabel=make("p",titleFor(center),"map-node center"); centerLabel.dir="auto";
  stage.append(svg,centerLabel);
  const text=make("p",center.text,"note map-original");text.dir="auto";
  details.append(make("h3","Focused thought"),text);
  if(!matches.length) details.append(make("p","No strong connection yet. Add the same #tag to two notes to link them deliberately.","hint"));
  for (const [i,item] of matches.entries()){
    const [x,y]=coords[i];
    const line=document.createElementNS(ns,"line");
    for(const [attr,val] of Object.entries({x1:50,y1:50,x2:x,y2:y})) line.setAttribute(attr,val);
    svg.append(line);
    const node=action(titleFor(item.note),()=>openMap(item.note.id),"map-node p"+x+"-"+y);node.dir="auto";stage.append(node);
    const reason=make("section",null,"linked-reason");
    reason.append(action(titleFor(item.note),()=>openMap(item.note.id),"text-button link-note"));
    const chips=make("div",null,"pairs");
    for(const e of item.reasons){const chip=make("span",null,"pair");
      chip.append(make("bdi",e.left)); if(e.left!==e.right) chip.append(document.createTextNode(" ↔ "),make("bdi",e.right)); chips.append(chip);
    }
    reason.append(chips);details.append(reason);
  }
}
function renderReview() {
  const card=$("reviewCard");card.replaceChildren();
  const queue=reviewQueue(notes);
  $("reviewCount").textContent=queue.length?`${queue.length} in notebook`:"";
  if(!queue.length){card.append(make("p","Save a thought to build your review queue."));return;}
  const current=queue[reviewOffset%queue.length];
  const text=make("p",current.text,"note");text.dir="auto";
  card.append(make("p",current.reviewedAt?"Last reviewed "+new Date(current.reviewedAt).toLocaleDateString():"Not reviewed yet","hint"),text);
  const buttons=make("div",null,"review-actions");
  buttons.append(action("Mark reviewed",()=>{
    if(updateNote(current.id,n=>({...n,reviewedAt:new Date().toISOString()}))){reviewOffset=0;render();status("Review recorded.");$("reviewTitle").focus();}
  },"primary"),action("Skip",()=>{reviewOffset++;render();$("reviewTitle").focus();},"text-button"),action("Open map",()=>openMap(current.id),"text-button"));
  card.append(buttons);
}
function clearAsk({clearAnswer=false}={}) {
  askPreview=null;$("askPreview").hidden=true;$("askPayload").textContent="";$("askDestination").textContent="";
  if(clearAnswer)$("askAnswer").textContent="";
}
function renderAsk() {
  const root=$("askSources");root.replaceChildren();
  if(!notes.length){root.append(make("p","Save notes before asking about them.","hint"));return;}
  for(const n of notes){
    const label=make("label",null,"ask-source");const check=make("input");check.type="checkbox";check.checked=chosen.has(n.id);
    check.onchange=()=>{
      if(check.checked && chosen.size>=6){check.checked=false;status("Select at most six notes.");return;}
      if(check.checked)chosen.add(n.id);else chosen.delete(n.id);
      clearAsk(); status("");
    };
    const title=make("bdi",titleFor(n));label.append(check,title);root.append(label);
  }
}
function render() {
  const pool = demo ? sampleNotes : notes;
  const query = $("query").value.trim();
  const searching = mode === "recall" && query.length>0;
  $("historyTitle").textContent = searching ? "Matching thoughts" : demo ? "Sample thoughts" : "Recent thoughts";
  $("export").disabled = demo || !notes.length;
  $("backup").disabled=demo || !notes.length;
  $("importBackup").disabled=demo || !storageOK;
  $("mapTab").disabled=demo; $("reviewTab").disabled=demo; $("askTab").disabled=demo;
  const standalone=["map","review","ask"].includes(mode);
  $("notes").hidden=standalone;
  if(mode==="map") renderMap();
  if(mode==="review") renderReview();
  if(mode==="ask") renderAsk();
  $("thought").disabled = demo || !storageOK;
  $("captureForm").querySelector("button").disabled = demo || !storageOK;
  const list = $("notes");
  const results = searching ? recall(query,pool) : [...pool].sort((a,b)=>Number(!!b.pinned)-Number(!!a.pinned)).map(note=>({note,evidence:[]}));
  $("trails").hidden=!demo;
  for(const b of $("trailButtons").children) b.setAttribute("aria-pressed",String(b.dataset.query===query));
  list.replaceChildren();
  if(standalone) return;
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
      body.append(
        action("Edit",()=>{editing=note.id;$("thought").value=note.text;$("saveThought").textContent="Save changes";$("cancelEdit").hidden=false;setMode("capture");}),
        action(note.pinned?"Unpin":"Pin",()=>{if(updateNote(note.id,n=>({...n,pinned:!n.pinned}))){render();status(note.pinned?"Note unpinned.":"Note pinned.");$("historyTitle").focus();}}),
        action("Map",()=>openMap(note.id)),
      );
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
  if(demo && !["capture","recall"].includes(next))return;
  if(mode==="ask" && next!=="ask"){askFlight?.abort(); clearAsk({clearAnswer:true}); $("gatewayToken").value="";}
  pendingDelete=null; mode = next;
  const views={capture:"captureForm",recall:"recallForm",map:"mapPanel",review:"reviewPanel",ask:"askPanel"};
  for(const [key,id] of Object.entries(views)){
    $(id).hidden=key!==mode; $(key+"Tab").setAttribute("aria-pressed",String(key===mode));
  }
  render();
  if(focus) $(({capture:"thought",recall:"query",map:"mapPicker",review:"reviewTitle",ask:"askTitle"})[mode]).focus();
}
$("captureTab").onclick=()=>{
  if(demo) switchSample(false);
  else setMode("capture");
};
$("recallTab").onclick=()=>setMode("recall");
$("mapTab").onclick=()=>setMode("map");
$("mapPicker").onchange=e=>openMap(e.target.value);
$("reviewTab").onclick=()=>setMode("review");
$("reviewTitle").tabIndex=-1;
$("askTitle").tabIndex=-1;
$("askTab").onclick=()=>setMode("ask");
$("cancelEdit").onclick=()=>resetComposer();
function resetComposer(){editing=null;$("thought").value="";$("saveThought").textContent="Save thought";$("cancelEdit").hidden=true;}

function switchSample(next) {
  demo=next; backupPending=null; $("importPreview").hidden=true;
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
  if(editing){
    if(updateNote(editing,n=>({...n,text:value,updatedAt:new Date().toISOString()}))){resetComposer();render();status("Changes saved.");}
    return;
  }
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
  if(e.key!==null && e.key!==STORAGE_KEY) return;
  clearAsk({clearAnswer:true}); chosen.clear();
  try { notes=readNotes(localStorage); storageOK=true; render(); }
  catch { storageOK=false; render(); status("Local data cannot be read and was not overwritten."); }
});
$("recallForm").onsubmit=e=>{e.preventDefault(); render();};
$("query").oninput=()=>{pendingDelete=null; render();};
function download(name,text,type) {
  const link=document.createElement("a");
  link.href=URL.createObjectURL(new Blob([text],{type}));link.download=name;link.click();
  const url=link.href;setTimeout(()=>URL.revokeObjectURL(url),1000);
}
$("export").onclick=()=>{if(!demo && notes.length)download("mind-inbox.md",exportMarkdown(notes),"text/markdown;charset=utf-8");};
$("backup").onclick=()=>{if(!demo && notes.length)download("mind-inbox-backup.json",makeBackup(notes),"application/json");};
$("importBackup").onclick=()=>{if(!demo && storageOK)$("backupFile").click();};
$("backupFile").onchange=async()=>{
  let file=$("backupFile").files[0];$("backupFile").value="";
  if(!file||demo||!storageOK)return;
  try {
    if(file.size>4000000) throw new Error("Backup is too large.");
    const incoming=decodeBackup(await file.text());
    if(demo||!storageOK)return;
    backupPending=incoming;
    const preview=$("importPreview");preview.replaceChildren(make("p",`Import up to ${incoming.length} notes? Duplicates are skipped and your current notes are never overwritten.`),
    action("Merge backup",()=>{
      if(!backupPending || demo || !storageOK)return;
      try{
        const result=mergeBackup(readNotes(localStorage),backupPending,()=>crypto.randomUUID());
        saveNotes(localStorage,result.rows); notes=result.rows;backupPending=null;preview.hidden=true;render();
        status(`Added ${result.added}. Skipped ${result.skipped} duplicates. Kept both versions in ${result.keptBoth} conflicts.`);
      }catch{status("Could not merge safely. No changes were made.");}
    },"primary"),action("Cancel",()=>{backupPending=null;preview.hidden=true;},"text-button"));preview.hidden=false;
  }catch(e){status(e instanceof SyntaxError?"Select a valid Mind Inbox backup.":e.message);}
};
for(const id of ["endpoint","modelId","question","gatewayToken"]) $(id).oninput=()=>clearAsk();
$("previewAsk").onclick=()=>{
  if(demo || askFlight)return;
  clearAsk({clearAnswer:true});
  try{
    const request=buildRequest({endpoint:$("endpoint").value,model:$("modelId").value,question:$("question").value,notes:notes.filter(n=>chosen.has(n.id))});
    askPreview=request;
    $("askDestination").textContent="This text will go to "+new URL(request.url).origin+". Only send if you trust this gateway and its provider.";
    $("askPayload").textContent=request.body.messages[1].content;
    $("askPreview").hidden=false;$("sendAsk").focus();status("");
  }catch(e){status(e.message);}
};
$("cancelAsk").onclick=()=>{askFlight?.abort();clearAsk({clearAnswer:true});$("previewAsk").focus();};
$("sendAsk").onclick=async()=>{
  if(!askPreview||askFlight||demo||mode!=="ask")return;
  const request=askPreview;
  const controller=new AbortController();
  const timeout=setTimeout(()=>controller.abort(),45000);
  askFlight=controller;
  $("sendAsk").disabled=true;
  $("askAnswer").textContent="";
  status("Waiting for your gateway…");
  try{
    const answer=await requestAnswer(request,$("gatewayToken").value.trim(),fetch,controller.signal);
    if(!controller.signal.aborted && mode==="ask" && !demo && askPreview===request){
      $("askAnswer").append(make("h3","AI answer"),make("p","AI output can be wrong. Check its references against the notes you sent.","hint"));
      const body=make("p",answer,"note"); body.dir="auto"; $("askAnswer").append(body); clearAsk();status("");
    }
  }catch(error){
    if(askPreview===request && mode==="ask" && !demo)status(controller.signal.aborted?"Request stopped or timed out.":
      error instanceof TypeError?"Could not reach your gateway. Check its URL, browser permissions and allowed origin.":error.message);
  } finally {
    clearTimeout(timeout);askFlight=null;$("sendAsk").disabled=false;
  }
};
if(demoLink) switchSample(true); else setMode("capture",false);
