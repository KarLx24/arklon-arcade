"""Writes the placeholder card art (hub/art/*.svg) for every game that has no painted art yet.
Swap any file for a painted .webp later and update its "art" path in hub/games.js."""
from pathlib import Path

OUT = Path(__file__).resolve().parent.parent / "hub" / "art"
OUT.mkdir(parents=True, exist_ok=True)

HEAD = '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 640 400">'

def sky(id_, top, bottom):
    return (f'<defs><linearGradient id="{id_}" x1="0" y1="0" x2="0" y2="1">'
            f'<stop offset="0" stop-color="{top}"/><stop offset="1" stop-color="{bottom}"/>'
            f'</linearGradient></defs><rect width="640" height="400" fill="url(#{id_})"/>')

ART = {}

ART["pocket-pets"] = HEAD + sky("s", "#ffd9ec", "#ffeef6") + '''
<rect y="290" width="640" height="110" fill="#f7b6d2"/>
<rect x="60" y="120" width="190" height="170" rx="10" fill="#fff4e0"/><polygon points="40,130 155,50 270,130" fill="#e26d9b"/>
<rect x="130" y="200" width="50" height="90" rx="6" fill="#b55a7f"/><rect x="80" y="160" width="40" height="40" rx="6" fill="#9be0ff"/><rect x="190" y="160" width="40" height="40" rx="6" fill="#9be0ff"/>
<ellipse cx="420" cy="300" rx="95" ry="14" fill="#e59abd"/>
<ellipse cx="420" cy="250" rx="80" ry="62" fill="#c9a27a"/><circle cx="420" cy="170" r="62" fill="#d8b48c"/>
<ellipse cx="372" cy="118" rx="18" ry="34" fill="#b98d62" transform="rotate(-20 372 118)"/><ellipse cx="468" cy="118" rx="18" ry="34" fill="#b98d62" transform="rotate(20 468 118)"/>
<circle cx="398" cy="168" r="10" fill="#3a2a22"/><circle cx="442" cy="168" r="10" fill="#3a2a22"/><circle cx="401" cy="164" r="3" fill="#fff"/><circle cx="445" cy="164" r="3" fill="#fff"/>
<ellipse cx="420" cy="192" rx="8" ry="6" fill="#7a4b3a"/><circle cx="388" cy="192" r="9" fill="#ff9fc0" opacity=".7"/><circle cx="452" cy="192" r="9" fill="#ff9fc0" opacity=".7"/>
<path d="M360 110 l30 -40 l30 40 z" fill="#7ad0ff"/><circle cx="390" cy="70" r="7" fill="#ffd24a"/>
<path d="M540 90 c-12 -18 -36 -6 -24 14 l24 24 l24 -24 c12 -20 -12 -32 -24 -14z" fill="#ff5f95"/>
<path d="M570 160 c-8 -12 -24 -4 -16 9 l16 16 l16 -16 c8 -13 -8 -21 -16 -9z" fill="#ff8fb4"/></svg>'''

ART["harvest-hollow"] = HEAD + sky("s", "#8fd3ff", "#d8f3ff") + '''
<circle cx="560" cy="70" r="38" fill="#ffe066"/>
<path d="M0 210 q160 -60 320 0 t320 0 v190 h-640z" fill="#86c55a"/>
<g fill="#6aa83f">''' + "".join(
    f'<rect x="{30+c*70}" y="{250+r*42}" width="58" height="30" rx="6" fill="#a8743f"/>' for r in range(3) for c in range(4)) + '''</g>
''' + "".join(f'<circle cx="{59+c*70}" cy="{258+r*42}" r="9" fill="{["#ff5a4f","#ffd23f","#7bd34b"][r]}"/>' for r in range(3) for c in range(4)) + '''
<rect x="390" y="150" width="170" height="130" fill="#d6443b"/><polygon points="375,155 475,80 575,155" fill="#a8302a"/>
<rect x="450" y="200" width="50" height="80" fill="#fff3e0"/><line x1="450" y1="200" x2="500" y2="280" stroke="#d6443b" stroke-width="6"/><line x1="500" y1="200" x2="450" y2="280" stroke="#d6443b" stroke-width="6"/>
<rect x="590" y="130" width="34" height="150" rx="16" fill="#c9d5dd"/><ellipse cx="607" cy="130" rx="17" ry="10" fill="#9fb1bd"/>
<rect x="320" y="300" width="70" height="40" rx="8" fill="#3b8fd9"/><circle cx="335" cy="345" r="13" fill="#333"/><circle cx="378" cy="345" r="13" fill="#333"/><rect x="345" y="280" width="30" height="26" rx="4" fill="#2a6fae"/></svg>'''

