const passwordPattern = /^(?=.*[A-Z])(?=.*\d).{8,}$/;

const requiredFields = (body, fields) => {
  const missingFields = fields.filter((field) => {
    return body[field] === undefined || body[field] === null || String(body[field]).trim() === "";
  });

  if (missingFields.length) {
    return `Missing required field${missingFields.length > 1 ? "s" : ""}: ${missingFields.join(", ")}`;
  }

  return "";
};

const validatePassword = (password) => {
  if (!password) {
    return "Password is required";
  }

  if (password.length < 8) {
    return "Password must be at least 8 characters long";
  }

  if (!/[A-Z]/.test(password)) {
    return "Password must include at least 1 uppercase letter";
  }

  if (!/\d/.test(password)) {
    return "Password must include at least 1 number";
  }

  if (!passwordPattern.test(password)) {
    return "Password must be at least 8 characters and include 1 uppercase letter and 1 number";
  }

  return "";
};

module.exports = {
  passwordPattern,
  requiredFields,
  validatePassword,
};

