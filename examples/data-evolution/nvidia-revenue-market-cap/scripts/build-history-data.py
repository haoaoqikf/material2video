"""Rebuild the film's USD million observations from its frozen inputs."""
import json
from datetime import date, timedelta
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
IPO = date(1999, 1, 22)
CUTOFF = date(2026, 11, 27)
AS_OF = "2026-11-29"
ONE_DAY = timedelta(days=1)
FISCAL_BEFORE_XBRL = {
    "1999-01-31": 158237, "2000-01-30": 374505, "2001-01-28": 735264,
    "2002-01-27": 1369471, "2003-01-26": 1909447, "2004-01-25": 1822945,
    "2005-01-30": 2010033, "2006-01-29": 2375687, "2007-01-28": 3068771,
    "2008-01-27": 4097860, "2009-01-25": 3424859, "2010-01-31": 3326445,
    "2011-01-30": 3543309, "2012-01-29": 3997930, "2013-01-27": 4280159,
    "2014-01-26": 4130162,
}


def read(path):
    return (ROOT / path).read_text(encoding="utf-8-sig")


def rows_by_period(data):
    periods = {}
    for tag in ("RevenueFromContractWithCustomerExcludingAssessedTax", "Revenues"):
        for row in data["facts"]["us-gaap"][tag]["units"]["USD"]:
            if row["form"] not in {"10-K", "10-Q"} or not row.get("start"):
                continue
            if row["filed"] > AS_OF or row["end"] > CUTOFF.isoformat():
                continue
            key = (date.fromisoformat(row["start"]), date.fromisoformat(row["end"]))
            old = periods.get(key)
            if old is not None and old["filed"] > row["filed"]:
                continue
            periods[key] = row
    return {key: val["val"] / 1_000_000 for key, val in periods.items()}


def fiscal_end(year):
    end = date(year, 1, 31)
    return end - timedelta(days=(end.weekday() + 1) % 7)


def fiscal_ytd(periods, start, end):
    entries = {}
    for quarter, start_day in enumerate((91, 182, 273), start=1):
        values = [
            (finish, value) for (begin, finish), value in periods.items()
            if begin == start and finish < end and abs((finish - begin).days + 1 - start_day) <= 8
        ]
        if len(values) == 1:
            entries[quarter] = values[0]
    return entries


def revenue():
    periods = rows_by_period(json.loads(read("assets/sources/sec-nvda-companyfacts.json")))
    annual = {date.fromisoformat(day): value / 1000 for day, value in FISCAL_BEFORE_XBRL.items()}
    for year in range(2015, 2027):
        close = fiscal_end(year)
        annual[close] = periods[(fiscal_end(year - 1) + ONE_DAY, close)]
    result = dict(annual)
    for year in range(2010, 2023):
        prev, end = fiscal_end(year - 1), fiscal_end(year)
        current = fiscal_ytd(periods, prev + ONE_DAY, end)
        previous = fiscal_ytd(periods, fiscal_end(year - 2) + ONE_DAY, prev)
        for quarter in current.keys() & previous.keys():
            close, current_value = current[quarter]
            result[close] = round(annual[prev] + current_value - previous[quarter][1], 3)

    base_2022 = annual[date(2022, 1, 30)]
    recent = zip(("2022-05-01", "2022-07-31", "2022-10-30"),
                 (8288, 6704, 5931), (5661, 6507, 7103))
    trailing_value = base_2022
    for day, current, prior in recent:
        trailing_value += current - prior
        result[date.fromisoformat(day)] = trailing_value

    quarters = json.loads(read("scenes/revenue-quarters.json"))
    trailing = [8288, 6704, 5931] + [row["value"] for row in quarters]
    for i, row in enumerate(quarters):
        close = date.fromisoformat(row["date"])
        calculated = sum(trailing[i:i + 4])
        if close in annual:
            assert abs(calculated - annual[close]) <= 1, (close, calculated, annual[close])
        result[close] = annual.get(close, calculated)
    result[date(2026, 10, 25)] = 293681 + 68127
    assert all(result[fiscal_end(year)] == annual[fiscal_end(year)] for year in range(1999, 2027))
    assert max((b - a).days for a, b in zip(sorted(result), sorted(result)[1:])) <= 371
    print(f"Revenue: {len(result)} observations, all 28 fiscal years covered")
    return result


def market():
    source = json.loads(read("assets/sources/companiesmarketcap-nvda.json"))
    epoch = date(1970, 1, 1)
    rows = [(epoch + timedelta(days=row["d"] // 86400), row["m"] / 10) for row in source]
    # The older chart occasionally has a partial month and an end-of-month point.
    # Keep the period-end value, then use the source's denser series after 2003.
    monthly = {(day.year, day.month): (day, value) for day, value in rows if day.year < 2004}
    result = dict(monthly.values())
    result.update((day, value) for day, value in rows if 2004 <= day.year and day <= CUTOFF)
    for item in json.loads(read("scenes/market-snapshots.json")):
        day = date.fromisoformat(item["date"])
        value = round(item["value"] * 1_000_000, 6)
        for nearby in (day - ONE_DAY, day + ONE_DAY):
            if nearby in result and abs(result[nearby] - value) < value * 0.002:
                del result[nearby]
        result[day] = value
    result[IPO] = 562.8
    result[CUTOFF] = 3_634_000
    dates = sorted(result)
    assert dates[0] == IPO and dates[-1] == CUTOFF
    assert all(a.year == b.year or b.year == a.year + 1 for a, b in zip(dates, dates[1:]))
    assert max((b - a).days for a, b in zip(dates, dates[1:])) <= 40
    assert all(value > 0 for value in result.values())
    print(f"Market cap: {len(result)} observations, {dates[0]}–{dates[-1]}")
    return result


def serialise(series):
    return [{"date": day.isoformat(), "value": value} for day, value in sorted(series.items())]


if __name__ == "__main__":
    data = {"sales": serialise(revenue()), "market": serialise(market())}
    (ROOT / "scenes/history-film-data.json").write_text(
        json.dumps(data, indent=2) + "\n", encoding="utf-8", newline="\r\n"
    )
