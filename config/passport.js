const GoogleStrategy = require("passport-google-oauth20").Strategy;
const User = require("../models/User");

const configurePassport = (passport) => {
  passport.use(
    new GoogleStrategy(
      {
        clientID: process.env.GOOGLE_CLIENT_ID,
        clientSecret: process.env.GOOGLE_CLIENT_SECRET,
        callbackURL: process.env.GOOGLE_CALLBACK_URL,
      },
      async (accessToken, refreshToken, profile, done) => {
        try {
          const email = profile.emails?.[0]?.value;

          if (!email) {
            return done(null, false, { message: "Google account email is required" });
          }

          let user = await User.findOne({
            $or: [{ googleId: profile.id }, { email }],
          });

          if (!user) {
            const baseUsername = email.split("@")[0].replace(/[^a-zA-Z0-9_]/g, "");
            let username = baseUsername || `google_${profile.id}`;
            let suffix = 1;

            while (await User.findOne({ username })) {
              username = `${baseUsername}${suffix}`;
              suffix += 1;
            }

            user = await User.create({
              fullName: profile.displayName,
              username,
              email,
              googleId: profile.id,
              profilePhoto: profile.photos?.[0]?.value,
              accountStatus: "pending",
              isEmailVerified: true,
            });
          } else if (!user.googleId) {
            user.googleId = profile.id;
            user.isEmailVerified = true;
            await user.save();
          }

          return done(null, user);
        } catch (error) {
          return done(error, null);
        }
      }
    )
  );
};

module.exports = configurePassport;

