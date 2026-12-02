// Original card patterns using the 2026/27 home shirts in these reference galleries:
// https://www.footylogos.com/football-kits/laliga-2026-27
// https://www.footylogos.com/football-kits/serie-a-2026-27
// https://www.footylogos.com/football-kits/bundesliga-2026-27
// https://www.footylogos.com/football-kits/ligue-1-2026-27
const overseasHomeKitThemes = (() => {
  const kit = (base, trim, motif, opacity = 0.52) => ({base, trim, motif, opacity});
  const stripe = (ink, width, period, angle = 90) =>
    `repeating-linear-gradient(${angle}deg, ${ink} 0 ${width}px, transparent ${width}px ${period}px)`;
  const edge = (ink, second = ink) =>
    `linear-gradient(118deg, transparent 0 43%, ${ink} 43% 48%, transparent 48% 54%, ${second} 54% 57%, transparent 57%)`;
  const band = (ink, angle = 0) =>
    `linear-gradient(${angle}deg, transparent 0 36%, ${ink} 36% 66%, transparent 66%)`;
  const checks = (ink, size) =>
    `repeating-conic-gradient(from 90deg, ${ink} 0 25%, transparent 0 50%) 0 0 / ${size}px ${size}px`;

  return {
    // La Liga
    "Athletic Bilbao": kit("#b41432", "#f5f2f0", stripe("#f5f2f0", 9, 19), 0.42),
    "Atlético de Madrid": kit("#b80d2d", "#233568", stripe("#fff9f7", 11, 23), 0.42),
    "CA Osasuna": kit("#ba1426", "#203761", stripe("#70152b", 1, 9, 130) + ", " + edge("#233663"), 0.49),
    "Celta de Vigo": kit("#94c9ec", "#a52643", edge("#edf5fc", "#aa3550")),
    "Deportivo A Coruña": kit("#16588c", "#f6f8f9", stripe("#ecf6fc", 15, 31), 0.39),
    "Deportivo Alavés": kit("#114c9a", "#f9fafb", stripe("#f9fafb", 8, 20), 0.39),
    "Elche CF": kit("#eff8f5", "#146447", band("#146447"), 0.45),
    "FC Barcelona": kit("#14255a", "#bf973b", stripe("#a21847", 13, 25) + ", " + stripe("#244b9e", 2, 25), 0.73),
    "Getafe CF": kit("#123d95", "#eef6ff", stripe("#4d73bc", 1, 9, 45) + ", " + stripe("#224e9e", 2, 13, 135), 0.55),
    "Levante UD": kit("#242b43", "#872830", stripe("#8e2639", 11, 22), 0.78),
    "Málaga CF": kit("#d7e8f8", "#183f70", stripe("#76a1cc", 11, 23) + ", " + stripe("#f8fdff", 2, 8), 0.57),
    "RCD Espanyol Barcelona": kit("#175485", "#f6f8fa", stripe("#f6f8fa", 13, 26), 0.39),
    "Racing Santander": kit("#f0f5ec", "#166745", edge("#136447", "#287f4a")),
    "Rayo Vallecano": kit("#f6f2e7", "#a41a29", "linear-gradient(133deg, transparent 0 36%, #b51d2f 36% 42%, transparent 42% 47%, #b51d2f 47% 56%, transparent 56% 62%, #b51d2f 62% 66%, transparent 66%)", 0.59),
    "Real Betis Balompié": kit("#126a49", "#ebf3ea", stripe("#f0f5ef", 13, 27) + ", " + stripe("#46a66e", 2, 12, 38), 0.39),
    "Real Madrid": kit("#f5f5f3", "#235052", edge("#235052", "#aa4e5b"), 0.63),
    "Real Sociedad": kit("#263f8a", "#f7f7f7", stripe("#f8f9f7", 12, 25), 0.40),
    "Sevilla FC": kit("#f9f6f3", "#b82931", edge("#d33243", "#f6b7b8"), 0.56),
    "Valencia CF": kit("#f5f4ee", "#8f1c2c", edge("#8f1c2c", "#e97327"), 0.58),
    "Villarreal CF": kit("#ffe32d", "#182c57", edge("#182c57"), 0.57),

    // Serie A
    "AC Milan": kit("#211820", "#c62b42", stripe("#c7233e", 14, 28), 0.76),
    "AC Monza": kit("#c31832", "#f7f1f0", edge("#fbf5f4", "#ef8c96"), 0.43),
    "ACF Fiorentina": kit("#4e287e", "#efe5f3", stripe("#8558aa", 2, 12, 45) + ", " + stripe("#62418b", 2, 12, 135), 0.54),
    "AS Roma": kit("#80192c", "#eca33e", edge("#efaa46", "#c67832"), 0.64),
    "Atalanta BC": kit("#151e38", "#2374ce", stripe("#2474cc", 10, 22) + ", " + stripe("#7ab3e6", 1, 7), 0.62),
    "Bologna FC 1909": kit("#162441", "#b72c40", stripe("#c82d3f", 16, 32), 0.66),
    "Cagliari Calcio": kit("#192942", "#9d3042", "linear-gradient(90deg, #a12e3c 0 47%, transparent 47%), " + checks("#8192ab", 15), 0.61),
    "Como 1907": kit("#16476b", "#f6f4ef", stripe("#76a7c5", 1, 9) + ", " + edge("#eee9df", "#bb5f52"), 0.39),
    "Frosinone Calcio": kit("#ecc777", "#244a80", stripe("#b78c40", 1, 10, 132) + ", " + edge("#244a80"), 0.52),
    "Genoa CFC": kit("#13283a", "#b82136", "linear-gradient(90deg, #b92336 0 52%, transparent 52% 88%, #b92336 88%)", 0.69),
    "Inter Milan": kit("#151c32", "#d2a649", stripe("#2257b5", 12, 23), 0.73),
    "Juventus FC": kit("#f3f3ed", "#897444", stripe("#141821", 13, 26), 0.61),
    "Parma Calcio 1913": kit("#eae4ce", "#302a23", band("#302a23", 90) + ", " + band("#302a23"), 0.47),
    "SS Lazio": kit("#9dc9ef", "#f3f7fc", edge("#fbfdff", "#6dace0"), 0.69),
    "SSC Napoli": kit("#256b9c", "#edce99", stripe("#69a3c7", 1, 12, 90) + ", " + edge("#dabe91"), 0.37),
    "Torino FC": kit("#741c33", "#f6ebee", checks("#9f475c", 16) + ", " + edge("#cb929c"), 0.53),
    "US Lecce": kit("#f3d13c", "#ac2736", stripe("#b92334", 10, 22), 0.57),
    "US Sassuolo": kit("#106040", "#15221f", stripe("#141d1b", 12, 25) + ", " + checks("#407f58", 14), 0.66),
    "Udinese Calcio": kit("#eeeeea", "#212422", stripe("#292b29", 13, 25), 0.57),
    "Venezia FC": kit("#202426", "#bb8050", "linear-gradient(0deg, transparent 37%, #103d37 38% 53%, #bb572e 53% 63%, transparent 64%)", 0.72),

    // Bundesliga
    "1.FC Köln": kit("#f4f4f2", "#af2436", edge("#ba2e3d"), 0.56),
    "1.FC Union Berlin": kit("#b92b22", "#f7ece1", checks("#f66c4c", 24) + ", " + edge("#f5b3a4"), 0.40),
    "1.FSV Mainz 05": kit("#b92329", "#f4f3ed", checks("#e94548", 14), 0.61),
    "Bayer 04 Leverkusen": kit("#1c2022", "#b72d3e", stripe("#b82c3b", 15, 28) + ", " + stripe("#e35b5c", 1, 8, 45), 0.64),
    "Borussia Dortmund": kit("#ffda26", "#272626", edge("#252523", "#62542b"), 0.61),
    "Borussia Mönchengladbach": kit("#eff4ef", "#176148", stripe("#90c5a5", 3, 15, 115) + ", " + edge("#3f8259"), 0.54),
    "Eintracht Frankfurt": kit("#212327", "#aa2734", stripe("#bb303f", 2, 6) + ", " + stripe("#8a222f", 13, 22), 0.67),
    "FC Augsburg": kit("#ece4d2", "#8d2436", stripe("#b7a884", 1, 13, 130) + ", " + edge("#8d2436", "#2e5943"), 0.55),
    "FC Bayern Munich": kit("#b00b2c", "#f9eeec", stripe("#ed4351", 1, 7) + ", " + edge("#fbece8"), 0.42),
    "FC Schalke 04": kit("#172e62", "#bacdeb", checks("#4263a4", 26), 0.66),
    "Hamburger SV": kit("#f3f5f5", "#27476f", edge("#294471", "#92a7c4"), 0.51),
    "RB Leipzig": kit("#f0eef0", "#bc2839", stripe("#bf3149", 1, 15), 0.45),
    "SC Freiburg": kit("#b9192e", "#f7f2ef", stripe("#f5eeed", 5, 13), 0.42),
    "SC Paderborn 07": kit("#181e23", "#2875bb", edge("#2678bb", "#4c91cb"), 0.58),
    "SV 07 Elversberg": kit("#f0f0ea", "#32312c", "conic-gradient(at 55% 47%, transparent 0 25%, #252725 25% 50%, transparent 50% 75%, #252725 75%)", 0.52),
    "SV Werder Bremen": kit("#106643", "#f4f3ed", stripe("#ebf2eb", 14, 29), 0.37),
    "TSG 1899 Hoffenheim": kit("#174a8b", "#f5f5f2", stripe("#4279b5", 2, 10) + ", " + edge("#f4f6f9"), 0.39),
    "VfB Stuttgart": kit("#f5f5f0", "#b8232d", band("#be2032"), 0.55),

    // Ligue 1
    "AJ Auxerre": kit("#f3f5f0", "#1d4284", edge("#20468b", "#8b9ec3"), 0.57),
    "AS Monaco": kit("#f7f3ef", "#b91632", "linear-gradient(57deg, transparent 0 34%, #ce1e3e 34% 62%, transparent 62%)", 0.54),
    "Angers SCO": kit("#222524", "#c6a46d", stripe("#f2f2ec", 12, 25), 0.36),
    "ESTAC Troyes": kit("#173b81", "#e9eef4", checks("#305da7", 18) + ", " + edge("#b0c7e2"), 0.42),
    "FC Lorient": kit("#f87024", "#242221", "repeating-conic-gradient(from 34deg at 55% 50%, #ffae57 0 13%, transparent 13% 25%) 0 0 / 42px 48px", 0.55),
    "FC Toulouse": kit("#342263", "#eee9f8", stripe("#ded3f1", 2, 21), 0.49),
    "LOSC Lille": kit("#b71936", "#f3ecf1", "linear-gradient(152deg, transparent 35%, #263961 35% 46%, #f4f0f0 46% 51%, transparent 51%)", 0.44),
    "Le Havre AC": kit("#1a3150", "#75b4d4", "linear-gradient(90deg, #4e97c4 0 46%, transparent 46%), " + stripe("#8ec3db", 2, 9), 0.64),
    "Le Mans FC": kit("#932237", "#f1c751", stripe("#eab737", 15, 30), 0.46),
    "OGC Nice": kit("#20221f", "#bc3b35", stripe("#bd362f", 8, 17), 0.70),
    "Olympique Lyon": kit("#f2f3ef", "#21417c", "linear-gradient(90deg, transparent 20%, #234783 20% 41%, #ab2838 41% 61%, transparent 61%)", 0.51),
    "Olympique Marseille": kit("#f3f7f5", "#4296bf", edge("#5aaacb", "#91b29a"), 0.59),
    "Paris FC": kit("#243a5b", "#8ec3dd", edge("#7fb5d7", "#d3e4eb"), 0.45),
    "Paris Saint-Germain": kit("#163772", "#f2f4fa", "linear-gradient(90deg, transparent 22%, #f6f6f8 22% 27%, #c62445 27% 65%, #f6f6f8 65% 70%, transparent 70%)", 0.51),
    "RC Lens": kit("#ffd440", "#c33331", edge("#c33331", "#ef6c3e"), 0.62),
    "RC Strasbourg Alsace": kit("#133778", "#edf3f9", edge("#f1f6fb", "#4e76ba"), 0.36),
    "Stade Brestois 29": kit("#aa1825", "#f5efe8", stripe("#d94b4c", 2, 12) + ", " + edge("#f8ece3"), 0.43),
    "Stade Rennais FC": kit("#b6202e", "#26252a", checks("#e44d55", 22) + ", " + edge("#25252b"), 0.55),
  };
})();
