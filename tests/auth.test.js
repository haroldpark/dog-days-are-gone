const request = require("supertest");
const { expect } = require("chai");
const mongoose = require("mongoose");
const app = require("../app");
const User = require("../models/User");

describe("Authentication", () => {
  before(async () => {
    if (mongoose.connection.readyState === 0) {
      await mongoose.connect(
        process.env.MONGODB_URI || "mongodb://localhost:27017/dog_adoption_test"
      );
    }
  });

  beforeEach(async () => {
    await User.deleteMany({});
  });

  after(async () => {
    await mongoose.connection.close();
  });

  describe("POST /api/auth/register", () => {
    it("should register a new user successfully", async () => {
      const userData = {
        username: "testuser",
        password: "password123",
      };

      const res = await request(app)
        .post("/api/auth/register")
        .send(userData)
        .expect(201);

      expect(res.body).to.have.property(
        "message",
        "User registered successfully"
      );
      expect(res.body).to.have.property("token");
      expect(res.body.user).to.have.property("username", "testuser");
    });

    it("should return error for missing username", async () => {
      const res = await request(app)
        .post("/api/auth/register")
        .send({ password: "password123" })
        .expect(400);

      expect(res.body).to.have.property(
        "error",
        "Username and password are required"
      );
    });

    it("should return error for short password", async () => {
      const res = await request(app)
        .post("/api/auth/register")
        .send({ username: "testuser", password: "123" })
        .expect(400);

      expect(res.body).to.have.property(
        "error",
        "Password must be at least 6 characters long"
      );
    });

    it("should return error for duplicate username", async () => {
      const userData = { username: "testuser", password: "password123" };

      await request(app).post("/api/auth/register").send(userData);

      const res = await request(app)
        .post("/api/auth/register")
        .send(userData)
        .expect(409);

      expect(res.body).to.have.property("error", "Username already exists");
    });
  });

  describe("POST /api/auth/login", () => {
    beforeEach(async () => {
      await request(app)
        .post("/api/auth/register")
        .send({ username: "testuser", password: "password123" });
    });

    it("should login successfully with valid credentials", async () => {
      const res = await request(app)
        .post("/api/auth/login")
        .send({ username: "testuser", password: "password123" })
        .expect(200);

      expect(res.body).to.have.property("message", "Login successful");
      expect(res.body).to.have.property("token");
      expect(res.body.user).to.have.property("username", "testuser");
    });

    it("should return error for invalid username", async () => {
      const res = await request(app)
        .post("/api/auth/login")
        .send({ username: "wronguser", password: "password123" })
        .expect(401);

      expect(res.body).to.have.property("error", "Invalid credentials");
    });

    it("should return error for invalid password", async () => {
      const res = await request(app)
        .post("/api/auth/login")
        .send({ username: "testuser", password: "wrongpassword" })
        .expect(401);

      expect(res.body).to.have.property("error", "Invalid credentials");
    });
  });
});
