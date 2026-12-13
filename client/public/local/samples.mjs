// Invented fixtures only. Never populate this module from browser storage.
export const samples = [
  { id:"journey", createdAt:"2026-05-16T08:00:00Z", text:"The train ticket is tucked inside the blue guidebook. The last ferry leaves at sunset." },
  { id:"sea", createdAt:"2026-05-15T08:00:00Z", text:"فكرة للرسم: قارب صغير على صفحة زرقاء وقت الغروب." },
  { id:"recipe", createdAt:"2026-05-14T08:00:00Z", text:"وصفة بسكويت الليمون: أضيف القشر قبل الدقيق، وأترك العجينة تبرد." },
  { id:"lemon", createdAt:"2026-05-13T08:00:00Z", text:"The little sketchbook has a drawing of a lemon tree on its first page." },
  { id:"library", createdAt:"2026-05-12T08:00:00Z", text:"The library bookmark is a paper fox. Return the borrowed book on Thursday." },
  { id:"bookshelf", createdAt:"2026-05-11T08:00:00Z", text:"تركتُ الكتاب الأزرق قرب النافذة؛ بداخله رسمة لمنارة صغيرة." },
];
export const trails = [
  { label:"تذكرة القطار", query:"وين تذكرة القطار؟", target:"journey" },
  { label:"Lemon recipe", query:"lemon recipe", target:"recipe" },
  { label:"كتاب المكتبة", query:"كتاب المكتبة", target:"library" },
];
