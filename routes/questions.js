const express = require("express");
const mongoose = require("mongoose");
const Question = require("../models/Question");
const Answer = require("../models/Answer");
const Comment = require("../models/Comment");
const auth = require("../middleware/auth");
const isActive = require("../middleware/isActive");

const router = express.Router();

const respond = (res, statusCode, success, data, message) => {
  return res.status(statusCode).json({ success, data, message });
};

const authorFields = "fullName username profilePhoto role accountStatus";

const isValidId = (id) => mongoose.Types.ObjectId.isValid(id);

const escapeRegExp = (value) => {
  return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
};

const normalizeTags = (tags) => {
  if (!tags) {
    return [];
  }

  if (Array.isArray(tags)) {
    return tags.map((tag) => String(tag).trim()).filter(Boolean);
  }

  return String(tags)
    .split(",")
    .map((tag) => tag.trim())
    .filter(Boolean);
};

const deleteQuestionWithChildren = async (questionId) => {
  const answers = await Answer.find({ questionId }).select("_id");
  const answerIds = answers.map((answer) => answer._id);

  await Promise.all([
    Comment.deleteMany({ answerId: { $in: answerIds } }),
    Answer.deleteMany({ questionId }),
    Question.findByIdAndDelete(questionId),
  ]);
};

router.get("/", async (req, res) => {
  try {
    const { search, tag } = req.query;
    const page = Math.max(parseInt(req.query.page, 10) || 1, 1);
    const limit = Math.min(Math.max(parseInt(req.query.limit, 10) || 10, 1), 50);
    const skip = (page - 1) * limit;
    const filter = {};

    if (search) {
      const searchRegex = new RegExp(escapeRegExp(String(search)), "i");
      filter.$or = [{ title: searchRegex }, { description: searchRegex }];
    }

    if (tag) {
      filter.tags = { $in: normalizeTags(tag) };
    }

    const [questions, total] = await Promise.all([
      Question.find(filter)
        .populate("author", authorFields)
        .populate("acceptedAnswer")
        .sort({ createdAt: -1 })
        .skip(skip)
        .limit(limit),
      Question.countDocuments(filter),
    ]);

    return respond(
      res,
      200,
      true,
      {
        questions,
        pagination: {
          page,
          limit,
          total,
          pages: Math.ceil(total / limit),
        },
      },
      "Questions fetched successfully"
    );
  } catch (error) {
    return respond(res, 500, false, {}, "Failed to fetch questions");
  }
});

router.get("/:id", async (req, res) => {
  try {
    if (!isValidId(req.params.id)) {
      return respond(res, 400, false, {}, "Invalid question id");
    }

    const question = await Question.findByIdAndUpdate(
      req.params.id,
      { $inc: { viewCount: 1 } },
      { new: true }
    )
      .populate("author", authorFields)
      .populate({
        path: "acceptedAnswer",
        populate: { path: "author", select: authorFields },
      });

    if (!question) {
      return respond(res, 404, false, {}, "Question not found");
    }

    return respond(res, 200, true, { question }, "Question fetched successfully");
  } catch (error) {
    return respond(res, 500, false, {}, "Failed to fetch question");
  }
});

router.post("/", auth, isActive, async (req, res) => {
  try {
    const { title, description, tags } = req.body;

    if (!title || !description) {
      return respond(res, 400, false, {}, "Title and description are required");
    }

    const question = await Question.create({
      title,
      description,
      tags: normalizeTags(tags),
      author: req.user._id,
    });

    const createdQuestion = await Question.findById(question._id).populate("author", authorFields);

    return respond(res, 201, true, { question: createdQuestion }, "Question created successfully");
  } catch (error) {
    return respond(res, 500, false, {}, "Failed to create question");
  }
});

router.delete("/:id", auth, async (req, res) => {
  try {
    if (!isValidId(req.params.id)) {
      return respond(res, 400, false, {}, "Invalid question id");
    }

    const question = await Question.findById(req.params.id);

    if (!question) {
      return respond(res, 404, false, {}, "Question not found");
    }

    if (question.author.toString() !== req.user._id.toString()) {
      return respond(res, 403, false, {}, "You can only delete your own question");
    }

    await deleteQuestionWithChildren(question._id);

    return respond(res, 200, true, { questionId: req.params.id }, "Question deleted successfully");
  } catch (error) {
    return respond(res, 500, false, {}, "Failed to delete question");
  }
});

router.put("/:id/upvote", auth, isActive, async (req, res) => {
  try {
    if (!isValidId(req.params.id)) {
      return respond(res, 400, false, {}, "Invalid question id");
    }

    const question = await Question.findById(req.params.id);

    if (!question) {
      return respond(res, 404, false, {}, "Question not found");
    }

    const hasUpvoted = question.upvotes.some((userId) => {
      return userId.toString() === req.user._id.toString();
    });

    if (hasUpvoted) {
      question.upvotes.pull(req.user._id);
    } else {
      question.upvotes.push(req.user._id);
    }

    await question.save();
    await question.populate("author", authorFields);

    return respond(
      res,
      200,
      true,
      { question, upvoted: !hasUpvoted },
      hasUpvoted ? "Question upvote removed" : "Question upvoted successfully"
    );
  } catch (error) {
    return respond(res, 500, false, {}, "Failed to update question upvote");
  }
});

module.exports = router;