ART["bistro-block"] = HEAD + sky("s", "#ffb36b", "#ffe2c2") + '''
<rect y="300" width="640" height="100" fill="#8a5a3c"/>
''' + "".join(f'<rect x="{x}" y="300" width="40" height="100" fill="#a26b48"/>' for x in range(0, 640, 80)) + '''
<rect x="70" y="80" width="500" height="220" rx="12" fill="#fff6ea"/>
<path d="M70 92 h500 v40 h-500z" fill="#e94f37"/>''' + "".join(
    f'<path d="M{70+i*50} 132 q25 26 50 0" fill="{"#e94f37" if i%2==0 else "#fff6ea"}"/>' for i in range(10)) + '''
<rect x="110" y="170" width="120" height="90" rx="8" fill="#9be0ff"/><rect x="410" y="170" width="120" height="90" rx="8" fill="#9be0ff"/>
<rect x="270" y="180" width="100" height="120" rx="8" fill="#6b3b22"/>
<ellipse cx="320" cy="330" rx="120" ry="16" fill="#5e3b25" opacity=".5"/>
<ellipse cx="320" cy="320" rx="90" ry="22" fill="#fff"/><ellipse cx="320" cy="312" rx="60" ry="16" fill="#ffcf5a"/>
<circle cx="300" cy="306" r="10" fill="#e94f37"/><circle cx="330" cy="302" r="8" fill="#4caf50"/><circle cx="345" cy="314" r="9" fill="#e94f37"/>
<rect x="470" y="40" width="70" height="56" rx="10" fill="#fff"/><rect x="480" y="20" width="50" height="34" rx="17" fill="#fff"/></svg>'''

ART["turbo-karts"] = HEAD + sky("s", "#6ec8ff", "#c8ecff") + '''
<path d="M0 200 h640 v200 h-640z" fill="#5fb84a"/>
<path d="M-40 400 C160 240 480 240 680 400z" fill="#555c66"/>
<path d="M120 400 C230 300 410 300 520 400" stroke="#fff" stroke-width="8" stroke-dasharray="30 24" fill="none"/>
''' + "".join(f'<rect x="{x}" y="196" width="40" height="12" fill="{"#e33" if i%2 else "#fff"}"/>' for i, x in enumerate(range(0, 640, 40))) + '''
<g transform="translate(180 250)"><rect x="0" y="30" width="150" height="46" rx="18" fill="#ff3d57"/><rect x="40" y="0" width="70" height="44" rx="14" fill="#ffd23f"/>
<circle cx="75" cy="10" r="24" fill="#fff"/><rect x="58" y="2" width="34" height="12" rx="6" fill="#2c3e50"/>
<circle cx="25" cy="82" r="20" fill="#222"/><circle cx="125" cy="82" r="20" fill="#222"/><circle cx="25" cy="82" r="8" fill="#aaa"/><circle cx="125" cy="82" r="8" fill="#aaa"/>
<rect x="140" y="20" width="16" height="30" rx="4" fill="#333"/></g>
<g transform="translate(380 230) scale(.8)"><rect x="0" y="30" width="150" height="46" rx="18" fill="#3d8bff"/><rect x="40" y="0" width="70" height="44" rx="14" fill="#7ee081"/>
<circle cx="75" cy="10" r="24" fill="#fff"/><rect x="58" y="2" width="34" height="12" rx="6" fill="#2c3e50"/>
<circle cx="25" cy="82" r="20" fill="#222"/><circle cx="125" cy="82" r="20" fill="#222"/></g>
<path d="M150 290 h-60 M150 310 h-90 M150 330 h-50" stroke="#fff" stroke-width="6" stroke-linecap="round" opacity=".8"/>
<circle cx="560" cy="120" r="22" fill="#ffd23f"/><text x="560" y="129" font-family="Arial Black,Arial" font-size="24" text-anchor="middle" fill="#a26b00">?</text></svg>'''

