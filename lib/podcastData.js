import { db } from './db';

export const PODCAST_MACRO_CATEGORIES = [
  { id: 'attualita_bcs', label: '📰 Attualità HR · SRB · BIH · MNE', emoji: '📰' },
  { id: 'vita_quotidiana', label: '☕ Vita Vera, Bar & Rituali', emoji: '☕' },
  { id: 'mare_isole_viaggi', label: '🏝️ Costa, Isole & Roadtrip Balcani', emoji: '🏝️' },
  { id: 'slang_mentalita', label: '🌶️ Mentalità, Umorismo & Slang', emoji: '🌶️' },
  { id: 'cucina_konoba', label: '🍖 Cucina, Konoba, Ćevapi & Vino', emoji: '🍖' },
  { id: 'sport_tifoserie', label: '⚽ Calcio, Basket & Passione Sportiva', emoji: '⚽' },
  { id: 'storia_identita', label: '🏛️ Storia, Città & Curiosità Ex-Yu', emoji: '🏛️' },
  { id: 'musica_cultura', label: '🎸 Musica, Festival & Pop Culture', emoji: '🎸' },
  { id: 'tech_nomadi', label: '💻 Lavoro Remoto, Prezzi & Espatriati', emoji: '💻' },
  { id: 'misteri_natura', label: '🌲 Parchi, Leggende & Montagne', emoji: '🌲' },
];

