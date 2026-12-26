import { RegExpMatcher, englishDataset, englishRecommendedTransformers } from "obscenity";

const english = new RegExpMatcher({ ...englishDataset.build(), ...englishRecommendedTransformers });

// Everyday words that share spelling with a blocked word.
const ALLOWED = /\b(?:(?:magna |summa )?cum laude|dick (?:van dyke|cheney)|moby dick|shiitakes?|(?:pea|han|hitch|wood|bab|shuttle|stop)cocks?|cock(?:pit|tail|roach|atoo)s?)\b/g;

const LEET = { 0: "o", 1: "i", 3: "e", 4: "a", 5: "s", 7: "t", "@": "a", $: "s", "!": "i" };
const LOOKALIKE = { а: "a", е: "e", о: "o", р: "p", с: "c", х: "x", у: "y", і: "i", к: "k", м: "m", т: "t", в: "b", н: "h", ѕ: "s", ո: "n", υ: "u", ο: "o", α: "a", ε: "e", κ: "k", ι: "i", ν: "v" };

const squeeze = (s) => s.replace(/(.)\1+/gu, "$1");
const base = (s) =>
  s.normalize("NFKD").replace(/[\u0300-\u036f]/g, "").normalize("NFKC")
    .replace(/[\p{Cf}\u034f\u115f\u1160\u3164\ufe00-\ufe0f]/gu, "").toLowerCase()
    .replace(/[а-яѕіοαεκιυνո]/g, (c) => LOOKALIKE[c] ?? c);
const unleet = (s) => s.replace(/[013457@$!]/g, (c) => LEET[c]);

// Hindi, Hinglish, Malayalam, Tamil. Matched as whole words.
// Words that are also names, places or food (Lund, Randi, Lauda, Poori, Kundan) are left out on purpose.
const WORDS = new Set(`
  chod chodu chode chodna chudai chudwa chudaai chut choot chutad chutiya chutia chutiye chutya chutiyapa chutmarike choothiya
  gaand gandu gaandu gandmara gaandmara gandfat bsdk bkl mkc bhadwa bhadwe bhadva bhadve bhadwi
  lawda lavda lawde lavde lodu laudu jhant jhaant jhantu jhaat jhaatu randwa randibaaz randikhana
  harami haramkhor haramzada haramzadi haramzade kutiya suar tatti hijda hijra chakka
  thayoli thaayoli tayoli kunna kunne kunnan poorr pooru poorimone poorimole poorimon pundachi pundachimone pundamone
  myre myru myran mayire mayiru mayiran mairu maire kandaroli koothichi koothichimone vedi oombu oombada oomb umbada
  punda pundai pundaimavane koothi koodhi thevidiya thevdiya thevidiyapaiya thevdiyapaiya oththa ommala baadu
  चूत चूतिया चुतिया चूतिये चुतिये चूतियापा गांड गाँड गांडू गाँडू लंड लण्ड लौड़ा लौड़े लोड़ा लोड़े रंडी रण्डी भड़वा भड़वे भोसड़ी भोसड़ीके भोसडीके भोसड़ा झांट झाँट
  मादरचोद मादरचोत बहनचोद बेहनचोद भेनचोद चोद चोदू चुदाई हरामी हरामखोर हरामज़ादा हरामजादा हरामजादे कुतिया
  തായോളി തായോളീ കുണ്ണ കുണ്ണേ പൂറ് പൂറ പൂറി പൂറിമോനെ പൂറിമോനേ പൂറിമോൻ പൂറിമോളെ മൈര് മൈരേ മൈരൻ മൈരാ മയിര് മയിരേ പുണ്ടച്ചി പുണ്ടച്ചിമോനെ കൂത്തിച്ചി ഊമ്പ് ഊമ്പട
  புண்ட புண்டை புண்டா கூதி சுன்னி தேவிடியா தேவடியா ஓத்தா ஒத்தா ஊம்பு ஊம்புடா
`.trim().split(/\s+/).map((w) => squeeze(base(w))));

