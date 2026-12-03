import { Schema, model } from "mongoose";

/**
 * How much of one coin a user owns. Cash stays in User.balanceCents.
 * `costCents` is what the current quantity cost in total, so average buy price = costCents / 100 / quantity.
 */
const holdingSchema = new Schema(
  {
    user: { type: Schema.Types.ObjectId, ref: "User", required: true },
    /** CoinGecko id, e.g. "bitcoin". */
    coinId: { type: String, required: true },
    symbol: { type: String, required: true },
    name: { type: String, required: true },
    image: { type: String, default: "" },
    quantity: { type: Number, required: true, min: 0 },
    costCents: { type: Number, required: true, min: 0 },
  },
  { timestamps: true }
);

// One row per user per coin; also the lookup for every trade.
holdingSchema.index({ user: 1, coinId: 1 }, { unique: true });

export const Holding = model("Holding", holdingSchema);
