// Azeroth-temat för Ping: språk, unit frames, emotes, loot, ding och achievements.
//
// Vanligt script som laddas EFTER app.js och delar dess globala scope. Allt är
// ett lager ovanpå: när data-theme inte är "wow" återställs texterna och
// tilläggen göms av CSS (.wow-only). Inget i databasen ändras — emotes, loot och
// ding skickas som vanliga textmeddelanden som går att läsa i alla teman.
(function () {
  "use strict";

  const root = document.documentElement;
  const isOn = () => root.getAttribute("data-theme") === "wow";
  const $ = (s, el = document) => el.querySelector(s);
  const cap = (s) => (s ? s[0].toUpperCase() + s.slice(1) : "");
  const pick = (a) => a[Math.floor(Math.random() * a.length)];
  const calm = () => window.matchMedia("(prefers-reduced-motion: reduce)").matches;

  // Det här följer kontot (tabellen wow_saves). Resten gäller bara webbläsaren.
  const SAVED = [
    "purse", "paid", "bag", "pets", "companion", "wild", "wild-next", "wild-rare", "grip",
    "quests", "achievements", "class-changes", "levels", "seen-dings", "seen-gifts",
  ];

  const store = {
    get(key, fallback) {
      try {
        const v = JSON.parse(localStorage.getItem("ping-wow-" + key));
        return v == null ? fallback : v;
      } catch (e) {
        return fallback;
      }
    },
    set(key, v) {
      try {
        localStorage.setItem("ping-wow-" + key, JSON.stringify(v));
      } catch (e) {}
      if (SAVED.includes(key)) saveSoon();
    },
  };

  function node(tag, cls, text) {
    const n = document.createElement(tag);
    if (cls) n.className = cls;
    if (text != null) n.textContent = text;
    return n;
  }

  // ── Klasser ────────────────────────────────────────────────
  const CLASSES = {
    warrior: "Warrior",
    paladin: "Paladin",
    hunter: "Hunter",
    rogue: "Rogue",
    priest: "Priest",
    shaman: "Shaman",
    mage: "Mage",
    warlock: "Warlock",
    monk: "Monk",
    druid: "Druid",
    deathknight: "Death Knight",
    demonhunter: "Demon Hunter",
    evoker: "Evoker",
  };

  // Pixelikonerna byggs med scripts/build_wow_icons.py. Klasserna heter som ovan.
  function icon(name, cls) {
    const img = new Image();
    img.alt = "";
    img.className = "wow-icon" + (cls ? " " + cls : "");
    // Målade bilder: avatarer, prylar och mynt. Resten är pixelikoner.
    img.src = /^(av|it|coin)-/.test(name) ? `/assets/wow/art/${name}.png` : `/assets/wow/icons/${name}.svg`;
    return img;
  }

  // id: [namn, vad de säger i väljaren]. Bilderna byggs med scripts/build_wow_art.py.
  const AVATARS = {
    driftmagikern: ["Driftmagikern", "Har jour. Har alltid haft jour."],
    aggro: ["Syster Aggro", "Det där är inte brutet. Gå tillbaka in."],
    sirplat: ["Sir Plåt", "Modig. Utanpå."],
    paladoggen: ["Paladoggen", "Svor en ed. Fick ett kex."],
    barbro: ["Barbro Barbaren", "Läste manualen. Slogs med den."],
    skuggposten: ["Skuggposten", "Din hemlighet är på väg. Underskrift krävs."],
    drottningen: ["Drottningen av Prod", "Deployar på fredagar. Ingen säger emot."],
    nekromissen: ["Nekromissen", "Har nio liv. De flesta är lånade."],
    gnist: ["Gnist", "Det ska låta så."],
    hamnfogden: ["Hamnfogden", "Din räkmacka är beslagtagen."],
    cachetomten: ["Cachetomten", "Har du varit snäll? Töm cachen ändå."],
    kvack: ["Greve Kvack", "Har invändningar. Framför dem långsamt."],
    pip: ["Pip", "Mår bra. Fråga inte om lampan."],
    rotvaktaren: ["Rotvaktaren", "Har root. Och grenar."],
    mycelia: ["Mycelia", "Är ett nätverk. Bokstavligen."],
    gastkonto: ["Gästkonto", "Saknar behörighet att presentera sig."],
  };
  // De första avatarerna är utbytta. Den som valt en sådan får närmaste släkting.
  const OLD_FACES = {
    king: "sirplat", queen: "drottningen", orc: "aggro", elf: "rotvaktaren", bull: "barbro", bear: "paladoggen",
    gorilla: "barbro", cat: "nekromissen", dog: "paladoggen", frog: "kvack", rabbit: "mycelia", alien: "gnist",
    robot: "pip", nerd: "driftmagikern", skull: "skuggposten", zombie: "gastkonto",
  };

  function known(map, key) {
    if (typeof key !== "string") return null;
    if (map === AVATARS && Object.hasOwn(OLD_FACES, key)) key = OLD_FACES[key];
    return Object.hasOwn(map, key) ? key : null;
  }

  // Klass och avatar följer med i samma presence-kanal som online-prickarna.
  // Det senast sedda sparas lokalt så att ramen är rätt även när vännen är
  // offline. field: "klass" eller "avatar".
  function lookOf(userId, field, own, cache, valid) {
    if (currentUser && userId === currentUser.id) return known(valid, store.get(own, null));
    const seen = store.get(cache, {});
    try {
      const metas = presenceChannel ? presenceChannel.presenceState()[userId] : null;
      // Bara metas som bär utseendet räknas; app.js skickar en utan först.
      const latest = metas && metas.filter((m) => m && field in m).pop();
      const live = latest && known(valid, latest[field]);
      if (latest && (seen[userId] || null) !== live) {
        seen[userId] = live;
        store.set(cache, seen);
      }
    } catch (e) {}
    return known(valid, seen[userId]);
  }
  const classOf = (userId) => lookOf(userId, "klass", "class", "classes", CLASSES);
  const avatarOf = (userId) => lookOf(userId, "avatar", "avatar", "avatars", AVATARS);

  function shareLook(tries = 20) {
    const klass = store.get("class", null);
    const avatar = store.get("avatar", null);
    if (!currentUser) return;
    if (presenceChannel && presenceChannel.state === "joined") {
      presenceChannel.track({ online_at: new Date().toISOString(), klass, avatar });
    } else if (tries > 0) {
      setTimeout(() => shareLook(tries - 1), 500);
    }
  }

  // Utseendet bor i profiles (avatar, wow_class) så att det följer kontot. Det
  // lokala är en kopia, och reservplan om kolumnerna saknas eller nätet strular:
  // osparade ändringar märks "look-dirty" och skickas vid nästa inloggning.
  async function saveLook() {
    shareLook();
    store.set("look-dirty", true);
    store.set("look-owner", currentUser.id);
    const { error } = await sb
      .from("profiles")
      .update({ avatar: store.get("avatar", null), wow_class: store.get("class", null) })
      .eq("id", currentUser.id)
      .select("id")
      .single();
    if (error) console.warn("Utseendet sparades bara lokalt:", error.message);
    else store.set("look-dirty", false);
  }

  async function loadOwnLook() {
    const id = currentUser.id;
    const owner = store.get("look-owner", null);
    if (owner && owner !== id) {
      // En annan användare var inloggad i samma webbläsare.
      store.set("avatar", null);
      store.set("class", null);
      store.set("look-dirty", false);
    }
    store.set("look-owner", id);
    // Val som gjordes innan kolumnerna fanns har aldrig sparats, så skicka upp dem.
    const chosen = store.get("avatar", null) || store.get("class", null);
    if (store.get("look-dirty", !!chosen)) return saveLook();
    const { data, error } = await sb.from("profiles").select("id, avatar, wow_class").eq("id", id).single();
    if (error || !data || !currentUser || currentUser.id !== id) return;
    if (store.get("look-dirty", false)) return; // något valdes medan vi väntade
    store.set("avatar", known(AVATARS, data.avatar));
    store.set("class", known(CLASSES, data.wow_class));
    store.set("look-dirty", false);
    shareLook();
    decorateFrames();
  }

  async function loadFriendLooks() {
    const ids = contacts
      .filter((c) => c.status === "accepted")
      .map((c) => (c.requester_id === currentUser.id ? c.addressee_id : c.requester_id));
    if (!ids.length) return;
    const { data, error } = await sb.from("profiles").select("id, avatar, wow_class").in("id", ids);
    if (error || !data) return;
    const avatars = store.get("avatars", {});
    const classes = store.get("classes", {});
    data.forEach((p) => {
      avatars[p.id] = p.avatar;
      classes[p.id] = p.wow_class;
    });
    store.set("avatars", avatars);
    store.set("classes", classes);
    decorateFrames();
  }

  const levelOf = (userId) => (store.get("levels", {})[userId] || {}).level || "??";

  // ── Språk ──────────────────────────────────────────────────
  const TEXT = [
    ["#auth-titletext", "ping@azeroth: "],
    ["#auth-tabs [data-tab=login]", "enter world"],
    ["#auth-tabs [data-tab=signup]", "ny karaktär"],
    ["#login-form button[type=submit]", "ENTER WORLD"],
    ["#signup-form button[type=submit]", "SKAPA KARAKTÄR"],
    ["#forgot-form button[type=submit]", "SKICKA BREVDUVA"],
    ["#forgot-link", "tappat lösenordet i en dungeon?"],
    ["#contacts-section h3", "Vänner online & AFK"],
    ["#pending-requests h3", "Vill gå med i din grupp"],
    ["#invite-open-btn", "Summona en vän"],
    ["#chat-placeholder p", "Ingen target. Välj en vän att viska till."],
    ["#drop-zone-inner p", "Lägg loot i bagen eller "],
    [".file-label", "öppna bagen"],
    ["#logout-btn", "Camp & logga ut"],
    ["#invite-title", "~/summon"],
    [".invite-intro", "Klicka på portalen. Det är din tur att klicka på portalen."],
    ["#settings-title", "~/interface"],
    ["#kbd-cheatsheet-title", "~/keybinds"],
    ["#settings-tab-profile", "Karaktär"],
    ["#settings-tab-appearance", "Interface"],
    ["#settings-tab-security", "Vault"],
    ["#settings-panel-profile h3", "Karaktär"],
    ["#settings-panel-profile header p", "Namnbyte. Helt gratis, till skillnad från hos vissa."],
    ["#settings-panel-appearance h3", "Interface"],
    ["#settings-panel-appearance header p", "Inga addons krävs."],
    ["#settings-panel-security h3", "Vault"],
    ["#settings-panel-security header p", "Byt lösenord innan någon länsar guildbanken."],
  ];
  const ATTRS = [
    ["#login-email", "placeholder", "Kontonamn (e-post)..."],
    ["#signup-email", "placeholder", "Kontonamn (e-post)..."],
    ["#signup-username", "placeholder", "Karaktärens namn..."],
    ["#contact-search", "placeholder", "Sök hjälte..."],
    ["#text-input", "placeholder", "Viska något. Eller /help, noob."],
    ["#emoji-search", "placeholder", "Sök emote…"],
    ["#kbd-palette-input", "placeholder", "Byt target…"],
    ["#gallery-btn", "title", "Banken (filer)"],
    ["#disappearing-btn", "title", "Despawn-timer (försvinnande meddelanden)"],
    ["#settings-btn", "title", "Interface (inställningar)"],
  ];
  const AUTH = {
    login: ["$ ./azeroth --realm=ping", "&check; realm online. ingen kö.", "välkommen tillbaka, hjälte."],
    signup: ["$ ./azeroth --new-character", "&check; realm online. ingen kö.", "level 1. alla börjar där."],
    forgot: ["$ ./azeroth --corpse-run", "", "ange din e-post så skickar vi vägen tillbaka till kroppen."],
    reset: ["$ ./azeroth --respec", "", "välj ett nytt lösenord. respec är gratis."],
  };

  const originals = new Map();
  const directText = (el) =>
    [...el.childNodes].find((n) => n.nodeType === 3 && n.nodeValue.trim()) || null;

  function translate(on) {
    if (on && originals.size) return;
    if (!on && !originals.size) return;
    TEXT.forEach(([sel, txt]) => {
      const el = $(sel);
      const t = el && directText(el);
      if (!t) return;
      if (on) {
        originals.set(sel, t.nodeValue);
        t.nodeValue = txt;
      } else if (originals.has(sel)) t.nodeValue = originals.get(sel);
    });
    ATTRS.forEach(([sel, attr, txt]) => {
      const el = $(sel);
      const key = sel + "@" + attr;
      if (!el) return;
      if (on) {
        originals.set(key, el.getAttribute(attr));
        el.setAttribute(attr, txt);
      } else if (originals.has(key)) el.setAttribute(attr, originals.get(key));
    });
    Object.entries(AUTH).forEach(([k, [cmd, status, greeting]]) => {
      const s = AUTH_STATES[k];
      if (on) {
        originals.set("auth-" + k, { ...s });
        Object.assign(s, { cmd, status, greeting });
      } else if (originals.has("auth-" + k)) Object.assign(s, originals.get("auth-" + k));
    });
    const path = $("#auth-path").textContent;
    const state = Object.keys(AUTH_STATES).find((k) => AUTH_STATES[k].path === path);
    if (state) setAuthState(state);
    document.title = on ? "Ping · Azeroth" : "Ping";
    if (!on) originals.clear();
  }

  // ── Ljud (WebAudio, inga filer) ────────────────────────────
  let audio = null;
  function play(notes, type = "square", gain = 0.05) {
    if (localStorage.getItem("ping-muted") === "1") return;
    // Före första klicket blockerar webbläsaren ljud; köa inte upp det till senare.
    if (navigator.userActivation && !navigator.userActivation.hasBeenActive) return;
    try {
      audio = audio || new (window.AudioContext || window.webkitAudioContext)();
      if (audio.state === "suspended") audio.resume();
      const t0 = audio.currentTime + 0.02;
      notes.forEach(([freq, at, len]) => {
        const o = audio.createOscillator();
        const g = audio.createGain();
        o.type = type;
        o.frequency.value = freq;
        g.gain.setValueAtTime(gain, t0 + at);
        g.gain.exponentialRampToValueAtTime(0.0001, t0 + at + len);
        o.connect(g).connect(audio.destination);
        o.start(t0 + at);
        o.stop(t0 + at + len);
      });
    } catch (e) {}
  }
  const SOUND = {
    whisper: () => play([[659, 0, 0.12], [988, 0.09, 0.3]], "triangle", 0.12),
    ding: () =>
      play([[294, 0, 0.18], [440, 0.12, 0.18], [587, 0.24, 0.18], [740, 0.36, 0.22], [880, 0.5, 1.3], [587, 0.5, 1.3], [1175, 0.66, 1.4]]),
    achievement: () => play([[523, 0, 0.14], [784, 0.12, 0.6], [1047, 0.12, 0.6]], "triangle", 0.12),
    coins: () => play([[1319, 0, 0.08], [1760, 0.07, 0.1], [1568, 0.15, 0.08], [2093, 0.22, 0.25]], "triangle", 0.1),
    nope: () => play([[196, 0, 0.12], [147, 0.12, 0.25]]),
  };

  const basePlayPing = playPing;
  playPing = function () {
    if (isOn()) SOUND.whisper();
    else basePlayPing();
  };

  // ── Meddelanden: emotes, /roll, loot och ding ──────────────
  const RARITY = {
    vanlig: "common",
    ovanlig: "uncommon",
    sällsynt: "rare",
    episk: "epic",
    legendarisk: "legendary",
  };
  const RE_ACTION = /^\* ([\s\S]+) \*$/;
  const RE_ROLL = /slår \d+ \(1–\d+\)\.$/;
  const RE_DUEL = /^\* .+? utmanar .+? på duell! .+ \*$/;
  const RE_DING = /^\* DING! (.+?) når level (\d{1,3})! Grats! \*$/;
  const RE_GOLD = /^\* (.+?) ger (.+?) ((?:\d{1,7}[gsk] ?)+)\. \*$/;
  const RE_LOOT =
    /^\* (.+?) får loot: \[(.+?)\] \((vanlig|ovanlig|sällsynt|episk|legendarisk)\)(?: \| ([\s\S]+?))? \*$/;

  async function sendLine(text) {
    if (!selectedContact) {
      systemLine("Du har ingen target.");
      SOUND.nope();
      return false;
    }
    const target = selectedContact;
    const { data, error } = await sb
      .from("pings")
      .insert({
        sender_id: currentUser.id,
        receiver_id: target.recipientId,
        type: "text",
        content: text,
      })
      .select()
      .single();
    if (error) {
      console.error("Failed to send ping:", error);
      systemLine("Det gick inte att skicka. Försök igen.");
      return false;
    }
    if (selectedContact && selectedContact.recipientId === target.recipientId) {
      appendPingToBoard(data);
    }
    return true;
  }

  // Ikonen väljs efter föremålets namn. "Ingenting" är en tom låda.
  const LOOT_ICONS = [
    [/ingenting|låda|kartong/i, "crate"],
    [/svärd|yxa|kniv|dolk|klinga/i, "sword"],
    [/hammare|klubba/i, "hammer"],
    [/stövl|sko(r|n)?\b|strump|toffl/i, "boots"],
    [/speltid|timglas|tid\b|klocka/i, "hourglass"],
    [/kaffe|latte|espresso/i, "coffee"],
    [/energi|red ?bull|monster|cola|läsk/i, "energy"],
    [/pizza|mat\b|macka|käk/i, "pizza"],
    [/dryck|flask|potion|elixir|öl\b/i, "potion"],
    [/stav|trollspö/i, "wand"],
    [/nyckel|lösenord/i, "key"],
    [/karta|resa/i, "map"],
    [/bok\b|boken|manual|dokumentation/i, "book"],
    [/kod|rulle|recept|kontrakt|diplom/i, "scroll"],
    [/brev|kort\b/i, "letter"],
    [/krona|hjälm|mössa|hatt/i, "crown"],
    [/ring\b|diamant|juvel/i, "diamond"],
    [/kristall|sten\b|ädelsten/i, "gem"],
    [/guld|pengar|swish/i, "gold"],
    [/ägg/i, "egg"],
    [/bomb|bugg/i, "bomb"],
    [/zingo|katt/i, "cat"],
    [/dagny|hund/i, "dog"],
    [/present|paket|tårta/i, "gift"],
  ];
  // Prylarna med egna bilder: [namn, sällsynthet, rader på kortet]
  const ITEMS = {
    "helt-vanlig-sten": ["Helt vanlig sten", "vanlig", 'Sten | +0 allt | "Har gjort ingenting i två miljarder år. Proffs."'],
    reservsladden: ["Reservsladden", "vanlig", 'Kabel, VGA | +1 beredskap | "Passar ingenting. Får aldrig kastas."'],
    vanstervanten: ["Vänstervanten", "vanlig", 'Händer (en) | +3 värme, bara vänster | "Söker sin andra hälft. Bokstavligen."'],
    mantermosen: ["Manatermosen", "ovanlig", 'Dryck | Återställer 39 mana | "Kaffe från i måndags. Räknas som magi."'],
    lakebrygden: ["Läkebrygden", "ovanlig", 'Dryck | Läker 200, om du får upp locket | "Barnsäkert. Vuxensäkert också."'],
    durkskolden: ["Durkskölden", "ovanlig", 'Sköld, sju hål | Blockerar pasta | "Skyddar mot allt utom väder."'],
    grensaxen: ["Grensaxen", "ovanlig", 'Tvåhandssax | +12 mot branches | "Klippte main en gång. Vi pratar inte om det."'],
    bugghaven: ["Bugghåven", "sällsynt", 'Tvåhandshåv | Fångar en bugg, släpper ut två | "Det är ingen bugg. Det är en nyckelpiga."'],
    patchnalen: ["Patchnålen", "sällsynt", 'Enhandsnål | Lagar ett hål, gör tre nya | "Tillfällig lösning sedan 2014."'],
    fildelaren: ["Fildelaren", "sällsynt", 'Enhandsyxa | Delar en fil. I två delar. | "Helt laglig. Tekniskt sett."'],
    zipptvingen: ["Zipptvingen", "sällsynt", 'Verktyg | −60 % storlek, +60 % ångest | "Ingen vet hur man packar upp."'],
    localhostdyrken: ["Localhostdyrken", "episk", 'Nyckel | Öppnar alla dörrar på din egen dator | "Den funkar hos mig."'],
    "sjalvupptagen-kompass": ["Självupptagen kompass", "episk", 'Tillbehör | Pekar alltid på sig själv | "Norr? Vi pratade ju om mig."'],
    fickportalen: ["Fickportalen", "episk", 'Väska, en plats, oändligt djup | Tuggummi från 2003 ingår | "Allt finns kvar där nere. Någonstans."'],
    osynlighetsvasten: ["Osynlighetsvästen", "legendarisk", 'Bröst | +100 osynlighet | "Ingen frågar vad du gör här. Ingen har någonsin frågat."'],
    konfliktlosaren: ["Konfliktlösaren", "legendarisk", 'Tvåhandshammare | +39 mot merge-konflikter | "Behåll båda. Krossa resten."'],
  };
  const itemByName = (name) => {
    const n = name.trim().toLowerCase();
    return Object.keys(ITEMS).find((id) => ITEMS[id][0].toLowerCase() === n);
  };
  const lootIcon = (name) => (itemByName(name) ? "it-" + itemByName(name) : null) || (LOOT_ICONS.find(([re]) => re.test(name)) || [null, "chest"])[1];

  function lootCard(name, rarity, details) {
    const card = node("div", "wow-only wow-item q-" + RARITY[rarity]);
    const head = node("div", "wow-item-head");
    const title = node("div");
    title.append(node("strong", "", name), node("span", "wow-item-q", cap(rarity)));
    const mount = mountByName(name);
    const item = itemByName(name);
    const pic = mount ? mountPicture(mount) : icon(lootIcon(name));
    if (mount || item) pic.className = "wow-icon own";
    if (item && !details) details = ITEMS[item][2];
    head.append(pic, title);
    card.append(head);
    (details || "")
      .split("|")
      .map((s) => s.trim())
      .filter(Boolean)
      .forEach((line) => {
        const row = node("span", /^["”]/.test(line) ? "flavor" : "");
        // Samma säkra rendering som vanliga meddelanden, så länkar går att klicka på.
        row.innerHTML = renderContent(line);
        card.append(row);
      });
    return card;
  }

  function decorate(ping) {
    const el = board.querySelector(`[data-ping-id="${ping.id}"]`);
    if (!el || el.dataset.wow) return;
    el.dataset.wow = "1";
    el._sender = ping.sender_id;
    const mine = ping.sender_id === currentUser.id;
    const friend = selectedContact ? cap(selectedContact.username) : "Okänd";
    const text = ping.type === "text" ? ping.content || "" : "";

    const ding = text.match(RE_DING);
    const loot = text.match(RE_LOOT);
    if (ding || loot) {
      el.classList.add("wow-special");
      const card = ding ? node("div", "wow-only wow-ding") : lootCard(loot[2], loot[3], loot[4]);
      if (ding) {
        card.append(node("b", "", "DING!"), node("strong", "", `Level ${ding[2]}`));
        card.append(node("span", "", `${ding[1]} har gått upp i level. Grats!`));
      } else {
        el.append(node("div", "wow-only wow-line loot", `${loot[1]} får loot:`));
      }
      el.append(card);
      if (ding) rememberDing(ping, mine, Number(ding[2]));
      if (loot && !mine) {
        if (loot[3] === "legendarisk") achieve("legendary");
        const mount = mountByName(loot[2]);
        if (mount) receiveGift(ping, mount);
        else putInBag(ping, loot[1], loot[2], loot[3], loot[4]);
      }
      return;
    }
    const gold = text.match(RE_GOLD);
    if (gold) {
      el.classList.add("wow-special");
      const sum = parseMoney(gold[3]);
      const card = node("div", "wow-only wow-gold");
      const words = node("div");
      words.append(node("span", "", `${gold[1]} ger ${gold[2]}`), coins(sum));
      card.append(icon("coin-g"), words);
      el.append(card);
      if (!mine) receiveGold(ping, sum, gold[1]);
      return;
    }
    const action = text.match(RE_ACTION);
    if (action) {
      el.classList.add("wow-special");
      const kind = RE_ROLL.test(action[1]) ? " roll" : "";
      const hundred = action[1].match(/slår (\d+) \(1–100\)\.$/);
      if (hundred) el._roll = Number(hundred[1]);
      if (RE_DUEL.test(text)) el._duel = true;
      el.append(node("div", "wow-only wow-line" + kind, action[1]));
      return;
    }
    const who = node("span", "wow-only wow-who");
    const name = node("b", "", `[${friend}]`);
    const klass = classOf(selectedContact ? selectedContact.recipientId : null);
    if (klass) name.dataset.class = klass;
    who.append(mine ? "Till " : "", name, mine ? ": " : " viskar: ");
    const meta = $(".meta", el);
    if (meta) meta.after(who);
  }

  const baseRenderPing = renderPing;
  renderPing = function (ping, animate, beforeNode) {
    baseRenderPing(ping, animate, beforeNode);
    decorate(ping);
  };

  const baseAppend = appendPingToBoard;
  appendPingToBoard = function (ping, animate) {
    const added = baseAppend(ping, animate);
    if (added) {
      bumpRep();
      if (isOn()) {
        if (ping.sender_id === currentUser.id) onSent(ping);
        questEvents(ping);
        settleDuels(true);
      }
    }
    return added;
  };

  // ── Ding ───────────────────────────────────────────────────
  let dingTimer = null;
  let dingWaiting = false;
  function rememberDing(ping, mine, level) {
    const heroId = mine ? ping.receiver_id : currentUser.id;
    const levels = store.get("levels", {});
    if (!levels[heroId] || levels[heroId].at < ping.created_at) {
      levels[heroId] = { level, at: ping.created_at };
      store.set("levels", levels);
      decorateFrames();
    }
    if (!mine) whenLoaded(() => showDing(ping, level));
  }
  function showDing(ping, level) {
    const seen = store.get("seen-dings", []);
    if (seen.includes(ping.id) || !isOn()) return;
    store.set("seen-dings", seen.concat(ping.id).slice(-50));
    // Vänta ut laddskärmen så att firandet inte hamnar bakom den. Finns flera
    // osedda ding i historiken firas bara det senaste.
    const wait = $("#wow-loading") ? 1900 : 250;
    clearTimeout(dingTimer);
    dingWaiting = true;
    dingTimer = setTimeout(() => {
      dingWaiting = false;
      celebrate(level);
      earnOnce("ding:" + ping.id, Math.min(level, 100) * G);
      achieve("ding");
    }, wait);
  }

  function celebrate(level) {
    overlay([
      node("small", "", "Du har nått"),
      node("strong", "", `Level ${level}`),
      node("span", "", "+1 vishet · +1 ont i ryggen · −2 återhämtning"),
      node("span", "purse", `+${Math.min(level, 100)} guld`),
      node("em", "", "Klicka för att fortsätta grinda"),
    ]);
    SOUND.ding();
  }

  function overlay(content, cls) {
    closePanel();
    document.querySelectorAll(".wow-overlay").forEach((n) => n.remove());
    const o = node("div", "wow-only wow-overlay" + (cls ? " " + cls : ""));
    o.id = "wow-levelup";
    o.setAttribute("role", "status");
    const box = node("div", "box");
    box.append(...content);
    o.append(node("i", "beam"), box);
    if (!calm()) {
      for (let i = 0; i < 36; i++) {
        const s = node("i", "spark");
        s.style.setProperty("--x", (Math.random() * 60 - 30).toFixed(1) + "vmin");
        s.style.setProperty("--d", (Math.random() * 1.6).toFixed(2) + "s");
        s.style.setProperty("--s", 3 + Math.floor(Math.random() * 3) * 3 + "px");
        o.append(s);
      }
    }
    const close = () => {
      o.remove();
      document.removeEventListener("keydown", onKey, true);
    };
    const onKey = (e) => {
      if (e.key !== "Escape" && e.key !== "Enter") return;
      e.preventDefault();
      e.stopPropagation();
      close();
    };
    o.addEventListener("click", close);
    document.addEventListener("keydown", onKey, true);
    document.body.append(o);
  }

  // ── Unit frames ────────────────────────────────────────────
  const POKES = ["Ja?", "Vad vill du?", "Mer jobb?", "Jag gillar inte det där.", "Sluta peta.", "SLUTA. PETA.", "Jag säger till Johanna."];
  let pokes = 0;
  function poke() {
    pokes++;
    if (pokes === POKES.length) achieve("poke");
    return POKES[Math.min(pokes, POKES.length) - 1];
  }

  function portraitIcon(userId) {
    const avatar = avatarOf(userId);
    return icon(avatar ? "av-" + avatar : classOf(userId) || "unknown");
  }
  function portrait(userId, tag = "span") {
    const klass = classOf(userId);
    const p = node(tag, "wow-only wow-portrait");
    if (klass) p.dataset.class = klass;
    p.append(portraitIcon(userId));
    return p;
  }

  // ── Sparfilen: guld, mounts, quests och achievements ───────
  // Två enheter kan vara igång samtidigt. Därför jämförs det lokala med det som
  // senast sparades (base), och bara skillnaden läggs på det som finns i molnet.
  let loaded = false; // sparfilen är hämtad, eller gick inte att nå
  let saveOff = false; // tabellen finns inte
  let saving = null;
  let saveTimer = null;
  let applying = false;
  const waiting = [];

  // Körs först när sparfilen är hämtad, så att inget belönas två gånger.
  function whenLoaded(fn) {
    if (!isOn()) return;
    if (loaded) fn();
    else waiting.push(fn);
  }
  function snapshot() {
    const out = {};
    SAVED.forEach((k) => {
      const v = store.get(k, null);
      if (v !== null) out[k] = v;
    });
    if (out.purse == null) out.purse = PAY.start;
    return out;
  }
  const same = (a, b) => canon(a) === canon(b);
  // Postgres ändrar ordningen på nycklarna, så jämför dem sorterade.
  const canon = (v) =>
    JSON.stringify(v === undefined ? null : v, (_, x) =>
      x && typeof x === "object" && !Array.isArray(x)
        ? Object.fromEntries(Object.keys(x).sort().map((k) => [k, x[k]]))
        : x
    );
  const union = (a = [], b = [], key = (x) => x) => {
    const have = new Set(a.map(key));
    return a.concat(b.filter((x) => !have.has(key(x))));
  };
  function merge(base, local, cloud) {
    const out = { ...cloud };
    // Vanliga värden: det som ändrats här vinner, annars molnet.
    SAVED.forEach((k) => {
      if (!same(local[k], base[k])) out[k] = local[k];
    });
    out.pets = union(cloud.pets, local.pets, refKey);
    out.bag = union(cloud.bag, local.bag, (i) => i.id);
    ["achievements", "seen-dings", "seen-gifts"].forEach((k) => (out[k] = union(cloud[k], local[k])));

    // Guld: lägg på skillnaden, men räkna inte samma belöning från två enheter.
    const paid = { ...cloud.paid };
    let diff = local.purse - (base.purse == null ? PAY.start : base.purse);
    Object.entries(local.paid || {}).forEach(([id, c]) => {
      const isNew = !Object.hasOwn(base.paid || {}, id);
      if (isNew && Object.hasOwn(paid, id)) diff -= c;
      else paid[id] = c;
    });
    // Dagliga belöningar behöver bara minnas några dagar.
    const old = new Date(Date.now() - 4 * 86400000).toLocaleDateString("sv-SE");
    Object.keys(paid).forEach((id) => /^(day|quest):/.test(id) && id.split(":")[1] < old && delete paid[id]);
    out.paid = paid;
    const had = cloud.purse == null ? PAY.start : cloud.purse;
    out.purse = Math.max(0, Math.min(GOLD_CAP, had + diff));

    const levels = { ...cloud.levels };
    Object.entries(local.levels || {}).forEach(([id, l]) => {
      if (!levels[id] || levels[id].at < l.at) levels[id] = l;
    });
    out.levels = levels;

    const [a, b] = [local.quests, cloud.quests];
    if (a && b) {
      if (a.day !== b.day) out.quests = a.day > b.day ? a : b;
      else {
        const n = { ...b.n };
        Object.entries(a.n).forEach(([id, x]) => (n[id] = Math.max(x, n[id] || 0)));
        out.quests = { day: a.day, n, group: a.group || b.group, paid: a.paid || b.paid };
      }
    } else out.quests = a || b;
    SAVED.forEach((k) => out[k] == null && delete out[k]);
    return out;
  }
  function apply(data) {
    applying = true;
    SAVED.forEach((k) => store.set(k, data[k] === undefined ? null : data[k]));
    applying = false;
  }
  function saveSoon() {
    if (applying || !loaded || saveOff) return;
    clearTimeout(saveTimer);
    saveTimer = setTimeout(syncSave, 1200);
  }
  function syncSave() {
    if (saveOff || !currentUser || !isOn()) return Promise.resolve();
    clearTimeout(saveTimer);
    // En i taget. Det som ändras under tiden sparas i nästa varv.
    if (!saving) {
      const id = currentUser.id;
      // Låset gör att två flikar inte sparar samma skillnad samtidigt.
      const locks = navigator.locks;
      saving = (locks ? locks.request("ping-wow-save", () => runSave(id)) : runSave(id))
        .catch((e) => console.warn("Sparfilen gick inte att nå:", e.message))
        .finally(() => (saving = null));
    }
    return saving;
  }
  async function runSave(id) {
    for (let tries = 0; tries < 4; tries++) {
      const { data: row, error } = await sb.from("wow_saves").select("data, rev").eq("user_id", id).maybeSingle();
      if (!currentUser || currentUser.id !== id) return;
      if (error) {
        if (["42P01", "PGRST205"].includes(error.code)) saveOff = true;
        throw error;
      }
      if (store.get("save-owner", null) !== id) return; // en annan flik har bytt konto
      const cloud = row ? row.data : {};
      // Kom förra sparningen fram utan att vi fick svar? Räkna då från den.
      const sent = store.get("save-sent", null);
      if (sent && (cloud.saves || []).includes(sent.id)) store.set("save-base", sent.local);
      store.set("save-sent", null);
      // Finns ingen sparfil i molnet laddas allt lokalt upp, även om den funnits förr.
      const base = row ? store.get("save-base", {}) : {};
      const local = snapshot();
      const next = merge(base, local, cloud);
      if (!row || !same(next, cloud)) {
        const stamp = Date.now().toString(36) + Math.random().toString(36).slice(2, 8);
        next.saves = (cloud.saves || []).concat(stamp).slice(-20);
        store.set("save-sent", { id: stamp, local });
        const q = row
          ? sb.from("wow_saves").update({ data: next, rev: row.rev + 1 }).eq("user_id", id).eq("rev", row.rev).select("rev")
          : sb.from("wow_saves").insert({ user_id: id, data: next }).select("rev");
        const { data: done, error: failed } = await q;
        if (!currentUser || currentUser.id !== id) return;
        if (failed && failed.code !== "23505") throw failed;
        // En annan enhet hann före: läs om och lägg ihop igen.
        if (failed || !done || !done.length) continue;
      }
      // Något kan ha hänt medan vi väntade, så lägg även det ovanpå.
      const now = snapshot();
      const moved = !same(now, local);
      const result = moved ? merge(local, now, next) : next;
      store.set("save-base", next);
      store.set("save-sent", null);
      const changed = !same(result, now);
      apply(result);
      if (moved) saveSoon();
      if (changed && loaded) redraw();
      return;
    }
  }
  function redraw() {
    drawPurse();
    drawQuests();
    drawWild();
    decorateFrames();
  }
  // Körs vid inloggning och när temat slås på.
  async function openSave() {
    const id = currentUser.id;
    const owner = store.get("save-owner", null);
    if (owner && owner !== id) {
      // En annan användare i samma webbläsare: lägg undan den ena, ta fram den andra.
      store.set("save-of-" + owner, {
        base: store.get("save-base", {}),
        sent: store.get("save-sent", null),
        data: snapshot(),
      });
      const mine = store.get("save-of-" + id, { base: {}, sent: null, data: {} });
      loaded = false;
      apply(mine.data);
      store.set("save-base", mine.base);
      store.set("save-sent", mine.sent);
    }
    store.set("save-owner", id);
    // Belöningar från tiden före sparfilen ska inte betalas ut igen.
    if (!store.get("paid", null)) {
      const paid = {};
      store.get("achievements", []).forEach((a) => (paid["ach:" + a] = PAY.achievement));
      store.get("seen-gold", []).forEach((g) => (paid["gold:" + g] = 0));
      if (store.get("payday", "") === today()) paid["day:" + today()] = PAY.day;
      store.set("paid", paid);
    }
    await Promise.race([syncSave(), new Promise((r) => setTimeout(r, 5000))]);
    if (!currentUser || currentUser.id !== id || !isOn()) return;
    loaded = true;
    waiting.splice(0).forEach((fn) => fn());
    drawCorner();
    decorateFrames();
    saveSoon();
  }
  document.addEventListener("visibilitychange", () => loaded && syncSave());
  window.addEventListener("online", () => loaded && syncSave());

  // ── Avatarväljaren ─────────────────────────────────────────
  let picker = null;
  function closePicker(refocus) {
    if (!picker) return;
    picker.remove();
    picker = null;
    document.removeEventListener("pointerdown", outside, true);
    document.removeEventListener("keydown", pickerKeys, true);
    window.removeEventListener("resize", closePicker);
    const mine = $("#user-info .wow-portrait");
    if (!mine) return;
    mine.setAttribute("aria-expanded", "false");
    if (refocus === true) mine.focus();
  }
  function outside(e) {
    if (!picker.contains(e.target) && !e.target.closest("#user-info .wow-portrait")) closePicker();
  }
  function pickerKeys(e) {
    if (e.key === "Escape") {
      e.preventDefault();
      e.stopPropagation();
      return closePicker(true);
    }
    const step = { ArrowLeft: -1, ArrowRight: 1, ArrowUp: -4, ArrowDown: 4 }[e.key];
    const cells = [...picker.querySelectorAll(".cell")];
    const at = cells.indexOf(document.activeElement);
    if (!step || at < 0) return;
    e.preventDefault();
    e.stopPropagation();
    cells[(at + step + cells.length) % cells.length].focus();
  }
  function wear(id) {
    if (store.get("avatar", null) !== id) {
      store.set("avatar", id);
      saveLook();
      decorateFrames();
      if (id) achieve("vanity");
    }
    closePicker(true);
  }
  function openPicker() {
    if (picker) return closePicker(true);
    const mine = $("#user-info .wow-portrait");
    if (!mine) return;
    const current = avatarOf(currentUser.id);
    const klass = classOf(currentUser.id);
    picker = node("div", "wow-only");
    picker.id = "wow-picker";
    picker.setAttribute("role", "dialog");
    picker.setAttribute("aria-label", "Välj avatar");

    const head = node("div", "head");
    const face = node("button", "face");
    face.type = "button";
    face.setAttribute("aria-label", "Peta på dig själv");
    face.append(portraitIcon(currentUser.id));
    const say = node("p", "", "Välj ett ansikte.");
    say.setAttribute("role", "status");
    face.addEventListener("click", () => (say.textContent = poke()));
    const who = node("div");
    who.append(node("strong", "", me()), say);
    head.append(face, who);

    const grid = node("div", "grid");
    grid.setAttribute("role", "group");
    grid.setAttribute("aria-label", "Avatarer");
    Object.entries(AVATARS).forEach(([id, [name, line]]) => {
      const b = node("button", "cell");
      b.type = "button";
      b.title = name;
      b.setAttribute("aria-label", name);
      b.setAttribute("aria-pressed", String(id === current));
      b.append(icon("av-" + id));
      b.addEventListener("click", () => wear(id));
      const present = () => say.replaceChildren(node("b", "", name), line);
      b.addEventListener("pointerenter", present);
      b.addEventListener("focus", present);
      grid.append(b);
    });

    const reset = node("button", "reset", klass ? `Använd klassikonen (${CLASSES[klass]})` : "Ingen avatar");
    reset.type = "button";
    reset.disabled = !current;
    reset.addEventListener("click", () => wear(null));
    picker.append(head, grid, reset);
    document.body.append(picker);

    const at = mine.getBoundingClientRect();
    picker.style.top = at.bottom + 10 + "px";
    picker.style.left = Math.max(12, at.left) + "px";
    mine.setAttribute("aria-expanded", "true");
    document.addEventListener("pointerdown", outside, true);
    document.addEventListener("keydown", pickerKeys, true);
    window.addEventListener("resize", closePicker);
    ($(".cell[aria-pressed=true]", picker) || $(".cell", picker)).focus({ focusVisible: false });
  }

  function vitals(userId, online) {
    const klass = classOf(userId);
    const box = node("span", "wow-only wow-vitals");
    const label = node("small", "", `Level ${levelOf(userId)} ${klass ? CLASSES[klass] : "äventyrare"}`);
    const hp = node("span", "wow-hp" + (online ? "" : " off"), online ? "100%" : "Offline");
    box.append(label, hp);
    return box;
  }

  function decorateFrames() {
    if (!currentUser) return;
    const info = $("#user-info");
    // Ramarna ritas om vid varje presence-uppdatering, så behåll fokus.
    const hadFocus = document.activeElement && document.activeElement.matches("#user-info .wow-portrait");
    info.querySelectorAll(".wow-only").forEach((n) => n.remove());
    const mine = portrait(currentUser.id, "button");
    mine.type = "button";
    mine.title = "Byt avatar";
    mine.setAttribute("aria-label", "Byt avatar");
    mine.setAttribute("aria-haspopup", "dialog");
    mine.setAttribute("aria-expanded", String(!!picker));
    mine.addEventListener("click", openPicker);
    info.prepend(mine);
    if (hadFocus) mine.focus();
    const v = vitals(currentUser.id, true);
    currentUsernameEl.after(v);
    contactsList.querySelectorAll(".contact-item[data-recipient-id]").forEach((el) => {
      el.querySelectorAll(".wow-only").forEach((n) => n.remove());
      const id = el.dataset.recipientId;
      const left = $(".contact-left", el);
      const klass = classOf(id);
      if (klass) $(".contact-name", el).dataset.class = klass;
      left.prepend(portrait(id));
      left.append(vitals(id, onlineUserIds.has(id)));
    });
  }

  const baseRenderContacts = renderContacts;
  renderContacts = function () {
    baseRenderContacts();
    decorateFrames();
  };

  const baseLoadContacts = loadContacts;
  loadContacts = async function () {
    await baseLoadContacts();
    if (isOn() && currentUser) loadFriendLooks();
  };

  const baseEnterApp = enterApp;
  enterApp = async function (user) {
    if (isOn()) loadingScreen();
    loaded = false;
    await baseEnterApp(user);
    if (!currentUser) return;
    loadOwnLook();
    shareLook();
    if (isOn()) openSave();
  };

  // Knappen är bunden direkt till openFileGallery, så rätta titeln efter klicket.
  galleryBtn.addEventListener("click", () => {
    if (isOn() && selectedContact) galleryTitle.textContent = "~/bank/" + selectedContact.username;
  });

  // ── Rykte: räknas på hur många meddelanden ni har ihop ─────
  const REP = [
    [0, "Neutral"],
    [25, "Friendly"],
    [100, "Honored"],
    [300, "Revered"],
    [750, "Exalted"],
  ];
  let repCount = null;

  const repBar = node("div", "wow-only");
  repBar.id = "wow-rep";
  repBar.append(node("i"), node("span"));
  $("#chat-view > footer").prepend(repBar);

  function drawRep() {
    repBar.classList.toggle("empty", repCount == null);
    if (repCount == null || !selectedContact) return;
    let i = 0;
    while (i < REP.length - 1 && repCount >= REP[i + 1][0]) i++;
    const [from, name] = REP[i];
    const next = REP[i + 1];
    const pct = next ? ((repCount - from) / (next[0] - from)) * 100 : 100;
    repBar.dataset.rank = i;
    repBar.style.setProperty("--pct", pct + "%");
    $("span", repBar).textContent =
      `${name} hos ${cap(selectedContact.username)}` + (next ? ` · ${repCount - from}/${next[0] - from}` : ` · ${repCount} viskningar`);
    if (i === REP.length - 1) achieve("exalted");
  }
  function bumpRep() {
    if (repCount == null) return;
    repCount++;
    drawRep();
  }

  const pairFilter = (id) =>
    `and(sender_id.eq.${currentUser.id},receiver_id.eq.${id}),` +
    `and(sender_id.eq.${id},receiver_id.eq.${currentUser.id})`;

  let hinted = false;
  const baseLoadPings = loadPings;
  loadPings = async function () {
    repCount = null;
    drawRep();
    await baseLoadPings();
    settleDuels(false);
    if (!selectedContact || !isOn()) return;
    loadGroupQuest();
    const id = selectedContact.recipientId;
    const { count, error } = await sb
      .from("pings")
      .select("id", { count: "exact", head: true })
      .or(pairFilter(id));
    if (error || !selectedContact || selectedContact.recipientId !== id) return;
    repCount = count || 0;
    drawRep();
    if (!store.get("class", null) && !hinted) {
      hinted = true;
      systemLine("Du har ingen klass än. Välj med /class, till exempel /class mage. Alla kommandon: /help");
    }
  };

  // ── Achievements ───────────────────────────────────────────
  const ACHIEVEMENTS = {
    login: ["Hem till Azeroth", "Slå på det enda rimliga temat", "home"],
    whisper: ["Psst", "Skicka din första viskning", "mail"],
    roll100: ["RNGesus", "Slå 100 med /roll", "dice"],
    roll1: ["Klassikern", "Slå 1 med /roll", "skull"],
    night: ["Raidtider", "Viska mellan midnatt och fem", "moon"],
    spam: ["Ingen läste taktiken", "Skicka fem viskningar på en minut", "bomb"],
    legendary: ["Orange text", "Få ett legendariskt föremål", "trophy"],
    respec: ["Identitetskris", "Byt klass tre gånger", "rogue"],
    vanity: ["Ansiktslyft", "Välj en avatar", "crown"],
    exalted: ["Exalted", "Nå högsta ryktet hos en vän", "star"],
    ding: ["Ding!", "Gå upp i level", "medal"],
    duel: ["Duellant", "Vinn en duell", "sword"],
    quests: ["Dagligt slit", "Klara alla dagens quests", "scroll"],
    collector: ["Djursamlare", "Fånga fem olika varelser", "egg"],
    rich: ["Guldfeber", "Ha 500 guld samtidigt", "gold"],
    generous: ["Rund under fötterna", "Ge bort guld", "gift"],
    hoarder: ["Samlarproblem", "Hitta alla 16 prylar", "backpack"],
    sink: ["Allt för ingenting", "Köp ingenting för tusen guld", "crate"],
    poke: ["Sluta peta", "Peta på ditt eget porträtt tills det tröttnar", "gloves"],
  };
  const toasts = node("div", "wow-only");
  toasts.id = "wow-toasts";
  toasts.setAttribute("role", "status");
  document.body.append(toasts);

  function toast(title, text, cls, ms) {
    const t = node("div", "wow-toast " + (cls || ""));
    if (title) t.append(node("small", "", title));
    t.append(node("strong", "", text));
    toasts.append(t);
    setTimeout(() => t.remove(), ms || 4500);
    return t;
  }
  function achieve(id) {
    if (!isOn()) return;
    const done = store.get("achievements", []);
    if (done.includes(id)) return;
    store.set("achievements", done.concat(id));
    achQueue.push(["Achievement upplåst", ...ACHIEVEMENTS[id]]);
    earnOnce("ach:" + id, PAY.achievement);
    nextAchievement();
  }

  // En i taget, och aldrig ovanpå inloggningen, laddskärmen eller ett ding.
  const achQueue = [];
  let achTimer = null;
  function nextAchievement() {
    if (achTimer || !achQueue.length) return;
    const busy = !currentUser || $("#wow-loading") || $("#wow-levelup") || !isOn();
    if (busy) {
      achTimer = setTimeout(() => {
        achTimer = null;
        nextAchievement();
      }, 500);
      return;
    }
    const [title, name, how, pic, sound] = achQueue.shift();
    const t = toast(title, name, "ach", 3600);
    if (how) t.append(node("span", "", how));
    t.prepend(icon(pic));
    SOUND[sound || "achievement"]();
    achTimer = setTimeout(() => {
      achTimer = null;
      nextAchievement();
    }, 3900);
  }

  const sentAt = [];
  let paidAt = 0;
  function onSent(ping) {
    achieve("whisper");
    const now = Date.now();
    // Lite silver per viskning, men inte för att spamma eller flytta guld.
    if (now - paidAt > 20000 && !RE_GOLD.test(ping.content || "")) {
      paidAt = now;
      earn(1000 + Math.floor(Math.random() * 3000));
    }
    if (new Date().getHours() < 5) achieve("night");
    sentAt.push(now);
    while (now - sentAt[0] > 60000) sentAt.shift();
    if (sentAt.length >= 5) achieve("spam");
  }

  // ── Guld, silver och koppar ────────────────────────────────
  // Allt räknas i koppar: 100 koppar = 1 silver, 100 silver = 1 guld.
  const G = 10000;
  const S = 100;
  const GOLD_CAP = 9999999 * G;
  const PAY = { start: 50 * G, day: 2 * G, quest: 3 * G, allQuests: 10 * G, duel: 2 * G, achievement: 5 * G };
  const BOUNTY = { vanlig: 1 * G, ovanlig: 2 * G, sällsynt: 5 * G, episk: 12 * G, legendarisk: 40 * G };
  const COINS = [["g", "guld", G], ["s", "silver", S], ["k", "koppar", 1]];
  const purse = () => store.get("purse", PAY.start);
  function split(c) {
    const parts = [];
    COINS.forEach(([short, name, worth]) => {
      const n = Math.floor(c / worth);
      c -= n * worth;
      if (n) parts.push([short, name, n]);
    });
    return parts.length ? parts : [["k", "koppar", 0]];
  }
  const money = (c) => split(c).map(([short, , n]) => n + short).join(" ");
  function coins(c) {
    const box = node("span", "wow-coins");
    box.setAttribute("role", "img");
    box.setAttribute("aria-label", split(c).map(([, name, n]) => `${n} ${name}`).join(", "));
    split(c).forEach(([short, , n]) => box.append(node("b", "", n.toLocaleString("sv-SE")), node("i", short)));
    return box;
  }
  // "50", "50g", "1g 20s", "30 silver". Bara siffror räknas som guld.
  function parseMoney(text) {
    let sum = 0;
    const rest = text.replace(/(\d{1,7})\s*(guld|silver|koppar|[gsk])?(?![\p{L}\d])/giu, (_, n, unit) => {
      const [, , worth] = COINS.find(([short]) => short === (unit || "g")[0].toLowerCase());
      sum += Number(n) * worth;
      return "";
    });
    return rest.trim() ? 0 : sum;
  }

  const purseRow = node("div", "wow-only");
  purseRow.id = "wow-purse";
  const purseSum = node("span", "sum");
  const shortcut = (cls, pic, name, open) => {
    const b = node("button", cls);
    b.type = "button";
    b.title = name;
    b.setAttribute("aria-label", name);
    b.append(icon(pic));
    b.addEventListener("click", open);
    return b;
  };
  purseRow.append(
    purseSum,
    shortcut("to-bag", "backpack", "Öppna ryggsäcken (B)", () => openBag()),
    shortcut("to-shop", "shop", "Öppna handlaren", () => openShop())
  );
  $("#user-info").after(purseRow);
  let gainTimer = null;
  function drawPurse(gain) {
    if (!isOn() || !loaded) return;
    purseSum.replaceChildren(coins(purse()));
    if (gain) purseSum.append(node("span", "gain", "+" + money(gain)));
    clearTimeout(gainTimer);
    if (gain) gainTimer = setTimeout(drawPurse, 2600);
  }
  function earn(c) {
    store.set("purse", Math.min(GOLD_CAP, purse() + c));
    drawPurse(c);
    if (purse() >= 500 * G) achieve("rich");
  }
  // Belöningar som bara får betalas ut en gång, oavsett enhet.
  function earnOnce(id, c) {
    const paid = store.get("paid", {});
    if (Object.hasOwn(paid, id)) return false;
    store.set("paid", { ...paid, [id]: c });
    earn(c);
    return true;
  }
  function spend(c) {
    if (purse() < c) {
      SOUND.nope();
      return false;
    }
    store.set("purse", purse() - c);
    drawPurse();
    return true;
  }
  function dailyPay() {
    if (isOn() && currentUser && loaded) earnOnce("day:" + today(), PAY.day);
  }
  // Pengar man får av en vän räknas en gång per meddelande.
  function receiveGold(ping, amount, from) {
    whenLoaded(() => {
      if (!earnOnce("gold:" + ping.id, amount)) return;
      achQueue.push([`${from} ger dig`, money(amount), "Rakt ner i påsen.", "coin-g", "coins"]);
      nextAchievement();
    });
  }

  // Handlaren. do() körs efter köpet, why() säger varför något inte går att köpa.
  const wildHere = () => !!store.get("wild", null) && "Det sitter redan något i buskarna.";
  function lure(rare) {
    store.set("wild-rare", rare);
    store.set("wild-next", 0);
    closePanel();
    drawWild();
  }
  const GOODS = [
    { icon: "pizza", name: "Bete", price: 5 * G, text: "En kall pizzabit. Lockar fram nästa varelse direkt.", why: wildHere, do: () => lure(false) },
    { icon: "gem", name: "Glittrigt bete", price: 20 * G, text: "Samma sak, men den som kommer är minst sällsynt.", why: wildHere, do: () => lure(true) },
    {
      icon: "gloves",
      name: "Griphandskar",
      price: 10 * G,
      text: "Du behöver slå 20 mindre för att fånga nästa varelse.",
      why: () => store.get("grip", false) && "Du har dem redan på dig.",
      do() {
        store.set("grip", true);
        drawWild();
        return "Handskarna sitter. Slå 20 mindre på nästa fångst.";
      },
    },
    {
      icon: "backpack",
      name: "Mystisk påse",
      price: 15 * G,
      text: "En slumpad pryl. Handlaren vet inte heller vad det är.",
      do() {
        const [name, rarity] = findItem("bag:" + Date.now().toString(36) + Math.random().toString(36).slice(2, 7));
        return `Du fick ${name} (${rarity}). Den ligger i ryggsäcken.`;
      },
    },
    {
      icon: "hammer",
      name: "Reparera rustningen",
      price: 75 * S,
      text: "Efter alla gånger du stod i elden.",
      do: () => pick(["Klart. Den var hel från början.", "Smeden suckar. Klart.", "Lagad. Den luktar fortfarande eld."]),
    },
    {
      icon: "crate",
      name: "Ingenting, deluxe",
      price: 1000 * G,
      text: "Mer ingenting. Dyrare ingenting. Inga återköp.",
      do() {
        achieve("sink");
        return "Du köpte ingenting. För tusen guld. Handlaren går i pension.";
      },
    },
  ];
  function openShop() {
    const { s, head } = openPanel("wow-shop", "Handlaren");
    const balance = node("span", "count");
    $("h2", head).after(balance);
    const say = node("p", "say", "Tid är pengar, vän.");
    say.setAttribute("role", "status");
    const list = node("ul", "body");
    const rows = GOODS.map((g) => {
      const li = node("li");
      const info = node("div", "info");
      const note = node("p");
      info.append(node("strong", "", g.name), note);
      const buy = node("button", "ride");
      buy.type = "button";
      buy.setAttribute("aria-label", `Köp ${g.name} för ${money(g.price)}`);
      buy.append(coins(g.price));
      buy.addEventListener("click", () => {
        if (!spend(g.price)) return;
        const line = g.do();
        if (line) {
          say.textContent = line;
          SOUND.coins();
          refresh();
        }
      });
      li.append(icon(g.icon, "pic"), info, buy);
      list.append(li);
      return () => {
        const no = g.why && g.why();
        note.textContent = no || g.text;
        buy.disabled = !!no || purse() < g.price;
      };
    });
    const refresh = () => {
      balance.replaceChildren(coins(purse()));
      rows.forEach((r) => r());
    };
    refresh();
    s.append(say, list, node("p", "foot", "Skicka guld till en vän med /gold 20 i chatten."));
    s.showModal();
  }

  // ── Ryggsäcken: allt man fått med /loot som inte är ett mount ──
  // Sålda saker ligger kvar i sparfilen men märks "sell:<id>" i paid. Då kan en
  // annan enhet varken sälja dem igen eller få tillbaka dem.
  const SLOTS = 16;
  const SELL = { vanlig: 5 * S, ovanlig: 10 * S, sällsynt: 25 * S, episk: 50 * S, legendarisk: 1 * G };
  const STARTERS = [
    { id: "start:stone", name: "Hemsten", rarity: "vanlig", details: 'Använd: skriv /hearth | "Tar dig hem. Tar 10 sekunder. Känns som 40."', pic: "gem", keep: true },
    { id: "start:sock", name: "En ensam strumpa", rarity: "vanlig", details: 'Fötter | "Dammsugaren har den andra."' },
  ];
  const isSold = (item) => Object.hasOwn(store.get("paid", {}), "sell:" + item.id);
  const inBag = () => store.get("bag", []).slice().reverse().concat(STARTERS).filter((i) => !isSold(i));
  function putInBag(ping, who, name, rarity, details) {
    whenLoaded(() => {
      const item = { id: ping.id, name: name.slice(0, 80), rarity, at: ping.created_at };
      if (details) item.details = details.slice(0, 400);
      stash(item);
    });
  }
  function stash(item) {
    const bag = store.get("bag", []);
    if (bag.some((i) => i.id === item.id)) return;
    store.set("bag", bag.concat(item).sort((a, b) => (a.at < b.at ? -1 : 1)).slice(-300));
    if (foundItems().length === Object.keys(ITEMS).length) achieve("hoarder");
    if (panel && panel.id === "wow-bag") openBag();
  }
  // Sålda prylar räknas också som hittade.
  const foundItems = () => [...new Set(store.get("bag", []).map((i) => itemByName(i.name)).filter(Boolean))];
  // En slumpad pryl, helst en man inte har hittat. Samma odds som för varelserna.
  function findItem(id) {
    const found = foundItems();
    const all = Object.keys(ITEMS);
    const left = all.filter((i) => !found.includes(i));
    const pool = left.length ? left : all;
    const odds = ODDS.filter(([r]) => pool.some((i) => ITEMS[i][1] === r));
    let n = Math.random() * odds.reduce((sum, [, w]) => sum + w, 0);
    const [rarity] = odds.find(([, w]) => (n -= w) < 0) || odds[0];
    const [name, , details] = ITEMS[pick(pool.filter((i) => ITEMS[i][1] === rarity))];
    stash({ id, name, rarity, details, at: new Date().toISOString() });
    return [name, rarity];
  }
  function openBag(selected) {
    const { s, head } = openPanel("wow-bag", "Ryggsäcken");
    const items = inBag();
    $("h2", head).after(
      node("span", "count", `${items.length === 1 ? "1 sak" : items.length + " saker"} · ${foundItems().length}/${Object.keys(ITEMS).length} prylar`)
    );

    const show = node("section", "show");
    const grid = node("div", "slots");
    grid.setAttribute("role", "group");
    grid.setAttribute("aria-label", "Saker i ryggsäcken");
    const cells = new Map();
    function look(item) {
      cells.forEach((cell, id) => cell.setAttribute("aria-pressed", String(id === item.id)));
      const card = lootCard(item.name, item.rarity, item.details);
      if (item.pic) $(".wow-icon", card).replaceWith(icon(item.pic));
      show.replaceChildren(card);
      if (item.keep) return show.append(node("p", "note", "Går inte att sälja. Den hittar hem ändå."));
      const price = SELL[item.rarity];
      const sell = node("button", "ride");
      sell.type = "button";
      const label = (text) => sell.replaceChildren(node("span", "", text), coins(price));
      label("Sälj för");
      // Fina saker kräver ett klick till, så att ingen säljer en present av misstag.
      let sure = !["episk", "legendarisk"].includes(item.rarity);
      sell.addEventListener("click", () => {
        if (!sure) {
          sure = true;
          return label("Säker? Sälj för");
        }
        if (earnOnce("sell:" + item.id, price)) SOUND.coins();
        openBag();
      });
      show.append(sell);
    }
    items.forEach((item) => {
      const b = node("button", "slot q-" + RARITY[item.rarity]);
      b.type = "button";
      b.title = item.name;
      b.setAttribute("aria-label", `${item.name}, ${item.rarity}`);
      b.append(icon(item.pic || lootIcon(item.name)));
      b.addEventListener("click", () => {
        look(item);
        s.scrollTop = 0;
      });
      cells.set(item.id, b);
      grid.append(b);
    });
    // Alltid hela rader, med minst en tom ruta kvar.
    const size = Math.max(SLOTS, Math.ceil((items.length + 1) / 8) * 8);
    for (let i = items.length; i < size; i++) grid.append(node("span", "slot"));

    const foot = node("div", "foot");
    foot.append(coins(purse()));
    [
      [`Stallet (${ownedMounts().length}/${Object.keys(MOUNTS).length})`, openStable],
      ["Handlaren", openShop],
    ].forEach(([text, open]) => {
      const b = node("button", "link", text);
      b.type = "button";
      b.addEventListener("click", () => open());
      foot.append(b);
    });
    const body = node("div", "body");
    body.append(grid);
    s.append(show, body, foot);
    look(items.find((i) => i.id === selected) || items[0]);
    s.showModal();
    cells.get(items[0].id).focus({ focusVisible: false });
    s.scrollTop = 0;
  }
  // B öppnar och stänger ryggsäcken, precis som i WoW. Inte medan man skriver.
  document.addEventListener("keydown", (e) => {
    if (e.key.toLowerCase() !== "b" || e.metaKey || e.ctrlKey || e.altKey || e.repeat) return;
    if (!isOn() || !loaded || !currentUser || panel || $(".wow-overlay")) return;
    if (e.target.closest && e.target.closest("input, textarea, select, dialog, [role=dialog], [contenteditable]")) return;
    e.preventDefault();
    openBag();
  });

  // ── Kommandon (finns bara när temat är på) ─────────────────
  const me = () => cap(currentUser.username);
  const them = () => (selectedContact ? cap(selectedContact.username) : "någon");
  const emote = (name, summary, lines) => ({
    name,
    summary,
    run: () => sendLine(`* ${pick(lines)(me(), them())} *`),
  });

  const COMMANDS = [
    emote("dance", "dansa", [(a, b) => `${a} dansar med ${b}.`, (a) => `${a} dansar på brevlådan.`]),
    emote("wave", "vinka", [(a, b) => `${a} vinkar till ${b}.`]),
    emote("cheer", "jubla", [(a, b) => `${a} hejar på ${b}!`]),
    emote("train", "tuta som ett tåg", [(a) => `${a} låter som ett tåg. Tuff tuff. TUUUT.`]),
    emote("zug", "zug zug", [(a) => `${a} säger zug zug och går tillbaka till jobbet.`]),
    emote("afk", "gå afk", [(a) => `${a} är AFK. Katten sitter på tangentbordet.`, (a) => `${a} är AFK. Måste hämta ett paket.`]),
    emote("wipe", "skyll på någon", [(a) => `${a} stod i elden.`, (a, b) => `${b} pullade för tidigt. Igen.`, (a) => `${a} skyller på laggen.`]),
    {
      name: "roll",
      arg: "max",
      summary: "slå tärning, 1–100 om du inte anger annat",
      async run(ctx, args) {
        const max = Math.min(1000000, Math.max(2, parseInt(args, 10) || 100));
        const n = 1 + Math.floor(Math.random() * max);
        if (!(await sendLine(`* ${me()} slår ${n} (1–${max}). *`))) return;
        if (max === 100 && n === 100) achieve("roll100");
        if (n === 1) achieve("roll1");
      },
    },
    {
      name: "loot",
      arg: "föremål",
      summary: "ge bort en pryl eller ett mount, eller hitta på: /loot episk Namn | rad | rad",
      run(ctx, args) {
        const m = args.match(/^(?:(vanlig|ovanlig|sällsynt|episk|legendarisk)\s+)?([^|\]]+?)\s*(?:\|\s*([\s\S]+))?$/i);
        // Kända prylar och mounts behöver bara ett namn.
        const item = m && ITEMS[itemByName(m[2])];
        const mount = m && MOUNTS[mountByName(m[2])];
        const rarity = m && (m[1] || (item && item[1]) || (mount && mount.rarity));
        if (!rarity) {
          ctx.systemLine('så här: /loot episk Tygväska | Unik | "Luktar murloc." Eller bara: /loot Durkskölden');
          return;
        }
        const name = item ? item[0] : mount ? mount.name : m[2];
        const lines = m[3] ? m[3].trim() : item ? item[2] : "";
        sendLine(`* ${them()} får loot: [${name}] (${rarity.toLowerCase()})${lines ? " | " + lines : ""} *`);
      },
    },
    {
      name: "ding",
      arg: "level",
      summary: "låt din vän gå upp i level",
      run(ctx, args) {
        const n = parseInt(args, 10);
        if (!(n > 0 && n < 1000)) {
          ctx.systemLine("så här: /ding 60");
          return;
        }
        sendLine(`* DING! ${them()} når level ${n}! Grats! *`);
      },
    },
    {
      name: "class",
      arg: "klass",
      summary: "välj klass (" + Object.keys(CLASSES).join(", ") + ")",
      run(ctx, args) {
        const id = args.toLowerCase().replace(/[\s-]/g, "");
        if (!known(CLASSES, id)) {
          ctx.systemLine("klasser: " + Object.keys(CLASSES).join(", "));
          return;
        }
        const changes = store.get("class-changes", 0) + (store.get("class", null) !== id ? 1 : 0);
        store.set("class-changes", changes);
        store.set("class", id);
        saveLook();
        decorateFrames();
        ctx.systemLine(`Du är nu ${CLASSES[id]}.`);
        if (changes > 3) achieve("respec");
      },
    },
    { name: "avatar", summary: "välj avatar", run: openPicker },
    {
      name: "gold",
      arg: "summa",
      summary: "ge guld till din vän, till exempel /gold 20 eller /gold 1g 50s. Utan summa visas din påse",
      async run(ctx, args) {
        if (!args.trim()) return ctx.systemLine(`Du har ${money(purse())}.`);
        const sum = parseMoney(args);
        if (!sum) return ctx.systemLine("så här: /gold 20 eller /gold 1g 50s");
        if (sum > purse()) {
          SOUND.nope();
          return ctx.systemLine(`Du har bara ${money(purse())}. Gå och grinda.`);
        }
        if (!(await sendLine(`* ${me()} ger ${them()} ${money(sum)}. *`))) return;
        spend(sum);
        SOUND.coins();
        achieve("generous");
      },
    },
    { name: "shop", summary: "öppna handlaren", run: openShop },
    { name: "bag", summary: "öppna ryggsäcken med allt du fått", run: () => openBag() },
    {
      name: "played",
      summary: "visa total speltid med din vän",
      async run(ctx) {
        if (!selectedContact) return ctx.systemLine("Du har ingen target.");
        const { data, error } = await sb
          .from("pings")
          .select("created_at")
          .or(pairFilter(selectedContact.recipientId))
          .order("created_at", { ascending: true })
          .limit(1);
        if (error || !data || !data.length) return ctx.systemLine("Total speltid: 0 dagar. Säg något.");
        const days = Math.floor((Date.now() - new Date(data[0].created_at)) / 86400000);
        ctx.systemLine(`Total speltid med ${them()}: ${days} ${days === 1 ? "dag" : "dagar"}.`);
      },
    },
    {
      name: "achievements",
      summary: "visa dina achievements",
      run(ctx) {
        const done = store.get("achievements", []);
        const ids = Object.keys(ACHIEVEMENTS);
        const rows = ids.map((id) => {
          const got = done.includes(id);
          return `${got ? "[x]" : "[ ]"} ${ACHIEVEMENTS[id][0]}: ${got ? ACHIEVEMENTS[id][1] : "???"}`;
        });
        ctx.systemLine(`Achievements ${done.length}/${ids.length}\n` + rows.join("\n"));
      },
    },
  ];

  function toggleCommands(on) {
    const list = window.PingCommands.COMMANDS;
    COMMANDS.forEach((c) => {
      const i = list.indexOf(c);
      if (on && i < 0) list.push(c);
      if (!on && i >= 0) list.splice(i, 1);
    });
  }

  // ── Laddskärm ──────────────────────────────────────────────
  const TIPS = [
    "Stå inte i elden.",
    "Rensa cachen innan du skyller på laggen.",
    "Det är aldrig DNS. Det är alltid DNS.",
    "Murlocs jagar i flock. Det gör buggar också.",
    "En rested developer får dubbel XP.",
    "Du kan skicka loot med /loot. Utnyttja det med omdöme.",
    "Hearthstone har cooldown. Det har du också. Ta en paus.",
    "Commit först, pulla sen.",
    "Guld växer inte på träd. Det växer på quests.",
    "Silver är också pengar. Säg det inte till någon.",
    "Om allt annat misslyckas: /dance.",
  ];
  // Platserna: fil, namn och vilken del av bilden som ska synas på smala skärmar.
  const ZONES = [
    ["scene", "Fort Localhost", 24],
    ["norrsken", "Frostbyte-sjön", 16],
    ["hamnen", "Docker Bay", 16],
    ["svampskogen", "Darkmode-skogen", 12],
    ["oknen", "404-öknen", 82],
    ["lavariket", "Prod, en fredag", 72],
    ["svavaroarna", "Molnet", 14],
  ];
  const TRAVEL_EVERY = 45 * 60 * 1000;
  let zone = null;
  let arrivedAt = 0;
  function travel() {
    const last = store.get("zone", null);
    zone = pick(ZONES.filter(([file]) => file !== last));
    arrivedAt = Date.now();
    store.set("zone", zone[0]);
    root.style.setProperty("--scene", `url("/assets/wow/${zone[0]}.png")`);
    root.style.setProperty("--scene-x", zone[2] + "%");
  }
  setInterval(() => {
    if (isOn() && !document.hidden && Date.now() - arrivedAt > TRAVEL_EVERY) travel();
  }, 60000);
  COMMANDS.push({
    name: "hearth",
    summary: "res till en annan plats",
    run() {
      travel();
      loadingScreen();
    },
  });

  function loadingScreen() {
    if ($("#wow-loading")) return;
    if (!zone) travel();
    const l = node("div", "wow-only");
    l.id = "wow-loading";
    const box = node("div", "box");
    const bar = node("div", "bar");
    bar.append(node("i"));
    box.append(node("div", "wow-zone", zone[1]), bar, node("p", "", "Tips: " + pick(TIPS)));
    l.append(logo(), box);
    const done = () => l.remove();
    l.addEventListener("click", done);
    document.body.append(l);
    setTimeout(done, calm() ? 700 : 1800);
  }

  // Pixellogga, ritad här så att den slipper bli en egen fil.
  function logo() {
    const L = {
      P: ["11110", "11011", "11011", "11110", "11000", "11000", "11000"],
      I: ["1111", "0110", "0110", "0110", "0110", "0110", "1111"],
      N: ["110011", "111011", "111111", "110111", "110011", "110011", "110011"],
      G: ["01111", "11000", "11000", "11011", "11011", "11011", "01111"],
    };
    const shades = ["#fff3b0", "#ffe066", "#ffd100", "#ffd100", "#e6a817", "#c47f12", "#94560f"];
    let x0 = 1;
    let fill = "";
    let shadow = "";
    "PING".split("").forEach((ch) => {
      L[ch].forEach((row, y) =>
        [...row].forEach((bit, x) => {
          if (bit !== "1") return;
          fill += `<path fill="${shades[y]}" d="M${x0 + x} ${y + 1}h1v1h-1z"/>`;
          shadow += `M${x0 + x - 0.5} ${y + 0.5}h2v2h-2z`;
        })
      );
      x0 += L[ch][0].length + 1;
    });
    const w = node("div", "wow-only wow-logo");
    w.innerHTML = `<svg viewBox="0 0 ${x0} 10" role="img" aria-label="Ping" shape-rendering="crispEdges"><path fill="#1c0d06" d="${shadow}"/>${fill}</svg><span>Wrath of the Lag King</span>`;
    return w;
  }
  $("#auth-screen").prepend(logo());

  // Streamlines gratislicens kräver en synlig länk.
  const credit = node("p", "wow-only wow-credit", "Pixelikoner från ");
  const link = node("a", "", "Streamline");
  link.href = "https://streamlinehq.com";
  link.target = "_blank";
  link.rel = "noopener";
  credit.append(link);
  $("#settings-panel-appearance").append(credit);

  // ── Dueller: båda slår /roll efter en utmaning, högst vinner ─
  // Resultatet räknas fram ur chatten, så det blir samma hos båda.
  function settleDuels(live) {
    if (!selectedContact) return;
    let duel = null;
    board.querySelectorAll(".item[data-ping-id]").forEach((el) => {
      if (el._duel) duel = {};
      else if (duel && el._roll && duel[el._sender] == null) {
        duel[el._sender] = el._roll;
        const mine = duel[currentUser.id];
        const theirs = duel[selectedContact.recipientId];
        if (mine == null || theirs == null) return;
        duel = null;
        if ($(".wow-duel", el)) return;
        const win = mine > theirs;
        const text =
          mine === theirs
            ? `Oavgjort på ${mine}. Båda dör. Ingen får loot.`
            : `${win ? me() : them()} vinner duellen, ${Math.max(mine, theirs)} mot ${Math.min(mine, theirs)}.`;
        el.append(node("div", "wow-only wow-duel", text));
        if (live) {
          progress("duel");
          if (win) {
            earn(PAY.duel);
            achieve("duel");
          }
          (win ? SOUND.achievement : SOUND.nope)();
          scrollToBottom();
        }
      }
    });
  }

  // ── Nedre vänstra hörnet: vilda varelser och dagens quests ──
  const corner = node("div", "wow-only");
  corner.id = "wow-corner";
  const wildBox = node("section", "wow-wild");
  const questBox = node("section", "wow-quests");
  corner.append(wildBox, questBox);
  $("#sidebar-footer").before(corner);

  const CRITTERS = {
    frog: ["Buggrodan", "vanlig", "Äter en bugg. Lämnar två."],
    turtle: ["Laggpaddan", "vanlig", "Kommer fram. Så småningom."],
    panda: ["Nullpandan", "vanlig", "Finns. Eller gör den?"],
    rabbit: ["Cachekaninen", "vanlig", "Du ser den gamla versionen."],
    snail: ["Byggsnigeln", "vanlig", "npm install. Fortfarande."],
    clownfish: ["Node_modules-fisken", "ovanlig", "Den var liten när den installerades."],
    bee: ["Debuggbiet", "ovanlig", "Surrar tills du hittar felet."],
    pig: ["Spagettigrisen", "ovanlig", "Lever på gammal kod."],
    jellyfish: ["CSS-maneten", "ovanlig", "Flyter. Ingen vet varför."],
    octopus: ["Mergekraken", "sällsynt", "Åtta armar. Åtta konflikter."],
    ghost: ["Spökprocessen", "sällsynt", "kill -9 hjälper inte."],
    skeleton: ["Skelettet i kön", "sällsynt", "Väntar fortfarande på code review."],
    robot: ["Promptroboten", "sällsynt", "Helt säker. Helt fel."],
    dog: ["Dagny", "episk", "Tank, healer och dps. För en godis."],
    rex: ["Legacyrexen", "episk", "Skriven 2009. Rör den inte."],
    ufo: ["Okänt flygande objekt", "episk", "[object Object]"],
    cat: ["Zingo, tangentbordets herre", "legendarisk", "Lägger sig på Enter mitt i pullen."],
    dragon: ["Produktions\u00addraken", "legendarisk", "Vaknar fredagar klockan fyra."],
  };
  // Pings egna mounts. Id = filnamnet på Cloudinary. Alla kan ges bort med /loot
  // och det exakta namnet; de med gift dyker dessutom aldrig upp vilt.
  const MOUNTS = Object.fromEntries(
    [
      ["kundvagnen", "Kundvagnen", "vanlig", "Drar åt vänster. Alltid."],
      ["kontorsstolen", "Kontorsstolen", "vanlig", "Toppfart: nedförsbacke."],
      ["dammrattan", "Dammråttan", "vanlig", "Bodde bakom skärmen. Nu har den sadel."],
      ["gaffeltrucken", "Gaffeltrucken", "vanlig", "Lyfter 2 ton. Klagar på 1,5."],
      ["badankan", "Badankan", "vanlig", "Lyssnar. Dömer inte. Hittar buggen."],
      ["sladdladan", "Sladdlådan", "vanlig", "Kan behövas någon gång."],
      ["drakcykeln", "Drakcykeln", "ovanlig", "Räckvidd: fyra mil eller en pizza."],
      ["mosskon", "Mosskon", "ovanlig", "Ser ingenting. Går ändå."],
      ["reflexalgen", "Reflexälgen", "ovanlig", "Kliver ut utan att blinka."],
      ["robotdammsugaren", "Robotdammsugaren", "ovanlig", "Fastnar under soffan. Med dig på."],
      ["serverspindeln", "Serverspindeln", "sällsynt", "Fläktarna hörs till nästa zon."],
      ["fiskmasen", "Fiskmåsen från Feskekôrka", "sällsynt", "Tar betalt i räkmacka."],
      ["kaffegolemen", "Kaffegolemen", "sällsynt", "+20 fokus. −20 sömn."],
      ["kristalligelkotten", "Kristalligelkotten", "sällsynt", "Går inte att klappa. Går knappt att sitta på."],
      ["molnrockan", "Molnrockan", "sällsynt", "Simmar i luften. Fråga inte."],
      ["sparvagnsmasken", "Spårvagnsmasken", "episk", "Fem minuter sen i alla dimensioner."],
      ["stjarnhunden", "Stjärnhunden", "episk", "Hämtar pinnar i andra galaxer."],
      ["hallucinationen", "Hallucinationen", "episk", "Fem ben. Helt säker på att det är fyra."],
      ["dokumentationsdraken", "Dokumentationsdraken", "episk", "Ingen har någonsin läst den."],
      ["klockblackfisken", "Klockbläckfisken", "episk", "Åtta armar. Aldrig i tid."],
      ["axolotlen", "Axolotlen", "episk", "Tappar ett ben. Växer ut ett nytt. Som koden."],
      ["zingo", "Zingo, den uppsuttne", "legendarisk", "Han bär dig inte. Du får följa med."],
      ["tvillingdraken", "Tvillingdraken", "legendarisk", "Grälar om vägen. Båda har rätt."],
      ["rattan", "Råttan", "legendarisk", "Ni vet vad ni såg."],
      ["ingenting", "Ingenting", "legendarisk", "Han önskade sig det. Han fick det.", true],
    ].map(([id, name, rarity, text, gift]) => [id, { name, rarity, text, gift: !!gift }])
  );
  // Infokorten: level, typ, [fart, komfort, lojalitet, kaos], förmåga, svaghet.
  const STATS = ["Fart", "Komfort", "Lojalitet", "Kaos"];
  const SHEETS = {
    kundvagnen: [3, "Mark", [35, 10, 20, 85], "Vänstersväng", "Passiv. Går inte att stänga av.", "Grus och trottoarkanter"],
    kontorsstolen: [5, "Mark", [20, 70, 60, 40], "Snurra", "Du vänder fienden ryggen. Elegant.", "Mattor"],
    dammrattan: [4, "Mark", [55, 25, 75, 50], "Nysattack", "Alla inom fem meter missar sin tur.", "Robotdammsugaren"],
    gaffeltrucken: [12, "Mark", [15, 45, 80, 55], "Lyft", "Höjer moralen. Och en pall.", "Förare utan truckkort"],
    badankan: [8, "Vatten", [10, 40, 100, 5], "Lyssna", "Du förklarar buggen högt och löser den själv.", "Avloppet"],
    sladdladan: [6, "Mark", [5, 15, 90, 65], "Rätt sladd", "3 % chans. Annars SCART.", "Storstädning"],
    drakcykeln: [18, "Flygande, nästan", [60, 30, 65, 60], "Medvind", "Dubbel fart. Gäller aldrig på hemvägen.", "Hisingsbron i november"],
    mosskon: [16, "Mark", [15, 85, 70, 15], "Idissla", "Läker 10 i minuten. Har ingen brådska.", "Lugg"],
    reflexalgen: [20, "Mark", [70, 35, 30, 80], "Kliva ut", "Alla i närheten tvärnitar.", "Viltstängsel"],
    robotdammsugaren: [14, "Mark", [25, 20, 55, 70], "Kartlägg", "Hittar varje rum. Väljer samma varje gång.", "Trösklar och strumpor"],
    serverspindeln: [28, "Vägg och tak", [75, 20, 85, 60], "Lastbalansera", "Skadan delas på åtta ben.", "Kaffe i racket"],
    fiskmasen: [26, "Flygande", [80, 15, 5, 100], "Störtdykning", "Stjäl en räkmacka från valfritt mål.", "Paraplyer"],
    kaffegolemen: [30, "Mark", [65, 40, 75, 70], "Påtår", "Reser sig en gång till. Skakar.", "Koffeinfritt"],
    kristalligelkotten: [27, "Mark", [30, 0, 60, 35], "Taggrustning", "Skadar alla som rör den. Även dig.", "Sadelmakare"],
    molnrockan: [32, "Flygande", [70, 90, 65, 10], "Glid", "Ljudlös. Du märker inte att ni har startat.", "Soligt väder"],
    sparvagnsmasken: [40, "Räls", [45, 55, 40, 75], "Ersättningstrafik", "Förvandlas till en buss. Den är full.", "Löv på spåret"],
    stjarnhunden: [44, "Rymd", [95, 60, 100, 45], "Apport", "Hämtar pinnen. Och månen den låg på.", "Ekorrar i omloppsbana"],
    hallucinationen: [42, "Oklart", [88, 50, 35, 99], "Självsäkerhet", "Träffar alltid. Fel mål.", "Källhänvisningar"],
    dokumentationsdraken: [41, "Flygande", [20, 35, 95, 25], "Vägg av text", "Alla fiender somnar.", "Att bli uppdaterad"],
    klockblackfisken: [45, "Vatten", [55, 45, 70, 65], "Tidsfrist", "Vrider tillbaka tiden tio minuter. Är ändå sen.", "Sommartid"],
    axolotlen: [43, "Vatten", [50, 65, 85, 40], "Hotfix", "Växer ut igen efter varje krasch.", "Fredagsdeploy"],
    zingo: [60, "Dit han vill", [90, 5, 12, 100], "Nedknuffning", "Välter allt på bordet. Tittar på dig under tiden.", "En tom kartong"],
    tvillingdraken: [58, "Flygande", [92, 50, 88, 95], "Dubbelt svar", "Båda svarar samtidigt. Olika saker.", "Vem som får sitta fram"],
    rattan: [57, "Där ni minst anar", [85, 10, 70, 100], "Dyka upp", "Går inte att glömma. Många har försökt.", "Inga kända"],
    ingenting: [39, "Stillastående", [0, 2, 100, 0], "Ingenting", "Händer. Varje gång.", "Regn. Det är en kartong."],
  };
  Object.keys(SHEETS).forEach((id) => (MOUNTS[id].level = SHEETS[id][0]));
  MOUNTS.ingenting.wish =
    "Vi önskar dig stort lycka till på dina äventyr i den sadeln. Du kommer att behöva det. Den sitter på en kartong.";
  const rank = (c) => cap(c.rarity) + (c.level ? ` · Level ${c.level}` : "");
  function sheet(id) {
    const [, type, values, skill, does, weak] = SHEETS[id];
    const box = node("div", "sheet");
    const bars = node("dl", "bars");
    STATS.forEach((label, i) => {
      const bar = node("dd");
      const fill = node("i");
      fill.style.width = values[i] + "%";
      const track = node("span");
      track.append(fill);
      bar.append(track, node("b", "", values[i]));
      bars.append(node("dt", "", label), bar);
    });
    const facts = node("dl", "facts");
    [["Typ", type], [`Förmåga: ${skill}`, does], ["Svaghet", weak]].forEach(([k, v]) =>
      facts.append(node("dt", "", k), node("dd", "", v))
    );
    box.append(bars, facts);
    if (MOUNTS[id].wish) box.append(node("p", "wish", MOUNTS[id].wish));
    return box;
  }

  // Cloudinary skalar ner originalen, så att en ram på 90 px inte hämtar flera MB.
  const mountImage = (id, size = 256) =>
    `https://res.cloudinary.com/eijd191d/image/upload/w_${size},h_${size},c_limit,q_auto,f_auto/${id}.png`;
  function mountPicture(id, size) {
    const img = new Image();
    img.alt = "";
    img.referrerPolicy = "no-referrer";
    // Når vi inte Cloudinary finns en egen låda i reserv.
    img.addEventListener("error", () => (img.src = "/assets/wow/mounts/ingenting.png"), { once: true });
    img.src = mountImage(id, size);
    return img;
  }
  const mountByName = (name) => {
    const n = name.trim().toLowerCase();
    return Object.keys(MOUNTS).find((id) => MOUNTS[id].name.toLowerCase() === n);
  };

  const refKey = (ref) => (ref.own ? "o:" + ref.own : ref.pet || "m" + ref.mount);
  function keep(ref) {
    const pets = store.get("pets", []);
    if (!pets.some((p) => refKey(p) === refKey(ref))) store.set("pets", pets.concat(ref));
    store.set("companion", ref);
    store.set("wild", null);
    if (store.get("pets", []).length >= 5) achieve("collector");
  }

  // Samma stora ögonblick för gåvor och för det man fångar själv.
  function celebrateCatch(c, title) {
    const pic = c.own ? mountPicture(c.own, 768) : c.image ? creaturePicture(c, () => pic.remove()) : icon(c.pet, "pic");
    if (c.own) pic.alt = c.name;
    overlay(
      [
        node("small", "", title),
        pic,
        node("strong", "", c.name),
        node("span", "", c.text ? `"${c.text}"` : ""),
        ...(c.wish ? [node("p", "wish", c.wish)] : []),
        node("em", "", c.pet ? "Klicka för att ta med den hem" : "Klicka för att sitta upp"),
      ],
      "gift q-" + RARITY[c.rarity]
    );
    SOUND.ding();
  }

  // En gåva firas en gång per enhet, efter laddskärmen och ett eventuellt ding.
  function receiveGift(ping, id) {
    whenLoaded(() => openGift(ping, id));
  }
  function openGift(ping, id) {
    const seen = store.get("seen-gifts", []);
    if (seen.includes(ping.id) || !isOn()) return;
    store.set("seen-gifts", seen.concat(ping.id).slice(-50));
    keep({ own: id });
    store.set("wild-next", Date.now() + RESPAWN);
    const m = MOUNTS[id];
    const show = () => {
      if (dingWaiting || $("#wow-loading") || $(".wow-overlay")) return setTimeout(show, 400);
      celebrateCatch({ ...m, own: id }, "Ny mount");
      drawWild();
    };
    setTimeout(show, 300);
  }

  const ODDS = [["vanlig", 40], ["ovanlig", 28], ["sällsynt", 18], ["episk", 9], ["legendarisk", 5]];
  const NEED = { vanlig: 25, ovanlig: 40, sällsynt: 55, episk: 70, legendarisk: 85 };
  const GRIP = 20;
  const need = (c) => NEED[c.rarity] - (store.get("grip", false) ? GRIP : 0);
  const TRIES = 3;
  const RESPAWN = 10 * 60 * 1000;

  function rollRarity(rareUp) {
    const pool = rareUp ? ODDS.slice(2) : ODDS;
    let n = Math.random() * pool.reduce((a, [, w]) => a + w, 0);
    return pool.find(([, w]) => (n -= w) < 0)[0];
  }

  // Riktiga mounts från Blizzards API, via vår server. Svarar servern 204 finns
  // ingen nyckel, och då dyker bara Pings egna djur upp. Bara id:t sparas lokalt.
  const mounts = new Map();
  let mountsOff = false;
  async function fetchMount(id) {
    if (mountsOff) return null;
    if (id && mounts.has(id)) return mounts.get(id);
    try {
      const res = await fetch("/azeroth/mount" + (id ? "?id=" + id : ""));
      // 204: ingen nyckel. 404 utan id: sidan ligger på Netlify, utan server.
      if (res.status === 204 || (res.status === 404 && !id)) mountsOff = true;
      if (res.status !== 200) return null;
      const m = await res.json();
      mounts.set(m.id, m);
      return m;
    } catch (e) {
      return null;
    }
  }

  async function creature(ref) {
    if (!ref) return null;
    if (ref.mount) {
      const m = await fetchMount(ref.mount);
      return m && { name: m.name, rarity: ref.rarity, text: m.description, image: m.image };
    }
    if (ref.own) {
      const m = MOUNTS[ref.own];
      return m && { ...m, own: ref.own };
    }
    const c = CRITTERS[ref.pet];
    return c && { name: c[0], rarity: c[1], text: c[2], pet: ref.pet };
  }

  async function spawn(rareUp) {
    const rarity = rollRarity(rareUp);
    let ref = null;
    if (Math.random() < 0.3) {
      const m = await fetchMount();
      if (m) ref = { mount: m.id, rarity };
    }
    if (!ref) {
      // Hellre något man inte redan har, om det finns.
      const owned = store.get("pets", []).map(refKey);
      const pool = [
        ...Object.keys(MOUNTS).filter((k) => MOUNTS[k].rarity === rarity && !MOUNTS[k].gift).map((own) => ({ own })),
        ...Object.keys(CRITTERS).filter((k) => CRITTERS[k][1] === rarity).map((pet) => ({ pet })),
      ];
      const fresh = pool.filter((x) => !owned.includes(refKey(x)));
      ref = pick(fresh.length ? fresh : pool);
    }
    store.set("wild", { ref, tries: TRIES });
  }

  function creaturePicture(c, onFail) {
    if (c.own) {
      const pic = mountPicture(c.own);
      pic.className = "pic mount own";
      return pic;
    }
    if (!c.image) return icon(c.pet, "pic");
    const img = new Image();
    img.alt = "";
    img.className = "pic mount";
    img.referrerPolicy = "no-referrer";
    img.onerror = onFail;
    img.src = c.image;
    return img;
  }

  let wildNote = "";
  let wildRun = 0;
  async function drawWild() {
    const run = ++wildRun;
    if (!isOn() || !currentUser || !loaded) return;
    let wild = store.get("wild", null);
    const next = store.get("wild-next", 0);
    if (!wild && Date.now() >= next) {
      wildNote = "";
      await spawn(store.get("wild-rare", false));
      store.set("wild-rare", false);
      wild = store.get("wild", null);
    }
    const c = await creature(wild ? wild.ref : store.get("companion", null));
    if (run !== wildRun) return; // en nyare ritning har tagit över
    if (wild && !c) {
      // Mounten gick inte att hämta. Släpp in ett eget djur i stället.
      store.set("wild", { ref: { pet: "frog" }, tries: TRIES });
      return drawWild();
    }
    wildBox.replaceChildren(node("h3", "", wild ? "En vild varelse dyker upp" : "Ditt sällskap"));
    const card = node("div", "card");
    const info = node("div", "info");
    if (c) {
      card.className = "card q-" + RARITY[c.rarity];
      card.append(
        creaturePicture(c, () => {
          if (!wild) return;
          store.set("wild", { ref: { pet: "frog" }, tries: TRIES });
          drawWild();
        })
      );
      info.append(node("strong", "", c.name), node("small", "", rank(c).replace("Level", "Lv")));
      if (c.text) info.append(node("p", "", c.text));
    } else {
      info.append(node("p", "", "Det är lugnt. För lugnt."));
    }
    card.append(info);
    wildBox.append(card);
    if (wild) {
      const b = node("button", "catch", `Fånga (slå ${need(c)}+)`);
      b.type = "button";
      b.addEventListener("click", () => tryCatch(wild, c));
      wildBox.append(b);
    }
    const mins = Math.max(1, Math.ceil((next - Date.now()) / 60000));
    const note = wild ? wildNote || `${wild.tries} försök kvar` : `${wildNote} Något rör sig i buskarna om ${mins} min.`.trim();
    const n = node("p", "note", note);
    n.setAttribute("role", "status");
    wildBox.append(n);
    if (c && c.image) wildBox.append(node("p", "source", "Mountdata från Blizzard Entertainment"));
    const open = node("button", "to-stable", `Öppna stallet (${ownedMounts().length}/${Object.keys(MOUNTS).length})`);
    open.type = "button";
    open.addEventListener("click", openStable);
    wildBox.append(open);
  }

  // ── Stallet: allt man har fångat eller fått ────────────────
  const ownedMounts = () => store.get("pets", []).filter((p) => p.own && MOUNTS[p.own]);
  let panel = null;
  function closePanel() {
    if (!panel) return;
    const s = panel;
    panel = null;
    s.close();
    s.remove();
  }
  function openPanel(id, name) {
    closePanel();
    closePicker();
    const s = (panel = node("dialog", "wow-only"));
    s.id = id;
    s.setAttribute("aria-labelledby", id + "-title");
    const head = node("header");
    const title = node("h2", "", name);
    title.id = id + "-title";
    const shut = node("button", "shut", "Stäng");
    shut.type = "button";
    shut.addEventListener("click", closePanel);
    head.append(title, shut);
    s.append(head);
    s.addEventListener("click", (e) => e.target === s && closePanel());
    // Händelsen kommer efteråt, så den får inte stänga en ny ruta.
    s.addEventListener("close", () => panel === s && closePanel());
    s.addEventListener("keydown", (e) => {
      e.stopPropagation();
      if (id === "wow-bag" && e.key.toLowerCase() === "b" && !e.metaKey && !e.ctrlKey) closePanel();
    });
    document.body.append(s);
    return { s, head };
  }
  function openStable() {
    const { s, head } = openPanel("wow-stable", "Stallet");
    const has = (ref) => store.get("pets", []).some((p) => refKey(p) === refKey(ref));
    const riding = (ref) => {
      const now = store.get("companion", null);
      return !!now && refKey(now) === refKey(ref);
    };

    const show = node("section", "show");
    const cells = new Map();
    function look(ref) {
      const c = ref.own ? { ...MOUNTS[ref.own], own: ref.own } : { name: CRITTERS[ref.pet][0], rarity: CRITTERS[ref.pet][1], text: CRITTERS[ref.pet][2], pet: ref.pet };
      const mine = has(ref);
      const secret = !mine && c.gift;
      cells.forEach((cell, key) => cell.setAttribute("aria-pressed", String(key === refKey(ref))));
      show.className = "show q-" + RARITY[c.rarity] + (mine ? "" : " locked");
      const frame = node("div", "frame");
      frame.append(secret ? node("b", "", "?") : c.own ? mountPicture(c.own, 512) : icon(c.pet, "pic"));
      const info = node("div", "info");
      info.setAttribute("role", "status");
      info.append(
        node("strong", "", mine ? c.name : "???"),
        node("small", "", mine ? rank(c) : cap(c.rarity)),
        node("p", "", mine ? c.text : secret ? "Går inte att fånga. Bara att få." : `Inte fångad än. Kräver ${NEED[c.rarity]} eller mer.`)
      );
      if (mine) {
        const b = node("button", "ride", riding(ref) ? "Ditt sällskap just nu" : c.own ? "Sitt upp" : "Ta med");
        b.type = "button";
        b.disabled = riding(ref);
        b.addEventListener("click", () => {
          store.set("companion", ref);
          drawWild();
          look(ref);
          cells.get(refKey(ref)).focus({ preventScroll: true });
        });
        info.append(b);
      }
      show.replaceChildren(frame, info);
      if (mine && c.own) show.append(sheet(c.own));
    }
    function shelf(label, cls, refs) {
      const grid = node("div", "shelf " + cls);
      grid.setAttribute("role", "group");
      grid.setAttribute("aria-label", label);
      refs.forEach((ref) => {
        const m = ref.own ? MOUNTS[ref.own] : { name: CRITTERS[ref.pet][0], rarity: CRITTERS[ref.pet][1] };
        const mine = has(ref);
        const b = node("button", "stall q-" + RARITY[m.rarity] + (mine ? "" : " locked"));
        b.type = "button";
        b.title = mine ? m.name : "???";
        b.setAttribute("aria-label", mine ? `${m.name}, ${m.rarity}` : `Okänd, ${m.rarity}`);
        b.append(!mine && m.gift ? node("b", "", "?") : ref.own ? mountPicture(ref.own, 160) : icon(ref.pet, "pic"));
        b.addEventListener("click", () => {
          look(ref);
          s.scrollTop = 0; // på mobilen rullar hela stallet, så visa kortet
        });
        cells.set(refKey(ref), b);
        grid.append(b);
      });
      return grid;
    }
    // Två flikar, så att det syns att mounts och smådjur är olika saker.
    const body = node("div", "body");
    const tabs = node("div", "tabs");
    tabs.setAttribute("role", "tablist");
    tabs.setAttribute("aria-label", "Vad finns i stallet");
    const kinds = [
      ["Mounts", "mounts", Object.keys(MOUNTS).map((own) => ({ own }))],
      ["Smådjur", "small", Object.keys(CRITTERS).map((pet) => ({ pet }))],
    ].map(([label, cls, refs]) => {
      const tab = node("button", "tab", `${label} (${refs.filter(has).length}/${refs.length})`);
      tab.type = "button";
      tab.id = "wow-tab-" + cls;
      tab.setAttribute("role", "tab");
      tab.setAttribute("aria-controls", "wow-shelf-" + cls);
      const grid = shelf(label, cls, refs);
      const page = node("div");
      page.id = "wow-shelf-" + cls;
      page.setAttribute("role", "tabpanel");
      page.setAttribute("aria-labelledby", tab.id);
      page.append(grid);
      tabs.append(tab);
      body.append(page);
      return { tab, page, refs };
    });
    // Visar sällskapet om det hör till fliken, annars det senast fångade.
    function openTab(kind) {
      kinds.forEach((k) => {
        k.tab.setAttribute("aria-selected", String(k === kind));
        k.tab.tabIndex = k === kind ? 0 : -1;
        k.page.hidden = k !== kind;
      });
      const newest = store.get("pets", []).filter((p) => kind.refs.some((r) => refKey(r) === refKey(p))).pop();
      const ref = kind.refs.find(riding) || newest || kind.refs[0];
      look(ref);
      body.scrollTop = 0;
      return ref;
    }
    kinds.forEach((k, at) => {
      k.tab.addEventListener("click", () => openTab(k));
      k.tab.addEventListener("keydown", (e) => {
        if (e.key !== "ArrowLeft" && e.key !== "ArrowRight") return;
        const other = kinds[1 - at];
        openTab(other);
        other.tab.focus();
      });
    });
    s.append(tabs, show, body);

    const first = openTab(kinds.find((k) => k.refs.some(riding)) || kinds[0]);
    s.showModal();
    cells.get(refKey(first)).focus({ focusVisible: false });
    s.scrollTop = 0;
  }

  function tryCatch(wild, c) {
    const n = 1 + Math.floor(Math.random() * 100);
    const rest = () => store.set("wild-next", store.get("wild-rare", false) ? 0 : Date.now() + RESPAWN);
    if (n >= need(c)) {
      keep(wild.ref);
      rest();
      store.set("grip", false);
      earn(BOUNTY[c.rarity]);
      wildNote = `Du slog ${n}. Fångad!`;
      celebrateCatch(c, `Du slog ${n}. Fångad!`);
    } else if (wild.tries > 1) {
      store.set("wild", { ref: wild.ref, tries: wild.tries - 1 });
      wildNote = `Du slog ${n}. Miss. ${wild.tries - 1} försök kvar.`;
      SOUND.nope();
    } else {
      store.set("wild", null);
      store.set("grip", false);
      rest();
      wildNote = `Du slog ${n}. Den stack.`;
      SOUND.nope();
    }
    progress("catch");
    drawWild();
  }

  // ── Dagens quests ──────────────────────────────────────────
  // En gruppquest varje dag plus två som slumpas av datumet, så att ni får samma.
  const QUESTS = {
    emote: ["Gör 3 emotes", 3],
    roll: ["Slå över 90 med /roll", 1],
    file: ["Skicka en fil", 1],
    loot: ["Ge bort något med /loot", 1],
    duel: ["Slåss i en /duel", 1],
    reply: ["Få svar inom två minuter", 1],
    emoji: ["Viska 3 emojis", 3],
    catch: ["Försök fånga något 3 gånger", 3],
  };
  const GROUP = 20;
  let groupCount = 0;

  const today = () => new Date().toLocaleDateString("sv-SE");
  function dailies() {
    let seed = [...today()].reduce((a, ch) => (a * 31 + ch.charCodeAt(0)) >>> 0, 7);
    const ids = Object.keys(QUESTS);
    const out = [];
    while (out.length < 2) {
      seed = (seed * 1664525 + 1013904223) >>> 0;
      out.push(ids.splice((seed >>> 8) % ids.length, 1)[0]);
    }
    return out;
  }
  function questState() {
    const q = store.get("quests", null);
    return q && q.day === today() ? q : { day: today(), n: {}, group: false, paid: false };
  }
  function questList(q) {
    return [
      { text: `Viska ${GROUP} gånger tillsammans`, n: q.group ? GROUP : Math.min(groupCount, GROUP), max: GROUP, group: true },
      ...dailies().map((id) => ({ text: QUESTS[id][0], n: Math.min(q.n[id] || 0, QUESTS[id][1]), max: QUESTS[id][1] })),
    ];
  }
  function drawQuests() {
    if (!isOn()) return;
    const list = node("ul");
    questList(questState()).forEach((x) => {
      const li = node("li", x.n >= x.max ? "done" : "");
      li.append(node("span", "", x.text), node("b", "", x.n >= x.max ? "Klar" : `${x.n}/${x.max}`));
      list.append(li);
    });
    questBox.replaceChildren(node("h3", "", "Dagens quests"), list);
  }
  function saveQuests(q, finished, id) {
    if (finished) {
      achQueue.push(["Quest klar", finished, `+${money(PAY.quest)}`, "scroll"]);
      earnOnce(`quest:${q.day}:${id}`, PAY.quest);
      nextAchievement();
    }
    const paidNow = !q.paid && questList(q).every((x) => x.n >= x.max);
    if (paidNow) {
      q.paid = true;
      // Belöning: nästa varelse kommer direkt och är minst sällsynt.
      store.set("wild-rare", true);
      store.set("wild-next", 0);
      if (earnOnce(`quest:${q.day}:all`, PAY.allQuests)) {
        const [name, rarity] = findItem("quest:" + q.day);
        achQueue.push(["Du hittade en pryl", name, `${cap(rarity)}. Ligger i ryggsäcken.`, lootIcon(name)]);
      }
      achieve("quests");
    }
    store.set("quests", q);
    drawQuests();
    if (paidNow) drawWild();
  }
  function progress(id, by = 1) {
    if (!isOn() || !loaded || !dailies().includes(id)) return;
    const q = questState();
    const [text, max] = QUESTS[id];
    const before = q.n[id] || 0;
    if (before >= max) return;
    q.n[id] = before + by;
    saveQuests(q, q.n[id] >= max ? text : null, id);
  }
  function groupProgress() {
    if (!loaded) return whenLoaded(groupProgress);
    const q = questState();
    const finished = !q.group && groupCount >= GROUP;
    if (finished) q.group = true;
    saveQuests(q, finished ? `Viska ${GROUP} gånger tillsammans` : null, "group");
  }
  async function loadGroupQuest() {
    const id = selectedContact.recipientId;
    const midnight = new Date();
    midnight.setHours(0, 0, 0, 0);
    const { count, error } = await sb
      .from("pings")
      .select("id", { count: "exact", head: true })
      .or(pairFilter(id))
      .gte("created_at", midnight.toISOString());
    if (error || !selectedContact || selectedContact.recipientId !== id) return;
    groupCount = count || 0;
    groupProgress();
  }

  let lastSentAt = 0;
  function questEvents(ping) {
    groupCount++;
    groupProgress();
    if (ping.sender_id !== currentUser.id) {
      if (lastSentAt && Date.now() - lastSentAt < 120000) progress("reply");
      lastSentAt = 0;
      return;
    }
    lastSentAt = Date.now();
    if (ping.type === "file") return progress("file");
    const text = ping.content || "";
    const roll = text.match(/^\* .+ slår (\d+) \(1–100\)\. \*$/);
    if (roll) {
      if (Number(roll[1]) > 90) progress("roll");
    } else if (RE_LOOT.test(text)) progress("loot");
    else if (RE_ACTION.test(text) && !RE_DING.test(text) && !RE_DUEL.test(text) && !RE_GOLD.test(text)) progress("emote");
    const emojis = (text.match(/:e:[a-z-]+\/[a-zåäö-]+:/g) || []).length;
    if (emojis) progress("emoji", emojis);
  }

  COMMANDS.push(
    {
      name: "duel",
      summary: "utmana din vän: båda slår /roll, högst vinner",
      run: () => sendLine(`* ${me()} utmanar ${them()} på duell! Slå /roll. *`),
    },
    {
      name: "quests",
      summary: "visa dagens quests",
      run(ctx) {
        const rows = questList(questState()).map((x) => `${x.n >= x.max ? "[x]" : "[ ]"} ${x.text} (${x.n}/${x.max})`);
        ctx.systemLine("Dagens quests\n" + rows.join("\n") + "\nAlla tre lockar fram något sällsynt.");
      },
    },
    {
      name: "vault",
      summary: "öppna stallet med alla dina mounts och djur",
      run() {
        openStable();
      },
    },
    {
      name: "pets",
      summary: "visa vad du har fångat, eller byt sällskap med /pets och ett nummer",
      async run(ctx, args) {
        const pets = store.get("pets", []);
        if (!pets.length) return ctx.systemLine("Du har inte fångat något än.");
        const chosen = pets[parseInt(args, 10) - 1];
        if (chosen) {
          store.set("companion", chosen);
          drawWild();
        }
        const all = await Promise.all(pets.map(creature));
        ctx.systemLine(all.map((c, i) => `${i + 1}. ${c ? `${c.name} (${c.rarity})` : "Okänd varelse"}`).join("\n"));
      },
    }
  );

  function drawCorner() {
    drawPurse();
    dailyPay();
    drawQuests();
    drawWild();
  }
  setInterval(() => {
    // Håll nedräkningen och dygnsskiftet aktuella utan att störa ett pågående försök.
    if (!isOn() || !currentUser || document.hidden) return;
    drawQuests();
    if (!store.get("wild", null)) drawWild();
  }, 30000);

  // ── Av och på ──────────────────────────────────────────────
  let wasOn = null;
  function sync() {
    const on = isOn();
    if (on === wasOn) return;
    const first = wasOn === null;
    wasOn = on;
    if (!on) {
      closePicker();
      closePanel();
    }
    translate(on);
    toggleCommands(on);
    if (on) {
      if (!zone) travel();
      if (currentUser) {
        if (!first) loadingScreen();
        loadOwnLook();
        decorateFrames();
        shareLook();
        loadFriendLooks();
        openSave();
        // Ladda om chatten så att osedda ding firas och ryktet räknas.
        if (selectedContact && !first) loadPings();
      }
      whenLoaded(() => achieve("login"));
    }
  }

  // /app?tema=wow slår på temat direkt, för att kunna skicka en länk.
  const url = new URL(location.href);
  if (url.searchParams.get("tema") === "wow") {
    setThemeFromCommand("wow");
    url.searchParams.delete("tema");
    history.replaceState(null, "", url.pathname + url.search + url.hash);
  }

  new MutationObserver(sync).observe(root, { attributes: true, attributeFilter: ["data-theme"] });
  sync();
})();
