// Use the self-contained distribution so Metro does not resolve legacy tslib helpers.
declare module "pdf-lib/dist/pdf-lib.esm.js" {
  export {PDFDocument} from "pdf-lib";
}
