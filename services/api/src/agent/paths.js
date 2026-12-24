import path from 'node:path';

// Resolve a user/model supplied path inside a workspace root.
// Throws if the resolved path escapes the workspace (defeats ../ traversal and absolute paths).
export function safePath(root, rel) {
  if (typeof rel !== 'string' || rel.trim() === '') throw new Error('A path is required.');
  const abs = path.resolve(root, rel);
  const relCheck = path.relative(root, abs);
  if (relCheck === '') return abs;
  if (relCheck.startsWith('..') || path.isAbsolute(relCheck)) {
    throw new Error('Path escapes the workspace.');
  }
  return abs;
}
