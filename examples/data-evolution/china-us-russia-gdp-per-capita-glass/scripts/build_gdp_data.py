"""从作品内的原始下载生成 scenes/gdp-data.json。

口径：
- 中国、美国、俄罗斯 1988–2025：世界银行 WDI NY.GDP.PCAP.CD，现价美元/人。
- 苏联 1980–1991：Maddison Project Database 2023 的不变价人均 GDP 增速，
  以世界银行俄罗斯 1991 年现价美元值为水平锚换算。仅用于苏联历史估算。
- 俄罗斯显示序列 1980–1991 使用苏联估算，1992–2025 使用世界银行俄罗斯值。
"""
from __future__ import annotations

import json
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
RAW = ROOT / "assets" / "data" / "raw"
OUT = ROOT / "scenes" / "gdp-data.json"
START_YEAR = 1980
END_YEAR = 2025
YEARS = list(range(START_YEAR, END_YEAR + 1))


def load_wb(code: str) -> dict[int, float | None]:
    rows = json.loads((RAW / f"wb-{code}.json").read_text(encoding="utf-8"))
    values: dict[int, float | None] = {}
    for row in rows:
        values[int(row["date"])] = None if row["value"] is None else float(row["value"])
    return values


def load_maddison() -> dict[int, float]:
    import csv

    values: dict[int, float] = {}
    with (RAW / "owid-maddison-gdp-per-capita.csv").open(encoding="utf-8", newline="") as handle:
        for row in csv.DictReader(handle):
            if row["Entity"] != "USSR":
                continue
            year = int(row["Year"])
            if START_YEAR <= year <= 1991:
                values[year] = float(row["GDP per capita"])
    return values


def rounded(value: float) -> float:
    return round(value, 6)


def main() -> None:
    wb = {code: load_wb(code) for code in ("CHN", "USA", "RUS")}
    maddison = load_maddison()
    anchor = wb["RUS"][1991]
    if anchor is None:
        raise SystemExit("世界银行俄罗斯 1991 年缺值，无法锚定苏联估算")
    factor = anchor / maddison[1991]
    ussr = {year: maddison[year] * factor for year in range(START_YEAR, 1992)}

    series = {
        "CHN": [rounded(wb["CHN"][year]) for year in YEARS],
        "USA": [rounded(wb["USA"][year]) for year in YEARS],
        "RUS": [
            rounded(ussr[year] if year <= 1991 else wb["RUS"][year])
            for year in YEARS
        ],
    }

    payload = {
        "metric": "GDP per capita",
        "unit": "current US$",
        "startYear": START_YEAR,
        "endYear": END_YEAR,
        "series": series,
        "ussrEstimate": {
            "startYear": START_YEAR,
            "endYear": 1991,
            "values": [rounded(ussr[year]) for year in range(START_YEAR, 1992)],
            "maddisonValues": [maddison[year] for year in range(START_YEAR, 1992)],
            "anchor": {
                "year": 1991,
                "worldBankRussiaCurrentUsd": rounded(anchor),
                "factor": rounded(factor),
            },
        },
        "sources": {
            "worldBank": {
                "indicator": "NY.GDP.PCAP.CD",
                "name": "GDP per capita (current US$)",
                "lastUpdated": "2026-11-11",
                "retrieved": "2026-12-15",
                "endpoint": "https://api.worldbank.org/v2/country/{CHN,USA,RUS}/indicator/NY.GDP.PCAP.CD?format=json&per_page=100&date=1980:2025",
            },
            "maddison": {
                "name": "Maddison Project Database 2023",
                "via": "Our World in Data, GDP per capita (2011 international-$)",
                "url": "https://ourworldindata.org/grapher/gdp-per-capita-maddison-project-database",
                "entity": "USSR",
                "retrieved": "2026-12-15",
            },
        },
        "notes": {
            "labelSwitch": "1980–1991 显示为苏联，1992–2025 显示为俄罗斯。",
            "ussr": "苏联值由 Maddison 2023 不变价增速外推，并按世界银行俄罗斯 1991 年现价美元锚定，为历史估算，不是世界银行官方序列。",
        },
    }
    OUT.write_text(json.dumps(payload, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
    print(f"wrote {OUT.relative_to(ROOT)}")
    for year in (1980, 1985, 1990, 1991, 1992, 2000, 2013, 2020, 2024, 2025):
        index = year - START_YEAR
        print(year, "CHN", round(series["CHN"][index]), "USA", round(series["USA"][index]), "RUS", round(series["RUS"][index]))


if __name__ == "__main__":
    main()
