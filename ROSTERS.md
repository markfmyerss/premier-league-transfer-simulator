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
