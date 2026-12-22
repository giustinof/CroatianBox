// Official Croaticum-Style Certification Exam Simulator Dataset (A1, A2, B1, B2)
// Tests all 4 Official Sections:
// 1. ČITANJE (Reading Comprehension)
// 2. SLUŠANJE (Listening Comprehension)
// 3. PISANJE (Official Written Production — graded live by Gemini 3.5 Official Examiner)
// 4. GOVORENJE (Official Oral Monologue & Situational Response — via Mic STT + Gemini Examiner)

export const OFFICIAL_EXAMS = {
  A1: {
    level: 'A1',
    title: 'Esame Ufficiale di Certificazione A1 (Croaticum Standard)',
    subtitle: 'Verifica completa su Lettura, Ascolto, Scrittura e Parlato (Soglia idoneità: 60% in ogni sezione)',
    durationLabel: '35-45 min',
    reading: [
      {
        id: 'a1-r1',
        docType: 'AVVISO PUBBLICO · LJEKARNA CENTAR',
        textHr:
          'Ljekarna Centar otvorena je od ponedjeljka do petka od 07:30 do 20:00 sati, a subotom od 08:00 do 13:00 sati. Nedjeljom i praznikom dežurna ljekarna nalazi se na Trgu bana Jelačića 3.',
        questionHr: 'Kada i gdje možete kupiti lijek u nedjelju?',
        questionIt: 'Quando e dove puoi comprare un farmaco di domenica?',
        options: [
          'Alla farmacia di turno su Trg bana Jelačića 3',
          'Alla Ljekarna Centar dalle 08:00 alle 13:00',
          'Nessuna farmacia è aperta la domenica in città',
        ],
        correctIndex: 0,
      },
      {
        id: 'a1-r2',
        docType: 'ANNUNCIO IMMOBILIARE · OGLAS ZA STAN',
        textHr:
          'Iznajmljuje se svijetao jednosoban stan na drugom katu blizu autobusnog kolodvora u Zadru. Stan ima kuhinju, kupaonicu, mali balkon i brzi internet. Cijena je 450 eura mjesečno, a režije su uključene u cijenu.',
        questionHr: 'Što je uključeno u mjesečnu cijenu od 450 eura?',
        questionIt: 'Cosa è incluso nel prezzo mensile di 450 euro?',
        options: [
          'Le bollette/utenze (režije) e internet veloce in un monolocale al 2° piano',
          'Un posto auto in garage sotterraneo e la colazione',
          'Due camere da letto al piano terra lontano dalla stazione',
        ],
        correctIndex: 0,
      },
      {
        id: 'a1-r3',
        docType: 'EMAIL PERSONALE · PORUKA S MORA',
        textHr:
          'Draga Elena, već četiri dana sam s Markom u Rovinju. Vrijeme je sunčano i toplo. Svako jutro pijemo kavu na rivi i plivamo. Jučer smo posjetili Pulu autobusom, a sutra ćemo iznajmiti bicikle i ići u park Zlatni rt. Vidimo se u nedjelju u Milanu! Pusa, Sara.',
        questionHr: 'Što će Sara i Marko raditi sutra?',
        questionIt: 'Cosa faranno domani Sara e Marko?',
        options: [
          'Noleggeranno delle biciclette e andranno al parco Zlatni rt',
          'Prenderanno l’autobus per visitare Pola',
          'Torneranno a Milano in treno',
        ],
        correctIndex: 0,
      },
      {
        id: 'a1-r4',
        docType: 'MENÙ GIORNALIERO · KONOBA DALMACIJA',
        textHr:
          'DNEVNA PONUDA (od 12:00 do 16:00 sati): Domaća povrtna juha + riba na žaru s blitvom i krumpirom + miješana salata = 13 EUR. Čaša domaćeg bijelog vina ili mineralna voda besplatno uz dnevni menu! Plaćanje gotovinom i karticama.',
        questionHr: 'Što gost dobiva besplatno ako naruči dnevni menu između 12 i 16 sati?',
        questionIt: 'Cosa riceve gratis l’ospite se ordina il menù del giorno tra le 12 e le 16?',
        options: [
          'Un calice di vino bianco locale oppure acqua minerale',
          'Un dolce al cioccolato e il caffè',
          'Solo il pane se paga in contanti',
        ],
        correctIndex: 0,
      },
    ],
    listening: [
      {
        id: 'a1-l1',
        contextIt: 'Annuncio alla stazione ferroviaria di Zagabria',
        audioHr:
          'Pozor molim! Brzi vlak za Rijeku s polaskom u pola devet kasni deset minuta i polazi s četvrtog kolosijeka.',
        questionIt: 'A che ora era prevista la partenza del treno per Fiume e da quale binario parte?',
        options: [
          'Partenza prevista alle 08:30 ("pola devet", con 10 min di ritardo) dal binario 4',
          'Partenza alle 09:30 dal binario 10',
          'Partenza alle 08:10 dal binario 2',
        ],
        correctIndex: 0,
      },
      {
        id: 'a1-l2',
        contextIt: 'Dialogo alla reception di un hotel a Spalato',
        audioHr:
          'Dobar dan, imam rezervaciju na ime Ferri za četiri noćenja. Izvolite ključ, vaša soba je tristo pet na trećem katu. Doručak poslužujemo od sedam do deset sati.',
        questionIt: 'Qual è il numero della camera e quando viene servita la colazione?',
        options: [
          'Camera 305 al terzo piano, colazione dalle 07:00 alle 10:00',
          'Camera 35 al primo piano, colazione fino alle 11:30',
          'Camera 403 senza colazione',
        ],
        correctIndex: 0,
      },
      {
        id: 'a1-l3',
        contextIt: 'Conversazione telefonica per fissare un appuntamento',
        audioHr:
          'Bok Luka! Hoćemo li večeras u kino u sedam? Nažalost danas radim do osam, ali sutra u subotu sam slobodan cijelo popodne. Super, onda se vidimo sutra u pola šest ispred kina!',
        questionIt: 'Quando si vedranno effettivamente i due amici davanti al cinema?',
        options: [
          'Domani (sabato) alle 17:30 ("u pola šest")',
          'Stasera alle 19:00',
          'Domenica sera alle 20:00',
        ],
        correctIndex: 0,
      },
      {
        id: 'a1-l4',
        contextIt: 'Al mercato ortofrutticolo',
        audioHr:
          'Dobar dan, trebam kilogram domaćih rajčica, pola kilograma sira i bocu maslinovog ulja. Izvolite, to vam je ukupno četrnaest eura, nemam sitnog za pedeset, imate li možda karticu ili točan iznos?',
        questionIt: 'Quanto spende in totale il cliente?',
        options: [
          '14 euro ("četrnaest eura")',
          '40 euro ("četrdeset eura")',
          '50 euro',
        ],
        correctIndex: 0,
      },
    ],
    writing: {
      minWords: 38,
      titleIt: 'Prova Scritta Ufficiale A1 (Pisanje · 45–65 parole)',
      promptHr:
        'Trenutno ste na odmoru u Hrvatskoj. Napišite e-poruku prijatelju iz Hrvatske (45–65 riječi). Napišite: 1) gdje se nalazite i s kim ste, 2) kakvo je vrijeme i gdje stanujete, 3) što ste radili jučer, 4) što ćete raditi sutra i predložite susret na kavi.',
      promptIt:
        'Sei in vacanza in Croazia. Scrivi un’email in croato a un amico croato (45–65 parole) includendo tutti e 4 i punti: 1) dove ti trovi e con chi sei, 2) com’è il tempo e dove alloggi, 3) cosa hai fatto ieri (Perfekt), 4) cosa farai domani (Futur I) proponendo di vedervi per un caffè.',
      starterHintHr: 'Dragi Marko, pišem ti iz...',
    },
    speaking: {
      minWords: 22,
      titleIt: 'Prova Orale Ufficiale A1 (Govorenje · Monologo Personale)',
      promptHr:
        'Predstavite se ispitivaču na hrvatskom jeziku: recite kako se zovete, odakle dolazite, čime se bavite, što volite raditi u slobodno vrijeme i zašto učite hrvatski jezik.',
      promptIt:
        'Presentati a voce alta in croato all’esaminatore (almeno 4-5 frasi complete): dì come ti chiami, da dove vieni, che lavoro/studi fai, cosa ti piace fare nel tempo libero e perché studi la lingua croata.',
    },
  },

  A2: {
    level: 'A2',
    title: 'Esame Ufficiale di Certificazione A2 (Autonomia Comunicativa)',
    subtitle: 'Casi singolari/plurali, aspetto base, reclamo scritto e narrazione orale',
    durationLabel: '45-55 min',
    reading: [
      {
        id: 'a2-r1',
        docType: 'ARTICOLO LOCALE · NOVI KATAMARAN',
        textHr:
          'Od prvog lipnja uvodi se brza katamaranska linija koja povezuje Rijeku s otocima Rabom i Pagom. Putovanje traje četrdeset minuta kraće nego starim trajektom, a putnici s kupljenom povratnom kartom putem interneta ostvaruju popust od dvadeset posto.',
        questionHr: 'Kako putnici mogu ostvariti popust od 20%?',
        questionIt: 'Come possono ottenere lo sconto del 20% i passeggeri?',
        options: [
          'Acquistando online un biglietto di andata e ritorno',
          'Viaggiando col vecchio traghetto invece del catamarano',
          'Comprando il biglietto a bordo in contanti',
        ],
        correctIndex: 0,
      },
      {
        id: 'a2-r2',
        docType: 'REGOLAMENTO · POSUDBA ELEKTRIČNIH BICIKALA',
        textHr:
          'Korisnik mora imati najmanje šesnaest godina i valjanu osobnu iskaznicu. Prije preuzimanja bicikla polaže se polog od pedeset eura koji se u cijelosti vraća nakon urednog povrata vozila do dvadeset i jedan sat.',
        questionHr: 'Kada se korisniku vraća polog od 50 eura?',
        questionIt: 'Quando viene restituita la cauzione di 50 euro all’utente?',
        options: [
          'Dopo aver riconsegnato regolarmente la bici entro le ore 21:00',
          'Solo sotto forma di buono sconto per il mese successivo',
          'Non viene mai restituita',
        ],
        correctIndex: 0,
      },
      {
        id: 'a2-r3',
        docType: 'RECENSIONE · TEČAJ KUHANJA U ISTRI',
        textHr:
          'Prošlog vikenda sudjelovali smo na radionici istarske kuhinje u malom selu blizu Motovuna. Iako je u subotu padala jaka kiša pa nismo mogli brati bilje u prirodi, s kuharicom smo sami mijesili domaće fuže s tartufima i proveli nezaboravno popodne.',
        questionHr: 'Što polaznici nisu mogli raditi zbog kiše?',
        questionIt: 'Cosa non hanno potuto fare i partecipanti a causa della pioggia?',
        options: [
          'Raccogliere erbe spontanee nella natura',
          'Preparare i fuži fatti in casa coi tartufi',
          'Raggiungere il villaggio vicino a Montona',
        ],
        correctIndex: 0,
      },
      {
        id: 'a2-r4',
        docType: 'EMAIL D’UFFICIO · POMICANJE SASTANKA',
        textHr:
          'Poštovane kolegice i kolege, budući da se naš direktor danas vraća iz Splita kasnijim letom zbog bure, sutrašnji jutarnji sastanak pomiče se s devet na trinaest sati u velikoj dvorani na drugom katu.',
        questionHr: 'Zašto je sastanak pomaknut na 13 sati?',
        questionIt: 'Perché la riunione è stata spostata alle ore 13:00?',
        options: [
          'Perché il direttore rientra da Spalato con un volo più tardi a causa della bora',
          'Perché la sala riunioni al secondo piano è chiusa',
          'Perché il direttore è in malattia',
        ],
        correctIndex: 0,
      },
    ],
    listening: [
      {
        id: 'a2-l1',
        contextIt: 'Bollettino traffico HAK sull’autostrada A1',
        audioHr:
          'Zbog prometne nesreće ispred tunela Sveti Rok u smjeru mora vozi se usporeno u koloni dugoj četiri kilometra. Vozačima savjetujemo izlazak s autoceste u Gospiću.',
        questionIt: 'Cosa consiglia il bollettino agli automobilisti diretti verso il mare?',
        options: [
          'Uscire dall’autostrada a Gospić a causa di una coda di 4 km prima del tunnel Sveti Rok',
          'Fermarsi dentro il tunnel per un’ora',
          'Aumentare la velocità verso Zagabria',
        ],
        correctIndex: 0,
      },
      {
        id: 'a2-l2',
        contextIt: 'Conversazione dal medico',
        audioHr:
          'Već tri dana me bole leđa od dugog sjedenja za računalom. Prepisat ću vam kremu protiv upale, ali najvažnije je da svaki sat ustanete i dvaput tjedno idete na plivanje.',
        questionIt: 'Qual è il consiglio principale del medico oltre alla crema antinfiammatoria?',
        options: [
          'Alzarsi ogni ora dalla scrivania e andare a nuotare due volte a settimana',
          'Restare immobile a letto per due settimane',
          'Prendere antibiotici ogni sei ore',
        ],
        correctIndex: 0,
      },
      {
        id: 'a2-l3',
        contextIt: 'Reclamo in un negozio di elettronica',
        audioHr:
          'Kupio sam ove slušalice prije deset dana, ali lijeva slušalica više uopće ne radi. Imate originalni račun i jamstvo, želite li odmah novi par ili povrat novca na karticu? Uzet ću odmah novi par, hvala!',
        questionIt: 'Cosa sceglie il cliente alla fine?',
        options: [
          'Prendere subito un paio nuovo di cuffie in sostituzione',
          'Il rimborso sulla carta bancaria',
          'Aspettare la riparazione tra un mese',
        ],
        correctIndex: 0,
      },
      {
        id: 'a2-l4',
        contextIt: 'Organizzazione di una cena di compleanno',
        audioHr:
          'Nas šestero odraslih i dvoje djece dolazimo u nedjelju na ručak. Rezervirala sam vam stol u sjeni pod maslinom jer će biti vruće, a peku ćemo staviti peći već u deset ujutro.',
        questionIt: 'Dove è stato riservato il tavolo per le 8 persone?',
        options: [
          'All’ombra sotto un ulivo (con la peka messa a cuocere già alle 10)',
          'Nella sala interna climatizzata senza finestre',
          'Sul balcone al terzo piano',
        ],
        correctIndex: 0,
      },
    ],
    writing: {
      minWords: 65,
      titleIt: 'Prova Scritta Ufficiale A2 (Pisanje · Email Formale / Racconto 70–95 parole)',
      promptHr:
        'Prošlog vikenda boravili ste u apartmanu na moru, ali niste bili zadovoljni jer klima-uređaj i internet nisu radili kako je pisalo u oglasu. Napišite pristojnu reklamaciju agenciji (70–95 riječi): opišite što se dogodilo, koga ste kontaktirali i što predlažete kao rješenje.',
      promptIt:
        'Lo scorso weekend hai soggiornato in un appartamento al mare, ma aria condizionata e Wi-Fi non funzionavano come promesso nell’annuncio. Scrivi un reclamo cortese in croato all’agenzia (70–95 parole): descrivi al passato cosa è successo, chi hai contattato e quale soluzione/rimborso proponi.',
      starterHintHr: 'Poštovani, prošlog vikenda boravio/boravila sam u Vašem apartmanu...',
    },
    speaking: {
      minWords: 35,
      titleIt: 'Prova Orale Ufficiale A2 (Govorenje · Racconto & Confronto)',
      promptHr:
        'Ispričajte jedno svoje nezaboravno putovanje (gdje ste bili, s kim, što vam se najviše svidjelo) i usporedite život u Italiji sa životom u Hrvatskoj.',
      promptIt:
        'Racconta a voce in croato un tuo viaggio memorabile (dove sei stato, con chi, cosa ti è piaciuto di più) e fai un breve confronto tra lo stile di vita in Italia e in Croazia usando almeno due comparativi.',
    },
  },

  B1: {
    level: 'B1',
    title: 'Esame Ufficiale di Certificazione B1 (Fluidità, Clitici & Aspetto)',
    subtitle: 'Idoneità per lavoro, cittadinanza/soggiorno permanente e studi in Croazia',
    durationLabel: '55-65 min',
    reading: [
      {
        id: 'b1-r1',
        docType: 'ANALISI ECONOMICA · POVRATAK NA OTOKE',
        textHr:
          'Zahvaljujući uvođenju brzog optičkog interneta i boljim brodskim vezama izvan ljetne sezone, na nekoliko srednjodalmatinskih otoka prvi je put u trideset godina zabilježen porast broja mladih obitelji. Ipak, načelnici općina upozoravaju da bez gradnje vrtića i dostupnih stanova za cjelogodišnji najam taj pozitivan trend neće biti dugoročno održiv.',
        questionHr: 'Što je prema načelnicima nužno kako bi se pozitivan trend nastavio?',
        questionIt: 'Cosa è indispensabile secondo i sindaci affinché il trend positivo duri nel tempo?',
        options: [
          'Costruire asili e garantire appartamenti in affitto annuale accessibili',
          'Aumentare il numero di hotel di lusso aperti solo in agosto',
          'Ridurre le corse invernali dei traghetti',
        ],
        correctIndex: 0,
      },
      {
        id: 'b1-r2',
        docType: 'INTERVISTA · KULTURA RADA I SLOBODNOG VREMENA',
        textHr:
          'Kada sam se iz Milana preselio u Zagreb kako bih vodio podružnicu naše tvrtke, najviše me iznenadilo koliko se poslovnih dogovora zapravo sklopi u opuštenom razgovoru uz kavu ili ručak. U početku mi se činilo da se odluke donose sporije, no ubrzo sam shvatio da osobno povjerenje ovdje štedi mjesece kasnijih pregovora.',
        questionHr: 'Što je talijanski menadžer shvatio nakon preseljenja u Zagreb?',
        questionIt: 'Cosa ha compreso il manager italiano dopo essersi trasferito a Zagabria?',
        options: [
          'Che la fiducia personale costruita davanti a un caffè risparmia mesi di trattative successive',
          'Che a Zagabria nessuno lavora mai negli uffici',
          'Che è impossibile concludere accordi commerciali in Croazia',
        ],
        correctIndex: 0,
      },
      {
        id: 'b1-r3',
        docType: 'CLAUSOLA CONTRATTUALE · NAJAM POSLOVNOG PROSTORA',
        textHr:
          'Zakupnik se obvezuje koristiti poslovni prostor pažnjom dobrog gospodarstvenika te ne smije izvoditi građevinske preinake niti prostor davati u podzakup trećim osobama bez prethodne pisane suglasnosti zakupodavca.',
        questionHr: 'Pod kojim uvjetom zakupnik smije preurediti prostor?',
        questionIt: 'A quale condizione il locatario può eseguire modifiche edilizie nei locali?',
        options: [
          'Solo ottenendo il preventivo consenso scritto del proprietario/locatore',
          'In qualsiasi momento purché avvisi telefonicamente dopo i lavori',
          'In nessun caso, nemmeno col consenso del proprietario',
        ],
        correctIndex: 0,
      },
      {
        id: 'b1-r4',
        docType: 'EDITORIALE CULTURALE · VIŠEJEZIČNOST NA JADRANU',
        textHr:
          'Povijesna povezanost dviju obala Jadrana ostavila je dubok trag u govoru Dalmacije i Istre. No dok su starije generacije na našoj obali gotovo redovito govorile talijanski, danas sve veći broj Talijana s jednakim žarom uči hrvatski, gradeći dvosmjerni kulturni most kakav dugo nismo vidjeli.',
        questionHr: 'Koju novu pojavu autor ističe kao pozitivnu promjenu?',
        questionIt: 'Quale nuovo fenomeno sottolinea l’autore come cambiamento positivo?',
        options: [
          'Sempre più italiani studiano con passione il croato, creando un ponte culturale bidirezionale',
          'Nessuno sulle due sponde dell’Adriatico studia più lingue straniere',
          'Il dialetto dalmata è scomparso completamente',
        ],
        correctIndex: 0,
      },
    ],
    listening: [
      {
        id: 'b1-l1',
        contextIt: 'Dibattito radiofonico sul lavoro ibrido',
        audioHr:
          'Da ste me pitali prije pet godina, rekao bih da rad od kuće smanjuje disciplinu. Međutim, otkako smo uveli tri dana u uredu i dva od kuće, produktivnost nam je porasla, a ljudi manje vremena gube u prometu.',
        questionIt: 'Come è cambiata l’opinione dell’imprenditore sul lavoro ibrido?',
        options: [
          'Prima era scettico, ma col modello 3 giorni in ufficio + 2 da casa la produttività è cresciuta',
          'Ha abolito il lavoro da casa perché la disciplina è crollata',
          'Ha chiuso completamente gli uffici fisici',
        ],
        correctIndex: 0,
      },
      {
        id: 'b1-l2',
        contextIt: 'Conversazione tra colleghi su un progetto urgente',
        audioHr:
          'Ugovor sam ti jučer poslao na pregled, jesi li mu stigla dodati onu stavku o roku isporuke? Jesam, dodala sam mu je jutros i već sam ga proslijedila klijentu u Trst.',
        questionIt: 'Qual è lo stato attuale del contratto?',
        options: [
          'La collega ha aggiunto stamattina la clausola di consegna e lo ha già inoltrato al cliente a Trieste',
          'Il contratto non è ancora stato aperto',
          'Il cliente di Trieste ha rifiutato il contratto',
        ],
        correctIndex: 0,
      },
      {
        id: 'b1-l3',
        contextIt: 'Consiglio turistico fuori stagione',
        audioHr:
          'Kad budete planirali idući posjet Dubrovniku, dođite krajem rujna ili u svibnju: more je dovoljno toplo za kupanje, cijene su niže, a Stradunom možete šetati bez ljetnih gužvi.',
        questionIt: 'Perché l’ospite consiglia fine settembre o maggio per Dubrovnik?',
        options: [
          'Mare adatto al bagno, prezzi più bassi e Stradun senza la folla estiva',
          'Perché a luglio e agosto i musei sono chiusi',
          'Perché tutti gli hotel sono gratuiti a maggio',
        ],
        correctIndex: 0,
      },
      {
        id: 'b1-l4',
        contextIt: 'Intervista a uno chef dalmata',
        audioHr:
          'Tajna vrhunske ribe na žaru nije u kompliciranim umacima nego u tome da je riba ulovljena istog jutra i začinjena samo domaćim maslinovim uljem, ružmarinom i krupnom soli.',
        questionIt: 'Qual è secondo lo chef il vero segreto del pesce alla griglia eccellente?',
        options: [
          'Pesce pescato la mattina stessa condito solo con olio d’oliva locale, rosmarino e sale grosso',
          'Salse elaborate cotte per quattro ore',
          'Usare esclusivamente pesce surgelato d’altura',
        ],
        correctIndex: 0,
      },
    ],
    writing: {
      minWords: 110,
      titleIt: 'Prova Scritta Ufficiale B1 (Pisanje · Saggio d’Opinione 120–160 parole)',
      promptHr:
        'Napišite strukturirani tekst (120–160 riječi) na temu: "Prednosti i izazovi života i rada na daljinu u manjem mjestu na jadranskoj obali u odnosu na veliki grad". Iznijete argumente za obje strane i obrazložite svoj osobni stav.',
      promptIt:
        'Scrivi un testo argomentativo in croato (120–160 parole) sul tema: "Vantaggi e sfide del vivere e lavorare da remoto in una località della costa adriatica rispetto a una grande città". Presenta pro e contro ("S jedne strane... s druge strane...") ed esprimi la tua posizione personale usando correttamente casi, aspetto e clitici.',
      starterHintHr: 'Sve veći broj ljudi danas razmišlja o preseljenju iz velikih gradova...',
    },
    speaking: {
      minWords: 45,
      titleIt: 'Prova Orale Ufficiale B1 (Govorenje · Argomentazione & Ipotesi)',
      promptHr:
        'Objasnite usmeno kako učenje stranog jezika mijenja način na koji doživljavamo neku zemlju i ljude te recite što biste radili kad biste godinu dana živjeli u Hrvatskoj.',
      promptIt:
        'Spiega a voce in croato come conoscere la lingua locale trasforma il modo in cui viviamo un paese e le sue persone, e racconta cosa faresti se vivessi per un anno intero in Croazia ("Kad bih živio/živjela godinu dana u Hrvatskoj...").',
    },
  },

  B2: {
    level: 'B2',
    title: 'Esame Ufficiale di Certificazione B2 (Padronanza Professionale & Stilistica)',
    subtitle: 'Gerundi, registri formali/giornalistici, sfumature idiomatiche e dibattito critico',
    durationLabel: '65-75 min',
    reading: [
      {
        id: 'b2-r1',
        docType: 'SAGGIO SOCIO-ECONOMICO · ODRŽIVOST MEDITERANSKIH GRADOVA',
        textHr:
          'Pretvaranje povijesnih gradskih jezgri u kulise namijenjene isključivo kratkoročnom turističkom najmu dvosjekli je mač. Premda donosi brz povrat ulaganja vlasnicima nekretnina, istodobno prazni stare četvrti od stalnih stanovnika, obrtnika i autentičnog svakodnevnog života zbog kojeg su ti gradovi uopće postali privlačni.',
        questionHr: 'Koju središnju paradoksalnu opasnost autor ističe?',
        questionIt: 'Quale paradosso centrale mette in guardia l’autore?',
        options: [
          'Gli affitti brevi svuotano i centri storici dei residenti e della vita autentica che li rendeva attraenti',
          'I proprietari immobiliari perdono denaro affittando ai turisti',
          'I centri storici non attirano più alcun visitatore estivo',
        ],
        correctIndex: 0,
      },
      {
        id: 'b2-r2',
        docType: 'TESTO GIURIDICO-AMMINISTRATIVO · ZAŠTITA POTROŠAČA',
        textHr:
          'Sukladno Zakonu o zaštiti potrošača, u slučaju materijalnog nedostatka na proizvodu koji se pokaže u roku od šest mjeseci od dana prijelaza rizika, pretpostavlja se da je nedostatak postojao u trenutku kupnje, osim ako trgovac ne dokaže suprotno.',
        questionHr: 'Na kome leži teret dokazivanja u prvih šest mjeseci od kupnje?',
        questionIt: 'Su chi grava l’onere della prova nei primi sei mesi dall’acquisto in caso di difetto?',
        options: [
          'Sul venditore (si presume che il difetto esistesse già all’acquisto, salvo prova contraria del commerciante)',
          'Esclusivamente sul consumatore tramite perizia notarile',
          'Nessuna garanzia si applica nei primi sei mesi',
        ],
        correctIndex: 0,
      },
      {
        id: 'b2-r3',
        docType: 'CRITICA CULTURALE · JEZIK I HUMOR',
        textHr:
          'Usvajajući strani jezik na visokoj razini, govornik ne uči samo gramatička pravila nego i nepisane kodove ironije, šutnje i podteksta. Na prostoru od Jadrana do Dunava sposobnost da se ozbiljna životna prepreka preokrene u autoironičnu dosjetku često vrijedi više od najformalnije diplome.',
        questionHr: 'Što autor smatra vrhuncem kulturne integracije na ovom prostoru?',
        questionIt: 'Cosa considera l’autore il culmine dell’integrazione culturale in quest’area?',
        options: [
          'Padroneggiare i codici non scritti dell’autoironia e del sottotesto nelle difficoltà',
          'Parlare esclusivamente con formule burocratiche',
          'Evitare qualsiasi battuta durante le conversazioni',
        ],
        correctIndex: 0,
      },
      {
        id: 'b2-r4',
        docType: 'CRONACA TECNOLOGICA · UMJETNA INTELIGENCIJA U OBRAZOVANJU',
        textHr:
          'Uočivši potencijal prilagodljivih jezičnih modela, sve veći broj profesora koristi ih kao osobne vježbaonice za studente, naglašavajući pritom da stroj ne zamjenjuje živi ljudski dijalog, već uklanja strah od prvih pogrešaka prije stvarnog susreta s izvornim govornicima.',
        questionHr: 'Koju ulogu umjetne inteligencije profesori ocjenjuju najkorisnijom?',
        questionIt: 'Quale ruolo dell’IA è ritenuto più prezioso dai docenti nell’apprendimento linguistico?',
        options: [
          'Eliminare la paura dei primi errori come palestra personalizzata prima del dialogo umano reale',
          'Sostituire per sempre qualsiasi conversazione tra esseri umani',
          'Abolire lo studio della pronuncia',
        ],
        correctIndex: 0,
      },
    ],
    listening: [
      {
        id: 'b2-l1',
        contextIt: 'Intervento parlamentare/economico su innovazione ed export',
        audioHr:
          'Bez obzira na kratkoročne oscilacije na europskom tržištu, tvrtke koje su pravodobno uložile u vlastiti razvoj i zelenu tranziciju danas bilježe rekordni izvoz s visokom dodanom vrijednošću.',
        questionIt: 'Quali aziende registrano oggi esportazioni record ad alto valore aggiunto?',
        options: [
          'Quelle che hanno investito tempestivamente in ricerca/sviluppo proprio e transizione verde',
          'Quelle che hanno tagliato tutti gli investimenti tecnologici',
          'Solo le imprese statali di trasporto locale',
        ],
        correctIndex: 0,
      },
      {
        id: 'b2-l2',
        contextIt: 'Conversazione veloce con ironia idiomatica',
        audioHr:
          'Obećao nam je da će radovi u stanu biti gotovi do petka bez ikakvog kašnjenja — ma da, malo sutra! Dobro da mu nismo uplatili cijeli iznos unaprijed jer bismo kupili mačka u vreći.',
        questionIt: 'Qual è l’atteggiamento di chi parla verso la promessa ricevuta?',
        options: [
          'Totale scetticismo ironico ("malo sutra!"), sollevato di non aver pagato tutto in anticipo',
          'Piena fiducia che i lavori finiranno giovedì',
          'Ha già saldato l’intero importo in anticipo',
        ],
        correctIndex: 0,
      },
      {
        id: 'b2-l3',
        contextIt: 'Conferenza storico-linguistica sui dialetti croati',
        audioHr:
          'Putujući od zagrebačkog Gornjeg grada preko istarskih gradića pa sve do splitske rive, u samo nekoliko sati čut ćete tri narječja — kajkavsko, čakavsko i štokavsko — koja stoljećima obogaćuju hrvatski kulturni prostor.',
        questionIt: 'Cosa sottolinea il relatore riguardo ai tre dialetti croati (kajkavsko, čakavsko, štokavsko)?',
        options: [
          'Si incontrano in poche ore di viaggio da Zagabria all’Istria e Spalato, arricchendo da secoli la cultura croata',
          'Sono parlati solo all’estero',
          'Sono vietati nei contesti culturali',
        ],
        correctIndex: 0,
      },
      {
        id: 'b2-l4',
        contextIt: 'Negoziazione contrattuale B2B',
        audioHr:
          'Izaći ćemo vam u susret oko odgode plaćanja na šezdeset dana, pod uvjetom da se ugovor potpiše na najmanje dvije godine uz zajamčenu minimalnu godišnju količinu narudžbi.',
        questionIt: 'A quale condizione viene concessa la dilazione di pagamento a 60 giorni?',
        options: [
          'Firma di un contratto biennale con volume minimo annuo garantito di ordini',
          'Pagamento immediato di una penale del 30%',
          'Senza alcuna condizione contrattuale',
        ],
        correctIndex: 0,
      },
    ],
    writing: {
      minWords: 160,
      titleIt: 'Prova Scritta Ufficiale B2 (Pisanje · Saggio Argomentativo 170–230 parole)',
      promptHr:
        'Napišite argumentirani esej (170–230 riječi) na temu: "Kako pronaći ravnotežu između gospodarskog rasta od turizma i očuvanja autentičnog života i okoliša u mediteranskim gradovima". Koristite složene rečenice, glagolske priloge (-ći/-vši) i precizne konektore.',
      promptIt:
        'Scrivi un saggio argomentativo strutturato in croato (170–230 parole) su: "Come trovare l’equilibrio tra crescita economica turistica e tutela della vita autentica e dell’ambiente nelle città mediterranee". Usa periodi complessi, connettori avanzati (međutim, bez obzira na, slijedom navedenog) e almeno un gerundio (-ći / -vši).',
      starterHintHr: 'Pitanje održivog razvoja mediteranskih gradova postalo je jedno od ključnih...',
    },
    speaking: {
      minWords: 60,
      titleIt: 'Prova Orale Ufficiale B2 (Govorenje · Discorso Critico Strutturato)',
      promptHr:
        'Iznesite usmeno svoje argumentirano stajalište o ulozi umjetne inteligencije i tehnologije u suvremenom radu i učenju jezika: koje su najveće prilike, a na koje opasnosti moramo paziti?',
      promptIt:
        'Esponi oralmente in croato un’analisi articolata sul ruolo dell’intelligenza artificiale e della tecnologia nel lavoro moderno e nell’apprendimento delle lingue: opportunità, rischi ("dvosjekli mač") e conclusione personale.',
    },
  },
};
