const isActive = (req, res, next) => {
  if (!req.user || req.user.accountStatus !== "active") {
    return res.status(403).json({
      success: false,
      data: {},
      message: "Account pending admin approval",
    });
  }

  next();
};

module.exports = isActive;