// Distinctive enough to match with any ending, or anywhere once spaces are removed.
const STEMS = ["bhosd", "bhosad", "bosdik", "bhosri", "madarch", "maderch", "madarj", "chutiy", "thevidiy", "thayoli", "pundach", "kandaroli", "मादरच", "भोसड", "തായോള", "പുണ്ടച്ച", "കുണ്ണ", "தேவிடிய"].map((w) => squeeze(base(w)));
const ENDINGS = ["chod", "chodh", "choot"];
const GLUED = ["motherfuck", "fuckyou", "madarchod", "maderchod", "behenchod", "bhenchod", "bahenchod", "benchod", "banchod", "bhosdike", "bhosadike", "nigger", "faggot"].map(squeeze);
const SPLIT = new Set(["fuck", "fucker", "fucking", "fucked", "shit", "bitch", "cunt", "whore", "slut", "chutiya", "gandu", "asshole"].map(squeeze));
const MASKED = /(?<![\p{L}\p{N}])(?:f[*#_.\-%&x]{1,3}(?:c?k|ck\w*|king|ker)|f\*+|fu[*#_%&]+k?\w*|sh[*#_%&]+t\w*|s[*#%&]{2}t|b[*#_%&]+t?ch\w*|b[*#%&]{3}h|c[*#%&]+nt|c[*#%&]{2}t|d[*#%&]+ck|n[*#%&]+gg?(?:er|a)|a[*#%&]{2}(?:hole)?|ch[*#%&]+t\w*|m[*#%&]+d[*#%&]*rch[*#%&]*d)(?![\p{L}\p{N}])/iu;
const THREATS = /\b(?:kys|kill (?:yourself|urself|ur self|your self)|(?:go|just) (?:and )?(?:die|hang yourself)|(?:i will|i'?ll|im gonna|i'm gonna|gonna) (?:kill|rape|stab|shoot|beat) (?:you|u|your)|hope you die|you should die)\b/i;

export function isProfane(input) {
  // Join letters spaced or dotted apart: "f u c k", "f.u.c.k".
  const text = base(input).replace(
    /(?<![\p{L}\p{M}\p{N}])(?:[\p{L}\p{N}@$!][^\p{L}\p{M}\p{N}@$!]+){2,}[\p{L}\p{N}@$!](?![\p{L}\p{M}\p{N}])/gu,
    (run) => run.replace(/[^\p{L}\p{N}@$!]+/gu, "")
  ).replace(ALLOWED, " ");
  if (MASKED.test(text) || THREATS.test(text.replace(/[’‘]/g, "'"))) return true;
  if (english.hasMatch(text)) return true;
  // Trailing "!" is punctuation, not a letter.
  const plain = unleet(text.replace(/[!]+(?=\s|$)/g, " "));
  const words = plain.split(/[^\p{L}\p{M}\p{N}]+/u).filter(Boolean).map(squeeze);
  for (let i = 0; i < words.length; i++) {
    const w = words[i];
    if (WORDS.has(w) || STEMS.some((s) => w.startsWith(s)) || ENDINGS.some((s) => w.endsWith(squeeze(s)))) return true;
    if (i && SPLIT.has(squeeze(words[i - 1] + w))) return true;
  }
  const joined = squeeze(words.join(""));
  return GLUED.some((g) => joined.includes(g));
}

const LINK = /https?:|www\.|\b[a-z0-9-]+\s?(?:\.|\(dot\)|\[dot\])\s?(?:com|in|net|org|io|co|me|xyz|top|ru|info|biz|app|dev|shop|site|online|club|link|ly|gg|tk)\b/i;
export const hasLink = (s) => LINK.test(s.normalize("NFKC").replace(/\p{Cf}/gu, ""));

export const isReservedName = (s) => /anilun+i|^anil$|admin|moderator|official/.test(unleet(base(s)).replace(/[^a-z]/g, ""));

export const clean = (s, multiline = false) => {
  let t = String(s ?? "").normalize("NFC")
    .replace(/[\u202a-\u202e\u2066-\u2069\u200b\u2060\ufeff]/g, "")
    .replace(/([\u0300-\u036f]{2})[\u0300-\u036f]+/g, "$1")
    .replace(/\r\n?/g, "\n").replace(/[\u0000-\u0009\u000b-\u001f\u007f]/g, " ");
  t = multiline ? t.replace(/[ ]{3,}/g, "  ").replace(/\n{3,}/g, "\n\n") : t.replace(/\s+/g, " ");
  return t.trim();
};
