"use client";

import { Menu } from "lucide-react";
import { usePathname, useSearchParams } from "next/navigation";
import { useRef, useState } from "react";

/**
 * The frame of the console in edition 2.0: the sidebar, the top bar and
 * the page. Everything in it is drawn on the server and handed in; this
 * part holds only whether the sidebar is open on a narrow screen. On a
 * wide screen the sidebar is always there and the button is not drawn.
 *
 * The sidebar closes when a link in it is followed, when the address
 * changes for any other reason, and on Escape, so it never stays over a
 * page it led to.
 */
export function ShellFrame({
  sidebar,
  crumbs,
  right,
  children,
}: {
  sidebar: React.ReactNode;
  crumbs: React.ReactNode;
  right: React.ReactNode;
  children: React.ReactNode;
}) {
  const [open, setOpen] = useState(false);
  const menu = useRef<HTMLButtonElement>(null);
  const here = `${usePathname()}?${useSearchParams().toString()}`;
  const [shownAt, setShownAt] = useState(here);
  if (shownAt !== here) {
    setShownAt(here);
    setOpen(false);
  }

  return (
    <div
      data-look="prototype"
      data-open={open ? "true" : "false"}
      className="wb-app"
      onKeyDown={(event) => {
        if (event.key === "Escape" && open) {
          setOpen(false);
          // Back to where the sidebar was opened from.
          menu.current?.focus();
        }
      }}
    >
      <aside
        id="console-sidebar"
        className="wb-side"
        onClick={(event) => {
          // A link to the page already shown changes no address.
          if ((event.target as HTMLElement).closest("a")) setOpen(false);
        }}
      >
        {sidebar}
      </aside>
      {open && (
        <button
          type="button"
          tabIndex={-1}
          aria-hidden="true"
          className="wb-scrim"
          onClick={() => setOpen(false)}
        />
      )}
      <div className="wb-mainwrap">
        <header className="wb-top">
          <button
            ref={menu}
            type="button"
            className="wb-menu"
            aria-label={open ? "Close navigation" : "Open navigation"}
            aria-expanded={open}
            aria-controls="console-sidebar"
            onClick={() => setOpen((was) => !was)}
          >
            <Menu aria-hidden="true" />
          </button>
          {crumbs}
          <div className="wb-topr">{right}</div>
        </header>
        <div className="wb-content">{children}</div>
      </div>
    </div>
  );
}
