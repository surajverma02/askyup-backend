const express = require("express");
const mongoose = require("mongoose");
const Answer = require("../models/Answer");
const Question = require("../models/Question");
const auth = require("../middleware/auth");
const isActive = require("../middleware/isActive");

const router = express.Router();

const respond = (res, statusCode, success, data, message) => {
  return res.status(statusCode).json({ success, data, message });
};

const authorFields = "fullName username profilePhoto role accountStatus";

const isValidId = (id) => mongoose.Types.ObjectId.isValid(id);

router.get("/:questionId", async (req, res) => {
  try {
    if (!isValidId(req.params.questionId)) {
      return respond(res, 400, false, {}, "Invalid question id");
    }

    const answers = await Answer.find({ questionId: req.params.questionId })
      .populate("author", authorFields)
      .sort({ isBestAnswer: -1, createdAt: 1 });

    return respond(res, 200, true, { answers }, "Answers fetched successfully");
  } catch (error) {
    return respond(res, 500, false, {}, "Failed to fetch answers");
  }
});

router.post("/", auth, isActive, async (req, res) => {
  try {
    const { questionId, body } = req.body;

    if (!questionId || !body) {
      return respond(res, 400, false, {}, "Question id and body are required");
    }

    if (!isValidId(questionId)) {
      return respond(res, 400, false, {}, "Invalid question id");
    }

    const question = await Question.findById(questionId);

    if (!question) {
      return respond(res, 404, false, {}, "Question not found");
    }

    const answer = await Answer.create({
      questionId,
      author: req.user._id,
      body,
    });

    const createdAnswer = await Answer.findById(answer._id).populate("author", authorFields);

    return respond(res, 201, true, { answer: createdAnswer }, "Answer posted successfully");
  } catch (error) {
    return respond(res, 500, false, {}, "Failed to post answer");
  }
});

router.put("/:id/upvote", auth, isActive, async (req, res) => {
  try {
    if (!isValidId(req.params.id)) {
      return respond(res, 400, false, {}, "Invalid answer id");
    }

    const answer = await Answer.findById(req.params.id);

    if (!answer) {
      return respond(res, 404, false, {}, "Answer not found");
    }

    const hasUpvoted = answer.upvotes.some((userId) => {
      return userId.toString() === req.user._id.toString();
    });

    if (hasUpvoted) {
      answer.upvotes.pull(req.user._id);
    } else {
      answer.upvotes.push(req.user._id);
    }

    await answer.save();
    await answer.populate("author", authorFields);

    return respond(
      res,
      200,
      true,
      { answer, upvoted: !hasUpvoted },
      hasUpvoted ? "Answer upvote removed" : "Answer upvoted successfully"
    );
  } catch (error) {
    return respond(res, 500, false, {}, "Failed to update answer upvote");
  }
});

router.put("/:id/best", auth, async (req, res) => {
  try {
    if (!isValidId(req.params.id)) {
      return respond(res, 400, false, {}, "Invalid answer id");
    }

    const answer = await Answer.findById(req.params.id);

    if (!answer) {
      return respond(res, 404, false, {}, "Answer not found");
    }

    const question = await Question.findById(answer.questionId);

    if (!question) {
      return respond(res, 404, false, {}, "Question not found");
    }

    if (question.author.toString() !== req.user._id.toString()) {
      return respond(res, 403, false, {}, "Only the question author can mark best answer");
    }

    await Answer.updateMany({ questionId: question._id }, { isBestAnswer: false });

    answer.isBestAnswer = true;
    await answer.save();

    question.status = "answered";
    question.acceptedAnswer = answer._id;
    await question.save();

    const bestAnswer = await Answer.findById(answer._id).populate("author", authorFields);

    return respond(res, 200, true, { answer: bestAnswer }, "Best answer marked successfully");
  } catch (error) {
    return respond(res, 500, false, {}, "Failed to mark best answer");
  }
});

module.exports = router;

