const express = require("express");
const bcrypt = require("bcryptjs");
const jwt = require("jsonwebtoken");
const passport = require("passport");
const User = require("../models/User");
const auth = require("../middleware/auth");
const { requiredFields, validatePassword } = require("../utils/validation");

const router = express.Router();

const createToken = (userId) => {
  return jwt.sign({ id: userId }, process.env.JWT_SECRET, {
    expiresIn: "7d",
  });
};

const publicUserFields = "-password";

const clientUrl = process.env.CLIENT_URL || "http://localhost:3000";

router.post("/register", async (req, res) => {
  try {
    const { fullName, username, email, password } = req.body;
    const requiredError = requiredFields(req.body, ["fullName", "username", "email", "password"]);
    const passwordError = validatePassword(password);

    if (requiredError) {
      return res.status(400).json({
        success: false,
        data: {},
        message: requiredError,
      });
    }

    if (passwordError) {
      return res.status(400).json({
        success: false,
        data: {},
        message: passwordError,
      });
    }

    const existingUser = await User.findOne({
      $or: [{ email: email.toLowerCase() }, { username }],
    });

    if (existingUser) {
      return res.status(409).json({
        success: false,
        data: {},
        message: "User already exists",
      });
    }

    const hashedPassword = await bcrypt.hash(password, 10);

    const user = await User.create({
      fullName,
      username,
      email: email.toLowerCase(),
      password: hashedPassword,
      accountStatus: "pending",
    });

    const createdUser = await User.findById(user._id).select(publicUserFields);

    return res.status(201).json({
      success: true,
      data: { user: createdUser },
      message: "Registration successful. Account pending admin approval",
    });
  } catch (error) {
    return res.status(500).json({
      success: false,
      data: {},
      message: "Registration failed",
    });
  }
});

router.post("/login", async (req, res) => {
  try {
    const { email, password } = req.body;
    const requiredError = requiredFields(req.body, ["email", "password"]);
    const passwordError = validatePassword(password);

    if (requiredError) {
      return res.status(400).json({
        success: false,
        data: {},
        message: requiredError,
      });
    }

    if (passwordError) {
      return res.status(400).json({
        success: false,
        data: {},
        message: passwordError,
      });
    }

    const user = await User.findOne({ email: email.toLowerCase() });

    if (!user || !user.password) {
      return res.status(401).json({
        success: false,
        data: {},
        message: "Invalid credentials",
      });
    }

    const isMatch = await bcrypt.compare(password, user.password);

    if (!isMatch) {
      return res.status(401).json({
        success: false,
        data: {},
        message: "Invalid credentials",
      });
    }

    if (user.accountStatus !== "active") {
      return res.status(403).json({
        success: false,
        data: {},
        message: "Account pending admin approval",
      });
    }

    const token = createToken(user._id);
    const loggedInUser = await User.findById(user._id).select(publicUserFields);

    return res.status(200).json({
      success: true,
      data: {
        token,
        user: loggedInUser,
      },
      message: "Login successful",
    });
  } catch (error) {
    return res.status(500).json({
      success: false,
      data: {},
      message: "Login failed",
    });
  }
});

router.get(
  "/google",
  passport.authenticate("google", {
    scope: ["profile", "email"],
    session: false,
  })
);

router.get(
  "/google/callback",
  passport.authenticate("google", {
    failureRedirect: `${clientUrl}/login?error=Google%20login%20failed`,
    session: false,
  }),
  (req, res) => {
    if (req.user.accountStatus !== "active") {
      return res.redirect(`${clientUrl}/login?error=Account%20pending%20admin%20approval`);
    }

    const token = createToken(req.user._id);
    return res.redirect(`${clientUrl}/login?token=${token}`);
  }
);

router.get("/me", auth, async (req, res) => {
  return res.status(200).json({
    success: true,
    data: { user: req.user },
    message: "User fetched successfully",
  });
});

router.post("/logout", (req, res) => {
  res.clearCookie("token");
  return res.status(200).json({
    success: true,
    data: {},
    message: "Logout successful",
  });
});

module.exports = router;
