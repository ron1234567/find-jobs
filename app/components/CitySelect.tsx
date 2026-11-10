'use client';

import { useId, useMemo, useRef, useState } from 'react';
import { CITIES, type City } from '@/lib/cities';

const matches = (city: City, query: string) => {
  const q = query.trim().toLowerCase().replace(/['’]/g, '');
  if (!q) return true;
  return [city.name, city.he, ...(city.aliases ?? [])].some((n) => n.toLowerCase().replace(/['’]/g, '').includes(q));
};

/** Searchable dropdown of Israeli cities. Type in English or Hebrew; empty means "any". */
export function CitySelect({
  label,
  value,
  onChange,
  placeholder = 'Any city',
}: {
  label: string;
  value: string;
  onChange: (city: string) => void;
  placeholder?: string;
}) {
  const id = useId();
  const listId = `${id}-list`;
  const [query, setQuery] = useState('');
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(0);
  const listRef = useRef<HTMLUListElement>(null);

  const options = useMemo(() => CITIES.filter((c) => matches(c, query)), [query]);
  const selected = CITIES.find((c) => c.name === value);

  function choose(city: City | undefined) {
    onChange(city?.name ?? '');
    setQuery('');
    setOpen(false);
  }

  function move(delta: number) {
    if (!open) return setOpen(true);
    const next = Math.max(0, Math.min(options.length - 1, active + delta));
    setActive(next);
    listRef.current?.children[next]?.scrollIntoView({ block: 'nearest' });
  }

  function onKeyDown(e: React.KeyboardEvent<HTMLInputElement>) {
    if (e.key === 'ArrowDown') {
      e.preventDefault();
      move(1);
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      move(-1);
    } else if (e.key === 'Enter' && open) {
      e.preventDefault();
      choose(options[active]);
    } else if (e.key === 'Escape') {
      setQuery('');
      setOpen(false);
    }
  }

  return (
    <div className="relative">
      <label htmlFor={id} className="text-sm font-medium">
        {label} <span className="font-normal text-neutral-500">(optional)</span>
      </label>
      <div className="relative mt-1">
        <input
          id={id}
          role="combobox"
          aria-expanded={open}
          aria-controls={listId}
          aria-autocomplete="list"
          aria-activedescendant={open && options[active] ? `${listId}-${active}` : undefined}
          autoComplete="off"
          value={open ? query : (selected?.name ?? '')}
          placeholder={selected ? selected.name : placeholder}
          onFocus={() => {
            setOpen(true);
            setActive(0);
          }}
          onBlur={() => {
            setOpen(false);
            setQuery('');
          }}
          onChange={(e) => {
            setQuery(e.target.value);
            setActive(0);
            setOpen(true);
          }}
          onKeyDown={onKeyDown}
          className="w-full rounded-lg border border-neutral-300 bg-transparent py-2 pl-3 pr-16 text-sm dark:border-neutral-700"
        />
        {selected && (
          <button
            type="button"
            aria-label={`Clear ${label}`}
            onMouseDown={(e) => e.preventDefault()}
            onClick={() => choose(undefined)}
            className="absolute right-8 top-1/2 -translate-y-1/2 px-1 text-neutral-400 hover:text-neutral-700 dark:hover:text-neutral-200"
          >
            ×
          </button>
        )}
        <span aria-hidden className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-xs text-neutral-400">
          ▾
        </span>
      </div>
      {open && (
        <ul
          id={listId}
          ref={listRef}
          role="listbox"
          className="absolute z-10 mt-1 max-h-60 w-full overflow-y-auto rounded-lg border border-neutral-200 bg-white py-1 text-sm shadow-lg dark:border-neutral-700 dark:bg-neutral-900"
        >
          {options.length === 0 && <li className="px-3 py-2 text-neutral-500">No matching city</li>}
          {options.map((city, i) => (
            <li
              key={city.name}
              id={`${listId}-${i}`}
              role="option"
              aria-selected={city.name === value}
              onMouseDown={(e) => e.preventDefault()}
              onClick={() => choose(city)}
              onMouseEnter={() => setActive(i)}
              className={`flex cursor-pointer justify-between gap-3 px-3 py-1.5 ${
                i === active ? 'bg-neutral-100 dark:bg-neutral-800' : ''
              } ${city.name === value ? 'font-medium' : ''}`}
            >
              <span>{city.name}</span>
              <span dir="rtl" className="text-neutral-500">
                {city.he}
              </span>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
