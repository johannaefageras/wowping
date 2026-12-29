"""Build the Azeroth theme's icon set from the local pixel/ folder.

pixel/ holds the full Streamline Pixel download and is git-ignored; only the
icons listed here end up in static/assets/wow/icons/, renamed and, where RECOLOR
says so, with palette colours swapped. The set shares one small palette, so a
recolour is a plain hex-to-hex map.

    python3 scripts/build_wow_icons.py
"""

from pathlib import Path

ROOT = Path(__file__).parents[1]
SRC = ROOT / "pixel"
OUT = ROOT / "static" / "assets" / "wow" / "icons"

HOBBY = "Entertainment, Events & Hobbies"
UI = "Interface Essential"

ICONS = {
    # Classes
    "warrior": f"{HOBBY}/shield-and-sword-item",
    "paladin": f"{UI}/hammer-1",
    "hunter": f"{HOBBY}/archery-bow-and-arrow",
    "rogue": f"{HOBBY}/magician-hat-and-glasses",
    "priest": "Health & Beauty/dead",
    "shaman": "Weather/thunderstorm-weather",
    "mage": "Shopping & Shipping/witch-wizard-hat",
    "warlock": "Social Rewards/trends-hot-flame",
    "monk": "Hand Signs/hand-fiist",
    "druid": "Ecology/leaf-nature",
    "deathknight": f"{UI}/skull-1",
    "demonhunter": f"{UI}/view-eye",
    "evoker": "Pet Animals/dinosaur-toy-pteranodon",
    "unknown": "Users/anonymous-user",
    # Creatures
    "frog": "Pet Animals/frog",
    "turtle": "Pet Animals/turtle",
    "panda": "Pet Animals/cute-panda-bear-toy",
    "rabbit": "Pet Animals/rabbit-1",
    "snail": "Ecology/cute-snail-animal",
    "clownfish": "Pet Animals/clownfish-sea-animal",
    "bee": "Pet Animals/flying-honey-bee-insect-animal",
    "pig": "Pet Animals/pig",
    "jellyfish": "Pet Animals/jellyfish-sea-animal",
    "octopus": "Pet Animals/octopus-sea-animal",
    "ghost": f"{HOBBY}/horror-ghost",
    "robot": "School & Science/explorer-robot",
    "skeleton": "School & Science/pixel-art-skeleton-zombie",
    "dog": "Pet Animals/dog-wearing-scarf",
    "rex": "Pet Animals/dinosaur-toy-trex",
    "ufo": "School & Science/ufo-alien-spaceship",
    "cat": "Pet Animals/cute-cat-pet",
    "dragon": "Pet Animals/dinosaur-toy-pteranodon",
    # Loot, achievements and quests
    "backpack": "Shopping & Shipping/backpack-school-bag",
    "shop": "Shopping & Shipping/shop",
    "sword": f"{HOBBY}/magic-sword-weapon",
    "hammer": f"{UI}/hammer-2",
    "boots": f"{HOBBY}/winged-magic-boots",
    "potion": f"{HOBBY}/magic-potion-bottle",
    "wand": "Design/magic-wand",
    "scroll": "Content & Files/ancient-scroll-document",
    "book": "Content & Files/open-book",
    "key": f"{UI}/key-1",
    "map": f"{UI}/map",
    "crown": f"{UI}/crown",
    "gem": f"{HOBBY}/blue-crystal-gemstone",
    "diamond": "Money & Payments/diamond",
    "gold": "Business/gold-bars-treasure",
    "chest": "Money & Payments/saving-treasure",
    "crate": f"{HOBBY}/wooden-box-storage-item",
    "gift": "Social Rewards/reward-gift",
    "egg": "Pet Animals/spotted-dinosaur-egg",
    "bomb": f"{HOBBY}/bomb",
    "coffee": "Food & Drink/coffee-cup",
    "energy": "Food & Drink/energy-drink-soda-can",
    "pizza": "Food & Drink/pizza",
    "letter": "Romance/love-letter-open",
    "mail": "Email/email-envelope-close",
    "dice": f"{HOBBY}/board-game-dice",
    "moon": "Weather/moon",
    "star": "Social Rewards/gold-star-award-badge",
    "trophy": f"{UI}/trophy",
    "medal": "Social Rewards/first-place-gold-medal",
    "skull": f"{UI}/skull-2",
    "home": f"{UI}/home-1",
    "gloves": f"{HOBBY}/boxing-gloves-sport-item",
    "lantern": "Ecology/vintage-lantern-glow",
    "hourglass": f"{UI}/waiting-hourglass-loading",
    # Avatars
    "av-king": "Users/king-avatar-prince-profile-royal-user",
    "av-queen": "Users/queen-avatar-princess-profile-royal-user-lady",
    "av-orc": "Users/male-avatar-user-profile-man",
    "av-elf": "Users/female-avatar-user-profile-woman",
    "av-bull": "Pet Animals/buffalo",
    "av-bear": "Pet Animals/bear",
    "av-gorilla": "Pet Animals/gorilla",
    "av-cat": "Pet Animals/cat",
    "av-dog": "Pet Animals/dog",
    "av-frog": "Pet Animals/frog-face",
    "av-rabbit": "Pet Animals/rabbit-2",
    "av-alien": "School & Science/aliens",
    "av-robot": "School & Science/space-robot",
    "av-nerd": "Email/nerd-smiley",
    "av-skull": f"{UI}/skull-1",
    "av-zombie": "Hand Signs/hand-zombie",
    # Action bar and buttons
    "ui-camera": "Photography/camera-1",
    "ui-video": f"{HOBBY}/video-camera-film-1",
    "ui-attach": f"{UI}/clip-1",
    "ui-emoji": "Email/star-eyes-excited",
    "ui-send": f"{UI}/send-mail",
    "ui-settings": f"{UI}/setting-cog",
    "ui-logout": f"{UI}/signout-logout",
    "ui-summon": "Travel & Wayfinding/wooden-direction-sign-post",
}

