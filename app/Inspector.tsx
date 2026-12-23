import { TreeNode } from "./types";

interface Props {
  node: TreeNode | undefined; nodes: TreeNode[];
  onChange: (patch: Partial<TreeNode>) => void;
  onAddChild: () => void; onDuplicate: () => void; onDelete: () => void; onClose: () => void;
}
const field = "mt-1 w-full rounded border border-slate-300 bg-white px-2 py-1 text-sm";

export default function Inspector({ node, nodes, onChange, onAddChild, onDuplicate, onDelete, onClose }: Props) {
  return (
    <aside className={`absolute inset-y-0 right-0 z-20 w-72 overflow-auto border-l bg-white p-4 shadow-xl transition-transform duration-300 ${node ? "translate-x-0" : "invisible translate-x-full"}`}>
      {node && (
        <div className="space-y-3 text-sm">
          <div className="flex justify-between"><h2 className="font-semibold">{node.kind} node</h2><button onClick={onClose}>Close</button></div>
          {([["label", "Label"], ["ruleId", "Rule ID"], ["description", "Description"], ["params", "Parameters"], ["tags", "Tags (comma separated)"]] as const).map(([key, title]) => (
            <label key={key} className="block">{title}<input className={field} value={node[key]} onChange={(e) => onChange({ [key]: e.target.value })} /></label>
          ))}
          <label className="block">Severity
            <select className={field} value={node.severity} onChange={(e) => onChange({ severity: e.target.value as TreeNode["severity"] })}>
              {["Low", "Medium", "High", "Critical"].map((s) => <option key={s}>{s}</option>)}
            </select>
          </label>
          <label className="block">Parent
            <select className={field} value={node.parentId ?? ""} onChange={(e) => onChange({ parentId: e.target.value || null })}>
              <option value="">No parent</option>
              {nodes.filter((n) => n.id !== node.id).map((n) => <option key={n.id} value={n.id}>{n.label}</option>)}
            </select>
          </label>
          <label className="flex gap-2"><input type="checkbox" checked={node.active} onChange={(e) => onChange({ active: e.target.checked })} />Active</label>
          <div className="flex flex-wrap gap-2">
            <button className="rounded border px-2 py-1" onClick={onAddChild}>Add child</button>
            <button className="rounded border px-2 py-1" onClick={onDuplicate}>Duplicate</button>
            <button className="rounded border border-red-300 px-2 py-1 text-red-700" onClick={onDelete}>Delete</button>
          </div>
        </div>
      )}
    </aside>
  );
}
