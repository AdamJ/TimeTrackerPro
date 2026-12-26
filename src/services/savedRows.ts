/**
 * Remembers which rows the account already has, so a save sends only the others.
 * Sending everything let a device with old data overwrite newer edits, and bring
 * back rows deleted elsewhere.
 *
 * Rows are compared by identity: state here is never changed in place, so an
 * edited row is always a new object. Keep loaded rows as they are, since a copy
 * counts as changed.
 */
export class SavedRows<T extends { id: string }> {
  private byId = new Map<string, WeakSet<T>>();

  add(rows: T[]): void {
    for (const row of rows) {
      const known = this.byId.get(row.id);
      if (known) known.add(row);
      else this.byId.set(row.id, new WeakSet([row]));
    }
  }

  /** For a deleted row, so putting the same one back (Undo) saves it again. */
  forget(id: string): void {
    this.byId.delete(id);
  }

  unsaved(rows: T[]): T[] {
    return rows.filter((row) => !this.byId.get(row.id)?.has(row));
  }
}
