# Roster snapshots

Use an OpenFootballBase release as the input to a refresh. The browser can read
the resulting JSON files directly. The input and publishing command require
no sports data API account.

1. Download the OpenFootballBase data archive and extract its squad file for
   the season. Record the release URL and retain the upstream manifest.
2. Export the season's squad rows as a JSON array with DuckDB:
   `COPY (SELECT * FROM read_parquet('data/squad/2026-27.*.parquet')) TO 'rows.json' (FORMAT JSON, ARRAY true);`
3. Review recent moves and resolve conflicting player assignments in the
   candidate input. Use official club or league sources for corrections and
   retain their provenance. Review Manchester United's separate registration
   baseline before enabling the registration rules in the game.
4. Run `node refresh-rosters.mjs rows.json rosters 2026/27 YYYY-MM-DD RELEASE_URL`
   with the roster review date. Use a staging directory to preview a refresh.

The refresh requires the expected club count in each league and at least
11 entries per club. Conflicting player IDs stop publication. Passing these
checks establishes structural coverage. The source may still lag or omit
individual players.

The refresh writes a versioned snapshot and then replaces `latest.json`.
Older snapshots stay available. At save creation, store the snapshot ID along
with the game date and changes made during the simulation. On reload, resolve
the saved ID against its original file.

Source and license: the upstream release is
[OpenFootballBase](https://github.com/florentfougeres/OpenFootballBase-Data),
derived from Wikipedia (CC BY-SA 4.0) and Wikidata (CC0). Snapshots include
attribution and the available Wikipedia page revision for each row.

## Overseas scouting

The four overseas leagues use the November 19, 2026 Transfermarkt squad and
market-value snapshot compiled by [minmaxxxer](https://huggingface.co/datasets/minmaxxxer/transfermarkt-player-market-values-2026-11)
under [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). The generator
maps the roster and valuation fields to the simulator's player format. It
uses ESPN's team directory for crest IDs and colors. The dated transfer
archive is from [Transfermarkt Datasets](https://github.com/dcaribou/transfermarkt-datasets).

Run `node refresh-european-scouting.mjs` to reproduce the committed files,
or pass a directory containing `transfermarkt.csv`, `historical-transfers.csv.gz`,
and the four ESPN `<league-code>-teams.json` listings to use local inputs.
Pass the publication date as the second argument for an updated snapshot.
The build validates league membership, roster coverage, goalkeeper coverage,
and player IDs before writing the scouting files. Update the source credit
on the Transfers page when publishing data from a new source.
