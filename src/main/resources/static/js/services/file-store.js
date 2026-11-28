/**
 * IndexedDB file blob store for in-browser document preview.
 * localStorage is too small for real PDFs (base64 ~33% overhead).
 */
(function (global) {
  "use strict";
  var DB_NAME = "student360_files_v1";
  var STORE = "files";
  var dbPromise = null;

  function openDb() {
    if (dbPromise) return dbPromise;
    dbPromise = new Promise(function (resolve, reject) {
      if (!global.indexedDB) {
        reject(new Error("IndexedDB not available"));
        return;
      }
      var req = indexedDB.open(DB_NAME, 1);
      req.onupgradeneeded = function (e) {
        var db = e.target.result;
        if (!db.objectStoreNames.contains(STORE)) {
          db.createObjectStore(STORE, { keyPath: "id" });
        }
      };
      req.onsuccess = function () { resolve(req.result); };
      req.onerror = function () { reject(req.error || new Error("IDB open failed")); };
    });
    return dbPromise;
  }

  function putFile(id, file) {
    return openDb().then(function (db) {
      return new Promise(function (resolve, reject) {
        var tx = db.transaction(STORE, "readwrite");
        var store = tx.objectStore(STORE);
        var record = {
          id: id,
          name: file.name,
          type: file.type || "application/octet-stream",
          size: file.size,
          blob: file,
          savedAt: Date.now(),
        };
        var r = store.put(record);
        r.onsuccess = function () { resolve(record); };
        r.onerror = function () { reject(r.error); };
      });
    });
  }

  function putBlob(id, blob, meta) {
    return openDb().then(function (db) {
      return new Promise(function (resolve, reject) {
        var tx = db.transaction(STORE, "readwrite");
        var store = tx.objectStore(STORE);
        var record = {
          id: id,
          name: (meta && meta.name) || "document",
          type: (meta && meta.type) || blob.type || "application/octet-stream",
          size: blob.size,
          blob: blob,
          savedAt: Date.now(),
        };
        var r = store.put(record);
        r.onsuccess = function () { resolve(record); };
        r.onerror = function () { reject(r.error); };
      });
    });
  }

  function getFile(id) {
    return openDb().then(function (db) {
      return new Promise(function (resolve, reject) {
        var tx = db.transaction(STORE, "readonly");
        var r = tx.objectStore(STORE).get(id);
        r.onsuccess = function () { resolve(r.result || null); };
        r.onerror = function () { reject(r.error); };
      });
    });
  }

  function removeFile(id) {
    return openDb().then(function (db) {
      return new Promise(function (resolve, reject) {
        var tx = db.transaction(STORE, "readwrite");
        var r = tx.objectStore(STORE).delete(id);
        r.onsuccess = function () { resolve(); };
        r.onerror = function () { reject(r.error); };
      });
    });
  }

  global.FileStore = {
    putFile: putFile,
    putBlob: putBlob,
    getFile: getFile,
    removeFile: removeFile,
  };
})(window);
