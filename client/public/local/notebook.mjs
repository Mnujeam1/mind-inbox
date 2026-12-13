import { normalize, relationshipTerms } from "./recall.mjs";

const common = new Set("a about after also am an and are as at be been before but by can did do does for from get go had has have here how i if in into is it just like make me more most my new no not note of on one only or our out really see she so some that the their them then there these they this time to too up use was way we were what when where which who will with work would you your أيضًا بعد اذا الى ان او اي ايش بهذا بس بين ثم جدا حتى حول شي شيء عند عندي عليه فيه كل كيف لان لازم لها له لي ما ماذا مثل مره من هذا هذي هنا هو هي واحد وش يبي يمكن اليوم بكرا امس".split(" ").map(normalize));
const unique = entries => {
  const seen=new Set();
  return entries.filter(x=>{if(seen.has(x.key))return false;seen.add(x.key);return true;});
};
export function tagsFor(text) {
  const matches = text.matchAll(/(?:^|\s)#([\p{L}\p{M}\p{N}_-]{1,36})(?=$|[^\p{L}\p{M}\p{N}_-])/gu);
  return unique(Array.from(matches,m=>({key:normalize(m[1]), label:m[1]}))).slice(0,24);
}
function descriptors(note) {
  const terms = unique(relationshipTerms(note.text)
    .filter(t=>t.known || (t.key.length>=3 && /\p{L}/u.test(t.key) && !common.has(t.key))));
  return {note,keys:new Map(terms.map(t=>[t.key,t])),tags:new Map(tagsFor(note.text).map(t=>[t.key,t]))};
}
export function prepareNotebook(notes) {
  const all=notes.map(descriptors);
  const byId=new Map(all.map(row=>[row.note.id,row]));
  const frequency=new Map();
  for(const row of all) for(const k of row.keys.keys()) frequency.set(k,(frequency.get(k)??0)+1);
  return {all,byId,frequency};
}
export function neighbors(id,index,limit=6) {
  const focus=index.byId.get(id);
  if(!focus)return [];
  return index.all.filter(x=>x.note.id!==id).map(row=>{
    const tags=[...focus.tags.values()].filter(t=>row.tags.has(t.key));
    const keys=[...focus.keys.values()].flatMap(t=>row.keys.has(t.key)?[{focus:t,other:row.keys.get(t.key)}]:[]);
    const strongest=keys.filter(x=>x.focus.known);
    const custom=keys.filter(x=>!x.focus.known && !tags.some(t=>t.key===x.focus.key) &&
      (index.all.length<6 || (index.frequency.get(x.focus.key)??0)/index.all.length<=0.55));
    // A single ordinary shared word is too weak. A known bilingual concept next to
    // an uncommon word, two ordinary words, a bilingual pair, or an explicit tag is enough.
    const bilingual=strongest.filter(({focus,other})=>focus.normalized!==other.normalized &&
      /\p{Script=Arabic}/u.test(focus.raw)!==/\p{Script=Arabic}/u.test(other.raw));
    if(!(tags.length || strongest.length>=2 || bilingual.length || (strongest.length && custom.length) || custom.length>=2)) return null;
    const reasons=[
      ...tags.map(t=>({kind:"tag",left:"#"+t.label,right:"#"+row.tags.get(t.key).label})),
      ...[...bilingual,...strongest.filter(x=>!bilingual.includes(x)),...custom].map(x=>({
        kind:x.focus.known?"concept":"word",left:x.focus.raw,right:x.other.raw,
      })),
    ].slice(0,5);
    return {note:row.note,reasons,score:tags.length*6+bilingual.length*4+strongest.length*2+custom.length};
  }).filter(Boolean).sort((a,b)=>b.score-a.score || b.note.createdAt.localeCompare(a.note.createdAt)).slice(0,limit);
}
export function titleFor(note) {
  const heading=note.text.trim().split(/\r?\n/u)[0].replace(/^#+\s+/u,"");
  const units=Array.from(heading);
  return units.length<=46?heading:units.slice(0,45).join("")+"…";
}
export function reviewQueue(notes) {
  return [...notes].sort((a,b)=>(a.reviewedAt??a.createdAt).localeCompare(b.reviewedAt??b.createdAt) ||
    Number(!!b.pinned)-Number(!!a.pinned));
}
export const STORAGE_KEY = "mind-inbox.local-recall.v1";
const validDate = value => typeof value==="string" && Number.isFinite(Date.parse(value));
const pattern=/^[a-zA-Z0-9_-]{1,96}$/u;
function validateRows(rows) {
  if (!Array.isArray(rows) || rows.length>3000) throw new Error("Not a valid notebook.");
  const ids=new Set();
  return rows.map(n=>{
    if(!n || typeof n.id!=="string" || !pattern.test(n.id) || ids.has(n.id) || typeof n.text!=="string" ||
      !n.text.trim() || n.text.length>3000 || !validDate(n.createdAt) ||
      (n.updatedAt!==undefined && !validDate(n.updatedAt)) || (n.reviewedAt!==undefined && !validDate(n.reviewedAt)) ||
      (n.pinned!==undefined && typeof n.pinned!=="boolean")) throw new Error("Some notes are invalid. Nothing was imported.");
    ids.add(n.id);
    return {id:n.id,text:n.text,createdAt:new Date(n.createdAt).toISOString(),
      ...(n.updatedAt?{updatedAt:new Date(n.updatedAt).toISOString()}:{}),
      ...(n.reviewedAt?{reviewedAt:new Date(n.reviewedAt).toISOString()}:{}),...(n.pinned?{pinned:true}:{})};
  });
}
export function decodeBackup(json) {
  if(typeof json!=="string" || json.length>4000000) throw new Error("Backup is too large.");
  const data=JSON.parse(json);
  if(data?.format!=="mind-inbox" || data.version!==1) throw new Error("Select a Mind Inbox JSON backup.");
  return validateRows(data.notes);
}
export function mergeBackup(previous, incoming, newId) {
  const rows=[...previous], byId=new Map(previous.map(x=>[x.id,x]));
  const seen=new Set(previous.map(x=>JSON.stringify([x.createdAt,x.text])));
  let added=0, skipped=0, keptBoth=0;
  for(const row of incoming){
    const key=JSON.stringify([row.createdAt,row.text]);
    if(seen.has(key)){skipped++;continue;}
    let id=row.id;
    if(byId.has(id)){keptBoth++; id=newId(); if(byId.has(id)) throw new Error("Could not create a new note ID.");}
    const entry={...row,id}; seen.add(key); byId.set(id,entry); rows.push(entry); added++;
  }
  return {rows:rows.sort((a,b)=>b.createdAt.localeCompare(a.createdAt)),added,skipped,keptBoth};
}
export const makeBackup = notes => JSON.stringify({format:"mind-inbox",version:1,notes},null,2);
