export type Kind = "Root" | "Rule" | "Condition" | "Action";
export type Severity = "Low" | "Medium" | "High" | "Critical";
export interface TreeNode {
  id: string; parentId: string | null; kind: Kind; label: string; ruleId: string;
  description: string; severity: Severity; params: string; tags: string; active: boolean;
  x: number; y: number;
}
