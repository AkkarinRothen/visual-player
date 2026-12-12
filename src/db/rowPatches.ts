import type { DBCore, DBCoreCursor, DBCoreTable, DBCoreTransaction, Middleware } from 'dexie';
import Dexie from 'dexie';
import type { Scene } from '../types';

/**
 * A campaign or a session is one record with every image inside: tens of megabytes.
 * Rewriting it because one scene changed freezes a phone. A patch stores only that part
 * next to the record, and this middleware joins both again on every read, so the rest
 * of the app (exports and backups included) keeps seeing whole records.
 *
 * Saving the whole record discards its patches in the same transaction: what is being
 * saved was read with them already applied.
 */
export interface RowPatch {
  /** `${rowKey}|${part}` */
  id: string;
  /** Replaces this scene of the record, or adds it if it is missing */
  scene?: Scene;
  /** Replaces these fields of the record */
  fields?: Record<string, unknown>;
  /** How many saves are summed up here, for records that count revisions */
  saves?: number;
  updatedAt: number;
}

const PATCH_TABLE = 'rowPatches';
const PATCHED_TABLES = new Set(['campaigns', 'sessions']);
/** DBCoreRangeType: a const enum that isolated modules cannot import */
const RANGE = 2;
const ANY = 3;

type Row = { id: string; scenes?: Scene[]; revision?: number; updatedAt?: number };

export const getRowKey = (table: string, id: string) => `${table}:${id}`;
export const getPatchId = (table: string, id: string, part: string) => `${getRowKey(table, id)}|${part}`;

/** Every patch of a row starts with its key; `\uffff` sorts after any other character. */
const rangeOfPrefix = (prefix: string) => ({ type: RANGE, lower: prefix, upper: `${prefix}\uffff` });

export const applyRowPatches = <T extends Row>(row: T, patches: RowPatch[]): T => {
  const patched: T = { ...row };
  patches.forEach((patch) => {
    if (patch.fields) Object.assign(patched, patch.fields);
    if (patch.saves) patched.revision = (patched.revision || 1) + patch.saves;
    const { scene } = patch;
    if (scene) {
      const scenes = patched.scenes || [];
      patched.scenes = scenes.some((item) => item.id === scene.id)
        ? scenes.map((item) => (item.id === scene.id ? scene : item))
        : [...scenes, scene];
    }
    patched.updatedAt = Math.max(patched.updatedAt || 0, patch.updatedAt);
  });
  return patched;
};

const createPatchedTable = (table: DBCoreTable, patchTable: DBCoreTable): DBCoreTable => {
  const prefix = `${table.name}:`;

  /** Reads the list of patches first: most of the time there are none for these rows. */
  const loadPatches = (trans: DBCoreTransaction, belongs: (patchId: string) => boolean) =>
    patchTable
      .query({ trans, values: false, query: { index: patchTable.schema.primaryKey, range: rangeOfPrefix(prefix) } })
      .then(({ result }) => {
        const keys = (result as string[]).filter(belongs);
        return keys.length ? patchTable.getMany({ trans, keys }) : [];
      })
      .then((patches) => {
        const byRow = new Map<string, RowPatch[]>();
        (patches as Array<RowPatch | undefined>).forEach((patch) => {
          if (!patch) return;
          const rowId = patch.id.slice(prefix.length, patch.id.lastIndexOf('|'));
          byRow.set(rowId, [...(byRow.get(rowId) || []), patch]);
        });
        return byRow;
      });

  const join = (row: Row | undefined, patches: Map<string, RowPatch[]>) => {
    const own = row && patches.get(row.id);
    return own ? applyRowPatches(row, own) : row;
  };

  const joinRows = (trans: DBCoreTransaction, rows: Array<Row | undefined>) => {
    const ids = new Set(rows.map((row) => row?.id));
    if (rows.length === 0) return Dexie.Promise.resolve(rows);
    return loadPatches(trans, (patchId) => ids.has(patchId.slice(prefix.length, patchId.lastIndexOf('|'))))
      .then((patches) => (patches.size ? rows.map((row) => join(row, patches)) : rows));
  };

  return {
    ...table,
    get: (request) => table.get(request).then((row) => joinRows(request.trans, [row]).then(([joined]) => joined)),
    getMany: (request) => table.getMany(request).then((rows) => joinRows(request.trans, rows)),
    query: (request) => table.query(request).then((response) => (
      request.values
        ? joinRows(request.trans, response.result).then((result) => ({ ...response, result }))
        : response
    )),
    openCursor: (request) => {
      if (!request.values) return table.openCursor(request);
      return loadPatches(request.trans, () => true).then((patches) =>
        table.openCursor(request).then((cursor) => (
          cursor && patches.size
            ? Object.create(cursor, { value: { get: () => join(cursor.value, patches) } }) as DBCoreCursor
            : cursor
        )));
    },
    mutate: (request) => table.mutate(request).then((response) => {
      const { trans } = request;
      const discard = (patchPrefix: string) => patchTable.mutate({
        type: 'deleteRange',
        trans,
        range: rangeOfPrefix(patchPrefix),
      });
      if (request.type === 'deleteRange') {
        // Any other range leaves patches without a record, which nothing reads
        return request.range.type === ANY ? discard(prefix).then(() => response) : response;
      }
      const ids = request.type === 'delete'
        ? request.keys as string[]
        : request.values.map((row: Row) => row.id);
      // A row that could not be written still needs its patches
      const written = ids.filter((_, index) => !response.failures[index]);
      return Dexie.Promise.all(written.map((id) => discard(`${prefix}${id}|`))).then(() => response);
    }),
  };
};

export const rowPatchesMiddleware: Middleware<DBCore> = {
  stack: 'dbcore',
  name: 'RowPatches',
  level: -10, // Next to the database: every other layer sees whole records
  create: (core) => {
    // While an older database is being upgraded the table does not exist yet
    if (!core.schema.tables.some((table) => table.name === PATCH_TABLE)) return core;
    return {
      ...core,
      transaction: (tables, mode, options) => core.transaction(
        tables.some((name) => PATCHED_TABLES.has(name)) && !tables.includes(PATCH_TABLE)
          ? [...tables, PATCH_TABLE]
          : tables,
        mode,
        options
      ),
      table: (name) => (PATCHED_TABLES.has(name)
        ? createPatchedTable(core.table(name), core.table(PATCH_TABLE))
        : core.table(name)),
    };
  },
};
