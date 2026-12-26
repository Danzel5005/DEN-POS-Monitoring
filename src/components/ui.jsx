import { useEffect, useRef, useState } from "react";

export function PageHead({ title, children, actions }) {
  return (
    <header className="page-head">
      <div>
        <h1>{title}</h1>
        {children && <p>{children}</p>}
      </div>
      {actions && <div className="actions">{actions}</div>}
    </header>
  );
}

// Tombol dengan menu kecil. Tutup lewat Escape, klik di luar, atau setelah memilih.
export function Menu({ label, buttonClass = "btn", children, ...buttonProps }) {
  const [open, setOpen] = useState(false);
  const ref = useRef(null);
  useEffect(() => {
    if (!open) return undefined;
    const outside = (e) => { if (!ref.current?.contains(e.target)) setOpen(false); };
    const escape = (e) => { if (e.key === "Escape") setOpen(false); };
    document.addEventListener("pointerdown", outside);
    document.addEventListener("keydown", escape);
    return () => {
      document.removeEventListener("pointerdown", outside);
      document.removeEventListener("keydown", escape);
    };
  }, [open]);
  return (
    <div className="relative" ref={ref}>
      <button type="button" className={buttonClass} aria-expanded={open} onClick={() => setOpen(!open)} {...buttonProps}>
        {label}
      </button>
      {open && <div className="menu" onClick={(e) => { if (e.target.closest("button")) setOpen(false); }}>{children}</div>}
    </div>
  );
}

export function LoadError({ message, onRetry }) {
  return (
    <div role="alert" className="notice notice-error">
      <strong className="block">Data gagal dimuat</strong>
      {message} <button type="button" className="link-btn" onClick={onRetry}>Coba lagi</button>
    </div>
  );
}
