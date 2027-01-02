"use client";

import {
  Children,
  cloneElement,
  isValidElement,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  type ReactElement,
  type ReactNode,
} from "react";

type SortDir = "asc" | "desc";

const NON_SORTABLE_HEADER =
  /^(aksi|tindakan|formulir|pengaturan jadwal|action|actions)?$/i;

const collator = new Intl.Collator("id", {
  numeric: true,
  sensitivity: "base",
});

function extractText(node: ReactNode): string {
  if (node == null || typeof node === "boolean") return "";
  if (typeof node === "string" || typeof node === "number") {
    return String(node).trim();
  }
  if (Array.isArray(node)) {
    return node.map(extractText).filter(Boolean).join(" ").trim();
  }
  if (isValidElement(node)) {
    const props = node.props as Record<string, unknown>;
    if (node.type === "input") {
      if (props.type === "checkbox" || props.type === "radio") {
        return props.checked || props.defaultChecked ? "1" : "0";
      }
      if (typeof props.defaultValue === "string" || typeof props.value === "string") {
        return String(props.value ?? props.defaultValue ?? "").trim();
      }
    }
    const fromChildren = extractText(props.children as ReactNode);
    if (fromChildren) return fromChildren;
    if (typeof props.value === "string" || typeof props.value === "number") {
      return String(props.value).trim();
    }
    if (typeof props.label === "string") {
      return props.label.trim();
    }
  }
  return "";
}

function parseSortableNumber(raw: string): number | null {
  const cleaned = raw.trim();
  if (!cleaned) return null;
  // Match Rupiah ("Rp 250.000"), weights ("44.6 kg"), plain numbers ("-74", "#12")
  if (/^rp\.?\s*[\d.,]+$/i.test(cleaned)) {
    const num = Number(cleaned.replace(/[^\d]/g, ""));
    return Number.isFinite(num) ? num : null;
  }
  const match = cleaned.match(/^#?(-?\d+(?:[.,]\d+)?)\s*(?:kg|cm|atlet|partai)?$/i);
  if (match) {
    const num = Number(match[1].replace(",", "."));
    return Number.isFinite(num) ? num : null;
  }
  return null;
}

function compareValues(a: string, b: string): number {
  if (!a && !b) return 0;
  if (!a) return 1;
  if (!b) return -1;
  const na = parseSortableNumber(a);
  const nb = parseSortableNumber(b);
  if (na !== null && nb !== null) return na - nb;
  return collator.compare(a, b);
}

function flattenElements(nodes: ReactNode): ReactElement<Record<string, unknown>>[] {
  const out: ReactElement<Record<string, unknown>>[] = [];
  Children.forEach(nodes, (child) => {
    if (!isValidElement(child)) return;
    const props = child.props as Record<string, unknown>;
    if (typeof child.type === "symbol") {
      out.push(...flattenElements(props.children as ReactNode));
    } else {
      out.push(child as ReactElement<Record<string, unknown>>);
    }
  });
  return out;
}

function SortCarets({ dir }: { dir: SortDir | null }) {
  return (
    <span className="th-sort-carets" aria-hidden="true">
      <svg
        width="10"
        height="6"
        viewBox="0 0 10 6"
        className={dir === "asc" ? "caret-active" : "caret-idle"}
      >
        <path d="M5 0.5L9.2 5.5H0.8L5 0.5Z" fill="currentColor" />
      </svg>
      <svg
        width="10"
        height="6"
        viewBox="0 0 10 6"
        className={dir === "desc" ? "caret-active" : "caret-idle"}
      >
        <path d="M5 5.5L0.8 0.5H9.2L5 5.5Z" fill="currentColor" />
      </svg>
    </span>
  );
}

export function RecordTable({ children }: { children: ReactNode }) {
  const table = useRef<HTMLTableElement>(null);
  const [sort, setSort] = useState<{ col: number; dir: SortDir } | null>(null);

  useLayoutEffect(() => {
    const element = table.current;
    if (!element?.tHead) return;
    const headers = Array.from(
      element.tHead.rows[0]?.cells ?? [],
      (cell) => cell.textContent?.trim() ?? "",
    );
    for (const row of Array.from(element.rows)) {
      if (row.parentElement !== element.tBodies[0]) continue;
      for (const cell of Array.from(row.cells)) {
        cell.dataset.label = cell.colSpan === 1 ? headers[cell.cellIndex] : "";
      }
    }
  });

  const toggleSort = (col: number) => {
    setSort((prev) => {
      if (!prev || prev.col !== col) return { col, dir: "asc" };
      if (prev.dir === "asc") return { col, dir: "desc" };
      return null;
    });
  };

  const enhancedChildren = useMemo(() => {
    return Children.map(children, (section) => {
      if (!isValidElement(section)) return section;
      const sectionEl = section as ReactElement<Record<string, unknown>>;

      if (sectionEl.type === "thead") {
        const headRows = Children.map(
          sectionEl.props.children as ReactNode,
          (row, rowIdx) => {
            if (!isValidElement(row) || rowIdx !== 0) return row;
            const rowEl = row as ReactElement<Record<string, unknown>>;
            let colIndex = 0;
            const cells = Children.map(
              rowEl.props.children as ReactNode,
              (cell) => {
                if (!isValidElement(cell)) return cell;
                const cellEl = cell as ReactElement<Record<string, unknown>>;
                if (cellEl.type !== "th") return cell;
                const myCol = colIndex++;
                const label = extractText(cellEl.props.children as ReactNode);
                const colSpan = Number(cellEl.props.colSpan ?? 1);
                const sortable =
                  colSpan === 1 && !NON_SORTABLE_HEADER.test(label);
                if (!sortable) return cell;

                const activeDir = sort?.col === myCol ? sort.dir : null;
                return cloneElement(cellEl, {
                  "aria-sort":
                    activeDir === "asc"
                      ? "ascending"
                      : activeDir === "desc"
                        ? "descending"
                        : "none",
                  className: [cellEl.props.className, "th-sortable"]
                    .filter(Boolean)
                    .join(" "),
                  children: (
                    <button
                      type="button"
                      className="th-sort-btn"
                      onClick={() => toggleSort(myCol)}
                    >
                      <span className="th-sort-label">
                        {cellEl.props.children as ReactNode}
                      </span>
                      <SortCarets dir={activeDir} />
                    </button>
                  ),
                });
              },
            );
            return cloneElement(rowEl, {}, cells);
          },
        );
        return cloneElement(sectionEl, {}, headRows);
      }

      if (sectionEl.type === "tbody" && sort !== null) {
        const rows = flattenElements(sectionEl.props.children as ReactNode);
        const canSort =
          rows.length > 1 &&
          rows.every((r) => {
            const tds = flattenElements(r.props.children as ReactNode);
            return !tds.some((td) => Number(td.props.colSpan ?? 1) > 1);
          });
        if (!canSort) return section;

        const indexed = rows.map((rowEl, idx) => {
          const tds = flattenElements(rowEl.props.children as ReactNode);
          const targetCell = tds[sort.col];
          const text = targetCell
            ? extractText(targetCell.props.children as ReactNode)
            : "";
          return { rowEl, idx, text };
        });

        indexed.sort((a, b) => {
          const cmp = compareValues(a.text, b.text);
          if (cmp !== 0) return sort.dir === "asc" ? cmp : -cmp;
          return a.idx - b.idx;
        });

        return cloneElement(
          sectionEl,
          {},
          indexed.map((item) => item.rowEl),
        );
      }

      return section;
    });
  }, [children, sort]);

  return (
    <table ref={table} className="records">
      {enhancedChildren}
    </table>
  );
}
