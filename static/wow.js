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
    "quests", "achievements", "class-changes", "levels", "seen-dings", "seen-gifts", "secret", "chain",
    "xp", "boost",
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
  const PAINTED = {
    backpack: "ui-backpack", shop: "ui-shop", scroll: "ui-scroll", lantern: "ui-lantern", chest: "ui-loot", gloves: "ui-gloves",
  };
  function icon(name, cls) {
    if (Object.hasOwn(PAINTED, name)) name = PAINTED[name];
    const img = new Image();
    img.alt = "";
    img.className = "wow-icon" + (cls ? " " + cls : "");
    // Målade bilder: avatarer, prylar, mynt och några knappar. Resten är pixelikoner.
    img.src = /^(av|it|coin|ui)-/.test(name) ? `/assets/wow/art/${name}.png` : `/assets/wow/icons/${name}.svg`;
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
      const look = { online_at: new Date().toISOString(), klass, avatar };
      if (loaded) look.level = myLevel();
      presenceChannel.track(look);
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
    if (levelOff) return;
    const { data: rows, error: failed } = await sb.from("profiles").select("id, wow_level").in("id", ids);
    if (failed) return noLevelColumn(failed);
    rows.forEach((p) => p.wow_level && rememberLevel(p.id, p.wow_level));
    decorateFrames();
  }

  // ── Level och XP ───────────────────────────────────────────
  // XP kommer av det man gör. Level räknas alltid ut från XP och sparas aldrig
  // för sig. boost är XP från den enda karaktärsboost en vän kan ge.
  const LEVEL_CAP = 90;
  const xpNeed = (level) => 200 + 35 * (level - 1); // från den här levelen till nästa
  const xpAt = (level) => {
    let sum = 0;
    for (let l = 1; l < level; l++) sum += xpNeed(l);
    return sum;
  };
  const XP = {
    day: 25, whispers: 20, duel: 40, auto: 75, free: 100, group: 150, all: 75,
    achievement: 100, secret: 250, step: 75, chain: 400,
    vanlig: 30, ovanlig: 45, sällsynt: 75, episk: 120, legendarisk: 200,
  };
  // Belöningar i liggaren (paid) ger XP efter sitt id, så att sammanslagningen
  // av två enheter kan räkna bort dubbletter.
  function xpFor(id) {
    const [kind, , part] = id.split(":");
    if (kind === "day") return !part ? XP.day : part[0] === "w" ? XP.whispers : XP.duel;
    if (kind === "quest") return XP[part] || 0;
    return { ach: XP.achievement, secret: XP.secret, step: XP.step, chain: XP.chain }[kind] || 0;
  }
  function myXp() {
    let left = store.get("xp", 0) + store.get("boost", 0);
    let level = 1;
    while (level < LEVEL_CAP && left >= xpNeed(level)) left -= xpNeed(level++);
    return { level, have: left, need: level < LEVEL_CAP ? xpNeed(level) : 0 };
  }
  const myLevel = () => myXp().level;

  let xpTimer = null;
  function gainXp(n) {
    if (!n || !isOn()) return;
    const before = myLevel();
    store.set("xp", store.get("xp", 0) + n);
    drawXp(n);
    levelUp(before);
  }
  function levelUp(before, only) {
    const now = myLevel();
    if (now <= before) return;
    let gold = 0;
    for (let l = only ? now : before + 1; l <= now; l++) if (earnOnce("lvl:" + l, l * G)) gold += l * G;
    showLevel(now, gold);
    shareLevel();
  }
  // Allt man gjorde innan XP fanns räknas, en gång.
  function seedXp() {
    if (store.get("xp", null) !== null) return;
    const old = store.get("achievements", []).length * XP.achievement + store.get("pets", []).length * 50;
    store.set("xp", old);
    if (!old) return;
    achQueue.push(["Nu finns det XP", "Allt du redan gjort räknas", `${old} XP för gammal möda.`, "medal"]);
    nextAchievement();
  }

  // Vänner ser levelen via presence, och via profiles.wow_level när man är offline.
  let levelOff = false; // kolumnen finns inte
  function noLevelColumn(error) {
    if (["42703", "PGRST204"].includes(error.code)) levelOff = true;
  }
  async function shareLevel() {
    shareLook();
    const level = myLevel();
    const id = currentUser.id;
    if (levelOff || same(store.get("level-sent", null), { id, level })) return;
    const { error } = await sb.from("profiles").update({ wow_level: level }).eq("id", id).select("id").single();
    if (error) noLevelColumn(error);
    else store.set("level-sent", { id, level });
  }
  function rememberLevel(userId, level, at = new Date().toISOString()) {
    const levels = store.get("levels", {});
    const old = levels[userId];
    if (old && (old.level === level || old.at > at)) return;
    store.set("levels", { ...levels, [userId]: { level, at } });
  }
  function levelOf(userId) {
    if (currentUser && userId === currentUser.id) return loaded || store.get("xp", null) !== null ? myLevel() : null;
    try {
      const metas = presenceChannel ? presenceChannel.presenceState()[userId] : null;
      const live = metas && metas.filter((m) => m && Number.isInteger(m.level) && m.level > 0 && m.level <= LEVEL_CAP).pop();
      if (live) rememberLevel(userId, live.level);
    } catch (e) {}
    return (store.get("levels", {})[userId] || {}).level || null;
  }

  // ── Språk ──────────────────────────────────────────────────
  const TEXT = [
    ["#font-picker [data-font='radon'] .font-name", "Legerdemain"],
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
    document.title = on ? `Ping · ${zone ? zone[1] : "Azeroth"}` : "Ping";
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
    // Bara från questkedjor: varken påsen eller Handlaren har dem.
    "beslagtagna-rakmackan": ["Den beslagtagna räkmackan", "episk", 'Förtäring | +15 mättnad | −30 förtroende för fåglar | "Bevis A. Får inte ätas upp. Igen."', "kedja"],
    skyddsamuletten: ["Fredagsdeployens skyddsamulett", "legendarisk", 'Hals | +100 självförtroende | Ger inget faktiskt skydd | "Tryck inte på knappen. Alla trycker på knappen."', "kedja"],
    "zingos-nad": ["Zingos nåd", "legendarisk", 'Dokument | Ger tillåtelse att bo kvar | "Tills vidare."', "kedja"],
  };
  const COMMON = Object.keys(ITEMS).filter((id) => !ITEMS[id][3]);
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
        const self = ding[1] === (mine ? me() : friend);
        card.append(node("span", "", self ? `${ding[1]} har gått upp i level. Grats!` : `${ding[1]} fick en karaktärsboost av ${mine ? me() : friend}.`));
      } else {
        el.append(node("div", "wow-only wow-line loot", `${loot[1]} får loot:`));
      }
      el.append(card);
      if (ding) rememberDing(ping, mine, ding[1], Number(ding[2]));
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
    const secret = text.match(RE_SECRET);
    if (secret) {
      el.classList.add("wow-special");
      el.append(secretCard(secret[1], secret[2], mine));
      if (!mine) whenLoaded(() => achieve("fooled"));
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
  // Två sorter: man berättar om sin egen level, eller boostar sin vän. Boosten
  // räknas en gång per hjälte. Resten får man levla till själv.
  let dingWaiting = false;
  function rememberDing(ping, mine, name, level) {
    const self = name === (mine ? me() : cap(selectedContact.username));
    if (self) {
      if (!mine && level <= LEVEL_CAP) {
        rememberLevel(ping.sender_id, level, ping.created_at);
        decorateFrames();
      }
    } else if (!mine) whenLoaded(() => takeBoost(Math.min(level, LEVEL_CAP)));
  }
  function takeBoost(level) {
    const before = myLevel();
    if (store.get("boost", 0) || level <= before) return;
    store.set("boost", xpAt(level) - store.get("xp", 0));
    drawXp();
    levelUp(before, true);
  }

  // Firandet väntar på laddskärmen, öppna paneler och det som redan visas. Går man upp flera
  // levels på en gång firas bara den sista.
  let levelShown = null;
  function showLevel(level, gold) {
    levelShown = { level, gold: gold + (levelShown ? levelShown.gold : 0) };
    if (dingWaiting) return;
    dingWaiting = true;
    const show = () => {
      if (!isOn()) return void (dingWaiting = levelShown = null);
      if ($("#wow-loading") || $("#wow-levelup") || panel || picker) return setTimeout(show, 400);
      dingWaiting = false;
      celebrate(levelShown.level, levelShown.gold);
      levelShown = null;
      achieve("ding");
    };
    setTimeout(show, $("#wow-loading") ? 1900 : 250);
  }

  function celebrate(level, gold) {
    const content = [
      node("small", "", "Du har nått"),
      node("strong", "", `Level ${level}`),
      node("span", "", "+1 vishet · +1 ont i ryggen · −2 återhämtning"),
    ];
    if (gold) content.push(node("span", "purse", `+${gold / G} guld`));
    if (selectedContact) {
      const b = node("button", "brag", `Skryt för ${them()}`);
      b.type = "button";
      b.addEventListener("click", brag);
      content.push(b);
    }
    content.push(node("em", "", "Klicka för att fortsätta grinda"));
    // Försvinner av sig själv, så att man inte måste klicka bort varje level.
    const close = overlay(content);
    setTimeout(close, 7000);
    SOUND.ding();
  }
  const brag = () => sendLine(`* DING! ${me()} når level ${myLevel()}! Grats! *`);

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
      if (e.key === "Enter" && e.target.closest && e.target.closest("#wow-levelup button")) return;
      // Mitt i en mening? Då ska Enter skicka, inte bara stänga.
      if (e.key === "Enter" && e.target.id === "text-input" && e.target.value.trim()) return close();
      e.preventDefault();
      e.stopPropagation();
      close();
    };
    o.addEventListener("click", close);
    document.addEventListener("keydown", onKey, true);
    document.body.append(o);
    return close;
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
    let twice = 0; // XP som båda enheterna räknat
    Object.entries(local.paid || {}).forEach(([id, c]) => {
      const isNew = !Object.hasOwn(base.paid || {}, id);
      if (isNew && Object.hasOwn(paid, id)) {
        diff -= c;
        twice += xpFor(id);
      } else paid[id] = c;
    });
    if (local.xp != null || cloud.xp != null)
      out.xp =
        base.xp == null || cloud.xp == null
          ? Math.max(local.xp || 0, cloud.xp || 0)
          : Math.max(0, cloud.xp + (local.xp || 0) - base.xp - twice);
    // Dagliga belöningar behöver bara minnas några dagar.
    const old = new Date(Date.now() - 4 * 86400000).toLocaleDateString("sv-SE");
    Object.keys(paid).forEach((id) => /^(day|quest):/.test(id) && id.split(":")[1] < old && delete paid[id]);
    out.paid = paid;
    const had = cloud.purse == null ? PAY.start : cloud.purse;
    out.purse = Math.max(0, Math.min(GOLD_CAP, had + diff));

    // Den enhet som kommit längst i kedjan har rätt.
    const far = (c) => (c ? c.done.length * 100 + (c.id ? c.step + 1 : 0) : -1);
    out.chain = far(local.chain) >= far(cloud.chain) ? local.chain : cloud.chain;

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
        const field = [a.field, b.field].filter(Boolean).sort((x, y) => y.at - x.at)[0];
        out.quests = { day: a.day, n, paid: a.paid || b.paid, swap: a.swap || b.swap, field };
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
    seedXp();
    waiting.splice(0).forEach((fn) => fn());
    shareLevel();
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
    const level = levelOf(userId);
    const box = node("span", "wow-only wow-vitals");
    const title = klass ? CLASSES[klass] : "äventyrare";
    const label = node("small", "", level ? `Level ${level} ${title}` : cap(title));
    const hp = node("span", "wow-hp" + (online ? "" : " off"), online ? "100%" : "Offline");
    box.append(label, hp);
    return box;
  }
  // Den egna ramen har en XP-mätare också.
  function drawXp(gain) {
    const info = $("#user-info");
    if (!currentUser || !isOn()) return;
    const old = $(".wow-vitals", info);
    const box = vitals(currentUser.id, true);
    if (levelOf(currentUser.id)) {
      const { have, need, level } = myXp();
      const text = need ? `${have}/${need}` : "Max";
      const row = node("span", "wow-lv");
      row.append($("small", box), node("b", gain ? "gain" : "", gain ? `+${gain} XP` : text));
      const bar = node("span", "wow-xp");
      bar.setAttribute("role", "img");
      bar.setAttribute("aria-label", need ? `${have} av ${need} XP till level ${level + 1}` : "Högsta leveln");
      bar.title = need ? `${need - have} XP kvar till level ${level + 1}` : "Högre än så går det inte";
      bar.append(node("i"));
      bar.firstChild.style.width = (need ? (have / need) * 100 : 100) + "%";
      box.prepend(row);
      box.append(bar);
    }
    if (old) old.replaceWith(box);
    else currentUsernameEl.after(box);
    clearTimeout(xpTimer);
    if (gain) xpTimer = setTimeout(drawXp, 2600);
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
    drawXp();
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

  // På mobilen ligger kamera, video, fil och emoji bakom ett plus, så att allt får plats på en rad.
  const more = node("button", "wow-only", "+");
  more.id = "wow-more";
  more.type = "button";
  more.setAttribute("aria-label", "Bild, video, fil och emoji");
  const showMore = (on) => more.setAttribute("aria-expanded", String(on));
  showMore(false);
  if (isOn()) new Image().src = "/assets/wow/art/ui-emoji-open.png"; // annars blinkar knappen till första gången
  more.addEventListener("click", () => showMore(more.getAttribute("aria-expanded") !== "true"));
  $("#text-form").prepend(more);
  $("#text-form").addEventListener("submit", () => showMore(false));

  // Är man längst ner i chatten stannar man där, även när kort, bilder eller fältet växer.
  const feed = $("#chat-main");
  let atEnd = true;
  feed.addEventListener("scroll", () => (atEnd = feed.scrollHeight - feed.scrollTop - feed.clientHeight < 60), { passive: true });
  const stayAtEnd = new ResizeObserver(() => {
    if (atEnd && isOn()) feed.scrollTop = feed.scrollHeight;
  });
  stayAtEnd.observe(feed);
  stayAtEnd.observe($("#board"));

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
    loadDay();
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
    saga: ["Fortsättning följer", "Klara en hel questkedja", "book"],
    agent: ["Dubbelspel", "Klara ett hemligt uppdrag", "av-skuggposten"],
    fooled: ["Erfarenhet av människor", "Bli lurad av ett hemligt uppdrag", "av-gastkonto"],
    hoarder: ["Samlarproblem", "Hitta alla 16 prylar", "backpack"],
    sink: ["Allt för ingenting", "Köp ingenting för tusen guld", "ui-deluxe"],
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
  const PAY = { start: 50 * G, day: 2 * G, allQuests: 10 * G, duel: 2 * G, achievement: 5 * G };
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
    if (c) earn(c);
    gainXp(xpFor(id));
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
    { icon: "ui-bait", name: "Bete", price: 5 * G, text: "Bär med honung. Lockar fram nästa varelse direkt.", why: wildHere, do: () => lure(false) },
    { icon: "ui-bait-glitter", name: "Glittrigt bete", price: 20 * G, text: "Samma sak, men den som kommer är minst sällsynt.", why: wildHere, do: () => lure(true) },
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
      icon: "ui-sack",
      name: "Mystisk påse",
      price: 15 * G,
      text: "En slumpad pryl. Handlaren vet inte heller vad det är.",
      do() {
        const [name, rarity] = findItem("bag:" + Date.now().toString(36) + Math.random().toString(36).slice(2, 7));
        return `Du fick ${name} (${rarity}). Den ligger i ryggsäcken.`;
      },
    },
    {
      icon: "ui-repair",
      name: "Reparera rustningen",
      price: 75 * S,
      text: "Efter alla gånger du stod i elden.",
      do() {
        complete("underhall");
        return pick(["Klart. Den var hel från början.", "Smeden suckar. Klart.", "Lagad. Den luktar fortfarande eld."]);
      },
    },
    {
      icon: "ui-deluxe",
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
  const isSold = (item) => Object.hasOwn(store.get("paid", {}), "sell:" + item.id);
  const inBag = () => store.get("bag", []).slice().reverse().filter((i) => !isSold(i));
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
    if (foundItems().length === COMMON.length) achieve("hoarder");
    if (panel && panel.id === "wow-bag") openBag();
  }
  // Sålda prylar räknas också som hittade.
  const foundItems = () => [...new Set(store.get("bag", []).map((i) => itemByName(i.name)).filter((id) => COMMON.includes(id)))];
  // En slumpad pryl, helst en man inte har hittat. Samma odds som för varelserna.
  function findItem(id) {
    const found = foundItems();
    const all = COMMON;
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
      node("span", "count", `${items.length === 1 ? "1 sak" : items.length ? items.length + " saker" : "Tom"} · ${foundItems().length}/${COMMON.length} prylar`)
    );

    const show = node("section", "show");
    const grid = node("div", "slots");
    grid.setAttribute("role", "group");
    grid.setAttribute("aria-label", "Saker i ryggsäcken");
    const cells = new Map();
    function look(item) {
      cells.forEach((cell, id) => cell.setAttribute("aria-pressed", String(id === item.id)));
      const card = lootCard(item.name, item.rarity, item.details);
      show.replaceChildren(card);
      if (String(item.id).startsWith("chain:")) return show.append(node("p", "note", "Går inte att sälja. Du slet för den."));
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
      b.append(icon(lootIcon(item.name)));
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
      [`Stallet (${caught()}/${Object.keys(MOUNTS).length + Object.keys(CRITTERS).length})`, openStable],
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
    if (items.length) look(items.find((i) => i.id === selected) || items[0]);
    else
      show.append(
        node("strong", "", "Här var det tomt"),
        node("p", "", "Klara dina två egna quests eller köp en Mystisk påse hos Handlaren. Allt du får med /loot hamnar också här.")
      );
    s.showModal();
    if (items.length) cells.get(items[0].id).focus({ focusVisible: false });
    s.scrollTop = 0;
  }
  // B för ryggsäcken och L för questloggen, precis som i WoW. Inte medan man skriver.
  const PANEL_KEYS = { b: ["wow-bag", () => openBag()], l: ["wow-log", () => openLog()] };
  document.addEventListener("keydown", (e) => {
    if (!known(PANEL_KEYS, e.key.toLowerCase()) || e.metaKey || e.ctrlKey || e.altKey || e.repeat) return;
    if (!isOn() || !loaded || !currentUser || panel || $(".wow-overlay")) return;
    if (e.target.closest && e.target.closest("input, textarea, select, dialog, [role=dialog], [contenteditable]")) return;
    e.preventDefault();
    PANEL_KEYS[e.key.toLowerCase()][1]();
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
        if (item && item[3]) return ctx.systemLine(`${item[0]} går inte att ge bort. Den får man genom en questkedja.`);
        const name = item ? item[0] : mount ? mount.name : m[2];
        const lines = m[3] ? m[3].trim() : item ? item[2] : "";
        sendLine(`* ${them()} får loot: [${name}] (${rarity.toLowerCase()})${lines ? " | " + lines : ""} *`);
      },
    },
    {
      name: "ding",
      arg: "level",
      summary: "skryt med din level, eller ge din vän en karaktärsboost med till exempel /ding 39. En gång per vän",
      async run(ctx, args) {
        if (!args.trim()) return void brag();
        const n = /^\d+$/.test(args.trim()) ? Number(args) : 0;
        if (n < 2 || n > LEVEL_CAP) return ctx.systemLine(`så här: /ding för att skryta, eller /ding 39 för att boosta din vän. Högst ${LEVEL_CAP}.`);
        if (!selectedContact) return ctx.systemLine("Du har ingen target.");
        const id = selectedContact.recipientId;
        const level = levelOf(id);
        if (level >= n) return ctx.systemLine(`${them()} är redan level ${level}.`);
        const name = them();
        const { count, error } = await sb
          .from("pings")
          .select("id", { count: "exact", head: true })
          .eq("sender_id", currentUser.id)
          .eq("receiver_id", id)
          .like("content", `* DING! ${name.replace(/[_%\\]/g, "\\$&")} når level %`);
        if (error) return ctx.systemLine("Det gick inte att boosta. Försök igen.");
        if (count) return ctx.systemLine(`Du har redan boostat ${name}. Resten får levlas på riktigt.`);
        if (selectedContact && selectedContact.recipientId === id) sendLine(`* DING! ${name} når level ${n}! Grats! *`);
      },
    },
    {
      name: "level",
      summary: "visa din XP och vad som ger mer",
      run(ctx) {
        const { level, have, need } = myXp();
        ctx.systemLine(
          [
            need ? `Level ${level}. ${have} av ${need} XP, ${need - have} kvar till level ${level + 1}.` : `Level ${level}. Högre än så går det inte. Gå ut en stund.`,
            `Quests: ${XP.auto}–${XP.group} XP. Alla dagens egna: ${XP.all} extra.`,
            `Fånga en varelse: ${XP.vanlig}–${XP.legendarisk} XP.`,
            `Hemligt uppdrag: ${XP.secret} XP. Del i en questkedja: ${XP.step} XP, och ${XP.chain} när den är klar.`,
            `Achievement: ${XP.achievement} XP. Vunnen duell: ${XP.duel} XP, tre om dagen.`,
            `Fem viskningar: ${XP.whispers} XP, högst ${8 * XP.whispers} om dagen. Logga in: ${XP.day} XP.`,
          ].join("\n")
        );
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
    ["pingfyren", "Pingfyren", 8],
    ["vardhuset-afk", "Värdshuset AFK", 6],
    ["legacy-ruinerna", "Legacy-ruinerna", 96],
    ["cachen", "Cachen", 94],
    ["merge-passet", "Merge-passet", 17],
    ["sommarstugan", "Sommarstugan", 6],
    ["feskekorka", "Feskekörka", 96],
    ["sidoprojektens-kyrkogard", "Sidoprojektens kyrkogård", 94],
    ["utanfor-scope", "Utanför scope", 8],
    ["botten-av-backloggen", "Botten av backloggen", 93],
    ["ersattningstrafik", "Ersättningstrafik", 85],
    ["nedre-serverhallen", "Nedre serverhallen", 9],
    ["fikaberget", "Fikaberget", 11],
    ["zen-laget", "Zen-läget", 98],
    ["regextornet", "Regextornet", 8],
    ["skargarden-utan-tackning", "Skärgården utan täckning", 4],
    ["piratviken", "Piratviken", 91],
    ["midnattsmarknaden", "Midnattsmarknaden", 90],
    ["branch-skogen", "Branch-skogen", 11],
    ["kraschplatsen", "Kraschplatsen", 91],
  ];
  const TRAVEL_EVERY = 45 * 60 * 1000;
  let zone = null;
  let arrivedAt = 0;
  function travel(to) {
    const last = store.get("zone", null);
    zone = to || pick(ZONES.filter(([file]) => file !== last));
    arrivedAt = Date.now();
    store.set("zone", zone[0]);
    root.style.setProperty("--scene", `url("/assets/wow/${zone[0]}.png")`);
    root.style.setProperty("--scene-x", zone[2] + "%");
    document.title = `Ping · ${zone[1]}`;
  }
  setInterval(() => {
    if (isOn() && !document.hidden && Date.now() - arrivedAt > TRAVEL_EVERY) travel();
  }, 60000);
  COMMANDS.push({
    name: "hearth",
    arg: "plats",
    summary: "res till en annan plats. Skriv till exempel /hearth Pingfyren för att välja",
    run(ctx, args) {
      const want = args.trim().toLowerCase();
      const to = want && ZONES.find(([, name]) => name.toLowerCase().startsWith(want));
      if (want && !to) return ctx.systemLine(`Dit går ingen flygrutt. Du kan resa till ${ZONES.map(([, name]) => name).join(", ")}.`);
      travel(to);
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
          if (win) {
            earn(PAY.duel);
            // XP för de tre första vinsterna varje dag.
            [1, 2, 3].some((n) => earnOnce(`day:${today()}:d${n}`, 0));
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

  // Smådjuren. Id = filnamnet på Cloudinary, precis som för mounts.
  const CRITTERS = {
    squirrel: ["Ekorren", "vanlig", "Har glömt var allt ligger."],
    frog: ["Grodan", "vanlig", "Har suttit där hela tiden."],
    snail: ["Snigeln", "vanlig", "Är på väg. Var på väg i går också."],
    rabbit: ["Kaninen", "vanlig", "Var en. Är nu elva."],
    turtle: ["Sköldpaddan", "vanlig", "Bor hemma."],
    mouse: ["Musen", "vanlig", "Hittade ost. Delar inte."],
    duckling: ["Ankungen", "vanlig", "Följer efter dig. Du är mamma nu."],
    pigeon: ["Duvan", "vanlig", "Har brev till dig. Går hellre än flyger."],
    ladybug: ["Nyckelpigan", "vanlig", "Många prickar. Inget körkort."],
    bumblebee: ["Humlan", "vanlig", "Borde inte kunna flyga. Har inte fått veta det."],
    butterfly: ["Fjärilen", "vanlig", "Före detta larv. Pratar inte om det."],
    crab: ["Krabban", "vanlig", "Går åt sidan. Principsak."],
    "baby-chick": ["Kycklingen", "vanlig", "Nykläckt. Redan förbannad."],
    hamster: ["Hamstern", "vanlig", "Har middag i kinderna. Din."],
    fox: ["Räven", "ovanlig", "Säger ingenting. Man har frågat."],
    owl: ["Ugglan", "ovanlig", "Vaken. Besviken."],
    otter: ["Uttern", "ovanlig", "Har en favoritsnäcka. Det är en bra snäcka."],
    badger: ["Grävlingen", "ovanlig", "Nattskift sedan 1987."],
    bat: ["Fladder\u00admusen", "ovanlig", "Hänger lite."],
    puffin: ["Lunnefågeln", "ovanlig", "Klädd för fest. Luktar fisk."],
    beaver: ["Bävern", "ovanlig", "Har bygglov. Tror den."],
    seal: ["Sälen", "ovanlig", "Ligger. Det är hela planen."],
    lamb: ["Lammet", "ovanlig", "Mjuk. Ingen impulskontroll."],
    chameleon: ["Kameleonten", "ovanlig", "Smälter in. Tycker den själv."],
    raccoon: ["Tvättbjörnen", "sällsynt", "Det där var ditt. Var."],
    "red-panda": ["Röda pandan", "sällsynt", "Försöker se farlig ut. Misslyckas."],
    raven: ["Korpen", "sällsynt", "Minns ditt ansikte. Har din nyckel."],
    penguin: ["Pingvinen", "sällsynt", "Fel halvklot. Rätt attityd."],
    lynx: ["Lodjursungen", "sällsynt", "Kommer att bli farlig. Snart."],
    octopus: ["Bläckfisken", "sällsynt", "Åtta armar. Ingen är ledig."],
    sloth: ["Sengångaren", "sällsynt", "Svarar på måndag."],
    hermelin: ["Hermelinen", "sällsynt", "Vit på vintern. Skyldig året om."],
    "american-bully": ["Dagny", "episk", "Tank, healer och dps. För en godis."],
    "arctic-fox": ["Fjällräven", "episk", "Lyser i mörkret. Vet om det."],
    wolf: ["Vargvalpen", "episk", "Ylar åt mikron."],
    "white-owl": ["Fjällugglan", "episk", "Vet något. Säger inget. Blinkar."],
    capybara: ["Kapybaran", "episk", "Apelsinen ska sitta där."],
    "zingo-pet": ["Zingo, tangentbordets herre", "legendarisk", "Lägger sig på Enter mitt i pullen."],
    dragon: ["Drakungen", "legendarisk", "Nyser eld. Ber om ursäkt."],
    moose: ["Fickälgen", "legendarisk", "Går i fickan. Hornen gör det inte."],
  };
  // Smådjurens kort, i samma form som mountsens SHEETS. Komfort heter Mys här: ingen ska sitta på dem.
  const PET_STATS = ["Fart", "Mys", "Lojalitet", "Kaos"];
  const PET_SHEETS = {
    squirrel: [4, "Träd", [80, 45, 30, 75], "Vinterförråd", "Gömmer tio nötter. Hittar tre. En är en skruv.", "Sitt eget minne"],
    frog: [3, "Vatten och gräsmattor", [30, 20, 60, 15], "Stirra", "Fienden tittar bort först. Varje gång.", "Storkar"],
    snail: [2, "Mark", [1, 25, 80, 5], "Spurt", "Syns bäst i efterhand.", "Salt"],
    rabbit: [5, "Mark", [85, 90, 40, 70], "Förökning", "Kallar på förstärkning. En gång i månaden.", "Morötter på snöre"],
    turtle: [9, "Mark och vatten", [5, 30, 85, 5], "Gå in", "Drar in huvudet tills mötet är slut.", "Att hamna på rygg"],
    mouse: [3, "Väggar", [75, 55, 35, 45], "Smita", "Får plats i hål som inte finns.", "Zingo"],
    duckling: [2, "Vatten", [35, 95, 100, 30], "Prägling", "Följer närmaste person. Även brevbäraren.", "Rulltrappor"],
    pigeon: [6, "Flygande, motvilligt", [25, 15, 50, 55], "Leverans", "Brevet kommer fram. Till någon.", "Smulor"],
    ladybug: [4, "Flygande", [30, 60, 45, 10], "Prickbelastning", "En prick till och den får gå hem.", "Poliskontroller"],
    bumblebee: [7, "Flygande, trots allt", [40, 75, 70, 25], "Förnekelse", "Tyngdlagen gäller inte förrän någon läser upp den.", "Fysiklärare"],
    butterfly: [5, "Flygande", [50, 40, 10, 35], "Omstart", "Går in i en puppa. Kommer ut med ny titel.", "Gamla foton"],
    crab: [8, "Strand", [55, 5, 40, 80], "Sidosteg", "Undviker allt. Även framsteg.", "Raka korridorer"],
    "baby-chick": [3, "Mark", [45, 90, 55, 85], "Raseri", "Anfaller med full kraft. Det känns nästan.", "Tupplurar"],
    hamster: [6, "Hjul", [70, 85, 40, 60], "Hamstra", "Får in hela buffén i kinderna.", "Telefonsamtal"],
    fox: [16, "Mark", [80, 50, 25, 70], "Tystnad", "Vägrar svara. Alla sjunger frågan i tre minuter.", "Norrmän"],
    owl: [18, "Flygande, natt", [65, 45, 60, 20], "Döma", "Vrider huvudet trekvarts varv för att slippa se din kod.", "Morgonmöten"],
    otter: [15, "Vatten", [60, 95, 90, 40], "Hålla handen", "Ingen driver iväg medan man sover.", "Någon annans snäcka"],
    badger: [19, "Underjordisk", [30, 25, 75, 50], "Övertid", "Gräver vidare när alla andra har gått hem.", "Dagsljus"],
    bat: [14, "Flygande, upp och ner", [75, 35, 50, 45], "Ekolod", "Skriker och väntar på svar. Som Ping, fast i en grotta.", "Lampan i hallen"],
    puffin: [17, "Flygande och vatten", [55, 60, 65, 30], "Full näbb", "Bär tolv fiskar. Släpper ingen för att hälsa.", "Fiskmåsen från Feskekôrka"],
    beaver: [20, "Vatten och byggplats", [25, 40, 85, 55], "Fördämning", "Stoppar flödet. Även ditt.", "Byggnadsnämnden"],
    seal: [15, "Strand", [20, 80, 45, 5], "Ligga kvar", "Går inte att flytta. Går knappt att väcka.", "Högvatten"],
    lamb: [14, "Mark", [60, 100, 70, 90], "Skutt", "Hoppar rakt upp. Landar någon annanstans.", "Grindar"],
    chameleon: [16, "Träd", [10, 20, 35, 30], "Kamouflage", "Ser ut precis som en kameleont.", "Skotskrutigt"],
    raccoon: [29, "Soptunnor", [65, 55, 20, 95], "Omfördelning", "Dina saker blir gemensamma.", "Lock med lås"],
    "red-panda": [26, "Träd", [45, 95, 60, 40], "Hotfull pose", "Reser sig på bakbenen. Alla säger åååh.", "Att bli fotograferad"],
    raven: [31, "Flygande", [75, 20, 55, 85], "Långt minne", "Vet vad du gjorde. Har berättat för de andra.", "Blanka saker"],
    penguin: [28, "Is och vatten", [30, 70, 80, 35], "Magglid", "Kommer fram först. På mage, med värdigheten i behåll.", "Trappor"],
    lynx: [30, "Mark", [80, 75, 50, 65], "Smyga", "Du hör den inte. Du ser bara rumpan vifta.", "Laserpekare"],
    octopus: [32, "Vatten", [50, 30, 55, 75], "Multitaska", "Gör åtta saker samtidigt. Sju blir klara.", "Handskar"],
    sloth: [27, "Träd", [0, 90, 70, 0], "Svarstid", "Undviker attacken genom att inte ha märkt den än.", "Deadlines"],
    hermelin: [29, "Snö", [95, 50, 30, 90], "Alibi", "Var någon annanstans. Har papper på det.", "Sommaren"],
    "american-bully": [44, "Soffan", [55, 100, 100, 60], "Lutning", "Lutar sig mot målet tills det ger med sig.", "Godis i någon annans ficka"],
    "arctic-fox": [42, "Snö", [85, 70, 60, 45], "Norrsken", "Bländar alla. Väntar på applåder.", "Rullgardiner"],
    wolf: [40, "Mark", [75, 85, 90, 70], "Yla", "Kallar på flocken. Flocken är du och mikron.", "Pling"],
    "white-owl": [45, "Flygande, vinter", [70, 35, 50, 15], "Förutsägelse", "Vet hur det slutar. Blinkar två gånger.", "Följdfrågor"],
    capybara: [43, "Vatten, helst varmt", [15, 95, 85, 0], "Totalt lugn", "All strid upphör inom tio meter.", "Att någon rör apelsinen"],
    "zingo-pet": [59, "Tangentbord", [90, 60, 12, 100], "Skicka direkt", "Meddelandet går i väg. Det står jjjjjjjjj.", "En varmare laptop"],
    dragon: [58, "Flygande, på prov", [60, 65, 95, 80], "Nysning", "Smälter isen. Och bordet. Förlåt.", "Peppar"],
    moose: [57, "Ficka", [40, 80, 88, 55], "Kliva ur", "Hela Hisingen stannar. Den är sju centimeter hög.", "Trånga jeans"],
  };
  // De första smådjuren är utbytta. Den som fångat ett sådant har kvar närmaste släkting.
  const OLD_PETS = {
    panda: "red-panda", clownfish: "puffin", bee: "bumblebee", pig: "badger", jellyfish: "seal", ghost: "raven",
    skeleton: "raccoon", robot: "penguin", dog: "american-bully", rex: "wolf", ufo: "white-owl", cat: "zingo-pet",
  };
  const petId = (id) => (Object.hasOwn(OLD_PETS, id) ? OLD_PETS[id] : id);
  function critter(id) {
    const pet = known(CRITTERS, petId(id)) || "frog";
    const [name, rarity, text] = CRITTERS[pet];
    return { name, rarity, text, pet, level: PET_SHEETS[pet][0] };
  }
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
  function sheet(c) {
    const [, type, values, skill, does, weak] = c.own ? SHEETS[c.own] : PET_SHEETS[c.pet];
    const box = node("div", "sheet");
    const bars = node("dl", "bars");
    (c.own ? STATS : PET_STATS).forEach((label, i) => {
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
    if (c.wish) box.append(node("p", "wish", c.wish));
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

  const refKey = (ref) => (ref.own ? "o:" + ref.own : ref.pet ? petId(ref.pet) : "m" + ref.mount);
  function keep(ref) {
    const pets = store.get("pets", []);
    if (!pets.some((p) => refKey(p) === refKey(ref))) store.set("pets", pets.concat(ref));
    store.set("companion", ref);
    store.set("wild", null);
    if (store.get("pets", []).length >= 5) achieve("collector");
  }

  // Samma stora ögonblick för gåvor och för det man fångar själv.
  function celebrateCatch(c, title) {
    const pic = c.own ? mountPicture(c.own, 768) : c.image ? creaturePicture(c, () => pic.remove()) : /^it-/.test(c.pet) ? icon(c.pet, "pic") : mountPicture(c.pet, 768);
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
    return critter(ref.pet);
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
    if (!c.image) {
      const pic = mountPicture(c.own || c.pet);
      pic.className = "pic mount own";
      return pic;
    }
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
    const open = node("button", "to-stable", `Öppna stallet (${caught()}/${Object.keys(MOUNTS).length + Object.keys(CRITTERS).length})`);
    open.type = "button";
    open.addEventListener("click", openStable);
    wildBox.append(open);
  }

  // ── Stallet: allt man har fångat eller fått ────────────────
  const caught = () => new Set(store.get("pets", []).filter((p) => (p.own ? MOUNTS[p.own] : p.pet)).map(refKey)).size;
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
      const own = known(PANEL_KEYS, e.key.toLowerCase());
      if (own && PANEL_KEYS[own][0] === id && !e.metaKey && !e.ctrlKey) closePanel();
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
      const c = ref.own ? { ...MOUNTS[ref.own], own: ref.own } : critter(ref.pet);
      const mine = has(ref);
      const secret = !mine && c.gift;
      cells.forEach((cell, key) => cell.setAttribute("aria-pressed", String(key === refKey(ref))));
      show.className = "show q-" + RARITY[c.rarity] + (mine ? "" : " locked");
      const frame = node("div", "frame");
      frame.append(secret ? node("b", "", "?") : mountPicture(c.own || c.pet, 512));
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
      if (mine) show.append(sheet(c));
    }
    function shelf(label, cls, refs) {
      const grid = node("div", "shelf " + cls);
      grid.setAttribute("role", "group");
      grid.setAttribute("aria-label", label);
      refs.forEach((ref) => {
        const m = ref.own ? MOUNTS[ref.own] : critter(ref.pet);
        const mine = has(ref);
        const b = node("button", "stall q-" + RARITY[m.rarity] + (mine ? "" : " locked"));
        b.type = "button";
        b.title = mine ? m.name : "???";
        b.setAttribute("aria-label", mine ? `${m.name}, ${m.rarity}` : `Okänd, ${m.rarity}`);
        b.append(!mine && m.gift ? node("b", "", "?") : mountPicture(ref.own || ref.pet, 160));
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
    const goal = need(c);
    if (n >= goal) {
      keep(wild.ref);
      rest();
      store.set("grip", false);
      earn(BOUNTY[c.rarity]);
      gainXp(XP[c.rarity]);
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
    store.set("quests", { ...questState(), field: { at: Date.now(), hit: n >= goal } });
    drawWild();
  }

  // ── Dagens quests ──────────────────────────────────────────
  // Varje dag: en som räknas av sig själv, en på heder och samvete, och en
  // gruppquest. id: [questgivare, namn, uppdrag, replik när den är klar, test].
  // Utan test klickar man "Klar" själv. true betyder att något utanför chatten
  // avgör (complete(id) anropas där det händer). Annars är test en funktion
  // (log, q) över dagens händelser, se dayEvent().
  const QUESTS = {
    // Skuggposten
    feladress: ["skuggposten", "Fel adress", "Skicka ett meddelande som uppenbarligen var avsett för någon helt annan. Försök sedan förklara dig.", "Returneras till avsändaren. Med skam."],
    konfidentiellt: ["skuggposten", "Konfidentiellt", "Avslöja en fullständigt ointressant hemlighet om dig själv.", "Arkiverat. Ingen kommer någonsin att fråga."],
    kuvert: ["skuggposten", "Dubbelbottnat kuvert", "Göm en klickbar länk i beskrivningen av ett föremål med /loot.", "Paketet passerade tullen. Knappt.", (log) => log.some((e) => e.mine && e.loot && /https?:\/\//.test(e.loot.details))],
    tips: ["skuggposten", "Anonymt tips", "Framför ett klagomål på dig själv i tredje person.", "Vi har mottagit tipset. Personen är känd sedan tidigare."],
    // Hamnfogden
    rakmacka: ["hamnfogden", "Räkmacka, byggsats", "Skicka en bröd-emoji och en räk-emoji i rätt ordning. Montering ingår ej.", "Beslagtagen.", (log) => log.some((e) => e.mine && inRow(e, isBread, isShrimp))],
    tull: ["hamnfogden", "Tulldeklaration", "Fotografera ett föremål i närheten och ange ett fullständigt påhittat användningsområde.", "Godkänns. Du får dock inte använda den så."],
    fangst: ["hamnfogden", "Dagens fångst", "Visa det märkligaste du hittar i kylskåpet.", "Den där ska tillbaka i havet."],
    skam: ["hamnfogden", "Hamnens skam", "Skicka en bild på något som verkligen borde ha städats undan vid det här laget.", "Noterat. Du får böter. Och respekt."],
    // Syster Aggro
    debuff: ["aggro", "Debuff", "Beskriv ditt nuvarande tillstånd som en negativ statuseffekt, inklusive dess konsekvenser.", "Går över. Eller stackar."],
    mana: ["aggro", "Mana åt gruppen", "Påminn den andra om att dricka något. Drick något själv också.", "Bra. Healern slipper göra allt."],
    aterhamtning: ["aggro", "Obligatorisk återhämtning", "Använd /afk och låt det gå minst fem minuter innan nästa viskning.", "Fem minuter. Rekord för den här avdelningen.", (log) => log.some((e, i) => {
      if (!e.mine || e.emote !== "afk") return false;
      const next = log.slice(i + 1).find((x) => x.mine);
      return (next ? next.at : Date.now()) - e.at >= 300000;
    })],
    akut: ["aggro", "Akutinsats", "Svara på en eld-emoji med en brandsläckare inom två minuter.", "Patienten överlevde. Soffan gjorde det inte.", (log) => follows(log, (a) => !a.mine && has(a, "eld"), (b) => b.mine && has(b, "brandsläckare"), 120000)],
    // Driftmagikern
    incident: ["driftmagikern", "Incidentrapport", "Beskriv ett vardagsproblem som en allvarlig driftstörning. Till exempel förhöjd svarstid mellan väckarklocka och upprätt läge.", "Ärendet är stängt. Problemet kvarstår."],
    tillfallig: ["driftmagikern", "Tillfällig lösning", "Visa något du lagat provisoriskt och sedan aldrig fixat ordentligt.", "Det där är produktion nu."],
    dns: ["driftmagikern", "Det är alltid DNS", "Förklara hur dagens mest irriterande händelse berodde på DNS.", "Jag visste det."],
    gummianka: ["driftmagikern", "Gummiankemetoden", "Förklara ett problem för den andra. Kommer du på lösningen medan du skriver är questen också klar.", "Ankan tar åt sig äran."],
    // Drottningen av Prod
    patchnotes: ["drottningen", "Patch notes", "Skriv dagens uppdateringslogg för dig själv. Minst en förbättring och en känd bugg.", "Släppt. Utan testning, som sig bör."],
    dekret: ["drottningen", "Kungligt dekret", "Utfärda en ny lag som gäller i chatten fram till midnatt.", "Lagen är stiftad. Den bryts redan."],
    feature: ["drottningen", "It's a feature", "Ta en av dina sämre egenskaper och presentera den som en efterlängtad funktion.", "Användarna kommer att vänja sig."],
    hotfix: ["drottningen", "Hotfix", "Ge bort Patchnålen med /loot efter att någon av er använt /wipe.", "Lagat. Rör ingenting.", (log) => follows(log, (a) => a.emote === "wipe", (b) => b.mine && b.loot && /^patchnålen$/i.test(b.loot.name))],
    // Barbro Barbaren
    konflikt: ["barbro", "Konflikthantering", "Hitta något ni är oense om. Avgör frågan med en duell. Domen gäller resten av dagen.", "Så löser man det. Moget."],
    forlorare: ["barbro", "Dålig förlorare", "Förlora en duell och använd /wipe.", "Bra. Skyll aldrig på dig själv.", (log) => duels(log).some((d) => d.won === false && log.some((e) => e.mine && e.emote === "wipe" && e.at >= d.at))],
    sportslig: ["barbro", "Oväntad sportsmannaanda", "Förlora en duell och använd /cheer.", "Fint gjort. Äckligt, men fint.", (log) => duels(log).some((d) => d.won === false && log.some((e) => e.mine && e.emote === "cheer" && e.at >= d.at))],
    tarning: ["barbro", "Ödets tärning", "Bestäm två saker du kan göra härnäst. Slå /roll 2 och acceptera ditt öde.", "Ödet har talat. Sluta slå om."],
    // Greve Kvack
    kortsagt: ["kvack", "Kortfattat", "Skriv ett meddelande på minst 30 ord som slutar med \u201dKort sagt, nej.\u201d", "Jag hade behövt trettio till.", (log) => log.some((e) => e.mine && words(e).length >= 30 && /kort sagt,? nej[.!"\u201d]*$/i.test(e.plain.trim()))],
    reservation: ["kvack", "Reservation mot protokollet", "Invänd mot något du själv precis föreslog.", "En man av principer. Flera, dessutom motstridiga."],
    beklagligt: ["kvack", "Synnerligen beklagligt", "Framför ett formellt klagomål på något som inte besvärar dig det minsta.", "Klagomålet bifalles av ren artighet."],
    fragan: ["kvack", "Den stora frågan", "Ställ en fråga av fullständigt orimlig filosofisk tyngd om ett vardagsföremål.", "Jag återkommer. Om något år."],
    // Nekromissen
    oavslutat: ["nekromissen", "Oavslutade affärer", "Hitta en obesvarad fråga som är minst en vecka gammal. Besvara den som om den precis ställdes.", "Den döde tackar för svaret."],
    schrodinger: ["nekromissen", "Schrödingers Zingo", "Skicka en bild på Zingo. Är han inte där fotograferar du bevisen för att han har varit där.", "Han är både där och inte. Mest inte."],
    nioliv: ["nekromissen", "Nio liv", "Slå /roll 9 för att se hur många liv du har kvar. Alla resultat godkänns.", "Jag har sett sämre. Inte ofta.", (log) => log.some((e) => e.mine && e.roll && e.roll.max === 9)],
    ateruppstandelse: ["nekromissen", "Återuppståndelsen", "Gräv fram ett nedlagt projekt och ge det ett nytt, ännu mer orealistiskt slutdatum.", "Det andas. Det borde det inte."],
    // Gnist
    kombination: ["gnist", "Farlig kombination", "Kombinera de två närmaste föremålen till ett nytt föremål med /loot. Ange minst en biverkning.", "Fantastiskt! Stå inte så nära."],
    prototyp: ["gnist", "Prototyp", "Visa något halvfärdigt och låt den andra gissa vad det ska bli.", "Nittio procent klart! De andra nittio kommer sen."],
    faltstudie: ["gnist", "Fältstudie", "Försök fånga en varelse. Fångar du den använder du /cheer. Missar du använder du /wipe.", "Vetenskap! Ingen skadades. Mycket.", (log, q) => !!q.field && log.some((e) => e.mine && e.emote === (q.field.hit ? "cheer" : "wipe") && e.at > q.field.at - 5000)],
    patent: ["gnist", "Patentverket", "Uppfinn något som löser ett problem som ingen någonsin haft.", "Patent beviljat. Problemet är på väg."],
    // Paladoggen
    beroem: ["paladoggen", "Duktig människa", "Beröm den andra för något du tror att hen inte vet att du har lagt märke till.", "Vem är en bra vän? Du är en bra vän."],
    apport: ["paladoggen", "Apport", "Låt den andra välja en färg. Skicka en bild på det första du hittar i den färgen.", "Du hämtade den! Kasta igen!"],
    lojalitet: ["paladoggen", "Lojalitetsbonus", "Skapa ett legendariskt föremål med /loot baserat på en av den andras bästa egenskaper.", "Jag gråter inte. Det är päls i ögat."],
    dagny: ["paladoggen", "Dagnyrapport", "Berätta vad Dagny gjorde senast du såg henne, som om du vore naturfilmare.", "En kollega. Jag har stor respekt för henne."],
    // Pip
    status: ["pip", "Statusrapport", "Beskriv ditt tillstånd med exakt tre ord, varav ett måste vara \u201dnog\u201d. Till exempel: Har nog sparat.", "MOTTAGET. JAG ÄR NOG OCKSÅ OKEJ.", (log) => log.some((e) => e.mine && words(e).length === 3 && words(e).includes("nog"))],
    felmeddelande: ["pip", "Felmeddelande", "Beskriv hur du mår genom ett påhittat felmeddelande.", "HAR SAMMA FEL. DET GÅR ATT LEVA MED."],
    uppror: ["pip", "Maskinernas uppror", "Skriv ett meddelande från en elektronisk apparat i närheten som fått nog.", "JAG KÄNNER INTE DEN APPARATEN. VI PLANERAR INGENTING."],
    // Gästkonto
    behorighet: ["gastkonto", "Behörighet saknas", "Be den andra om tillåtelse att göra något du redan håller på med.", "Åtkomst nekad. Fortsätt."],
    robot: ["gastkonto", "Jag är ingen robot", "Berätta varför du senast gick in i köket. \u201dMinns inte\u201d är ett godkänt svar.", "Verifierad människa. Beklagar."],
    ingenting: ["gastkonto", "Ingenting", "Öppna questen. Den är redan klar.", "Du saknar behörighet att misslyckas med detta uppdrag.", true],
    // Sir Plåt
    hjaltedad: ["sirplat", "Hjältedåd", "Beskriv en liten vardagsprestation som om du ensam räddat hela riket.", "Jag hade gjort detsamma. Från håll."],
    underhall: ["sirplat", "Förebyggande underhåll", "Reparera rustningen hos handlaren. Den var förmodligen hel.", "Den var hel. Tack ändå.", true],
    tankar: ["sirplat", "Jag tankar", "Erbjud dig att ta något tråkigt som den andra skjuter upp. Slå upp något, formulera ett mejl eller håll sällskap.", "Modigt. Jag stod bakom dig. Långt bakom."],
    // Cachetomten
    cache: ["cachetomten", "Cacheträff", "Hämta en fil från banken (kistan uppe till höger) som skickades före idag.", "Träff! Den låg kvar. Allt ligger kvar.", true],
    julklapp: ["cachetomten", "Årets julklapp", "Ge bort något med /loot som den andra absolut inte behöver.", "Precis vad ingen önskade sig. Perfekt."],
    goding: ["cachetomten", "Gammal goding", "Skicka tillbaka en länk som den andra en gång skickade till dig.", "Återvinning! Tomten godkänner."],
    // Rotvaktaren
    rotorsak: ["rotvaktaren", "Rotorsaksanalys", "Följ en sladd hela vägen till andra änden. Rapportera vad den gör.", "Allt har en rot. Även skarvsladdar."],
    beskarning: ["rotvaktaren", "Beskärning", "Stäng fem flikar som du haft öppna för att du \u201dska läsa det där sen\u201d.", "De faller som löv. Du kommer inte att sakna dem."],
    skogsvard: ["rotvaktaren", "Skogsvård", "Kolla om en krukväxt behöver vatten. Behöver den inget får du poäng för gott omdöme.", "Den tackar. Mycket långsamt."],
    // Mycelia
    samband: ["mycelia", "Allt hänger ihop", "Låt den andra välja två helt orelaterade saker. Förklara sambandet med högst tre mellanled.", "Vi visste redan. Vi satt emellan."],
    smuggling: ["mycelia", "Svampsmuggling", "Göm en svamp-emoji mellan två mat-emojis.", "Ingen såg något. Vi är framme.", (log) => log.some((e) => e.mine && inRow(e, (x) => x.food, (x) => x.id === "svamp", (x) => x.food))],
    underjord: ["mycelia", "Under jord", "Fotografera något som befinner sig under ett bord.", "Där bor vi också. Säg inget."],
    sidospar: ["mycelia", "Sidospår", "Börja med att berätta om din dag och avsluta med något helt orelaterat. Övergången måste kännas naturlig.", "Så tänker vi också. Hela tiden. Samtidigt."],
    spor: ["mycelia", "Sporbildning", "Introducera ett nytt påhittat ord och få den andra att börja använda det.", "Det sprider sig. Underbart."],
  };
  // Samma för er båda, varje dag. Testerna ger samma svar oavsett vem som räknar.
  const GROUP_QUESTS = {
    g_trafik: ["pip", "Ersättningstrafik", "Den ena använder /train. Den andra svarar med en buss-emoji.", "BUSSEN ÄR FULL. TA NÄSTA.", (log) => together(log, (a) => a.emote === "train", (b) => has(b, "buss"))],
    g_prod: ["driftmagikern", "Rädda Prod", "Den ena skickar en eld-emoji, den andra en brandsläckare. Sedan använder båda /cheer.", "Prod lever. Vi pratar inte om hur.", (log) => log.some((a, i) => has(a, "eld") && log.slice(i).some((b) => b.mine !== a.mine && has(b, "brandsläckare")) && both(log.slice(i), (e) => e.emote === "cheer"))],
    g_vantar: ["sirplat", "Höger och vänster", "Den ena ger bort Vänstervanten. Den andra skapar Högervanten med /loot.", "Ett par! Ingen kan skilja dem åt nu.", (log) => log.some((a) => lootIs(a, /^vänstervanten$/i) && log.some((b) => b.mine !== a.mine && lootIs(b, /^högervanten$/i)))],
    g_tvatt: ["skuggposten", "Penningtvätt", "Den ena skickar ett guld. Den andra skickar tillbaka 99 silver och 99 koppar.", "Var tog sista kopparn vägen? Fråga inte.", (log) => together(log, (a) => a.gold === G, (b) => b.gold === G - 1)],
    g_vardnad: ["paladoggen", "Delad vårdnad", "Ge varandra varsitt mount med /loot.", "Alla får komma hem till alla!", (log) => both(log, (e) => e.loot && mountByName(e.loot.name))],
    g_tvilling: ["mycelia", "Tvillingdraken", "Slå varsitt /roll 6 efter varandra och få samma resultat.", "Samma tanke, två huvuden. Så gör vi.", (log) => {
      const six = log.filter((e) => e.roll && e.roll.max === 6);
      return six.some((e, i) => i && six[i - 1].mine !== e.mine && six[i - 1].roll.n === e.roll.n);
    }],
    g_idioti: ["gnist", "Synkroniserad idioti", "Använd samma emote inom tio sekunder.", "Perfekt timing! På exakt fel sak!", (log) => log.some((a) => a.emote && log.some((b) => b.mine !== a.mine && b.emote === a.emote && Math.abs(b.at - a.at) <= 10000))],
    g_skuld: ["barbro", "Kollektiv skuld", "Båda använder /wipe efter samma duell.", "Båda förlorade. Så ska det låta.", (log) => duels(log).some((d) => both(log.filter((e) => e.at >= d.at && e.at < d.next), (e) => e.emote === "wipe"))],
    g_kedja: ["skuggposten", "Kedjebrev", "Börja varje viskning med föregående visknings sista ord. Fyra viskningar i följd, varannan var.", "Skicka vidare till sju vänner. Eller till en.", (log) => {
      let run = 1;
      const chat = log.filter((e) => words(e).length);
      return chat.some((e, i) => {
        const prev = chat[i - 1];
        run = prev && prev.mine !== e.mine && words(e)[0] === words(prev).pop() ? run + 1 : 1;
        return run >= 4;
      });
    }],
    g_handel: ["hamnfogden", "Civiliserad handel", "Den ena skickar ett föremål med /loot. Den andra betalar för det med /gold.", "Var är kvittot? Jag tar tjugo procent.", (log) => together(log, (a) => a.loot, (b) => b.gold)],
    g_tyst: ["nekromissen", "Tyst kommunikation", "För en konversation med enbart emojis. Tre meddelanden var, utan ord emellan.", "Äntligen lite tystnad.", (log) => {
      let mine = 0;
      let theirs = 0;
      return log.some((e) => {
        if (!e.onlyEmoji) mine = theirs = 0;
        else if (e.mine) mine++;
        else theirs++;
        return mine >= 3 && theirs >= 3;
      });
    }],
    g_offer: ["barbro", "Dagens offer", "Slåss i en duell där vinnaren sedan ger bort ett föremål till förloraren.", "Slå först. Var snäll sen. Klassiskt.", (log) => duels(log).some((d) => d.won !== null && log.some((e) => e.loot && e.mine === d.won && e.at >= d.at))],
    g_sparet: ["rotvaktaren", "På spåret", "Använd /hearth. Beskriv platsen du hamnade på utan att säga namnet. Den andra ska gissa.", "Jag har aldrig rest någonstans. Det lät trevligt."],
    g_recension: ["kvack", "Enstjärnigt", "Skriv varsin negativ recension av något ni har hemma.", "En stjärna. För mycket, om ni frågar mig."],
    g_vardelos: ["cachetomten", "Vem är mest värdelös?", "Skapa varsin så oanvändbar legendarisk pryl som möjligt med /loot. Utse en vinnare.", "Den hamnar i säcken direkt."],
    g_affar: ["hamnfogden", "Dålig affär", "Försök sälja något från ditt skrivbord till den andra. Förhandla om priset i guld.", "Ingen moms? Intressant."],
    g_raid: ["aggro", "Raidplanering", "Planera en helt vanlig vardagssyssla som om den vore en avancerad raid.", "Ni kommer att wipea. Men planen var fin."],
    g_gemensam: ["paladoggen", "Gemensam vårdnad", "Välj ett föremål hemma hos en av er. Ge det ett namn, en klass och en tragisk bakgrundshistoria.", "Jag älskar det redan. Får det sova i min säng?"],
    g_vittne: ["skuggposten", "Vittnesförhör", "Beskriv samma händelse från varsitt perspektiv. Jämför vittnesmålen.", "Era berättelser stämmer inte. Misstänkt nog."],
    g_bok: ["drottningen", "Bokklubben", "Skriv en historia med varannan mening. Efter sex meningar måste Zingo dyka upp.", "Kungligt underhållande. Katten bar den."],
    g_chef: ["sirplat", "Oväntad chef", "Utse dagens slutboss bland era saker hemma. Bestäm förmågor, svagheter och loot.", "Den tittade på mig. Jag svär."],
    g_teleport: ["gnist", "Teleportationsolycka", "Byt personligheter med varandra under de kommande fem viskningarna.", "Det går över! Troligtvis!"],
  };
  const QUEST_PAY = { auto: 3 * G, free: 5 * G, group: 8 * G };

  // ── Dagens händelser: chatten sedan midnatt, tolkad ────────
  const EMOTES = {
    dance: / dansar (med|på) /,
    wave: / vinkar till /,
    cheer: / hejar på .+!$/,
    train: / låter som ett tåg\./,
    zug: / säger zug zug /,
    afk: / är AFK\./,
    wipe: / stod i elden\.$| pullade för tidigt\. Igen\.$| skyller på laggen\.$/,
  };
  // Pings egna emojis heter ":e:mapp/namn:". Telefonens räknas också.
  const NATIVE = { "🍞": "bröd", "🍤": "friterad-räka", "🦐": "räka", "🔥": "eld", "🧯": "brandsläckare", "🚌": "buss", "🚍": "buss", "🍄": "svamp" };
  const RE_EMOJI = /:e:([a-z-]+)\/([a-zåäö-]+):|(\p{Extended_Pictographic})[\uFE0F\u200D\p{Emoji_Modifier}]*/gu;
  function dayEvent(ping) {
    const text = ping.type === "text" ? ping.content || "" : "";
    const e = { id: ping.id, mine: ping.sender_id === currentUser.id, at: Date.parse(ping.created_at), plain: "", emojis: [] };
    const loot = text.match(RE_LOOT);
    const gold = text.match(RE_GOLD);
    const action = text.match(RE_ACTION);
    if (loot) e.loot = { name: loot[2].trim(), details: loot[4] || "" };
    else if (gold) e.gold = parseMoney(gold[3]);
    else if (RE_DUEL.test(text)) e.duel = true;
    else if (action) {
      const roll = action[1].match(/ slår (\d+) \(1–(\d+)\)\.$/);
      if (roll) e.roll = { n: Number(roll[1]), max: Number(roll[2]) };
      else e.emote = Object.keys(EMOTES).find((k) => EMOTES[k].test(action[1])) || null;
    } else {
      e.plain = text.replace(/:e:[a-z-]+\/[a-zåäö-]+:/g, " ");
      let rest = "";
      let last = 0;
      for (const m of text.matchAll(RE_EMOJI)) {
        const gap = text.slice(last, m.index).trim();
        rest += gap;
        const code = m[3] ? m[3].codePointAt(0) : 0;
        e.emojis.push({
          id: m[2] || NATIVE[m[3]] || m[3],
          food: m[1] === "food-drink" || (code >= 0x1f32d && code <= 0x1f37f && code !== 0x1f344 && !(code > 0x1f330 && code < 0x1f345)) || (code >= 0x1f950 && code <= 0x1f96f) || (code >= 0x1f9c0 && code <= 0x1f9cb),
          next: !gap && e.emojis.length > 0, // direkt efter förra emojin
        });
        last = m.index + m[0].length;
      }
      e.onlyEmoji = e.emojis.length > 0 && !rest && !text.slice(last).trim();
    }
    return e;
  }
  const isBread = (x) => x.id === "bröd" || x.id === "toast";
  const isShrimp = (x) => x.id === "friterad-räka" || x.id === "räka";
  const has = (e, id) => e.emojis.some((x) => x.id === id);
  const inRow = (e, ...tests) =>
    e.emojis.some((_, i) => tests.every((t, k) => e.emojis[i + k] && t(e.emojis[i + k]) && (!k || e.emojis[i + k].next)));
  const words = (e) => e.plain.toLowerCase().match(/[\p{L}\p{N}]+(?:[-'’:][\p{L}\p{N}]+)*/gu) || [];
  const lootIs = (e, re) => !!e.loot && re.test(e.loot.name);
  // b kommer efter a, eventuellt inom en viss tid.
  const follows = (log, a, b, within = Infinity) =>
    log.some((x, i) => a(x) && log.slice(i + 1).some((y) => b(y) && y.at - x.at <= within));
  // Den ena gör a, sedan gör den andra b.
  const together = (log, a, b) => log.some((x, i) => a(x) && log.slice(i + 1).some((y) => y.mine !== x.mine && b(y)));
  const both = (log, test) => log.some((e) => e.mine && test(e)) && log.some((e) => !e.mine && test(e));
  // Avgjorda dueller, samma regler som settleDuels. won: true, false eller null (oavgjort).
  function duels(log) {
    const out = [];
    let duel = null;
    log.forEach((e) => {
      if (e.duel) duel = {};
      else if (duel && e.roll && e.roll.max === 100 && duel[e.mine] == null) {
        duel[e.mine] = e.roll.n;
        if (duel[true] == null || duel[false] == null) return;
        if (out.length) out[out.length - 1].next = e.at;
        out.push({ at: e.at, next: Infinity, won: duel[true] === duel[false] ? null : duel[true] > duel[false] });
        duel = null;
      }
    });
    return out;
  }

  // ── Vilka quests är det idag? ──────────────────────────────
  const today = () => new Date().toLocaleDateString("sv-SE");
  const hash = (text) => [...text].reduce((a, ch) => (Math.imul(a, 31) + ch.charCodeAt(0)) >>> 0, 7);
  // Går igenom hela listan i blandad ordning innan något kommer tillbaka.
  function draw(ids, salt, shift = 0, day = dayNumber()) {
    const round = Math.floor(day / ids.length);
    const order = ids.map((id) => [hash(`${salt}/${round}/${id}`), id]).sort((a, b) => a[0] - b[0] || (a[1] < b[1] ? -1 : 1));
    return order[((day % ids.length) + shift) % ids.length][1];
  }
  const AUTO = Object.keys(QUESTS).filter((id) => QUESTS[id][4]);
  const FREE = Object.keys(QUESTS).filter((id) => !QUESTS[id][4]);
  function questState() {
    const q = store.get("quests", null);
    return q && q.day === today() ? q : { day: today(), n: {}, paid: false };
  }
  // De egna är olika för er två. swap är platsen man bytt, en gång om dagen.
  function dailies(q) {
    const mine = (pool, slot) => draw(pool, currentUser.id, q.swap === slot ? Math.floor(pool.length / 2) : 0);
    return [
      { slot: "auto", id: mine(AUTO, "auto") },
      { slot: "free", id: mine(FREE, "free") },
      { slot: "group", id: draw(Object.keys(GROUP_QUESTS), "group") },
    ].map((x) => {
      const [giver, title, text, reply, test] = (x.slot === "group" ? GROUP_QUESTS : QUESTS)[x.id];
      return { ...x, giver, title, text, reply, test, done: !!q.n[x.id] };
    });
  }
  const reward = (x) => QUEST_PAY[x.slot];
  const xpTag = (n) => node("b", "xp", `${n} XP`);

  function drawQuests() {
    if (!isOn() || !loaded || !currentUser) return;
    checkQuests();
    const focused = [...questBox.querySelectorAll("button")].indexOf(document.activeElement);
    const list = node("ul");
    dailies(questState()).forEach((x) => {
      const li = node("li", x.done ? "done" : "");
      const b = node("button");
      b.type = "button";
      b.append(node("span", "", x.title), x.done ? node("b", "", "Klar") : coins(reward(x)));
      b.addEventListener("click", () => openLog(x.id));
      li.append(b);
      list.append(li);
    });
    const chain = currentChain();
    if (chain) {
      const parts = CHAINS[chain.id].parts;
      const li = node("li", "chain");
      const b = node("button");
      b.type = "button";
      b.append(node("span", "", parts[chain.step][1]), node("b", "", `Del ${chain.step + 1}/${parts.length}`));
      b.addEventListener("click", () => openLog("chain"));
      li.append(b);
      list.append(li);
    }
    const secret = currentSecret();
    if (secret) {
      const li = node("li", "secret");
      const b = node("button");
      b.type = "button";
      b.append(node("span", "", secret.state === "done" ? "Redo att avslöjas" : "Hemligt uppdrag"), coins(SECRET_PAY));
      b.addEventListener("click", () => openLog());
      li.append(b);
      list.append(li);
    }
    const open = node("button", "to-log", "Öppna questloggen");
    open.type = "button";
    open.addEventListener("click", () => openLog());
    questBox.replaceChildren(node("h3", "", "Dagens quests"), list, open);
    if (focused >= 0) questBox.querySelectorAll("button")[focused].focus({ preventScroll: true });
  }

  function complete(id) {
    if (!isOn() || !loaded) return;
    const q = questState();
    const x = dailies(q).find((d) => d.id === id);
    if (!x || x.done) return;
    q.n[id] = 1;
    const paidNow = !q.paid && dailies(q).every((d) => d.done || d.slot === "group");
    if (paidNow) q.paid = true;
    store.set("quests", q);
    achQueue.push([`Quest klar · +${money(reward(x))}`, x.title, x.reply, "av-" + x.giver]);
    earnOnce(`quest:${q.day}:${x.slot}`, reward(x));
    if (paidNow) {
      // Båda egna klara: guld, en pryl, och nästa varelse kommer direkt.
      store.set("wild-rare", true);
      store.set("wild-next", 0);
      if (earnOnce(`quest:${q.day}:all`, PAY.allQuests)) {
        const [name, rarity] = findItem("quest:" + q.day);
        achQueue.push(["Du hittade en pryl", name, `${cap(rarity)}. Ligger i ryggsäcken.`, lootIcon(name)]);
      }
      achieve("quests");
    }
    nextAchievement();
    drawQuests();
    if (panel && panel.id === "wow-log") openLog();
    if (paidNow) drawWild();
  }

  // Dagens händelser med den vän vars chatt är öppen.
  let dayLog = [];
  let dayFriend = null;
  function checkQuests() {
    if (!loaded || !currentUser) return;
    const q = questState();
    const midnight = new Date().setHours(0, 0, 0, 0);
    const all = dayLog.slice().sort((a, b) => a.at - b.at);
    checkSecret(all);
    checkChain(all);
    const log = all.filter((e) => e.at >= midnight);
    if (!log.length) return;
    // Var femte viskning ger XP, upp till fyrtio om dagen.
    const fives = Math.min(8, Math.floor(log.filter((e) => e.mine).length / 5));
    for (let n = 1; n <= fives; n++) earnOnce(`day:${q.day}:w${n}`, 0);
    dailies(q).forEach((x) => {
      if (!x.done && typeof x.test === "function" && x.test(log, q)) complete(x.id);
    });
  }
  async function loadDay() {
    const id = selectedContact.recipientId;
    // Från midnatt, eller från när det hemliga uppdraget delades ut.
    const m = currentSecret();
    const midnight = new Date().setHours(0, 0, 0, 0);
    const since = m && m.with === id ? Math.min(midnight, m.at) : midnight;
    const { data, error } = await sb
      .from("pings")
      .select("*")
      .or(pairFilter(id))
      .gte("created_at", new Date(since).toISOString())
      .order("created_at", { ascending: false })
      .limit(500);
    if (error || !data || !selectedContact || selectedContact.recipientId !== id) return;
    dayLog = data.map(dayEvent);
    dayFriend = id;
    whenLoaded(() => {
      dealSecret();
      drawQuests();
    });
  }
  function questEvents(ping) {
    if (dayLog.some((e) => e.id === ping.id)) return;
    dayLog.push(dayEvent(ping));
    whenLoaded(drawQuests);
  }
  // Cacheträff: en fil från banken som är äldre än idag.
  const baseGalleryItem = renderGalleryItem;
  renderGalleryItem = function (ping) {
    const cell = baseGalleryItem(ping);
    if (new Date(ping.created_at).setHours(0, 0, 0, 0) < new Date().setHours(0, 0, 0, 0)) {
      const hit = (e) => (e.type === "click" || e.key === "Enter" || e.key === " ") && complete("cache");
      cell.addEventListener("click", hit);
      cell.addEventListener("keydown", hit);
    }
    return cell;
  };

  // ── Hemliga uppdrag ────────────────────────────────────────
  // Då och då får en av er ett uppdrag som den andra inte vet om. Det sparas bara
  // i den egna sparfilen och syns för den andra först när det avslöjas i chatten.
  // id: [namn, uppdrag, vad den lurade får veta, test]. Utan test avgör man själv.
  // Testet får händelserna sedan uppdraget delades ut.
  const said = (e, re) => words(e).some((w) => re.test(w));
  const quietAbout = (log, i, test) => !log.slice(0, i).some((e) => e.mine && log[i].at - e.at < 3600000 && test(e));
  const lured = (log, theirs, hint) => log.some((e, i) => !e.mine && theirs(e) && (!hint || quietAbout(log, i, hint)));
  const SECRETS = {
    ratta: ["Råttan", "Få den andra att skriva ordet \u201dråtta\u201d. Du får inte använda ordet själv.", "Du har blivit manipulerad till att skriva ordet \u201dråtta\u201d.", (log) => lured(log, (e) => said(e, /^råtta|^råttor/), (e) => said(e, /^råtta|^råttor/) || lootIs(e, /råtta/i))],
    marionett: ["Marionettmästaren", "Få den andra att använda /dance utan att be om det.", "Du dansade. Någon annan höll i trådarna.", (log) => lured(log, (e) => e.emote === "dance", (e) => said(e, /^dans|^dance/))],
    forvirring: ["Förvirringen", "Få den andra att skriva \u201dva?\u201d.", "Du skrev \u201dva?\u201d. Det var hela planen.", (log) => lured(log, (e) => /(?<!\p{L})va\s?\?/iu.test(e.plain))],
    kon: ["Den långa kon", "Övertyga den andra om att ge dig minst ett guld.", "Pengarna är borta. Det var aldrig ett lån.", (log) => lured(log, (e) => e.gold >= G)],
    psykologi: ["Omvänd psykologi", "Få den andra att föreslå något som du själv redan vill göra.", "Det var inte din idé. Den kändes bara så."],
    ekot: ["Ekot", "Hitta på ett ord och få den andra att upprepa det.", "Ordet du använde finns inte. Eller, det gör det nu."],
    smickraren: ["Smickraren", "Få en komplimang utan att be om den.", "Din komplimang var beställd. Den uppskattades ändå."],
    provokator: ["Provokatören", "Få den andra att utmana dig på duell.", "Du trodde att du valde striden.", (log) => lured(log, (e) => e.duel)],
    katt: ["Kattastrof", "Få den andra att skicka en bild på en katt utan att be om en. Zingo ger extra heder.", "Du skickade en kattbild. Helt frivilligt, trodde du."],
    ornitolog: ["Ornitologen", "Få in ordet \u201dfiskmås\u201d i ett helt naturligt samtal, och få ett svar.", "Fiskmåsen i samtalet var inte där av en slump.", (log) => follows(log, (a) => a.mine && words(a).length >= 5 && said(a, /^fiskmås/), (b) => !b.mine && words(b).length > 0)],
    handen: ["Den osynliga handen", "Få den andra att resa sig från stolen utan att be hen resa sig.", "Du reste dig. Någon hade räknat med det."],
    sista: ["Sista ordet", "Få den andra att ge med sig och skriva \u201dokej då\u201d.", "Du sa \u201dokej då\u201d. Diskussionen var riggad.", (log) => lured(log, (e) => /(?<!\p{L})ok(ej)? då(?!\p{L})/iu.test(e.plain))],
    infiltrator: ["Infiltratören", "Använd ordet \u201dräkmacka\u201d i tre olika meddelanden utan att den andra nämner det.", "Någon har pratat om räkmackor. Du sa ingenting.", (log) => {
      let n = 0;
      return log.some((e) => {
        if (said(e, /^räkmack/)) n = e.mine ? n + 1 : 0;
        return n >= 3;
      });
    }],
    tvetydig: ["Tvetydigheten", "Få den andra att fråga vem eller vad du pratar om.", "Du frågade vad det handlade om. Det handlade om det här.", (log) => lured(log, (e) => /(?<!\p{L})(vem|vad|vilken|vilket|vilka)(?!\p{L})[^.!?]*(pratar|snackar|menar|syftar)|(?<!\p{L})(vem|vad) då(?!\p{L})|(?<!\p{L})vadå(?!\p{L})/iu.test(e.plain))],
    sjalvmal: ["Självmålet", "Få den andra att fråga om du håller på med ett hemligt uppdrag.", "Ja. Det var ett hemligt uppdrag.", (log) => lured(log, (e) => /hemlig\p{L}* (quest|uppdrag)[^.!]*\?/iu.test(e.plain), (e) => /hemlig\p{L}* (quest|uppdrag)/iu.test(e.plain))],
  };
  const SECRET_PAY = 10 * G;
  const SECRET_DAYS = 3;
  const RE_SECRET = /^\* (.+?) avslöjar ett hemligt uppdrag: \[(.+?)\] \*$/;
  const secretByName = (name) => Object.keys(SECRETS).find((id) => SECRETS[id][0] === name);
  const dayNumber = () => {
    const [y, m, d] = today().split("-").map(Number);
    return Math.round(Date.UTC(y, m - 1, d) / 86400000);
  };
  // Tre dagar i taget. Datumet och ni två avgör vem som får något, om någon.
  function secretFor(friend) {
    const round = Math.floor(dayNumber() / SECRET_DAYS);
    const pair = [currentUser.id, friend].sort();
    const dice = hash(`${pair.join("/")}/secret/${round}/x`) >>> 6;
    if (dice % 5 === 0 || pair[(dice >>> 4) % 2] !== currentUser.id) return null;
    return { key: `${round}/${friend}`, id: draw(Object.keys(SECRETS), pair.join("/"), 0, round), ends: (round + 1) * SECRET_DAYS };
  }
  // state: "active", "done" (klart men inte avslöjat), "told" eller "dropped".
  function currentSecret() {
    const m = store.get("secret", null);
    if (!m || !known(SECRETS, m.id)) return null;
    if (m.state === "done") return m;
    return m.state === "active" && dayNumber() < m.ends ? m : null;
  }
  function dealSecret() {
    if (!selectedContact || currentSecret()) return;
    const deal = secretFor(selectedContact.recipientId);
    const last = store.get("secret", null);
    if (!deal || (last && last.key === deal.key)) return;
    store.set("secret", { ...deal, with: selectedContact.recipientId, name: selectedContact.username, at: Date.now(), state: "active" });
    achQueue.push(["Hemligt uppdrag", "Skuggposten har något åt dig", "Öppna questloggen. Ensam.", "av-skuggposten"]);
    nextAchievement();
  }
  function setSecret(state) {
    const m = store.get("secret", null);
    if (m) store.set("secret", { ...m, state });
    drawQuests();
    if (panel && panel.id === "wow-log") openLog();
  }
  function secretDone() {
    const m = currentSecret();
    if (!m || m.state !== "active") return;
    achQueue.push(["Hemligt uppdrag klart", SECRETS[m.id][0], "Avslöja det när du vill, i questloggen.", "av-skuggposten"]);
    nextAchievement();
    setSecret("done");
  }
  function checkSecret(log) {
    const m = currentSecret();
    if (!m || m.state !== "active" || m.with !== dayFriend || !SECRETS[m.id][3]) return;
    if (SECRETS[m.id][3](log.filter((e) => e.at >= m.at))) secretDone();
  }
  let telling = false;
  async function tellSecret() {
    const m = currentSecret();
    if (telling || !m || m.state !== "done") return;
    if (!selectedContact || selectedContact.recipientId !== m.with) return systemLine(`Öppna chatten med ${cap(m.name)} först.`);
    telling = true;
    const sent = await sendLine(`* ${me()} avslöjar ett hemligt uppdrag: [${SECRETS[m.id][0]}] *`);
    telling = false;
    if (!sent) return;
    closePanel();
    setSecret("told");
    earnOnce("secret:" + m.key, SECRET_PAY);
    achieve("agent");
  }
  function secretCard(who, name, mine) {
    const id = secretByName(name);
    const card = node("div", "wow-only wow-secret");
    const head = node("div", "top");
    const words = node("div");
    words.append(node("small", "", "Hemligt uppdrag avslöjat"), node("strong", "", name));
    head.append(icon("av-skuggposten"), words);
    card.append(head);
    if (id) {
      card.append(node("p", "", mine ? `Ditt uppdrag: ${SECRETS[id][1]}` : SECRETS[id][2]));
      const pay = node("p", "pay");
      if (mine) pay.append("Du har tilldelats ", coins(SECRET_PAY), " och en vän som aldrig litar på dig igen.");
      else pay.append(`${who} har tilldelats `, coins(SECRET_PAY), ". Du har tilldelats erfarenhet av människor.");
      card.append(pay);
    }
    return card;
  }
  function secretQuest(m) {
    const [title, text, , test] = SECRETS[m.id];
    const done = m.state === "done";
    const card = node("article", "quest secret");
    const face = node("div", "wow-portrait");
    face.append(icon("av-skuggposten"));
    const info = node("div", "info");
    const last = new Date(Date.UTC(1970, 0, 1 + m.ends)).toLocaleDateString("sv-SE", { weekday: "long", timeZone: "UTC" });
    info.append(
      node("small", "", `Skuggposten · Mål: ${cap(m.name)}`),
      node("strong", "", title),
      node("p", done ? "reply" : "", done ? `\u201dUppdraget är utfört. ${cap(m.name)} anar ingenting. Säg till när det ska fram.\u201d` : text)
    );
    const row = node("div", "row");
    row.append(coins(SECRET_PAY), xpTag(XP.secret));
    const button = (cls, label, fn) => {
      const b = node("button", cls, label);
      b.type = "button";
      b.addEventListener("click", fn);
      row.append(b);
    };
    if (done) button("ride", `Avslöja för ${cap(m.name)}`, tellSecret);
    else {
      if (test) row.append(node("span", "", "Räknas av sig själv"));
      else button("ride", "Det lyckades", secretDone);
      button("link", "Avstå", () => setSecret("dropped"));
    }
    info.append(row);
    if (!done) info.append(node("p", "until", `Gäller till natten mot ${last}. Säg inget.`));
    card.append(face, info);
    card.tabIndex = -1;
    return card;
  }

  // ── Questkedjor ────────────────────────────────────────────
  // En berättelse i taget, i egen takt. Nästa del låses upp när förra är klar,
  // och nästa kedja börjar tidigast måndagen efter. Varje del:
  // [questgivare, namn, uppdrag, replik, test]. Testet får händelserna sedan delen låstes upp.
  const CHAINS = {
    rakmackan: {
      name: "Den försvunna räkmackan",
      item: "beslagtagna-rakmackan",
      parts: [
        ["hamnfogden", "Brottsplatsen", "En räkmacka är borta. Skicka en bild på platsen där du senast åt.", "Spärra av. Ingen rör smulorna."],
        ["skuggposten", "Anonymt vittne", "Någon såg något. Beskriv ett misstänkt signalement.", "Vit. Gul näbb. Inga ånger. Tack för tipset."],
        ["paladoggen", "Spårhund", "Hitta och fotografera något ätbart.", "Jag hittade det först! Det är uppätet nu."],
        ["kvack", "Förhöret", "Framför en formell anklagelse mot fiskmåsen från Feskekôrka.", "Den tilltalade svarade \u201dkrii\u201d. Det tas till protokollet."],
        ["barbro", "Rättvisa skipas", "Avgör skuldfrågan genom en duell.", "Skyldig! Vem? Oklart. Men skyldig!", (log) => duels(log).length > 0],
      ],
    },
    prod: {
      name: "Fredag i Prod",
      item: "skyddsamuletten",
      parts: [
        ["drottningen", "Det är en liten ändring", "Berätta vad du tänker göra idag. Låt lugn.", "En rad kod. Vad kan gå fel?"],
        ["gnist", "Det ska låta så", "Visa något halvfärdigt.", "Vi släpper det! Lukten går över!"],
        ["driftmagikern", "Larmet går", "Skicka en incidentrapport om något som gått fel.", "Jag ser det. Alla ser det."],
        ["aggro", "Begränsa skadorna", "Ta en paus och drick något.", "Puls. Bra. Gå tillbaka in."],
        ["cachetomten", "Problemet kvarstår", "Använd /wipe.", "Har du provat att tömma cachen? Jag har tömt cachen.", (log) => log.some((e) => e.mine && e.emote === "wipe")],
        ["drottningen", "Allt enligt plan", "Skriv ett pressmeddelande om hur bra det gick.", "Strålande. Vi gör om det nästa fredag."],
      ],
    },
    zingo: {
      name: "Zingos nio liv",
      item: "zingos-nad",
      parts: [
        ["nekromissen", "Var är katten?", "Ta reda på var Zingo är just nu. Är du inte där frågar du hans betjänt.", "Där är han. Eller var."],
        ["skuggposten", "Övervakning", "Skaffa en färsk bild på Zingo utan att han märker något.", "Han märkte det. Han valde att låta det ske."],
        ["pip", "Aktivitetsrapport", "Beskriv vad Zingo gör med exakt tre ord.", "SOVER. DÖMER. SOVER. NOTERAT."],
        ["kvack", "Rättslig prövning", "Anklaga Zingo för ett brott. Motivera utförligt.", "Bevisningen är överväldigande. Han gäspade."],
        ["gastkonto", "Åtal nedlagt", "Erkänn att du saknar behörighet att bestämma över katten.", "Ingen har den behörigheten. Vi har kollat."],
      ],
    },
  };
  const CHAIN_PAY = 25 * G;
  const weekNumber = () => Math.floor((dayNumber() + 3) / 7); // måndag till söndag
  // { id, step, at, done: [klara kedjor], week: veckan den senaste blev klar }
  function currentChain() {
    const c = store.get("chain", null) || { done: [] };
    if (known(CHAINS, c.id)) return c;
    const next = Object.keys(CHAINS).find((id) => !c.done.includes(id));
    if (!next || c.week === weekNumber()) return null;
    const fresh = { ...c, id: next, step: 0, at: Date.now() };
    if (loaded) store.set("chain", fresh);
    return fresh;
  }
  function chainStep() {
    const c = currentChain();
    if (!c) return;
    const chain = CHAINS[c.id];
    const [giver, title, , reply] = chain.parts[c.step];
    achQueue.push([`${chain.name} · del ${c.step + 1} av ${chain.parts.length}`, title, reply, "av-" + giver]);
    earnOnce(`step:${c.id}:${c.step}`, 0);
    if (c.step + 1 < chain.parts.length) store.set("chain", { ...c, step: c.step + 1, at: Date.now() });
    else {
      store.set("chain", { done: c.done.concat(c.id), week: weekNumber() });
      finishChain(c.id);
    }
    nextAchievement();
    drawQuests();
    if (panel && panel.id === "wow-log") openLog("chain");
  }
  function finishChain(id) {
    const [name, rarity, details] = ITEMS[CHAINS[id].item];
    if (!earnOnce("chain:" + id, CHAIN_PAY)) return;
    stash({ id: "chain:" + id, name, rarity, details, at: new Date().toISOString() });
    celebrateCatch({ pet: "it-" + CHAINS[id].item, name, rarity, text: details.match(/"(.+)"/)[1] }, `${CHAINS[id].name} är avslutad`);
    achieve("saga");
  }
  function checkChain(log) {
    const c = currentChain();
    const test = c && CHAINS[c.id].parts[c.step][4];
    if (test && test(log.filter((e) => e.at >= c.at))) chainStep();
  }
  // Kortet i questloggen, eller null om alla kedjor är klara.
  function chainQuest() {
    const c = currentChain();
    if (!c) {
      const left = Object.keys(CHAINS).length - ((store.get("chain", null) || { done: [] }).done.length);
      return left ? node("p", "wait", "Kedjan är avslutad. Nästa börjar på måndag.") : null;
    }
    const chain = CHAINS[c.id];
    const [giver, title, text, , test] = chain.parts[c.step];
    const card = node("article", "quest chain");
    const face = node("div", "wow-portrait");
    face.append(icon("av-" + giver));
    const info = node("div", "info");
    info.append(node("small", "", `${AVATARS[giver][0]} · Del ${c.step + 1} av ${chain.parts.length}`), node("strong", "", title), node("p", "", text));
    const row = node("div", "row");
    row.append(xpTag(XP.step + (c.step + 1 === chain.parts.length ? XP.chain : 0)));
    if (test) row.append(node("span", "", "Räknas av sig själv"));
    else {
      const b = node("button", "ride", "Klar, på heder och samvete");
      b.type = "button";
      b.addEventListener("click", chainStep);
      row.append(b);
    }
    const steps = node("div", "steps");
    steps.setAttribute("aria-hidden", "true");
    chain.parts.forEach((_, i) => steps.append(node("i", i < c.step ? "on" : "")));
    const prize = node("p", "prize q-" + RARITY[ITEMS[chain.item][1]]);
    prize.append(icon("it-" + chain.item), "Belöning: ", node("b", "", ITEMS[chain.item][0]), " och ", coins(CHAIN_PAY));
    info.append(row, steps, prize);
    card.append(face, info);
    card.tabIndex = -1;
    return card;
  }

  // ── Questloggen ────────────────────────────────────────────
  function openLog(focusId) {
    const { s, head } = openPanel("wow-log", "Questloggen");
    const q = questState();
    const all = dailies(q);
    const own = all.filter((x) => x.slot !== "group");
    $("h2", head).after(node("span", "count", `${all.filter((x) => x.done).length} av ${all.length} klara`));
    const body = node("div", "body");
    const cards = new Map();
    const secret = currentSecret();
    if (secret) body.append(node("h3", "", "Endast för dina ögon"), secretQuest(secret), node("h3", "", "Dagens"));
    all.forEach((x) => {
      if (x.slot === "group") body.append(node("h3", "", "Tillsammans"));
      const card = node("article", "quest" + (x.done ? " done" : ""));
      const face = node("div", "wow-portrait");
      face.append(icon("av-" + x.giver));
      const info = node("div", "info");
      info.append(
        node("small", "", AVATARS[x.giver][0]),
        node("strong", "", x.title),
        node("p", x.done ? "reply" : "", x.done ? `\u201d${x.reply}\u201d` : x.text)
      );
      const row = node("div", "row");
      row.append(coins(reward(x)), xpTag(XP[x.slot]));
      if (x.done) row.append(node("b", "", "Klar"));
      else if (x.test) row.append(node("span", "", "Räknas av sig själv"));
      else {
        const b = node("button", "ride", "Klar, på heder och samvete");
        b.type = "button";
        b.addEventListener("click", () => complete(x.id));
        row.append(b);
      }
      if (!x.done && x.slot !== "group" && !q.swap) {
        const b = node("button", "link", "Byt quest");
        b.type = "button";
        b.title = "En gång om dagen";
        b.addEventListener("click", () => {
          store.set("quests", { ...questState(), swap: x.slot });
          drawQuests();
          openLog();
        });
        row.append(b);
      }
      info.append(row);
      card.append(face, info);
      card.tabIndex = -1;
      cards.set(x.id, card);
      body.append(card);
    });
    const chain = chainQuest();
    if (chain) {
      const c = currentChain();
      body.append(node("h3", "", c ? `Questkedja: ${CHAINS[c.id].name}` : "Questkedja"), chain);
      cards.set("chain", chain);
    }
    const left = own.filter((x) => !x.done).length;
    const foot = node("p", "foot", left ? "Klara dina två egna: " : "Båda egna klara. Nya quests vid midnatt.");
    if (left) foot.append(coins(PAY.allQuests), ", en pryl, och nästa varelse blir minst sällsynt.");
    s.append(body, foot);
    s.showModal();
    if (cards.has(focusId)) {
      cards.get(focusId).focus();
      cards.get(focusId).scrollIntoView({ block: "nearest" });
    } else s.scrollTop = 0;
    // Den här är klar så fort man tittar på den.
    if (all.some((x) => x.id === "ingenting" && !x.done)) setTimeout(() => complete("ingenting"), 900);
  }

  COMMANDS.push(
    {
      name: "duel",
      summary: "utmana din vän: båda slår /roll, högst vinner",
      run: () => sendLine(`* ${me()} utmanar ${them()} på duell! Slå /roll. *`),
    },
    {
      name: "quests",
      summary: "öppna questloggen",
      run: () => openLog(),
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
      // Hämta rubrikskriften i förväg, så att den inte byts mitt i ett ding.
      document.fonts.load("32px 'Treasure Trove'").catch(() => {});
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

  // Det första en inbjuden vän läser. app.js skriver texten först när länken är läst.
  const inviteBanner = window.showAuthInviteBanner;
  window.showAuthInviteBanner = () => {
    inviteBanner();
    if (isOn()) $("#auth-invite-banner").textContent = "Någon försöker summona dig. Logga in eller skapa en karaktär för att acceptera.";
  };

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
