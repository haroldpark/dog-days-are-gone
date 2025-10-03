const express = require("express");
const {
  registerDog,
  adoptDog,
  removeDog,
  getMyRegisteredDogs,
  getMyAdoptedDogs,
} = require("../controllers/dogController");
const { authenticateToken } = require("../middlewares/auth");

const router = express.Router();

router.use(authenticateToken);

router.post("/register", registerDog);
router.post("/:dogId/adopt", adoptDog);
router.delete("/:dogId", removeDog);
router.get("/my-registered", getMyRegisteredDogs);
router.get("/my-adopted", getMyAdoptedDogs);

module.exports = router;
