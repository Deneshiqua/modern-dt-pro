import { Portal } from "@headlessui/react";
import { CheckIcon, ChevronLeftIcon, ChevronRightIcon } from "@heroicons/react/24/outline";
import clsx from "clsx";
import { useEffect, useLayoutEffect, useRef, useState, type KeyboardEvent } from "react";

import type { DataTableContextMenuItem } from "../types";

export type { DataTableContextMenuItem };

type MenuEntry = Extract<DataTableContextMenuItem, { label: string }>;

const isEntry = (item: DataTableContextMenuItem): item is MenuEntry => item.type !== "separator";

/** Arka arkaya, bastaki ve sondaki ayiricilari temizler. */
function tidy(items: DataTableContextMenuItem[]) {
  const result: DataTableContextMenuItem[] = [];
  for (const item of items) {
    if (!isEntry(item) && (result.length === 0 || !isEntry(result[result.length - 1]))) continue;
    result.push(item);
  }
  while (result.length > 0 && !isEntry(result[result.length - 1])) result.pop();
  return result;
}

/** Imlec konumunda acilan baglam menusu; disari tiklama, Escape, kaydirma veya pencere boyutu degisince kapanir. */
export function ContextMenu({
  x,
  y,
  items,
  onClose,
  ariaLabel,
}: {
  x: number;
  y: number;
  items: DataTableContextMenuItem[];
  onClose: () => void;
  ariaLabel?: string;
}) {
  const menuRef = useRef<HTMLDivElement>(null);
  const [position, setPosition] = useState({ left: x, top: y });
  const [submenu, setSubmenu] = useState<MenuEntry | null>(null);
  const visibleItems = tidy(submenu?.items ?? items);
  const hasChecks = visibleItems.some((item) => isEntry(item) && item.checked !== undefined);

  useLayoutEffect(() => {
    const menu = menuRef.current;
    if (!menu) return;
    const { width, height } = menu.getBoundingClientRect();
    setPosition({
      left: Math.max(8, Math.min(x, window.innerWidth - width - 8)),
      top: Math.max(8, Math.min(y, window.innerHeight - height - 8)),
    });
    menu.querySelector<HTMLButtonElement>("button:not(:disabled)")?.focus();
  }, [x, y, submenu]);

  useEffect(() => {
    const onPointerDown = (event: PointerEvent) => {
      if (!menuRef.current?.contains(event.target as Node)) onClose();
    };
    const onKey = (event: globalThis.KeyboardEvent) => {
      if (event.key === "Escape") {
        event.stopPropagation();
        onClose();
      }
    };
    // Alt menu listesinin kendi kaydirmasi menuyu kapatmaz
    const onScroll = (event: Event) => {
      if (!menuRef.current?.contains(event.target as Node)) onClose();
    };
    document.addEventListener("pointerdown", onPointerDown, true);
    document.addEventListener("keydown", onKey, true);
    window.addEventListener("scroll", onScroll, true);
    window.addEventListener("resize", onClose);
    return () => {
      document.removeEventListener("pointerdown", onPointerDown, true);
      document.removeEventListener("keydown", onKey, true);
      window.removeEventListener("scroll", onScroll, true);
      window.removeEventListener("resize", onClose);
    };
  }, [onClose]);

  /** Ok tuslariyla odak gezintisi; sag ok alt menuyu acar, sol ok geri doner. */
  const handleKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    const buttons = Array.from(
      menuRef.current?.querySelectorAll<HTMLButtonElement>("button:not(:disabled)") ?? [],
    );
    const index = buttons.indexOf(document.activeElement as HTMLButtonElement);
    if (event.key === "ArrowDown" || event.key === "ArrowUp") {
      event.preventDefault();
      const step = event.key === "ArrowDown" ? 1 : -1;
      buttons[(index + step + buttons.length) % buttons.length]?.focus();
    } else if (event.key === "Home" || event.key === "End") {
      event.preventDefault();
      buttons[event.key === "Home" ? 0 : buttons.length - 1]?.focus();
    } else if (event.key === "ArrowRight" && buttons[index]?.getAttribute("aria-haspopup")) {
      event.preventDefault();
      buttons[index].click();
    } else if (event.key === "ArrowLeft" && submenu) {
      event.preventDefault();
      setSubmenu(null);
    } else if (event.key === "Tab") {
      event.preventDefault();
      onClose();
    }
  };

  return (
    <Portal>
      <div
        ref={menuRef}
        role="menu"
        aria-label={submenu?.label ?? ariaLabel}
        className="dtp dark:border-dark-500 dark:bg-dark-750 fixed z-[300] max-w-80 min-w-44 rounded-md border border-gray-200 bg-white py-1 shadow-lg"
        style={position}
        onContextMenu={(event) => event.preventDefault()}
        onKeyDown={handleKeyDown}
      >
        {submenu ? (
          <button
            type="button"
            role="menuitem"
            onClick={() => setSubmenu(null)}
            className="dark:text-dark-300 dark:hover:bg-dark-600 dark:focus:bg-dark-600 dark:border-dark-500 mb-1 flex w-full items-center gap-2 border-b border-gray-200 px-3 py-1.5 text-left text-xs font-medium text-gray-500 outline-hidden hover:bg-gray-100 focus:bg-gray-100"
          >
            <ChevronLeftIcon className="size-4" />
            {submenu.label}
          </button>
        ) : null}
        <div className={clsx(submenu && "max-h-72 overflow-y-auto")}>
          {visibleItems.map((item, index) => {
            if (!isEntry(item)) {
              return (
                <div
                  key={item.key ?? `separator-${index}`}
                  role="separator"
                  className="dark:bg-dark-500 my-1 h-px bg-gray-200"
                />
              );
            }
            return (
              <button
                key={item.key ?? item.label}
                type="button"
                disabled={item.disabled}
                role={item.checked === undefined ? "menuitem" : "menuitemradio"}
                aria-checked={item.checked}
                aria-haspopup={item.items ? "menu" : undefined}
                onClick={() => {
                  if (item.items) {
                    setSubmenu(item);
                    return;
                  }
                  onClose();
                  item.onSelect?.();
                }}
                className={clsx(
                  "dark:hover:bg-dark-600 dark:focus:bg-dark-600 flex w-full items-center gap-2 px-3 py-1.5 text-left text-sm outline-hidden hover:bg-gray-100 focus:bg-gray-100 disabled:pointer-events-none disabled:opacity-45",
                  item.danger
                    ? "text-red-600 dark:text-red-400"
                    : "dark:text-dark-100 text-gray-700",
                )}
              >
                {hasChecks && !item.icon ? (
                  <CheckIcon className={clsx("size-4 shrink-0", !item.checked && "invisible")} />
                ) : (
                  <span className="contents [&>svg]:size-4 [&>svg]:shrink-0">{item.icon}</span>
                )}
                <span className="min-w-0 flex-1 truncate">{item.label}</span>
                {item.shortcut ? (
                  <span className="dark:text-dark-400 shrink-0 pl-3 text-xs text-gray-400">{item.shortcut}</span>
                ) : null}
                {item.icon && item.checked ? (
                  <CheckIcon className="text-primary-600 dark:text-primary-400 size-4 shrink-0" />
                ) : null}
                {item.items ? <ChevronRightIcon className="size-4 shrink-0 text-gray-400" /> : null}
              </button>
            );
          })}
        </div>
      </div>
    </Portal>
  );
}
