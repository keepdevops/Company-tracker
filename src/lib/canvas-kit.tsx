import React, {
  Fragment,
  createContext,
  isValidElement,
  useContext,
  useEffect,
  useRef,
  useState,
  type CSSProperties,
  type ChangeEvent,
  type ReactNode,
} from "react";

export { Fragment, useState, useEffect };
export type { ChangeEvent, CSSProperties, ReactNode };

export type Tone = "neutral" | "info" | "success" | "warning" | "danger";

export type GrokTheme = {
  mode: "light" | "dark";
  font: {
    family: string;
    mono: string;
    label: { fontSize: number; lineHeight: string; fontWeight: number };
    body1: { fontSize: number; lineHeight: string };
    table: { fontSize: number; lineHeight: string };
    subtext: { fontSize: number; lineHeight: string };
  };
  weight: {
    regular: number;
    medium: number;
    semibold: number;
    bold: number;
  };
  radius: {
    sm: number;
    md: number;
    lg: number;
    full: number;
  };
  bg: {
    page: string;
    base: string;
    subtle: string;
    elevated: string;
  };
  border: {
    subtle: string;
    default: string;
    strong: string;
    focus: string;
  };
  text: {
    primary: string;
    secondary: string;
    onPrimary: string;
    accent: string;
    success: string;
    warning: string;
    danger: string;
  };
  fill: {
    primary: string;
    secondary: string;
    accentSubtle: string;
  };
  dataviz: {
    categorical: string[];
  };
};

const FONT_FAMILY =
  'Inter, -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, Helvetica, Arial, sans-serif';
const FONT_MONO =
  'ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, "Liberation Mono", monospace';

const LIGHT_THEME: GrokTheme = {
  mode: "light",
  font: {
    family: FONT_FAMILY,
    mono: FONT_MONO,
    label: { fontSize: 12, lineHeight: "1.35", fontWeight: 500 },
    body1: { fontSize: 14, lineHeight: "1.55" },
    table: { fontSize: 13, lineHeight: "1.45" },
    subtext: { fontSize: 12, lineHeight: "1.4" },
  },
  weight: { regular: 400, medium: 500, semibold: 600, bold: 700 },
  radius: { sm: 6, md: 8, lg: 12, full: 9999 },
  bg: {
    page: "#f8fafc",
    base: "#ffffff",
    subtle: "#f1f5f9",
    elevated: "#ffffff",
  },
  border: {
    subtle: "#e2e8f0",
    default: "#cbd5e1",
    strong: "#334155",
    focus: "#2563eb",
  },
  text: {
    primary: "#0f172a",
    secondary: "#475569",
    onPrimary: "#ffffff",
    accent: "#1d4ed8",
    success: "#15803d",
    warning: "#b45309",
    danger: "#b91c1c",
  },
  fill: {
    primary: "#0f172a",
    secondary: "#e2e8f0",
    accentSubtle: "#dbeafe",
  },
  dataviz: {
    categorical: ["#2563eb", "#0891b2", "#7c3aed", "#d97706", "#059669", "#dc2626"],
  },
};

const DARK_THEME: GrokTheme = {
  mode: "dark",
  font: {
    family: FONT_FAMILY,
    mono: FONT_MONO,
    label: { fontSize: 12, lineHeight: "1.35", fontWeight: 500 },
    body1: { fontSize: 14, lineHeight: "1.55" },
    table: { fontSize: 13, lineHeight: "1.45" },
    subtext: { fontSize: 12, lineHeight: "1.4" },
  },
  weight: { regular: 400, medium: 500, semibold: 600, bold: 700 },
  radius: { sm: 6, md: 8, lg: 12, full: 9999 },
  bg: {
    page: "#0b1120",
    base: "#111827",
    subtle: "#1e293b",
    elevated: "#1f2937",
  },
  border: {
    subtle: "#1f2937",
    default: "#334155",
    strong: "#cbd5e1",
    focus: "#60a5fa",
  },
  text: {
    primary: "#f1f5f9",
    secondary: "#94a3b8",
    onPrimary: "#0f172a",
    accent: "#60a5fa",
    success: "#4ade80",
    warning: "#fbbf24",
    danger: "#f87171",
  },
  fill: {
    primary: "#f8fafc",
    secondary: "#1e293b",
    accentSubtle: "#1e3a8a",
  },
  dataviz: {
    categorical: ["#60a5fa", "#22d3ee", "#a78bfa", "#fbbf24", "#34d399", "#f87171"],
  },
};

