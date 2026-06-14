const express = require("express");
const User = require("../models/User");
const auth = require("../middleware/auth");

const router = express.Router();

const respond = (res, statusCode, success, data, message) => {
  return res.status(statusCode).json({ success, data, message });
};

const publicProfileFields = "fullName username gender age location bio skills socialLinks profilePhoto role accountStatus createdAt";
const privateProfileFields = "-password";
const editableProfileFields = [
  "fullName",
  "username",
  "gender",
  "age",
  "location",
  "bio",
  "skills",
  "socialLinks",
  "profilePhoto",
];

router.get("/:username", async (req, res) => {
  try {
    const user = await User.findOne({ username: req.params.username }).select(publicProfileFields);

    if (!user) {
      return respond(res, 404, false, {}, "User not found");
    }

    return respond(res, 200, true, { user }, "User profile fetched successfully");
  } catch (error) {
    return respond(res, 500, false, {}, "Failed to fetch user profile");
  }
});

router.put("/profile", auth, async (req, res) => {
  try {
    const updates = {};

    editableProfileFields.forEach((field) => {
      if (req.body[field] !== undefined) {
        updates[field] = req.body[field];
      }
    });

    if (updates.username) {
      const existingUser = await User.findOne({
        username: updates.username,
        _id: { $ne: req.user._id },
      });

      if (existingUser) {
        return respond(res, 409, false, {}, "Username already exists");
      }
    }

    const user = await User.findByIdAndUpdate(req.user._id, updates, {
      new: true,
      runValidators: true,
    }).select(privateProfileFields);

    return respond(res, 200, true, { user }, "Profile updated successfully");
  } catch (error) {
    return respond(res, 500, false, {}, "Failed to update profile");
  }
});

router.put("/deactivate", auth, async (req, res) => {
  try {
    const user = await User.findByIdAndUpdate(
      req.user._id,
      { accountStatus: "inactive" },
      { new: true }
    ).select(privateProfileFields);

    return respond(res, 200, true, { user }, "Account deactivated successfully");
  } catch (error) {
    return respond(res, 500, false, {}, "Failed to deactivate account");
  }
});

module.exports = router;

