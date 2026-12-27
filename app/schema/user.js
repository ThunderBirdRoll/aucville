import mongoose from "mongoose";

const userSchema = new mongoose.Schema(
{
    username: {
      type: String,
      required: true
    }
    ,
    email:{
        type: String,
        required: true
    },
    password: {
      type: String,
      required: true
    },
    contact:{
    type:String
    },
    address: {
     addressline1: String,
     addressline2: String,
     city: String,
     state: String,
     zip: String,
     country: String      
    },
    stripeAccountId: {
      type: String,
      default: null
    },
    stripeOnboardingDone: { type: Boolean, default: false },
    // password reset (token is stored hashed, never in plain text)
    resetToken: { type: String, default: null },
    resetTokenExpiry: { type: Date, default: null },
    // email verification (token is stored hashed, never in plain text)
    emailVerified: { type: Date, default: null },
    verificationToken: { type: String, default: null },
    verificationTokenExpiry: { type: Date, default: null },
},
{
    timestamps: true,
}
);



export default mongoose.models.User ||
  mongoose.model("User", userSchema);