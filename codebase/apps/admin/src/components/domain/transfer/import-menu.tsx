"use client";

import { UploadIcon } from "@/components/icons";
import { Menu, MenuLink, MenuNote, MenuSection } from "@/components/ui/menu";

/**
 * The Import button, when a screen has more than one thing to import.
 *
 * The Clients screen is the reason this exists: the spec hangs clients,
 * delivery addresses, approved prices and Acme's own price sheet off it, and
 * four buttons in a toolbar is not a toolbar. A screen with one import gets
 * a plain button instead — see TransferBar.
 */
export function ImportMenu({
  options,
}: {
  options: { href: string; title: string; does: string }[];
}) {
  return (
    <Menu label="Import" icon={<UploadIcon size={15} />}>
      <MenuSection label="What are you importing?">
        {options.map((option) => (
          <MenuLink key={option.href} href={option.href} hint={option.does}>
            {option.title}
          </MenuLink>
        ))}
      </MenuSection>

      <MenuNote>Nothing is saved until you have seen the preview.</MenuNote>
    </Menu>
  );
}
