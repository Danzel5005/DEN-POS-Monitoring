import { describe, expect, it } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";
import React from "react";
import IngredientMenus, { menusUsing, visibleEvents } from "./IngredientMenus.jsx";

globalThis.React = React;
const items = [
  { item_type: "menu", item_id: "m2", name: "Nasi Goreng" },
  { item_type: "menu", item_id: "m1", name: "Ayam Geprek" },
  { item_type: "menu", item_id: "m3", name: "Es Teh" },
  { item_type: "ingredient", item_id: "m2", name: "Beras" }, // ID sama, jenis lain
];
const html = (used_in) => renderToStaticMarkup(<IngredientMenus ingredient={{ name: "Beras", used_in }} items={items} onClose={() => {}} />);

describe("bahan baku dipakai di menu mana", () => {
  it("menampilkan nama menu A-Z dan melewati menu yang sudah tidak ada", () => {
    expect(menusUsing({ used_in: ["m2", "m1", "hapus"] }, items)).toEqual(["Ayam Geprek", "Nasi Goreng"]);
    const markup = html(["m2", "m1"]);
    expect(markup).toContain("Dipakai di 2 menu:");
    expect(markup).not.toContain("Es Teh");
  });

  it("membedakan belum dipakai dari POS versi lama", () => {
    expect(html([])).toContain("Belum dipakai di menu mana pun.");
    expect(html(null)).toContain("Perbarui DEN POS di komputer kasir");
    expect(html(undefined)).toContain("Perbarui DEN POS di komputer kasir");
  });

  it("riwayat bahan baku hilang saat fitur mati dan kembali saat menyala", () => {
    const events = [{ id: 1, item_type: "menu" }, { id: 2, item_type: "ingredient" }];
    expect(visibleEvents(events, false).map((event) => event.id)).toEqual([1]);
    expect(visibleEvents(events, true)).toHaveLength(2);
  });
});