ART["critter-clash"] = HEAD + sky("s", "#ffcf8a", "#ffeccf") + '''
<circle cx="110" cy="80" r="40" fill="#fff2b3"/>
<path d="M0 260 q80 -70 170 -20 q90 50 160 -10 q80 -60 160 0 q80 50 150 10 v160 h-640z" fill="#7fbf4d"/>
<path d="M0 300 q100 -40 200 0 t220 0 t220 0 v100 h-640z" fill="#5d9a35"/>
<g transform="translate(120 200)"><ellipse cx="0" cy="30" rx="34" ry="30" fill="#ff9d3c"/><circle cx="0" cy="-8" r="26" fill="#ffb15c"/>
<polygon points="-22,-24 -14,-48 -4,-28" fill="#ff9d3c"/><polygon points="22,-24 14,-48 4,-28" fill="#ff9d3c"/>
<circle cx="-9" cy="-10" r="5" fill="#222"/><circle cx="9" cy="-10" r="5" fill="#222"/><rect x="14" y="10" width="50" height="14" rx="6" fill="#556" transform="rotate(-30 14 10)"/></g>
<g transform="translate(500 210)"><ellipse cx="0" cy="30" rx="34" ry="30" fill="#8fb7ff"/><circle cx="0" cy="-8" r="26" fill="#a9c8ff"/>
<ellipse cx="-20" cy="-30" rx="9" ry="20" fill="#8fb7ff"/><ellipse cx="20" cy="-30" rx="9" ry="20" fill="#8fb7ff"/>
<circle cx="-9" cy="-10" r="5" fill="#222"/><circle cx="9" cy="-10" r="5" fill="#222"/></g>
<path d="M170 170 Q320 20 470 170" stroke="#fff" stroke-width="5" stroke-dasharray="10 10" fill="none"/>
<circle cx="320" cy="96" r="14" fill="#333"/><path d="M330 86 l12 -10" stroke="#ff6a00" stroke-width="5"/>
<g transform="translate(300 30)" fill="#fff"><rect x="0" y="0" width="120" height="34" rx="17" fill="#ffffffcc"/>
<path d="M20 17 h60 l-12 -10 M80 17 l-12 10" stroke="#3a7bd5" stroke-width="5" fill="none" stroke-linecap="round"/><text x="98" y="24" font-family="Arial Black,Arial" font-size="16" fill="#3a7bd5">3</text></g></svg>'''

ART["frost-climb"] = HEAD + sky("s", "#4a7fd6", "#b9dcff") + '''
<rect x="140" y="0" width="360" height="400" fill="#dcecff"/>
''' + "".join(f'<rect x="140" y="{y}" width="360" height="2" fill="#bcd6f5"/>' for y in range(20, 400, 40)) + '''
<rect x="0" y="0" width="140" height="400" fill="#7fa9e0"/><rect x="500" y="0" width="140" height="400" fill="#7fa9e0"/>
''' + "".join(f'<rect x="{x}" y="{y}" width="{w}" height="18" rx="9" fill="#9fd3ff" stroke="#fff" stroke-width="4"/>' for x, y, w in
    [(170, 350, 300), (330, 280, 140), (180, 210, 150), (300, 140, 170), (200, 70, 120)]) + '''
<g transform="translate(300 160) rotate(-15)"><circle cx="0" cy="-30" r="22" fill="#ffd8b5"/><rect x="-18" y="-10" width="36" height="42" rx="10" fill="#e64545"/>
<path d="M-22 -40 q22 -28 44 0z" fill="#3462c4"/><circle cx="0" cy="-58" r="7" fill="#fff"/>
<circle cx="-8" cy="-30" r="3.5" fill="#222"/><circle cx="8" cy="-30" r="3.5" fill="#222"/>
<rect x="-26" y="-4" width="10" height="26" rx="5" fill="#e64545" transform="rotate(-40 -26 -4)"/><rect x="16" y="-4" width="10" height="26" rx="5" fill="#e64545" transform="rotate(40 16 -4)"/></g>
<g fill="#fff" opacity=".9">''' + "".join(f'<circle cx="{x}" cy="{y}" r="{r}"/>' for x, y, r in
    [(40, 60, 4), (90, 150, 3), (60, 260, 5), (560, 80, 4), (600, 200, 3), (540, 320, 5), (110, 340, 3)]) + '''</g>
<text x="580" y="380" font-family="Arial Black,Arial" font-size="28" fill="#fff" text-anchor="middle">x12</text></svg>'''

