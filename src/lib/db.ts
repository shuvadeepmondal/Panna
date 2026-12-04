/**
 * Panna's one and only database.
 *
 * Everything the app keeps on this device — the library, its folders, the
 * Quick Notes and the document draft — lives in a single IndexedDB
 * database, so there is never a second store to keep in sync. Dexie is
 * opened lazily and only ever in the browser: the server has no
 * IndexedDB, and every screen must still prerender cleanly.
 *
 * Nothing here ever leaves the device.
 */

import Dexie, { type Table } from "dexie";

const DATABASE_NAME = "panna";

let database: Dexie | null = null;

function ensureDatabase(): Dexie {
  if (typeof window === "undefined") {
    throw new Error("Panna's storage is available on this device only.");
  }

  if (!database) {
    const db = new Dexie(DATABASE_NAME);

    // v1 — the document library.
    db.version(1).stores({
      folders: "id, name, createdAt",
      documents: "id, favorite, pinned, updatedAt",
    });

    // v2 — Quick Notes and the editor draft join the same database.
    // Only fields that are always valid index keys are indexed: a note
    // never goes away and the draft is a single record, so both stay
    // unindexed apart from the keys they are looked up by.
    db.version(2).stores({
      folders: "id, name, createdAt",
      documents: "id, favorite, pinned, updatedAt",
      notes: "id, updatedAt",
      drafts: "id",
    });

    // v3 — the search box keeps a short list of recent queries. It is a
    // single record, so it is only keyed and never listed.
    db.version(3).stores({
      folders: "id, name, createdAt",
      documents: "id, favorite, pinned, updatedAt",
      notes: "id, updatedAt",
      drafts: "id",
      searches: "id",
    });

    database = db;
  }

  return database;
}

/** The shared database handle. Throws outside the browser. */
export function getDatabase(): Dexie {
  return ensureDatabase();
}

/** A typed handle to one of the database's stores. */
export function table<T, K>(name: string): Table<T, K> {
  return ensureDatabase().table<T, K>(name);
}
