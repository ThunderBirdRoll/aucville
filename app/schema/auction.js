import mongoose from "mongoose";

const AuctionSchema = new mongoose.Schema(
  {
    owner: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User"
    },
    bids: [
      {
        bidder: {
          type: mongoose.Schema.Types.ObjectId,
          ref: "User"
        },
        amount: {
          type: Number
        },
      }
    ],
    buyer: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User"
    },
    finalPrice: {
      type: Number
    },
    title: {
      type: String,
      required: true,
      trim: true,
      maxlength: 200,
    },

    imageUrl: {
      type: String,
      required: true,
    },

    startingPrice: {
      type: Number,
      required: true,
      min: 1
    },

    category: {
      type: String,
      required: true,
    },

    endTime: {
      type: Date,
      required: true,
    },

    // "shipping" (FedEx, default) or "pickup" (local pickup only — no package details needed)
    deliveryMethod: {
      type: String,
      enum: ["shipping", "pickup"],
      default: "shipping",
    },

    packageDetails: {
      weight: {
        type: Number,
        required: function () { return this.deliveryMethod !== "pickup"; },
        min: 0.1,
        max: 50,
      },

      length: {
        type: Number,
        required: function () { return this.deliveryMethod !== "pickup"; },
        max: 60,
      },

      width: {
        type: Number,
        required: function () { return this.deliveryMethod !== "pickup"; },
        max: 30,
      },

      height: {
        type: Number,
        required: function () { return this.deliveryMethod !== "pickup"; },
        max: 30,
      },
    },
    isVerify: {
      type: Boolean,
      default: true,
    },
  },
  {
    timestamps: true,
  }
);



export default mongoose.models.Auction ||
  mongoose.model("Auction", AuctionSchema);