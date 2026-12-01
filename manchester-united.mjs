import { validateSnapshot } from "./snapshot.mjs";

const clubId = "manchester-united";
const senior = [
  ["karl-darlow", "Karl Darlow", "GK", true],
  ["tom-heaton", "Tom Heaton", "GK", true],
  ["senne-lammens", "Senne Lammens", "GK", false],
  ["dermot-mee", "Dermot Mee", "GK", true],
  ["patrick-dorgu", "Patrick Dorgu", "DEF", false],
  ["diogo-dalot", "Diogo Dalot", "DEF", false],
  ["matthijs-de-ligt", "Matthijs de Ligt", "DEF", false],
  ["harry-maguire", "Harry Maguire", "DEF", true],
  ["lisandro-martinez", "Lisandro Martínez", "DEF", false],
  ["noussair-mazraoui", "Noussair Mazraoui", "DEF", false],
  ["luke-shaw", "Luke Shaw", "DEF", true],
  ["carlos-baleba", "Carlos Baleba", "MID", false],
  ["bruno-fernandes", "Bruno Fernandes", "MID", false],
  ["mason-mount", "Mason Mount", "MID", true],
  ["andrey-santos", "Andrey Santos", "MID", false],
  ["youri-tielemans", "Youri Tielemans", "MID", false],
  ["manuel-ugarte", "Manuel Ugarte", "MID", false],
  ["amad", "Amad", "FWD", true],
  ["matheus-cunha", "Matheus Cunha", "FWD", false],
  ["bryan-mbeumo", "Bryan Mbeumo", "FWD", false],
  ["marcus-rashford", "Marcus Rashford", "FWD", true],
  ["benjamin-sesko", "Benjamin Šeško", "FWD", false],
  ["joshua-zirkzee", "Joshua Zirkzee", "FWD", false],
];

const selectedUnder21s = [
  ["harry-amass", "Harry Amass", "DEF"],
  ["ayden-heaven", "Ayden Heaven", "DEF"],
  ["leny-yoro", "Leny Yoro", "DEF"],
  ["jack-fletcher", "Jack Fletcher", "MID"],
  ["tyler-fletcher", "Tyler Fletcher", "MID"],
  ["kobbie-mainoo", "Kobbie Mainoo", "MID"],
  ["shea-lacey", "Shea Lacey", "FWD"],
];

export const manchesterUnitedSnapshot = {
  id: "2026-27-manchester-united-september-registration",
  asOf: "2026-09-03",
  source: "https://www.manutd.com/en/news/premier-league-squad-confirmed-for-2026-27",
  scope: "Registered seniors and selected first-team U21s",
  clubs: [{ id: clubId, name: "Manchester United" }],
  players: [
    ...senior.map(([id, name, position, homegrown]) => ({
      id, name, position,
      parentClubId: null,
      currentClubId: clubId,
      registration: { clubId, category: "senior", homegrown },
    })),
    ...selectedUnder21s.map(([id, name, position]) => ({
      id, name, position,
      parentClubId: null,
      currentClubId: clubId,
      registration: { clubId, category: "under21", homegrown: null },
    })),
  ],
};

validateSnapshot(manchesterUnitedSnapshot);
