// Lector de PDF que se compila aparte (dist/lector-pdf.js) para no engordar el HTML.
// El "worker" se incluye aquí mismo para que funcione también desde un archivo local.
import * as pdfjs from "pdfjs-dist/legacy/build/pdf.mjs";
import * as worker from "pdfjs-dist/legacy/build/pdf.worker.mjs";
import { lineasDePdf } from "./informe.js";

globalThis.pdfjsWorker = worker;
globalThis.ArmaLectorPdf = datos => lineasDePdf(pdfjs, datos);
