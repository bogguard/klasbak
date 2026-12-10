// The guide for schools that take their own school photos (Dutch). Advice from practice, and
// in the "Met Klasbak" section only what the app does today. **bold** is the only markup.
export default {
  path: '/schoolfotos/',
  meta: {
    title: 'Zelf schoolfotograaf zijn: de handleiding | Klasbak',
    description:
      'Schoolfoto’s nemen met je eigen team: welk materiaal je nodig hebt, hoe je de camera instelt, licht, de klasfoto, de organisatie van de dag, omgaan met kinderen, nabewerken en privacy. Met een ouderbrief en een checklist.',
  },
  link: 'Handleiding zelf fotograferen',
  hero: {
    eyebrow: 'Handleiding · Schoolfoto’s',
    title: 'Zelf schoolfotograaf zijn',
    lead: 'Mooie schoolfoto’s vragen geen dure fotograaf, wel een goede voorbereiding. Deze handleiding neemt je mee van het materiaal tot het strookje voor de ouders, met de tips van een beroepsfotograaf.',
    facts: [
      { value: '± 2 min', label: 'per leerling, klasfoto inbegrepen' },
      { value: '2', label: 'mensen per fotohoek' },
      { value: '€150', label: 'om materiaal een dag te huren' },
    ],
    print: 'Afdrukken',
  },
  toc: 'Inhoud',
  sections: [
    {
      id: 'kort',
      title: 'In het kort',
      intro:
        'Wie maar vijf minuten heeft: dit zijn de afspraken die het verschil maken tussen kiekjes en schoolfoto’s.',
      blocks: [
        {
          type: 'rules',
          items: [
            {
              title: 'Alles vast',
              text: 'Camera manueel, vaste witbalans, statief en kruk op een tape-kruisje. Dan lijkt elke foto op de vorige.',
            },
            {
              title: 'Licht van de flits',
              text: 'Een flitser met een grote softbox geeft van 8u30 tot 15u30 hetzelfde licht. Een raam doet dat niet.',
            },
            {
              title: 'Code, dan portret',
              text: 'Fotografeer bij elk kind eerst de streepjescode, dan de portretten. Klasbak zet ze vanzelf juist.',
            },
            {
              title: 'Een helper',
              text: 'Iemand die het volgende kind klaarzet, de code toont en kraagjes rechttrekt. Zo blijft de fotograaf bij het kind.',
            },
            {
              title: 'Praten, niet “kaas”',
              text: 'Een vraag stellen geeft een echte lach. Na vier tot acht foto’s is het goed.',
            },
            {
              title: 'Toestemming',
              text: 'Ouders weten vooraf wat er gebeurt en kunnen nee zeggen. Een kind dat niet wil, dwing je niet.',
            },
          ],
        },
      ],
    },
    {
      id: 'materiaal',
      title: 'Wat heb je nodig?',
      intro:
        'Geen topcamera, wel een paar dingen die rust en gelijke foto’s geven. Veel scholen hebben al een camera in huis; tweedehands is prima.',
      blocks: [
        {
          type: 'kit',
          items: [
            {
              name: 'Camera',
              text: 'Een systeemcamera of spiegelreflex van de laatste tien jaar. Een kleinere sensor (APS-C) is genoeg.',
              price: '€300–600',
            },
            {
              name: 'Portretlens',
              text: 'Een 50 mm f/1.8, of 85 mm op een full-frame camera. Geen groothoek: die maakt neuzen groot.',
              price: '€100–250',
            },
            {
              name: 'Lens voor de klasfoto',
              text: 'De standaardlens van de camera (18–55 mm) volstaat.',
              price: 'meestal al in huis',
            },
            {
              name: 'Licht',
              text: 'Twee flitsers of studioflitsen op een lampstatief, een grote softbox (80–120 cm) en een draadloze ontspanner. Met één flitser en een reflectiescherm lukt het ook.',
              price: '€300–500',
            },
            {
              name: 'Achtergrond',
              text: 'Een effen grijze of gebroken witte rol of een opvouwbaar doek, met standaard.',
              price: '€60–120',
            },
            {
              name: 'Kruk',
              text: 'In hoogte verstelbaar en **zonder rugleuning**: kinderen zitten recht en je hoeft weinig bij te stellen.',
              price: '± €40',
            },
            {
              name: 'Statief',
              text: 'Voor de camera, op ooghoogte van het kind. Je handen blijven vrij om te praten.',
              price: '± €50',
            },
            {
              name: 'Kleine dingen',
              text: 'Een tweede geheugenkaart, reservebatterijen, schilderstape, een kam, haarspeldjes, een spiegeltje en een knuffel of handpop voor de kleuters.',
              price: '± €30',
            },
          ],
        },
        {
          type: 'tip',
          title: 'Eerst huren of lenen',
          text: 'Een fotoverhuurder geeft je camera, lens, flitsers en achtergrond voor een dag voor zo’n €100 à €150. Of vraag rond: vaak heeft een ouder of collega het materiaal al. Een eigen pakket kost ongeveer €800–1.500 en gaat jaren mee.',
        },
        {
          type: 'note',
          title: 'En met een gsm?',
          text: 'Het kan, maar alleen als het echt niet anders kan. Gebruik dan de 2x- of 3x-lens, nooit de gewone groothoek, zet de gsm op een statief en zorg voor veel zacht licht. De gsm-portretstand vervaagt haar en oren vaak raar: zet hem uit.',
        },
      ],
    },
    {
      id: 'instellingen',
      title: 'De camera instellen',
      intro:
        'Zet alles vast voor je begint en raak het daarna niet meer aan. Automatisch kiest de camera bij elk kind iets anders, en dan zie je dat op de klaslijst.',
      blocks: [
        {
          type: 'settings',
          caption: 'Een goed vertrekpunt met flitsers',
          items: [
            { label: 'Stand', value: 'M' },
            { label: 'Sluitertijd', value: '1/200' },
            { label: 'Diafragma', value: 'f/8' },
            { label: 'ISO', value: '100' },
            { label: 'Witbalans', value: '5500 K' },
            { label: 'Bestand', value: 'RAW+JPEG' },
            { label: 'Kleurruimte', value: 'sRGB' },
            { label: 'Scherpstellen', value: '1 punt' },
          ],
        },
        {
          type: 'list',
          items: [
            '**Manueel (M).** Sluitertijd 1/160 à 1/200 s: sneller kan de flits meestal niet volgen.',
            '**f/5.6 tot f/8.** f/1.8 klinkt mooi, maar dan is het ene oog scherp en het andere niet. Bij kinderen die bewegen is f/8 veiliger.',
            '**ISO 100 à 200.** De flits geeft licht genoeg; een lage ISO geeft een gladde huid zonder korrel.',
            '**Vaste witbalans**, in Kelvin of afgesteld op een grijskaart. Anders heeft elk kind een andere huidskleur.',
            '**RAW en JPEG fijn.** De JPEG gaat naar de ouders; het RAW-bestand redt een foto die net te donker is.',
            '**sRGB.** Telefoons en fotocentrales tonen Adobe RGB flets.',
            '**Eén scherpstelpunt** op het oog dat het dichtst bij de camera is, of oog-AF als je camera dat kan.',
            '**De klok van de camera juist zetten**, op de ochtend zelf. Klasbak zet de foto’s op volgorde van dat tijdstip.',
          ],
        },
        {
          type: 'tip',
          title: 'Eén testfoto op 100%',
          text: 'Neem bij de start een foto van een collega en zoom in tot 100% op het scherm van de camera of op een laptop. Zijn de wimpers scherp? Is de huid niet te licht? Pas dan nu aan, niet na drie klassen.',
        },
      ],
    },
    {
      id: 'licht',
      title: 'Licht en opstelling',
      intro:
        'De klassieke opstelling is eenvoudig: één groot, zacht licht schuin vooraan, en iets aan de andere kant om de schaduw wat op te vullen.',
      blocks: [
        {
          type: 'diagram',
          caption: 'Van bovenaf gezien',
          legend: [
            'Achtergrond',
            'Kind op de kruk',
            'Hoofdlicht: een softbox onder 45°',
            'Reflectiescherm of een zwakkere flits',
            'Camera op statief, op ooghoogte van het kind',
          ],
          labels: {
            toBackground: '1,5–2 m',
            toCamera: '2–3 m',
          },
        },
        {
          type: 'list',
          items: [
            '**Hoofdlicht schuin vooraan, onder 45°**, iets boven ooghoogte en zo dicht als het statief toelaat. Dichtbij is zachter.',
            '**Aan de andere kant** een wit reflectiescherm of een tweede flits op halve kracht. Zo wordt de schaduw naast de neus zacht, niet zwart.',
            '**1,5 à 2 meter tot de achtergrond.** Dan valt er geen schaduw op en wordt de achtergrond mooi effen.',
            '**Tape op de vloer** voor de kruk, het statief en de lampen. Schuift er iets, dan zet je het in een seconde terug.',
            '**Een eigen hoek**, weg van een raam met zon en uit de doorgang. Een klaslokaal of de turnzaal met een paar stoelen voor wie wacht is ideaal.',
          ],
        },
        {
          type: 'tip',
          title: 'Brillen',
          text: 'Zie je het licht in de glazen? Zet de softbox hoger en meer opzij, of vraag het kind de kin een heel klein beetje te laten zakken. Bril afzetten hoeft niet: zo kennen de ouders hun kind.',
        },
        {
          type: 'note',
          title: 'Liever met raamlicht?',
          text: 'Een groot raam zonder directe zon geeft prachtig licht. Maar het verandert in de loop van de dag: zet de witbalans dan om het uur opnieuw en kijk elke klas een testfoto na.',
        },
      ],
    },
    {
      id: 'klasfoto',
      title: 'De klasfoto',
      intro:
        'Twintig kinderen die tegelijk goed kijken: het is een spel van voorbereiding en snelheid.',
      blocks: [
        {
          type: 'list',
          items: [
            '**Buiten in de schaduw of bij bewolkt weer** is het mooiste licht. Binnen: een grote ruimte, met het licht gelijk over de hele groep.',
            '**Drie rijen**: zitten, staan, en achteraan op een bank. De grootsten achteraan, en elk hoofd tussen twee hoofden van de rij ervoor (“door de raampjes kijken”).',
            '**Van iets hoger fotograferen**, vanaf een trapladder. Dan zie je ook de gezichten achteraan.',
            '**f/8 en de standaardlens rond 35 mm.** Zo is iedereen scherp, van de eerste tot de laatste rij.',
            '**Acht tot tien foto’s snel na elkaar.** Er knippert altijd iemand; later kies je de beste, of plak je in een bewerkingsprogramma een paar ogen uit de foto ernaast.',
            '**Tel de koppen** voor je begint, en vergeet de leerkracht niet.',
          ],
        },
      ],
    },
    {
      id: 'dag',
      title: 'De fotodag organiseren',
      intro:
        'Een goede dag hangt af van een goede planning. Reken anderhalf à twee minuten per kind: een klas van 22 is dan in zo’n 45 minuten klaar, klasfoto inbegrepen. Met twee fotohoeken gaat het dubbel zo snel.',
      blocks: [
        {
          type: 'roles',
          items: [
            {
              title: 'De fotograaf',
              text: 'Blijft bij de camera en bij het kind. Praat, maakt grapjes en kijkt elke paar foto’s even op het scherm.',
            },
            {
              title: 'De helper',
              text: 'Roept het volgende kind, toont de streepjescode aan de camera, trekt kraagjes recht en vinkt af op de klaslijst.',
            },
            {
              title: 'De leerkracht',
              text: 'Brengt de klas in kleine groepjes, met wie gekamd en klaar is, en houdt de rest bezig in de klas.',
            },
          ],
        },
        {
          type: 'timeline',
          items: [
            {
              time: 'Week ervoor',
              text: 'Ouderbrief mee, toestemming verzameld, klaslijsten afgedrukt, proefopstelling met leerkrachten.',
            },
            {
              time: '07:45',
              text: 'Opstellen volgens de tape, testfoto’s nakijken op 100%, cameraklok controleren.',
            },
            {
              time: '08:30',
              text: 'De eerste klas. Begin met een oudere klas: die is vlot en je komt in je ritme.',
            },
            {
              time: '10:00',
              text: 'Korte pauze: batterijen, een geheugenkaart wisselen, een testfoto.',
            },
            {
              time: '12:00',
              text: 'Middag. De kaart van de ochtend al opladen in Klasbak geeft rust.',
            },
            {
              time: '14:30',
              text: 'Laatste klas, daarna de inhaalronde voor wie afwezig was of nog ontbreekt.',
            },
            {
              time: '15:30',
              text: 'Opruimen. Kijk in Klasbak wie nog geen foto heeft, voor de fotograaf vertrekt.',
            },
          ],
        },
        {
          type: 'tip',
          title: 'Kleuters na een pauze',
          text: 'Kleuters zijn het rustigst na een pauze en vóór het middageten. Plan ze niet als laatste: na een lange dag wachten lukt niemand een lach.',
        },
      ],
    },
    {
      id: 'klasbak',
      title: 'Zo werk je met Klasbak',
      intro:
        'Schoolfotografen werken al jaren zo: eerst een foto van een kaartje met de naam, dan de portretten. Klasbak doet hetzelfde met een streepjescode, en zet elke foto vanzelf bij het juiste kind.',
      blocks: [
        {
          type: 'steps',
          items: [
            {
              title: 'Fotodag aanmaken',
              text: 'Wie de schoolfoto’s beheert, maakt in Beheer → Schoolfoto’s een fotodag aan. Duid meteen aan wie **niet op de foto mag**: die kinderen slaan we over.',
            },
            {
              title: 'Klaslijsten afdrukken',
              text: 'Per klas een lijst met een streepjescode per leerling en bovenaan een code voor de klasfoto. De leerlingenkaart van de schoolbib werkt ook.',
            },
            {
              title: 'Code, dan portretten',
              text: 'Fotografeer bij elk kind eerst zijn of haar streepjescode, **met de code in het midden van de foto**, dan de portretten. Voor de klasfoto fotografeer je eerst de klasfotocode.',
            },
            {
              title: 'De hele kaart opladen',
              text: 'Kies “Foto’s opladen” en sleep de hele geheugenkaart erin. Klasbak sorteert op het tijdstip van de camera en haalt locatie- en cameragegevens eruit, zonder iets aan de kwaliteit te veranderen. Werk je met twee camera’s? Laad elke kaart apart op.',
            },
            {
              title: 'Nakijken',
              text: 'Per klas zie je wie al foto’s heeft en wie niet. Een foto bij de verkeerde of bij niemand? Open ze, typ een naam en druk op Enter. Verwijder meteen de foto’s met gesloten ogen: de ouders krijgen alles wat er staat.',
            },
            {
              title: 'Openzetten en strookjes',
              text: 'Wie de schoolfoto’s beheert, kiest tot wanneer ouders kunnen downloaden (standaard 30 dagen, ten laatste 31 augustus) en drukt per klas de strookjes af. Ouders scannen de QR-code en bewaren de originele foto’s. Daarna wordt alles gewist.',
            },
          ],
        },
        {
          type: 'tip',
          title: 'Een fotograaf of een ouder die helpt?',
          text: 'Geef die een eigen account met de toegang **Schoolfoto’s: opladen**. Die kan foto’s opladen en sorteren, maar ziet geen codes en zet niets open voor de ouders.',
        },
      ],
    },
    {
      id: 'kinderen',
      title: 'Omgaan met kinderen',
      intro:
        'Een schoolfoto is geslaagd als het kind er als zichzelf op staat. Dat lukt niet met trucjes, wel met een rustige, vriendelijke aanpak.',
      blocks: [
        {
          type: 'dodont',
          do: {
            title: 'Wel',
            items: [
              'Zak door je knieën en zeg de naam van het kind.',
              'Stel een vraag: “Wat heb je vandaag in je brooddoos?”',
              'Toon de foto op het schermpje: dat stelt verlegen kinderen gerust.',
              'Laat een verlegen kind een vriendje meenemen dat even naast de camera staat.',
              'Bij kleuters: een knuffel of handpop bovenop de camera.',
            ],
          },
          dont: {
            title: 'Niet',
            items: [
              '“Zeg eens kaas”: dat geeft een geforceerde lach.',
              'Haar en kleren zelf aanraken zonder het te vragen.',
              'Een kind dwingen dat niet wil.',
              'Kinderen die niet op de foto mogen apart zetten of benoemen: houd het discreet.',
              'Alleen met een kind achter een gesloten deur: altijd twee volwassenen of een open deur.',
            ],
          },
        },
        {
          type: 'list',
          items: [
            '**Kleuters**: kort en speels. Twee of drie goede foto’s is al veel; na een minuut is de aandacht weg.',
            '**Lager**: humor werkt. Een grapje over de leerkracht doet wonderen.',
            '**Secundair**: vraag wat ze zelf willen, toon de foto en laat ze eventueel nog eens opnieuw proberen. Respect geeft een betere foto dan een grap.',
          ],
        },
      ],
    },
    {
      id: 'nabewerken',
      title: 'Nabewerken',
      intro:
        'Met een goede opstelling is er weinig na te bewerken. Wil je toch wat bijsturen, houd het dan licht en gelijk voor iedereen.',
      blocks: [
        {
          type: 'list',
          items: [
            '**Gratis programma’s**: darktable of RawTherapee. Betalend: Lightroom.',
            '**Eén instelling voor de hele reeks** (belichting, witbalans), dan de foto’s een voor een nakijken.',
            '**Hoogstens een kruimel of een puistje** wegwerken. Gezichten van kinderen pas je niet aan.',
            '**Exporteren als JPEG in sRGB**, kwaliteit 90 à 95, lange zijde 4.000 à 6.000 pixels.',
            '**Exporteer de foto’s van de streepjescodes mee** en laat het opnametijdstip in de bestanden staan (dat is standaard zo). Anders weet Klasbak niet meer welke foto bij wie hoort.',
          ],
        },
        {
          type: 'note',
          title: 'Geen tijd om na te bewerken?',
          text: 'Laad de JPEG’s rechtstreeks van de kaart op. Met vaste instellingen en een goede flits zijn ze meteen klaar voor de ouders.',
        },
      ],
    },
    {
      id: 'privacy',
      title: 'Toestemming en privacy',
      intro:
        'Foto’s van kinderen zijn persoonsgegevens. Met een paar duidelijke afspraken is dat goed geregeld.',
      blocks: [
        {
          type: 'list',
          items: [
            '**Vraag de ouders vooraf om toestemming**, met de ouderbrief hieronder. Bij oudere leerlingen (vanaf ongeveer 12 jaar) vraag je ook hun eigen mening.',
            '**Schoolfoto’s zijn voor de ouders.** Wil je een foto ook op de website of in de schoolkrant, dan vraag je daar apart toestemming voor.',
            '**Wie fotografeert, houdt geen kopie.** Werk met de camera en de kaarten van de school, en wis de kaarten zodra de foto’s in Klasbak staan. Een ingehuurde fotograaf zet dat in een verwerkersovereenkomst.',
            '**Klasbak helpt**: locatie- en cameragegevens gaan uit de foto’s, ouders zien alleen de foto’s van hun eigen kind (en de klasfoto), en na de gekozen datum wordt alles gewist.',
            '**Op de klasfoto staan ook andere kinderen.** Vraag de ouders in de brief om die niet publiek te delen op sociale media.',
          ],
        },
      ],
    },
    {
      id: 'brief',
      title: 'Ouderbrief en checklist',
      intro: 'Pas de brief aan voor jullie school, en neem de checklist mee op de dag zelf.',
      blocks: [
        {
          type: 'letter',
          title: 'Ouderbrief',
          copy: 'Tekst kopiëren',
          copied: 'Gekopieerd',
          text: `Beste ouders

Op [datum] nemen we op school de schoolfoto’s: een portret van elk kind en een foto van de klas. We doen dat dit jaar zelf, met [naam van de fotograaf].

Een paar tips:
• Effen kleren staan het mooist. Fijne streepjes, grote logo’s en opdrukken liever niet.
• Een bril mag gewoon op.
• Is uw kind die dag afwezig? Dan is er een inhaalmoment op [datum].

Na de fotodag krijgt uw kind een strookje met een persoonlijke code. Daarmee downloadt u de foto’s, tot de datum op het strookje. Daarna worden ze gewist. [Prijs: de foto’s zijn gratis / kosten € …]

Op de klasfoto staan ook andere kinderen. Deel die alstublieft niet publiek op sociale media.

Wilt u niet dat uw kind gefotografeerd wordt? Laat het ons weten voor [datum] via [e-mail of het strookje hieronder]. Uw kind wordt dan overgeslagen, zonder dat dat opvalt.

Met vriendelijke groeten
[naam], [school]`,
        },
        {
          type: 'checklist',
          title: 'Checklist voor de dag',
          groups: [
            {
              title: 'De week ervoor',
              items: [
                'Ouderbrief verstuurd en antwoorden verwerkt (“Mag niet op de foto”)',
                'Fotodag aangemaakt in Klasbak',
                'Klaslijsten afgedrukt, per klas in een mapje',
                'Planning per klas doorgegeven aan de leerkrachten',
                'Proefopstelling gedaan, tape op de vloer',
              ],
            },
            {
              title: 'De ochtend zelf',
              items: [
                'Batterijen opgeladen, lege geheugenkaarten mee',
                'Cameraklok juist, camera op M, RAW+JPEG, sRGB',
                'Vaste witbalans en testfoto op 100% bekeken',
                'Kam, spiegeltje, haarspeldjes, knuffel klaar',
              ],
            },
            {
              title: 'Na de dag',
              items: [
                'Elke kaart apart opgeladen in Klasbak',
                'Nagekeken: iedereen een foto, niets meer bij “Nog niet toegewezen”',
                'Mislukte foto’s verwijderd',
                'Inhaalmoment gepland voor wie nog ontbreekt',
                'Geheugenkaarten gewist',
                'Opengezet voor ouders en strookjes uitgedeeld',
              ],
            },
          ],
        },
      ],
    },
  ],
  cta: {
    title: 'Schoolfoto’s in eigen beheer?',
    text: 'Klasbak zet elke foto bij het juiste kind en geeft de ouders een code. Vragen of een rondleiding? Mail ons.',
    button: 'Mail naar',
    back: 'Meer over Klasbak',
  },
};
