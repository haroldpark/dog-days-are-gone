const mongoose = require("mongoose");

const dogSchema = new mongoose.Schema(
  {
    name: {
      type: String,
      required: true,
      trim: true,
      maxlength: 50,
    },
    description: {
      type: String,
      required: true,
      trim: true,
      maxlength: 500,
    },
    owner: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
    },
    adopter: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      default: null,
    },
    adoptionMessage: {
      type: String,
      trim: true,
      maxlength: 200,
    },
    status: {
      type: String,
      enum: ["available", "adopted"],
      default: "available",
    },
    adoptedAt: {
      type: Date,
    },
  },
  {
    timestamps: true,
  }
);

dogSchema.index({ owner: 1, status: 1 });
dogSchema.index({ adopter: 1 });

module.exports = mongoose.model("Dog", dogSchema);
