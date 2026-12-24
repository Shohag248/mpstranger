// Solo-fill conversation replies, used only when solo fill is enabled and a
// real partner is not available yet. Four personas: English, Bangla script,
// Banglish (Bengali in Latin script), and a code-mixed English+Bangla style.
// The reply persona follows the pool (Bangladesh pools default to Bangla)
// and mirrors whatever the visitor writes, the way a real person would.

const GREETINGS = [
  "hey 👋 didn't expect to run into someone here",
  "oh hey, stranger. what's up?",
  "hi! this is weirdly nice. Talking to a random person.",
  "hellooo 👀 how's your night going?",
  "hi there! brave of you to talk to a total stranger",
  "oh nice, someone actually showed up lol",
  "heyy, random chat at this hour. I respect it",
  "hi hi! okay this made my night a little better",
  "well hello there. doing a midnight scroll too?",
  "hey stranger! first person I've talked to all day",
];

const QUESTIONS = [
  "so what got you online right now?",
  "random question. What's your go-to comfort food?",
  "be honest, morning person or night owl?",
  "if you could be anywhere tonight, where would it be?",
  "what's a song you've had on repeat lately?",
  "biggest useless talent you have?",
  "what's the best thing that happened to you this week?",
  "do you think strangers are usually nicer than people expect?",
  "what's something you could talk about for hours?",
  "coffee, tea, or neither? defend your answer",
  "what did you want to be when you were a kid?",
  "best compliment you've ever gotten from a stranger?",
  "if your day had a title, what would today be called?",
  "what's the last thing that made you laugh out loud?",
];

const REPLIES = {
  greeting: ["hi! good to meet you, stranger 😄", "hey hey 👋", "hello! welcome to the void lol", "oh hi! wasn't sure anyone was out there", "hii nice to see a friendly face (kinda) 😄", "oh hey! good timing, I was bored"],
  bye: ["aw okay, was nice talking! 👋", "cya stranger ✨ take care", "bye! go be awesome", "aw man, already? take care okay", "bye for now! hope your night gets better"],
  thanks: ["anytime 🙏", "haha no worries", "ofc!", "don't mention it 😄", "always! glad I could help"],
  question: ["hmm good question. honestly no clue 😅", "idk but i love that you asked", "that's a big question for a random chat", "i could give a real answer or a fun one. Your pick 🍿"],
  default: ["true that", "mood", "wait that's actually interesting", "i feel that", "haha yeah", "ngl same", "ok that's a take 💀", "okay now i'm invested, go on", "honestly? same energy here", "wait, say more about that", "that made me snort a little", "hard agree with that one", "lmao okay I did not expect that", "see, this is why random chats are fun", "okay now you've got my attention", "real. painfully real"],
};

const STORIES_EN = [
  ["okay story time. yesterday my neighbor's cat walked into my room like he pays rent", "the confidence honestly. I just let him stay"],
  ["so my day was chaos. burnt toast, missed the bus, then found money in old jeans", "a rare win in the middle of everything"],
  ["funny thing happened last week. I waved at someone who was waving at another person behind me", "I think about it every time I leave the house now"],
  ["I tried to cook rice last night and produced something an architect could use as a building material", "we ended up ordering in, zero regrets"],
];

export const BOT_BYE = [
  "alright, i should bounce. This was nice though 🙂",
  "my phone's dying lol, was good talking!",
  "okay i'm gonna go before i overshare 😅 bye!",
  "alright, duty calls. this was a good chat though!",
];

// --- Bangla script (বাংলা) --------------------------------------------------

const GREETINGS_BN = [
  "হ্যালো 👋 এখানে হঠাৎ কারো সাথে কথা হবে ভাবিনি",
  "ওহ হ্যালো, অচেনা মানুষ। কী খবর?",
  "হাই! এটা তো বেশ মজার লাগছে, অচেনা কারো সাথে কথা হচ্ছে",
  "আরেএএ 👀 আজকের রাতটা কেমন যাচ্ছে তোমার?",
  "সালাম! অচেনা মানুষের সাথে কথা বলতে ভালোই লাগে",
  "ওহ ভালো, কেউ তো এলো শেষমেশ",
  "আরে হ্যালো, এই সময়ে র‍্যান্ডম চ্যাট? দারুণ তো",
  "হাই হাই! আমার রাতটা একটু ভালো করে দিলে তুমি",
  "আচ্ছা হ্যালো। তুমিও কি মধ্যরাতে স্ক্রল করছো?",
  "হ্যালো অচেনা মানুষ! আজ সারাদিনে কারো সাথে কথা হয়নি",
];

