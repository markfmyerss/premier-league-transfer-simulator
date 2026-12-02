"""Build the overseas contract lookup from public expiry tables and the Transfermarkt archive.

Run with a directory containing transfermarkt.csv, historical-players.csv.gz, and
contracts2026.html through contracts2031.html. See ROSTERS.md for source URLs.
"""

import calendar
import csv
import gzip
import json
import re
import sys
import unicodedata
from collections import Counter, defaultdict
from datetime import date
from html.parser import HTMLParser
from pathlib import Path


LEAGUES = {"LaLiga": "La Liga", "Serie A": "Serie A", "Bundesliga": "Bundesliga", "Ligue 1": "Ligue 1"}
ARCHIVE_AS_OF = "2026-07-06"
ROSTER_AS_OF = "2026-11-19"
CLUB_ALIASES = {
    "Atlético de Madrid": "Atlético Madrid", "CA Osasuna": "Osasuna", "Celta de Vigo": "Celta Vigo",
    "Deportivo A Coruña": "Deportivo La Coruña", "Elche CF": "Elche", "FC Barcelona": "Barcelona",
    "Getafe CF": "Getafe", "Levante UD": "Levante", "Málaga CF": "Málaga",
    "RCD Espanyol Barcelona": "Espanyol", "Real Betis Balompié": "Real Betis", "Sevilla FC": "Sevilla",
    "Valencia CF": "Valencia", "Villarreal CF": "Villarreal", "FC Toulouse": "Toulouse FC",
    "Le Havre AC": "Havre AC", "Olympique Lyon": "Olympique Lyonnais", "Olympique Marseille": "Olympique de Marseille",
    "FC Bayern Munich": "FC Bayern München", "Hamburger SV": "Hamburger Sport-Verein",
    "SC Freiburg": "Sport-Club Freiburg", "SV 07 Elversberg": "SV Elversberg",
    "AC Monza": "Associazione Calcio Monza", "ACF Fiorentina": "ACF Fiorentina",
    "AS Roma": "Associazione Sportiva Roma", "Atalanta BC": "Atalanta",
    "Genoa CFC": "Genoa Cricket and Football Club", "Juventus FC": "Juventus",
    "SS Lazio": "Lazio", "SSC Napoli": "Napoli", "Torino FC": "Torino",
    "US Lecce": "Unione Sportiva Lecce", "US Sassuolo": "U.S. Sassuolo Calcio",
    "Venezia FC": "Venezia Football Club",
}
MONTHS = {month.upper(): index for index, month in enumerate(calendar.month_abbr) if month}


def normalized(text):
    text = text.lower().translate(str.maketrans({"ø": "o", "ł": "l", "đ": "d", "ß": "ss"}))
    return re.sub(r"[^a-z0-9]", "", unicodedata.normalize("NFD", text))


class ExpiryTable(HTMLParser):
    def __init__(self):
        super().__init__()
        self.rows = []
        self.row = None
        self.cell = None
        self.in_link = False

    def handle_starttag(self, tag, attrs):
        if tag == "tr":
            self.row = []
        if tag == "td" and self.row is not None:
            self.cell = [[], []]
        if tag == "a" and self.cell is not None:
            self.in_link = True

    def handle_data(self, text):
        if self.cell is not None:
            self.cell[0].append(text)
            if self.in_link:
                self.cell[1].append(text)

    def handle_endtag(self, tag):
        if tag == "a":
            self.in_link = False
        if tag == "td" and self.cell is not None:
            self.row.append(["".join(parts).strip() for parts in self.cell])
            self.cell = None
        if tag == "tr" and self.row is not None:
            self.rows.append(self.row)
            self.row = None


def published_months(directory, leagues=LEAGUES.values()):
    values = defaultdict(set)
    for year in range(2026, 2032):
        parser = ExpiryTable()
        parser.feed((directory / f"contracts{year}.html").read_text(encoding="utf-8"))
        if len(parser.rows) < 250:
            raise ValueError(f"Expiry table for {year} appears incomplete.")
        for row in parser.rows:
            if len(row) != 8:
                continue
            player, club, league = (row[index][1] for index in (0, 4, 5))
            match = re.fullmatch(r"([A-Z]{3}) (\d{4})", row[3][0])
            age = row[6][0]
            if not player or not club or league not in leagues or not match or not age.isdigit():
                continue
            month = MONTHS.get(match[1])
            if month and int(match[2]) == year:
                values[(league, normalized(club), normalized(player))].add((f"{year}-{month:02d}", int(age)))
    return values


def exact_dates(directory, roster):
    dates = {}
    with gzip.open(directory / "historical-players.csv.gz", "rt", encoding="utf-8", newline="") as source:
        for entry in csv.DictReader(source):
            player = roster.get(entry["player_id"])
            expiry = entry["contract_expiration_date"][:10]
            if (not player or not player["date_of_birth"] or not player["joined_club"]
                or player["club_id"] != entry["current_club_id"]
                or entry["date_of_birth"][:10] != player["date_of_birth"]
                or player["joined_club"] > ARCHIVE_AS_OF or expiry < ROSTER_AS_OF):
                continue
            try:
                date.fromisoformat(expiry)
            except ValueError:
                continue
            dates[entry["player_id"]] = expiry
    return dates


def main():
    directory = Path(sys.argv[1])
    with (directory / "transfermarkt.csv").open(encoding="utf-8", newline="") as source:
        roster = {row["player_id"]: row for row in csv.DictReader(source) if row["league"] in LEAGUES}
    months = published_months(directory)
    archive = exact_dates(directory, roster)
    counts = Counter()
    output = {}
    for player_id, player in roster.items():
        league = LEAGUES[player["league"]]
        club = normalized(CLUB_ALIASES.get(player["club"], player["club"]))
        matches = months[(league, club, normalized(player["name"]))]
        recent = {month for month, age in matches if month >= ROSTER_AS_OF[:7]
                  and player["age"].isdigit() and abs(age - int(player["age"])) <= 1}
        exact = archive.get(player_id)
        # Conflicting current records stay unresolved rather than lowering a selling club's price.
        if len(recent) == 1:
            month = next(iter(recent))
            output[player_id] = [exact, "archive"] if exact and exact.startswith(month) else [month, "month"]
        elif not recent and exact:
            output[player_id] = [exact, "archive"]
        counts[league, output.get(player_id, [None, "missing"])[1]] += 1
    if len(roster) < 2000 or len(output) < 1000:
        raise ValueError("The roster or contract inputs appear incomplete.")
    destination = Path(__file__).with_name("scouting") / "contracts.js"
    destination.write_text(
        "// Generated from Salary Sport's 2026/27 expiry tables and the Transfermarkt Datasets July 6 archive.\n"
        "const overseasContracts = " + json.dumps(output, sort_keys=True, separators=(",", ":")) + ";\n",
        encoding="utf-8",
    )
    for league in LEAGUES.values():
        print(league, dict((status, counts[league, status]) for status in ("archive", "month", "missing")))


if __name__ == "__main__":
    main()
