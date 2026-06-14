const express = require("express");
const mongoose = require("mongoose");
const User = require("../models/User");
const Question = require("../models/Question");
const Answer = require("../models/Answer");
const Comment = require("../models/Comment");
const auth = require("../middleware/auth");
const isAdmin = require("../middleware/isAdmin");

const router = express.Router();

const respond = (res, statusCode, success, data, message) => {
  return res.status(statusCode).json({ success, data, message });
};

const authorFields = "fullName username profilePhoto role accountStatus";

const isValidId = (id) => mongoose.Types.ObjectId.isValid(id);

const deleteQuestionWithChildren = async (questionId) => {
  const answers = await Answer.find({ questionId }).select("_id");
  const answerIds = answers.map((answer) => answer._id);

  await Promise.all([
    Comment.deleteMany({ answerId: { $in: answerIds } }),
    Answer.deleteMany({ questionId }),
    Question.findByIdAndDelete(questionId),
  ]);
};

router.use(auth, isAdmin);

router.get("/users", async (req, res) => {
  try {
    const users = await User.find().select("-password").sort({ createdAt: -1 });

    return respond(res, 200, true, { users }, "Users fetched successfully");
  } catch (error) {
    return respond(res, 500, false, {}, "Failed to fetch users");
  }
});

router.put("/users/:id/approve", async (req, res) => {
  try {
    if (!isValidId(req.params.id)) {
      return respond(res, 400, false, {}, "Invalid user id");
    }

    const user = await User.findByIdAndUpdate(
      req.params.id,
      { accountStatus: "active" },
      { new: true, runValidators: true }
    ).select("-password");

    if (!user) {
      return respond(res, 404, false, {}, "User not found");
    }

    return respond(res, 200, true, { user }, "User approved successfully");
  } catch (error) {
    return respond(res, 500, false, {}, "Failed to approve user");
  }
});

router.put("/users/:id/toggle", async (req, res) => {
  try {
    if (!isValidId(req.params.id)) {
      return respond(res, 400, false, {}, "Invalid user id");
    }

    const user = await User.findById(req.params.id).select("-password");

    if (!user) {
      return respond(res, 404, false, {}, "User not found");
    }

    user.accountStatus = user.accountStatus === "active" ? "inactive" : "active";
    await user.save();

    return respond(res, 200, true, { user }, "User status toggled successfully");
  } catch (error) {
    return respond(res, 500, false, {}, "Failed to toggle user status");
  }
});

router.get("/questions", async (req, res) => {
  try {
    const questions = await Question.find()
      .populate("author", authorFields)
      .populate("acceptedAnswer")
      .sort({ createdAt: -1 });

    return respond(res, 200, true, { questions }, "Questions fetched successfully");
  } catch (error) {
    return respond(res, 500, false, {}, "Failed to fetch questions");
  }
});

router.delete("/questions/:id", async (req, res) => {
  try {
    if (!isValidId(req.params.id)) {
      return respond(res, 400, false, {}, "Invalid question id");
    }

    const question = await Question.findById(req.params.id);

    if (!question) {
      return respond(res, 404, false, {}, "Question not found");
    }

    await deleteQuestionWithChildren(question._id);

    return respond(res, 200, true, { questionId: req.params.id }, "Question deleted successfully");
  } catch (error) {
    return respond(res, 500, false, {}, "Failed to delete question");
  }
});

router.get("/stats", async (req, res) => {
  try {
    const [
      totalUsers,
      pendingUsers,
      activeUsers,
      inactiveUsers,
      totalQuestions,
      openQuestions,
      answeredQuestions,
      totalAnswers,
      totalComments,
    ] = await Promise.all([
      User.countDocuments(),
      User.countDocuments({ accountStatus: "pending" }),
      User.countDocuments({ accountStatus: "active" }),
      User.countDocuments({ accountStatus: "inactive" }),
      Question.countDocuments(),
      Question.countDocuments({ status: "open" }),
      Question.countDocuments({ status: "answered" }),
      Answer.countDocuments(),
      Comment.countDocuments(),
    ]);

    return respond(
      res,
      200,
      true,
      {
        stats: {
          users: {
            total: totalUsers,
            pending: pendingUsers,
            active: activeUsers,
            inactive: inactiveUsers,
          },
          questions: {
            total: totalQuestions,
            open: openQuestions,
            answered: answeredQuestions,
          },
          answers: {
            total: totalAnswers,
          },
          comments: {
            total: totalComments,
          },
        },
      },
      "Stats fetched successfully"
    );
  } catch (error) {
    return respond(res, 500, false, {}, "Failed to fetch stats");
  }
});

module.exports = router;