ART["bubble-bay"] = HEAD + sky("s", "#7b5cff", "#c7b8ff") + '''
''' + "".join(
    f'<circle cx="{60 + c*52 + (26 if r%2 else 0)}" cy="{40 + r*45}" r="24" fill="{col}"/><circle cx="{52 + c*52 + (26 if r%2 else 0)}" cy="{32 + r*45}" r="7" fill="#fff" opacity=".6"/>'
    for r, row in enumerate([
        ["#ff5a7a","#ffd23f","#3ecbff","#3ecbff","#7ee081","#ff5a7a","#ffd23f","#ffd23f","#3ecbff","#ff5a7a","#7ee081"],
        ["#7ee081","#ff5a7a","#ffd23f","#3ecbff","#ff5a7a","#7ee081","#7ee081","#3ecbff","#ffd23f","#ff5a7a"],
        ["#ffd23f","#3ecbff","#7ee081","#ff5a7a","#ffd23f","#3ecbff","#ff5a7a","#7ee081","#3ecbff","#ffd23f","#7ee081"],
        ["#3ecbff","#7ee081","#ff5a7a","#ffd23f","#7ee081","#ffd23f","#3ecbff","#ff5a7a","#7ee081","#3ecbff"]])
    for c, col in enumerate(row)) + '''
<path d="M320 340 L250 230" stroke="#fff" stroke-width="4" stroke-dasharray="10 9"/>
<path d="M250 230 L190 205" stroke="#fff" stroke-width="4" stroke-dasharray="10 9" opacity=".6"/>
<ellipse cx="320" cy="390" rx="110" ry="40" fill="#4b36b8"/>
<rect x="306" y="300" width="28" height="60" rx="12" fill="#ffd23f" transform="rotate(-32 320 350)"/>
<circle cx="320" cy="355" r="34" fill="#6a4fe0"/><circle cx="320" cy="330" r="22" fill="#ff5a7a"/><circle cx="313" cy="323" r="7" fill="#fff" opacity=".6"/>
<circle cx="520" cy="350" r="22" fill="#3ecbff"/><text x="520" y="358" font-family="Arial Black,Arial" font-size="18" fill="#fff" text-anchor="middle">NEXT</text></svg>'''

ART["club-neon"] = HEAD + sky("s", "#140a2e", "#3a1460") + '''
<path d="M0 300 h640 v100 h-640z" fill="#1d0f3a"/>
''' + "".join(f'<rect x="{80 + c*64}" y="{300 + r*24}" width="60" height="22" fill="{["#ff3df2","#3df2ff","#ffe03d","#7d3dff"][(r+c)%4]}" opacity=".75"/>' for r in range(4) for c in range(8)) + '''
<polygon points="120,0 60,300 180,300" fill="#ff3df2" opacity=".18"/><polygon points="520,0 460,300 580,300" fill="#3df2ff" opacity=".18"/>
<polygon points="320,0 240,300 400,300" fill="#ffe03d" opacity=".12"/>
<rect x="230" y="170" width="180" height="70" rx="10" fill="#2a1650" stroke="#3df2ff" stroke-width="3"/>
<circle cx="275" cy="205" r="24" fill="#111"/><circle cx="275" cy="205" r="6" fill="#ff3df2"/><circle cx="365" cy="205" r="24" fill="#111"/><circle cx="365" cy="205" r="6" fill="#ff3df2"/>
<circle cx="320" cy="135" r="22" fill="#c98b5e"/><rect x="300" y="155" width="40" height="20" rx="8" fill="#3df2ff"/><path d="M296 128 a24 24 0 0 1 48 0" stroke="#ff3df2" stroke-width="6" fill="none"/>
<circle cx="320" cy="60" r="34" fill="#cfd6ff"/>''' + "".join(f'<rect x="{298+i*11}" y="40" width="9" height="9" fill="#fff" opacity=".7"/>' for i in range(4)) + '''
<text x="560" y="80" font-family="Arial Black,Arial" font-size="40" fill="#ff3df2">♪</text><text x="80" y="120" font-family="Arial Black,Arial" font-size="32" fill="#3df2ff">♫</text></svg>'''