const THEME_KEY = "brets-search-hub-theme";
const HUB_STORE_KEY = "bret-job-search-hub-v1";

type ThemeContextValue = {
  theme: GrokTheme;
  toggleMode: () => void;
};

const ThemeContext = createContext<ThemeContextValue>({
  theme: LIGHT_THEME,
  toggleMode: () => {},
});

function detectInitialMode(): "light" | "dark" {
  try {
    const saved = window.localStorage.getItem(THEME_KEY);
    if (saved === "light" || saved === "dark") return saved;
  } catch {
    // ignore
  }
  if (typeof window !== "undefined" && window.matchMedia?.("(prefers-color-scheme: dark)").matches) {
    return "dark";
  }
  return "light";
}

export function ThemeProvider({ children }: { children: ReactNode }) {
  const [mode, setMode] = useState<"light" | "dark">(detectInitialMode);
  const theme = mode === "dark" ? DARK_THEME : LIGHT_THEME;

  useEffect(() => {
    document.documentElement.style.colorScheme = mode;
    document.body.style.background = theme.bg.page;
    document.body.style.color = theme.text.primary;
    document.body.style.fontFamily = theme.font.family;
  }, [mode, theme]);

  const toggleMode = () => {
    const next = mode === "dark" ? "light" : "dark";
    setMode(next);
    try {
      window.localStorage.setItem(THEME_KEY, next);
    } catch {
      // ignore
    }
  };

  return <ThemeContext.Provider value={{ theme, toggleMode }}>{children}</ThemeContext.Provider>;
}

export function useGrokTheme(): GrokTheme {
  return useContext(ThemeContext).theme;
}

function toneStyles(t: GrokTheme, tone: Tone = "neutral"): { bg: string; fg: string; border: string } {
  const dark = t.mode === "dark";
  switch (tone) {
    case "success":
      return {
        bg: dark ? "rgba(22, 163, 74, 0.16)" : "#dcfce7",
        fg: t.text.success,
        border: dark ? "rgba(74, 222, 128, 0.35)" : "#86efac",
      };
    case "warning":
      return {
        bg: dark ? "rgba(217, 119, 6, 0.16)" : "#fef3c7",
        fg: t.text.warning,
        border: dark ? "rgba(251, 191, 36, 0.35)" : "#fcd34d",
      };
    case "danger":
      return {
        bg: dark ? "rgba(220, 38, 38, 0.16)" : "#fee2e2",
        fg: t.text.danger,
        border: dark ? "rgba(248, 113, 113, 0.35)" : "#fca5a5",
      };
    case "info":
      return {
        bg: dark ? "rgba(37, 99, 235, 0.16)" : "#dbeafe",
        fg: t.text.accent,
        border: dark ? "rgba(96, 165, 250, 0.35)" : "#93c5fd",
      };
    default:
      return {
        bg: t.fill.secondary,
        fg: t.text.secondary,
        border: t.border.default,
      };
  }
}

