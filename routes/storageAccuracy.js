// routes/storageAccuracy.js
const express = require('express');
const createStorageHelpers = require('./storage/storageHelpers');
const mountRulesRoutes = require('./storage/storageRulesRoutes');
const mountAuditRoutes = require('./storage/storageAuditRoutes');
const mountSimRoutes = require('./storage/storageSimRoutes');

module.exports = function(db) {
  const router = express.Router();
  const helpers = createStorageHelpers(db);

  // 啟動時確保所有資料表與欄位就緒
  helpers.ensureTables();

  // 掛載三大業務子路由
  mountRulesRoutes(router, db, helpers);
  mountAuditRoutes(router, db, helpers);
  mountSimRoutes(router, db, helpers);

  return router;
};