ART["street-syndicate"] = HEAD + sky("s", "#1b1f2a", "#3b4256") + '''
<circle cx="520" cy="80" r="40" fill="#f4e3b0"/>
''' + "".join(f'<rect x="{x}" y="{y}" width="{w}" height="{400-y}" fill="#12151d"/>' for x, y, w in
    [(0, 150, 90), (80, 100, 70), (150, 170, 110), (250, 60, 80), (330, 140, 100), (430, 110, 90), (520, 170, 120)]) + "".join(
    f'<rect x="{x}" y="{y}" width="10" height="14" fill="#ffd56b" opacity=".8"/>' for x, y in
    [(20, 180), (40, 220), (100, 130), (120, 170), (180, 200), (220, 240), (270, 90), (290, 140), (350, 170), (390, 210), (450, 140), (480, 190), (550, 200), (590, 240)]) + '''
<rect y="330" width="640" height="70" fill="#0b0d12"/>
<g transform="translate(320 260)"><path d="M-55 70 l15 -95 h80 l15 95z" fill="#2b2b35"/><rect x="-6" y="-25" width="12" height="60" fill="#fff"/><path d="M-6 -25 l6 18 l6 -18z" fill="#c0392b"/>
<circle cx="0" cy="-50" r="26" fill="#e0b48c"/><rect x="-46" y="-80" width="92" height="12" rx="4" fill="#1d1d24"/><rect x="-30" y="-110" width="60" height="34" rx="6" fill="#1d1d24"/><rect x="-30" y="-84" width="60" height="6" fill="#c0392b"/></g>
<g transform="translate(110 300)"><ellipse cx="0" cy="22" rx="46" ry="10" fill="#0006"/><rect x="-40" y="-20" width="80" height="40" rx="6" fill="#6b4b2b"/><rect x="-10" y="-30" width="20" height="12" rx="4" fill="#6b4b2b"/>
<text x="0" y="8" font-family="Arial Black,Arial" font-size="20" fill="#7ee081" text-anchor="middle">$</text></g></svg>'''

ART["yard-beasts"] = HEAD + sky("s", "#9fd86b", "#d5f2a8") + '''
<rect y="230" width="640" height="170" fill="#6aa83f"/>
''' + "".join(f'<rect x="{x}" y="215" width="16" height="70" rx="3" fill="#c8915a"/>' for x in range(0, 640, 34)) + '''
<rect y="232" width="640" height="10" fill="#a8743f"/><rect y="262" width="640" height="10" fill="#a8743f"/>
<g transform="translate(200 300)"><ellipse cx="0" cy="40" rx="80" ry="14" fill="#0003"/><path d="M-60 30 q-10 -90 60 -100 q70 10 60 100z" fill="#8a4fff"/>
<circle cx="-20" cy="-30" r="16" fill="#fff"/><circle cx="20" cy="-30" r="16" fill="#fff"/><circle cx="-16" cy="-28" r="7" fill="#222"/><circle cx="24" cy="-28" r="7" fill="#222"/>
<path d="M-26 6 q26 18 52 0" stroke="#fff" stroke-width="6" fill="none"/><polygon points="-40,-60 -30,-95 -18,-66" fill="#ffd23f"/><polygon points="40,-60 30,-95 18,-66" fill="#ffd23f"/></g>
<g transform="translate(450 320)"><ellipse cx="0" cy="26" rx="50" ry="10" fill="#0003"/><circle cx="0" cy="-10" r="40" fill="#ff7a3d"/><circle cx="0" cy="-16" r="16" fill="#fff"/><circle cx="3" cy="-14" r="7" fill="#222"/>
<path d="M-24 10 l8 -8 l8 8 l8 -8 l8 8 l8 -8 l8 8" stroke="#fff" stroke-width="4" fill="none"/></g>
<rect x="540" y="120" width="70" height="110" fill="#7a7f87"/><polygon points="530,125 575,85 620,125" fill="#5a5f66"/><rect x="562" y="170" width="20" height="60" fill="#3d4148"/></svg>'''

