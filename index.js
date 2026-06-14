const express = require("express");
const cors = require("cors");
const cookieParser = require("cookie-parser");
const dotenv = require("dotenv");
const passport = require("passport");
const connectDB = require("./config/db");
const configurePassport = require("./config/passport");

dotenv.config();

const app = express();
const PORT = process.env.PORT || 5000;
const CLIENT_URL = process.env.CLIENT_URL || "http://localhost:3000";

connectDB();
configurePassport(passport);

app.use(
  cors({
    origin: CLIENT_URL,
    credentials: true,
  })
);
app.use(express.json());
app.use(cookieParser());
app.use(passport.initialize());

app.get("/", (req, res) => {
  res.status(200).json({
    success: true,
    data: {},
    message: "AskHub API is running",
  });
});

app.use("/api/auth", require("./routes/auth"));
app.use("/api/users", require("./routes/users"));
app.use("/api/questions", require("./routes/questions"));
app.use("/api/answers", require("./routes/answers"));
app.use("/api/comments", require("./routes/comments"));
app.use("/api/admin", require("./routes/admin"));

app.use((req, res) => {
  res.status(404).json({
    success: false,
    data: {},
    message: "Route not found",
  });
});

app.use((error, req, res, next) => {
  res.status(error.status || 500).json({
    success: false,
    data: {},
    message: error.message || "Server error",
  });
});

app.listen(PORT, () => {
  console.log(`AskHub server running on port ${PORT}`);
});

