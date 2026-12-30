'use strict';

const express = require('express');
const { db } = require('../db');

const router = express.Router();

router.get('/', (_req, res) => {
  const rows = db.prepare('SELECT * FROM resources ORDER BY is_crisis DESC, category ASC, id ASC').all();
  res.json({
    resources: rows.map((r) => ({
      id: r.id,
      title: r.title,
      category: r.category,
      body: r.body,
      contact: r.contact,
      isCrisis: !!r.is_crisis
    }))
  });
});

module.exports = { router };
