  import mermaid from "https://cdn.jsdelivr.net/npm/mermaid@10/+esm";
  mermaid.initialize({ startOnLoad: true, theme: "neutral", themeVariables: {
    primaryColor: "var(--color-paper)", primaryTextColor: "var(--color-neutral-900)", primaryBorderColor: "#6366f1",
    lineColor: "#6366f1", secondaryColor: "var(--color-neutral-100)", tertiaryColor: "var(--color-paper)",
    fontSize: "13px", fontFamily: "'JetBrains Mono', ui-monospace, monospace",
  } });
  window.mermaid = mermaid;