// Massive 60-topic pool across Croatia, Serbia, Bosnia-Herzegovina & Montenegro
export const PODCAST_TOPIC_POOL = [
  // Attualità BCS (HR, SRB, BIH, MNE)
  { id: 't1', macro: 'attualita_bcs', region: 'HR', title: 'Come l’Euro e Schengen hanno cambiato la vita quotidiana in Croazia', tags: ['economia', 'prezzi', 'croazia', 'attualità'] },
  { id: 't2', macro: 'attualita_bcs', region: 'SRB', title: 'Il boom tecnologico e dei caffè moderni a Belgrado (Vračar & Dorćol)', tags: ['belgrado', 'tech', 'serbia', 'città'] },
  { id: 't3', macro: 'attualita_bcs', region: 'MNE', title: 'Montenegro tra turismo di lusso a Kotor/Tivat e vita lenta locale', tags: ['montenegro', 'kotor', 'mare', 'turismo'] },
  { id: 't4', macro: 'attualita_bcs', region: 'BIH', title: 'Sarajevo oggi: tra Baščaršija tradizionale, giovani startup e festival del cinema', tags: ['sarajevo', 'bosnia', 'cultura', 'cinema'] },
  { id: 't5', macro: 'attualita_bcs', region: 'HR', title: 'Perché tutti parlano del caro-affitti estivo tra Spalato, Zara e Dubrovnik', tags: ['affitti', 'estate', 'dalmazia', 'attualità'] },
  { id: 't6', macro: 'attualita_bcs', region: 'BCS', title: 'Lavoratori stagionali e nuove generazioni nei Balcani: chi resta e chi torna', tags: ['giovani', 'lavoro', 'società'] },

  // Vita Quotidiana & Bar
  { id: 't7', macro: 'vita_quotidiana', region: 'HR', title: 'La Špica del sabato mattina a Zagabria: vedere e farsi vedere al caffè', tags: ['zagabria', 'caffè', 'abitudini'] },
  { id: 't8', macro: 'vita_quotidiana', region: 'HR', title: 'Un giorno in Pekara: perché i croati amano burek e peciva a ogni ora', tags: ['cibo', 'mattina', 'facile'] },
  { id: 't9', macro: 'vita_quotidiana', region: 'HR', title: 'Fare la spesa al mercato (Dolac e Pazar) contrattando con le signore locali', tags: ['mercato', 'dialoghi', 'spesa'] },
  { id: 't10', macro: 'vita_quotidiana', region: 'BIH', title: 'Il rituale sacro della Bosanska Kafa nella džezva di rame: mai avere fretta', tags: ['bosnia', 'caffè', 'tradizione'] },
  { id: 't11', macro: 'vita_quotidiana', region: 'SRB', title: 'Una serata sui famosi Splavovi (locali galleggianti) sul Danubio e Sava', tags: ['belgrado', 'notte', 'festa'] },
  { id: 't12', macro: 'vita_quotidiana', region: 'MNE', title: 'I famosi "10 Comandamenti Montenegrini" sul riposo e l’arte del relax', tags: ['montenegro', 'umorismo', 'relax'] },

  // Mare, Isole & Viaggi
  { id: 't13', macro: 'mare_isole_viaggi', region: 'HR', title: 'Prendere il traghetto Jadrolinija all’alba verso Korčula, Vis e Lastovo', tags: ['isole', 'traghetto', 'mare'] },
  { id: 't14', macro: 'mare_isole_viaggi', region: 'HR', title: 'Istria interna vs Dalmazia: tartufi di Motovun contro scogliere di Hvar', tags: ['istria', 'dalmazia', 'viaggi'] },
  { id: 't15', macro: 'mare_isole_viaggi', region: 'HR', title: 'Quando soffia la Bura (Bora) a Senj e chiude il ponte: racconti veri', tags: ['vento', 'natura', 'adriatico'] },
  { id: 't16', macro: 'mare_isole_viaggi', region: 'MNE', title: 'Guidare lungo le serpentine sopra le Bocche di Cattaro (Boka Kotorska)', tags: ['montenegro', 'auto', 'panorami'] },
  { id: 't17', macro: 'mare_isole_viaggi', region: 'BIH', title: 'Il treno panoramico da Sarajevo a Mostar lungo il fiume Neretva smeraldo', tags: ['mostar', 'treno', 'bosnia'] },
  { id: 't18', macro: 'mare_isole_viaggi', region: 'HR', title: 'Il Ponte di Pelješac: come ha unito Dubrovnik al resto della Croazia', tags: ['dubrovnik', 'infrastrutture', 'viaggi'] },

  // Slang, Mentalità & Umorismo
  { id: 't19', macro: 'slang_mentalita', region: 'HR', title: 'Cosa significa davvero la Fjaka a Spalato: scienza dello stato zen estivo', tags: ['spalato', 'fjaka', 'slang'] },
  { id: 't20', macro: 'slang_mentalita', region: 'BCS', title: 'La guerra amichevole del conto al ristorante: perché tutti gridano "Ja častim!"', tags: ['amicizia', 'ristorante', 'cultura'] },
  { id: 't21', macro: 'slang_mentalita', region: 'BCS', title: 'Propuh / Promaja: la corrente d’aria più temuta da tutte le mamme balcaniche', tags: ['umorismo', 'famiglia', 'cultura'] },
  { id: 't22', macro: 'slang_mentalita', region: 'BCS', title: 'Come una sola parola ("Jebiga" o "Polako") risolve metà dei drammi quotidiani', tags: ['slang', 'filosofia', 'parlato'] },
  { id: 't23', macro: 'slang_mentalita', region: 'HR', title: 'Parole veneziane e italiane nascoste nel dialetto dalmata (pirun, šugaman, pjat)', tags: ['italiano', 'dalmazia', 'lessico'] },
  { id: 't24', macro: 'slang_mentalita', region: 'SRB', title: 'Il segreto di "Brate", "Bre" e "Bolan": riconoscere la città in 3 secondi', tags: ['accenti', 'bcs', 'slang'] },

  // Cucina & Konoba
  { id: 't25', macro: 'cucina_konoba', region: 'HR', title: 'Ispod Peke: il segreto della cottura lenta sotto la campana di brace', tags: ['cucina', 'konoba', 'carne', 'polpo'] },
  { id: 't26', macro: 'cucina_konoba', region: 'BIH', title: 'Ćevapi di Sarajevo vs Banja Luka vs Leskovac: la sfida gastronomica definitiva', tags: ['ćevapi', 'cibo', 'confronto'] },
  { id: 't27', macro: 'cucina_konoba', region: 'BCS', title: 'Rakija fatta in casa dal nonno: šljivovica, travarica, medica e regole del brindisi', tags: ['rakija', 'ospitalità', 'tradizione'] },
  { id: 't28', macro: 'cucina_konoba', region: 'HR', title: 'Vini autoctoni dell’Adriatico: Plavac Mali, Malvazija Istriana e Pošip', tags: ['vino', 'istria', 'dalmazia'] },
  { id: 't29', macro: 'cucina_konoba', region: 'HR', title: 'Crni Rižot (Risotto al nero di seppia) e Pašticada delle feste dalmate', tags: ['pesce', 'ricette', 'mare'] },
  { id: 't30', macro: 'cucina_konoba', region: 'MNE', title: 'Njeguški Pršut e formaggio di montagna sopra il mare del Montenegro', tags: ['montenegro', 'cibo', 'montagna'] },

  // Sport & Tifoserie
  { id: 't31', macro: 'sport_tifoserie', region: 'HR', title: 'Quando gioca la Nazionale Croata (Vatreni): piazze piene di scacchi biancorossi', tags: ['calcio', 'modrić', 'croazia'] },
  { id: 't32', macro: 'sport_tifoserie', region: 'HR', title: 'Hajduk Spalato e la Torcida: perché a Split il calcio è una fede totale', tags: ['spalato', 'hajduk', 'calcio'] },
  { id: 't33', macro: 'sport_tifoserie', region: 'BCS', title: 'Perché Croazia, Serbia e Montenegro producono così tanti campioni mondiali di basket, tennis e pallanuoto', tags: ['basket', 'sport', 'talento'] },
  { id: 't34', macro: 'sport_tifoserie', region: 'SRB', title: 'Il Derby Eterno (Večiti Derbi) di Belgrado e l’atmosfera dell’Eurolega di basket', tags: ['belgrado', 'basket', 'calcio'] },

  // Storia & Identità
  { id: 't35', macro: 'storia_identita', region: 'HR', title: 'La Repubblica di Ragusa (Dubrovnik) e il suo motto eterno: Sloboda se ne prodaje ni za sva blaga svijeta', tags: ['dubrovnik', 'storia', 'libertà'] },
  { id: 't36', macro: 'storia_identita', region: 'HR', title: 'Come è nata la Cravatta moderna proprio dai soldati croati (Hrvati -> Cravate)', tags: ['storia', 'curiosità', 'moda'] },
  { id: 't37', macro: 'storia_identita', region: 'HR', title: 'Nikola Tesla da Smiljan in Lika e il museo interattivo di Zagabria', tags: ['scienza', 'tesla', 'storia'] },
  { id: 't38', macro: 'storia_identita', region: 'HR', title: 'Vivere dentro un palazzo romano di 1700 anni: i vicoli di Diocleziano a Spalato', tags: ['spalato', 'storia', 'architettura'] },

  // Musica & Pop Culture
  { id: 't39', macro: 'musica_cultura', region: 'HR', title: 'Oliver Dragojević e il canto delle Klape: la colonna sonora di ogni estate adriatica', tags: ['musica', 'oliver', 'dalmazia'] },
  { id: 't40', macro: 'musica_cultura', region: 'BCS', title: 'Novi Val (New Wave anni ’80): Azra, Haustor, EKV e Idoli tra Zagabria e Belgrado', tags: ['rock', 'musica', 'cultura'] },
  { id: 't41', macro: 'musica_cultura', region: 'BCS', title: 'Da Dubioza Kolektiv a Grše e Senidah: cosa ascoltano oggi i giovani nei Balcani', tags: ['musica', 'moderno', 'giovani'] },
  { id: 't42', macro: 'musica_cultura', region: 'SRB', title: 'EXIT Festival alla fortezza di Petrovaradin (Novi Sad) e i festival estivi sull’Adriatico', tags: ['festival', 'estate', 'musica'] },

  // Tech, Nomadi & Espatriati
  { id: 't43', macro: 'tech_nomadi', region: 'HR', title: 'Trasferirsi a vivere in Croazia dall’Italia: visto nomadi digitali, sanità e vita vera', tags: ['italia', 'espatriati', 'vita'] },
  { id: 't44', macro: 'tech_nomadi', region: 'HR', title: 'Rimac Automobili a Sveta Nedelja: hypercar elettriche nate vicino a Zagabria', tags: ['auto', 'tech', 'innovazione'] },
  { id: 't45', macro: 'tech_nomadi', region: 'BCS', title: 'Costo della vita reale nel 2026: Zagabria vs Belgrado vs Sarajevo vs Podgorica', tags: ['prezzi', 'attualità', 'città'] },

  // Misteri & Natura
  { id: 't46', macro: 'misteri_natura', region: 'HR', title: 'I Laghi di Plitvice e le cascate di Krka fuori stagione senza folla', tags: ['natura', 'parchi', 'viaggi'] },
  { id: 't47', macro: 'misteri_natura', region: 'MNE', title: 'Il canyon del fiume Tara e le montagne selvagge del Durmitor in Montenegro', tags: ['montenegro', 'natura', 'avventura'] },
  { id: 't48', macro: 'misteri_natura', region: 'HR', title: 'L’Organo Marino (Morske Orgulje) di Zara al tramonto: quando le onde suonano musica', tags: ['zara', 'mare', 'tramonto'] },
];

