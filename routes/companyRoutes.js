const express = require('express');
const router = express.Router();
const companyController = require('../controllers/companyController');
const { restrictTo } = require('../middleware/auth');

router.post(
  '/',
  restrictTo('Super Admin'),
  companyController.createCompany
);

router.get(
  '/',
  companyController.getCompanies
);

module.exports = router;