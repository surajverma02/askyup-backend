const express = require("express");
const mongoose = require("mongoose");
const Comment = require("../models/Comment");
const Answer = require("../models/Answer");
const auth = require("../middleware/auth");
const isActive = require("../middleware/isActive");

const router = express.Router();

const respond = (res, statusCode, success, data, message) => {
  return res.status(statusCode).json({ success, data, message });
};

const authorFields = "fullName username profilePhoto role accountStatus";

const isValidId = (id) => mongoose.Types.ObjectId.isValid(id);

router.get("/:answerId", async (req, res) => {
  try {
    if (!isValidId(req.params.answerId)) {
      return respond(res, 400, false, {}, "Invalid answer id");
    }

    const comments = await Comment.find({ answerId: req.params.answerId })
      .populate("author", authorFields)
      .sort({ createdAt: 1 });

    return respond(res, 200, true, { comments }, "Comments fetched successfully");
  } catch (error) {
    return respond(res, 500, false, {}, "Failed to fetch comments");
  }
});

router.post("/", auth, isActive, async (req, res) => {
  try {
    const { answerId, body } = req.body;

    if (!answerId || !body) {
      return respond(res, 400, false, {}, "Answer id and body are required");
    }

    if (!isValidId(answerId)) {
      return respond(res, 400, false, {}, "Invalid answer id");
    }

    const answer = await Answer.findById(answerId);

    if (!answer) {
      return respond(res, 404, false, {}, "Answer not found");
    }

    const comment = await Comment.create({
      answerId,
      author: req.user._id,
      body,
    });

    const createdComment = await Comment.findById(comment._id).populate("author", authorFields);

    return respond(res, 201, true, { comment: createdComment }, "Comment posted successfully");
  } catch (error) {
    return respond(res, 500, false, {}, "Failed to post comment");
  }
});

module.exports = router;

