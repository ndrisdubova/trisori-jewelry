// Keeps the website working when a visitor uses the browser's "Translate this page" (Google Translate).
// Translation swaps the page's text for its own <font> elements; React then tries to remove or move
// text it no longer finds there and the whole page crashes (a known React issue, facebook/react#11538).
// These two guards skip such a step instead of failing. Loaded before the app starts (main.jsx).
if (typeof Node === 'function' && Node.prototype) {
  const removeChild = Node.prototype.removeChild;
  Node.prototype.removeChild = function guardedRemoveChild(child) {
    if (child.parentNode !== this) return child;
    return removeChild.call(this, child);
  };
  const insertBefore = Node.prototype.insertBefore;
  Node.prototype.insertBefore = function guardedInsertBefore(node, reference) {
    if (reference && reference.parentNode !== this) return node;
    return insertBefore.call(this, node, reference);
  };
}