export function Page(props: {
  title: string;
  summary?: string;
  width?: "narrow" | "default" | "wide";
  children: ReactNode;
}) {
  const { theme: t, toggleMode } = useContext(ThemeContext);
  const fileRef = useRef<HTMLInputElement>(null);
  const [backupNotice, setBackupNotice] = useState<string>("");

  const maxWidth = props.width === "narrow" ? 760 : props.width === "wide" ? 1320 : 980;

  const exportBackup = () => {
    try {
      const raw = window.localStorage.getItem(HUB_STORE_KEY) ?? "{}";
      const blob = new Blob([raw], { type: "application/json" });
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `brets-search-hub-backup-${new Date().toISOString().slice(0, 10)}.json`;
      a.click();
      URL.revokeObjectURL(url);
      setBackupNotice("Backup downloaded.");
      window.setTimeout(() => setBackupNotice(""), 3000);
    } catch {
      setBackupNotice("Could not export backup.");
    }
  };

  const importBackup = (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      try {
        const text = String(reader.result ?? "");
        const parsed = JSON.parse(text);
        if (!parsed || typeof parsed !== "object") throw new Error("Invalid backup");
        window.localStorage.setItem(HUB_STORE_KEY, JSON.stringify(parsed));
        window.location.reload();
      } catch {
        setBackupNotice("That file isn't a valid Hub JSON backup.");
      }
    };
    reader.readAsText(file);
    e.target.value = "";
  };

  return (
    <div style={{ minHeight: "100vh", background: t.bg.page, color: t.text.primary, fontFamily: t.font.family }}>
      <div style={{ maxWidth, margin: "0 auto", padding: "24px 20px 64px", display: "grid", gap: 18 }}>
        <header
          style={{
            display: "flex",
            flexWrap: "wrap",
            justifyContent: "space-between",
            alignItems: "flex-start",
            gap: 12,
            paddingBottom: 14,
            borderBottom: "1px solid " + t.border.subtle,
          }}
        >
          <div style={{ minWidth: 0, flex: "1 1 420px" }}>
            <h1 style={{ margin: 0, fontSize: 24, lineHeight: "1.25", fontWeight: t.weight.bold, color: t.text.primary }}>
              {props.title}
            </h1>
            {props.summary ? (
              <p style={{ margin: "6px 0 0", fontSize: t.font.body1.fontSize, lineHeight: t.font.body1.lineHeight, color: t.text.secondary }}>
                {props.summary}
              </p>
            ) : null}
          </div>
          <div style={{ display: "flex", flexWrap: "wrap", gap: 8, alignItems: "center" }}>
            {backupNotice ? (
              <span style={{ fontSize: t.font.subtext.fontSize, color: t.text.secondary }}>{backupNotice}</span>
            ) : null}
            <Button label="Export backup" variant="quiet" onClick={exportBackup} />
            <Button label="Import backup" variant="quiet" onClick={() => fileRef.current?.click()} />
            <input ref={fileRef} type="file" accept="application/json,.json" style={{ display: "none" }} onChange={importBackup} />
            <Button label={t.mode === "dark" ? "Light mode" : "Dark mode"} variant="quiet" onClick={toggleMode} />
          </div>
        </header>
        {props.children}
      </div>
    </div>
  );
}

export function Section(props: {
  heading: string;
  caption?: string;
  collapsible?: boolean;
  defaultOpen?: boolean;
  children: ReactNode;
}) {
  const t = useGrokTheme();
  const [open, setOpen] = useState(props.defaultOpen ?? true);

  const cardStyle: CSSProperties = {
    background: t.bg.base,
    border: "1px solid " + t.border.subtle,
    borderRadius: t.radius.lg,
    padding: "16px 18px",
    display: "grid",
    gap: 12,
  };

  if (props.collapsible) {
    return (
      <section style={cardStyle}>
        <button
          type="button"
          aria-expanded={open}
          onClick={() => setOpen((o) => !o)}
          style={{
            display: "flex",
            alignItems: "baseline",
            justifyContent: "space-between",
            gap: 12,
            width: "100%",
            background: "transparent",
            border: "none",
            padding: 0,
            cursor: "pointer",
            textAlign: "left",
            color: t.text.primary,
          }}
        >
          <span style={{ fontSize: 16, lineHeight: "1.35", fontWeight: t.weight.semibold }}>
            {(open ? "▾ " : "▸ ") + props.heading}
          </span>
        </button>
        {props.caption && open ? (
          <div style={{ fontSize: t.font.subtext.fontSize, lineHeight: t.font.subtext.lineHeight, color: t.text.secondary, marginTop: -6 }}>
            {props.caption}
          </div>
        ) : null}
        {open ? <div style={{ display: "grid", gap: 12 }}>{props.children}</div> : null}
      </section>
    );
  }

  return (
    <section style={cardStyle}>
      <div>
        <h2 style={{ margin: 0, fontSize: 16, lineHeight: "1.35", fontWeight: t.weight.semibold, color: t.text.primary }}>
          {props.heading}
        </h2>
        {props.caption ? (
          <div style={{ marginTop: 4, fontSize: t.font.subtext.fontSize, lineHeight: t.font.subtext.lineHeight, color: t.text.secondary }}>
            {props.caption}
          </div>
        ) : null}
      </div>
      <div style={{ display: "grid", gap: 12 }}>{props.children}</div>
    </section>
  );
}

