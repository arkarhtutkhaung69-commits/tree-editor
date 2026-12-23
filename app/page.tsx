"use client";

import { PointerEvent as RPointerEvent, useEffect, useRef, useState } from "react";
import Inspector from "./Inspector";
import { H, W, autoLayout, colors, initialNodes, kinds, makeNode, parseTree, validate } from "./tree";
import { Kind, TreeNode } from "./types";

type Drag = { type: "pan" | "node" | "link"; id: string; x: number; y: number };
const btn = "rounded border border-slate-300 bg-white px-3 py-1.5 text-sm hover:bg-slate-50 active:scale-95 transition";
const start = { x: 0, y: 0, z: 1 };

export default function TreeEditor() {
  const [nodes, setNodes] = useState(initialNodes);
  const [selected, setSelected] = useState<string | null>(null);
  const [view, setView] = useState(start);
  const [grid, setGrid] = useState(true);
  const [query, setQuery] = useState("");
  const [issues, setIssues] = useState<string[] | null>(null);
  const [json, setJson] = useState<string | null>(null);
  const [error, setError] = useState("");
  const [link, setLink] = useState<{ from: string; x: number; y: number } | null>(null);
  const canvas = useRef<HTMLDivElement>(null);
  const drag = useRef<Drag | null>(null);
  const viewRef = useRef(view);
  useEffect(() => { viewRef.current = view; }, [view]);

  const toWorld = (cx: number, cy: number) => {
    const r = canvas.current!.getBoundingClientRect();
    const v = viewRef.current;
    return { x: (cx - r.left - v.x) / v.z, y: (cy - r.top - v.y) / v.z };
  };
  const update = (id: string, patch: Partial<TreeNode>) => {
    setNodes((list) => list.map((n) => (n.id === id ? { ...n, ...patch } : n)));
    setIssues(null);
  };
  const zoom = (factor: number) => setView((v) => ({ ...v, z: Math.min(2, Math.max(0.3, v.z * factor)) }));

  useEffect(() => {
    const move = (e: PointerEvent) => {
      const d = drag.current;
      if (!d) return;
      const dx = e.clientX - d.x, dy = e.clientY - d.y;
      if (d.type === "link") return setLink({ from: d.id, ...toWorld(e.clientX, e.clientY) });
      d.x = e.clientX; d.y = e.clientY;
      if (d.type === "pan") setView((v) => ({ ...v, x: v.x + dx, y: v.y + dy }));
      else {
        const z = viewRef.current.z;
        setNodes((list) => list.map((n) => (n.id === d.id ? { ...n, x: n.x + dx / z, y: n.y + dy / z } : n)));
      }
    };
    const up = (e: PointerEvent) => {
      const d = drag.current;
      if (d?.type === "link") {
        const target = document.elementFromPoint(e.clientX, e.clientY)?.closest<HTMLElement>("[data-id]")?.dataset.id;
        if (target && target !== d.id) update(target, { parentId: d.id });
      }
      drag.current = null;
      setLink(null);
    };
    const el = canvas.current!;
    const wheel = (e: WheelEvent) => {
      e.preventDefault();
      if (e.ctrlKey || e.metaKey) zoom(e.deltaY > 0 ? 0.95 : 1.05);
      else setView((v) => ({ ...v, x: v.x - e.deltaX, y: v.y - e.deltaY }));
    };
    window.addEventListener("pointermove", move);
    window.addEventListener("pointerup", up);
    el.addEventListener("wheel", wheel, { passive: false });
    return () => {
      window.removeEventListener("pointermove", move);
      window.removeEventListener("pointerup", up);
      el.removeEventListener("wheel", wheel);
    };
  }, []);

  const begin = (e: RPointerEvent, type: Drag["type"], id = "") => {
    e.stopPropagation();
    e.preventDefault();
    drag.current = { type, id, x: e.clientX, y: e.clientY };
  };
  const add = (node: TreeNode) => { setNodes((l) => [...l, node]); setSelected(node.id); setIssues(null); };
  const current = nodes.find((n) => n.id === selected);
  const q = query.trim().toLowerCase();

  const importText = (text: string) => {
    try {
      setNodes(parseTree(text)); setSelected(null); setJson(null); setError(""); setIssues(null); setView(start);
    } catch (e) {
      setError(`Could not import. ${(e as Error).message}`);
    }
  };
  const download = () => {
    const a = document.createElement("a");
    a.href = URL.createObjectURL(new Blob([json!], { type: "application/json" }));
    a.download = "tree.json";
    a.click();
  };

  const minX = Math.min(0, ...nodes.map((n) => n.x)), minY = Math.min(0, ...nodes.map((n) => n.y));
  const spanX = Math.max(800, ...nodes.map((n) => n.x + W)) - minX;
  const spanY = Math.max(600, ...nodes.map((n) => n.y + H)) - minY;

  return (
    <div className="flex h-screen flex-col bg-slate-50 text-slate-900 [color-scheme:light]">
      <header className="flex flex-wrap items-center gap-2 border-b bg-white p-2">
        <h1 className="mr-2 font-semibold">Visual Tree Editor</h1>
        <input className={btn} placeholder="Search nodes" value={query} onChange={(e) => setQuery(e.target.value)} />
        <button className={btn} onClick={() => zoom(1.2)}>Zoom in</button>
        <button className={btn} onClick={() => zoom(0.8)}>Zoom out</button>
        <button className={btn} onClick={() => setView(start)}>Reset view</button>
        <button className={btn} onClick={() => setGrid(!grid)}>Grid {grid ? "on" : "off"}</button>
        <button className={btn} onClick={() => { setNodes(autoLayout); setView(start); }}>Auto-Layout Tree</button>
        <button className={btn} onClick={() => setIssues(validate(nodes))}>Validate</button>
        <button className={btn} onClick={() => { setError(""); setJson(JSON.stringify({ nodes }, null, 2)); }}>JSON</button>
      </header>
      {issues && (
        <div role="alert" className={`border-b p-2 text-sm ${issues.length ? "bg-red-50 text-red-800" : "bg-green-50 text-green-800"}`}>
          {issues.length ? issues.join(" | ") : "Tree is valid. No orphaned nodes or circular references."}
        </div>
      )}
      <div className="flex min-h-0 flex-1">
        <nav className="w-36 space-y-2 border-r bg-white p-3 text-sm">
          <p>Drag onto canvas</p>
          {kinds.map((k) => (
            <div key={k} draggable onDragStart={(e) => e.dataTransfer.setData("text/plain", k)}
              className="cursor-grab rounded border-l-4 bg-slate-100 p-2" style={{ borderColor: colors[k] }}>{k} Node</div>
          ))}
        </nav>
        <main className="relative flex-1 overflow-hidden">
          <div ref={canvas} className="absolute inset-0 cursor-grab touch-none select-none"
            style={grid ? { backgroundImage: "radial-gradient(#94a3b8 1px, transparent 1px)", backgroundSize: `${24 * view.z}px ${24 * view.z}px`, backgroundPosition: `${view.x}px ${view.y}px` } : undefined}
            onPointerDown={(e) => { setSelected(null); begin(e, "pan"); }}
            onDragOver={(e) => e.preventDefault()}
            onDrop={(e) => {
              e.preventDefault();
              const kind = e.dataTransfer.getData("text/plain") as Kind;
              if (!kinds.includes(kind)) return;
              const p = toWorld(e.clientX, e.clientY);
              add(makeNode(kind, p.x - W / 2, p.y - H / 2));
            }}>
            <div className="absolute left-0 top-0 origin-top-left" style={{ transform: `translate(${view.x}px, ${view.y}px) scale(${view.z})` }}>
              <svg className="pointer-events-none absolute overflow-visible" width="1" height="1">
                <defs><marker id="arrow" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="8" markerHeight="8" orient="auto"><path d="M0 0L10 5L0 10z" fill="#64748b" /></marker></defs>
                {nodes.map((n) => {
                  const p = nodes.find((x) => x.id === n.parentId);
                  if (!p) return null;
                  const x1 = p.x + W / 2, y1 = p.y + H, x2 = n.x + W / 2;
                  return <path key={n.id} d={`M${x1} ${y1} C${x1} ${y1 + 50} ${x2} ${n.y - 50} ${x2} ${n.y}`} fill="none" stroke="#64748b" strokeWidth="2" markerEnd="url(#arrow)" />;
                })}
                {link && nodes.filter((n) => n.id === link.from).map((n) => (
                  <line key={n.id} x1={n.x + W / 2} y1={n.y + H} x2={link.x} y2={link.y} stroke="#64748b" strokeDasharray="6" strokeWidth="2" />
                ))}
              </svg>
              {nodes.map((n) => (
                <div key={n.id} data-id={n.id}
                  onPointerDown={(e) => { setSelected(n.id); begin(e, "node", n.id); }}
                  className={`absolute cursor-move rounded-lg border-2 bg-white p-2 shadow ${q && `${n.label} ${n.ruleId} ${n.tags} ${n.kind}`.toLowerCase().includes(q) ? "ring-4 ring-yellow-400" : ""} ${n.id === selected ? "border-slate-900" : "border-slate-200"}`}
                  style={{ left: n.x, top: n.y, width: W, height: H }}>
                  <span className="rounded px-1.5 text-xs text-white" style={{ background: colors[n.kind] }}>{n.kind}</span>
                  <span className={`float-right text-xs ${n.active ? "text-green-700" : "text-slate-500"}`}>● {n.active ? "Active" : "Off"}</span>
                  <p className="mt-1 truncate text-sm font-medium">{n.label}</p>
                  <button aria-label="Drag to a child node to connect" title="Drag to a child node"
                    onPointerDown={(e) => begin(e, "link", n.id)}
                    className="absolute -bottom-2.5 left-1/2 h-5 w-5 -translate-x-1/2 cursor-crosshair rounded-full border-2 border-white bg-slate-600 hover:scale-125 transition-transform" />
                </div>
              ))}
            </div>
          </div>
          <svg className="absolute bottom-3 left-3 h-28 w-40 cursor-pointer rounded border bg-white/90" viewBox={`${minX} ${minY} ${spanX} ${spanY}`}
            onClick={(e) => {
              const pt = new DOMPoint(e.clientX, e.clientY).matrixTransform(e.currentTarget.getScreenCTM()!.inverse());
              const r = canvas.current!.getBoundingClientRect();
              setView((v) => ({ ...v, x: r.width / 2 - pt.x * v.z, y: r.height / 2 - pt.y * v.z }));
            }}>
            {nodes.map((n) => <rect key={n.id} x={n.x} y={n.y} width={W} height={H} fill={colors[n.kind]} />)}
          </svg>
          <Inspector node={current} nodes={nodes} onClose={() => setSelected(null)}
            onChange={(patch) => update(current!.id, patch)}
            onAddChild={() => add(makeNode("Rule", current!.x + 40, current!.y + 140, current!.id))}
            onDuplicate={() => add({ ...current!, id: makeNode(current!.kind, 0, 0).id, label: `${current!.label} copy`, x: current!.x + 30, y: current!.y + 30 })}
            onDelete={() => { setNodes((l) => l.filter((n) => n.id !== current!.id)); setSelected(null); setIssues(null); }} />
        </main>
      </div>
      {json !== null && (
        <div className="fixed inset-0 z-30 flex items-center justify-center bg-black/50 p-4">
          <div role="dialog" aria-modal="true" className="w-full max-w-2xl space-y-3 rounded-lg bg-white p-4">
            <h2 className="font-semibold">Tree JSON</h2>
            <textarea className="h-80 w-full rounded border p-2 font-mono text-xs" value={json} onChange={(e) => setJson(e.target.value)} />
            {error && <p className="text-sm text-red-700">{error}</p>}
            <div className="flex flex-wrap items-center gap-2">
              <button className={btn} onClick={download}>Download file</button>
              <button className={btn} onClick={() => importText(json)}>Apply JSON</button>
              <label className="text-sm">Import file <input type="file" accept=".json" onChange={async (e) => { const f = e.target.files?.[0]; if (f) importText(await f.text()); }} /></label>
              <button className={btn} onClick={() => setJson(null)}>Close</button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
