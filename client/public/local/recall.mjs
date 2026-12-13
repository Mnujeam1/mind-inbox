const stop = new Set("a an the i me my it what when where why how is are was did do does to of for in on about and or note notes my وش ايش شنو وين متى هل كيف في على عن من اللي انا كان هذا هذه وشو ذا ما لي عندي".split(" "));
const concepts = [
  ["approval","approve","approved","signoff","اعتماد","يعتمد","عمد","وافق","موافقة","الموافقه","يعتمده"],
  ["receipt","receipts","proof","ايصال","الايصال","إيصالات","اثبات"],
  ["maintenance","repair","repairs","صيانة","الصيانه","تصليح","اصلح"],
  ["pump","pumps","مضخة","المضخه","طرمبة","الطرمبه"],
  ["meeting","meetings","اجتماع","الاجتماع","نجتمع"],
  ["idea","ideas","فكره","افكار","الافكار"],
  ["fund","sandooq","صندوق","الصندوق"],
  ["learn","study","practice","تمرين","اتعلم","مذاكره","ممارسة","اتدرب"],
];
export function normalize(value) {
  return value.normalize("NFKC").toLowerCase().replace(/[\u064B-\u065F\u0670\u0640]/gu,"")
    .replace(/[أإآٱ]/gu,"ا").replace(/ى/gu,"ي").replace(/ة/gu,"ه");
}
const aliases = new Map(concepts.flatMap(group => group.map(word => [normalize(word),group[0]])));
const rawTokens = value => normalize(value).match(/[\p{L}\p{N}]+/gu) ?? [];
function concept(word) {
  return aliases.get(word) ??
    (word.startsWith("ال") ? aliases.get(word.slice(2)) : undefined) ??
    (/^[وف][\u0600-\u06ff]/u.test(word) ? aliases.get(word.slice(1)) ?? aliases.get(word.slice(1).replace(/^ال/u,"")) : undefined) ??
    word;
}
export function recall(query, notes) {
  const wanted = [...new Set(rawTokens(query).filter(t => !stop.has(t)).map(concept))].slice(0,20);
  if (!wanted.length) return [];
  return notes.map(note => {
    const tokens = [...new Set(rawTokens(note.text))];
    const evidence = wanted.flatMap(word => {
      const token = tokens.find(value => concept(value) === word);
      return token ? [{word, token}] : [];
    });
    return {note,evidence,score:evidence.length * 2 + evidence.filter(({word,token})=>word===token).length};
  }).filter(x=>x.score).sort((a,b)=>b.score-a.score || b.note.createdAt.localeCompare(a.note.createdAt)).slice(0,12);
}

const markdownText = text => text.replace(/[&<>]/gu, char=>({"&":"&amp;","<":"&lt;",">":"&gt;"})[char])
  .replace(/[\\`*_{}\[\]()#+\-.!|~^$=]/gu, "\\$&").replace(/^ +(?:\t| )*/gmu,"");
export function exportMarkdown(notes) {
  const known = new Map();
  const entries = notes.map((note,index) => {
    const anchor = `thought-${index+1}`;
    for (const word of new Set(rawTokens(note.text).map(concept))) {
      if (![...aliases.values()].includes(word)) continue;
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