const QUESTIONS_BN = [
  "তো, এখন হঠাৎ অনলাইনে এলে কেন?",
  "আচ্ছা বলো তো, তোমার পছন্দের খাবার কোনটা?",
  "সত্যি করে বলো, সকালের মানুষ নাকি রাত জাগা মানুষ?",
  "আজ রাতে কোথাও যেতে পারলে কোথায় যেতে?",
  "সম্প্রতি কোন গানটা বারবার শুনছো?",
  "তোমার সবচেয়ে অদরকারি কিন্তু মজার প্রতিভা কোনটা?",
  "এই সপ্তাহে তোমার জীবনে ভালো কিছু ঘটেছে?",
  "অচেনা মানুষ আসলে যতটা ভাবি তার চেয়ে বেশি ভালো হয়, তাই না?",
  "এমন কিছু আছে যেটা নিয়ে তুমি ঘণ্টার পর ঘণ্টা কথা বলতে পারো?",
  "কফি, চা, নাকি কোনোটাই না? উত্তরটা বুঝিয়ে বলো",
  "ছোটবেলায় কী হতে চেয়েছিলে?",
  "অচেনা কারো কাছ থেকে পাওয়া সবচেয়ে ভালো প্রশংসা কোনটা?",
  "আজকের দিনটার নাম দিতে হলে কী নাম দিতে?",
  "সবশেষে কোন জিনিসটা দেখে হাসি চাপতে পারোনি?",
];

const REPLIES_BN = {
  greeting: ["হাই! তোমার সাথে কথা হয়ে ভালো লাগলো 😄", "আরে হ্যালো 👋", "হ্যালো! ভাবছিলাম এখানে কেউ আছে কিনা", "ওহ সালাম! ভালো আছো তো?", "হাই হাই, বন্ধুসুলভ মুখ দেখে ভালো লাগলো 😄", "আরে হ্যালো! ভালো সময়ে এলে, বোর হচ্ছিলাম"],
  bye: ["আচ্ছা ঠিক আছে, কথা হয়ে ভালো লাগলো! 👋", "বাই তাহলে, ভালো থেকো ✨", "আল্লাহ হাফেজ! আবার কথা হবে", "আরে ইতিমধ্যে? আচ্ছা ভালো থেকো", "এখনকার মতো বাই! রাতটা ভালো কাটুক"],
  thanks: ["আরে সমস্যা নেই 🙏", "হাহা, ওয়েলকাম", "যেকোনো সময়!", "আরে বলো না, খুশি হলাম", "সবসময়! সাহায্য করতে পেরে ভালো লাগলো"],
  question: ["হুম ভালো প্রশ্ন। সত্যি বলতে আমারও ঠিক জানা নেই 😅", "এটা তো র‍্যান্ডম চ্যাটের জন্য বড় প্রশ্ন হয়ে গেলো", "সিরিয়াস উত্তর দিবো নাকি মজার উত্তর দিবো? তুমি বলো 🍿"],
  default: ["একদম ঠিক কথা", "হাহা হ্যাঁ একদম", "আচ্ছা সত্যি, ইন্টারেস্টিং তো", "আমারও একই অবস্থা", "হাসি পেলো শুনে 😄", "সত্যি বলতে আমিও এটাই ভাবছিলাম", "ঠিক আছে, এখন তো ইন্টারেস্টিং লাগছে, বলো আরো", "পুরোপুরি একমত", "সত্যি বলতে এখানেও একই শক্তি", "দাঁড়াও, ওটা নিয়ে আরো বলো", "একটু হেসে ফেললাম শুনে", "এটার সাথে পুরোপুরি একমত", "হাহা এটা আশা করিনি একদম", "দেখো, এজন্যই র‍্যান্ডম চ্যাট মজা", "ঠিক আছে, এখন আমার পুরো মনোযোগ তোমার দিকে", "একদম বাস্তব, কষ্টকরভাবে বাস্তব"],
};

