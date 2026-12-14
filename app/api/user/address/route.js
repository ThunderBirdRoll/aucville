import { getServerSession } from "next-auth";
import { randomUUID } from "crypto";
import { authOptions } from "../../auth/[...nextauth]/route";
import { connectDB } from "../../../lib/db";
import User from "../../../schema/user";
import { getFedexToken } from "../../../lib/fedex.auth";

const toBool = (v) => v === true || v === "true";

// Reuse the FedEx token (~1 hour) instead of fetching a new one on every request.
let cachedToken = { value: null, expiresAt: 0 };
async function getCachedToken(force = false) {
  if (!force && cachedToken.value && Date.now() < cachedToken.expiresAt) {
    return cachedToken.value;
  }
  const token = await getFedexToken();
  cachedToken = { value: token, expiresAt: Date.now() + 50 * 60 * 1000 };
  return token;
}

function callFedex(payload, token) {
  return fetch(`${process.env.FEDEX_BASE_URL}/address/v1/addresses/resolve`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${token}`,
      "X-locale": "en_US",
      "x-customer-transaction-id": randomUUID(),
    },
    body: JSON.stringify(payload),
  });
}

export async function POST(req) {
  const session = await getServerSession(authOptions);
  if (!session) {
    return Response.json({ message: "Unauthorized" }, { status: 401 });
  }

  const body = await req.json().catch(() => ({}));
  const { address, contact } = body;
  console.log("[save-address] body:", body);

  const { addressline1, addressline2, city, state, zip, country } = address || {};

  if (
    !addressline1?.trim() ||
    !city?.trim() ||
    !state?.trim() ||
    !zip?.trim() ||
    !country ||
    !contact?.trim()
  ) {
    return Response.json({ message: "Missing required fields" }, { status: 400 });
  }

  if (!/^\+?[0-9\s\-()]{7,20}$/.test(contact.trim())) {
    return Response.json({ message: "Invalid contact number" }, { status: 400 });
  }

  await connectDB();

  try {
    // ── Clean input ──
    const clean = {
      addressline1: addressline1.trim(),
      addressline2: (addressline2 || "").trim(),
      city: city.trim(),
      state: state.trim().toUpperCase(),
      zip: zip.trim(),
      country: country.trim().toUpperCase(),
    };

    // ── STEP 1: validate with FedEx ──
    // Suite / apt goes in streetLines right after the street (FedEx cannot add it itself).
    const streetLines = [clean.addressline1, clean.addressline2].filter(Boolean);

    const payload = {
      validateAddressControlParameters: {
        includeResolutionTokens: true,
      },
      addressesToValidate: [
        {
          address: {
            streetLines,
            city: clean.city,
            stateOrProvinceCode: clean.state,
            postalCode: clean.zip,
            countryCode: clean.country,
          },
        },
      ],
    };

    console.log("[save-address] FedEx payload:", JSON.stringify(payload));

    let token = await getCachedToken();
    let fedexRes = await callFedex(payload, token);

    // Token expired/revoked: refresh once and retry.
    if (fedexRes.status === 401) {
      token = await getCachedToken(true);
      fedexRes = await callFedex(payload, token);
    }

    const fedexData = await fedexRes.json().catch(() => ({}));
    console.log("[save-address] FedEx raw response:", JSON.stringify(fedexData, null, 2));

    if (!fedexRes.ok) {
      return Response.json(
        { message: "FedEx validation request failed", details: fedexData },
        { status: fedexRes.status }
      );
    }

    const resolved = fedexData.output?.resolvedAddresses?.[0];

    if (!resolved) {
      return Response.json(
        { message: "No resolved address returned from FedEx", details: fedexData },
        { status: 502 }
      );
    }

    const attributes = resolved.attributes || {};
    const messages = [
      ...(resolved.customerMessages || []),
      ...(fedexData.output?.alerts || []),
    ];

    const isResolved     = toBool(attributes.Resolved);
    const isMatched      = toBool(attributes.Matched);
    const isDPV          = toBool(attributes.DPV);
    const isStandardized = attributes.AddressType === "STANDARDIZED";
    const isInterpolated =
      toBool(attributes.InterpolatedStreetAddress) ||
      messages.some((m) => m?.code === "INTERPOLATED.STREET.ADDRESS");
    const suiteRequired  = toBool(attributes.SuiteRequiredButMissing);
    const invalidSuite   = toBool(attributes.InvalidSuiteNumber);

    // FedEx docs: valid = standardized + resolved + DPV true + not interpolated.
    const addressOk = Boolean(
      isResolved && isMatched && isDPV && isStandardized && !isInterpolated
    );

    // Apt / Suite is OPTIONAL: when the only thing FedEx wants is a missing
    // suite/house number, accept the address and warn instead of blocking.
    // (A wrong suite the user DID type still fails below.)
    const suiteOptional = suiteRequired && !invalidSuite && isResolved;

    const isValid = addressOk || suiteOptional;

    console.log("[save-address] flags →", {
      isResolved,
      isMatched,
      isDPV,
      isStandardized,
      isInterpolated,
      suiteRequired,
      invalidSuite,
      isValid,
    });

    if (!isValid) {
      return Response.json(
        {
          message: suiteRequired
            ? "This building needs a suite / unit number."
            : invalidSuite
            ? "That suite / unit number wasn't found."
            : "Address could not be verified",
          suiteRequired,
          invalidSuite,
          details: messages,
          suggestedAddress: {
            streetLines: resolved.streetLinesToken || [],
            city: resolved.cityToken?.[0]?.value,
            state: resolved.stateOrProvinceCode,
            zip: resolved.postalCodeToken?.value || resolved.parsedPostalCode?.base,
            country: resolved.countryCode,
          },
        },
        { status: 422 }
      );
    }

    // ── STEP 2: FedEx approved — now save to DB ──
    const updated = await User.findOneAndUpdate(
      { email: session.user.email },
      {
        $set: {
          address: {
            addressline1: clean.addressline1,
            addressline2: clean.addressline2,
            city: clean.city,
            state: clean.state,
            zip: clean.zip,
            country: clean.country,
          },
          contact: contact.trim(),
        },
      },
      { new: true }
    );

    if (!updated) {
      return Response.json({ message: "User not found" }, { status: 404 });
    }

    return Response.json(
      {
        message: "Address saved",
        classification: resolved.classification || "UNKNOWN",
        // address2 optional — advise, don't block
        ...(suiteRequired && !clean.addressline2
          ? {
              warning:
                "FedEx recommends adding a house / suite / unit number for this building.",
            }
          : {}),
      },
      { status: 200 }
    );
  } catch (err) {
    console.error("[save-address] error:", err);
    return Response.json({ message: "Something went wrong" }, { status: 500 });
  }
}