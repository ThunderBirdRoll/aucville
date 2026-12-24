import { connectDB } from "../../../lib/db";
import Auction from "../../../schema/auction";
import { NextResponse } from "next/server";
import mongoose from "mongoose";
import { getServerSession } from "next-auth";
import { authOptions } from "../../auth/[...nextauth]/route.js";

export async function POST(req) {
  try {
    console.log("Received request to create auction");
    const session = await getServerSession(authOptions);
    if (!session) return Response.json({ error: "Unauthorized" }, { status: 401 });
    await connectDB();

    const body = await req.json();

    // matches your frontend body
    const {
      title,
      imageUrl,
      startingPrice,
      category,
      endTime,
      packageDetails,
      deliveryMethod,
      owner,
    } = body;

    // only "pickup" opts in; anything else stays the default "shipping"
    const method = deliveryMethod === "pickup" ? "pickup" : "shipping";
    const isPickup = method === "pickup";


    console.log("Parsed request body", body);    // validation
    if (
      !title?.trim() ||
      !imageUrl ||
      startingPrice == null ||
      !category ||
      !endTime ||
      (!isPickup && !packageDetails) ||
      !session?.user?.id
    ) {
      return NextResponse.json(
        {
          success: false,
          message: "Missing required fields",
        },
        { status: 400 }
      );
    }

    const { weight, length, width, height } = packageDetails || {};

    if (
      !isPickup &&
      (weight == null ||
      length == null ||
      width == null ||
      height == null)
    ) {
      return NextResponse.json(
        {
          success: false,
          message: "Package details incomplete",
        },
        { status: 400 }
      );
    }
    const ownerId = new mongoose.Types.ObjectId(owner);
    const auction = await Auction.create({
      // remove this if owner required=false
      // otherwise replace with logged-in user id
      owner: new mongoose.Types.ObjectId(session?.user?.id)|| ownerId,

      title: title.trim(),
      imageUrl,

      // schema field names
      startingPrice: Number(startingPrice),
      category,
      endTime,
      deliveryMethod: method,
      // local pickup needs no package dimensions
      ...(isPickup
        ? {}
        : {
            packageDetails: {
              weight: Number(weight),
              length: Number(length),
              width: Number(width),
              height: Number(height),
            },
          }),
    });

    return NextResponse.json(
      {
        success: true,
        message: "Auction created successfully",
        data: auction,
      },
      { status: 200 }
    );
  } catch (error) {
    console.error(error);

    return NextResponse.json(
      {
        success: false,
        message: error.message || "Server error",
      },
      { status: 500 }
    );
  }
}