# Product snapshot: where it comes from

`usda-sr-legacy.csv` is a curated subset of **USDA FoodData Central, SR Legacy
(April 2018)**, published by the U.S. Department of Agriculture and in the public
domain. It carries no licence conditions.

| | |
| --- | --- |
| Source file | `FoodData_Central_sr_legacy_food_csv_2018-04.zip` |
| Source SHA-256 | `b80817294b8850530aaedf2e515c02593b1824f763a0ff356e5c2081643e6fd0` |
| Downloaded | 29 Dec 2026 |
| Rows in the source | 7,793 |
| Rows kept | 1,577 |
| Columns kept | `fdc_id`, `category`, `description` |

## Why it is a subset

The source names real brands inside its descriptions, in roughly a thousand rows.
This repository holds no real company, so `build-snapshot.py` keeps thirteen commodity
categories and drops every row that looks branded, cooked or prepared, or too
specific to read as a catalogue line. What is left is generic produce: "Oil, coconut",
"Fish, halibut, Greenland, raw", "Spices, cardamom".

The filter is a set of patterns, not a guarantee. The file is small enough to read, and
it should be read again whenever it is rebuilt.

## Rebuilding it

The generator never downloads anything. It reads this file, so it runs with no network
and gives the same output every time. To rebuild the snapshot from a fresh download,
extract the archive into its own empty directory and run, from outside that directory:

```bash
python3 -I build-snapshot.py <extracted directory> usda-sr-legacy.csv
```

## What the generator adds

Brands, pack sizes, prices, codes and everything about clients and orders are invented
by the generator. Nothing in this file says who makes or sells a product.