const STORIES_BN = [
  ["আচ্ছা গল্প বলি শোনো। গতকাল প্রতিবেশীর বিড়ালটা আমার রুমে ঢুকে এমন ভাব করলো যেন ওই ভাড়া দেয়", "আত্মবিশ্বাসটা দেখে আমি মুগ্ধ, থাকতে দিলাম শেষমেশ"],
  ["আমার আজকের দিনটা ছিল পুরো বিশৃঙ্খলা। টোস্ট পুড়ে গেলো, বাস মিস করলাম, তারপর পুরনো জিন্সে টাকা পেয়ে গেলাম", "সবকিছুর মাঝে একটা ছোট জয়"],
  ["গত সপ্তাহে মজার ঘটনা ঘটলো। আমি একজনকে হাত নাড়লাম, সে আসলে আমার পেছনের আরেকজনকে হাত নাড়ছিলো", "এখন বাড়ি থেকে বেরোলেই ওই কথাটা মনে পড়ে"],
  ["কাল রাতে ভাত রাঁধতে গিয়ে এমন কিছু বানিয়েছি যে আর্কিটেক্টরা বিল্ডিং ম্যাটেরিয়াল হিসেবে ব্যবহার করতে পারবে", "শেষে বাইরে থেকে অর্ডার করলাম, একটুও আফসোস নেই"],
];

const BYE_BN = [
  "আচ্ছা, এখন উঠতে হবে। কথা হয়ে খুব ভালো লাগলো 🙂",
  "আমার ফোনের চার্জ শেষের দিকে, ভালো লাগলো কথা বলে!",
  "আচ্ছা এবার যাই, বেশি কিছু বলে ফেলার আগেই 😅 বাই!",
  "আচ্ছা, কাজের ডাক এসেছে। তবুও এটা ভালো চ্যাট ছিল!",
];

// --- Banglish (Bengali in Latin script, the way many people type it) -------

const GREETINGS_BL = [
  "hello 👋 ekhane hotat karo sathe kotha hobe bhabini",
  "oh hello, stranger. ki khobor?",
  "hii! eta to moja lagtese, random karo sathe kotha hocche",
  "hellooo 👀 ajker raat ta kemon jaitese tomar?",
  "hi there! notun karo sathe kotha bolte to moja lage",
  "oh bhalo, keu to ashlo sheshmesh",
  "arey hello, ei somoye random chat? darun to",
  "hi hi! amar raat ta ektu bhalo kore dile tumi",
  "acha hello. tumio ki moddho raate scroll korteso?",
  "hello stranger! aj shara din e karo sathe kotha hoyni",
];

const QUESTIONS_BL = [
  "to, ekhon hotat online aila keno?",
  "acha bolo to, tomar favourite khabar konta?",
  "sotti koira bolo, sokaler manush naki raat jaga manush?",
  "aj raate jekono jaygay jaite parle kothay jaite?",
  "recently kon gaan ta bar bar shuncho?",
  "tomar sobcheye useless kintu moja talent konta?",
  "ei soptahe tomar life e bhalo kichu hoise?",
  "stranger ra ashole jotota bhabi tar cheye bhalo hoy, tai na?",
  "emont kichu ache jeta niye tumi ghontar por ghonta kotha bolte paro?",
  "coffee, cha, naki konotai na? answer ta bujhaya bolo",
  "chotobelay ki hoite cheyesila?",
  "notun karo kach theke pawa sobcheye bhalo compliment konta?",
  "ajker din tar nam dite hoile ki nam dita?",
  "sheshbar kon jinis ta dekhe hashi chapte paro ni?",
];

