declare module "mjml-browser" {
  export interface MjmlError {
    line?: number;
    message: string;
    tagName?: string;
    formattedMessage?: string;
  }
  export interface MjmlResult {
    html: string;
    errors?: MjmlError[];
  }
  export interface MjmlOptions {
    filePath?: string;
    validationLevel?: "strict" | "soft" | "skip";
    minify?: boolean;
  }
  export default function mjml2html(input: string, options?: MjmlOptions): MjmlResult | Promise<MjmlResult>;
}
