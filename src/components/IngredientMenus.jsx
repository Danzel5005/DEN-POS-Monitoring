import { useEffect, useRef } from "react";

/**
 * Nama menu yang memakai satu bahan, A-Z. `null` bila POS belum mengirimnya
 * (versi lama): itu berbeda dari bahan yang memang belum dipakai.
 */
export function menusUsing(ingredient, items) {
  if (!Array.isArray(ingredient?.used_in)) return null;
  const ids = new Set(ingredient.used_in);
  return items.filter((item) => item.item_type === "menu" && ids.has(item.item_id))
    .map((item) => item.name).sort((a, b) => a.localeCompare(b, "id-ID"));
}

/** Permintaan yang boleh tampil; bahan baku ikut hilang saat fiturnya mati di POS. */
export const visibleEvents = (events, ingredientsEnabled) =>
  ingredientsEnabled ? events : events.filter((event) => event.item_type === "menu");

export default function IngredientMenus({ ingredient, items, onClose }) {
  const closeButton = useRef(null);
  useEffect(() => {
    const opener = document.activeElement;
    closeButton.current?.focus();
    return () => opener?.focus?.();
  }, []);
  const menus = menusUsing(ingredient, items);

  return (
    <div className="stock-modal-backdrop" onMouseDown={(event) => { if (event.target === event.currentTarget) onClose(); }}
      onKeyDown={(event) => { if (event.key === "Escape") onClose(); }}>
      <section className="stock-modal stock-usage-modal" role="dialog" aria-modal="true" aria-labelledby="stock-usage-title">
        <header className="stock-modal-header">
          <div><p>Bahan Baku</p><h2 id="stock-usage-title">{ingredient.name}</h2></div>
          <button type="button" className="stock-quiet-button" ref={closeButton} onClick={onClose} aria-label="Tutup">×</button>
        </header>
        {menus === null ? <p className="stock-modal-hint">Perbarui DEN POS di komputer kasir untuk melihat daftar menu.</p>
          : !menus.length ? <p className="stock-modal-hint">Belum dipakai di menu mana pun.</p>
            : <>
              <p className="stock-modal-hint">Dipakai di {menus.length} menu:</p>
              <ul className="stock-usage-list">{menus.map((name, index) => <li key={`${name}:${index}`}>{name}</li>)}</ul>
            </>}
      </section>
    </div>
  );
}