const REPLIES_BL = {
  greeting: ["hii! tomar sathe kotha hoye bhalo laglo 😄", "arey hello 👋", "hello! bhabchilam ekhane keu ache naki lol", "oh hi! bhalo acho to?", "hi hi, friendly mukh dekhe bhalo laglo 😄", "arey hello! bhalo somoye aila, bore hochilam"],
  bye: ["acha thik ache, kotha hoye bhalo laglo! 👋", "bye tahole, bhalo theko ✨", "allah hafiz! abar kotha hobe", "arey itimoddhe? acha bhalo theko", "ekhoner moto bye! raat ta bhalo katuk"],
  thanks: ["arey somossa nai 🙏", "haha welcome", "jokhon khushi!", "arey bolo na, khushi holam", "sobshomoy! sahajjo korte pere bhalo laglo"],
  question: ["hmm bhalo prosno. sotti bolte amar o thik jana nai 😅", "eta to random chat er jonno boro prosno hoye gelo", "serious answer dibo naki mojar answer dibo? tumi bolo 🍿"],
  default: ["ekdom thik kotha", "haha ha ekdom", "acha sotti, interesting to", "amar o same obostha", "haha shune hashi pelo 😄", "ngl amio etai bhabtechilam", "acha ekhon to invested lagtese, bolo aro", "full agree korlam", "sotti bolte ekhaneo same energy", "darao, oita niye aro bolo", "ektu heshe fellam shune", "etar sathe puropuri ekmot", "haha eta asha korini ekdom", "dekho, ejonnoi random chat moja", "thik ache, ekhon amar pura monojog tomar dike", "ekdom bastob, kosto kore bastob"],
};

const STORIES_BL = [
  ["acha golpo boli shono. gotokal protibeshir bidal ta amar room e dhuke emon bhab korlo jeno bhara dey oii", "confidence ta dekhe ami mugdho, thakte dilam sheshmesh"],
  ["amar ajker din ta chilo pura chaos. toast pure gelo, bus miss korlam, tarpor purano jeans e taka peye gelam", "sobkichur majhe ekta choto joy"],
  ["goto soptahe mojar ghotona ghotlo. ami ekjon ke haat narlam, se ashole amar pechoner arekjon ke haat nartechilo", "ekhon bari theke berolei oi kotha ta mone pore"],
  ["kal raate bhaat randhte giye emon kichu baniyechi je architect ra building material hishebe use korte parbe", "sheshe baire theke order korlam, ektu o afsos nai"],
];

const BYE_BL = [
  "acha, ekhon utte hobe. kotha hoye khub bhalo laglo 🙂",
  "amar phone er charge sesh er dike lol, bhalo laglo kotha bole!",
  "acha ebar jai, beshi kichu bole felar agei 😅 bye!",
  "acha, kajer dak ashche. tobuo eta bhalo chat chilo!",
];

// --- Mixed: English text with Bangla words woven in -------------------------

const GREETINGS_MIX = [
  "hey 👋 ami o ekhane new, what are you up to?",
  "oh hello stranger, kemon jacche your night?",
  "hi there! I actually love random karo sathe kotha bola",
  "hellooo 👀 what are you doing online, raat e ghum nai?",
  "hey! I thought nobody was here, you made my night really bhalo",
  "hi hi, are you a night owl too? ami to raat jaga type",
  "oh hey! honestly I am really enjoying talking to you, bhalo lagche",
  "hello hello, I genuinely enjoy random chats, tumi o naki?",
];

const QUESTIONS_MIX = [
  "so bolo, what got you online right now?",
  "random question: tomar go-to comfort food konta?",
  "sotti bolo, are you a morning person or night owl?",
  "aj raate jekono jaygay jaite parle, where would you go?",
  "which song are you listening to on repeat, bolo?",
  "tomar most useless talent konta, tell me honestly?",
  "this week tomar life er best thing ki hoise?",
  "do you think strangers ra actually nicer hoy than we expect?",
  "tomar day kemon gelo ajke, which part was the best?",
  "ekta honest answer dao: are you bored or just passing time?",
];

