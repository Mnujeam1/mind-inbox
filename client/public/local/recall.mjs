const stop = new Set("a an the i me my it what when where why how is are was did do does to of for in on about and or note notes my وش ايش شنو وين متى هل كيف في على عن من اللي انا كان هذا هذه وشو ذا ما لي عندي".split(" "));
const concepts = [
  ["approval","approve","approved","signoff","اعتماد","يعتمد","عمد","وافق","موافقة","الموافقه","يعتمده"],
  ["receipt","receipts","proof","ايصال","الايصال","إيصالات","اثبات"],
  ["maintenance","repair","repairs","صيانة","الصيانه","تصليح","اصلح"],
  ["pump","pumps","مضخة","المضخه","طرمبة","الطرمبه"],
  ["meeting","meetings","اجتماع","الاجتماع","نجتمع"],
  ["idea","ideas","فكره","افكار","الافكار"],
  ["train","trains","rail","قطار","قطارات"],
  ["ticket","tickets","تذكرة","تذاكر"],
  ["ferry","ferries","عبارة","عبارات"],
  ["sunset","غروب","مغيب"],
  ["lemon","lemons","ليمون","ليمونة"],
  ["recipe","recipes","وصفة","وصفات"],
  ["cookie","cookies","biscuit","biscuits","بسكويت"],
  ["book","books","guidebook","guidebooks","كتاب","كتب"],
  ["library","libraries","مكتبة","مكتبات"],
  ["blue","ازرق","زرقاء"],
  ["drawing","sketch","رسمة","رسم","رسومات"],
  ["page","pages","صفحة","صفحات"],
  ["learn","study","practice","تمرين","اتعلم","مذاكره","ممارسة","اتدرب"],
];
export function normalize(value) {
  return value.normalize("NFKC").toLowerCase().replace(/[\u064B-\u065F\u0670\u0640]/gu,"")
    .replace(/[أإآٱ]/gu,"ا").replace(/ى/gu,"ي").replace(/ة/gu,"ه");
}
const aliases = new Map(concepts.flatMap(group => group.map(word => [normalize(word),group[0]])));
const rawTokens = value => normalize(value).match(/[\p{L}\p{N}]+/gu) ?? [];
const knownConcepts = new Set(aliases.values());
function concept(word) {
  if (aliases.has(word)) return aliases.get(word);
  // Strip common prefixes only when the remainder is a known dictionary word.
  const bare = word.replace(/^[وف]?(?:بال|كال|لل|ال)/u, "");
  if (aliases.has(bare)) return aliases.get(bare);
  return aliases.get(word.replace(/^[وفب]/u,"")) ?? word;
}
function terms(value) {
  return (value.match(/[\p{L}\p{M}\p{N}ـ]+/gu) ?? [])
    .map(raw=>({raw,normalized:normalize(raw)}))
    .filter(t=>t.normalized && !stop.has(t.normalized))
    .map(t=>({...t,key:concept(t.normalized)}));
}
export function relationshipTerms(value) {
  return terms(value).map(t=>({...t,known:knownConcepts.has(t.key)}));
}
export function recall(query, notes) {
  const unique = list => [...new Map(list.map(t=>[t.key,t])).values()];
  const wanted = unique(terms(query)).slice(0,20);
  if (!wanted.length) return [];
  return notes.map(note => {
    const tokens = terms(note.text);
    const evidence = wanted.flatMap(term => {
      const hit = tokens.find(t=>t.normalized===term.normalized) ?? tokens.find(t=>t.key===term.key);
      return hit ? [{word:term.key,token:hit.normalized,query:term.raw,source:hit.raw,exact:term.normalized===hit.normalized}] : [];
    });
    return {note,evidence,exact:evidence.filter(e=>e.exact).length};
  }).filter(x=>x.evidence.length).sort((a,b)=>b.evidence.length-a.evidence.length ||
    b.exact-a.exact || b.note.createdAt.localeCompare(a.note.createdAt)).slice(0,12);
}
// A small, explainable neighborhood, computed inside the active notebook only.
export function related(note, pool) {
  const keys = new Set(terms(note.text).map(t=>t.key).filter(k=>knownConcepts.has(k)));
  return pool.filter(other=>other.id!==note.id).map(other=>{
    const shared=[...new Set(terms(other.text).map(t=>t.key).filter(k=>keys.has(k)))];
    return {note:other,shared};
  }).filter(x=>x.shared.length).sort((a,b)=>b.shared.length-a.shared.length ||
    b.note.createdAt.localeCompare(a.note.createdAt)).slice(0,3);
}

const markdownText = text => text.replace(/[&<>]/gu, char=>({"&":"&amp;","<":"&lt;",">":"&gt;"})[char])
  .replace(/[\\`*_{}\[\]()#+\-.!|~^$=]/gu, "\\$&").replace(/^ +(?:\t| )*/gmu,"");
export function exportMarkdown(notes) {
  const known = new Map();
  const entries = notes.map((note,index) => {
    const anchor = `thought-${index+1}`;
    for (const word of new Set(rawTokens(note.text).map(concept))) {
      if (!knownConcepts.has(word)) continue;
      if (!known.has(word)) known.set(word,[]);
      known.get(word).push(anchor);
    }
    return {note,anchor};
  });
  return ["# Mind Inbox", "Exported from Local Recall. These notes contain private text unless you choose to share the file.",
    ...[...known].filter(([,ids])=>ids.length>1).map(([word,ids])=>`- ${word}: ${ids.map(id=>`[${id}](#${id})`).join(" · ")}`),
    ...entries.map(({note,anchor})=>`## ${anchor}\n\n${new Date(note.createdAt).toISOString()}\n\n${markdownText(note.text)}`)
  ].join("\n\n")+"\n";
}
export function readNotes(storage) {
  const raw = storage.getItem("mind-inbox.local-recall.v1");
  if (!raw) return [];
  const notes = JSON.parse(raw);
  if (!Array.isArray(notes) || notes.some(n => !n || typeof n.id !== "string" || typeof n.text !== "string" ||
      n.text.length>3000 || typeof n.createdAt !== "string" || !Number.isFinite(Date.parse(n.createdAt)))) {
    throw new Error("Invalid stored notes");
  }
  return notes;
}
export function saveNotes(storage, notes) {
  storage.setItem("mind-inbox.local-recall.v1",JSON.stringify(notes));
}
