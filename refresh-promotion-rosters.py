"""Build the fixed promotion roster snapshot from three ESPN feeds and the July 2026 archive."""

import csv
import gzip
import importlib.util
import json
import sys
import unicodedata
from collections import Counter, defaultdict
from datetime import date
from pathlib import Path

CLUBS = {"369": "Middlesbrough", "380": "Wolverhampton Wanderers", "371": "West Ham United"}
SPANISH_CLUBS = {"6832": "Almería", "3747": "Granada", "9812": "Girona"}
POSITIONS = {"G": "GK", "D": "DEF", "M": "MID", "F": "FWD"}
SPECIFIC = dict(zip(
    ["Centre-Back", "Left-Back", "Right-Back", "Defensive Midfield", "Central Midfield",
     "Attacking Midfield", "Left Midfield", "Right Midfield", "Left Winger", "Right Winger",
     "Centre-Forward", "Second Striker"],
    ["CB", "LB", "RB", "DM", "CM", "AM", "LM", "RM", "LW", "RW", "ST", "SS"],
))


def key(name):
    return "".join(char for char in unicodedata.normalize("NFKD", name.casefold()) if char.isascii() and char.isalnum())


def main():
    roster_dir, archive = map(Path, sys.argv[1:3])
    spanish = sys.argv[3:] == ["la-liga"]
    clubs = SPANISH_CLUBS if spanish else CLUBS
    spec = importlib.util.spec_from_file_location("contract_sources", Path(__file__).with_name("refresh-european-contracts.py"))
    contract_sources = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(contract_sources)
    published = contract_sources.published_months(archive.parent, ("La Liga 2" if spanish else "Championship",))
    snapshot_date = date(2026, 12, 2)
    matches = defaultdict(list)
    with gzip.open(archive, "rt", encoding="utf-8", newline="") as source:
        for row in csv.DictReader(source):
            if row["date_of_birth"]:
                matches[key(row["name"]), row["date_of_birth"][:10]].append(row)
    squads = {}
    for espn_id, club in clubs.items():
        data = json.loads((roster_dir / f"{espn_id}.json").read_text(encoding="utf-8"))
        if data["team"]["id"] != espn_id or data["season"]["year"] != 2026:
            raise ValueError(f"Unexpected roster metadata for {club}")
        roster = []
        for athlete in data["athletes"]:
            position = POSITIONS.get(athlete.get("position", {}).get("abbreviation"))
            if not position or athlete.get("status", {}).get("type") != "active":
                continue
            dob = athlete.get("dateOfBirth", "")[:10]
            name = athlete["displayName"]
            player = dict(id=f"espn-{athlete['id']}", name=name, position=position, birthDate=dob, promoted=True)
            match = matches[key(name), dob]
            if len(match) == 1:
                row = match[0]
                player["transfermarktId"] = row["player_id"]
                player["valueEur"] = int(float(row["market_value_in_eur"] or 0))
                if (specific := SPECIFIC.get(row["sub_position"])):
                    player["primaryPosition"] = specific
                expiry = row["contract_expiration_date"][:10]
                if key(row["current_club_name"]) == key(club) and expiry >= "2026-12-02":
                    player["promotedContract"] = [expiry, "archive"]
            if dob:
                born = date.fromisoformat(dob)
                age = snapshot_date.year - born.year - ((snapshot_date.month, snapshot_date.day) < (born.month, born.day))
                candidates = {
                    period for period, listed_age in published.get(("Championship", key(club), key(name)), ())
                    if abs(age - listed_age) <= 1 and period >= snapshot_date.isoformat()[:7]
                }
                if len(candidates) == 1:
                    period = candidates.pop()
                    if player.get("promotedContract", [""])[0][:7] != period:
                        player["promotedContract"] = [period, "month"]
            roster.append(player)
        counts = Counter(player["position"] for player in roster)
        if len(roster) < 18 or any(counts[position] == 0 for position in POSITIONS.values()):
            raise ValueError(f"Incomplete roster for {club}: {counts}")
        squads[club] = roster
    print("// 2026/27 ESPN roster snapshot, with matched July 2026 Transfermarkt archive data.")
    print("const " + ("laLigaPromotionRosters" if spanish else "promotionRosters") + " = {")
    for club, roster in squads.items():
        print(f"  {json.dumps(club)}: [")
        for player in roster:
            print("    " + json.dumps(player, ensure_ascii=False, separators=(",", ":")) + ",")
        print("  ],")
    print("};")


if __name__ == "__main__":
    main()
