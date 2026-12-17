// =========================================
// Supermarkt-Abteilungen für die Einkaufsliste (js/shopping.js)
// =========================================
// Ordnet eine Zutat ("500 g Hähnchenbrust", "2 моркови", "1 can tomatoes")
// einer Abteilung zu – grob in der Reihenfolge, in der man durch den Laden geht.
// Stichwörter in de/ru/en, verglichen ohne Akzente/Umlaute (RecipeUI.normalize):
//   ab 4 Buchstaben: steckt irgendwo im Wort ("hähnchen" in "Hähnchenbrust")
//   kürzer:          Wort fängt damit an oder hört damit auf ("öl" in "Rapsöl")
// Die erste passende Gruppe in MATCH_ORDER gewinnt; nichts passt -> "other".
(function () {
  const AISLES = [
    { id: "produce", icon: "🥦" },
    { id: "bakery", icon: "🥖" },
    { id: "meat", icon: "🥩" },
    { id: "dairy", icon: "🧀" },
    { id: "pantry", icon: "🍝" },
    { id: "spices", icon: "🧂" },
    { id: "frozen", icon: "❄️" },
    { id: "drinks", icon: "🥤" },
    { id: "other", icon: "🛒" },
  ];

  const WORDS = {
    // Zuerst: Sachen, die sonst wegen eines Wortteils falsch landen ("Hähnchenbrühe", "Tomatenmark")
    pantryFirst:
      "brühe brühwürfel fond tomatenmark passata konserve dose backpulver hefe vanillezucker natron salzgurk essiggurk gewürzgurk sauerkraut balsam " +
      "бульон консерв банк разрыхлител дрожж ванильн сод квашен бальзамич " +
      "broth stock bouillon can cans canned tin tins yeast pickled sauerkraut balsamic",
    frozen: "tk tiefkühl tiefgekühlt gefroren замороженн мороженое frozen",
    dairy:
      "milch sahne schmand quark joghurt käse butter mozzarella parmesan feta frischkäse mascarpone ricotta ei eier eigelb eiweiß crème " +
      "молок сливк сметан творог йогурт кефир сыр фет пармезан моцарелл сливочн яйц яиц яйцо ряженк брынз " +
      "milk cream yogurt yoghurt cheese butter egg eggs",
    meat:
      "fleisch hackfleisch rinderhack hähnchen huhn hühnchen pute rind schwein speck schinken wurst salami lachs fisch thunfisch makrele garnelen shrimps hering forelle kalb lamm " +
      "мяс куриц курин филе говядин свинин фарш бекон ветчин колбас сосиск лосос рыб тунец кревет сельд горбуш сайр семг " +
      "meat chicken beef pork mince bacon ham sausage salmon fish tuna herring shrimp prawn turkey lamb",
    spices:
      "salz pfeffer gewürz pulver flocken worcester zimt kümmel oregano getrocknet lorbeer muskat curry senf essig sojasoße sojasauce ketchup mayonnaise öl " +
      "сол специ приправ молот корица лавров уксус горчиц майонез кетчуп соус масл растительн оливков чили зира " +
      "salt spice flakes worcestershire cinnamon cumin oregano dried bay nutmeg mustard vinegar ketchup mayonnaise oil",
    pantry:
      "mehl zucker reis nudeln spaghetti pasta haferflocken grieß linsen bohnen kichererbsen honig nüsse mandeln walnüsse rosinen schokolade kakao stärke paniermehl oliven " +
      "мук сахар рис макарон спагетти лапш паст овсян манк гречк чечевиц фасол нут мед орех миндал изюм шоколад какао крахмал панировоч оливк " +
      "flour sugar rice noodles spaghetti pasta oats lentils beans chickpeas honey nuts almonds walnuts raisins chocolate cocoa starch breadcrumbs olives",
    bakery: "brot brötchen toast baguette tortilla fladenbrot хлеб батон булк лаваш тортиль bread bun baguette tortilla pita",
    produce:
      "tomate gurke zwiebel knoblauch kartoffel möhre karotte paprika zucchini aubergine salat kohl spinat brokkoli blumenkohl pilz champignon " +
      "lauch sellerie bete radieschen petersilie dill schnittlauch koriander minze basilikum ingwer chili avocado " +
      "apfel birne banane zitrone limette orange beeren erdbeere himbeere kirsche traube mango ananas obst gemüse kräuter " +
      "помидор томат огур лук чеснок картоф картош морков перец кабачк баклажан салат капуст кочан ромэн шпинат брокколи гриб шампиньон " +
      "порей сельдер свекл редис петрушк укроп зелен кинз мят базилик имбир авокадо " +
      "яблок груш банан лимон лайм апельсин ягод клубник малин вишн виноград манго ананас " +
      "tomato cucumber onion garlic potato carrot pepper zucchini eggplant lettuce cabbage spinach broccoli cauliflower mushroom " +
      "leek celery beetroot radish parsley dill chives coriander cilantro mint basil ginger chili avocado " +
      "apple pear banana lemon lime orange berries strawberr raspberr cherr grape mango pineapple herbs",
    drinks: "mineralwasser saft wein bier сок вино пиво минеральн juice wine beer",
  };
  // Wortfolgen, die vor den Einzelwörtern geprüft werden
  const PHRASES = {
    pantryFirst: ["соленых огур", "соленых или маринованных огур", "маринованных огур", "tomato paste", "томатная паста", "томатной пасты", "baking powder", "vanilla sugar", "ванильный сахар"],
    spices: ["black pepper", "ground pepper", "черный перец", "черного перца", "молотый перец", "soy sauce"],
  };
  const MATCH_ORDER = ["pantryFirst", "frozen", "dairy", "meat", "spices", "pantry", "bakery", "produce", "drinks"];
  const AISLE_OF = { pantryFirst: "pantry" };
  const CYRILLIC = /[а-я]/;

  const norm = (s) => (window.RecipeUI ? window.RecipeUI.normalize(s) : String(s).toLowerCase());
  let compiled = null;
  function compile() {
    compiled = MATCH_ORDER.map((group) => ({
      aisle: AISLE_OF[group] || group,
      phrases: (PHRASES[group] || []).map(norm),
      words: norm(WORDS[group]).split(/\s+/).filter(Boolean),
    }));
  }

  // Kurze Stichwörter: russisch = Wortanfang ("лук" -> "луковица"),
  // sonst ganzes Wort oder Wortende ("öl" -> "Rapsöl", aber "ei" nicht in "eine")
  function matches(word, kw) {
    if (kw.length >= 4) return word.includes(kw);
    if (CYRILLIC.test(kw)) return word.startsWith(kw);
    return word === kw || word.endsWith(kw);
  }

  function aisleOf(text) {
    if (!compiled) compile();
    const clean = norm(text).replace(/\(.*?\)/g, " ");
    const words = clean.split(/[^\p{L}]+/u).filter(Boolean);
    for (const group of compiled) {
      if (group.phrases.some((p) => clean.includes(p))) return group.aisle;
      if (group.words.some((kw) => words.some((w) => matches(w, kw)))) return group.aisle;
    }
    return "other";
  }

  const order = (id) => AISLES.findIndex((a) => a.id === id);

  window.Aisles = { list: AISLES, aisleOf, order };
})();
