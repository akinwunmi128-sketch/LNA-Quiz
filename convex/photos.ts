"use node";
import { v } from "convex/values";
import jpeg from "jpeg-js";
import { action } from "./_generated/server";
import { internal } from "./_generated/api";
import { profile, bio } from "./schema";

export const save = action({
  args: {
    target: profile,
    data: v.object(bio),
    width: v.number(),
    height: v.number(),
    pixels: v.bytes(),
  },
  returns: v.null(),
  handler: async (
    ctx,
    { target, data, width, height, pixels },
  ): Promise<null> => {
    if (
      ![width, height].every((x) => Number.isInteger(x) && x > 0 && x <= 448) ||
      pixels.byteLength !== width * height * 4
    )
      throw Error("Invalid image dimensions");
    await ctx.runMutation(internal.events.authorizePhoto, { target });
    const encoded = jpeg.encode(
      { width, height, data: new Uint8Array(pixels) },
      88,
    );
    const image = await ctx.storage.store(
      new Blob([new Uint8Array(encoded.data)], { type: "image/jpeg" }),
    );
    try {
      await ctx.runMutation(internal.events.attachPhoto, {
        target,
        image,
        data,
      });
    } catch (e) {
      await ctx.storage.delete(image);
      throw e;
    }
    return null;
  },
});
