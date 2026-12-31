import { describe, expect, it } from "vitest";
import { readablePreviewException } from "./previewException";

describe("preview exception display", () => {
  it("replaces generated script URLs with the authored file name", () => {
    const source = "data:text/javascript;charset=utf-8," + encodeURIComponent("throw Error('oops')\n//# sourceURL=runium-local/src/app.js");
    const result = readablePreviewException("global code@" + source + ":12:4", source, "Error: oops");
    expect(result).toEqual({ text: "Error: oops\nglobal code@src/app.js:12:4", fileName: "src/app.js" });
  });
  it("handles truncated WebKit stacks and leaves ordinary errors intact", () => {
    const source = "data:text/javascript;charset=utf-8,x%0A%2F%2F%23%20sourceURL%3Drunium-local%2Fapp.js";
    expect(readablePreviewException("global code@data:text/javascript;charset=utf-8,xxx", source, "Error: oops").text)
      .toBe("Error: oops\nglobal code@app.js");
    expect(readablePreviewException("Error: regular", "about:srcdoc").text).toBe("Error: regular");
  });
});
