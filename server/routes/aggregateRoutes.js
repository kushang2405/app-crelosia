const express = require('express');
const { aggregate } = require('../controllers/aggregateController');
const { authRequired, staffOnly } = require('../middleware/authMiddleware');

const router = express.Router();

router.get('/aggregate', authRequired, staffOnly, aggregate);

module.exports = router;
