import { useMemo, useState } from "react";

export type MetadataSection = {
  key: string;
  label: string;
  value: unknown;
};

type SerializedValue =
  | string
  | number
  | boolean
  | null
  | SerializedValue[]
  | { [key: string]: SerializedValue };

function isReactElement(
  value: object,
): value is { type?: unknown; $$typeof?: symbol } {
  return (
    (value as { $$typeof?: unknown }).$$typeof === Symbol.for("react.element")
  );
}

/**
 * Serialize live PageModel configuration for display:
 * functions become readable markers, React elements become tags, and cycles are guarded.
 */
export function serializeForDisplay(
  value: unknown,
  seen = new WeakSet<object>(),
  keyHint?: string,
): SerializedValue {
  if (typeof value === "function") {
    // Production minification shortens function names (e.g. fetchLedger -> Dct).
    // Prefer the property name as a stable, readable marker in that case.
    const rawName = value.name || "";
    const readableName =
      rawName.length >= 4 ? rawName : keyHint || rawName || "anonymous";
    return `ƒ ${readableName}()`;
  }
  if (typeof value === "undefined") return "[undefined]";
  if (typeof value === "symbol") return `[${String(value)}]`;
  if (typeof value !== "object" || value === null)
    return value as SerializedValue;
  if (isReactElement(value)) {
    const type = value.type as
      | { displayName?: string; name?: string }
      | string
      | undefined;
    const name =
      typeof type === "string"
        ? type
        : type?.displayName || type?.name || "Component";
    return `<${name} />`;
  }
  if (seen.has(value)) return "[Circular]";
  seen.add(value);
  let result: SerializedValue;
  if (Array.isArray(value)) {
    result = value.map((item) => serializeForDisplay(item, seen, keyHint));
  } else {
    const output: Record<string, SerializedValue> = {};
    Object.entries(value).forEach(([key, entry]) => {
      if (key === "key" && typeof entry === "string") return;
      output[key] = serializeForDisplay(entry, seen, key);
    });
    result = output;
  }
  seen.delete(value);
  return result;
}

function escapeHtml(text: string) {
  return text
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;");
}

function highlightJson(text: string) {
  const escaped = escapeHtml(text);
  return escaped.replace(
    /("(?:\\.|[^"\\])*")(\s*:)?|\b(-?\d+(?:\.\d+)?)\b|\b(true|false|null)\b/g,
    (match, str, colon, num, bool) => {
      if (str) {
        if (colon) return `<span class="meta-key">${str}</span>${colon}`;
        const colored = str.replace(
          /ƒ ([A-Za-z_$][\w$]*\(\))/g,
          '<span class="meta-fn">ƒ $1</span>',
        );
        return `<span class="meta-str">${colored}</span>`;
      }
      if (num) return `<span class="meta-num">${num}</span>`;
      if (bool) return `<span class="meta-bool">${bool}</span>`;
      return match;
    },
  );
}

export default function MetadataPanel({
  sections,
}: {
  sections: MetadataSection[];
}) {
  const [activeKey, setActiveKey] = useState(sections[0]?.key);
  const active =
    sections.find((section) => section.key === activeKey) || sections[0];
  const text = useMemo(
    () => JSON.stringify(serializeForDisplay(active?.value), null, 2) || "{}",
    [active],
  );
  const html = useMemo(() => highlightJson(text), [text]);

  return (
    <aside className="meta-panel" aria-label="页面元数据">
      <div className="meta-head">
        <div className="meta-eyebrow">PAGE META · LIVE FROM CONFIG</div>
        <div className="meta-title">页面元数据</div>
        <p className="meta-hint">
          由左侧 Demo 正在使用的 PageModel 直接序列化；函数显示为{" "}
          <code>ƒ 函数名()</code>，ReactNode 显示为{" "}
          <code>&lt;Component /&gt;</code>。
        </p>
        <div className="meta-tabs" role="tablist" aria-label="元数据视图">
          {sections.map((section) => (
            <button
              key={section.key}
              type="button"
              role="tab"
              aria-selected={activeKey === section.key}
              className={activeKey === section.key ? "active" : ""}
              onClick={() => setActiveKey(section.key)}
            >
              {section.label}
            </button>
          ))}
        </div>
      </div>
      <div className="meta-body">
        <div className="meta-meta-row">
          <span>{active?.label}</span>
          <span>
            {text.split("\n").length} lines · {text.length} chars
          </span>
        </div>
        <pre
          className="meta-code"
          tabIndex={0}
          dangerouslySetInnerHTML={{ __html: html }}
        />
      </div>
    </aside>
  );
}
