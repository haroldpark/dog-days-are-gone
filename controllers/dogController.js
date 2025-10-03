const Dog = require("../models/Dog");
const mongoose = require("mongoose");

const registerDog = async (req, res) => {
  try {
    const { name, description } = req.body;

    if (!name || !description) {
      return res
        .status(400)
        .json({ error: "Name and description are required" });
    }

    const dog = new Dog({
      name: name.trim(),
      description: description.trim(),
      owner: req.user._id,
    });

    await dog.save();
    await dog.populate("owner", "username");

    res.status(201).json({
      message: "Dog registered successfully",
      dog: {
        id: dog._id,
        name: dog.name,
        description: dog.description,
        status: dog.status,
        owner: dog.owner.username,
        createdAt: dog.createdAt,
      },
    });
  } catch (error) {
    console.error("Dog registration error:", error);
    res.status(500).json({ error: "Internal server error" });
  }
};

const adoptDog = async (req, res) => {
  try {
    const { dogId } = req.params;
    const { message } = req.body;

    if (!mongoose.Types.ObjectId.isValid(dogId)) {
      return res.status(400).json({ error: "Invalid dog ID" });
    }

    const dog = await Dog.findById(dogId).populate("owner", "username");

    if (!dog) {
      return res.status(404).json({ error: "Dog not found" });
    }

    if (dog.status === "adopted") {
      return res.status(400).json({ error: "Dog has already been adopted" });
    }

    if (dog.owner._id.toString() === req.user._id.toString()) {
      return res.status(400).json({ error: "You cannot adopt your own dog" });
    }

    dog.adopter = req.user._id;
    dog.status = "adopted";
    dog.adoptionMessage = message || "";
    dog.adoptedAt = new Date();

    await dog.save();
    await dog.populate("adopter", "username");

    res.json({
      message: "Dog adopted successfully",
      dog: {
        id: dog._id,
        name: dog.name,
        description: dog.description,
        status: dog.status,
        owner: dog.owner.username,
        adopter: dog.adopter.username,
        adoptionMessage: dog.adoptionMessage,
        adoptedAt: dog.adoptedAt,
      },
    });
  } catch (error) {
    console.error("Dog adoption error:", error);
    res.status(500).json({ error: "Internal server error" });
  }
};

const removeDog = async (req, res) => {
  try {
    const { dogId } = req.params;

    if (!mongoose.Types.ObjectId.isValid(dogId)) {
      return res.status(400).json({ error: "Invalid dog ID" });
    }

    const dog = await Dog.findById(dogId);

    if (!dog) {
      return res.status(404).json({ error: "Dog not found" });
    }

    if (dog.owner.toString() !== req.user._id.toString()) {
      return res
        .status(403)
        .json({ error: "You can only remove dogs you registered" });
    }

    if (dog.status === "adopted") {
      return res.status(400).json({ error: "Cannot remove an adopted dog" });
    }

    await Dog.findByIdAndDelete(dogId);

    res.json({ message: "Dog removed successfully" });
  } catch (error) {
    console.error("Dog removal error:", error);
    res.status(500).json({ error: "Internal server error" });
  }
};

const getMyRegisteredDogs = async (req, res) => {
  try {
    const { status, page = 1, limit = 10 } = req.query;
    const pageNum = parseInt(page);
    const limitNum = parseInt(limit);

    if (pageNum < 1 || limitNum < 1 || limitNum > 100) {
      return res.status(400).json({ error: "Invalid pagination parameters" });
    }

    const filter = { owner: req.user._id };
    if (status && ["available", "adopted"].includes(status)) {
      filter.status = status;
    }

    const skip = (pageNum - 1) * limitNum;
    const [dogs, total] = await Promise.all([
      Dog.find(filter)
        .populate("adopter", "username")
        .sort({ createdAt: -1 })
        .skip(skip)
        .limit(limitNum),
      Dog.countDocuments(filter),
    ]);

    const totalPages = Math.ceil(total / limitNum);

    res.json({
      dogs: dogs.map((dog) => ({
        id: dog._id,
        name: dog.name,
        description: dog.description,
        status: dog.status,
        adopter: dog.adopter ? dog.adopter.username : null,
        adoptionMessage: dog.adoptionMessage || null,
        adoptedAt: dog.adoptedAt || null,
        createdAt: dog.createdAt,
      })),
      pagination: {
        currentPage: pageNum,
        totalPages,
        totalDogs: total,
        hasNextPage: pageNum < totalPages,
        hasPrevPage: pageNum > 1,
      },
    });
  } catch (error) {
    console.error("Get registered dogs error:", error);
    res.status(500).json({ error: "Internal server error" });
  }
};

const getMyAdoptedDogs = async (req, res) => {
  try {
    const { page = 1, limit = 10 } = req.query;
    const pageNum = parseInt(page);
    const limitNum = parseInt(limit);

    if (pageNum < 1 || limitNum < 1 || limitNum > 100) {
      return res.status(400).json({ error: "Invalid pagination parameters" });
    }

    const filter = { adopter: req.user._id };
    const skip = (pageNum - 1) * limitNum;

    const [dogs, total] = await Promise.all([
      Dog.find(filter)
        .populate("owner", "username")
        .sort({ adoptedAt: -1 })
        .skip(skip)
        .limit(limitNum),
      Dog.countDocuments(filter),
    ]);

    const totalPages = Math.ceil(total / limitNum);

    res.json({
      dogs: dogs.map((dog) => ({
        id: dog._id,
        name: dog.name,
        description: dog.description,
        owner: dog.owner.username,
        adoptionMessage: dog.adoptionMessage || null,
        adoptedAt: dog.adoptedAt,
        createdAt: dog.createdAt,
      })),
      pagination: {
        currentPage: pageNum,
        totalPages,
        totalDogs: total,
        hasNextPage: pageNum < totalPages,
        hasPrevPage: pageNum > 1,
      },
    });
  } catch (error) {
    console.error("Get adopted dogs error:", error);
    res.status(500).json({ error: "Internal server error" });
  }
};

module.exports = {
  registerDog,
  adoptDog,
  removeDog,
  getMyRegisteredDogs,
  getMyAdoptedDogs,
};