export const DEFAULT_TASTE_PROFILE = {
  id: 'main',
  categoryWeights: {
    attualita_bcs: 10,
    vita_quotidiana: 12,
    mare_isole_viaggi: 12,
    slang_mentalita: 11,
    cucina_konoba: 10,
    sport_tifoserie: 8,
    storia_identita: 8,
    musica_cultura: 10,
    tech_nomadi: 9,
    misteri_natura: 8,
  },
  likedTags: ['mare', 'caffè', 'slang'],
  dislikedTags: [],
  likedTitles: [],
  dislikedTitles: [],
  preferredDuration: 4,
  preferredLevel: 'A1',
};

export async function ratePodcastEpisode(episode, rating) {
  // rating: 1 (Like) | -1 (Dislike)
  if (!db || !episode) return;
  await db.podcasts.update(episode.id, { rating });

  const taste = (await db.podcast_taste.get('main')) || { ...DEFAULT_TASTE_PROFILE };
  const weights = { ...(taste.categoryWeights || DEFAULT_TASTE_PROFILE.categoryWeights) };
  const cat = episode.macroCategory || 'vita_quotidiana';
  weights[cat] = Math.max(1, Math.min(40, (weights[cat] || 10) + (rating === 1 ? 4 : -4)));

  const tags = episode.tags || [];
  let likedTags = [...(taste.likedTags || [])];
  let dislikedTags = [...(taste.dislikedTags || [])];
  let likedTitles = [...(taste.likedTitles || [])];
  let dislikedTitles = [...(taste.dislikedTitles || [])];

  if (rating === 1) {
    likedTags = [...new Set([...tags, ...likedTags])].slice(0, 18);
    dislikedTags = dislikedTags.filter((t) => !tags.includes(t));
    likedTitles = [episode.title, ...likedTitles.filter((t) => t !== episode.title)].slice(0, 10);
  } else if (rating === -1) {
    dislikedTags = [...new Set([...tags, ...dislikedTags])].slice(0, 15);
    likedTags = likedTags.filter((t) => !tags.includes(t));
    dislikedTitles = [episode.title, ...dislikedTitles.filter((t) => t !== episode.title)].slice(0, 10);
  }

  await db.podcast_taste.put({
    ...taste,
    categoryWeights: weights,
    likedTags,
    dislikedTags,
    likedTitles,
    dislikedTitles,
    preferredDuration: episode.durationMins || taste.preferredDuration || 4,
    preferredLevel: episode.level || taste.preferredLevel || 'A1',
  });
}

