import { nid, type Box, type Cursor, type Node, type Slot } from "./types";

export function boxAt(root: Box, stack: Slot[]): Box {
  let box = root;
  for (const slot of stack) {
    const n = box.find((x) => x.id === slot.id);
    if (!n) return box;
    box = childBox(n, slot);
  }
  return box;
}

function childBox(n: Node, slot: Slot): Box {
  switch (slot.k) {
    case "frac":
      return slot.p === "num" ? (n as Extract<Node, { kind: "frac" }>).num : (n as Extract<Node, { kind: "frac" }>).den;
    case "sqrt":
      return slot.p === "index"
        ? ((n as Extract<Node, { kind: "sqrt" }>).index ?? [])
        : (n as Extract<Node, { kind: "sqrt" }>).body;
    case "pow":
      return (n as Extract<Node, { kind: "pow" }>).exp;
    case "abs":
      return (n as Extract<Node, { kind: "abs" }>).body;
    case "logb":
      return slot.p === "base" ? (n as Extract<Node, { kind: "logb" }>).base : (n as Extract<Node, { kind: "logb" }>).arg;
    case "intg": {
      const g = n as Extract<Node, { kind: "intg" }>;
      return slot.p === "fn" ? g.fn : slot.p === "a" ? g.a : g.b;
    }
    case "deriv": {
      const g = n as Extract<Node, { kind: "deriv" }>;
      return slot.p === "fn" ? g.fn : g.at;
    }
    case "sci":
      return (n as Extract<Node, { kind: "sci" }>).exp;
  }
}

export function slotsOf(n: Node): Slot[] {
  switch (n.kind) {
    case "frac":
      return [
        { k: "frac", id: n.id, p: "num" },
        { k: "frac", id: n.id, p: "den" },
      ];
    case "sqrt":
      return n.index
        ? [
            { k: "sqrt", id: n.id, p: "index" },
            { k: "sqrt", id: n.id, p: "body" },
          ]
        : [{ k: "sqrt", id: n.id, p: "body" }];
    case "pow":
      return [{ k: "pow", id: n.id }];
    case "abs":
      return [{ k: "abs", id: n.id }];
    case "logb":
      return [
        { k: "logb", id: n.id, p: "base" },
        { k: "logb", id: n.id, p: "arg" },
      ];
    case "intg":
      return [
        { k: "intg", id: n.id, p: "fn" },
        { k: "intg", id: n.id, p: "a" },
        { k: "intg", id: n.id, p: "b" },
      ];
    case "deriv":
      return [
        { k: "deriv", id: n.id, p: "fn" },
        { k: "deriv", id: n.id, p: "at" },
      ];
    case "sci":
      return [{ k: "sci", id: n.id }];
    default:
      return [];
  }
}

function sameSlot(a: Slot, b: Slot): boolean {
  return JSON.stringify(a) === JSON.stringify(b);
}

export function insertNode(root: Box, cur: Cursor, node: Node, into?: Slot): Cursor {
  const box = boxAt(root, cur.stack);
  if (!into) {
    box.splice(cur.index, 0, node);
    return { stack: cur.stack, index: cur.index + 1 };
  }
  box.splice(cur.index, 0, node);
  return { stack: [...cur.stack, into], index: 0 };
}

export function insertNum(root: Box, cur: Cursor, ch: string, baseHex: boolean): Cursor {
  const box = boxAt(root, cur.stack);
  const prev = box[cur.index - 1];
  const ok = baseHex ? /[0-9A-F.]/i.test(ch) : /[0-9.]/.test(ch);
  if (!ok) return cur;
  if (prev?.kind === "num") {
    if (ch === "." && prev.text.includes(".")) return cur;
    if (ch === "." && baseHex) return cur;
    if (prev.text === "0" && ch !== ".") prev.text = ch.toUpperCase();
    else prev.text += ch === "." ? "." : ch.toUpperCase();
    return cur;
  }
  const text = ch === "." ? "0." : ch.toUpperCase();
  box.splice(cur.index, 0, { id: nid(), kind: "num", text });
  return { stack: cur.stack, index: cur.index + 1 };
}

