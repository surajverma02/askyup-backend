const bcrypt = require("bcryptjs");
const dotenv = require("dotenv");
const mongoose = require("mongoose");
const connectDB = require("./config/db");
const Answer = require("./models/Answer");
const Comment = require("./models/Comment");
const Question = require("./models/Question");
const User = require("./models/User");

dotenv.config();

const users = [
  {
    fullName: "AskHub Admin",
    username: "admin",
    email: "admin@askhub.com",
    password: "Admin@123",
    role: "admin",
    accountStatus: "active",
    isEmailVerified: true,
    bio: "AskHub platform administrator.",
    skills: ["moderation", "community"],
  },
  {
    fullName: "Maya Chen",
    username: "maya",
    email: "maya@example.com",
    password: "User@123",
    accountStatus: "active",
    isEmailVerified: true,
    location: "San Francisco, CA",
    bio: "Frontend engineer who loves React and accessible UI.",
    skills: ["react", "javascript", "css"],
  },
  {
    fullName: "Arjun Patel",
    username: "arjun",
    email: "arjun@example.com",
    password: "User@123",
    accountStatus: "active",
    isEmailVerified: true,
    location: "Bengaluru, India",
    bio: "Backend developer working with Node.js and MongoDB.",
    skills: ["node", "express", "mongodb"],
  },
  {
    fullName: "Nora Smith",
    username: "nora",
    email: "nora@example.com",
    password: "User@123",
    accountStatus: "active",
    isEmailVerified: true,
    location: "Austin, TX",
    bio: "Full-stack builder and mentor.",
    skills: ["full-stack", "api", "deployment"],
  },
];

const seed = async () => {
  try {
    await connectDB();

    await Promise.all([
      Comment.deleteMany({}),
      Answer.deleteMany({}),
      Question.deleteMany({}),
      User.deleteMany({}),
    ]);

    const hashedUsers = await Promise.all(
      users.map(async (user) => ({
        ...user,
        password: await bcrypt.hash(user.password, 10),
      }))
    );

    const createdUsers = await User.insertMany(hashedUsers);
    const [admin, maya, arjun, nora] = createdUsers;

    const questions = await Question.insertMany([
      {
        title: "How do I structure authentication context in React?",
        description:
          "I am building a React app with JWT auth and want to persist the logged-in user without making the UI feel jumpy on refresh.",
        tags: ["react", "auth", "jwt"],
        author: maya._id,
        upvotes: [arjun._id, nora._id],
        viewCount: 24,
      },
      {
        title: "Best way to model questions and answers in MongoDB?",
        description:
          "Should answers be embedded in a question document or stored as their own collection when the app needs comments and upvotes?",
        tags: ["mongodb", "mongoose", "schema"],
        author: arjun._id,
        upvotes: [maya._id],
        viewCount: 18,
      },
      {
        title: "How can I protect admin routes in Express?",
        description:
          "I already verify JWT tokens. What is the cleanest way to restrict some routes to admin users only?",
        tags: ["node", "express", "authorization"],
        author: nora._id,
        upvotes: [admin._id, maya._id],
        viewCount: 31,
      },
      {
        title: "Tailwind dark mode is not applying after refresh",
        description:
          "The dark class is toggled correctly when I click the button, but refreshing the page resets the UI to light mode.",
        tags: ["tailwind", "react", "dark-mode"],
        author: maya._id,
        upvotes: [nora._id],
        viewCount: 12,
      },
      {
        title: "How do I seed related documents with Mongoose?",
        description:
          "I want to create users first, then questions, then answers that reference those questions and users.",
        tags: ["mongoose", "seed", "mongodb"],
        author: arjun._id,
        upvotes: [maya._id, admin._id],
        viewCount: 27,
      },
    ]);

    const answers = await Answer.insertMany([
      {
        questionId: questions[0]._id,
        author: arjun._id,
        body: "Keep the token and user in localStorage, hydrate them once in your provider, and expose an isLoading flag while that hydration happens.",
        upvotes: [maya._id, nora._id],
        isBestAnswer: true,
      },
      {
        questionId: questions[0]._id,
        author: nora._id,
        body: "An Axios interceptor helps too, because every request can pick up the current token without each component knowing about auth headers.",
        upvotes: [maya._id],
      },
      {
        questionId: questions[1]._id,
        author: nora._id,
        body: "Use separate collections for answers and comments. It keeps large questions from becoming huge documents and makes moderation easier.",
        upvotes: [arjun._id],
        isBestAnswer: true,
      },
      {
        questionId: questions[2]._id,
        author: admin._id,
        body: "Split the check into two middleware functions: one authenticates the token, the next checks req.user.role === 'admin'.",
        upvotes: [nora._id, maya._id],
        isBestAnswer: true,
      },
      {
        questionId: questions[3]._id,
        author: arjun._id,
        body: "Persist the theme in localStorage and apply the dark class to document.documentElement inside a useEffect.",
        upvotes: [maya._id],
        isBestAnswer: true,
      },
      {
        questionId: questions[4]._id,
        author: maya._id,
        body: "Store the created documents in variables after insertMany. Then use their _id values when creating dependent documents.",
        upvotes: [arjun._id],
        isBestAnswer: true,
      },
    ]);

    await Promise.all([
      Question.findByIdAndUpdate(questions[0]._id, {
        status: "answered",
        acceptedAnswer: answers[0]._id,
      }),
      Question.findByIdAndUpdate(questions[1]._id, {
        status: "answered",
        acceptedAnswer: answers[2]._id,
      }),
      Question.findByIdAndUpdate(questions[2]._id, {
        status: "answered",
        acceptedAnswer: answers[3]._id,
      }),
      Question.findByIdAndUpdate(questions[3]._id, {
        status: "answered",
        acceptedAnswer: answers[4]._id,
      }),
      Question.findByIdAndUpdate(questions[4]._id, {
        status: "answered",
        acceptedAnswer: answers[5]._id,
      }),
    ]);

    console.log("AskHub seed data created successfully");
    console.log("Admin login: admin@askhub.com / Admin@123");
    await mongoose.connection.close();
    process.exit(0);
  } catch (error) {
    console.error(`Seed failed: ${error.message}`);
    await mongoose.connection.close();
    process.exit(1);
  }
};

seed();