# Light-to-dark ramps from the set's palette.
BROWN = ("#ffeab0", "#f5ddc6", "#eec39a", "#d9a066", "#a86f36", "#633b23")
GOLD = ("#ffeab0", "#ffd744", "#ffb92d", "#df7126", "#633b23")
BLUE = ("#d4e2ff", "#639bff", "#4357d0", "#394486", "#35324d")


def swap(old, new):
    return dict(zip(old, new))


RECOLOR = {
    # Arcane blue hat, gold band
    "mage": swap(BROWN, ("#e8f8ff", "#bfe8ff", "#8fd3ff", "#4aa8e8", "#3264b8", "#26407e"))
    | {"#df7126": "#ffb92d", "#ffb92d": "#ffd744"},
    # Fel green flame, purple heart
    "warlock": swap(GOLD, ("#f0ffb0", "#a8f04a", "#5cc832", "#2c8a34", "#24592e"))
    | {"#e35949": "#a24bb1", "#a32e2e": "#58296b", "#ffadad": "#dd97e9"},
    # Fel green eye
    "demonhunter": swap(BLUE, ("#e4ffc0", "#8ae83c", "#3a9a34", "#2a6e30", "#24592e")),
    # Teal whelp
    "evoker": swap(BROWN, ("#d8fff0", "#c0ffe4", "#8ce8c8", "#40b894", "#267a6c", "#1e5450")),
    # A dragon, if you squint
    "dragon": swap(BROWN, ("#ffd744", "#ffd744", "#ffb92d", "#e35949", "#a32e2e", "#6a1c26")),
    # Two humans with new skin, hair and clothes
    "av-orc": swap(BROWN, ("#ebf39f", "#c8e88a", "#7bb439", "#5f9a34", "#4a6d22", "#323c39"))
    | {"#35324d": "#2d2b29", "#394486": "#4a4644", "#4357d0": "#a32e2e", "#639bff": "#e35949"},
    "av-elf": swap(BROWN, ("#f0dcff", "#e4c8ff", "#b89ae8", "#a080d8", "#7a5cb8", "#4a3a80"))
    | {"#35324d": "#26806e", "#394486": "#5cd0b0", "#a24bb1": "#3a9a34", "#dd97e9": "#8ae83c",
       "#86326c": "#24592e", "#58296b": "#24592e"},
    # Jade fist
    "monk": swap(BROWN, ("#a8f0c8", "#c8ffe0", "#7ce4b0", "#54d898", "#2a9a6a", "#1c5a44")),
}

CREDIT = "<!-- Icon by Streamline (streamlinehq.com), adapted for Ping -->"


def main():
    OUT.mkdir(parents=True, exist_ok=True)
    for name, source in ICONS.items():
        svg = (SRC / f"{source}.svg").read_text(encoding="utf-8")
        # One pass over the fills, so a swapped colour is never swapped again.
        colors = RECOLOR.get(name, {})
        head, *fills = svg.split('fill="')
        svg = head + "".join(
            'fill="' + colors.get(f[:7].lower(), f[:7]) + f[7:] for f in fills
        )
        svg = svg.replace("<svg ", '<svg width="32" height="32" shape-rendering="crispEdges" ', 1)
        (OUT / f"{name}.svg").write_text(f"{CREDIT}\n{svg.strip()}\n", encoding="utf-8")
    print(f"{len(ICONS)} icons -> {OUT.relative_to(ROOT)}")


if __name__ == "__main__":
    main()
