// Original text tiles with club-inspired palettes. No crest artwork is bundled.
const clubBranding = {
  "AFC Bournemouth": ["BOU","#9c1c36","#ffe3e8"],
  Arsenal: ["ARS","#bc243c","#fff0e0"],
  "Aston Villa": ["AVL","#743750","#bce7ff"],
  Brentford: ["BRE","#b52137","#fff2e1"],
  "Brighton & Hove Albion": ["BHA","#235ab0","#e3f1ff"],
  Chelsea: ["CHE","#164caf","#f0f5ff"],
  "Coventry City": ["COV","#73c8f0","#10294a"],
  "Crystal Palace": ["CRY","#2458a4","#ffe0e6"],
  Everton: ["EVE","#2057ba","#e8f0ff"],
  Fulham: ["FUL","#e6e8ec","#1d222c"],
  "Hull City": ["HUL","#fabc54","#20190f"],
  "Ipswich Town": ["IPS","#2555a7","#e4edff"],
  "Leeds United": ["LEE","#f2e26c","#142c57"],
  Liverpool: ["LIV","#a31f41","#ffebe9"],
  "Manchester City": ["MCI","#85cbef","#123359"],
  "Manchester United": ["MUN","#b42542","#fff0c3"],
  "Newcastle United": ["NEW","#313844","#ffffff"],
  "Nottingham Forest": ["NFO","#aa2546","#fff2eb"],
  Sunderland: ["SUN","#a52f49","#fff1ee"],
  "Tottenham Hotspur": ["TOT","#e0e9ff","#1b2c51"],
};

function clubTile(club) {
  const [code,background,ink] = clubBranding[club] ?? [club.slice(0,3).toUpperCase(),"#263956","#fff"];
  const badge = document.createElement("span");
  badge.className = "club-tile";
  badge.style.setProperty("--tile-bg",background);
  badge.style.setProperty("--tile-ink",ink);
  badge.textContent = code;
  badge.setAttribute("aria-hidden","true");
  return badge;
}

function labeledClub(club) {
  const group = document.createElement("span");
  group.className = "club-label";
  const name = document.createElement("span");
  name.textContent = club;
  group.append(clubTile(club),name);
  return group;
}
