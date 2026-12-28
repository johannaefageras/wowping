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
    img.src = `/assets/wow/icons/${name}.svg`;
    return img;
  }

  const AVATARS = {
    king: "Kungen",
    queen: "Drottningen",
    orc: "Orchen",
    elf: "Skogsalven",
    bull: "Tjuren",
    bear: "Björnen",
    gorilla: "Gorillan",
    cat: "Katten",
    dog: "Hunden",
    frog: "Grodan",
    rabbit: "Kaninen",
    alien: "Utomjordingen",
    robot: "Roboten",
    nerd: "Nörden",
    skull: "Dödskallen",
    zombie: "Zombien",
  };

  const known = (map, key) => (typeof key === "string" && Object.hasOwn(map, key) ? key : null);

  // Klass och avatar följer med i samma presence-kanal som online-prickarna.
  // Det senast sedda sparas lokalt så att ramen är rätt även när vännen är
  // offline. field: "klass" eller "avatar".
  function lookOf(userId, field, own, cache, valid) {
    if (currentUser && userId === currentUser.id) return store.get(own, null);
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
  const lootIcon = (name) => (LOOT_ICONS.find(([re]) => re.test(name)) || [null, "chest"])[1];

  function lootCard(name, rarity, details) {
    const card = node("div", "wow-only wow-item q-" + RARITY[rarity]);
    const head = node("div", "wow-item-head");
    const title = node("div");
    title.append(node("strong", "", name), node("span", "wow-item-q", cap(rarity)));
    const mount = mountByName(name);
    const pic = mount ? mountPicture(mount) : icon(lootIcon(name));
    if (mount) pic.className = "wow-icon own";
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
      }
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
    if (mine) return;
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
      achieve("ding");
    }, wait);
  }

  function celebrate(level) {
    overlay([
      node("small", "", "Du har nått"),
      node("strong", "", `Level ${level}`),
      node("span", "", "+1 vishet · +1 ont i ryggen · −2 återhämtning"),
      node("em", "", "Klicka för att fortsätta grinda"),
    ]);
    SOUND.ding();
  }

  function overlay(content, cls) {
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
    const current = store.get("avatar", null);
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
    Object.entries(AVATARS).forEach(([id, name]) => {
      const b = node("button", "cell");
      b.type = "button";
      b.title = name;
      b.setAttribute("aria-label", name);
      b.setAttribute("aria-pressed", String(id === current));
      b.append(icon("av-" + id));
      b.addEventListener("click", () => wear(id));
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
    await baseEnterApp(user);
    if (!currentUser) return;
    loadOwnLook();
    shareLook();
    drawCorner();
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
    const [title, name, how, pic] = achQueue.shift();
    const t = toast(title, name, "ach", 3600);
    if (how) t.append(node("span", "", how));
    t.prepend(icon(pic));
    SOUND.achievement();
    achTimer = setTimeout(() => {
      achTimer = null;
      nextAchievement();
    }, 3900);
  }

  const sentAt = [];
  function onSent() {
    achieve("whisper");
    const now = Date.now();
    if (new Date().getHours() < 5) achieve("night");
    sentAt.push(now);
    while (now - sentAt[0] > 60000) sentAt.shift();
    if (sentAt.length >= 5) achieve("spam");
  }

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
      arg: "sällsynthet namn | rad | rad",
      summary: "ge bort ett föremål (vanlig, ovanlig, sällsynt, episk, legendarisk)",
      run(ctx, args) {
        const m = args.match(/^(vanlig|ovanlig|sällsynt|episk|legendarisk)\s+([^|\]]+?)\s*(?:\|\s*([\s\S]+))?$/i);
        if (!m) {
          ctx.systemLine('så här: /loot episk Tygväska | Unik | "Luktar murloc."');
          return;
        }
        const details = m[3] ? " | " + m[3].trim() : "";
        sendLine(`* ${them()} får loot: [${m[2]}] (${m[1].toLowerCase()})${details} *`);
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
          if (win) achieve("duel");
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

  // En gåva firas en gång per enhet, efter laddskärmen och ett eventuellt ding.
  function receiveGift(ping, id) {
    const seen = store.get("seen-gifts", []);
    if (seen.includes(ping.id) || !isOn()) return;
    store.set("seen-gifts", seen.concat(ping.id).slice(-50));
    keep({ own: id });
    store.set("wild-next", Date.now() + RESPAWN);
    const m = MOUNTS[id];
    const show = () => {
      if (dingWaiting || $("#wow-loading") || $(".wow-overlay")) return setTimeout(show, 400);
      const img = mountPicture(id, 768);
      img.alt = m.name;
      overlay(
        [
          node("small", "", "Ny mount"),
          img,
          node("strong", "", m.name),
          node("span", "", `"${m.text}"`),
          node("em", "", "Klicka för att sitta upp"),
        ],
        "gift q-" + RARITY[m.rarity]
      );
      SOUND.ding();
      drawWild();
    };
    setTimeout(show, 300);
  }

  const ODDS = [["vanlig", 40], ["ovanlig", 28], ["sällsynt", 18], ["episk", 9], ["legendarisk", 5]];
  const NEED = { vanlig: 25, ovanlig: 40, sällsynt: 55, episk: 70, legendarisk: 85 };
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
      return m && { name: m.name, rarity: m.rarity, text: m.text, own: ref.own };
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
    if (!isOn() || !currentUser) return;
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
      info.append(node("strong", "", c.name), node("small", "", cap(c.rarity)));
      if (c.text) info.append(node("p", "", c.text));
    } else {
      info.append(node("p", "", "Det är lugnt. För lugnt."));
    }
    card.append(info);
    wildBox.append(card);
    if (wild) {
      const b = node("button", "catch", `Fånga (slå ${NEED[c.rarity]}+)`);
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
  }

  function tryCatch(wild, c) {
    const n = 1 + Math.floor(Math.random() * 100);
    const rest = () => store.set("wild-next", store.get("wild-rare", false) ? 0 : Date.now() + RESPAWN);
    if (n >= NEED[c.rarity]) {
      keep(wild.ref);
      rest();
      wildNote = `Du slog ${n}. Fångad!`;
      SOUND.achievement();
    } else if (wild.tries > 1) {
      store.set("wild", { ref: wild.ref, tries: wild.tries - 1 });
      wildNote = `Du slog ${n}. Miss. ${wild.tries - 1} försök kvar.`;
      SOUND.nope();
    } else {
      store.set("wild", null);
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
  function saveQuests(q, finished) {
    if (finished) {
      achQueue.push(["Quest klar", finished, "", "scroll"]);
      nextAchievement();
    }
    const paidNow = !q.paid && questList(q).every((x) => x.n >= x.max);
    if (paidNow) {
      q.paid = true;
      // Belöning: nästa varelse kommer direkt och är minst sällsynt.
      store.set("wild-rare", true);
      store.set("wild-next", 0);
      achieve("quests");
    }
    store.set("quests", q);
    drawQuests();
    if (paidNow) drawWild();
  }
  function progress(id, by = 1) {
    if (!isOn() || !dailies().includes(id)) return;
    const q = questState();
    const [text, max] = QUESTS[id];
    const before = q.n[id] || 0;
    if (before >= max) return;
    q.n[id] = before + by;
    saveQuests(q, q.n[id] >= max ? text : null);
  }
  function groupProgress() {
    const q = questState();
    const finished = !q.group && groupCount >= GROUP;
    if (finished) q.group = true;
    saveQuests(q, finished ? `Viska ${GROUP} gånger tillsammans` : null);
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
    else if (RE_ACTION.test(text) && !RE_DING.test(text) && !RE_DUEL.test(text)) progress("emote");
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
    if (!on) closePicker();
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
        drawCorner();
        // Ladda om chatten så att osedda ding firas och ryktet räknas.
        if (selectedContact && !first) loadPings();
      }
      achieve("login");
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