export function backspace(root: Box, cur: Cursor): Cursor {
  const box = boxAt(root, cur.stack);
  if (cur.index > 0) {
    const prev = box[cur.index - 1];
    if (prev.kind === "num" && prev.text.length > 1) {
      prev.text = prev.text.slice(0, -1);
      if (prev.text === "0") {
        /* keep single zero trimmed on next digit via replace? leave it */
      }
      return cur;
    }
    box.splice(cur.index - 1, 1);
    return { stack: cur.stack, index: cur.index - 1 };
  }
  if (!cur.stack.length) return cur;
  if (box.length > 0) return cur;
  const parentStack = cur.stack.slice(0, -1);
  const slot = cur.stack[cur.stack.length - 1];
  const parent = boxAt(root, parentStack);
  const idx = parent.findIndex((n) => n.id === slot.id);
  if (idx >= 0) parent.splice(idx, 1);
  return { stack: parentStack, index: Math.max(0, idx) };
}

export function moveH(root: Box, cur: Cursor, dir: -1 | 1): Cursor {
  const box = boxAt(root, cur.stack);
  if (dir < 0) {
    if (cur.index > 0) {
      const prev = box[cur.index - 1];
      const slots = slotsOf(prev);
      if (slots.length) {
        const last = slots[slots.length - 1];
        const inner = childBox(prev, last);
        return { stack: [...cur.stack, last], index: inner.length };
      }
      return { stack: cur.stack, index: cur.index - 1 };
    }
    if (!cur.stack.length) return cur;
    const slot = cur.stack[cur.stack.length - 1];
    const parentStack = cur.stack.slice(0, -1);
    const parent = boxAt(root, parentStack);
    const node = parent.find((n) => n.id === slot.id);
    if (!node) return { stack: parentStack, index: 0 };
    const slots = slotsOf(node);
    const si = slots.findIndex((s) => sameSlot(s, slot));
    if (si > 0) {
      const prevS = slots[si - 1];
      return { stack: [...parentStack, prevS], index: childBox(node, prevS).length };
    }
    const idx = parent.findIndex((n) => n.id === slot.id);
    return { stack: parentStack, index: Math.max(0, idx) };
  }
  if (cur.index < box.length) {
    const next = box[cur.index];
    const slots = slotsOf(next);
    if (slots.length) return { stack: [...cur.stack, slots[0]], index: 0 };
    return { stack: cur.stack, index: cur.index + 1 };
  }
  if (!cur.stack.length) return cur;
  const slot = cur.stack[cur.stack.length - 1];
  const parentStack = cur.stack.slice(0, -1);
  const parent = boxAt(root, parentStack);
  const node = parent.find((n) => n.id === slot.id);
  if (!node) return { stack: parentStack, index: 0 };
  const slots = slotsOf(node);
  const si = slots.findIndex((s) => sameSlot(s, slot));
  if (si >= 0 && si < slots.length - 1) return { stack: [...parentStack, slots[si + 1]], index: 0 };
  const idx = parent.findIndex((n) => n.id === slot.id);
  return { stack: parentStack, index: idx + 1 };
}

export function moveV(root: Box, cur: Cursor, dir: -1 | 1): Cursor | null {
  if (!cur.stack.length) return null;
  const slot = cur.stack[cur.stack.length - 1];
  const parentStack = cur.stack.slice(0, -1);
  const parent = boxAt(root, parentStack);
  const node = parent.find((n) => n.id === slot.id);
  if (!node) return null;
  const slots = slotsOf(node);
  if (slots.length < 2) return null;
  const si = slots.findIndex((s) => sameSlot(s, slot));
  const ni = si + (dir < 0 ? -1 : 1);
  if (ni < 0 || ni >= slots.length) return null;
  const next = slots[ni];
  const inner = childBox(node, next);
  return { stack: [...parentStack, next], index: Math.min(cur.index, inner.length) };
}

export function endCur(root: Box): Cursor {
  return { stack: [], index: root.length };
}

export function overwriteAhead(root: Box, cur: Cursor): void {
  const box = boxAt(root, cur.stack);
  const n = box[cur.index];
  if (!n) return;
  if (n.kind === "num" || n.kind === "op" || n.kind === "sym" || n.kind === "name" || n.kind === "fn" || n.kind === "post") {
    box.splice(cur.index, 1);
  }
}
