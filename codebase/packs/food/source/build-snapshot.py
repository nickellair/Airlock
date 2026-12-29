"""Builds the curated product snapshot for the food pack.

Usage:  python3 -I build-snapshot.py <dir holding food.csv and food_category.csv> <output.csv>

The input is USDA FoodData Central, SR Legacy (April 2018), which is in the
public domain. The raw set names real brands inside its descriptions, so this
keeps commodity categories only and drops any row that looks branded, cooked
or prepared, or too specific to read as a catalogue line. What is left is
generic produce with no company attached. See SOURCE.md.

Standard library only. Run it with -I, from outside the downloaded directory.
"""

import csv
import re
import sys

KEEP = {
    "Poultry Products",
    "Beef Products",
    "Lamb, Veal, and Game Products",
    "Finfish and Shellfish Products",
    "Vegetables and Vegetable Products",
    "Fats and Oils",
    "Cereal Grains and Pasta",
    "Spices and Herbs",
    "Legumes and Legume Products",
    "Nut and Seed Products",
    "Dairy and Egg Products",
    "Fruits and Fruit Juices",
    "Soups, Sauces, and Gravies",
}

# Cooked or prepared states, grading and programme notes: not catalogue lines.
NOT_A_CATALOGUE_LINE = re.compile(
    r"\b(cooked|roasted|braised|broiled|grilled|fried|stewed|boiled|baked|simmered"
    r"|heated|prepared|microwaved|steamed|pan-|rotisserie|reconstituted|drained"
    r"|toasted|batter|breaded|with salt|without salt|USDA|Commodity|NFS|imported"
    r"|separable|trimmed to|choice|select|all grades|fast food|restaurant"
    r"|home recipe|babyfood|infant|\d+% )",
    re.I,
)

# A run of capitals, a possessive, a bracket or a trademark sign marks a brand.
LOOKS_BRANDED = re.compile(r"[A-Z]{3,}|[A-Za-z]'s\b|\(|®|™")


def main(source_dir: str, output: str) -> None:
    with open(f"{source_dir}/food_category.csv", encoding="utf-8") as handle:
        categories = {row["id"]: row["description"] for row in csv.DictReader(handle)}

    kept = []
    with open(f"{source_dir}/food.csv", encoding="utf-8") as handle:
        for row in csv.DictReader(handle):
            category = categories.get(row["food_category_id"])
            description = " ".join(row["description"].split())
            if category not in KEEP:
                continue
            if NOT_A_CATALOGUE_LINE.search(description) or LOOKS_BRANDED.search(description):
                continue
            if len(description) > 70 or description.count(",") > 4:
                continue
            kept.append((int(row["fdc_id"]), category, description))

    kept.sort()
    with open(output, "w", encoding="utf-8", newline="") as handle:
        writer = csv.writer(handle, lineterminator="\n")
        writer.writerow(["fdc_id", "category", "description"])
        writer.writerows(kept)
    print(f"{len(kept)} rows written to {output}")


if __name__ == "__main__":
    main(sys.argv[1], sys.argv[2])
