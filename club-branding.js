// Original text tiles with 2026/27 club colors. Palette: https://tightknit.ai/team-colors/premier-league/
// Brentford, Ipswich and Sunderland use published approximations. Hull uses amber as the tile fill.
const clubBranding = {
  "AFC Bournemouth": ["BOU","#DA291C","#000000"],
  Arsenal: ["ARS","#EF0107","#FFFFFF"],
  "Aston Villa": ["AVL","#670E36","#95BFE5"],
  Brentford: ["BRE","#E30613","#FFFFFF"],
  "Brighton & Hove Albion": ["BHA","#0057B8","#FFCD00"],
  Chelsea: ["CHE","#034694","#FFFFFF"],
  "Coventry City": ["COV","#059DD9","#FFFFFF"],
  "Crystal Palace": ["CRY","#1B458F","#C4122E"],
  Everton: ["EVE","#003399","#FFFFFF"],
  Fulham: ["FUL","#000000","#FFFFFF"],
  "Hull City": ["HUL","#F18A01","#000000"],
  "Ipswich Town": ["IPS","#0033A0","#FFFFFF"],
  "Leeds United": ["LEE","#1D428A","#FFCD00"],
  Liverpool: ["LIV","#C8102E","#FFFFFF"],
  "Manchester City": ["MCI","#6CABDD","#1C2C5B"],
  "Manchester United": ["MUN","#DA291C","#FBE122"],
  "Newcastle United": ["NEW","#241F20","#FFFFFF"],
  "Nottingham Forest": ["NFO","#DD0000","#FFFFFF"],
  Sunderland: ["SUN","#EB172B","#FFFFFF"],
  "Tottenham Hotspur": ["TOT","#132257","#FFFFFF"],
};

function clubTileInk(hex) {
  const rgb = [1,3,5].map(index => parseInt(hex.slice(index,index + 2),16) / 255)
    .map(channel => channel <= 0.04045 ? channel / 12.92 : ((channel + 0.055) / 1.055) ** 2.4);
  const luminance = rgb[0] * 0.2126 + rgb[1] * 0.7152 + rgb[2] * 0.0722;
  return luminance > 0.179 ? "#000000" : "#FFFFFF";
}

function clubTile(club) {
  const [code,background,accent] = clubBranding[club] ?? [club.slice(0,3).toUpperCase(),"#263956","#fff"];
  const badge = document.createElement("span");
  badge.className = "club-tile";
  badge.style.setProperty("--tile-bg",background);
  badge.style.setProperty("--tile-accent",accent);
  badge.style.setProperty("--tile-ink",clubTileInk(background));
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