export function getRecommendedTopics(tasteProfile, count = 6) {
  const weights = tasteProfile?.categoryWeights || DEFAULT_TASTE_PROFILE.categoryWeights;
  const likedSet = new Set(tasteProfile?.likedTags || []);
  const dislikedSet = new Set(tasteProfile?.dislikedTags || []);

  const scored = PODCAST_TOPIC_POOL.map((t) => {
    let score = weights[t.macro] || 8;
    for (const tg of t.tags || []) {
      if (likedSet.has(tg)) score += 3.5;
      if (dislikedSet.has(tg)) score -= 5;
    }
    // Slight random exploration jitter so feed always feels fresh
    score += Math.random() * 3.2;
    return { ...t, score };
  });

  return scored.sort((a, b) => b.score - a.score).slice(0, count);
}

export function buildTasteDirective(tasteProfile) {
  if (!tasteProfile) return '';
  const weights = tasteProfile.categoryWeights || {};
  const topCats = Object.entries(weights)
    .sort((a, b) => b[1] - a[1])
    .slice(0, 3)
    .map(([k]) => k)
    .join(', ');
  const liked = (tasteProfile.likedTags || []).slice(0, 8).join(', ');
  const disliked = (tasteProfile.dislikedTags || []).slice(0, 6).join(', ');

  return `Preferenze Feed Utente (Algoritmo Like/Dislike): Macrotemi preferiti=[${topCats}]; Tag amati=[${
    liked || 'cultura reale, mare, vita quotidiana'
  }]; Temi da evitare=[${disliked || 'nessuno'}].`;
}

