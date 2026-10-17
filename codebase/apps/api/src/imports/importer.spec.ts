import { describe, expect, it } from "vitest";
import { addressesImporter } from "./kinds/addresses.importer.js";
import { approvedImporter } from "./kinds/approved.importer.js";
import { clientsImporter } from "./kinds/clients.importer.js";
import { ordersImporter } from "./kinds/orders.importer.js";
import { productsImporter } from "./kinds/products.importer.js";

const IMPORTERS = {
  products: productsImporter,
  clients: clientsImporter,
  addresses: addressesImporter,
  approvedProducts: approvedImporter,
  orders: ordersImporter,
};

/**
 * "Download skipped rows" writes `Object.keys(columns)` under
 * `template.header`, position by position — it is the only way back from a
 * field name to the column it came from. That is an implicit coupling
 * between two literals in the same file, so it is pinned here rather than
 * left to be noticed when a downloaded file comes out with the Area under
 * "Phone".
 */
describe("every importer", () => {
  for (const [kind, importer] of Object.entries(IMPORTERS)) {
    describe(kind, () => {
      it("has one template column per field, in the same order", () => {
        expect(importer.template.header).toHaveLength(
          Object.keys(importer.columns).length,
        );
      });

      it("names each column with a spelling that field accepts", () => {
        const fields = Object.keys(importer.columns);

        for (const [index, heading] of importer.template.header.entries()) {
          const aliases = importer.columns[fields[index]!]!;
          expect(
            aliases.map((alias) => alias.toLowerCase()),
            `${kind}: "${heading}" should be one of ${fields[index]}'s spellings`,
          ).toContain(heading.toLowerCase());
        }
      });

      it("gives the template two example rows, each a full row", () => {
        expect(importer.template.examples).toHaveLength(2);

        for (const example of importer.template.examples) {
          expect(example).toHaveLength(importer.template.header.length);
        }
      });

      it("requires only fields it declares", () => {
        for (const field of importer.required) {
          expect(Object.keys(importer.columns)).toContain(field);
        }
      });
    });
  }
});