ART["skyline-town"] = HEAD + sky("s", "#7fd0ff", "#e0f5ff") + '''
<ellipse cx="140" cy="70" rx="60" ry="20" fill="#fff"/><ellipse cx="480" cy="50" rx="70" ry="22" fill="#fff"/>
<rect y="320" width="640" height="80" fill="#7cc66a"/><rect y="330" width="640" height="24" fill="#5c6670"/><rect y="340" width="640" height="4" fill="#fff" opacity=".6"/>
''' + "".join(f'<rect x="{x}" y="{y}" width="{w}" height="{330-y}" rx="4" fill="{c}"/>' + "".join(
    f'<rect x="{x+8+i*16}" y="{yy}" width="9" height="12" fill="#bfe9ff"/>' for i in range((w-12)//16) for yy in range(y+12, 320, 26))
    for x, y, w, c in [(30, 200, 90, 8 and "#ff8a65"), (130, 120, 80, "#5c9ded"), (220, 170, 100, "#ffd166"), (330, 90, 90, "#9b7bff"), (430, 180, 80, "#4cc38a"), (520, 150, 100, "#ef6f8f")]) + '''
<rect x="360" y="60" width="30" height="30" fill="#9b7bff"/><rect x="372" y="30" width="6" height="30" fill="#555"/><circle cx="375" cy="28" r="5" fill="#ff4d4d"/>
<rect x="60" y="290" width="40" height="22" rx="6" fill="#ffd23f"/><circle cx="70" cy="314" r="6" fill="#333"/><circle cx="90" cy="314" r="6" fill="#333"/></svg>'''

ART["reef-tank"] = HEAD + sky("s", "#1aa3d9", "#7fe0ff") + '''
<rect x="20" y="20" width="600" height="360" rx="20" fill="none" stroke="#e8f8ff" stroke-width="10"/>
<path d="M30 330 q100 -30 200 0 t200 0 t180 0 v40 h-580z" fill="#f3d9a0"/>
<path d="M90 340 q-20 -80 10 -140 M100 340 q20 -70 0 -110" stroke="#2fbf71" stroke-width="12" fill="none" stroke-linecap="round"/>
<path d="M520 340 q20 -90 -10 -150" stroke="#2fbf71" stroke-width="12" fill="none" stroke-linecap="round"/>
<path d="M420 340 l-20 -50 l20 20 l10 -40 l10 40 l20 -20 l-20 50z" fill="#ff6f91"/>
<g transform="translate(250 170)"><ellipse cx="0" cy="0" rx="60" ry="38" fill="#ff9a3c"/><polygon points="55,0 100,-32 100,32" fill="#ff9a3c"/>
<rect x="-30" y="-36" width="14" height="72" fill="#fff"/><rect x="5" y="-38" width="14" height="76" fill="#fff"/><circle cx="-36" cy="-8" r="9" fill="#fff"/><circle cx="-38" cy="-8" r="5" fill="#222"/></g>
<g transform="translate(450 110) scale(-.7 .7)"><ellipse cx="0" cy="0" rx="60" ry="38" fill="#4d7cff"/><polygon points="55,0 100,-32 100,32" fill="#ffd23f"/><circle cx="-36" cy="-8" r="9" fill="#fff"/><circle cx="-38" cy="-8" r="5" fill="#222"/></g>
''' + "".join(f'<circle cx="{x}" cy="{y}" r="{r}" fill="none" stroke="#fff" stroke-width="3" opacity=".8"/>' for x, y, r in
    [(180, 120, 8), (170, 90, 6), (186, 64, 4), (560, 140, 7), (552, 110, 5)]) + '''</svg>'''

for slug, svg in ART.items():
    (OUT / f"{slug}.svg").write_text(svg, encoding="utf-8")
print("wrote", len(ART), "cards to", OUT)
