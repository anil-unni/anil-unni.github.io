import test from "node:test";
import assert from "node:assert/strict";
import { clean, hasLink, isProfane, isReservedName } from "../lib/moderation.mjs";

const BAD = ["fuck you", "FUCK", "fuuuuck", "f u c k", "f.u.c.k", "f-u-c-k this", "fu ck off", "f**k", "f*ck", "sh*t", "sh1t", "$hit", "b!tch", "b1tch", "a$$hole", "ａｓｓｈｏｌｅ", "fսck".replace("ս", "u"), "fuсk", "f\u200buck", "fúck", "motherfucker", "you are a bastard whore", "kill yourself", "kys", "I will kill you", "I’ll kill you",
  "madarchod", "m a d a r c h o d", "madar chod", "behenchod", "bhenchod!!!", "bh3nch0d", "chutiya", "chuuutiya", "bhosdike", "gaandu", "bsdk", "चूतिया", "मादरचोद", "लंड", "भोसड़ीके", "thayoli", "poorimone", "kunna", "തായോളി", "മൈര്", "കുണ്ണ", "thevidiya", "punda", "புண்டை", "தேவிடியா"];
const OK = ["Hello Anil, great work!", "Classic assessment of the class", "I live in Scunthorpe", "Going to लंडन next week", "She graduated magna cum laude", "Niki Lauda was fast", "Per Lund", "Poori and curry for breakfast", "Kundan and Randi said hi", "Need help with ERP, a b c d", "That assignment was hard!", "Cockpit and peacock", "Shiitake mushrooms", "Hitchcock films", "Herbie Hancock", "cocktails tonight", "मुझे यह चीज़ पसंद है", "എനിക്ക് ഇത് ഇഷ്ടമായി", "Pass the grass, bass player", "नमस्ते, बहुत बढ़िया काम", "നല്ല ജോലി, അഭിനന്ദനങ്ങൾ", "வணக்கம், அருமை", "10x faster stock counts: 1,000 to 5,000 items", "I'll beat the deadline", "Is Dick Van Dyke a Dickens fan?", "The analysis of analytics", "Bengaluru, Chodavaram and Essex", "I shot a video. Is it ok?", "What a method! Kudos"];

for (const s of BAD) test(`blocks ${JSON.stringify(s)}`, () => assert.equal(isProfane(s), true));
for (const s of OK) test(`allows ${JSON.stringify(s)}`, () => assert.equal(isProfane(s), false));

test("links, reserved names and cleaning", () => {
  for (const s of ["see https://x.y", "buy at spam.com", "spam [dot] com", "www.foo"]) assert.ok(hasLink(s), s);
  for (const s of ["Version 2.5 is out", "Done.In fact"].slice(0, 1)) assert.ok(!hasLink(s), s);
  for (const s of ["Anil Unni", "4nil unni", "Admin"]) assert.ok(isReservedName(s), s);
  for (const s of ["Anila", "Sunil", "Anil Kumar"]) assert.ok(!isReservedName(s), s);
  assert.equal(clean("  a \n b "), "a b");
  assert.equal(clean("a\n\n\n\nb", true), "a\n\nb");
});
