import { Kind, TreeNode } from "./types";

export const W = 180, H = 76;
export const kinds: Kind[] = ["Root", "Rule", "Condition", "Action"];
export const colors: Record<Kind, string> = { Root: "#7c3aed", Rule: "#2563eb", Condition: "#d97706", Action: "#059669" };

export const makeNode = (kind: Kind, x: number, y: number, parentId: string | null = null): TreeNode => ({
  id: crypto.randomUUID().slice(0, 8), parentId, kind, label: `New ${kind}`, ruleId: "",
  description: "", severity: "Medium", params: "", tags: "", active: true, x, y,
});

const seed = (id: string, parentId: string | null, kind: Kind, label: string, x: number, y: number): TreeNode =>
  ({ ...makeNode(kind, x, y, parentId), id, label });

export const initialNodes: TreeNode[] = [
  seed("root", null, "Root", "Compliance review", 300, 40),
  seed("r1", "root", "Rule", "FINRA-2210", 180, 180),
  seed("r2", "root", "Rule", "SEC-17a-4", 420, 180),
  seed("c1", "r1", "Condition", "Has disclosure?", 180, 320),
  seed("a1", "c1", "Action", "Flag for review", 180, 460),
];

// true when following parents from this node comes back to a node already seen
const inCycle = (n: TreeNode, map: Map<string, TreeNode>) => {
  const seen = new Set<string>();
  let cur: TreeNode | undefined = n;
  while (cur) {
    if (seen.has(cur.id)) return true;
    seen.add(cur.id);
    cur = cur.parentId ? map.get(cur.parentId) : undefined;
  }
  return false;
};

export function validate(nodes: TreeNode[]) {
  const map = new Map(nodes.map((n) => [n.id, n]));
  const issues: string[] = [];
  nodes.forEach((n) => {
    if (n.kind !== "Root" && (!n.parentId || !map.has(n.parentId))) issues.push(`Orphaned node: ${n.label}`);
    if (inCycle(n, map)) issues.push(`Circular reference: ${n.label}`);
  });
  return issues;
}

export function autoLayout(nodes: TreeNode[]) {
  const ids = new Set(nodes.map((n) => n.id));
  const pos = new Map<string, { x: number; y: number }>();
  const seen = new Set<string>();
  let column = 0;
  const place = (n: TreeNode, depth: number): number => {
    seen.add(n.id);
    const xs = nodes.filter((c) => c.parentId === n.id && !seen.has(c.id)).map((c) => place(c, depth + 1));
    const x = xs.length ? (xs[0] + xs[xs.length - 1]) / 2 : column++ * (W + 40) + 40;
    pos.set(n.id, { x, y: depth * 140 + 40 });
    return x;
  };
  nodes.filter((n) => !n.parentId || !ids.has(n.parentId)).forEach((n) => place(n, 0));
  nodes.forEach((n) => { if (!seen.has(n.id)) place(n, 0); });
  return nodes.map((n) => ({ ...n, ...pos.get(n.id)! }));
}

export function parseTree(text: string): TreeNode[] {
  const data = JSON.parse(text);
  const list = Array.isArray(data) ? data : data.nodes;
  if (!Array.isArray(list)) throw new Error("JSON needs a nodes array.");
  const ids = new Set<string>();
  return list.map((n, i) => {
    if (!n.id || !kinds.includes(n.kind)) throw new Error(`Node ${i + 1} needs an id and a valid kind.`);
    if (ids.has(String(n.id))) throw new Error(`Duplicate id: ${n.id}`);
    ids.add(String(n.id));
    return { ...makeNode(n.kind, 40 + i * 30, 40 + i * 90), ...n, id: String(n.id) };
  });
}
