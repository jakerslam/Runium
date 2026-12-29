import { describe, expect, it } from "vitest";
import { FEEDBACK_IMAGE_MAX_BYTES, feedbackImageDimensions, validFeedbackImage } from "./feedbackImage";

const png = Buffer.from("iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+jRZkAAAAASUVORK5CYII=", "base64");
const jpeg = Uint8Array.from([0xff, 0xd8, 0xff, 0xc0, 0, 17, 8, 0, 16, 0, 32, 3, 1, 0, 0, 2, 0, 0, 3, 0, 0, 0xff, 0xd9]);

describe("feedback image validation", () => {
  it("reads raster dimensions and checks the declared type", () => {
    expect(feedbackImageDimensions(png, "image/png")).toEqual({ width: 1, height: 1 });
    expect(feedbackImageDimensions(jpeg, "image/jpeg")).toEqual({ width: 32, height: 16 });
    expect(validFeedbackImage(png, "image/jpeg")).toBe(false);
    expect(validFeedbackImage(jpeg.subarray(0, 8), "image/jpeg")).toBe(false);
    expect(validFeedbackImage(png.subarray(0, 8), "image/png")).toBe(false);
  });

  it("rejects oversized files and dimensions", () => {
    const large = Buffer.from(png);
    large.writeUInt32BE(8193, 16);
    expect(validFeedbackImage(large, "image/png")).toBe(false);
    large.writeUInt32BE(7000, 16);
    large.writeUInt32BE(7000, 20);
    expect(validFeedbackImage(large, "image/png")).toBe(false);
    const oversized = new Uint8Array(FEEDBACK_IMAGE_MAX_BYTES + 1);
    oversized.set(png);
    expect(validFeedbackImage(oversized, "image/png")).toBe(false);
  });
});