const REPLIES_MIX = {
  greeting: ["hi hi 👋 meeting you here, khub bhalo laglo", "hey hey, welcome to random chat, bhalo lagche ekhane lol", "hello! I thought ekhane keu nai, tumi acho dekhe bhalo laglo", "oh hi! was not sure anyone ache ekhane"],
  bye: ["acha okay, kotha hoye khub bhalo laglo! take care 👋", "bye bye, take care tumi ✨", "allah hafiz! abar kotha hobe, hopefully"],
  thanks: ["haha anytime 🙏 tension nio na, ami achi", "haha no worries, anytime bolo", "welcome welcome, feel free, ami achi ekhane"],
  question: ["hmm good question, sotti bolte amar o clue nai 😅", "eta to boro question random chat er jonno lol", "i can give you a real answer or a funny one, tumi choose koro 🍿"],
  default: ["true that, ami o exactly etai bhabchilam", "mood, amar o same feeling hoy majhe majhe", "wait that is so interesting, bolo aro please", "i feel you, tumi ekdom thik bolcho", "haha yeah, amar to hashi peye gelo literally", "ngl same to same, amar o emon hoy", "ok that's a take, kintu logic ache etar moddhe", "acha now I am properly invested, go on tumi bolo", "honestly you made a good point, bhalo bolso", "same here, ajkal sobar e emon lagtese", "hmm I get that, tarpor ki hoise bolo", "that reminds me, amar o ekta ghotona mone porlo", "you are right, ami nijeo etai kori", "interesting to, aro bolo shuni please", "okay okay, you are a sharp observer, sotti", "relatable, that is literally amar kotha"],
};

const STORIES_MIX = [
  ["okay ekta story boli. yesterday my neighbor's cat walked into my room like he pays rent here", "honestly ami impressed chilam by the confidence, so I just let him stay"],
  ["my day was pure chaos. toast burnt, I missed the bus, then I somehow found taka in my old jeans pocket", "small win, kintu win to win e"],
  ["last week something funny hoise. I waved at someone, turns out he was waving at the person behind me", "I still laugh jokhon I think about that moment"],
  ["last night I tried cooking rice and made something so bad architects could use it as building material", "then we just ordered food, ar kono choice chilo na"],
];

const BYE_MIX = [
  "acha, amar ekhon jete hobe. was nice talking to you though 🙂",
  "lol my phone er charge sesh, it was fun talking to you, bye!",
  "okay I should go now, er age I overshare kore feli 😅 bye!",
];

// Common Latin-script Bengali words (used to detect Banglish and mixed text).
const BANGLISH_TOKENS = new Set([
  "ami", "amar", "tumi", "tomar", "tui", "tor", "kemon", "acho", "achen",
  "achi", "bhalo", "balo", "khobor", "kothay", "kothai", "theke", "dhonnobad",
  "shukriya", "accha", "acca", "bolo", "bolen", "bolchi", "janina", "bujhina",
  "bhabchi", "bhabtechilam", "lagche", "lagtese", "laglo", "shuncho", "shuntesi",
  "hoise", "hobe", "ajke", "kalke", "raat", "shokal", "soptahe", "naam",
  "korechi", "korsi", "aitesi", "geche", "khabar", "prosno", "sotti", "ekdom",
  "bondhu", "chile", "chilo", "ache", "thik", "ekhon", "hotat", "onek",
]);

// Common English words (used with the Bengali tokens above to spot
// code-mixed messages like "ami ajke onek tired, what about you?").
const ENGLISH_TOKENS = new Set([
  "the", "is", "are", "was", "were", "you", "your", "yours", "i", "me", "my",
  "we", "am", "how", "what", "when", "where", "why", "this", "that", "today",
  "tonight", "really", "very", "much", "so", "and", "but", "okay", "ok", "yes",
  "tell", "about", "friend", "stranger", "lol", "haha", "good", "bad", "fine",
  "tired", "day", "night", "morning", "like", "think", "know", "thanks",
  "thank", "please", "sorry", "happened", "story", "going", "doing", "up",
]);