export function Text(props: { children: ReactNode }) {
  const t = useGrokTheme();
  return (
    <p style={{ margin: 0, fontSize: t.font.body1.fontSize, lineHeight: t.font.body1.lineHeight, color: t.text.primary }}>
      {props.children}
    </p>
  );
}

export function Status(props: { tone?: Tone; children: ReactNode }) {
  const t = useGrokTheme();
  const s = toneStyles(t, props.tone ?? "neutral");
  return (
    <span
      style={{
        display: "inline-flex",
        alignItems: "center",
        padding: "2px 8px",
        borderRadius: t.radius.full,
        fontSize: t.font.subtext.fontSize,
        fontWeight: t.weight.medium,
        lineHeight: "1.35",
        background: s.bg,
        color: s.fg,
        border: "1px solid " + s.border,
        whiteSpace: "nowrap",
      }}
    >
      {props.children}
    </span>
  );
}

type TableCell = ReactNode | { text: string; tone?: Tone };

function isToneCell(cell: TableCell): cell is { text: string; tone?: Tone } {
  return (
    cell !== null &&
    typeof cell === "object" &&
    !Array.isArray(cell) &&
    !isValidElement(cell) &&
    "text" in cell
  );
}

export function Table(props: {
  columns: string[];
  align?: ("start" | "center" | "end")[];
  rows: TableCell[][];
}) {
  const t = useGrokTheme();
  const textAlignOf = (i: number): CSSProperties["textAlign"] => {
    const a = props.align?.[i];
    if (a === "end") return "right";
    if (a === "center") return "center";
    return "left";
  };

  return (
    <div style={{ width: "100%", overflowX: "auto" }}>
      <table style={{ width: "100%", borderCollapse: "collapse", fontFamily: t.font.family }}>
        <thead>
          <tr>
            {props.columns.map((c, i) => (
              <th
                key={i}
                style={{
                  padding: "8px 10px",
                  textAlign: textAlignOf(i),
                  fontSize: t.font.subtext.fontSize,
                  fontWeight: t.weight.medium,
                  color: t.text.secondary,
                  borderBottom: "1px solid " + t.border.default,
                  whiteSpace: "nowrap",
                }}
              >
                {c}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {props.rows.map((row, rIdx) => (
            <tr key={rIdx}>
              {row.map((cell, cIdx) => (
                <td
                  key={cIdx}
                  style={{
                    padding: "9px 10px",
                    textAlign: textAlignOf(cIdx),
                    verticalAlign: "top",
                    fontSize: t.font.table.fontSize,
                    lineHeight: t.font.table.lineHeight,
                    color: t.text.primary,
                    borderBottom: "1px solid " + t.border.subtle,
                  }}
                >
                  {isToneCell(cell) ? (
                    cell.tone ? <Status tone={cell.tone}>{cell.text}</Status> : cell.text
                  ) : (
                    cell
                  )}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

export function Rows(props: { rows: { lead?: string; title: ReactNode; detail?: ReactNode }[] }) {
  const t = useGrokTheme();
  return (
    <div style={{ display: "grid", gap: 0, borderTop: "1px solid " + t.border.subtle }}>
      {props.rows.map((row, i) => (
        <div
          key={i}
          style={{
            display: "flex",
            gap: 12,
            padding: "10px 2px",
            borderBottom: "1px solid " + t.border.subtle,
            alignItems: "flex-start",
          }}
        >
          {row.lead ? (
            <span
              style={{
                flex: "0 0 auto",
                minWidth: 24,
                height: 24,
                borderRadius: t.radius.full,
                background: t.fill.secondary,
                color: t.text.primary,
                fontSize: t.font.subtext.fontSize,
                fontWeight: t.weight.semibold,
                display: "inline-flex",
                alignItems: "center",
                justifyContent: "center",
                padding: "0 6px",
              }}
            >
              {row.lead}
            </span>
          ) : null}
          <div style={{ display: "grid", gap: 3, minWidth: 0 }}>
            <div style={{ fontSize: t.font.body1.fontSize, fontWeight: t.weight.semibold, color: t.text.primary }}>
              {row.title}
            </div>
            {row.detail ? (
              <div style={{ fontSize: t.font.body1.fontSize, lineHeight: t.font.body1.lineHeight, color: t.text.secondary }}>
                {row.detail}
              </div>
            ) : null}
          </div>
        </div>
      ))}
    </div>
  );
}

export function Callout(props: { lead?: string; tone?: Tone; children: ReactNode }) {
  const t = useGrokTheme();
  const s = toneStyles(t, props.tone ?? "info");
  return (
    <div
      style={{
        background: s.bg,
        border: "1px solid " + s.border,
        borderLeft: "4px solid " + s.fg,
        borderRadius: t.radius.md,
        padding: "12px 14px",
        display: "grid",
        gap: 6,
        fontSize: t.font.body1.fontSize,
        lineHeight: t.font.body1.lineHeight,
        color: t.text.primary,
      }}
    >
      {props.lead ? <div style={{ fontWeight: t.weight.semibold, color: s.fg }}>{props.lead}</div> : null}
      <div>{props.children}</div>
    </div>
  );
}

type ListItem = ReactNode | { text: ReactNode; items?: ListItem[] };

function isNestedItem(item: ListItem): item is { text: ReactNode; items?: ListItem[] } {
  return (
    item !== null &&
    typeof item === "object" &&
    !Array.isArray(item) &&
    !isValidElement(item) &&
    "text" in item
  );
}

function renderListItems(items: ListItem[]) {
  return items.map((item, i) => {
    if (isNestedItem(item)) {
      return (
        <li key={i} style={{ marginBottom: 4 }}>
          {item.text}
          {item.items && item.items.length > 0 ? (
            <ul style={{ margin: "4px 0 0", paddingLeft: 20 }}>{renderListItems(item.items)}</ul>
          ) : null}
        </li>
      );
    }
    return (
      <li key={i} style={{ marginBottom: 4 }}>
        {item}
      </li>
    );
  });
}

export function BulletList(props: { items: ListItem[] }) {
  const t = useGrokTheme();
  return (
    <ul
      style={{
        margin: 0,
        paddingLeft: 20,
        fontSize: t.font.body1.fontSize,
        lineHeight: t.font.body1.lineHeight,
        color: t.text.primary,
      }}
    >
      {renderListItems(props.items)}
    </ul>
  );
}

export function NumberedList(props: { items: ListItem[] }) {
  const t = useGrokTheme();
  return (
    <ol
      style={{
        margin: 0,
        paddingLeft: 22,
        fontSize: t.font.body1.fontSize,
        lineHeight: t.font.body1.lineHeight,
        color: t.text.primary,
      }}
    >
      {renderListItems(props.items)}
    </ol>
  );
}

export function CodeBlock(props: { language?: string; maxHeight?: number; children: string }) {
  const t = useGrokTheme();
  const [copied, setCopied] = useState(false);

  const copy = () => {
    if (navigator.clipboard?.writeText) {
      navigator.clipboard.writeText(props.children).then(() => {
        setCopied(true);
        window.setTimeout(() => setCopied(false), 1800);
      });
    }
  };

  return (
    <div
      style={{
        position: "relative",
        background: t.bg.subtle,
        border: "1px solid " + t.border.default,
        borderRadius: t.radius.md,
        overflow: "hidden",
      }}
    >
      <div
        style={{
          display: "flex",
          justifyContent: "space-between",
          alignItems: "center",
          padding: "4px 10px",
          borderBottom: "1px solid " + t.border.subtle,
          fontSize: t.font.subtext.fontSize,
          color: t.text.secondary,
        }}
      >
        <span>{props.language ?? "text"}</span>
        <button
          type="button"
          onClick={copy}
          style={{
            cursor: "pointer",
            background: "transparent",
            border: "none",
            color: t.text.accent,
            fontSize: t.font.subtext.fontSize,
            fontWeight: t.weight.medium,
            padding: "2px 4px",
          }}
        >
          {copied ? "Copied" : "Copy"}
        </button>
      </div>
      <pre
        style={{
          margin: 0,
          padding: "10px 12px",
          fontFamily: t.font.mono,
          fontSize: 12.5,
          lineHeight: "1.5",
          color: t.text.primary,
          overflow: "auto",
          whiteSpace: "pre-wrap",
          wordBreak: "break-word",
          maxHeight: props.maxHeight,
        }}
      >
        <code>{props.children}</code>
      </pre>
    </div>
  );
}

type SegmentedOption<T extends string> = T | { value: T; label: string; count?: number };

export function Segmented<T extends string = string>(props: {
  options: SegmentedOption<T>[];
  value: T;
  onChange: (value: T) => void;
}) {
  const t = useGrokTheme();
  return (
    <div
      role="tablist"
      style={{
        display: "inline-flex",
        flexWrap: "wrap",
        gap: 4,
        padding: 4,
        background: t.bg.subtle,
        border: "1px solid " + t.border.subtle,
        borderRadius: t.radius.md,
        width: "fit-content",
        maxWidth: "100%",
      }}
    >
      {props.options.map((opt) => {
        const value = typeof opt === "string" ? opt : opt.value;
        const label = typeof opt === "string" ? opt : opt.label;
        const count = typeof opt === "string" ? undefined : opt.count;
        const active = props.value === value;
        return (
          <button
            key={value}
            type="button"
            role="tab"
            aria-selected={active}
            onClick={() => props.onChange(value)}
            style={{
              cursor: "pointer",
              padding: "6px 12px",
              borderRadius: t.radius.sm,
              border: "1px solid " + (active ? t.border.default : "transparent"),
              background: active ? t.bg.base : "transparent",
              color: active ? t.text.primary : t.text.secondary,
              fontWeight: active ? t.weight.semibold : t.weight.medium,
              fontSize: t.font.table.fontSize,
              display: "inline-flex",
              alignItems: "center",
              gap: 6,
              boxShadow: active ? "0 1px 2px rgba(0, 0, 0, 0.06)" : "none",
            }}
          >
            <span>{label}</span>
            {typeof count === "number" ? (
              <span
                style={{
                  fontSize: 11,
                  padding: "1px 6px",
                  borderRadius: t.radius.full,
                  background: active ? t.fill.secondary : t.border.subtle,
                  color: t.text.secondary,
                  fontWeight: t.weight.semibold,
                }}
              >
                {count}
              </span>
            ) : null}
          </button>
        );
      })}
    </div>
  );
}

type SelectOption<T extends string> = T | { value: T; label: string };

export function Select<T extends string = string>(props: {
  label?: string;
  options: SelectOption<T>[];
  value: T;
  onChange: (value: T) => void;
}) {
  const t = useGrokTheme();
  const selectEl = (
    <select
      value={props.value}
      onChange={(e: ChangeEvent<HTMLSelectElement>) => props.onChange(e.target.value as T)}
      style={{
        fontFamily: t.font.family,
        fontSize: t.font.body1.fontSize,
        color: t.text.primary,
        background: t.bg.base,
        border: "1px solid " + t.border.default,
        borderRadius: t.radius.md,
        padding: "8px 10px",
        width: "100%",
        boxSizing: "border-box",
      }}
    >
      {props.options.map((opt) => {
        const value = typeof opt === "string" ? opt : opt.value;
        const label = typeof opt === "string" ? opt : opt.label;
        return (
          <option key={value} value={value}>
            {label}
          </option>
        );
      })}
    </select>
  );

  if (!props.label) return selectEl;
  return (
    <label style={{ display: "flex", flexDirection: "column", gap: 4, minWidth: 0 }}>
      <span style={{ ...t.font.label, color: t.text.secondary }}>{props.label}</span>
      {selectEl}
    </label>
  );
}

export function Input(props: {
  label?: string;
  type?: string;
  value: string;
  onChange: (value: string) => void;
  placeholder?: string;
}) {
  const t = useGrokTheme();
  const inputEl = (
    <input
      type={props.type ?? "text"}
      value={props.value}
      placeholder={props.placeholder}
      onChange={(e: ChangeEvent<HTMLInputElement>) => props.onChange(e.target.value)}
      style={{
        fontFamily: t.font.family,
        fontSize: t.font.body1.fontSize,
        color: t.text.primary,
        background: t.bg.base,
        border: "1px solid " + t.border.default,
        borderRadius: t.radius.md,
        padding: "8px 10px",
        width: "100%",
        boxSizing: "border-box",
      }}
    />
  );

  if (!props.label) return inputEl;
  return (
    <label style={{ display: "flex", flexDirection: "column", gap: 4, minWidth: 0 }}>
      <span style={{ ...t.font.label, color: t.text.secondary }}>{props.label}</span>
      {inputEl}
    </label>
  );
}

export function Button(props: {
  label: string;
  icon?: string;
  variant?: "primary" | "secondary" | "quiet";
  onClick?: () => void;
  disabled?: boolean;
}) {
  const t = useGrokTheme();
  const variant = props.variant ?? "secondary";
  const isPrimary = variant === "primary";
  const isQuiet = variant === "quiet";

  const style: CSSProperties = {
    cursor: props.disabled ? "not-allowed" : "pointer",
    opacity: props.disabled ? 0.5 : 1,
    display: "inline-flex",
    alignItems: "center",
    gap: 6,
    padding: isQuiet ? "5px 10px" : "7px 14px",
    borderRadius: t.radius.md,
    fontFamily: t.font.family,
    fontSize: t.font.table.fontSize,
    fontWeight: t.weight.medium,
    lineHeight: "1.3",
    whiteSpace: "nowrap",
    border: isPrimary
      ? "1px solid " + t.fill.primary
      : isQuiet
        ? "1px solid " + t.border.subtle
        : "1px solid " + t.border.default,
    background: isPrimary ? t.fill.primary : isQuiet ? "transparent" : t.bg.subtle,
    color: isPrimary ? t.text.onPrimary : t.text.primary,
  };

  return (
    <button type="button" onClick={props.onClick} disabled={props.disabled} style={style}>
      {props.icon === "plus" ? <span aria-hidden="true">+</span> : null}
      <span>{props.label}</span>
    </button>
  );
}

export function Bars(props: { bars: { label: string; value: number; display?: string }[] }) {
  const t = useGrokTheme();
  const max = Math.max(1, ...props.bars.map((b) => b.value));
  return (
    <div style={{ display: "grid", gap: 8 }}>
      {props.bars.map((b, i) => (
        <div
          key={b.label + i}
          style={{
            display: "grid",
            gridTemplateColumns: "minmax(120px, 28%) 1fr auto",
            alignItems: "center",
            gap: 10,
            fontSize: t.font.table.fontSize,
          }}
        >
          <span style={{ color: t.text.primary }}>{b.label}</span>
          <span
            style={{
              display: "block",
              height: 10,
              background: t.fill.secondary,
              borderRadius: t.radius.full,
              overflow: "hidden",
            }}
          >
            <span
              style={{
                display: "block",
                height: "100%",
                width: (100 * b.value) / max + "%",
                background: t.dataviz.categorical[0],
                borderRadius: t.radius.full,
              }}
            />
          </span>
          <span style={{ color: t.text.secondary, whiteSpace: "nowrap" }}>{b.display ?? String(b.value)}</span>
        </div>
      ))}
    </div>
  );
}
