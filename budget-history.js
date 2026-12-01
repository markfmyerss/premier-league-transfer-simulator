// January gross incoming fees in GBP millions for Premier League seasons, 2024–26.
// Summer baselines in EUR millions: https://fifauteam.com/transfer-budget-list-fc-27-career-mode/
// Summer 2026 balance in EUR millions, sales minus spending: https://football-finance.com/premier-league-transfer-income-and-expenditure-in-2026-27/
const clubSpendingHistory = {
  "Arsenal": {
    "january": [
      0,
      0,
      0
    ],
    "summerEurMillions": 232.46,
    "squadValueGbpMillions": 1107.1,
    "priorPosition": 1,
    "summerBalanceEurMillions": -91.95
  },
  "Manchester City": {
    "january": [
      15.446,
      182.008,
      79.316
    ],
    "summerEurMillions": 233.6,
    "squadValueGbpMillions": 1250.9,
    "priorPosition": 2,
    "summerBalanceEurMillions": -189.18
  },
  "Manchester United": {
    "january": [
      0,
      26.55,
      0
    ],
    "summerEurMillions": 297.36,
    "squadValueGbpMillions": 775.5,
    "priorPosition": 3,
    "summerBalanceEurMillions": -117.55
  },
  "Aston Villa": {
    "january": [
      15.446,
      26.717,
      25.882
    ],
    "summerEurMillions": 138.34,
    "squadValueGbpMillions": 524.1,
    "priorPosition": 4,
    "summerBalanceEurMillions": 65.05
  },
  "Liverpool": {
    "january": [
      0,
      0,
      0
    ],
    "summerEurMillions": 305.71,
    "squadValueGbpMillions": 908,
    "priorPosition": 5,
    "summerBalanceEurMillions": -238.4
  },
  "AFC Bournemouth": {
    "january": [
      0,
      18.785,
      33.813
    ],
    "summerEurMillions": 74.87,
    "squadValueGbpMillions": 519.1,
    "priorPosition": 6,
    "summerBalanceEurMillions": -67.4
  },
  "Sunderland": {
    "january": [
      20.697
    ],
    "summerEurMillions": 88.39,
    "squadValueGbpMillions": 379.6,
    "priorPosition": 7,
    "summerBalanceEurMillions": -38.15
  },
  "Brighton & Hove Albion": {
    "january": [
      7.639,
      41.954,
      1.67
    ],
    "summerEurMillions": 89.36,
    "squadValueGbpMillions": 564,
    "priorPosition": 8,
    "summerBalanceEurMillions": 12.05
  },
  "Brentford": {
    "january": [
      6.262,
      0,
      8.349
    ],
    "summerEurMillions": 65.28,
    "squadValueGbpMillions": 529.2,
    "priorPosition": 9,
    "summerBalanceEurMillions": -111.45
  },
  "Chelsea": {
    "january": [
      0,
      12.524,
      0
    ],
    "summerEurMillions": 208.68,
    "squadValueGbpMillions": 958.6,
    "priorPosition": 10,
    "summerBalanceEurMillions": 41.1
  },
  "Fulham": {
    "january": [
      0,
      0,
      26.049
    ],
    "summerEurMillions": 49.73,
    "squadValueGbpMillions": 345.3,
    "priorPosition": 11,
    "summerBalanceEurMillions": -81.9
  },
  "Newcastle United": {
    "january": [
      0,
      0,
      0
    ],
    "summerEurMillions": 129.62,
    "squadValueGbpMillions": 594.5,
    "priorPosition": 12,
    "summerBalanceEurMillions": -33.9
  },
  "Everton": {
    "january": [
      0,
      0,
      0
    ],
    "summerEurMillions": 77.86,
    "squadValueGbpMillions": 364.7,
    "priorPosition": 13,
    "summerBalanceEurMillions": 26.2
  },
  "Leeds United": {
    "january": [
      0
    ],
    "summerEurMillions": 62.45,
    "squadValueGbpMillions": 378.7,
    "priorPosition": 14,
    "summerBalanceEurMillions": -64.6
  },
  "Crystal Palace": {
    "january": [
      24.296,
      11.856,
      74.891
    ],
    "summerEurMillions": 88.66,
    "squadValueGbpMillions": 503.6,
    "priorPosition": 15,
    "summerBalanceEurMillions": 44
  },
  "Nottingham Forest": {
    "january": [
      5.427,
      0,
      2.571
    ],
    "summerEurMillions": 95.62,
    "squadValueGbpMillions": 462.5,
    "priorPosition": 16,
    "summerBalanceEurMillions": 26.5
  },
  "Tottenham Hotspur": {
    "january": [
      23.377,
      17.115,
      45.919
    ],
    "summerEurMillions": 241.44,
    "squadValueGbpMillions": 698,
    "priorPosition": 17,
    "summerBalanceEurMillions": -202.1
  },
  "Coventry City": {
    "january": [],
    "summerEurMillions": 42.76,
    "squadValueGbpMillions": 269.4,
    "priorPosition": 18,
    "summerBalanceEurMillions": -155.4
  },
  "Ipswich Town": {
    "january": [
      19.787
    ],
    "summerEurMillions": 36.04,
    "squadValueGbpMillions": 317.9,
    "priorPosition": 19,
    "summerBalanceEurMillions": -201.29
  },
  "Hull City": {
    "january": [],
    "summerEurMillions": 29.62,
    "squadValueGbpMillions": 246.5,
    "priorPosition": 20,
    "summerBalanceEurMillions": -155.38
  }
};
// January windows for clubs promoted in 2023–25, based on the same transfer-fee archive.
const promotedJanuarySpending = [2.63,0,2.09,1.67,4.17,19.79,0,20.7,0];
