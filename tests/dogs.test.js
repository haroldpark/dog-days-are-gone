const request = require("supertest");
const { expect } = require("chai");
const mongoose = require("mongoose");
const app = require("../app");
const User = require("../models/User");
const Dog = require("../models/Dog");

describe("Dogs", () => {
  let userToken, userId, otherUserToken, otherUserId;

  before(async () => {
    if (mongoose.connection.readyState === 0) {
      await mongoose.connect(
        process.env.MONGODB_URI || "mongodb://localhost:27017/dog_adoption_test"
      );
    }
  });

  beforeEach(async () => {
    await User.deleteMany({});
    await Dog.deleteMany({});

    const user1 = await request(app)
      .post("/api/auth/register")
      .send({ username: "user1", password: "password123" });

    const user2 = await request(app)
      .post("/api/auth/register")
      .send({ username: "user2", password: "password123" });

    userToken = user1.body.token;
    userId = user1.body.user.id;
    otherUserToken = user2.body.token;
    otherUserId = user2.body.user.id;
  });

  after(async () => {
    await mongoose.connection.close();
  });

  describe("POST /api/dogs/register", () => {
    it("should register a dog successfully", async () => {
      const dogData = {
        name: "Buddy",
        description: "A friendly golden retriever",
      };

      const res = await request(app)
        .post("/api/dogs/register")
        .set("Authorization", `Bearer ${userToken}`)
        .send(dogData)
        .expect(201);

      expect(res.body).to.have.property(
        "message",
        "Dog registered successfully"
      );
      expect(res.body.dog).to.have.property("name", "Buddy");
      expect(res.body.dog).to.have.property("status", "available");
    });

    it("should return error without authentication", async () => {
      const res = await request(app)
        .post("/api/dogs/register")
        .send({ name: "Buddy", description: "A friendly dog" })
        .expect(401);

      expect(res.body).to.have.property("error", "Access token required");
    });

    it("should return error for missing name", async () => {
      const res = await request(app)
        .post("/api/dogs/register")
        .set("Authorization", `Bearer ${userToken}`)
        .send({ description: "A friendly dog" })
        .expect(400);

      expect(res.body).to.have.property(
        "error",
        "Name and description are required"
      );
    });
  });

  describe("POST /api/dogs/:dogId/adopt", () => {
    let dogId;

    beforeEach(async () => {
      const dogRes = await request(app)
        .post("/api/dogs/register")
        .set("Authorization", `Bearer ${userToken}`)
        .send({ name: "Buddy", description: "A friendly dog" });

      dogId = dogRes.body.dog.id;
    });

    it("should adopt a dog successfully", async () => {
      const res = await request(app)
        .post(`/api/dogs/${dogId}/adopt`)
        .set("Authorization", `Bearer ${otherUserToken}`)
        .send({ message: "Thank you for this wonderful dog!" })
        .expect(200);

      expect(res.body).to.have.property("message", "Dog adopted successfully");
      expect(res.body.dog).to.have.property("status", "adopted");
      expect(res.body.dog).to.have.property(
        "adoptionMessage",
        "Thank you for this wonderful dog!"
      );
    });

    it("should not allow adopting own dog", async () => {
      const res = await request(app)
        .post(`/api/dogs/${dogId}/adopt`)
        .set("Authorization", `Bearer ${userToken}`)
        .send({ message: "Adopting my own dog" })
        .expect(400);

      expect(res.body).to.have.property(
        "error",
        "You cannot adopt your own dog"
      );
    });

    it("should not allow adopting already adopted dog", async () => {
      // First adoption
      await request(app)
        .post(`/api/dogs/${dogId}/adopt`)
        .set("Authorization", `Bearer ${otherUserToken}`)
        .send({ message: "First adoption" });

      // Try to adopt again
      const res = await request(app)
        .post(`/api/dogs/${dogId}/adopt`)
        .set("Authorization", `Bearer ${otherUserToken}`)
        .send({ message: "Second adoption" })
        .expect(400);

      expect(res.body).to.have.property(
        "error",
        "Dog has already been adopted"
      );
    });
  });

  describe("DELETE /api/dogs/:dogId", () => {
    let dogId;

    beforeEach(async () => {
      const dogRes = await request(app)
        .post("/api/dogs/register")
        .set("Authorization", `Bearer ${userToken}`)
        .send({ name: "Buddy", description: "A friendly dog" });

      dogId = dogRes.body.dog.id;
    });

    it("should remove own dog successfully", async () => {
      const res = await request(app)
        .delete(`/api/dogs/${dogId}`)
        .set("Authorization", `Bearer ${userToken}`)
        .expect(200);

      expect(res.body).to.have.property("message", "Dog removed successfully");
    });

    it("should not allow removing other user's dog", async () => {
      const res = await request(app)
        .delete(`/api/dogs/${dogId}`)
        .set("Authorization", `Bearer ${otherUserToken}`)
        .expect(403);

      expect(res.body).to.have.property(
        "error",
        "You can only remove dogs you registered"
      );
    });

    it("should not allow removing adopted dog", async () => {
      // Adopt the dog first
      await request(app)
        .post(`/api/dogs/${dogId}/adopt`)
        .set("Authorization", `Bearer ${otherUserToken}`)
        .send({ message: "Adopting this dog" });

      const res = await request(app)
        .delete(`/api/dogs/${dogId}`)
        .set("Authorization", `Bearer ${userToken}`)
        .expect(400);

      expect(res.body).to.have.property(
        "error",
        "Cannot remove an adopted dog"
      );
    });
  });

  describe("GET /api/dogs/my-registered", () => {
    beforeEach(async () => {
      await request(app)
        .post("/api/dogs/register")
        .set("Authorization", `Bearer ${userToken}`)
        .send({ name: "Buddy", description: "A friendly dog" });

      await request(app)
        .post("/api/dogs/register")
        .set("Authorization", `Bearer ${userToken}`)
        .send({ name: "Max", description: "An energetic dog" });
    });

    it("should get user's registered dogs", async () => {
      const res = await request(app)
        .get("/api/dogs/my-registered")
        .set("Authorization", `Bearer ${userToken}`)
        .expect(200);

      expect(res.body.dogs).to.have.length(2);
      expect(res.body.pagination).to.have.property("totalDogs", 2);
    });

    it("should filter by status", async () => {
      const res = await request(app)
        .get("/api/dogs/my-registered?status=available")
        .set("Authorization", `Bearer ${userToken}`)
        .expect(200);

      expect(res.body.dogs).to.have.length(2);
      res.body.dogs.forEach((dog) => {
        expect(dog.status).to.equal("available");
      });
    });
  });
});
