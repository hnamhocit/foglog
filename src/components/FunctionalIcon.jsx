const marks = {
  aura: <><path d="M5 24s6.5-10 19-10 19 10 19 10-6.5 10-19 10S5 24 5 24Z"/><circle cx="24" cy="24" r="5"/><path d="M24 4v4M8.7 8.7l2.8 2.8m25-2.8-2.8 2.8M4 24h4m32 0h4"/></>,
  generator: <><path d="M11 8h26v32H11zM16 13h16v8H16zM16 27h5m6 0h5M16 33h5m6 0h5"/><path d="m23 23-3 6h5l-1 6 5-8h-5l2-4"/><path d="M17 4v4m14-4v4"/></>,
  pursuit: <><path d="M8 39 13 9l7 12 5-14 5 15 8-12 2 29"/><path d="m12 30 7-5 5 4 6-6 7 5M17 39l2-6m10 6-2-6"/><path d="M5 44h38"/></>,
  stealth: <><path d="M5 24s6.5-10 19-10c4.2 0 7.7.9 10.6 2.3M43 24s-6.5 10-19 10c-4.2 0-7.7-.9-10.6-2.3"/><path d="m7 7 34 34M21 20a5 5 0 0 0 7 7M5 24l5-5m33 5-5 5"/><path d="M17 10 20 5m11 33 3 5"/></>,
  hex: <><path d="m24 4 15 9v18l-15 9L9 31V13L24 4Z"/><path d="m24 12 7 4v9l-7 5-7-5v-9l7-4Z"/><path d="M24 16v8l6 3M9 13l7 4m16 0 8-4M9 31l8-5m14 0 8 5"/></>,
  wound: <><path d="M24 42S7 32 7 19c0-6 4-10 10-10 3 0 6 2 7 5 2-3 5-5 8-5 6 0 10 4 10 10 0 13-18 23-18 23Z"/><path d="m17 26 5-6 4 7 5-6M24 14v5m-3-2h6"/></>,
  gate: <><path d="M7 41V9l17-5 17 5v32M14 41V14l10-3 10 3v27M7 19h7m20 0h7M7 29h7m20 0h7M24 11v30"/><path d="m20 21 4 3 4-3m-8 9 4 3 4-3"/></>,
  hook: <><path d="M24 5v21c0 8-5 13-12 13-5 0-8-3-8-7 0-3 2-5 5-5 2 0 4 2 4 4"/><path d="M24 5h8m-8 6h8m-8 6h7M19 5l5-3 5 3"/><path d="M5 43h28"/></>,
  inventory: <><path d="M8 10h32v29H8zM13 6h22v4M14 16h20v17H14z"/><path d="m21 22 3-3 3 3v7h-6v-7Z"/><path d="M4 17h4m32 0h4"/></>,
  mobility: <><path d="M8 33 21 20m0 0H11m10 0v10M40 15 27 28m0 0h10m-10 0V18"/><path d="M7 41h13m8-34h13M6 13l4-4m28 30 4-4"/><circle cx="24" cy="24" r="19"/></>,
  signal: <><path d="M6 26h7l4-12 7 22 6-17 4 7h8"/><path d="M10 8c-4 4-6 9-6 16m34-16c4 4 6 9 6 16M15 12c-3 3-4 7-4 12m26-12c3 3 4 7 4 12"/></>,
  totem: <><path d="M24 5 9 17l15 8 15-8L24 5ZM9 25l15 8 15-8M9 33l15 8 15-8"/><path d="M24 5v36M16 12l16 10m0-10L16 22"/></>,
  mechanism: <><path d="m20 5 2-3h4l2 3 4 1 3-1 3 3-1 4 2 3 3 2v4l-3 2-1 4 1 3-3 3-4-1-3 2-2 3h-4l-2-3-4-1-3 1-3-3 1-4-2-3-3-2v-4l3-2 1-4-1-3 3-3 4 1 3-2 2-3Z"/><circle cx="24" cy="22" r="7"/><path d="M24 15v7l5 3"/></>,
  blood: <><path d="M24 4S12 18 12 27a12 12 0 0 0 24 0C36 18 24 4 24 4Z"/><path d="M17 29c1 4 4 6 8 6m4-15-3 5 4 2-4 5"/></>,
  cloak: <><path d="M24 5 9 12l4 8-4 5 5 4-3 8h26l-3-8 5-4-4-5 4-8-15-7Z"/><path d="m17 18 7 5 7-5m-7 5v14m-9-17-5 2m24-2 5 2"/></>,
  bell: <><path d="M11 32c4-3 4-7 4-13a9 9 0 0 1 18 0c0 6 0 10 4 13H11Z"/><path d="M21 36a4 4 0 0 0 8 0M24 7V3m-13 8-4-3m30 3 4-3M9 39h30"/></>,
  claw: <><path d="M10 41 14 8l7 18 4-22 5 22 8-17 1 32"/><path d="M7 41h34M16 33l5-5m7 5 5-5"/></>
};

export default function FunctionalIcon({ name }) {
  return <svg className="functional-icon-vector" viewBox="0 0 48 48" aria-hidden="true" focusable="false">{marks[name] || marks.mechanism}</svg>;
}
