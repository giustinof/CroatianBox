// Rich Duolingo-Style Passive-Aggressive, Guilt-Trip, Slang, Streak-Danger & Balkan Drama Notifications
// Featuring "Dubro" the Adriatic Seagull in different moods!

export const DUBRO_MOOD_ICONS = {
  happy: '/dubro-happy.svg',
  excited: '/dubro-excited.svg',
  thinking: '/dubro-thinking.svg',
  shocked: '/dubro-shocked.svg',
  sunglasses: '/dubro-sunglasses.svg',
  angry: '/dubro-angry.svg',
};

export const NOTIFICATION_CATEGORIES = [
  {
    id: 'passive_aggressive',
    label: '😒 Passivo-Aggressivo (Stile Duo)',
    mood: 'angry',
    badgeColor: '#FF5A36',
  },
  {
    id: 'streak_danger',
    label: '🔥 Allarme Fiamma in Pericolo',
    mood: 'shocked',
    badgeColor: '#FF4B4B',
  },
  {
    id: 'balkan_guilt',
    label: '🦅 Senso di Colpa Adriatico',
    mood: 'thinking',
    badgeColor: '#FFC800',
  },
  {
    id: 'spicy_slang',
    label: '🌶️ Provocazione Slang / Bar',
    mood: 'sunglasses',
    badgeColor: '#CE82FF',
  },
  {
    id: 'micro_win',
    label: '⚡ Micro-Sfida 2 Minuti',
    mood: 'excited',
    badgeColor: '#58CC02',
  },
];