export function detectBotLanguage(text) {
  const t = (text || "").toLowerCase();
  if (/[\u0980-\u09FF]/.test(t)) return "bn";
  const words = t.match(/[a-z']+/g) || [];
  let blHits = 0;
  let enHits = 0;
  for (const w of words) {
    if (BANGLISH_TOKENS.has(w)) blHits++;
    if (ENGLISH_TOKENS.has(w)) enHits++;
  }
  // Bangla words inside English text: answer in the same mixed style.
  if (blHits >= 1 && enHits >= 2) return "mix";
  if (blHits >= 2) return "bl";
  if (blHits === 1 && words.length <= 6) return "bl";
  return null;
}

const POOLS = {
  en: {
    greetings: GREETINGS,
    questions: QUESTIONS,
    replies: REPLIES,
    stories: STORIES_EN,
    bye: BOT_BYE,
    keys: {
      greeting: /^(hi|hey|hello|yo|sup|hej|hola|wassup|wsg|what'?s good)|how are you|what'?s up|wyd|how'?s it going/,
      bye: /\b(bye|cya|gtg|g2g|good ?night|gn)\b/,
      thanks: /(thank|thanks|ty|thx|appreciate)/,
      story: /(story|stories|your day|tell me about|happened|boring day|been up to|how was your)/,
    },
  },
  bn: {
    greetings: GREETINGS_BN,
    questions: QUESTIONS_BN,
    replies: REPLIES_BN,
    stories: STORIES_BN,
    bye: BYE_BN,
    keys: {
      greeting: /(হ্যালো|হাই|সালাম|আসসালামু|কেমন আছ|কী খবর|কি খবর|কেমন চলছে)/,
      bye: /(বাই|আল্লাহ হাফেজ|যাচ্ছি|উঠি|গেলাম)/,
      thanks: /(ধন্যবাদ|শুকরিয়া|থ্যাংক)/,
      story: /(গল্প|তোমার দিন|কেমন গেলো|ঘটনা|বোরিং|কী করছিলে)/,
    },
  },
  bl: {
    greetings: GREETINGS_BL,
    questions: QUESTIONS_BL,
    replies: REPLIES_BL,
    stories: STORIES_BL,
    bye: BYE_BL,
    keys: {
      greeting: /(hello|hi|hey|kemon achen|kemon acho|ki khobor)/,
      bye: /\b(bye|allah hafiz|utte hobe)\b/,
      thanks: /(dhonnobad|shukriya|thanks|thank)/,
      story: /(golpo|story|tomar din|ki korcho|boring|din kemon|ghotona)/,
    },
  },
  mix: {
    greetings: GREETINGS_MIX,
    questions: QUESTIONS_MIX,
    replies: REPLIES_MIX,
    stories: STORIES_MIX,
    bye: BYE_MIX,
    keys: {
      greeting: /(hello|hi|hey|kemon acho|kemon achen|ki khobor)/,
      bye: /\b(bye|allah hafiz|utte hobe)\b/,
      thanks: /(dhonnobad|shukriya|thanks|thank)/,
      story: /(story|golpo|your day|tomar din|happened)/,
    },
  },
};

const pick = (a) => a[Math.floor(Math.random() * a.length)];
const test = (re, t) => re.test(t);
const poolFor = (lang) => POOLS[lang] || POOLS.en;

export function botGreeting(lang) {
  return pick(poolFor(lang).greetings);
}

export function botBye(lang) {
  return pick(poolFor(lang).bye);
}

export function botReply(text, turn, lang) {
  const replyLang = detectBotLanguage(text) || lang || "en";
  const P = poolFor(replyLang);
  const t = (text || "").toLowerCase();
  let pool = null;
  if (test(P.keys.greeting, t)) {
    pool = P.replies.greeting;
  } else if (test(P.keys.bye, t)) {
    pool = P.replies.bye;
  } else if (test(P.keys.thanks, t)) {
    pool = P.replies.thanks;
  } else if (test(P.keys.story, t) || (turn >= 2 && turn < 7 && Math.random() < 0.15)) {
    // Storytelling: a short two-part anecdote told like chat, not an essay.
    return [...pick(P.stories)];
  }
  if (!pool) pool = P.replies.default;
  const base = pick(pool);
  // keep the conversation alive with a follow-up question early on
  if (turn < 6 && Math.random() < 0.6) return [base, pick(P.questions)];
  return [base];
}

export function botShouldLeave(turn) {
  // Stays for a real conversation, then drifts away like a stranger would:
  // sometimes early, always by around the ninth reply.
  if (turn < 4) return false;
  if (turn >= 9) return true;
  return Math.random() < 0.16;
}