// Pre-seeded Complete Offline Episodes (Zero/A0, A1, A2/B1 Attualità BCS)
export const SEEDED_PODCAST_EPISODES = [
  {
    id: 'pod-seed-zero-kava',
    title: 'Il Primo Caffè sulla Riva di Spalato (Da Zero)',
    macroCategory: 'vita_quotidiana',
    region: 'HR',
    level: 'A0',
    durationMins: 2,
    saved: true,
    rating: 1,
    tags: ['caffè', 'spalato', 'facile'],
    createdAt: '2026-12-15T10:00:00.000Z',
    blocks: [
      {
        sentences: [
          {
            hr: 'Dobar dan! Ja sam Marko i danas sam u Splitu.',
            it: 'Buongiorno! Io sono Marko e oggi sono a Spalato.',
          },
          {
            hr: 'Sunce sija, more je plavo i pijem toplu kavu.',
            it: 'Il sole splende, il mare è blu e bevo un caffè caldo.',
          },
        ],
        coachExplanationIt:
          'Pausa Coach Parola per Parola! 1) "Dobar dan" = Buongiorno (maschile). 2) "Danas sam u Splitu": nota la -U finale di "u Splitu"! È il Locativo di stato in luogo (sono fermo A Spalato). 3) "Pijem toplu kavu": "kava" cambia la -a finale in -u ("toplu kavu") perché è l’oggetto che stai bevendo (Accusativo femminile)!',
        focusTerms: [
          { hr: 'u Splitu', it: 'a Spalato (stato in luogo)', grammarTag: 'Locativo (-u)' },
          { hr: 'toplu kavu', it: 'caffè caldo (oggetto)', grammarTag: 'Accusativo femm. (-u)' },
        ],
      },
      {
        sentences: [
          {
            hr: 'Konobar pita: želite li još čašu hladne vode?',
            it: 'Il cameriere chiede: desidera ancora un bicchiere di acqua fredda?',
          },
          {
            hr: 'Da, molim! Ovdje nitko nema žurbe, samo polako!',
            it: 'Sì, per favore! Qui nessuno ha fretta, tutto con calma!',
          },
        ],
        coachExplanationIt:
          'Pausa Coach! 1) "Želite li" = Desidera? (la particella interrogativa "li" va sempre subito dopo il verbo!). 2) "Čašu hladne vode" = un bicchiere (Accusativo -u) DI acqua fredda ("hladne vode" prende la -e del Genitivo femminile di quantità!). 3) "Samo polako" = la regola d’oro della Dalmazia: solo con calma!',
        focusTerms: [
          { hr: 'čašu hladne vode', it: 'un bicchiere d’acqua fredda', grammarTag: 'Acc. + Genitivo (-e)' },
          { hr: 'nitko nema žurbe', it: 'nessuno ha fretta', grammarTag: 'Negazione + Genitivo' },
        ],
      },
    ],
    quiz: [
      {
        type: 'tf',
        questionHr: 'Vero o Falso: Marko je danas u Zagrebu i pije hladno pivo.',
        questionIt: 'Marko oggi è a Zagabria e beve una birra fredda.',
        options: ['Vero (Točno)', 'Falso (Netočno)'],
        correctIndex: 1,
        explanationIt: 'Falso! Marko è a Spalato ("u Splitu") e beve un caffè caldo ("pijem toplu kavu").',
      },
      {
        type: 'mc',
        questionHr: 'Što konobar nudi Marku uz kavu?',
        questionIt: 'Cosa offre il cameriere a Marko insieme al caffè?',
        options: [
          'Čašu hladne vode (Un bicchiere d’acqua fredda)',
          'Topli burek sa sirom (Un burek al formaggio)',
          'Račun od deset eura (Un conto da dieci euro)',
        ],
        correctIndex: 0,
        explanationIt: 'In Croazia il caffè al bar viene quasi sempre servito con "čaša hladne vode"!',
      },
    ],
    vaultWords: [
      { hr: 'Sunce sija', it: 'Il sole splende', grammarTag: 'Presente A0' },
      { hr: 'Pijem toplu kavu', it: 'Bevo un caffè caldo', grammarTag: 'Accusativo (-u)' },
      { hr: 'Čaša hladne vode', it: 'Bicchiere d’acqua fredda', grammarTag: 'Genitivo (-e)' },
      { hr: 'Nitko nema žurbe', it: 'Nessuno ha fretta', grammarTag: 'Espressione idiomatica' },
    ],
  },
  {
    id: 'pod-seed-bcs-attualita',
    title: 'Attualità BCS: Estate, Prezzi & Vita Digitale tra Zagabria, Belgrado e Kotor',
    macroCategory: 'attualita_bcs',
    region: 'BCS',
    level: 'A2',
    durationMins: 4,
    saved: true,
    rating: 1,
    tags: ['attualità', 'prezzi', 'belgrado', 'montenegro', 'croazia'],
    createdAt: '2026-12-15T11:00:00.000Z',
    blocks: [
      {
        sentences: [
          {
            hr: 'Zadnjih godina cijeli Balkan se nevjerojatno brzo mijenja.',
            it: 'Negli ultimi anni tutti i Balcani stanno cambiando incredibilmente in fretta.',
          },
          {
            hr: 'U Hrvatskoj se plaća eurom, dok u Srbiji i Bosni još uvijek koriste dinare i konvertibilne marke.',
            it: 'In Croazia si paga in euro, mentre in Serbia e Bosnia usano ancora i dinari e i marchi convertibili.',
          },
          {
            hr: ' A u Crnoj Gori? Tamo također koriste euro, iako zemlja još nije u Europskoj uniji!',
            it: 'E in Montenegro? Anche lì usano l’euro, anche se il paese non è ancora nell’Unione Europea!',
          },
        ],
        coachExplanationIt:
          'Analisi Grammaticale Completa! 1) "Mijenja se" = cambia (verbo riflessivo imperfettivo con clitico "se"). 2) Guarda lo Strumentale del mezzo di pagamento: "plaća se eurom" (si paga CON l’euro -> desinenza -om SENZA preposizione s!). 3) Nota i tre Locativi di stato coi nomi di paese femminili in -ska/-gora: Hrvatska -> "u Hrvatskoj", Srbija -> "u Srbiji", Crna Gora -> "u Crnoj Gori"!',
        focusTerms: [
          { hr: 'plaća se eurom', it: 'si paga in euro', grammarTag: 'Strumentale mezzo (-om)' },
          { hr: 'u Hrvatskoj / u Crnoj Gori', it: 'in Croazia / in Montenegro', grammarTag: 'Locativo aggettivale (-oj)' },
        ],
      },
      {
        sentences: [
          {
            hr: 'Sve više mladih radi na daljinu iz kafića u Zagrebu, Beogradu i Sarajevu.',
            it: 'Sempre più giovani lavorano da remoto dai caffè di Zagabria, Belgrado e Sarajevo.',
          },
          {
            hr: 'Ljeti se ipak svi žale na visoke cijene najma na obali, ali more je i dalje puno gostiju.',
            it: 'D’estate però tutti si lamentano dei prezzi alti degli affitti sulla costa, ma il mare è comunque pieno di ospiti.',
          },
        ],
        coachExplanationIt:
          'Analisi Parola per Parola! 1) "Raditi na daljinu" = lavorare a distanza / da remoto. 2) "Iz kafića" = dai bar (Genitivo dopo iz). 3) "Žaliti se na + Accusativo" = lamentarsi di qualcosa ("svi se žale na visoke cijene"). 4) "Puno gostiju" = pieno di ospiti (Genitivo plurale irregolare di gost -> gostiju!).',
        focusTerms: [
          { hr: 'raditi na daljinu', it: 'lavorare da remoto', grammarTag: 'Espressione moderna' },
          { hr: 'žaliti se na visoke cijene', it: 'lamentarsi dei prezzi alti', grammarTag: 'Riflessivo + na + Acc.' },
          { hr: 'cijena najma', it: 'prezzo dell’affitto (SRB: kirije)', grammarTag: 'Genitivo (-a)' },
        ],
      },
    ],
    quiz: [
      {
        type: 'tf',
        questionHr: 'Točno ili Netočno: U Crnoj Gori se danas plaća dinarima.',
        questionIt: 'Vero o Falso: In Montenegro oggi si paga in dinari.',
        options: ['Točno (Vero)', 'Netočno (Falso)'],
        correctIndex: 1,
        explanationIt: 'Falso (Netočno)! Sia la Croazia sia il Montenegro usano l’Euro ("koriste euro"), mentre i dinari si usano in Serbia!',
      },
      {
        type: 'mc',
        questionHr: 'Na što se ljudi najviše žale ljeti na jadranskoj obali?',
        questionIt: 'Di cosa si lamenta di più la gente d’estate sulla costa adriatica?',
        options: [
          'Na visoke cijene najma (Dei prezzi alti degli affitti)',
          'Na hladno more u kolovozu (Del mare freddo ad agosto)',
          'Na nedostatak kave u kafićima (Della mancanza di caffè nei bar)',
        ],
        correctIndex: 0,
        explanationIt: '"Svi se žale na visoke cijene najma na obali" = tutti si lamentano dei prezzi alti degli affitti sulla costa!',
      },
    ],
    vaultWords: [
      { hr: 'Plaća se eurom', srb: 'Plaća se evrom', it: 'Si paga in euro', grammarTag: 'Strumentale (-om)' },
      { hr: 'Raditi na daljinu', srb: 'Raditi na daljinu', it: 'Lavorare da remoto', grammarTag: 'Lessico Lavoro' },
      { hr: 'Žaliti se na cijene', srb: 'Žaliti se na cene', it: 'Lamentarsi dei prezzi', grammarTag: 'Verbo + na + Acc.' },
      { hr: 'U Crnoj Gori', srb: 'U Crnoj Gori', it: 'In Montenegro', grammarTag: 'Locativo (-oj -i)' },
    ],
  },
];