export const DUBRO_NOTIFICATIONS_POOL = [
  // ================= 1. PASSIVE-AGGRESSIVE (CLASSIC DUOLINGO VIBES) =================
  {
    id: 'pa-1',
    category: 'passive_aggressive',
    mood: 'angry',
    title: '🦅 Dubro ti sta fissando dalla finestra.',
    body: 'Avevi tempo per scrollare il telefono, ma non 3 minuti per imparare la differenza tra Č e Ć? Interessante. Molto interessante.',
    url: '/alphabet',
    cta: 'Chiedo scusa a Dubro',
  },
  {
    id: 'pa-2',
    category: 'passive_aggressive',
    mood: 'angry',
    title: '😒 "Imparerò il croato quest’anno", dicevi...',
    body: 'E invece eccoci qui. Il tuo croato non migliorerà per osmosi guardando foto di Dubrovnik. Apri CroatianBox. Adesso.',
    url: '/',
    cta: 'Faccio subito una lezione',
  },
  {
    id: 'pa-3',
    category: 'passive_aggressive',
    mood: 'thinking',
    title: '🦅 Queste notifiche sembrano non funzionare...',
    body: 'Smetterò di scriverti per oggi. Tanto a chi serve saper ordinare in croato senza farsi spennare come un turista? Ah già: a te.',
    url: '/survival',
    cta: 'No Dubro, eccomi!',
  },
  {
    id: 'pa-4',
    category: 'passive_aggressive',
    mood: 'angry',
    title: '👀 Sai dove abiti? Io sì. E so che non hai studiato.',
    body: 'Bastano letteralmente 120 secondi per ripassare 5 parole. Non costringere un gabbiano adriatico a volare fino a casa tua.',
    url: '/vault',
    cta: 'Ripasso subito!',
  },
  {
    id: 'pa-5',
    category: 'passive_aggressive',
    mood: 'angry',
    title: '🫠 Bello ignorarmi tutto il giorno, eh?',
    body: 'Tranquillo, fai pure con comodo. Quando al bar a Spalato ordinerai "cena" invece di "cijena" (prezzo), io riderò dal molo.',
    url: '/alphabet',
    cta: 'Evita la figuraccia',
  },
  {
    id: 'pa-6',
    category: 'passive_aggressive',
    mood: 'thinking',
    title: '📉 Il Genitivo piange. Ed è colpa tua.',
    body: '"Nema problema", dici sempre. Invece il problema c’è eccome: oggi hai fatto ZERO XP. Rimediamo?',
    url: '/grammar',
    cta: 'Fai +45 XP ora',
  },

  // ================= 2. STREAK DANGER & FOMO =================
  {
    id: 'sd-1',
    category: 'streak_danger',
    mood: 'shocked',
    title: '🔥 ALLARME ROSSO: La tua serie di {streak} giorni sta morendo!',
    body: 'Stai davvero per buttare nel cestino {streak} giorni di fatica per pigrizia?! Apri l’app e salva la fiamma in 90 secondi!',
    url: '/',
    cta: 'SALVA LA SERIE ORA',
  },
  {
    id: 'sd-2',
    category: 'streak_danger',
    mood: 'shocked',
    title: '😱 Tic-tac, majstore! La fiamma tremola...',
    body: 'La tua streak di {streak} giorni è appesa a un filo. Fai almeno un esercizio facile prima che Dubro perda la pazienza!',
    url: '/grammar',
    cta: 'Proteggi {streak} giorni',
  },
  {
    id: 'sd-3',
    category: 'streak_danger',
    mood: 'angry',
    title: '🧯 Vedo del fumo... è la tua streak di {streak} giorni che si spegne.',
    body: 'Ci vuole un mese per costruire un’abitudine e una serata sul divano per azzerarla. Un tap e sei salvo!',
    url: '/',
    cta: 'Tieni viva la fiamma',
  },
  {
    id: 'sd-4',
    category: 'streak_danger',
    mood: 'shocked',
    title: '⚠️ Ultima chiamata per i tuoi {streak} giorni consecutivi!',
    body: 'Anche se sei stanchissimo: apri la Modalità Facile, fai 1 dialogo da 60 secondi e vai a dormire da vincitore.',
    url: '/survival',
    cta: 'Salvataggio lampo 60s',
  },

  // ================= 3. BALKAN GUILT TRIP & DRAMA =================
  {
    id: 'bg-1',
    category: 'balkan_guilt',
    mood: 'thinking',
    title: '☕ Una nonna dalmata è molto delusa da te.',
    body: 'Ti aveva preparato il burek caldo e la kava, ma tu non hai nemmeno aperto la lezione di oggi. Non spezzarle il cuore.',
    url: '/survival',
    cta: 'Ordina il burek in croato',
  },
  {
    id: 'bg-2',
    category: 'balkan_guilt',
    mood: 'thinking',
    title: '🌊 Ho detto "Samo polako", non "Fermati per tre mesi"!',
    body: 'La fjaka dalmata va guadagnata! Fai prima 5 minuti di croato, poi puoi rilassarti quanto vuoi.',
    url: '/',
    cta: 'Fai 5 minuti veloci',
  },
  {
    id: 'bg-3',
    category: 'balkan_guilt',
    mood: 'shocked',
    title: '🚌 Il controllore di Zagabria ti sta già aspettando...',
    body: 'Se ti becca oggi sul tram, sai spiegargli in croato che la macchinetta era rotta o paghi 50€ muto? Allenati 2 minuti!',
    url: '/survival',
    cta: 'Allenati col controllore',
  },
  {
    id: 'bg-4',
    category: 'balkan_guilt',
    mood: 'thinking',
    title: '🥺 Luka ti sta aspettando al bar sulla Riva da stamattina.',
    body: 'Il suo caffè si è freddato. Entra nel Roleplay Facile e rispondigli almeno con un "Bok Luka, kako si?"!',
    url: '/roleplay',
    cta: 'Rispondi a Luka',
  },

  // ================= 4. SPICY SLANG & STREET CURIOSITY =================
  {
    id: 'sp-1',
    category: 'spicy_slang',
    mood: 'sunglasses',
    title: '🌶️ Se un croato ti dice "Ovo je jebeno!", ti offendi o ringrazi?',
    body: 'Spoiler: ti sta facendo un complimento enorme! Scopri lo slang vero di Zagabria e Spalato in 60 secondi.',
    url: '/slang',
    cta: 'Scopri lo Slang',
  },
  {
    id: 'sp-2',
    category: 'spicy_slang',
    mood: 'sunglasses',
    title: '😎 "Kužiš?" vs "Kontaš?" — Sai la differenza, brate?',
    body: 'Una sola parola e capiscono subito se hai imparato sui libri polverosi o dalla strada vera. Vieni a sentirla!',
    url: '/slang',
    cta: 'Ascolta la pronuncia',
  },
  {
    id: 'sp-3',
    category: 'spicy_slang',
    mood: 'shocked',
    title: '🚗 Clacson nel traffico a Fiume: cosa ti hanno appena urlato?!',
    body: 'Perché gli insulti al volante finiscono tutti in -E o -O? È il Vocativo! Imparalo ridendo in 2 minuti.',
    url: '/slang',
    cta: 'Decodifica il Local',
  },
  {
    id: 'sp-4',
    category: 'spicy_slang',
    mood: 'sunglasses',
    title: '🍻 "Ajmo na cugu!" — Accetti l’invito?',
    body: 'Due minuti di croato da bar adesso equivalgono a dieci brindisi ("Živjeli!") offerti quest’estate sull’Adriatico.',
    url: '/slang',
    cta: 'Brinda con Dubro',
  },

  // ================= 5. MICRO-WINS & ZERO-EFFORT TRIGGERS =================
  {
    id: 'mw-1',
    category: 'micro_win',
    mood: 'excited',
    title: '🎧 Mani occupate? Metti le cuffie e cammina!',
    body: 'Zero schermo: avvia la Modalità Passeggiata, Dubro ti dice la parola in italiano e tu rispondi a voce in croato!',
    url: '/audio-walk',
    cta: 'Avvia Audio Hands-Free',
  },
  {
    id: 'mw-2',
    category: 'micro_win',
    mood: 'excited',
    title: '⚡ Sfida Lampo 45 Secondi: sai scrivere "Buongiorno"?',
    body: 'Entra nella Palestra Scrittura, batti 2 frasi facili, incassa +45 XP e tieni accesa la tua streak!',
    url: '/grammar',
    cta: 'Prendi +45 XP rapidi',
  },
  {
    id: 'mw-3',
    category: 'micro_win',
    mood: 'happy',
    title: '🌟 Hai 5 flashcard pronte che richiedono 60 secondi!',
    body: 'Swipe destra se la sai, sinistra se la ripassi: consolida le prime 150 parole croate senza fatica.',
    url: '/vault',
    cta: 'Fai 5 Flashcard',
  },
  {
    id: 'mw-4',
    category: 'micro_win',
    mood: 'excited',
    title: '🍨 Ti va un gelato a Spalato (senza alzarti dal divano)?',
    body: 'Prova lo scenario Survival Facile in gelateria: 3 battute semplici, zero timer, soddisfazione immediata!',
    url: '/survival',
    cta: 'Ordina il gelato',
  },
];

export function pickDubroNotification({ category = null, streak = 1 } = {}) {
  const pool = category
    ? DUBRO_NOTIFICATIONS_POOL.filter((n) => n.category === category)
    : DUBRO_NOTIFICATIONS_POOL;
  const chosen = pool[Math.floor(Math.random() * pool.length)] || DUBRO_NOTIFICATIONS_POOL[0];
  return {
    ...chosen,
    title: chosen.title.replace(/\{streak\}/g, String(streak)),
    body: chosen.body.replace(/\{streak\}/g, String(streak)),
    icon: DUBRO_MOOD_ICONS[chosen.mood] || '/icon.svg',
  };
}
